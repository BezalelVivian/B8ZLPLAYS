// Blind Runner engine: a small fixed-step simulation with no React and no canvas.
// Everything depends only on the course seed and the player's jumps, so the same seed
// always gives the same course (daily course and challenge links need that).

export const STEP = 1 / 60; // seconds per tick
export const BEAT = 90; // spikes always sit on this grid (world units)
export const PX = 64; // where the runner stands on screen (logical units)
export const PR = 13; // runner radius
export const FADE_IN = 130; // distance over which the world fades out before a dark stretch
export const FADE_OUT = 90; // ...and fades back in afterwards

const GRAVITY = 2500;
const JUMP_V = 690; // apex about 95 units, airtime about 0.55s
const EASY_GAPS = [4, 5, 5, 6]; // gaps between spikes, in beats
const HARD_GAPS = [3, 4, 4, 5, 6];

// kind 0: small spike, 1: tall spike, 2: wide pair of spikes
export const OB = [
  { w: 22, h: 24 },
  { w: 24, h: 40 },
  { w: 44, h: 26 },
];

export const F_JUMP = 1;
export const F_GEM = 2;
export const F_DGEM = 4;
export const F_DEAD = 8;
export const F_BEAT = 16;

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const speedAt = (seconds) => Math.min(230 + seconds * 3.2, 420);

function makeCourse(seed) {
  return {
    r: rng(seed),
    rp: rng((seed ^ 0x85ebca6b) >>> 0),
    obs: [], // { x, k, w, h }
    gems: [], // { x, y, i, dk, t }  y = height above the ground, dk = inside a dark stretch, t = taken
    phases: [], // dark stretches { s, e } in world distance
    x: 0, // x of the last spike placed
    pos: 0, // end of the last dark stretch
    n: 0,
    hist: [], // every { gap, kind } placed so far
    patt: null, // the repeating pattern used inside dark stretches
    pj: 0,
    gk: 0,
  };
}

function growPhases(c, upTo) {
  while (c.pos < upTo) {
    const light = Math.max(1700, 2900 - c.n * 150) + c.rp() * 500;
    const dark = Math.min(320 + c.n * 70, 840);
    const s = c.pos + light;
    c.phases.push({ s, e: s + dark });
    c.pos = s + dark;
    c.n++;
  }
}

const inDark = (c, x) => c.phases.some((p) => x >= p.s && x <= p.e);

function pickKind(r) {
  const v = r();
  return v < 0.42 ? 0 : v < 0.72 ? 1 : 2;
}

// Place spikes (and gems) until the course reaches `upTo`.
// Fair-play rule: inside a dark stretch the spikes repeat the last two gaps the player
// saw in the light, so memory and rhythm are enough to survive.
function grow(c, upTo) {
  while (c.x < upTo) {
    growPhases(c, c.x + 2600);
    const ph = c.phases.find((p) => p.e >= c.x);
    let gap;
    let kind;
    let patt = false;
    if (c.obs.length === 0) {
      gap = 7;
      kind = 0;
    } else {
      const pool = c.x < 4000 ? EASY_GAPS : HARD_GAPS;
      if (ph && c.x >= ph.s - BEAT * 3 && c.x <= ph.e) patt = true;
      else {
        gap = pool[(c.r() * pool.length) | 0];
        kind = pickKind(c.r);
        const nx = c.x + gap * BEAT;
        if (ph && nx > ph.s + 150 && nx <= ph.e) patt = true; // would land in the unseen dark
      }
      if (patt) {
        if (!c.patt) {
          c.patt = c.hist.slice(-2);
          c.pj = 0;
        }
        const e = c.patt[c.pj++ % c.patt.length];
        gap = e.gap;
        kind = e.kind;
      } else c.patt = null;
    }
    const prev = c.x;
    const x = prev + gap * BEAT;
    c.hist.push({ gap, kind });
    c.obs.push({ x, k: kind, w: OB[kind].w, h: OB[kind].h });

    // three gems on the ground in the middle of a long gap
    if (gap >= 4 && c.obs.length > 1) {
      const mid = prev + (gap * BEAT) / 2;
      for (const dx of [-34, 0, 34]) {
        c.gems.push({ x: mid + dx, y: 15, i: c.gk++ % 7, dk: inDark(c, mid + dx), t: false });
      }
    }
    // a gem hanging over the spike, collected on a good jump
    if (c.r() < 0.78) c.gems.push({ x, y: 84, i: c.gk++ % 7, dk: inDark(c, x), t: false });
    c.x = x;
  }
}

