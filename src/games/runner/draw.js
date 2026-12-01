import { GEMS } from '../gemlock.jsx';
import { BEAT, PX, PR, OB, visAt, hudState } from './engine.js';

// The canvas is always 360 logical units wide; its height follows the phone's screen.
export const W = 360;

const CYAN = '0,229,255';
const RED = '255,77,109';
const FONT = '600 12px "Inter Variable", Inter, system-ui, sans-serif';

// ---- gem sprites: same shapes and colours as Gem Lock, drawn once and reused ----
const SHAPE = {
  circle: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0Z',
  square: 'M7.5 4h9A3.5 3.5 0 0 1 20 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5v-9A3.5 3.5 0 0 1 7.5 4Z',
  triangle: 'M12 3.5 21 19.5H3Z',
  diamond: 'M12 2.5 21.5 12 12 21.5 2.5 12Z',
  hex: 'M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4Z',
  star: 'm12 2.8 2.7 5.8 6.3.7-4.7 4.3 1.3 6.3-5.6-3.2-5.6 3.2 1.3-6.3L3 9.3l6.3-.7Z',
  drop: 'M12 2.5S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5Z',
};
let paths = null;
let shine = null;
const cache = new Map();

function sprite(i, ppu) {
  if (!paths) {
    paths = {};
    for (const k in SHAPE) paths[k] = new Path2D(SHAPE[k]);
    shine = new Path2D('M8 8.5c1.2-1.4 2.6-2 4-2');
  }
  const key = `${i}:${ppu.toFixed(2)}`;
  let c = cache.get(key);
  if (c) return c;
  const S = 40;
  c = document.createElement('canvas');
  c.width = c.height = Math.ceil(S * ppu);
  const x = c.getContext('2d');
  x.scale(ppu, ppu);
  const g = GEMS[i];
  const glow = x.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  glow.addColorStop(0, `${g.color}55`);
  glow.addColorStop(1, `${g.color}00`);
  x.fillStyle = glow;
  x.fillRect(0, 0, S, S);
  x.translate(S / 2 - 11, S / 2 - 11);
  x.scale(22 / 24, 22 / 24);
  x.fillStyle = g.color;
  x.strokeStyle = 'rgba(0,0,0,.45)';
  x.lineWidth = 1.2;
  x.lineJoin = 'round';
  x.fill(paths[g.shape]);
  x.stroke(paths[g.shape]);
  x.strokeStyle = 'rgba(255,255,255,.6)';
  x.lineWidth = 1.5;
  x.lineCap = 'round';
  x.stroke(shine);
  cache.set(key, c);
  return c;
}

