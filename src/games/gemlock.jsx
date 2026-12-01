import { useState } from 'react';
import { sfx } from '../lib/audio.js';

// Gem Lock: put the gems in the secret order (3, 5 or 7 gems).
// After each guess you hear ONE number: how many gems are in the right place.
export const SIZES = [3, 5, 7];
const DEFAULT_SIZE = 5;
export const GEMS = [
  { name: 'Ruby', color: '#ff4d6d', shape: 'circle' },
  { name: 'Sapphire', color: '#4da3ff', shape: 'square' },
  { name: 'Emerald', color: '#34e89e', shape: 'triangle' },
  { name: 'Topaz', color: '#ffc53d', shape: 'diamond' },
  { name: 'Amethyst', color: '#b57bff', shape: 'hex' },
  { name: 'Amber', color: '#ff8a3d', shape: 'star' },
  { name: 'Pearl', color: '#e8eef5', shape: 'drop' },
];

const SHAPES = {
  circle: <circle cx="12" cy="12" r="8.5" />,
  square: <rect x="4" y="4" width="16" height="16" rx="3.5" />,
  triangle: <path d="M12 3.5 21 19.5H3Z" strokeLinejoin="round" />,
  diamond: <path d="M12 2.5 21.5 12 12 21.5 2.5 12Z" strokeLinejoin="round" />,
  hex: <path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4Z" strokeLinejoin="round" />,
  star: <path d="m12 2.8 2.7 5.8 6.3.7-4.7 4.3 1.3 6.3-5.6-3.2-5.6 3.2 1.3-6.3L3 9.3l6.3-.7Z" strokeLinejoin="round" />,
  drop: <path d="M12 2.5S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5Z" strokeLinejoin="round" />,
};

