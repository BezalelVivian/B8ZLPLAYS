import { useEffect, useRef, useState } from 'react';
import { sfx, haptic } from '../lib/audio.js';
import Header from './Header.jsx';
import Scoreboard from './Scoreboard.jsx';
import Confetti from './Confetti.jsx';
import AdSlot from './AdSlot.jsx';
import { RulesButton } from './RulesSheet.jsx';
import { BINGO } from '../games/registry.js';

// Cross Out: the classic 5x5 number bingo, 2 to 6 players online, or you vs the computer.
// Everyone secretly fills a 5x5 board with 1 to 25. Players take turns calling a number;
// it is crossed on every board. First to complete 5 lines (row, column or diagonal) wins.
// The HOST device keeps the boards (so nobody can change a board mid-game) and publishes only
// public info: called numbers, whose turn it is, and how many lines each player has.
const N = 25;
const WIN_LINES = 5;

export const LINES = (() => {
  const L = [];
  for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  return L;
})();

export const isBoard = (b) =>
  Array.isArray(b) && b.length === N && b.every((x) => Number.isInteger(x) && x >= 1 && x <= N) && new Set(b).size === N;

export const doneLines = (board, called) => {
  const set = called instanceof Set ? called : new Set(called);
  return LINES.filter((l) => l.every((i) => set.has(board[i])));
};

