// Offline support: the app is saved on the first visit, then opens with no internet.
// Network first (you always get the newest version when online), cache as the fallback.
// Never touches WebRTC / matchmaking traffic (only same-origin GET requests are cached).
const CACHE = 'b8zl-v5';

async function precache() {
  try {
    const c = await caches.open(CACHE);
    const page = await fetch('/', { cache: 'reload' });
    const html = await page.clone().text();
    await c.put('/', page);
    const urls = new Set([...html.matchAll(/(?:src|href)="(\/[^"/][^"]*)"/g)].map((m) => m[1]));
    await Promise.all([...urls].map((u) => c.add(u).catch(() => {})));
    // fonts are referenced from the stylesheet, so read it and save them too
    for (const u of urls) {
      if (!u.endsWith('.css')) continue;
      const css = await (await c.match(u))?.text();
      const fonts = [...(css || '').matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)].map((m) => m[1]);
      await Promise.all(fonts.map((f) => c.add(f).catch(() => {})));
    }
  } catch {
    /* offline during install: the runtime cache below still fills in as pages load */
  }
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(precache());
});

self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // relay credentials must never come from the cache
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('/')))
  );
});
