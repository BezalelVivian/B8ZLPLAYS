import { useEffect, useRef, useState } from 'react';
import { sfx, haptic } from '../lib/audio.js';
import Header from './Header.jsx';
import Scoreboard from './Scoreboard.jsx';
import Confetti from './Confetti.jsx';
import AdSlot from './AdSlot.jsx';
import { RulesButton } from './RulesSheet.jsx';
import { TICTACTOE } from '../games/registry.js';

// Tic Tac Toe for 2 players: against the computer, on one phone, or online.
// The HOST device owns the board and checks every move, then sends the new board to the guest.
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function outcome(b) {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { w: b[l[0]], line: l };
  return b.every(Boolean) ? { w: 'draw', line: null } : null;
}

function botMove(b, mark, level) {
  const free = [...Array(9).keys()].filter((i) => !b[i]);
  const other = mark === 'X' ? 'O' : 'X';
  if (level === 'easy' && Math.random() < 0.45) return free[Math.floor(Math.random() * free.length)];
  const tryFor = (m) => free.find((i) => { const c = b.slice(); c[i] = m; return outcome(c)?.w === m; });
  if (level === 'easy') return tryFor(mark) ?? tryFor(other) ?? free[Math.floor(Math.random() * free.length)];
  // hard: minimax, with the computer as whichever mark it holds
  let bestI = free[0], bestV = -2;
  for (const i of free) {
    const c = b.slice(); c[i] = mark;
    const o = outcome(c);
    const v = o ? (o.w === mark ? 1 : 0) : -minimaxFor(c, other, mark);
    if (v > bestV) { bestV = v; bestI = i; }
  }
  return bestI;
}
function minimaxFor(b, turn, me) {
  // value from `turn`'s point of view
  const o = outcome(b);
  if (o) return o.w === turn ? 1 : o.w === 'draw' ? 0 : -1;
  let best = -2;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = turn;
    best = Math.max(best, -minimaxFor(b, turn === 'X' ? 'O' : 'X', me));
    b[i] = null;
  }
  return best;
}

const Mark = ({ m }) => (m === 'X' ? (
  <svg viewBox="0 0 24 24" className="mk x" aria-label="X"><path d="M5 5l14 14M19 5L5 19" /></svg>
) : m === 'O' ? (
  <svg viewBox="0 0 24 24" className="mk o" aria-label="O"><circle cx="12" cy="12" r="7.5" /></svg>
) : null);

