// Free peer-to-peer rooms (WebRTC via PeerJS). No server of ours, no cost.
// PeerJS's free public broker only introduces the two phones; game data
// then flows directly between them.
import Peer from 'peerjs';
import { genCode } from './codes.js';

const PREFIX = 'blindtimer-games-';
const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
};

function makeRoom() {
  const room = {
    peer: null,
    conn: null,
    queue: [],
    onMessage: null,
    onClose: null,
    closed: false,
    lastSeen: Date.now(),
    timers: [],
    send(msg) {
      try {
        if (room.conn?.open) room.conn.send(msg);
      } catch {
        /* ignore */
      }
    },
    // Messages that arrive while nobody listens are queued, then flushed.
    listen({ onMessage = null, onClose = null }) {
      room.onMessage = onMessage;
      room.onClose = onClose;
      if (onMessage) {
        const q = room.queue;
        room.queue = [];
        q.forEach(onMessage);
      }
    },
    close() {
      room.closed = true;
      room.timers.forEach((t) => clearInterval(t) || clearTimeout(t));
      try { room.conn?.close(); } catch { /* ignore */ }
      try { room.peer?.destroy(); } catch { /* ignore */ }
    },
  };
  return room;
}

function attach(room, conn) {
  room.conn = conn;
  const dropped = () => {
    if (!room.closed) room.onClose?.();
  };
  conn.on('data', (msg) => {
    room.lastSeen = Date.now();
    if (msg && msg.t === 'ping') return;
    if (room.onMessage) room.onMessage(msg);
    else room.queue.push(msg);
  });
  conn.on('close', dropped);
  conn.on('error', dropped);
  conn.on('open', () => {
    room.lastSeen = Date.now();
    // Heartbeat so a vanished phone is noticed within ~15s.
    room.timers.push(
      setInterval(() => {
        room.send({ t: 'ping' });
        if (Date.now() - room.lastSeen > 15000) {
          clearInterval(room.timers[room.timers.length - 1]);
          dropped();
        }
      }, 4000)
    );
  });
}

export function hostRoom({ onCode, onConnected, onError }) {
  const room = makeRoom();
  let tries = 0;
  let gotCode = false;
  // If the free matchmaking service never answers, say so instead of spinning forever.
  room.timers.push(
    setTimeout(() => {
      if (!gotCode && !room.closed) onError('create-timeout');
    }, 12000)
  );
  const start = () => {
    const code = genCode();
    const peer = new Peer(PREFIX + code, { config: ICE });
    room.peer = peer;
    peer.on('open', () => {
      gotCode = true;
      onCode(code);
    });
    peer.on('connection', (conn) => {
      if (room.conn) {
        conn.on('open', () => conn.close()); // room is full
        return;
      }
      attach(room, conn);
      conn.on('open', () => onConnected());
    });
    peer.on('error', (err) => {
      if (room.closed) return;
      if (err.type === 'unavailable-id' && tries++ < 5) {
        try { peer.destroy(); } catch { /* ignore */ }
        start();
        return;
      }
      onError(err.type);
    });
    peer.on('disconnected', () => {
      if (!room.closed) try { peer.reconnect(); } catch { /* ignore */ }
    });
  };
  start();
  return room;
}

export function joinRoom(code, { onConnected, onError }) {
  const room = makeRoom();
  let opened = false;
  const peer = new Peer({ config: ICE });
  room.peer = peer;
  room.timers.push(
    setTimeout(() => {
      if (!opened && !room.closed) onError('timeout');
    }, 15000)
  );
  peer.on('open', () => {
    const conn = peer.connect(PREFIX + code, { reliable: true });
    attach(room, conn);
    conn.on('open', () => {
      opened = true;
      onConnected();
    });
    conn.on('close', () => {
      if (!opened && !room.closed) onError('closed');
    });
  });
  peer.on('error', (err) => {
    if (!room.closed) onError(err.type);
  });
  return room;
}

export function errorText(type) {
  switch (type) {
    case 'peer-unavailable':
      return 'Room not found. Check the code, and make sure your friend still has the room open.';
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
