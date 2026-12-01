import { useState } from 'react';
import { sfx } from '../lib/audio.js';

// Masked input so nobody can read the secret over a shoulder.
export default function SecretField({ value, onChange, placeholder, inputMode, maxLength }) {
  const [show, setShow] = useState(false);
  return (
    <div className="inputrow">
      <input
        className="field"
        type={show ? 'text' : 'password'}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="btn ghost"
        onClick={() => {
          sfx.tap();
          setShow((s) => !s);
        }}
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}