export default function TicTacToe({ tp, level = 'easy', onSoloResult, onExit }) {
  const { mode, me, isHost } = tp;
  const solo = mode === 'solo';
  const online = mode === 'online';
  const baseNames = solo ? ['You', 'Computer'] : tp.names;
  const [snap, setSnap] = useState(null);
  const [ended, setEnded] = useState(null);
  const snapRef = useRef(null);
  const prevRef = useRef({ over: false, moves: 0 });
  const recorded = useRef(-1);

  function publish(s) {
    snapRef.current = s;
    setSnap(s);
    if (online && isHost) tp.broadcast({ t: 'state', s });
  }
  // X always moves first; the X player alternates each round so it stays fair.
  function startRound(round, wins) {
    const x = round % 2;
    publish({ round, b: Array(9).fill(null), x, turn: x, over: false, winner: null, line: null, wins, rm: [] });
  }
  function hostHandle(from, m) {
    const s = snapRef.current;
    if (!s) return;
    if (m.t === 'move') {
      if (s.over || from !== s.turn || !Number.isInteger(m.i) || m.i < 0 || m.i > 8 || s.b[m.i]) return;
      const b = s.b.slice();
      b[m.i] = from === s.x ? 'X' : 'O';
      const o = outcome(b);
      if (!o) return publish({ ...s, b, turn: 1 - from });
      const winner = o.w === 'draw' ? 'draw' : o.w === 'X' ? s.x : 1 - s.x;
      publish({ ...s, b, over: true, winner, line: o.line, turn: null, wins: s.wins.map((w, i) => (i === winner ? w + 1 : w)) });
    } else if (m.t === 'next') {
      if (!s.over) return;
      if (from === 0) startRound(s.round + 1, s.wins);
      else if (!s.rm.includes(from)) publish({ ...s, rm: [...s.rm, from] }); // a vote; only the host starts
    }
  }

  useEffect(() => {
    if (isHost) startRound(0, [0, 0]);
    return tp.subscribe({
      onMessage: (from, m) => (isHost ? hostHandle(from, m) : m.t === 'state' && m.s && Array.isArray(m.s.b) && (snapRef.current = m.s, setSnap(m.s))),
      onEnd: setEnded,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The computer plays after a short pause.
  useEffect(() => {
    if (!solo || !snap || snap.over || snap.turn !== 1) return undefined;
    const t = setTimeout(() => {
      const s = snapRef.current;
      if (!s || s.over || s.turn !== 1) return;
      hostHandle(1, { t: 'move', i: botMove(s.b.slice(), s.x === 1 ? 'X' : 'O', level) });
    }, 550);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  useEffect(() => {
    if (!snap) return;
    const p = prevRef.current;
    const moves = snap.b.filter(Boolean).length;
    if (moves > p.moves && !snap.over) { sfx.select(); haptic(12); if (online && snap.turn === me) sfx.turn(); }
    if (snap.over && !p.over) {
      if (snap.winner === 'draw') sfx.back();
      else if (!online && !solo) sfx.win();
      else if (snap.winner === me) { sfx.win(); haptic([30, 40, 60]); } else sfx.lose();
    }
    prevRef.current = { over: snap.over, moves };
    if (solo && snap.over && recorded.current !== snap.round) {
      recorded.current = snap.round;
      onSoloResult?.('tictactoe', { won: snap.winner === 0, guesses: 0 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  const shell = (children) => (
    <section className="screen" style={{ '--accent': TICTACTOE.accent }}>
      <Header title="Tic Tac Toe" onBack={onExit} right={<RulesButton gameId="tictactoe" />} />
      {children}
    </section>
  );
  if (ended) {
    return shell(
      <div className="center">
        <h2 className="bigtxt bad">Game ended</h2>
        <p className="hint">{ended}</p>
        <button className="btn wide" onClick={onExit}>Home</button>
      </div>
    );
  }
  if (!snap) return shell(<div className="center"><div className="spinner" /></div>);

  const names = baseNames;
  const markOf = (idx) => (idx === snap.x ? 'X' : 'O');
  const actor = online ? me : snap.turn;
  const canMove = !snap.over && (online ? snap.turn === me : solo ? snap.turn === 0 : true);
  const move = (i) => {
    if (!canMove || snap.b[i]) return;
    if (isHost) hostHandle(actor, { t: 'move', i });
    else tp.send(0, { t: 'move', i });
  };
  const voted = online && !isHost && snap.rm.includes(me);
  const need = 1 - 0; // 2 players: only one guest
  const nextRound = () => { sfx.start(); if (isHost) hostHandle(0, { t: 'next' }); else tp.send(0, { t: 'next' }); };

  const status = snap.over
    ? snap.winner === 'draw' ? "It's a draw" : online || solo ? (snap.winner === me ? 'You win!' : `${names[snap.winner]} wins`) : `${names[snap.winner]} wins!`
    : online ? (snap.turn === me ? `Your turn (${markOf(me)})` : `${names[snap.turn]} is thinking…`) : `${names[snap.turn]}'s turn (${markOf(snap.turn)})`;

  return shell(
    <>
      <Scoreboard names={names} wins={snap.wins} turn={snap.over ? null : snap.turn} me={online ? me : null} turnLabel={`plays ${snap.turn !== null ? markOf(snap.turn) : ''}`} />
      <div className="turnbar"><span>{status}</span></div>
      <div className={`ttt ${canMove ? 'live' : ''}`} role="grid" aria-label="Tic Tac Toe board">
        {snap.b.map((m, i) => (
          <button key={i} className={`tcell ${snap.line?.includes(i) ? 'win' : ''}`} disabled={!canMove || !!m} onClick={() => move(i)} role="gridcell" aria-label={`Cell ${i + 1}${m ? `, ${m}` : ', empty'}`}>
            <Mark m={m} />
          </button>
        ))}
      </div>
      {snap.over && (
        <div className="center">
          {snap.winner !== 'draw' && (online || solo ? snap.winner === me : true) && <Confetti />}
          <div className="actions">
            <button className="btn" disabled={voted} onClick={nextRound}>
              {solo || !online || isHost ? 'Play again' : voted ? 'Waiting for host…' : "I'm ready to play again"}
            </button>
            <button className="btn ghost" onClick={onExit}>Home</button>
          </div>
          {online && isHost && snap.rm.length >= need && <p className="hint">Your friend is ready.</p>}
          <AdSlot />
        </div>
      )}
    </>
  );
}
