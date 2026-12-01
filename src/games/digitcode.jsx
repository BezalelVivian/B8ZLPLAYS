import { useState } from 'react';
import SecretField from './SecretField.jsx';

const LEN = 4;

function Setup({ onDone }) {
  const [val, setVal] = useState('');
  return (
    <div className="stack">
      <p className="label">Your secret {LEN}-digit code</p>
      <p className="hint left">Repeated digits and leading zeros are allowed.</p>
      <SecretField value={val} onChange={(v) => setVal(v.replace(/\D/g, '').slice(0, LEN))} placeholder="e.g. 4903" inputMode="numeric" maxLength={LEN} />
      <button className="btn wide" disabled={val.length !== LEN} onClick={() => onDone(val, { len: LEN })}>
        Lock it in
      </button>
    </div>
  );
}

function Guess({ config, onGuess, disabled }) {
  const [val, setVal] = useState('');
  const ok = val.length === config.len;
  const submit = () => {
    if (!ok || disabled) return;
    onGuess(val);
    setVal('');
  };
  return (
    <div className="inputrow">
      <input
        className="field mono"
        type="text"
        inputMode="numeric"
        maxLength={config.len}
        placeholder={disabled ? 'Wait for your turn' : `${config.len}-digit guess`}
        value={val}
        disabled={disabled}
        onChange={(e) => setVal(e.target.value.replace(/\D/g, '').slice(0, config.len))}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
      />
      <button className="btn" disabled={!ok || disabled} onClick={submit}>Guess</button>
    </div>
  );
}

export function scoreCode(secret, guess) {
  let pos = 0;
  const sc = {};
  const gc = {};
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) pos++;
    sc[secret[i]] = (sc[secret[i]] || 0) + 1;
    gc[guess[i]] = (gc[guess[i]] || 0) + 1;
  }
  let digits = 0;
  for (const d in gc) digits += Math.min(gc[d], sc[d] || 0);
  return { digits, pos };
}

export default {
  id: 'digitcode',
  name: 'Digit Code',
  tagline: 'Crack the 4-digit code',
  accent: '#4DA3FF',
  goal: 'Guess the 4-digit code. You hear how many digits are right, and how many are in the right place.',
  secretLabel: 'code',
  validConfig: (c) => !!c && c.len === LEN,
  soloOptions: null,
  Setup,
  Guess,
  randomSecret: () => ({
    secret: Array.from({ length: LEN }, () => Math.floor(Math.random() * 10)).join(''),
    config: { len: LEN },
  }),
  evaluate(secret, g, config) {
    if (typeof g !== 'string' || !/^\d+$/.test(g) || g.length !== config.len) return { error: true };
    const fb = scoreCode(secret, g);
    const won = fb.pos === config.len;
    return { fb, over: won, won };
  },
  sound: (e) => (e.fb.pos === 4 ? null : e.fb.digits === 0 ? 'no' : 'hint'),
  Row({ entry, names }) {
    const { g, fb, by } = entry;
    return (
      <div className={`hrow ${fb.pos === 4 ? 'fb-correct' : ''}`}>
        <b className="mono">{g}</b>
        <span>
          <em className="pill">{fb.digits}</em> right · <em className="pill">{fb.pos}</em> in place
        </span>
        {names.length > 1 && <small>{names[by]}</small>}
      </div>
    );
  },
  reveal: (secret) => secret,
};
