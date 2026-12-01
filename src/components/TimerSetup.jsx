import { useState } from 'react';
import { randomTarget } from '../lib/timing.js';

const PRESETS = [1, 3, 5, 10];

// Pick a target time. Used for solo, same-phone duel and hosting an online duel.
export default function TimerSetup({ title, onPick, onBack }) {
  const [custom, setCustom] = useState('');
  const customVal = parseFloat(custom);
  const customOk = customVal >= 0.5 && customVal <= 60;
  return (
    <section className="screen">
      <header className="top">
        <button className="chip" onClick={onBack}>Back</button>
        <h1 className="logo small">{title}</h1>
      </header>
      <h2 className="label">Target stop</h2>
      <div className="grid">
        {PRESETS.map((s) => (
          <button key={s} className="card" onClick={() => onPick(s, false)}>{s}s</button>
        ))}
      </div>
      <button className="card wide" onClick={() => onPick(randomTarget(), true)}>Random target</button>
      <div className="custom">
        <input
          type="number"
          inputMode="decimal"
          min="0.5"
          max="60"
          step="0.01"
          placeholder="Custom (0.5 - 60s)"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <button className="card" disabled={!customOk} onClick={() => onPick(Math.round(customVal * 100) / 100, false)}>
          Go
        </button>
      </div>
    </section>
  );
}
