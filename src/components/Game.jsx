import { useEffect, useRef, useState } from 'react';
import { sfx, haptic } from '../lib/audio.js';
import { rate, fmtTime, fmtTarget, fmtDiff, randomTarget, eventTime, isFast, FAST_MIN } from '../lib/timing.js';
import Header from './Header.jsx';
import Confetti from './Confetti.jsx';
import AdSlot from './AdSlot.jsx';
import { shareText } from '../lib/share.js';
import { RulesButton } from './RulesSheet.jsx';
import { TIMER } from '../games/registry.js';

// Solo Blind Timer (also used for the Daily Challenge).
export default function Game({ initialTarget, isRandom, daily, data, onRecord, onVoid, onExit }) {
  const [target, setTarget] = useState(initialTarget);
  const [phase, setPhase] = useState('idle'); // idle | running | result | void
  const [result, setResult] = useState(null);
  const [note, setNote] = useState('');
  const startRef = useRef(0);
  const fast = isFast(target);

  useEffect(() => {
    if (phase !== 'running') return undefined;
    const onHide = () => {
      if (!document.hidden) return;
      setPhase('void');
      if (daily) onVoid?.(); // the daily is one try: leaving mid-run uses it up
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [phase]);

  function onPress(e) {
    const now = eventTime(e); // capture first, before any other work
    e.preventDefault();
    if (phase === 'idle') {
      startRef.current = now;
      setPhase('running');
      sfx.start();
      haptic(20);
    } else if (phase === 'running') {
      const elapsed = (now - startRef.current) / 1000;
      if (fast && elapsed < FAST_MIN) return; // touch bounce, keep the clock running
      const diff = elapsed - target;
      const err = Math.abs(diff);
      const tier = rate(err, fast);
      const prev = data.bests[target.toFixed(2)];
      setResult({ elapsed, diff, tier, isBest: prev === undefined || err < prev });
      setPhase('result');
      onRecord(target, err, elapsed, tier.name);
      sfx.stop();
      setTimeout(() => {
        const k = tier.name === 'Perfect' ? 'perfect' : tier.name === 'Insane' || tier.name === 'Great' ? 'great' : tier.name === 'Good' ? 'good' : 'miss';
        sfx[k]();
      }, 160);
      haptic(tier.name === 'Perfect' ? [30, 40, 60] : 30);
    }
  }

  async function share() {
    const d2 = fmtDiff(result.diff);
    const text = fast
      ? `B8ZL PLAYS Fast Hands: I tapped START to STOP in ${Math.round(result.elapsed * 1000)}ms - ${result.tier.name}! Can you beat it?`
      : `${daily ? 'B8ZL PLAYS daily' : 'B8ZL PLAYS'}: target ${fmtTarget(target)}, I stopped at ${fmtTime(result.elapsed)} (${d2.text} ${d2.label}) - ${result.tier.name}! Can you beat it?`;
    const r = await shareText(text);
    setNote(r === 'copied' ? 'Copied to clipboard' : r === 'failed' ? 'Could not share' : '');
  }

  function again() {
    sfx.start();
    if (isRandom) setTarget(randomTarget());
    setResult(null);
    setPhase('idle');
  }

  const d = result ? fmtDiff(result.diff) : null;
  const best = data.bests[target.toFixed(2)];

  return (
    <section className="screen" style={{ '--accent': TIMER.accent }}>
      <Header title={daily ? 'Daily challenge' : 'Solo'} onBack={phase === 'running' ? null : onExit} right={<RulesButton gameId="timer" />} />
      <div className="targetpill">{fast ? 'Level' : 'Target'} <strong>{fmtTarget(target)}</strong>{best !== undefined && <small> · best {fast ? '' : '±'}{Math.round(best * 1000)}ms</small>}</div>

      {(phase === 'idle' || phase === 'running') && (
        <>
          <p className="hint">{phase === 'idle' ? (fast ? 'Tap START, then tap STOP as fast as you can. Tuk-tuk!' : daily ? 'One try today. Stay in the app while the clock runs. Tap START.' : 'Tap START. The clock is hidden.') : fast ? 'Now! Tap STOP!' : `Tap STOP when you think ${fmtTarget(target)} has passed.`}</p>
          <div className="buzzer-wrap">
            <button className={`buzzer ${phase === 'running' ? 'running' : ''}`} onPointerDown={onPress} onContextMenu={(e) => e.preventDefault()}>
              {phase === 'idle' ? 'START' : 'STOP'}
            </button>
          </div>
        </>
      )}

      {phase === 'void' && (
        <div className="center">
          <h2 className="bigtxt bad">Round voided</h2>
          <p className="hint">{daily ? 'You left the app while the clock was running, so today\'s try is used. Your streak is safe. Come back tomorrow.' : 'The screen lost focus, so the timing could not be trusted.'}</p>
          <div className="actions">
            {!daily && <button className="btn" onClick={again}>Try again</button>}
            <button className="btn ghost" onClick={onExit}>Home</button>
          </div>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="center">
          {result.tier.name === 'Perfect' && <Confetti />}
          <h2 className="bigtxt" style={{ color: result.tier.color }}>{result.tier.name}</h2>
          <div className="reveal">{fast ? `${Math.round(result.elapsed * 1000)}ms` : fmtTime(result.elapsed)}</div>
          {!fast && <div className="diff" style={{ color: result.tier.color }}>{d.text} <small>{d.label}</small></div>}
          {result.isBest && <div className="badge">New personal best</div>}
          <div className="actions">
            {!daily && <button className="btn" onClick={again}>{isRandom ? 'New random' : 'Again'}</button>}
            <button className="btn ghost" onClick={share}>Share</button>
            <button className="btn ghost" onClick={onExit}>Home</button>
          </div>
          {daily && <p className="hint">Daily challenge done. Come back tomorrow to keep your streak!</p>}
          {note && <p className="hint">{note}</p>}
          <AdSlot />
        </div>
      )}
    </section>
  );
}
