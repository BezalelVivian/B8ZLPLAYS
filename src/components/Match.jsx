import { useEffect, useRef, useState } from 'react';
import { sfx, haptic } from '../lib/audio.js';
import Header from './Header.jsx';
import Scoreboard from './Scoreboard.jsx';
import Confetti from './Confetti.jsx';
import AdSlot from './AdSlot.jsx';
import { GameIcon, Icon } from './Icons.jsx';
import { RulesButton } from './RulesSheet.jsx';

const GIVEUP = '__giveup__';

// The keeper rotates each round, skipping anyone who has left.
function pickKeeper(round, n, gone) {
  for (let k = 0; k < n; k++) {
    const idx = (round + k) % n;
    if (!gone.includes(idx)) return idx;
  }
  return 0;
}

function nextTurn(from, keeper, out, n) {
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n;
    if (idx !== keeper && !out.includes(idx)) return idx;
  }
  return from;
}

// Engine for every "secret" game, for 1 to 6 players.
//  * The HOST device (online host, or the only device in solo/local) owns the public
//    state: whose turn, history, scores. It broadcasts a snapshot after every change.
//  * The KEEPER's device alone holds the secret and answers each guess with a hint.
//  * The secret is sent to anyone else only when the round is over.
export default function Match({ def, tp, soloOpts, onSoloResult, onExit }) {
  const { mode, n, me, isHost, names: baseNames } = tp;
  const online = mode === 'online';
  const local = mode === 'local';
  const solo = mode === 'solo';

  const [snap, setSnap] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [ack, setAck] = useState('');
  const [ended, setEnded] = useState(null);
  const snapRef = useRef(null);
  const secretRef = useRef(null);
  const busyRef = useRef(false);
  const pendingRef = useRef(null);
  const prevRef = useRef({ hist: 0, phase: null, turn: null });
  const recorded = useRef(-1);

  // ---------- host side ----------
  function publish(s) {
    snapRef.current = s;
    setSnap(s);
    setWaiting(false);
    if (online && isHost) tp.broadcast({ t: 'state', s });
  }

  function startRound(round, wins, gone = [], notice = '') {
    const keeper = solo ? -1 : pickKeeper(round, n, gone);
    secretRef.current = null;
    busyRef.current = false;
    pendingRef.current = null;
    // players who left are treated as "out" for the whole round
    let s = { round, keeper, phase: 'setup', config: null, history: [], turn: null, out: gone.slice(), outcome: null, wins, gone, rm: [], notice };
    if (solo) {
      const r = def.randomSecret(soloOpts || {});
      secretRef.current = r.secret;
      s = { ...s, phase: 'play', config: r.config, turn: 0 };
    }
    publish(s);
  }

  function evaluateSecret(g, cfg, history, last, secret) {
    if (g === GIVEUP) return { res: { out: true, over: false, won: false, fb: null }, secret: last ? secret : undefined };
    let res;
    try {
      res = def.evaluate(secret, g, cfg, history);
    } catch {
      res = { error: true };
    }
    if (res.error) return { res };
    return { res, secret: res.over || (res.out && last) ? secret : undefined };
  }

  function finishEval(from, g, res, secret) {
    busyRef.current = false;
    pendingRef.current = null;
    const s = snapRef.current;
    if (res.error) return publish({ ...s });
    const entry = g === GIVEUP ? null : { g, fb: res.fb, by: from };
    const history = entry ? [...s.history, entry] : s.history;
    const out = res.out ? [...s.out, from] : s.out;
    const guessers = [...Array(n).keys()].filter((i) => i !== s.keeper);
    let over = !!res.over;
    let won = !!res.won;
    if (!over && guessers.every((i) => out.includes(i))) {
      over = true;
      won = false;
    }
    if (over) {
      const winner = won ? from : s.keeper;
      const wins = s.wins.map((w, i) => (i === winner ? w + 1 : w));
      publish({ ...s, history, out, phase: 'over', turn: null, wins, outcome: { won, by: won ? from : null, winner, secret: secret ?? secretRef.current, gaveUp: g === GIVEUP } });
    } else {
      publish({ ...s, history, out, turn: nextTurn(from, s.keeper, out, n) });
    }
  }

  function hostHandle(from, m) {
    const s = snapRef.current;
    if (!s) return;
    if (m.t === 'ready') {
      if (s.phase === 'setup' && from === s.keeper && (!def.validConfig || def.validConfig(m.config))) {
        publish({ ...s, phase: 'play', config: m.config, turn: nextTurn(s.keeper, s.keeper, s.out, n) });
      }
    } else if (m.t === 'guess' || m.t === 'giveup') {
      if (s.phase !== 'play' || from !== s.turn || busyRef.current) return;
      const g = m.t === 'giveup' ? GIVEUP : m.g;
      const guessers = [...Array(n).keys()].filter((i) => i !== s.keeper);
      const last = guessers.filter((i) => !s.out.includes(i)).length === 1;
      busyRef.current = true;
      const keeperHere = solo || local || s.keeper === me;
      if (keeperHere) {
        const r = evaluateSecret(g, s.config, s.history, last, secretRef.current);
        finishEval(from, g, r.res, r.secret);
      } else {
        pendingRef.current = { from, g };
        tp.send(s.keeper, { t: 'eval', g, last, history: s.history, config: s.config });
      }
    } else if (m.t === 'evalres') {
      const p = pendingRef.current;
      if (p && from === s.keeper && m.res && typeof m.res === 'object') finishEval(p.from, p.g, m.res, m.secret);
    } else if (m.t === 'next') {
      if (s.phase !== 'over') return;
      if (from === 0) startRound(s.round + 1, s.wins, s.gone);
      else if (!(s.rm || []).includes(from)) publish({ ...s, rm: [...(s.rm || []), from] }); // a vote, not a start
    }
  }

  function hostLeave(idx) {
    const s = snapRef.current;
    if (!s || s.gone.includes(idx)) return;
    const gone = [...s.gone, idx];
    if (n - gone.length < 2) { setEnded('Everyone else left the game'); return; }
    const who = baseNames[idx];
    const p = pendingRef.current;
    if (p && (p.from === idx || s.keeper === idx)) { pendingRef.current = null; busyRef.current = false; }
    if (s.phase === 'over') return publish({ ...s, gone });
    if (idx === s.keeper) return startRound(s.round + 1, s.wins, gone, `${who} (keeper) left, so that round was skipped.`);
    const out = s.out.includes(idx) ? s.out : [...s.out, idx];
    const guessers = [...Array(n).keys()].filter((i) => i !== s.keeper);
    if (guessers.every((i) => out.includes(i))) return startRound(s.round + 1, s.wins, gone, `${who} left and nobody was still guessing, so that round was skipped.`);
    publish({ ...s, gone, out, turn: s.phase === 'play' && s.turn === idx ? nextTurn(idx, s.keeper, out, n) : s.turn });
  }

  // ---------- guest side ----------
  function guestHandle(m) {
    if (m.t === 'state') {
      snapRef.current = m.s;
      setSnap(m.s);
      setWaiting(false);
    } else if (m.t === 'eval') {
      const r = evaluateSecret(m.g, m.config, m.history, m.last, secretRef.current);
      tp.send(0, { t: 'evalres', ...r });
    }
  }

  useEffect(() => {
    if (isHost) startRound(0, Array(n).fill(0), []);
    const off = tp.subscribe({
      onMessage: (from, m) => (isHost ? hostHandle(from, m) : guestHandle(m)),
      onEnd: (why) => setEnded(why),
      onLeave: hostLeave,
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sounds react to state changes, so every device hears the same events.
  useEffect(() => {
    if (!snap) return;
    const p = prevRef.current;
    if (snap.history.length > p.hist && snap.round === p.round) {
      const last = snap.history[snap.history.length - 1];
      const s = def.sound?.(last);
      if (s) sfx[s]();
      haptic(15);
    }
    if (snap.phase === 'over' && p.phase !== 'over') {
      if (snap.outcome.won) { sfx.win(); haptic([30, 40, 60]); } else sfx.lose();
    } else if (snap.phase === 'play' && online && snap.turn === me && p.turn !== me) {
      sfx.turn();
    } else if (snap.phase === 'play' && p.phase === 'setup' && online) {
      sfx.lock();
    }
    prevRef.current = { hist: snap.history.length, phase: snap.phase, turn: snap.turn, round: snap.round };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  useEffect(() => {
    if (solo && snap?.phase === 'over' && recorded.current !== snap.round) {
      recorded.current = snap.round;
      onSoloResult?.(def.statKey ? def.statKey(snap.config) : def.id, { won: snap.outcome.won, guesses: snap.history.length });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap]);

  // ---------- actions ----------
  const sendToHost = (actor, m) => (isHost ? hostHandle(actor, m) : tp.send(0, m));
  const actorNow = () => (online ? me : snapRef.current.turn);

  function submitSecret(secret, cfg) {
    secretRef.current = secret;
    sfx.lock();
    haptic(25);
    sendToHost(online ? me : snap.keeper, { t: 'ready', config: cfg });
  }
  function submitGuess(g) {
    if (waiting) return;
    if (!def.sound) sfx.tap();
    if (!isHost) setWaiting(true);
    sendToHost(actorNow(), { t: 'guess', g });
  }
  function giveUp() {
    sfx.back();
    if (!isHost) setWaiting(true);
    sendToHost(actorNow(), { t: 'giveup' });
  }
  function nextRound() {
    sfx.start();
    sendToHost(online ? me : 0, { t: 'next' });
  }

  // ---------- render ----------
  const accent = { '--accent': def.accent };
  const shell = (children) => (
    <section className="screen" style={accent}>
      <Header title={def.name} onBack={onExit} right={<RulesButton gameId={def.id} />} />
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
  const Row = def.Row;
  const roleLine = !solo && (
    <>
      <p className="roleline">Round {snap.round + 1} · Keeper: <b>{names[snap.keeper]}</b></p>
      {snap.notice && <p className="hint">{snap.notice}</p>}
    </>
  );
  const iAmKeeper = online ? snap.keeper === me : false;
  const myTurn = online ? snap.turn === me : true;
  const turnKey = `${snap.round}:${snap.history.length}`;
  const needPass = local && snap.phase === 'play' && ack !== turnKey && (n > 2 || snap.history.length === 0);
  const board = (
    <Scoreboard names={names} wins={snap.wins} keeper={snap.keeper} turn={snap.phase === 'play' ? snap.turn : null} me={online ? me : null} />
  );

  // Phase: choose the secret
  if (snap.phase === 'setup') {
    const keeperName = names[snap.keeper];
    if (online && !iAmKeeper) {
      return shell(<>{board}{roleLine}<div className="center"><div className="spinner" /><p className="hint"><b>{keeperName}</b> is the keeper and is choosing a secret {def.secretLabel}. You will be guessing it.</p></div></>);
    }
    return shell(
      <>
        {!solo && board}
        {roleLine}
        <h2 className="h2">{online ? 'You are the keeper' : `${keeperName} is the keeper`}</h2>
        <p className="hint">
          {online
            ? `Choose a secret ${def.secretLabel} and lock it in. The others will try to guess it. Do not tell anyone!`
            : `${keeperName}: choose a secret ${def.secretLabel} and lock it in. Everyone else, look away!`}
        </p>
        <def.Setup onDone={submitSecret} />
      </>
    );
  }

  // Phase: hand the phone over (same-phone mode)
  if (needPass) {
    const who = names[snap.turn];
    return shell(
      <>
        {board}
        <div className="center">
          <div className="lockicon">{Icon.lock}</div>
          <h2 className="h2">{snap.history.length === 0 ? 'Secret locked' : `Next up: ${who}`}</h2>
          <p className="hint">Hand the phone to <strong>{who}</strong>. The secret stays hidden.</p>
          <button className="btn wide" onClick={() => { sfx.pass(); setAck(turnKey); }}>I'm {who}, ready</button>
        </div>
      </>
    );
  }

  // Phase: guessing
  if (snap.phase === 'play') {
    const turnName = names[snap.turn];
    const canGuess = myTurn && !waiting;
    const banner = solo ? `Guess ${snap.history.length + 1}` : online ? (myTurn ? 'Your turn to guess' : `${turnName} is guessing`) : `${turnName}'s turn`;
    const stillIn = !snap.out.includes(snap.turn);
    return shell(
      <>
        {!solo && board}
        {roleLine}
        <div className="turnbar"><GameIcon id={def.id} size={18} /> <span>{banner}</span></div>
        <p className="goalhint">{iAmKeeper ? `You are the keeper. Your secret ${def.secretLabel} is locked and hidden. Watch them guess!` : def.goal}</p>
        <def.Guess config={snap.config} history={snap.history} onGuess={submitGuess} disabled={!canGuess || iAmKeeper || !stillIn} names={names} mode={mode} round={snap.round} />
        {waiting && <p className="hint">Checking…</p>}
        <div className="history">
          {[...snap.history].reverse().map((h, i) => <Row key={snap.history.length - i} entry={h} names={names} config={snap.config} />)}
        </div>
        {myTurn && !iAmKeeper && snap.history.length > 0 && (
          <button className="chip" onClick={giveUp} disabled={waiting}>{solo ? 'Give up' : "I'm out this round"}</button>
        )}
      </>
    );
  }

  // Phase: round over
  const o = snap.outcome;
  const voted = online && !isHost && (snap.rm || []).includes(me);
  const need = n - 1 - (snap.gone || []).length;
  const winnerName = o.winner >= 0 ? names[o.winner] : null;
  const title = solo
    ? o.won ? 'Cracked it!' : o.gaveUp ? 'Gave up' : 'Out of guesses'
    : o.won ? `${names[o.by]} cracked it!` : 'Nobody got it';
  return shell(
    <>
      {!solo && board}
      <div className="center">
        {o.won && <Confetti />}
        <h2 className={`bigtxt ${o.won ? 'good' : 'bad'}`}>{title}</h2>
        <p className="hint">The {def.secretLabel} was</p>
        <div className="reveal">{def.reveal(o.secret)}</div>
        <p className="hint">
          {snap.history.length} guess{snap.history.length === 1 ? '' : 'es'}
          {!solo && winnerName && <> · point to <strong>{winnerName}</strong></>}
        </p>
        <div className="actions">
          <button className="btn" onClick={nextRound} disabled={voted}>
            {solo ? 'Play again' : !online || isHost ? `Next round${online && need > 0 ? ` (${(snap.rm || []).length}/${need} ready)` : ''}` : voted ? 'Waiting for host…' : "I'm ready for the next round"}
          </button>
          <button className="btn ghost" onClick={onExit}>Home</button>
        </div>
        <AdSlot />
      </div>
    </>
  );
}
