import { useState } from 'react';
import SecretField from './SecretField.jsx';
import { sfx } from '../lib/audio.js';

const RANGES = [100, 1000, 10000];

function Setup({ onDone }) {
  const [max, setMax] = useState(1000);
  const [val, setVal] = useState('');
  const n = parseInt(val, 10);
  const ok = /^\d+$/.test(val) && n >= 1 && n <= max;
  return (
    <div className="stack">
      <p className="label">Range</p>
      <div className="chips">
        {RANGES.map((r) => (
          <button key={r} className={`chip ${max === r ? 'on' : ''}`} onClick={() => { sfx.select(); setMax(r); }}>
            1 to {r}
          </button>
        ))}
      </div>
      <p className="label">Your secret number</p>
      <SecretField value={val} onChange={(v) => setVal(v.replace(/\D/g, ''))} placeholder={`1 to ${max}`} inputMode="numeric" maxLength={String(max).length} />
      <button className="btn wide" disabled={!ok} onClick={() => onDone(n, { min: 1, max })}>
        Lock it in
      </button>
    </div>
  );
}

function Guess({ config, history, onGuess, disabled }) {
  const [val, setVal] = useState('');
  let lo = config.min;
  let hi = config.max;
  for (const h of history) {
    if (h.fb === 'higher') lo = Math.max(lo, h.g + 1);
    if (h.fb === 'lower') hi = Math.min(hi, h.g - 1);
  }
  const n = parseInt(val, 10);
  const ok = /^\d+$/.test(val) && n >= config.min && n <= config.max;
  const submit = () => {
    if (!ok || disabled) return;
    onGuess(n);
    setVal('');
  };
  return (
    <div className="stack">
      <div className="rangebox">
        <span>{lo}</span>
        <small>it is between</small>
        <span>{hi}</span>
      </div>
      <div className="inputrow">
        <input
          className="field"
          type="text"
          inputMode="numeric"
          placeholder={disabled ? 'Wait for your turn' : 'Your guess'}
          value={val}
          disabled={disabled}
          onChange={(e) => setVal(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button className="btn" disabled={!ok || disabled} onClick={submit}>Guess</button>
      </div>
    </div>
  );
}

export default {
  id: 'higherlower',
  name: 'Higher or Lower',
  tagline: 'Find the secret number',
  accent: '#B38CFF',
  goal: 'Guess the secret number. After each guess you hear Higher or Lower.',
  secretLabel: 'number',
  validConfig: (c) => !!c && c.min === 1 && RANGES.includes(c.max),
  soloOptions: { key: 'max', label: 'Range', choices: [100, 1000, 10000], fmt: (v) => `1 to ${v}`, def: 1000 },
  Setup,
  Guess,
  randomSecret: ({ max = 1000 } = {}) => ({
    secret: 1 + Math.floor(Math.random() * max),
    config: { min: 1, max },
  }),
  evaluate(secret, g, config) {
    if (!Number.isInteger(g) || g < config.min || g > config.max) return { error: true };
    if (g === secret) return { fb: 'correct', over: true, won: true };
    return { fb: g < secret ? 'higher' : 'lower', over: false, won: false };
  },
  sound: (e) => (e.fb === 'higher' ? 'higher' : e.fb === 'lower' ? 'lower' : null),
  Row({ entry, names }) {
    const { g, fb, by } = entry;
    return (
      <div className={`hrow fb-${fb}`}>
        <b>{g}</b>
        <span>{fb === 'correct' ? 'Correct!' : fb === 'higher' ? 'Go higher' : 'Go lower'}</span>
        {names.length > 1 && <small>{names[by]}</small>}
      </div>
    );
  },
  reveal: (secret) => String(secret),
};
