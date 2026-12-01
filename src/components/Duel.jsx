import { useEffect, useRef, useState } from 'react';
import { sfx, haptic } from '../lib/audio.js';
import { rate, fmtTime, fmtTarget, fmtDiff, randomTarget, eventTime, isFast, FAST_MIN } from '../lib/timing.js';
import Header from './Header.jsx';
import Scoreboard from './Scoreboard.jsx';
import Confetti from './Confetti.jsx';
import AdSlot from './AdSlot.jsx';
import { Icon } from './Icons.jsx';
import { RulesButton } from './RulesSheet.jsx';
import { TIMER } from '../games/registry.js';

const ACCENT = { '--accent': TIMER.accent };

// Blind Timer for 2 to 6 players: everyone tries the same target, smallest error wins.
// Same phone: players take turns, results stay hidden until everyone has played.
// Online: everyone plays on their own phone; the host collects and reveals the results.
export default function Duel({ tp, initialTarget, isRandom, onExit }) {
  const { mode, n, me, isHost, names: baseNames } = tp;
  const online = mode === 'online';

  const [snap, setSnap] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | running | locked
  const [ack, setAck] = useState('');
  const [notice, setNotice] = useState('');
  const [ended, setEnded] = useState(null);
  const snapRef = useRef(null);
  const resultsRef = useRef(Array(n).fill(null));
  const startRef = useRef(0);
  const prevRef = useRef({ phase: null, round: -1 });
  const roundAtRef = useRef(Date.now());

  function publish(s) {
    snapRef.current = s;
    setSnap(s);
    if (online && isHost) tp.broadcast({ t: 'state', s });
  }

  function startRound(round, target, wins, gone = []) {
    resultsRef.current = Array(n).fill(null);
    roundAtRef.current = Date.now();
    // players who left count as finished with no result, so they never block a round
    publish({ round, target, done: Array.from({ length: n }, (_, i) => gone.includes(i)), phase: 'play', results: null, winners: [], wins, gone, rm: [] });
    setPhase('idle');
  }

  function settle(s, done) {
    const res = resultsRef.current;
    const ids = res.map((r, i) => (r ? i : -1)).filter((i) => i >= 0);
    if (!ids.length) return publish({ ...s, done });
    const ms = ids.map((i) => Math.round(res[i].err * 1000));
    const best = Math.min(...ms);
    const winners = ids.filter((_, k) => ms[k] === best);
    const wins = s.wins.map((w, i) => (winners.includes(i) ? w + 1 : w));
    publish({ ...s, done, phase: 'compare', results: res, winners, wins });
  }

  function hostLeave(idx) {
    const s = snapRef.current;
    if (!s || s.gone.includes(idx)) return;
    const gone = [...s.gone, idx];
    if (n - gone.length < 2) { setEnded('Everyone else left the game'); return; }
    const done = s.done.map((d, i) => d || i === idx);
    const s2 = { ...s, gone, done };
    if (s.phase === 'play' && done.every(Boolean)) settle(s2, done);
    else publish(s2);
  }

  function hostHandle(from, m) {
    const s = snapRef.current;
    if (!s) return;
    if (m.t === 'res') {
      const r = m.res;
      const el = r && r.elapsed;
      if (typeof el !== 'number' || !Number.isFinite(el) || el < 0 || el > 600) return;
      if (s.phase !== 'play' || s.done[from]) return;
      // A guest cannot have run the clock for longer than the round has existed. This catches
      // impossible values; it cannot stop a determined cheater (that needs a server).
      if (online && from !== 0 && el > (Date.now() - roundAtRef.current) / 1000 + 1.5) return;
      // The host works out the error itself instead of trusting the guest's numbers.
      const diff = el - s.target;
      resultsRef.current[from] = { elapsed: el, diff, err: Math.abs(diff) };
      const done = s.done.map((d, i) => d || i === from);
      if (done.every(Boolean)) settle(s, done);
      else publish({ ...s, done });
    } else if (m.t === 'next') {
      if (s.phase !== 'compare') return;
      if (from === 0) startRound(s.round + 1, isRandom ? randomTarget() : s.target, s.wins, s.gone);
      else if (!(s.rm || []).includes(from)) publish({ ...s, rm: [...(s.rm || []), from] }); // a vote, not a start
    }
  }

  useEffect(() => {
    if (isHost) startRound(0, initialTarget, Array(n).fill(0), []);
    return tp.subscribe({
      onMessage: (from, m) => {
        if (isHost) hostHandle(from, m);
        else if (m.t === 'state') {
          snapRef.current = m.s;
          setSnap(m.s);
          if (m.s.phase === 'play' && prevRef.current.round !== m.s.round) setPhase('idle');
        }
      },
      onEnd: setEnded,
      onLeave: hostLeave,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Void the attempt if the screen is hidden while the clock runs.
  useEffect(() => {
    if (phase !== 'running') return undefined;
    const onHide = () => {
      if (document.hidden) {
        setNotice('Attempt voided: the screen lost focus. Tap START again.');
        setPhase('idle');
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [phase]);

  useEffect(() => {
    if (!snap) return;
    const p = prevRef.current;
    if (snap.phase === 'compare' && p.phase !== 'compare') {
      const iWon = online ? snap.winners.includes(me) : true;
      if (iWon) { sfx.win(); haptic([30, 40, 60]); } else sfx.lose();
    }
    prevRef.current = { phase: snap.phase, round: snap.round };
  }, [snap, online, me]);

  const names = snap ? baseNames.map((nm, i) => (snap.gone?.includes(i) ? `${nm} (left)` : nm)) : baseNames;
  const turn = snap ? snap.done.findIndex((d) => !d) : -1; // local: whose go
  const actor = online ? me : turn;

  function press(e) {
    const now = eventTime(e);
    e.preventDefault();
    if (phase === 'idle') {
      setNotice('');
      startRef.current = now;
      setPhase('running');
      sfx.start();
      haptic(20);
    } else if (phase === 'running') {
      const elapsed = (now - startRef.current) / 1000;
      if (isFast(snapRef.current.target) && elapsed < FAST_MIN) return; // touch bounce
      const diff = elapsed - snapRef.current.target;
      const res = { elapsed, diff, err: Math.abs(diff) };
      sfx.stop();
      haptic(30);
      setPhase('locked');
      if (isHost) hostHandle(actor, { t: 'res', res });
      else tp.send(0, { t: 'res', res });
      if (!online) setPhase('idle'); // next local player starts fresh
    }
  }

  const shell = (children) => (
    <section className="screen" style={ACCENT}>
      <Header title="Blind Timer" onBack={onExit} right={<RulesButton gameId="timer" />} />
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

  const fast = isFast(snap.target);
  const board = <Scoreboard names={names} wins={snap.wins} me={online ? me : null} />;
  const targetPill = <div className="targetpill">{fast ? 'Level' : 'Target'} <strong>{fmtTarget(snap.target)}</strong></div>;

  if (snap.phase === 'compare') {
    const rows = snap.results
      .map((r, i) => (r ? { i, r, tier: rate(r.err, fast), d: fmtDiff(r.diff), ms: Math.round(r.err * 1000) } : null))
      .filter(Boolean)
      .sort((a, b) => a.ms - b.ms);
    const voted = online && !isHost && (snap.rm || []).includes(me);
    const need = n - 1 - (snap.gone || []).length;
    const tie = snap.winners.length > 1;
    const title = tie ? (snap.winners.length === rows.length ? "It's a tie!" : `${snap.winners.map((w) => names[w]).join(' & ')} tie`) : `${names[snap.winners[0]]} wins`;
    return shell(
      <>
        {board}
        {targetPill}
        <div className="center">
          <Confetti />
          <h2 className="bigtxt good">{title}</h2>
          <div className="duelrows">
            {rows.map((x, rank) => (
              <div key={x.i} className={`duelrow ${snap.winners.includes(x.i) ? 'win' : ''}`}>
                <span className="rank">{rank + 1}</span>
                <strong>{names[x.i]}{online && x.i === me ? ' (you)' : ''}</strong>
                <span className="mono">{fast ? `${x.ms}ms` : fmtTime(x.r.elapsed)}</span>
                <span className="dd" style={{ color: x.tier.color }}>{fast ? '' : `${x.d.text} ${x.d.label} · `}{x.tier.name}</span>
              </div>
            ))}
          </div>
          <div className="actions">
            <button className="btn" disabled={voted} onClick={() => { sfx.start(); if (isHost) hostHandle(0, { t: 'next' }); else tp.send(0, { t: 'next' }); }}>
              {isHost || !online ? `Rematch${online && need > 0 ? ` (${(snap.rm || []).length}/${need} ready)` : ''}` : voted ? 'Waiting for host…' : "I'm ready for a rematch"}
            </button>
            <button className="btn ghost" onClick={onExit}>Home</button>
          </div>
          <AdSlot />
        </div>
      </>
    );
  }

  // Online: I've finished, waiting for others.
  if (online && snap.done[me]) {
    const left = snap.done.filter((d) => !d).length;
    return shell(
      <>
        {board}
        {targetPill}
        <div className="center">
          <div className="spinner" />
          <p className="hint">You're locked in. Waiting for {left} more player{left === 1 ? '' : 's'}…</p>
        </div>
      </>
    );
  }

  // Local: hand-over screen before each player's turn.
  const passKey = `${snap.round}:${turn}`;
  if (!online && phase === 'idle' && ack !== passKey) {
    return shell(
      <>
        {board}
        {targetPill}
        <div className="center">
          <div className="lockicon">{Icon.lock}</div>
          <h2 className="h2">{turn === 0 ? `${names[turn]} goes first` : `Pass to ${names[turn]}`}</h2>
          <p className="hint">Results stay hidden until everyone has played.</p>
          <button className="btn wide" onClick={() => { sfx.pass(); setAck(passKey); }}>I'm {names[turn]}, ready</button>
        </div>
      </>
    );
  }

  const who = online ? 'Your turn' : `${names[turn]}'s turn`;
  return shell(
    <>
      {board}
      {targetPill}
      <p className="hint">
        {notice || (fast ? (phase === 'idle' ? `${who}. Tap START, then STOP as fast as you can!` : 'Now! Tap STOP!') : phase === 'idle' ? `${who}. Tap START. The clock is hidden.` : `Tap STOP when you think ${fmtTarget(snap.target)} has passed.`)}
      </p>
      <div className="buzzer-wrap">
        <button className={`buzzer ${phase === 'running' ? 'running' : ''}`} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
          {phase === 'idle' ? 'START' : 'STOP'}
        </button>
      </div>
    </>
  );
}
