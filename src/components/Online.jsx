import { useEffect, useRef, useState } from 'react';
import { createHost, joinHost, errorText } from '../lib/net.js';
import { cleanCode, CODE_LEN } from '../lib/codes.js';
import { cleanName } from '../lib/storage.js';
import { SECRET_GAMES, byId } from '../games/registry.js';
import { SITE_URL } from '../config.js';
import { sfx } from '../lib/audio.js';
import Header from './Header.jsx';
import Match from './Match.jsx';
import Duel from './Duel.jsx';
import Bingo from './Bingo.jsx';
import TicTacToe from './TicTacToe.jsx';
import { Icon } from './Icons.jsx';
import { RulesButton } from './RulesSheet.jsx';
import { useWakeLock } from '../lib/wakelock.js';

function dedupe(names) {
  const seen = {};
  return names.map((nm) => {
    seen[nm] = (seen[nm] || 0) + 1;
    return seen[nm] > 1 ? `${nm} ${seen[nm]}` : nm;
  });
}

function Playing({ gameId, tp, target, isRandom, onExit }) {
  if (gameId === 'timer') return <Duel tp={tp} initialTarget={target} isRandom={isRandom} onExit={onExit} />;
  if (gameId === 'bingo') return <Bingo tp={tp} onExit={onExit} />;
  if (gameId === 'tictactoe') return <TicTacToe tp={tp} onExit={onExit} />;
  return <Match def={SECRET_GAMES[gameId]} tp={tp} onExit={onExit} />;
}