export function randomBoard() {
  const a = Array.from({ length: N }, (_, i) => i + 1);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// The computer calls the number that helps its own board most.
export function botPick(board, called) {
  const set = new Set(called);
  let best = [];
  let top = -1;
  for (let v = 1; v <= N; v++) {
    if (set.has(v)) continue;
    const idx = board.indexOf(v);
    let sc = 0;
    for (const l of LINES) {
      if (l.includes(idx)) sc += (l.filter((i) => set.has(board[i])).length + 1) ** 2;
    }
    if (sc > top) { top = sc; best = [v]; } else if (sc === top) best.push(v);
  }
  return best[Math.floor(Math.random() * best.length)];
}

function BoardSetup({ onDone }) {
  const [cells, setCells] = useState(Array(N).fill(null));
  const placed = cells.filter(Boolean).length;
  const next = placed + 1;
  const place = (i) => {
    if (cells[i] !== null || placed >= N) return;
    sfx.tap();
    const c = [...cells];
    c[i] = next;
    setCells(c);
  };
  return (
    <div className="stack">
      <p className="hint">
        {placed < N ? <>Tap a box to place <strong className="nextnum">{next}</strong></> : 'Board ready. Lock it in!'}
      </p>
      <div className="bgrid">
        {cells.map((v, i) => (
          <button key={i} type="button" className={`bcell ${v ? 'set' : ''}`} aria-label={v ? `Box ${i + 1}: ${v}` : `Box ${i + 1}: empty`} onClick={() => place(i)}>
            {v ?? ''}
          </button>
        ))}
      </div>
      <div className="chips">
        <button className="chip" disabled={!placed} onClick={() => { sfx.back(); setCells(cells.map((v) => (v === placed ? null : v))); }}>Undo</button>
        <button className="chip" onClick={() => { sfx.select(); setCells(randomBoard()); }}>Random fill</button>
        <button className="chip" disabled={!placed} onClick={() => { sfx.back(); setCells(Array(N).fill(null)); }}>Clear</button>
      </div>
      <button className="btn wide" disabled={placed !== N} onClick={() => onDone(cells)}>Lock it in</button>
    </div>
  );
}

function Board({ board, called, last, pickable, onPick }) {
  const set = new Set(called);
  const inLine = new Set(doneLines(board, set).flat());
  return (
    <div className="bgrid">
      {board.map((v, i) => {
        const crossed = set.has(v);
        const can = pickable && !crossed;
        return (
          <button
            key={i}
            type="button"
            className={`bcell ${crossed ? 'crossed' : ''} ${inLine.has(i) ? 'inline' : ''} ${v === last ? 'last' : ''} ${can ? 'pick' : ''}`}
            aria-label={`${v}${crossed ? ', crossed' : ''}`}
            onClick={() => can && onPick(v)}
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}

function Letters({ n }) {
  return (
    <div className="bletters" aria-label={`${Math.min(n, WIN_LINES)} of ${WIN_LINES} lines`}>
      {'BINGO'.split('').map((L, i) => <b key={L} className={i < n ? 'on' : ''}>{L}</b>)}
    </div>
  );
}

export default function Bingo({ tp, onSoloResult, onExit }) {
  const { mode, me, isHost } = tp;
  const solo = mode === 'solo';
  const online = mode === 'online';
  const n = solo ? 2 : tp.n;
  const baseNames = solo ? ['You', 'Computer'] : tp.names;

  const [snap, setSnap] = useState(null);
  const [board, setBoard] = useState(null); // my locked board (stays on my phone)
  const [ended, setEnded] = useState(null);
  const snapRef = useRef(null);
  const boardsRef = useRef(Array(n).fill(null));
  const prevRef = useRef({ called: 0, phase: null, round: -1, turn: null, lines: 0 });
  const recorded = useRef(-1);

  // ---------- host side ----------
  function publish(s) {
    snapRef.current = s;
    setSnap(s);
    if (online && isHost) tp.broadcast({ t: 'state', s });
  }

  const nextAlive = (from, gone) => {
    for (let i = 1; i <= n; i++) {
      const k = (from + i) % n;
      if (!gone.includes(k)) return k;
    }
    return from;
  };

  function startRound(round, wins, gone = []) {
    boardsRef.current = Array(n).fill(null);
    if (solo) boardsRef.current[1] = randomBoard();
    const first = round % n;
    publish({
      round, phase: 'setup', wins,
      ready: Array.from({ length: n }, (_, i) => (solo && i === 1) || gone.includes(i)),
      called: [], turn: gone.includes(first) ? nextAlive(first, gone) : first, lines: Array(n).fill(0), winners: [],
      gone, rm: [],
    });
  }

  function hostLeave(idx) {
    const s = snapRef.current;
    if (!s || s.gone.includes(idx)) return;
    const gone = [...s.gone, idx];
    if (n - gone.length < 2) { setEnded('Everyone else left the game'); return; }
    if (s.phase === 'over') return publish({ ...s, gone });
    boardsRef.current[idx] = null;
    const ready = s.ready.map((r, i) => r || i === idx);
    const turn = s.turn === idx ? nextAlive(idx, gone) : s.turn;
    const lines = s.lines.map((l, i) => (i === idx ? 0 : l));
    publish({ ...s, gone, ready, turn, lines, phase: s.phase === 'setup' && ready.every(Boolean) ? 'play' : s.phase });
  }

  function hostHandle(from, m) {
    const s = snapRef.current;
    if (!s || !Number.isInteger(from) || from < 0 || from >= n) return;
    if (m.t === 'board') {
      if (s.phase !== 'setup' || s.ready[from] || !isBoard(m.b)) return;
      boardsRef.current[from] = m.b.slice();
      const ready = s.ready.map((r, i) => r || i === from);
      publish({ ...s, ready, phase: ready.every(Boolean) ? 'play' : 'setup' });
    } else if (m.t === 'call') {
      const v = m.n;
      if (s.phase !== 'play' || from !== s.turn || !Number.isInteger(v) || v < 1 || v > N || s.called.includes(v)) return;
      const called = [...s.called, v];
      const set = new Set(called);
      const lines = boardsRef.current.map((b) => (b ? doneLines(b, set).length : 0));
      const winners = lines.map((l, i) => (l >= WIN_LINES ? i : -1)).filter((i) => i >= 0);
      if (winners.length) {
        publish({ ...s, called, lines, winners, phase: 'over', turn: null, wins: s.wins.map((w, i) => (winners.includes(i) ? w + 1 : w)) });
      } else {
        publish({ ...s, called, lines, turn: nextAlive(s.turn, s.gone || []) });
      }
    } else if (m.t === 'next') {
      if (s.phase !== 'over') return;
      if (from === 0) startRound(s.round + 1, s.wins, s.gone);
      else if (!(s.rm || []).includes(from)) publish({ ...s, rm: [...(s.rm || []), from] }); // a vote, not a start
    }
  }

  useEffect(() => {
    if (isHost) startRound(0, Array(n).fill(0), []);
    return tp.subscribe({
      onMessage: (from, m) => {
        if (isHost) hostHandle(from, m);
        else if (m.t === 'state' && m.s && Array.isArray(m.s.called)) {
          snapRef.current = m.s;
          setSnap(m.s);
        }
      },
      onEnd: (why) => setEnded(why),
      onLeave: hostLeave,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The computer takes its turn after a short pause.
  useEffect(() => {
    if (!solo || !snap || snap.phase !== 'play' || snap.turn !== 1) return undefined;
    const t = setTimeout(() => {
      const s = snapRef.current;
      if (!s || s.phase !== 'play' || s.turn !== 1) return;
      hostHandle(1, { t: 'call', n: botPick(boardsRef.current[1], s.called) });
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  // Sounds and haptics react to state changes, so every phone hears the same things.
  useEffect(() => {
    if (!snap) return;
    const p = prevRef.current;
    if (snap.round !== p.round) setBoard(null);
    const myLines = snap.lines[me] ?? 0;
    if (snap.called.length > p.called && snap.round === p.round) {
      if (myLines > p.lines) { sfx.great(); haptic([20, 30, 40]); } else { sfx.select(); haptic(12); }
    }
    if (snap.phase === 'over' && p.phase !== 'over') {
      if (snap.winners.includes(me)) { sfx.win(); haptic([30, 40, 60]); } else sfx.lose();
    } else if (snap.phase === 'play' && online && snap.turn === me && p.turn !== me) {
      sfx.turn();
    } else if (snap.phase === 'play' && p.phase === 'setup' && online) {
      sfx.lock();
    }
    prevRef.current = { called: snap.called.length, phase: snap.phase, round: snap.round, turn: snap.turn, lines: myLines };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  useEffect(() => {
    if (solo && snap?.phase === 'over' && recorded.current !== snap.round) {
      recorded.current = snap.round;
      onSoloResult?.('bingo', { won: snap.winners.includes(0), guesses: snap.called.length });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  // ---------- actions ----------
  const toHost = (m) => (isHost ? hostHandle(me, m) : tp.send(0, m));
  const lock = (cells) => {
    sfx.lock();
    haptic(25);
    setBoard(cells);
    toHost({ t: 'board', b: cells });
  };
  const callNumber = (v) => {
    if (!snapRef.current || snapRef.current.turn !== me) return;
    toHost({ t: 'call', n: v });
  };

  // ---------- render ----------
  const shell = (children) => (
    <section className="screen" style={{ '--accent': BINGO.accent }}>
      <Header title="Cross Out" onBack={onExit} right={<RulesButton gameId="bingo" />} />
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

  const names = baseNames.map((nm, i) => (snap.gone?.includes(i) ? `${nm} (left)` : nm));
  const board_ = (
    <Scoreboard names={names} wins={snap.wins} turn={snap.phase === 'play' ? snap.turn : null} me={online ? me : null} turnLabel="calling" />
  );
  const linesRow = (
    <p className="hint">
      Lines: {names.map((nm, i) => <span key={i}><b>{nm}</b> {snap.lines[i]}{i < n - 1 ? ' · ' : ''}</span>)}
    </p>
  );

  if (snap.phase === 'setup') {
    if (!board && !snap.ready[me]) {
      return shell(
        <>
          {!solo && board_}
          <h2 className="h2">Fill your board</h2>
          <p className="hint">Place the numbers 1 to 25 in any order. Nobody else sees your board.</p>
          <BoardSetup onDone={lock} />
        </>
      );
    }
    return shell(
      <>
        {board_}
        <div className="center">
          <div className="spinner" />
          <p className="hint">Waiting for everyone to lock their boards… ({snap.ready.filter(Boolean).length}/{n})</p>
        </div>
      </>
    );
  }

  const last = snap.called[snap.called.length - 1];
  const myLines = board ? doneLines(board, snap.called).length : 0;

  if (snap.phase === 'play') {
    const myTurn = snap.turn === me;
    return shell(
      <>
        {board_}
        <Letters n={myLines} />
        <div className="turnbar"><span>{myTurn ? 'Your turn: tap a number on your board' : `${names[snap.turn]} is calling…`}</span></div>
        {last !== undefined && <div className="lastcall" aria-live="polite"><small>Last called</small><b>{last}</b></div>}
        {board && <Board board={board} called={snap.called} last={last} pickable={myTurn} onPick={callNumber} />}
        {linesRow}
        {snap.called.length > 0 && (
          <div className="called" aria-label="Called numbers">
            {[...snap.called].reverse().map((v) => <i key={v}>{v}</i>)}
          </div>
        )}
      </>
    );
  }

  // Round over
  const voted = online && !isHost && (snap.rm || []).includes(me);
  const need = n - 1 - (snap.gone || []).length;
  const iWon = snap.winners.includes(me);
  const winNames = snap.winners.map((i) => names[i]).join(' & ');
  const title = snap.winners.length > 1
    ? `Draw: ${winNames}`
    : solo ? (iWon ? 'BINGO! You win' : 'Computer got BINGO') : iWon ? 'BINGO! You win' : `${winNames} got BINGO`;
  return shell(
    <>
      {board_}
      <div className="center">
        {iWon && <Confetti />}
        <h2 className={`bigtxt ${iWon ? 'good' : 'bad'}`}>{title}</h2>
        <Letters n={snap.lines[me] ?? 0} />
        {linesRow}
        <p className="hint">{snap.called.length} numbers called</p>
        <div className="actions">
          <button className="btn" disabled={voted} onClick={() => { sfx.start(); toHost({ t: 'next' }); }}>
            {solo ? 'Play again' : !online || isHost ? `Next round${online && need > 0 ? ` (${(snap.rm || []).length}/${need} ready)` : ''}` : voted ? 'Waiting for host…' : "I'm ready for the next round"}
          </button>
          <button className="btn ghost" onClick={onExit}>Home</button>
        </div>
        <AdSlot />
      </div>
    </>
  );
}
