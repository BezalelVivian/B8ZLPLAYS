import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx, haptic } from '../../lib/audio.js';
import { todayKey } from '../../lib/timing.js';
import Header from '../../components/Header.jsx';
import Confetti from '../../components/Confetti.jsx';
import AdSlot from '../../components/AdSlot.jsx';
import { RulesButton } from '../../components/RulesSheet.jsx';
import { SUDOKU } from '../registry.js';
import { makePuzzle, hashStr } from './engine.js';

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const HINT_PENALTY = 30;

function newGame(level) {
  const daily = level === 'daily';
  const seed = daily ? hashStr(`sudoku-${todayKey()}`) : crypto.getRandomValues(new Uint32Array(1))[0];
  const { puzzle, solution } = makePuzzle(daily ? 'medium' : level, seed);
  return { puzzle, solution, vals: puzzle.slice(), notes: Array(81).fill(0) };
}

// Solo Sudoku: easy / medium / hard, plus a daily puzzle that is the same for everyone.
export default function Sudoku({ level = 'easy', onSoloResult, onExit }) {
  const [g, setG] = useState(() => newGame(level));
  const [sel, setSel] = useState(null);
  const [noteMode, setNoteMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [secs, setSecs] = useState(0);
  const [away, setAway] = useState(false);
  const recorded = useRef(false);

  const { puzzle, solution, vals, notes } = g;
  const done = useMemo(() => vals.every((v, i) => v === solution[i]), [vals, solution]);

  useEffect(() => {
    if (done || away) return undefined;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [done, away]);
  useEffect(() => {
    const onHide = () => document.hidden && setAway(true); // the clock pauses when you leave
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const total = secs + hints * HINT_PENALTY;
  useEffect(() => {
    if (done && !recorded.current) {
      recorded.current = true;
      sfx.win();
      haptic([30, 40, 60]);
      onSoloResult?.(`sudoku-${level}`, { won: true, guesses: total });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const set = (fn) => setG((cur) => fn(cur));

  const enter = useCallback((d) => {
    if (sel === null || puzzle[sel] || done) return;
    if (noteMode) {
      if (g.vals[sel]) return;
      sfx.tap();
      set((c) => { const n = c.notes.slice(); n[sel] ^= 1 << (d - 1); return { ...c, notes: n }; });
      return;
    }
    const v = g.vals[sel] === d ? 0 : d;
    if (v && v !== solution[sel]) { setMistakes((m) => m + 1); sfx.no(); haptic(40); } else sfx.tap();
    set((c) => {
      const vals2 = c.vals.slice(); const n = c.notes.slice();
      vals2[sel] = v; n[sel] = 0;
      if (v === solution[sel]) { // clear that note from the row, column and box
        const r = Math.floor(sel / 9), col = sel % 9;
        for (let i = 0; i < 81; i++) {
          const same = Math.floor(i / 9) === r || i % 9 === col || (Math.floor(i / 27) === Math.floor(r / 3) && Math.floor((i % 9) / 3) === Math.floor(col / 3));
          if (same) n[i] &= ~(1 << (d - 1));
        }
      }
      return { ...c, vals: vals2, notes: n };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, noteMode, g, done]);

  const erase = () => {
    if (sel === null || puzzle[sel] || done) return;
    sfx.back();
    set((c) => { const v = c.vals.slice(), n = c.notes.slice(); v[sel] = 0; n[sel] = 0; return { ...c, vals: v, notes: n }; });
  };
  const hint = () => {
    if (done) return;
    let i = sel !== null && !puzzle[sel] && vals[sel] !== solution[sel] ? sel : vals.findIndex((v, k) => v !== solution[k]);
    if (i < 0) return;
    sfx.hint();
    setHints((h) => h + 1);
    setSel(i);
    set((c) => { const v = c.vals.slice(), n = c.notes.slice(); v[i] = solution[i]; n[i] = 0; return { ...c, vals: v, notes: n }; });
  };
  const again = () => {
    sfx.start();
    recorded.current = false;
    setG(newGame(level)); setSel(null); setMistakes(0); setHints(0); setSecs(0); setNoteMode(false);
  };

  useEffect(() => {
    const k = (e) => {
      if (e.key >= '1' && e.key <= '9') enter(+e.key);
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
      else if (e.key === 'n' || e.key === 'N') setNoteMode((m) => !m);
      else if (sel !== null && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const r = Math.floor(sel / 9), c = sel % 9;
        const nr = Math.max(0, Math.min(8, r + (e.key === 'ArrowDown') - (e.key === 'ArrowUp')));
        const nc = Math.max(0, Math.min(8, c + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft')));
        setSel(nr * 9 + nc);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const selV = sel !== null ? vals[sel] : 0;
  const counts = useMemo(() => { const c = Array(10).fill(0); vals.forEach((v, i) => v && v === solution[i] && c[v]++); return c; }, [vals, solution]);
  const label = level === 'daily' ? 'Daily puzzle' : `Sudoku · ${level}`;

  return (
    <section className="screen" style={{ '--accent': SUDOKU.accent }}>
      <Header title={label} onBack={onExit} right={<RulesButton gameId="sudoku" />} />
      <div className="sdk-stats">
        <span>Time <b>{fmt(total)}</b></span>
        <span>Mistakes <b>{mistakes}</b></span>
        <span>Hints <b>{hints}</b></span>
      </div>

      <div className="sdk" role="grid" aria-label="Sudoku board">
        {vals.map((v, i) => {
          const r = Math.floor(i / 9), c = i % 9;
          const sr = sel !== null ? Math.floor(sel / 9) : -1, sc = sel !== null ? sel % 9 : -1;
          const peer = sel !== null && (r === sr || c === sc || (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3)));
          const cls = ['cell', puzzle[i] ? 'given' : '', i === sel ? 'sel' : peer ? 'peer' : '', selV && v === selV && i !== sel ? 'same' : '', v && v !== solution[i] ? 'wrong' : '', c % 3 === 2 && c < 8 ? 'rb' : '', r % 3 === 2 && r < 8 ? 'bb' : ''].join(' ');
          return (
            <button key={i} className={cls} onClick={() => { sfx.tap(); setSel(i); }} role="gridcell" aria-label={`Row ${r + 1} column ${c + 1}${v ? `, ${v}` : ', empty'}`}>
              {v ? v : notes[i] ? (
                <span className="nts">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <i key={d}>{(notes[i] >> (d - 1)) & 1 ? d : ''}</i>)}</span>
              ) : ''}
            </button>
          );
        })}
      </div>

      {!done && (
        <>
          <div className="sdk-pad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <button key={d} className="key" disabled={counts[d] >= 9} onClick={() => enter(d)}>
                <b>{d}</b><small>{9 - counts[d]}</small>
              </button>
            ))}
          </div>
          <div className="sdk-tools">
            <button className={`chip ${noteMode ? 'on' : ''}`} onClick={() => { sfx.select(); setNoteMode((m) => !m); }}>Notes {noteMode ? 'on' : 'off'}</button>
            <button className="chip" onClick={erase}>Erase</button>
            <button className="chip" onClick={hint}>Hint (+{HINT_PENALTY}s)</button>
          </div>
        </>
      )}

      {away && !done && (
        <div className="sheet-back" role="dialog" aria-label="Paused">
          <div className="sheet center">
            <h2 className="bigtxt">Paused</h2>
            <button className="btn wide" onClick={() => { sfx.start(); setAway(false); }}>Resume</button>
          </div>
        </div>
      )}

      {done && (
        <div className="center">
          <Confetti />
          <h2 className="bigtxt good">Solved!</h2>
          <div className="reveal">{fmt(total)}</div>
          <p className="hint">{mistakes} mistake{mistakes === 1 ? '' : 's'} · {hints} hint{hints === 1 ? '' : 's'}</p>
          <div className="actions">
            {level !== 'daily' && <button className="btn" onClick={again}>New puzzle</button>}
            <button className="btn ghost" onClick={onExit}>Home</button>
          </div>
          <AdSlot />
        </div>
      )}
    </section>
  );
}
