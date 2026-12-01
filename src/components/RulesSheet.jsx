import { useEffect, useState } from 'react';
import { HOWTO, byId } from '../games/registry.js';
import { GameIcon } from './Icons.jsx';
import { sfx } from '../lib/audio.js';

// Full "How to play" sheet: goal, steps, example, scoring.
export function RulesSheet({ gameId, onClose }) {
  const g = byId(gameId);
  const h = HOWTO[gameId];
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose} role="dialog" aria-modal="true" aria-label={`How to play ${g.name}`}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <span className="sheet-ico"><GameIcon id={gameId} size={26} /></span>
          <div>
            <small>How to play</small>
            <h2>{g.name}</h2>
          </div>
        </div>
        <p className="goal"><b>Goal:</b> {h.goal}</p>
        <h3>Steps</h3>
        <ol>{h.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <div className="example"><b>Example</b><p>{h.example}</p></div>
        {h.scoring.length > 0 && (<><h3>Points</h3><ul>{h.scoring.map((s, i) => <li key={i}>{s}</li>)}</ul></>)}
        {h.fair.length > 0 && (<><h3>Fair play</h3><ul>{h.fair.map((s, i) => <li key={i}>{s}</li>)}</ul></>)}
        <button className="btn wide" onClick={() => { sfx.select(); onClose(); }}>Got it</button>
      </div>
    </div>
  );
}

// A small "?" button that opens the rules.
export function RulesButton({ gameId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="iconbtn" aria-label="How to play" onClick={() => { sfx.select(); setOpen(true); }}>
        <span className="qmark">?</span>
      </button>
      {open && <RulesSheet gameId={gameId} onClose={() => setOpen(false)} />}
    </>
  );
}
