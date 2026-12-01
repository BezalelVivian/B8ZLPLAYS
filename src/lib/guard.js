// Small, pure helpers that protect a room from junk or floods sent by a player's phone.

// A message must be a plain object with a short string type and a small size.
export function sane(msg, max = 4000) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return false;
  if (typeof msg.t !== 'string' || msg.t.length > 16) return false;
  try {
    return JSON.stringify(msg).length <= max;
  } catch {
    return false;
  }
}

// Token bucket: a burst is fine, a sustained flood is dropped and counted.
export function makeBucket({ burst = 24, perSec = 8 } = {}) {
  let tokens = burst;
  let stamp = Date.now();
  let strikes = 0;
  return {
    take(now = Date.now()) {
      tokens = Math.min(burst, tokens + (Math.max(0, now - stamp) / 1000) * perSec);
      stamp = now;
      if (tokens >= 1) {
        tokens -= 1;
        return true;
      }
      strikes += 1;
      return false;
    },
    strike() {
      strikes += 1;
      return strikes;
    },
    strikes: () => strikes,
  };
}
