// All sounds are synthesised with the Web Audio API: zero files, zero cost,
// instant playback, works offline.
let ctx = null;
let master = null;
let soundOn = true;
let hapticsOn = true;

function getCtx() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const warmUp = () => void getCtx();
export const setSound = (v) => (soundOn = !!v);
export const setHaptics = (v) => (hapticsOn = !!v);
export function haptic(p = 15) {
  if (hapticsOn && navigator.vibrate) navigator.vibrate(p);
}

// One synthesised note with an envelope. `to` slides the pitch.
function tone({ f, to, dur = 0.15, type = 'sine', vol = 0.25, at = 0, attack = 0.006 }) {
  if (!soundOn) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise({ dur = 0.12, vol = 0.2, at = 0, from = 4000, to = 400 }) {
  if (!soundOn) return;
  const c = getCtx();
  if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = 'bandpass';
  const t = c.currentTime + at;
  filt.frequency.setValueAtTime(from, t);
  filt.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt).connect(g).connect(master);
  src.start(t);
}

const notes = (list, o = {}) => list.forEach((f, i) => tone({ f, at: i * (o.gap ?? 0.09), ...o }));

export const sfx = {
  tap: () => tone({ f: 760, to: 520, dur: 0.05, type: 'triangle', vol: 0.18 }),
  select: () => notes([520, 780], { dur: 0.07, type: 'triangle', vol: 0.16, gap: 0.05 }),
  back: () => tone({ f: 420, to: 280, dur: 0.08, type: 'triangle', vol: 0.15 }),
  start: () => {
    tone({ f: 330, to: 660, dur: 0.14, type: 'square', vol: 0.12 });
    tone({ f: 660, dur: 0.12, type: 'sine', vol: 0.18, at: 0.1 });
  },
  stop: () => {
    tone({ f: 200, to: 55, dur: 0.2, type: 'sine', vol: 0.45 });
    noise({ dur: 0.05, vol: 0.25, from: 5000, to: 1500 });
  },
  perfect: () => {
    notes([1047, 1319, 1568, 2093], { dur: 0.22, type: 'triangle', vol: 0.2, gap: 0.075 });
    notes([2637, 3136], { dur: 0.3, type: 'sine', vol: 0.08, gap: 0.09, at: 0.3 });
  },
  great: () => notes([784, 988, 1175], { dur: 0.2, type: 'triangle', vol: 0.2, gap: 0.08 }),
  good: () => notes([587, 784], { dur: 0.18, type: 'triangle', vol: 0.2, gap: 0.09 }),
  miss: () => {
    tone({ f: 300, to: 110, dur: 0.4, type: 'sawtooth', vol: 0.18 });
    tone({ f: 150, to: 70, dur: 0.4, type: 'square', vol: 0.1, at: 0.05 });
  },
  higher: () => tone({ f: 380, to: 760, dur: 0.16, type: 'triangle', vol: 0.22 }),
  lower: () => tone({ f: 760, to: 380, dur: 0.16, type: 'triangle', vol: 0.22 }),
  yes: () => notes([880, 1320], { dur: 0.16, type: 'sine', vol: 0.25, gap: 0.07 }),
  no: () => tone({ f: 150, to: 110, dur: 0.18, type: 'square', vol: 0.14 }),
  hint: () => notes([620, 740, 880], { dur: 0.09, type: 'triangle', vol: 0.15, gap: 0.05 }),
  lock: () => {
    tone({ f: 130, to: 70, dur: 0.14, type: 'sine', vol: 0.4 });
    noise({ dur: 0.04, vol: 0.2, from: 3000, to: 1000 });
    tone({ f: 1500, dur: 0.05, type: 'triangle', vol: 0.12, at: 0.08 });
  },
  pass: () => noise({ dur: 0.28, vol: 0.16, from: 500, to: 3500 }),
  turn: () => notes([660, 990], { dur: 0.12, type: 'sine', vol: 0.2, gap: 0.08 }),
  join: () => notes([523, 784], { dur: 0.14, type: 'triangle', vol: 0.2, gap: 0.08 }),
  leave: () => notes([523, 330], { dur: 0.14, type: 'triangle', vol: 0.15, gap: 0.08 }),
  error: () => notes([200, 200], { dur: 0.08, type: 'square', vol: 0.14, gap: 0.11 }),
  win: () => {
    notes([523, 659, 784, 1047], { dur: 0.24, type: 'triangle', vol: 0.22, gap: 0.1 });
    notes([1047, 1319], { dur: 0.5, type: 'sine', vol: 0.12, gap: 0, at: 0.4 });
  },
  lose: () => notes([392, 330, 262], { dur: 0.28, type: 'sawtooth', vol: 0.11, gap: 0.16 }),
  // Blind Runner
  jump: () => tone({ f: 340, to: 700, dur: 0.12, type: 'triangle', vol: 0.13 }),
  gem: () => notes([1175, 1568], { dur: 0.1, type: 'sine', vol: 0.12, gap: 0.05 }),
  gem2: () => notes([1175, 1568, 2093], { dur: 0.14, type: 'triangle', vol: 0.13, gap: 0.05 }),
  tick: () => tone({ f: 900, dur: 0.035, type: 'sine', vol: 0.09, attack: 0.002 }),
  crash: () => {
    noise({ dur: 0.22, vol: 0.28, from: 3200, to: 300 });
    tone({ f: 170, to: 50, dur: 0.3, type: 'sawtooth', vol: 0.16 });
  },
};