// ---- soft stars, fixed positions ----
const STARS = (() => {
  let a = 7;
  const r = () => ((a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296);
  return Array.from({ length: 34 }, () => ({ x: r() * W, y: r(), s: 0.5 + r() * 1.1, p: 0.02 + r() * 0.05, a: 0.2 + r() * 0.4 }));
})();

// ---- effects: crash shards and "+10" pop-ups ----
export const newFx = () => ({ parts: [], pops: [], shake: 0, flash: 0 });

export function updateFx(fx, dt) {
  for (let i = fx.parts.length - 1; i >= 0; i--) {
    const p = fx.parts[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.parts.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 700 * dt;
  }
  for (let i = fx.pops.length - 1; i >= 0; i--) {
    fx.pops[i].life -= dt;
    if (fx.pops[i].life <= 0) fx.pops.splice(i, 1);
  }
  fx.shake = Math.max(0, fx.shake - dt * 40);
  fx.flash = Math.max(0, fx.flash - dt * 2.6);
}

export function crash(fx, h, reduce) {
  if (reduce) {
    fx.flash = 0.6;
    return;
  }
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 240;
    fx.parts.push({ x: PX, y: h + PR, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 80, life: 0.7 + Math.random() * 0.5, c: i % 3 === 0 ? RED : CYAN, r: 1.5 + Math.random() * 2.5 });
  }
  fx.shake = 9;
  fx.flash = 1;
}

export function pop(fx, h, txt, dark) {
  fx.pops.push({ h, txt, dark, life: 0.7 });
}

function spike(ctx, cx, gy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, gy);
  ctx.lineTo(cx, gy - h);
  ctx.lineTo(cx + w / 2, gy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function obstacle(ctx, k, x, gy) {
  if (k === 2) {
    spike(ctx, x - 11, gy, 22, OB[2].h);
    spike(ctx, x + 11, gy, 22, OB[2].h);
  } else spike(ctx, x, gy, OB[k].w, OB[k].h);
}

// ---- the whole frame ----
// s: { run, fx, w, h, ppu, a, t, challenge, dead, reduce }
export function draw(ctx, s) {
  const { run, fx, h: H, ppu, t, challenge, reduce } = s;
  const gy = Math.round(H * 0.74);
  const d = run.pd + (run.dist - run.pd) * s.a;
  const h = run.ph + (run.h - run.ph) * s.a;
  const vis = visAt(run.course, d);
  const sh = fx.shake > 0 && !reduce ? (Math.random() - 0.5) * fx.shake : 0;

  ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.translate(sh, sh * 0.6);

  // soft glow from above, the same one the rest of the app uses
  const glow = ctx.createRadialGradient(W / 2, -30, 10, W / 2, -30, H * 0.85);
  glow.addColorStop(0, `rgba(${CYAN},${0.17 * (0.35 + 0.65 * vis)})`);
  glow.addColorStop(1, `rgba(${CYAN},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(-10, -10, W + 20, H + 20);

  // stars drift slowly
  ctx.fillStyle = '#fff';
  for (const st of STARS) {
    const x = (((st.x - d * st.p) % W) + W) % W;
    ctx.globalAlpha = st.a * (0.3 + 0.7 * vis);
    ctx.fillRect(x, st.y * (gy - 50) + 6, st.s, st.s);
  }
  ctx.globalAlpha = 1;

  // ground: a glowing line, a soft floor, and beat marks (spikes always sit on a beat mark)
  const floor = ctx.createLinearGradient(0, gy, 0, gy + 90);
  floor.addColorStop(0, `rgba(${CYAN},${0.05 + 0.1 * vis})`);
  floor.addColorStop(1, `rgba(${CYAN},0)`);
  ctx.fillStyle = floor;
  ctx.fillRect(-10, gy, W + 20, H - gy + 10);
  ctx.fillStyle = `rgba(${CYAN},${0.3 * vis})`;
  const k0 = Math.floor((d - PX) / BEAT);
  for (let k = k0; ; k++) {
    const x = PX + k * BEAT - d;
    if (x > W + 4) break;
    ctx.fillRect(x - 1, gy + 7, 2, 7);
  }
  ctx.strokeStyle = `rgba(${CYAN},${0.07 + 0.08 * vis})`;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-10, gy);
  ctx.lineTo(W + 10, gy);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${CYAN},${0.3 + 0.6 * vis})`;
  ctx.lineWidth = 2;
  ctx.stroke();

  // friend's best: a flag standing on the course
  if (challenge) {
    const x = PX + challenge.meters * 10 - d;
    if (x > -30 && x < W + 30) {
      ctx.globalAlpha = 0.45 + 0.55 * vis;
      ctx.strokeStyle = '#34e89e';
      ctx.fillStyle = '#34e89e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x, gy - 120);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, gy - 120);
      ctx.lineTo(x + 40, gy - 108);
      ctx.lineTo(x, gy - 96);
      ctx.closePath();
      ctx.fill();
      ctx.font = FONT;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#001316';
      ctx.fillText('Their best', x + 4, gy - 105);
      ctx.globalAlpha = 1;
    }
  }

  // spikes
  if (vis > 0.02) {
    ctx.globalAlpha = vis;
    ctx.fillStyle = `rgba(${RED},0.16)`;
    ctx.strokeStyle = `rgb(${RED})`;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgba(${RED},0.7)`;
    ctx.shadowBlur = reduce ? 0 : 10;
    const obs = run.course.obs;
    for (let i = Math.max(0, run.oi - 1); i < obs.length; i++) {
      const x = PX + obs[i].x - d;
      if (x > W + 40) break;
      if (x > -40) obstacle(ctx, obs[i].k, x, gy);
    }
    ctx.shadowBlur = 0;

    // gems
    const gems = run.course.gems;
    for (let i = Math.max(0, run.gi - 1); i < gems.length; i++) {
      const m = gems[i];
      const x = PX + m.x - d;
      if (x > W + 40) break;
      if (m.t || x < -30) continue;
      const bob = Math.sin(t * 3.2 + m.x * 0.05) * 2;
      ctx.drawImage(sprite(m.i, ppu), x - 20, gy - m.y - 20 + bob, 40, 40);
    }
    ctx.globalAlpha = 1;
  }

  // the runner
  if (!s.dead) {
    const py = gy - h - PR;
    for (let i = 1; i < 9; i++) {
      ctx.fillStyle = `rgba(${CYAN},${0.2 * (1 - i / 9)})`;
      ctx.beginPath();
      ctx.arc(PX - i * 6, gy - run.trail[i * 2] - PR, PR * (1 - i * 0.08), 0, 6.283);
      ctx.fill();
    }
    const stretch = 1 + Math.min(Math.abs(run.vy) / 3200, 0.18);
    ctx.save();
    ctx.translate(PX, py);
    ctx.scale(1 / stretch, stretch);
    const orb = ctx.createRadialGradient(-4, -5, 2, 0, 0, PR);
    orb.addColorStop(0, '#d9fbff');
    orb.addColorStop(0.45, '#00e5ff');
    orb.addColorStop(1, '#009bb0');
    ctx.shadowColor = `rgba(${CYAN},${vis < 0.5 ? 0.95 : 0.7})`;
    ctx.shadowBlur = reduce ? 0 : vis < 0.5 ? 26 : 18;
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(0, 0, PR, 0, 6.283);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#001316';
    ctx.strokeStyle = '#001316';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    if (vis < 0.5) {
      // eyes closed in the dark
      ctx.beginPath();
      ctx.arc(-4, -1, 2.3, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, -1, 2.3, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-4, -1, 1.9, 0, 6.283);
      ctx.arc(4, -1, 1.9, 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
  }

  // pop-ups and crash shards
  ctx.font = '700 13px Sora, "Sora Variable", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const p of fx.pops) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.dark ? '#ffc53d' : '#00e5ff';
    ctx.fillText(p.txt, PX + 8, gy - p.h - PR - 22 - (0.7 - p.life) * 34);
  }
  for (const p of fx.parts) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = `rgb(${p.c})`;
    ctx.fillRect(p.x - p.r, gy - p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;

  // caption: warns before the dark, counts it down, then says the lights are back
  const hs = s.live ? hudState(run.course, d) : null;
  if (hs) {
    ctx.font = FONT;
    ctx.textAlign = 'center';
    if (hs.dark) {
      ctx.fillStyle = `rgba(${CYAN},0.9)`;
      ctx.fillText('Lights out', W / 2, 24);
      ctx.fillStyle = `rgba(${CYAN},0.16)`;
      ctx.fillRect(W / 2 - 50, 33, 100, 3);
      ctx.fillStyle = `rgb(${CYAN})`;
      ctx.fillRect(W / 2 - 50, 33, 100 * hs.left, 3);
    } else {
      ctx.fillStyle = hs.soon ? `rgba(255,197,61,${0.7 + 0.3 * Math.sin(t * 8)})` : 'rgba(52,232,158,.9)';
      ctx.fillText(hs.soon ? 'Lights out soon' : 'Lights on', W / 2, 24);
    }
  }

  if (fx.flash > 0) {
    ctx.setTransform(ppu, 0, 0, ppu, 0, 0);
    ctx.fillStyle = `rgba(255,255,255,${fx.flash * 0.28})`;
    ctx.fillRect(0, 0, W, H);
  }
}
