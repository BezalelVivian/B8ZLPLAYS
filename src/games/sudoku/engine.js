// Sudoku engine: pure JavaScript, no React. Grids are arrays of 81 numbers, 0 = empty.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashStr = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
const bits = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const shuffle = (arr, r) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

// Count solutions (stop at `limit`). With `rand`, tries digits in random order (used to build full grids).
export function solve(grid, limit = 2, rand = null) {
  const g = grid.slice();
  const rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
  for (let i = 0; i < 81; i++) if (g[i]) { const b = 1 << (g[i] - 1); rows[Math.floor(i / 9)] |= b; cols[i % 9] |= b; boxes[box(i)] |= b; }
  let count = 0, first = null;
  const rec = () => {
    let best = -1, bm = 0, bc = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ~(rows[Math.floor(i / 9)] | cols[i % 9] | boxes[box(i)]) & 511;
      const k = bits(m);
      if (k < bc) { bc = k; best = i; bm = m; if (k <= 1) break; }
    }
    if (best < 0) { count++; if (!first) first = g.slice(); return count >= limit; }
    if (bc === 0) return false;
    const ds = [];
    for (let d = 0; d < 9; d++) if ((bm >> d) & 1) ds.push(d);
    if (rand) shuffle(ds, rand);
    const r = Math.floor(best / 9), c = best % 9, b = box(best);
    for (const d of ds) {
      const bit = 1 << d;
      g[best] = d + 1; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      if (rec()) return true;
      g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
    }
    return false;
  };
  rec();
  return { count, first };
}

// Clues left on the board. Fewer clues = harder. Every puzzle has exactly one solution.
export const CLUES = { easy: 40, medium: 33, hard: 27 };

export function makePuzzle(level, seed) {
  const r = rng(seed);
  const solution = solve(Array(81).fill(0), 1, r).first;
  const puzzle = solution.slice();
  const target = CLUES[level] ?? CLUES.medium;
  let left = 81;
  for (const i of shuffle([...Array(81).keys()], r)) {
    if (left <= target) break;
    const v = puzzle[i];
    puzzle[i] = 0;
    if (solve(puzzle, 2).count !== 1) puzzle[i] = v; else left--;
  }
  return { puzzle, solution };
}
