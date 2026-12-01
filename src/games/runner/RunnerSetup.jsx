import { useState } from 'react';
import { byId } from '../registry.js';
import { useSettings } from '../../ctx.js';
import { todayKey } from '../../lib/timing.js';
import { sfx } from '../../lib/audio.js';
import { randomKey } from './engine.js';
import Header from '../../components/Header.jsx';
import { GameIcon } from '../../components/Icons.jsx';
import { RulesSheet } from '../../components/RulesSheet.jsx';

// Start screen for Blind Runner: pick the course, set the rhythm ticks, go.
export default function RunnerSetup({ data, onSeen, onBack, onStart }) {
  const game = byId('runner');
  const { settings, toggle } = useSettings();
  const [mode, setMode] = useState('daily');
  const [rules, setRules] = useState(!data.rulesSeen?.runner);
  const r = data.runner;
  const todayBest = r.daily.key === todayKey() ? r.daily.best : 0;
  const cue = settings.cue !== false;

  return (
    <section className="screen" style={{ '--accent': game.accent }}>
      <Header title={game.name} onBack={onBack} />
      {rules && <RulesSheet gameId="runner" onClose={() => { setRules(false); onSeen('runner'); }} />}
      <div className="hero-ico"><GameIcon id="runner" size={44} /></div>
      <p className="goalline">{game.goal}</p>
      <button className="btn ghost wide" onClick={() => { sfx.select(); setRules(true); }}><span className="qmark sm">?</span> How to play</button>

      <div className="seg" role="tablist" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
        {[['daily', 'Daily course'], ['random', 'Random course']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => { sfx.select(); setMode(k); }}>{l}</button>
        ))}
      </div>

      <div className="box stack">
        <p className="hint left">
          {mode === 'daily'
            ? <>Everyone runs the same course today. Run it as often as you like. {todayBest > 0 ? <>Your best today: <strong>{todayBest}</strong>.</> : 'Set the score to beat.'}</>
            : 'A fresh course every run. Share a run to challenge a friend on the same course.'}
        </p>
        <p className="label">Ticks in the dark</p>
        <div className="chips">
          <button className={`chip ${cue ? 'on' : ''}`} onClick={() => { sfx.select(); if (!cue) toggle('cue'); }}>On, keeps the beat</button>
          <button className={`chip ${!cue ? 'on' : ''}`} onClick={() => { sfx.select(); if (cue) toggle('cue'); }}>Off, silent</button>
        </div>
        {r.played > 0 && <p className="hint left">Best score <strong>{r.best}</strong>. Runs played <strong>{r.played}</strong>.</p>}
        <button className="btn wide" onClick={() => { sfx.start(); onStart({ seedKey: mode === 'daily' ? todayKey() : randomKey(), random: mode === 'random' }); }}>Start running</button>
      </div>
    </section>
  );
}
