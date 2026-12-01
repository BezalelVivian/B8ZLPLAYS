export const TIERS = [
  { name: 'Perfect', maxMs: 10, color: '#FFC53D' },
  { name: 'Insane', maxMs: 50, color: '#00E5FF' },
  { name: 'Great', maxMs: 150, color: '#34E89E' },
  { name: 'Good', maxMs: 400, color: '#8FA4FF' },
];
const MISSED = { name: 'Missed', maxMs: Infinity, color: '#FF4D6D' };

// Fast Hands level: the target is 0, so the "error" is simply how long START to STOP took.
export const FAST_TARGET = 0;
export const isFast = (t) => t === FAST_TARGET;
export const FAST_MIN = 0.02; // taps closer than 20 ms are a touch bounce, not a real second tap
const FAST_TIERS = [
  { name: 'Perfect', maxMs: 70, color: '#FFC53D' },
  { name: 'Insane', maxMs: 100, color: '#00E5FF' },
  { name: 'Great', maxMs: 150, color: '#34E89E' },
  { name: 'Good', maxMs: 250, color: '#8FA4FF' },
];
const SLOW = { name: 'Slow', maxMs: Infinity, color: '#FF4D6D' };

// Rate on the same rounded-to-ms value that is shown on screen.
export function rate(errSeconds, fast = false) {
  const ms = Math.round(errSeconds * 1000);
  if (fast) return FAST_TIERS.find((t) => ms <= t.maxMs) ?? SLOW;
  return TIERS.find((t) => ms <= t.maxMs) ?? MISSED;
}

export const fmtTime = (s) => `${s.toFixed(3)}s`;
export const fmtTarget = (s) => (isFast(s) ? 'Fast hands' : `${Number(s.toFixed(2))}s`);

export function fmtDiff(diff) {
  const ms = Math.round(diff * 1000);
  const sign = ms > 0 ? '+' : ms < 0 ? '-' : '';
  const label = ms > 0 ? 'late' : ms < 0 ? 'early' : 'exact';
  return { text: `${sign}${(Math.abs(ms) / 1000).toFixed(3)}s`, label };
}

export const randomTarget = () => Math.round((1 + Math.random() * 9) * 100) / 100;

// Event timestamp = the moment the tap actually happened (same clock as
// performance.now()). Falls back to performance.now() if clocks differ.
export function eventTime(e) {
  const now = performance.now();
  return Math.abs(e.timeStamp - now) < 5000 ? e.timeStamp : now;
}

// ---- Daily challenge helpers (no server: the date is the seed) ----
export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const yesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayKey(d);
};

export function dailyTarget(key = todayKey()) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = (h >>> 0) % 901; // 0..900
  return (100 + h) / 100; // 1.00 .. 10.00
}
