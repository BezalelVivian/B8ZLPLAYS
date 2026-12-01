// Counts one game start. Stores only day, game, mode and country (from Cloudflare). No IP, no ID.
// Needs a D1 database bound to this Pages project with the variable name DB (see README).
const GAMES = new Set(['timer', 'higherlower', 'digitcode', 'letterhunt', 'gemlock', 'bingo', 'tictactoe', 'sudoku', 'runner', 'room']);
const MODES = new Set(['solo', 'local', 'online', 'join']);

export async function onRequestPost({ request, env }) {
  const ok = new Response(null, { status: 204 });
  if (!env.DB) return ok;
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return ok; // ignore other sites
  try {
    const text = await request.text();
    if (text.length > 200) return ok;
    const { game, mode } = JSON.parse(text);
    if (!GAMES.has(game) || !MODES.has(mode)) return ok;
    const country = /^[A-Z]{2}$/.test(request.cf?.country || '') ? request.cf.country : 'XX';
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.prepare(
      'INSERT INTO plays (day, game, mode, country, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT(day, game, mode, country) DO UPDATE SET n = n + 1'
    ).bind(day, game, mode, country).run();
  } catch { /* never fail the game over analytics */ }
  return ok;
}
