import { useState } from 'react';
import { byId } from '../games/registry.js';
import { randomTarget, FAST_TARGET, isFast } from '../lib/timing.js';
import { cleanCode, CODE_LEN } from '../lib/codes.js';
import { cleanName } from '../lib/storage.js';
import { sfx } from '../lib/audio.js';
import Header from './Header.jsx';
import { GameIcon, Icon } from './Icons.jsx';
import { RulesSheet } from './RulesSheet.jsx';

const TARGETS = [1, 3, 5, 10];

function Stepper({ label, value, min, max, onChange }) {
  return (
    <div className="stepper">
      <span className="label">{label}</span>
      <div>
        <button className="iconbtn" aria-label="Fewer" disabled={value <= min} onClick={() => { sfx.tap(); onChange(value - 1); }}>{Icon.minus}</button>
        <b>{value}</b>
        <button className="iconbtn" aria-label="More" disabled={value >= max} onClick={() => { sfx.tap(); onChange(value + 1); }}>{Icon.plus}</button>
      </div>
    </div>
  );
}

function TargetPicker({ value, onChange }) {
  const [custom, setCustom] = useState('');
  const cv = parseFloat(custom);
  return (
    <div className="stack">
      <p className="label">Level</p>
      <div className="chips">
        <button className={`chip ${isFast(value.t) ? 'on' : ''}`} onClick={() => { sfx.select(); onChange({ t: FAST_TARGET, isRandom: false }); }}>⚡ Fast hands</button>
      </div>
      <p className="label">Or guess a target time</p>
      <div className="chips">
        {TARGETS.map((s) => (
          <button key={s} className={`chip ${!value.isRandom && value.t === s ? 'on' : ''}`} onClick={() => { sfx.select(); onChange({ t: s, isRandom: false }); }}>{s}s</button>
        ))}
        <button className={`chip ${value.isRandom ? 'on' : ''}`} onClick={() => { sfx.select(); onChange({ t: randomTarget(), isRandom: true }); }}>Random</button>
      </div>
      <div className="inputrow">
        <input className="field" type="number" inputMode="decimal" min="0.5" max="60" step="0.01" placeholder="Custom, 0.5 to 60 s" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <button className="btn ghost" disabled={!(cv >= 0.5 && cv <= 60)} onClick={() => { sfx.select(); onChange({ t: Math.round(cv * 100) / 100, isRandom: false }); }}>Set</button>
      </div>
    </div>
  );
}

