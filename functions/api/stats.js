// Private numbers for the owner: GET /api/stats with header "x-stats-key: <STATS_KEY>".
// Set STATS_KEY as a secret in Pages > Settings > Variables. Without it this endpoint stays closed.
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  const key = env.STATS_KEY;
  const given = request.headers.get('x-stats-key') || '';
  if (!key || given.length !== key.length || given !== key) return json({ error: 'forbidden' }, 403);
  if (!env.DB) return json({ error: 'no database bound' }, 500);
  const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  const q = (sql) => env.DB.prepare(sql).bind(since).all().then((r) => r.results);
  const [byDay, byGame, byCountry, byMode] = await Promise.all([
    q('SELECT day, SUM(n) AS n FROM plays WHERE day >= ?1 GROUP BY day ORDER BY day'),
    q('SELECT game, SUM(n) AS n FROM plays WHERE day >= ?1 GROUP BY game ORDER BY n DESC'),
    q('SELECT country, SUM(n) AS n FROM plays WHERE day >= ?1 GROUP BY country ORDER BY n DESC LIMIT 15'),
    q('SELECT mode, SUM(n) AS n FROM plays WHERE day >= ?1 GROUP BY mode ORDER BY n DESC'),
  ]);
  return json({ since, byDay, byGame, byCountry, byMode });
}