export function newRun(seed) {
  const course = makeCourse(seed);
  grow(course, 1200);
  return {
    course,
    tick: 0,
    dist: 0,
    pd: 0, // previous values, used to smooth drawing between ticks
    h: 0, // height above the ground
    ph: 0,
    vy: 0,
    v: speedAt(0),
    buf: 0, // jump buffer: a tap just before landing still counts
    oi: 0,
    gi: 0,
    gems: 0,
    dgems: 0,
    pts: 0,
    dead: false,
    trail: new Float32Array(18),
  };
}

export const meters = (run) => Math.floor(run.dist / 10);
export const score = (run) => meters(run) + run.pts;

// 1 = fully lit, 0 = fully dark
export function visAt(c, d) {
  for (let i = 0; i < c.phases.length; i++) {
    const p = c.phases[i];
    if (d >= p.s && d <= p.e) return 0;
    if (d < p.s) return d > p.s - FADE_IN ? (p.s - d) / FADE_IN : 1;
    if (d < p.e + FADE_OUT) return (d - p.e) / FADE_OUT;
  }
  return 1;
}

// What the on-screen caption should say: { soon } | { dark, left } | { back } | null
export function hudState(c, d) {
  for (let i = 0; i < c.phases.length; i++) {
    const p = c.phases[i];
    if (d >= p.s && d <= p.e) return { dark: true, left: (p.e - d) / (p.e - p.s) };
    if (d < p.s) return p.s - d < 320 ? { soon: true } : null;
    if (d < p.e + 160) return { back: true };
  }
  return null;
}

// Advance one tick. Returns event flags.
export function step(run, jump) {
  const c = run.course;
  let f = 0;
  grow(c, run.dist + 700);
  run.pd = run.dist;
  run.ph = run.h;
  run.v = speedAt(run.tick * STEP);

  if (jump) run.buf = 7;
  if (run.buf > 0) {
    if (run.h === 0) {
      run.vy = JUMP_V;
      run.h = 0.01;
      run.buf = 0;
      f |= F_JUMP;
    } else run.buf--;
  }
  run.vy -= GRAVITY * STEP;
  run.h += run.vy * STEP;
  if (run.h <= 0) {
    run.h = 0;
    run.vy = 0;
  }

  const before = Math.floor(run.dist / BEAT);
  run.dist += run.v * STEP;
  if (Math.floor(run.dist / BEAT) > before) f |= F_BEAT;
  run.tick++;

  const t = run.trail;
  for (let i = t.length - 1; i > 0; i--) t[i] = t[i - 1];
  t[0] = run.h;

  const o = c.obs;
  while (run.oi < o.length && o[run.oi].x + 30 < run.dist) run.oi++;
  for (let i = run.oi; i < o.length && o[i].x - run.dist < 40; i++) {
    const b = o[i];
    if (Math.abs(b.x - run.dist) < b.w * 0.45 + 9 && run.h + 3 < b.h * 0.9) {
      run.dead = true;
      f |= F_DEAD;
      break;
    }
  }

  const g = c.gems;
  while (run.gi < g.length && g[run.gi].x + 40 < run.dist) run.gi++;
  const cy = run.h + PR;
  for (let i = run.gi; i < g.length && g[i].x - run.dist < 40; i++) {
    const m = g[i];
    if (m.t) continue;
    const dx = m.x - run.dist;
    const dy = m.y - cy;
    if (dx * dx + dy * dy < 26 * 26) {
      m.t = true;
      run.gems++;
      if (m.dk) {
        run.dgems++;
        run.pts += 25;
        f |= F_DGEM;
      } else {
        run.pts += 10;
        f |= F_GEM;
      }
    }
  }
  return f;
}

export const randomKey = () => Math.random().toString(36).slice(2, 8);
