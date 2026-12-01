// Free peer-to-peer rooms (WebRTC via PeerJS), now for up to 6 players.
// The HOST is the hub: guests only talk to the host, the host relays.
// PeerJS's free public broker only introduces phones; game data then flows
// directly between them. No server of ours, no cost.
import Peer from 'peerjs';
import { genCode } from './codes.js';
import { sane, makeBucket } from './guard.js';

const PREFIX = 'blindtimer-games-';
// STUN finds your public address; TURN relays the data when two phones cannot reach each
// other directly (very common on mobile networks). PeerJS shut down its free TURN relay, so
// relay credentials now come from /api/turn (a Cloudflare Pages Function, see README) or,
// as a fallback, from VITE_TURN_* in a .env file. With neither, only STUN is used.
const extra = import.meta.env?.VITE_TURN_URL
  ? [{ urls: import.meta.env.VITE_TURN_URL.split(','), username: import.meta.env.VITE_TURN_USER, credential: import.meta.env.VITE_TURN_PASS }]
  : [];
let icePromise = null;
function getIce() {
  if (icePromise) return icePromise;
  icePromise = (async () => {
    const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }, ...extra];
    let gotRelay = extra.length > 0;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 3500);
      const r = await fetch('/api/turn', { cache: 'no-store', signal: ctl.signal });
      clearTimeout(t);
      if (r.ok) {
        const j = await r.json();
        const list = Array.isArray(j.iceServers) ? j.iceServers : j.iceServers ? [j.iceServers] : [];
        list.forEach((x) => x && x.urls && iceServers.push(x));
        gotRelay = gotRelay || list.length > 0;
      }
    } catch { /* no relay function deployed (or offline): STUN only */ }
    if (!gotRelay) icePromise = null; // try the relay again next time (retry button, new room)
    return { iceServers, sdpSemantics: 'unified-plan' };
  })();
  return icePromise;
}
const BEAT = 4000;
const DEAD = 30000; // phones on mobile data stall for a few seconds now and then

export function createHost({ max, onCode, onError }) {
  let tries = 0;
  let gotCode = false;
  let closed = false;
  let locked = false;
  let peer = null;
  const conns = new Map(); // id -> { conn, lastSeen }
  const queue = [];
  const h = { onJoin: null, onLeave: null, onMessage: null };
  const timers = [];

  const drop = (id) => {
    if (conns.delete(id) && !closed) h.onLeave?.(id);
  };

  const api = {
    send(id, msg) {
      try {
        const c = conns.get(id);
        if (c?.conn.open) c.conn.send(msg);
      } catch { /* ignore */ }
    },
    broadcast(msg) {
      conns.forEach((_, id) => api.send(id, msg));
    },
    ids: () => [...conns.keys()],
    // Host removes a player from the room.
    kick(id) {
      const c = conns.get(id);
      if (!c) return;
      try { c.conn.send({ t: 'kicked' }); } catch { /* ignore */ }
      setTimeout(() => { try { c.conn.close(); } catch { /* ignore */ } }, 300);
      drop(id);
    },
    lock() {
      locked = true;
    },
    listen(handlers) {
      h.onJoin = handlers.onJoin ?? null;
      h.onLeave = handlers.onLeave ?? null;
      h.onMessage = handlers.onMessage ?? null;
      if (h.onMessage) {
        const q = queue.splice(0);
        q.forEach(([id, m]) => h.onMessage(id, m));
      }
    },
    close() {
      closed = true;
      timers.forEach((t) => { if (t.cancel) t.cancel(); else { clearInterval(t); clearTimeout(t); } });
      conns.forEach((c) => { try { c.conn.close(); } catch { /* ignore */ } });
      try { peer?.destroy(); } catch { /* ignore */ }
    },
  };

  timers.push(setTimeout(() => {
    if (!gotCode && !closed) onError('create-timeout');
  }, 16000));
  // Phones put background tabs to sleep, which drops the room's listing. Restore it on return.
  const onVisible = () => {
    if (!document.hidden && !closed && peer && peer.disconnected) {
      try { peer.reconnect(); } catch { /* ignore */ }
    }
  };
  document.addEventListener('visibilitychange', onVisible);
  timers.push({ cancel: () => document.removeEventListener('visibilitychange', onVisible) });
  timers.push(setInterval(() => {
    conns.forEach((c, id) => {
      api.send(id, { t: 'ping' });
      if (Date.now() - c.lastSeen > DEAD) {
        try { c.conn.close(); } catch { /* ignore */ }
        drop(id);
      }
    });
  }, BEAT));

  const start = async () => {
    const config = await getIce();
    if (closed) return;
    peer = new Peer(PREFIX + genCode(), { config });
    peer.on('open', (id) => {
      gotCode = true;
      onCode(id.slice(PREFIX.length));
    });
    peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (locked || conns.size >= max - 1) {
          try { conn.send({ t: 'full' }); } catch { /* ignore */ }
          setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 400);
          return;
        }
        conns.set(conn.peer, { conn, lastSeen: Date.now(), bucket: makeBucket() });
        h.onJoin?.(conn.peer);
      });
      conn.on('data', (msg) => {
        const c = conns.get(conn.peer);
        if (!c) return;
        c.lastSeen = Date.now();
        // Protect the room: drop floods and junk, and remove a player who keeps sending them.
        if (!c.bucket.take()) { if (c.bucket.strikes() > 60) api.kick(conn.peer); return; }
        if (!sane(msg)) { if (c.bucket.strike() > 60) api.kick(conn.peer); return; }
        if (msg.t === 'ping') return;
        if (h.onMessage) h.onMessage(conn.peer, msg);
        else queue.push([conn.peer, msg]);
      });
      conn.on('close', () => drop(conn.peer));
      conn.on('error', () => drop(conn.peer));
    });
    peer.on('error', (err) => {
      if (closed) return;
      if (err.type === 'unavailable-id' && tries++ < 5) {
        try { peer.destroy(); } catch { /* ignore */ }
        start();
        return;
      }
      onError(err.type);
    });
    peer.on('disconnected', () => {
      if (!closed) try { peer.reconnect(); } catch { /* ignore */ }
    });
  };
  start();
  return api;
}