function ErrorBox({ error, detail, onRetry, onExit }) {
  return (
    <div className="center">
      <h2 className="bigtxt bad">Could not connect</h2>
      <p className="hint">{error}</p>
      <p className="hint"><small>Error code: {detail}</small></p>
      <div className="actions">
        {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
        <button className="btn ghost" onClick={onExit}>Home</button>
      </div>
    </div>
  );
}

function PlayerList({ names, max, me, onKick }) {
  return (
    <div className="plist">
      {Array.from({ length: max }, (_, i) => (
        <div key={i} className={`pslot ${names[i] ? 'full' : ''}`}>
          {names[i] ? (<>{Icon.user}<span>{names[i]}{i === me ? ' (you)' : ''}</span>{i === 0 && <small>host</small>}{onKick && i > 0 && <button type="button" className="kick" aria-label={`Remove ${names[i]}`} onClick={() => onKick(i - 1)}>Remove</button>}</>) : <span className="empty">Waiting…</span>}
        </div>
      ))}
    </div>
  );
}

// ---------------- HOST: create a room ----------------
export function OnlineHost({ gameId, max, name, target, isRandom, onExit }) {
  const game = byId(gameId);
  const netRef = useRef(null);
  const [stage, setStage] = useState('connecting'); // connecting | lobby | playing | error
  const [code, setCode] = useState('');
  const [guests, setGuests] = useState([]); // [{id,name}]
  const [error, setError] = useState('');
  const [detail, setDetail] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [tp, setTp] = useState(null);
  const [copied, setCopied] = useState(false);
  const myName = cleanName(name) || 'Host';
  useWakeLock(true);

  useEffect(() => {
    const net = createHost({
      max,
      onCode: (c) => { setCode(c); setStage('lobby'); },
      onError: (type) => { setDetail(String(type)); setError(errorText(type)); setStage('error'); },
    });
    net.listen({
      onJoin: (id) => { sfx.join(); setGuests((g) => [...g, { id, name: 'Player' }]); },
      onLeave: (id) => { sfx.leave(); setGuests((g) => g.filter((x) => x.id !== id)); },
      onMessage: (id, m) => {
        if (m.t === 'hi') setGuests((g) => g.map((x) => (x.id === id ? { ...x, name: cleanName(m.name) || 'Player' } : x)));
      },
    });
    netRef.current = net;
    return () => net.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // Keep every guest's lobby view up to date.
  useEffect(() => {
    const net = netRef.current;
    if (!net || stage !== 'lobby') return;
    const names = dedupe([myName, ...guests.map((g) => g.name)]);
    guests.forEach((g, i) => net.send(g.id, { t: 'lobby', idx: i + 1, names, max, gameId }));
  }, [guests, stage, myName, max, gameId]);

  function start() {
    const net = netRef.current;
    net.lock();
    sfx.start();
    const ids = guests.map((g) => g.id);
    const names = dedupe([myName, ...guests.map((g) => g.name)]);
    ids.forEach((id, i) => net.send(id, { t: 'start', idx: i + 1, n: names.length, names, gameId, target, isRandom }));
    setTp({
      mode: 'online', n: names.length, me: 0, isHost: true, names,
      send: (to, msg) => net.send(ids[to - 1], msg),
      broadcast: (msg) => net.broadcast(msg),
      subscribe: ({ onMessage, onEnd, onLeave }) => {
        net.listen({
          onMessage: (id, m) => onMessage(ids.indexOf(id) + 1, m),
          onLeave: (id) => {
            const i = ids.indexOf(id) + 1;
            if (onLeave) onLeave(i);
            else onEnd(`${names[i]} left the game`);
          },
        });
        return () => net.listen({});
      },
    });
    setStage('playing');
  }

  async function share() {
    const text = `Join my ${game.name} game! Room code ${code}\n${SITE_URL}/?join=${code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); }
    } catch { /* cancelled */ }
  }

  if (stage === 'playing') return <Playing gameId={gameId} tp={tp} target={target} isRandom={isRandom} onExit={onExit} />;

  const names = dedupe([myName, ...guests.map((g) => g.name)]);
  return (
    <section className="screen">
      <Header title="Your room" onBack={onExit} right={<RulesButton gameId={gameId} />} />
      {stage === 'error' && <ErrorBox error={error} detail={detail} onRetry={() => { setStage('connecting'); setGuests([]); setAttempt((a) => a + 1); }} onExit={onExit} />}
      {stage === 'connecting' && <div className="center"><div className="spinner" /><p className="hint">Creating your room…</p></div>}
      {stage === 'lobby' && (
        <>
          <p className="hint">{game.name} · up to {max} players. Give your friends this code:</p>
          <div className="roomcode" aria-label={`Room code ${code.split('').join(' ')}`}>{code}</div>
          <button className="btn wide" onClick={share}>{Icon.share}<span>{copied ? 'Copied!' : 'Share invite'}</span></button>
          <a className="btn ghost wide" href={`https://wa.me/?text=${encodeURIComponent(`Join my ${game.name} game! Room code ${code}\n${SITE_URL}/?join=${code}`)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
          <PlayerList names={names} max={max} me={0} onKick={(gi) => { sfx.leave(); netRef.current?.kick(guests[gi]?.id); }} />
          <button className="btn wide" disabled={guests.length < 1} onClick={start}>
            {guests.length < 1 ? 'Waiting for a friend…' : `Start with ${guests.length + 1} players`}
          </button>
          <p className="hint">Keep this screen open until your friends have joined. You can start before the room is full. Nobody can join after you start.</p>
        </>
      )}
    </section>
  );
}

// ---------------- GUEST: join with a code ----------------
export function JoinForm({ initialCode = '', initialName = '', onSubmit, onBack }) {
  const [code, setCode] = useState(cleanCode(initialCode));
  const [name, setName] = useState(initialName);
  return (
    <section className="screen">
      <Header title="Join a room" onBack={onBack} />
      <p className="hint">Enter the 5-character code your friend is showing.</p>
      <input className="field codeinput" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="ABCDE" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={CODE_LEN} aria-label="Room code" />
      <input className="field" value={name} onChange={(e) => setName(cleanName(e.target.value))} placeholder="Your name" maxLength={12} aria-label="Your name" />
      <button className="btn wide" disabled={code.length !== CODE_LEN} onClick={() => { sfx.select(); onSubmit(code, cleanName(name)); }}>Join</button>
    </section>
  );
}

export function OnlineGuest({ code, name, onExit }) {
  useWakeLock(true);
  const [slow, setSlow] = useState(false);
  const [stage, setStage] = useState('connecting'); // connecting | lobby | playing | error
  const [lobby, setLobby] = useState(null);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState(null);

  useEffect(() => {
    const slowTimer = setTimeout(() => setSlow(true), 6000);
    const fail = (type) => { setDetail(String(type)); setError(errorText(type)); setStage('error'); };
    const net = joinHost(code, { onOpen: () => { net.send({ t: 'hi', name }); setStage('lobby'); }, onError: fail });
    net.listen({
      onMessage: (m) => {
        if (m.t === 'lobby') setLobby(m);
        else if (m.t === 'start') {
          net.listen({}); // queue everything until the game screen subscribes
          setRun({
            gameId: m.gameId, target: m.target, isRandom: m.isRandom,
            tp: {
              mode: 'online', n: m.n, me: m.idx, isHost: false, names: m.names,
              send: (_to, msg) => net.send(msg),
              broadcast: () => {},
              subscribe: ({ onMessage, onEnd }) => {
                net.listen({ onMessage: (msg) => onMessage(0, msg), onClose: () => onEnd('The host left the game') });
                return () => net.listen({});
              },
            },
          });
          setStage('playing');
        }
      },
      onClose: () => fail('closed'),
    });
    return () => { clearTimeout(slowTimer); net.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  if (stage === 'playing') return <Playing gameId={run.gameId} tp={run.tp} target={run.target} isRandom={run.isRandom} onExit={onExit} />;
  const game = lobby ? byId(lobby.gameId) : null;
  return (
    <section className="screen">
      <Header title={`Room ${code}`} onBack={onExit} right={game ? <RulesButton gameId={game.id} /> : null} />
      {stage === 'error' && <ErrorBox error={error} detail={detail} onRetry={() => { setStage('connecting'); setAttempt((a) => a + 1); }} onExit={onExit} />}
      {stage === 'connecting' && (
        <div className="center">
          <div className="spinner" />
          <p className="hint">Connecting to room {code}…</p>
          {slow && <p className="hint">Still trying. Make sure the host is on the room screen with the phone awake. Using mobile data can take a little longer.</p>}
        </div>
      )}
      {stage === 'lobby' && (
        <>
          <p className="hint">{game ? `${game.name} · up to ${lobby.max} players` : 'Joined!'}</p>
          {lobby && <PlayerList names={lobby.names} max={lobby.max} me={lobby.idx} />}
          <div className="center"><div className="spinner" /><p className="hint">Waiting for the host to start…</p></div>
        </>
      )}
    </section>
  );
}