// One screen: pick Solo / Same phone / Online, players, then start.
export default function GameSetup({ gameId, data, onSeen, onBack, onStart, onHost, onJoin }) {
  const game = byId(gameId);
  const isTimer = gameId === 'timer';
  const isBingo = gameId === 'bingo';
  const isTTT = gameId === 'tictactoe';
  const isSudoku = gameId === 'sudoku';
  // Bingo boards must stay secret, so every player needs their own phone.
  const tabs = isSudoku ? [['solo', 'Solo']] : [['solo', 'Solo'], ...(isBingo ? [] : [['local', 'Same phone']]), ['online', 'Online']];
  const [mode, setMode] = useState('solo');
  const [players, setPlayers] = useState(2);
  const [maxP, setMaxP] = useState(2);
  const [target, setTarget] = useState({ t: 5, isRandom: false });
  const [soloOpt, setSoloOpt] = useState(game.soloOptions?.def);
  const [name, setName] = useState(data.settings.name || '');
  const [code, setCode] = useState('');
  const [rules, setRules] = useState(!data.rulesSeen?.[gameId]); // first visit: show the rules
  const so = game.soloOptions;
  const stats = data.solo?.[game.statKey ? game.statKey(soloOpt) : gameId];

  const tgt = () => (target.isRandom ? { t: randomTarget(), isRandom: true } : target);

  return (
    <section className="screen" style={{ '--accent': game.accent }}>
      <Header title={game.name} onBack={onBack} />
      {rules && <RulesSheet gameId={gameId} onClose={() => { setRules(false); onSeen(gameId); }} />}
      <div className="hero-ico"><GameIcon id={gameId} size={44} /></div>
      <p className="goalline">{game.goal}</p>
      <button className="btn ghost wide" onClick={() => { sfx.select(); setRules(true); }}><span className="qmark sm">?</span> How to play</button>

      {tabs.length > 1 && <div className="seg" role="tablist" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {tabs.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => { sfx.select(); setMode(k); }}>{l}</button>
        ))}
      </div>}

      <div className="box stack">
        {mode === 'solo' && (
          <>
            {isTimer ? <TargetPicker value={target} onChange={setTarget} /> : (
              <>
                <p className="hint left">{isBingo ? 'You play against the computer. First to 5 lines wins.' : isTTT ? 'You play X or O against the computer.' : isSudoku ? 'Pick a difficulty, or play today\'s daily puzzle, the same for everyone.' : 'The computer picks the secret and you try to crack it in as few guesses as you can.'}</p>
                {so && (
                  <>
                    <p className="label">{so.label}</p>
                    <div className="chips">
                      {so.choices.map((c) => (
                        <button key={c} className={`chip ${soloOpt === c ? 'on' : ''}`} onClick={() => { sfx.select(); setSoloOpt(c); }}>{so.fmt(c)}</button>
                      ))}
                    </div>
                  </>
                )}
                {stats && stats.played > 0 && (
                  <p className="hint left">{isBingo || isTTT ? <>Your record: <strong>{stats.wins}/{stats.played} won</strong></> : isSudoku ? <>Best time: <strong>{stats.best === null ? '-' : `${Math.floor(stats.best / 60)}:${String(stats.best % 60).padStart(2, '0')}`}</strong> · {stats.wins} solved</> : <>Your best: <strong>{stats.best ?? '-'} guesses</strong> · {stats.wins}/{stats.played} cracked</>}</p>
                )}
              </>
            )}
            <button className="btn wide" onClick={() => { sfx.start(); const x = tgt(); onStart({ mode: 'solo', n: 1, soloOpts: so ? { [so.key]: soloOpt } : {}, target: x.t, isRandom: x.isRandom }); }}>Start</button>
          </>
        )}

        {mode === 'local' && (
          <>
            {isTTT ? <p className="hint left">Two players share this phone.</p> : <Stepper label="Players on this phone" value={players} min={2} max={6} onChange={setPlayers} />}
            {isTimer && <TargetPicker value={target} onChange={setTarget} />}
            <p className="hint left">{isTimer ? 'You take turns on one phone. Results stay hidden until everyone has played.' : isTTT ? 'Take turns tapping squares.' : 'Take turns being the keeper. The secret is hidden behind a hand-over screen.'}</p>
            <button className="btn wide" onClick={() => { sfx.start(); const x = tgt(); onStart({ mode: 'local', n: isTTT ? 2 : players, soloOpts: {}, target: x.t, isRandom: x.isRandom }); }}>Start game</button>
          </>
        )}

        {mode === 'online' && (
          <>
            <input className="field" value={name} onChange={(e) => setName(cleanName(e.target.value))} placeholder="Your name" maxLength={12} aria-label="Your name" />
            {!isTTT && <Stepper label="Max players in the room" value={maxP} min={2} max={6} onChange={setMaxP} />}
            {isTimer && <TargetPicker value={target} onChange={setTarget} />}
            <button className="btn wide" onClick={() => { sfx.start(); const x = tgt(); onHost({ max: isTTT ? 2 : maxP, playerName: cleanName(name), target: x.t, isRandom: x.isRandom }); }}>Create room</button>
            <div className="or"><span>or join a friend</span></div>
            <div className="inputrow">
              <input className="field codeinput sm" value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="CODE" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={CODE_LEN} aria-label="Room code" />
              <button className="btn ghost" disabled={code.length !== CODE_LEN} onClick={() => { sfx.select(); onJoin(code, cleanName(name)); }}>Join</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
