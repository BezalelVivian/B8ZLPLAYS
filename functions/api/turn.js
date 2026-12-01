// Cloudflare Pages Function: hands the browser short-lived TURN relay credentials.
// TURN is what lets two phones on strict mobile networks connect. Cloudflare's TURN service has
// a generous free tier. Setup (once): see "Make online rooms reliable" in README.md.
// Needs two secrets in Pages > Settings > Variables: CF_TURN_KEY_ID and CF_TURN_API_TOKEN.
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestGet({ request, env }) {
  // Only our own pages may ask for relay credentials (stops other sites borrowing your free quota).
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ iceServers: [] }, 403);
  const id = env.CF_TURN_KEY_ID;
  const token = env.CF_TURN_API_TOKEN;
  if (!id || !token) return json({ iceServers: [] });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
    });
    if (!r.ok) return json({ iceServers: [] });
    const data = await r.json();
    return json({ iceServers: data.iceServers || [] });
  } catch {
    return json({ iceServers: [] });
  }
}
