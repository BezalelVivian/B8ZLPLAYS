import { useState } from 'react';
import SecretField from './SecretField.jsx';
import { randomWord } from '../lib/words.js';
import { sfx } from '../lib/audio.js';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function Setup({ onDone }) {
  const [val, setVal] = useState('');
  const ok = val.length >= 3 && val.length <= 10;
  return (
    <div className="stack">
      <p className="label">Your secret word</p>
      <p className="hint left">3 to 10 letters, A-Z only. Others will see only the word length.</p>
      <SecretField value={val} onChange={(v) => setVal(v.toUpperCase().replace(/[^A-Za-z]/g, '').slice(0, 10))} placeholder="e.g. PILLOW" maxLength={10} />
      <button className="btn wide" disabled={!ok} onClick={() => onDone(val, { len: val.length })}>
        Lock it in
      </button>
    </div>
  );
}

function Guess({ config, history, onGuess, disabled }) {
  const [wordMode, setWordMode] = useState(false);
  const [word, setWord] = useState('');
  const letters = history.filter((h) => h.g.kind === 'letter');
  const state = Object.fromEntries(letters.map((h) => [h.g.v, h.fb.present ? 'yes' : 'no']));
  const wrong = letters.filter((h) => !h.fb.present).length;
  const present = letters.filter((h) => h.fb.present).map((h) => h.g.v);

  return (
    <div className="stack">
      <div className="blanks" aria-label={`${config.len} letter word`}>
        {Array.from({ length: config.len }, (_, i) => <i key={i} />)}
      </div>
      <p className="hint wrongcount">Wrong letters so far: <strong>{wrong}</strong></p>
      {present.length > 0 && <p className="hint">In the word: <strong>{present.join(' ')}</strong></p>}

      {!wordMode ? (
        <>
          <div className="keys">
            {ALPHA.map((L) => (
              <button key={L} className={`key ${state[L] || ''}`} disabled={disabled || !!state[L]} onClick={() => onGuess({ kind: 'letter', v: L })}>
                {L}
              </button>
            ))}
          </div>
          <button className="btn ghost wide" disabled={disabled} onClick={() => { sfx.select(); setWordMode(true); }}>
            I know the word (one final try)
          </button>
        </>
      ) : (
        <>
          <p className="hint">One shot. A wrong word knocks you out of this round.</p>
          <div className="inputrow">
            <input
              className="field"
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={config.len}
              placeholder={`${config.len}-letter word`}
              value={word}
              onChange={(e) => setWord(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            />
            <button className="btn" disabled={disabled || word.length !== config.len} onClick={() => onGuess({ kind: 'word', v: word })}>
              Submit
            </button>
          </div>
          <button className="chip" onClick={() => { sfx.back(); setWordMode(false); }}>Back to letters</button>
        </>
      )}
    </div>
  );
}

export default {
  id: 'letterhunt',
  name: 'Letter Hunt',
  tagline: 'Find the hidden word',
  accent: '#2EE6A6',
  goal: 'Pick a letter. You hear Present or Not present. You never hear the position.',
  secretLabel: 'word',
  validConfig: (c) => !!c && Number.isInteger(c.len) && c.len >= 3 && c.len <= 10,
  soloOptions: null,
  Setup,
  Guess,
  randomSecret: () => {
    const w = randomWord();
    return { secret: w, config: { len: w.length } };
  },
  evaluate(secret, g, config, history) {
    if (!g || (g.kind !== 'letter' && g.kind !== 'word')) return { error: true };
    if (g.kind === 'word') {
      if (typeof g.v !== 'string' || g.v.length !== config.len) return { error: true };
      const won = g.v === secret;
      return { fb: { correct: won }, over: won, won, out: !won };
    }
    if (!/^[A-Z]$/.test(g.v)) return { error: true };
    if (history.some((h) => h.g.kind === 'letter' && h.g.v === g.v)) return { error: true };
    return { fb: { present: secret.includes(g.v) }, over: false, won: false };
  },
  sound: (e) => (e.g.kind === 'word' ? (e.fb.correct ? null : 'no') : e.fb.present ? 'yes' : 'no'),
  Row({ entry, names }) {
    const { g, fb, by } = entry;
    const who = names.length > 1 ? <small>{names[by]}</small> : null;
    if (g.kind === 'word') {
      return (
        <div className={`hrow ${fb.correct ? 'fb-correct' : 'fb-no'}`}>
          <b>{g.v}</b>
          <span>{fb.correct ? 'Correct word!' : 'Wrong word, out'}</span>
          {who}
        </div>
      );
    }
    return (
      <div className={`hrow ${fb.present ? 'fb-yes' : 'fb-no'}`}>
        <b>{g.v}</b>
        <span>{fb.present ? 'Present' : 'Not present'}</span>
        {who}
      </div>
    );
  },
  reveal: (secret) => secret,
};