export function joinHost(code, { onOpen, onError }) {
  let opened = false;
  let closed = false;
  let conn = null;
  let lastSeen = Date.now();
  let kicked = false;
  const h = { onMessage: null, onClose: null };
  const queue = [];
  const timers = [];
  const lost = () => {
    if (closed || kicked) return;
    if (opened) h.onClose?.();
  };

  const api = {
    send(msg) {
      try {
        if (conn?.open) conn.send(msg);
      } catch { /* ignore */ }
    },
    listen({ onMessage = null, onClose = null }) {
      h.onMessage = onMessage;
      h.onClose = onClose;
      if (onMessage) queue.splice(0).forEach(onMessage);
    },
    close() {
      closed = true;
      timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
      try { conn?.close(); } catch { /* ignore */ }
      try { peer.destroy(); } catch { /* ignore */ }
    },
  };

  let peer = null;
  timers.push(setTimeout(() => {
    if (!opened && !closed) onError('timeout');
  }, 28000));
  getIce().then((config) => {
  if (closed) return;
  peer = new Peer({ config });
  peer.on('open', () => {
    conn = peer.connect(PREFIX + code, { reliable: true });
    conn.on('open', () => {
      opened = true;
      lastSeen = Date.now();
      timers.push(setInterval(() => {
        api.send({ t: 'ping' });
        if (Date.now() - lastSeen > DEAD) lost();
      }, BEAT));
      onOpen();
    });
    conn.on('data', (msg) => {
      lastSeen = Date.now();
      if (!sane(msg, 80000)) return;
      if (msg.t === 'ping') return;
      if (msg.t === 'kicked') {
        kicked = true;
        if (!closed) onError('kicked');
        return;
      }
      if (msg && msg.t === 'full') {
        if (!closed) onError('full');
        return;
      }
      if (h.onMessage) h.onMessage(msg);
      else queue.push(msg);
    });
    conn.on('close', () => {
      if (!opened && !closed) onError('closed');
      else lost();
    });
    conn.on('error', () => (opened ? lost() : onError('closed')));
  });
  peer.on('error', (err) => {
    if (closed) return;
    if (opened) lost();
    else onError(err.type);
  });
  });
  return api;
}

export function errorText(type) {
  switch (type) {
    case 'peer-unavailable':
      return 'Room not found. Check the code, and ask the host to keep the room screen open (phones put background tabs to sleep).';
    case 'kicked':
      return 'The host removed you from the room.';
    case 'full':
      return 'This room is full or the game has already started.';
    case 'create-timeout':
      return 'The free matchmaking service did not answer. It may be blocked on your network or temporarily down. Try mobile data or another Wi-Fi, then retry.';
    case 'browser-incompatible':
      return 'This browser does not support online rooms. Try Chrome or Safari.';
    case 'timeout':
    case 'closed':
      return 'Could not connect. Try the same Wi-Fi, or use same-phone mode.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Cannot reach the free matchmaking service. Check your internet and try again.';
    default:
      return 'Connection problem. Please try again.';
  }
}
