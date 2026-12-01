import { useState } from 'react';
import { randomTarget } from '../lib/timing.js';
import { warmUp } from '../lib/audio.js';
import AdSlot from './AdSlot.jsx';

const PRESETS = [1, 3, 5, 10];

export default function Home({ settings, onToggle, onStart }) {
  const [custom, setCustom] = useState('');
  const customVal = parseFloat(custom);
  const customOk = customVal >= 0.5 && customVal <= 60;

  const go = (target, isRandom = false) => {
    warmUp();
    onStart({ target, isRandom });
  };

  return (
    <section className="screen">
      <header className="top">
        <h1 className="logo">BLIND<span>TIMER</span></h1>
        <div className="toggles">
          <button
            className={`chip ${settings.sound ? 'on' : ''}`}
            onClick={() => onToggle('sound')}
          >
            Sound {settings.sound ? 'on' : 'off'}
          </button>
          <button
            className={`chip ${settings.vibration ? 'on' : ''}`}
            onClick={() => onToggle('vibration')}
          >
            Vibe {settings.vibration ? 'on' : 'off'}
          </button>
        </div>
      </header>

      <p className="sub">Stop the hidden clock at the target. No peeking.</p>

      <h2 className="label">Target Stop</h2>
      <div className="grid">
        {PRESETS.map((s) => (
          <button key={s} className="card" onClick={() => go(s)}>
            {s}s
          </button>
        ))}
      </div>

      <button className="card wide" onClick={() => go(randomTarget(), true)}>
        Random target
      </button>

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
        <button className="card" disabled={!customOk} onClick={() => go(customVal)}>
          Go
        </button>
      </div>

      <AdSlot />
    </section>
  );
}