// Each gem has its own colour AND shape, so it also works for colour-blind players.
export function Gem({ i, size = 40 }) {
  const g = GEMS[i];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={g.name} fill={g.color} stroke="rgba(0,0,0,.45)" strokeWidth="1.2">
      {SHAPES[g.shape]}
      <path d="M8 8.5c1.2-1.4 2.6-2 4-2" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// Tap gems from the tray to fill the slots left to right. Tap a filled slot to take that gem back.
function Arrange({ size, order, setOrder, disabled }) {
  const cols = { gridTemplateColumns: `repeat(${size}, 1fr)` };
  const gs = size > 5 ? 28 : 34;
  return (
    <div className="stack">
      <div className="slots" style={cols} aria-label="Your order">
        {Array.from({ length: size }, (_, k) => (
          <button
            key={k}
            type="button"
            className={`slot ${order[k] !== undefined ? 'full' : ''}`}
            disabled={disabled || order[k] === undefined}
            aria-label={order[k] !== undefined ? `Slot ${k + 1}: ${GEMS[order[k]].name}. Tap to remove` : `Slot ${k + 1}: empty`}
            onClick={() => { sfx.back(); setOrder(order.filter((_, j) => j !== k)); }}
          >
            {order[k] !== undefined ? <Gem i={order[k]} size={gs} /> : <span>{k + 1}</span>}
          </button>
        ))}
      </div>
      <div className="tray" style={cols} aria-label="Gems left">
        {Array.from({ length: size }, (_, i) => {
          const used = order.includes(i);
          return (
            <button
              key={i}
              type="button"
              className={`traygem ${used ? 'used' : ''}`}
              disabled={disabled || used || order.length >= size}
              aria-label={GEMS[i].name}
              onClick={() => { sfx.tap(); setOrder([...order, i]); }}
            >
              <Gem i={i} size={gs + 4} />
            </button>
          );
        })}
      </div>
      {order.length > 0 && (
        <button type="button" className="chip" disabled={disabled} onClick={() => { sfx.back(); setOrder([]); }}>Clear</button>
      )}
    </div>
  );
}

function Setup({ onDone }) {
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [order, setOrder] = useState([]);
  return (
    <div className="stack">
      <p className="label">How many gems?</p>
      <div className="chips">
        {SIZES.map((s) => (
          <button key={s} className={`chip ${size === s ? 'on' : ''}`} onClick={() => { sfx.select(); setSize(s); setOrder([]); }}>
            {s} gems
          </button>
        ))}
      </div>
      <p className="label">Your secret order</p>
      <p className="hint left">Tap all {size} gems in the order you want. Others will try to copy it.</p>
      <Arrange size={size} order={order} setOrder={setOrder} />
      <button className="btn wide" disabled={order.length !== size} onClick={() => onDone(order.join(''), { slots: size })}>
        Lock it in
      </button>
    </div>
  );
}

// Notes live outside the component so they survive re-renders; they reset every new round.
// Notes stay on your own phone and are never sent to other players.
const notesStore = { key: '', text: '', open: false };

function Notes({ roundKey }) {
  const [, force] = useState(0);
  if (notesStore.key !== roundKey) Object.assign(notesStore, { key: roundKey, text: '', open: false });
  return (
    <div className="notes">
      <button type="button" className="chip" aria-expanded={notesStore.open} onClick={() => { sfx.select(); notesStore.open = !notesStore.open; force((x) => x + 1); }}>
        {notesStore.open ? 'Hide notes' : notesStore.text ? 'Notes (saved)' : 'Notes'}
      </button>
      {notesStore.open && (
        <textarea
          className="field notesarea"
          placeholder="Write what you worked out. Example: slot 1 is not Ruby."
          value={notesStore.text}
          maxLength={600}
          spellCheck={false}
          onChange={(e) => { notesStore.text = e.target.value; force((x) => x + 1); }}
        />
      )}
    </div>
  );
}

function Guess({ config, onGuess, disabled, mode, round }) {
  const size = config.slots;
  const [order, setOrder] = useState([]);
  const ok = order.length === size;
  const submit = () => {
    if (!ok || disabled) return;
    onGuess(order.join(''));
    setOrder([]);
  };
  return (
    <div className="stack">
      <Arrange size={size} order={order} setOrder={setOrder} disabled={disabled} />
      <button className="btn wide" disabled={!ok || disabled} onClick={submit}>
        {disabled ? 'Wait for your turn' : 'Check my order'}
      </button>
      {/* One shared phone: notes would be visible to the next player, so they are hidden. */}
      {mode !== 'local' && <Notes roundKey={`${round}:${size}`} />}
    </div>
  );
}

export function scoreOrder(secret, guess) {
  let pos = 0;
  for (let i = 0; i < secret.length; i++) if (secret[i] === guess[i]) pos++;
  return pos;
}

// A valid guess uses every gem 0..size-1 exactly once.
const isOrder = (s, size) =>
  SIZES.includes(size) && typeof s === 'string' && s.length === size && new Set(s).size === size && [...s].every((c) => c >= '0' && +c < size);

function Pips({ n, total }) {
  return (
    <span className="pips" aria-label={`${n} of ${total} right`}>
      {Array.from({ length: total }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
    </span>
  );
}

export default {
  id: 'gemlock',
  name: 'Gem Lock',
  tagline: 'Put the gems in order',
  accent: '#FF5CAA',
  goal: 'Put the gems in the secret order. After each try you hear how many are in the right place.',
  secretLabel: 'order',
  validConfig: (c) => !!c && SIZES.includes(c.slots),
  soloOptions: { key: 'size', label: 'Gems', choices: SIZES, fmt: (v) => `${v} gems`, def: DEFAULT_SIZE },
  statKey: (cfgOrSize) => `gemlock-${typeof cfgOrSize === 'number' ? cfgOrSize : cfgOrSize?.slots ?? DEFAULT_SIZE}`,
  Setup,
  Guess,
  randomSecret: ({ size = DEFAULT_SIZE } = {}) => {
    const n = SIZES.includes(size) ? size : DEFAULT_SIZE;
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return { secret: a.join(''), config: { slots: n } };
  },
  evaluate(secret, g, config) {
    if (!isOrder(g, config?.slots) || secret.length !== config.slots) return { error: true };
    const pos = scoreOrder(secret, g);
    const won = pos === config.slots;
    return { fb: { pos }, over: won, won };
  },
  sound: (e) => (e.fb.won || e.fb.pos === e.g.length ? null : e.fb.pos === 0 ? 'no' : 'hint'),
  Row({ entry, names }) {
    const { g, fb, by } = entry;
    const total = g.length;
    return (
      <div className={`hrow gemrow ${fb.pos === total ? 'fb-correct' : ''}`}>
        <span className="minigems">{[...g].map((c, k) => <Gem key={k} i={+c} size={total > 5 ? 20 : 24} />)}</span>
        <span className="gemfb"><Pips n={fb.pos} total={total} /> <b>{fb.pos}</b> right</span>
        {names.length > 1 && <small>{names[by]}</small>}
      </div>
    );
  },
  reveal: (secret) => (
    <span className="minigems big">{[...secret].map((c, k) => <Gem key={k} i={+c} size={secret.length > 5 ? 30 : 36} />)}</span>
  ),
};
