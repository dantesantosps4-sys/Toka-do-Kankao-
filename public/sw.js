/* Service worker da Toca do Kankão — cache de apoio e página offline. Nunca toca no painel (/admin) nem em rotas de escrita. */
const V = 'kk-v1', STATIC = V + '-static', PAGES = V + '-pages', API = V + '-api', IMGS = V + '-img';
const SHELL = ['/offline.html', '/img/pwa/icon-192.png', '/img/logo-96.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(V)) await caches.delete(k);
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms));
async function put(name, req, res, max) {
  if (!res || !res.ok || res.type === 'opaque') return res;
  const c = await caches.open(name); await c.put(req, res.clone()); if (max) trim(name, max); return res;
}
const cacheFirst = async (req) => (await caches.match(req)) || put(STATIC, req, await fetch(req));
async function swr(req, name, max) {
  const hit = await caches.match(req), net = fetch(req).then((r) => put(name, req, r, max)).catch(() => hit);
  return hit || net;
}
async function networkFirst(req, name, ms, max, pre) {
  try { const res = await Promise.race([pre ? pre.then((p) => p || fetch(req)) : fetch(req), timeout(ms)]); return await put(name, req, res, max); }
  catch { return (await caches.match(req)) || Promise.reject(new Error('offline')); }
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const p = url.pathname;
  if (p.startsWith('/admin') || p.startsWith('/api/admin') || p.startsWith('/catalogo/_previa') || p === '/sw.js') return;
  if (p.startsWith('/dist/') || p.startsWith('/fonts/')) return void e.respondWith(cacheFirst(req));
  if (p.startsWith('/img/') || p.startsWith('/media/')) return void e.respondWith(swr(req, IMGS, 160));
  if (/^\/api\/(home|lista|produto\/|sugestoes|carrinho)/.test(p)) return void e.respondWith(networkFirst(req, API, 4000, 80).catch(() => new Response(JSON.stringify({ error: 'Sem conexão.' }), { status: 503, headers: { 'Content-Type': 'application/json' } })));
  if (req.mode === 'navigate') {
    return void e.respondWith(networkFirst(req, PAGES, 5000, 30, e.preloadResponse).catch(async () => (await caches.match('/offline.html')) || new Response('Sem conexão.', { status: 503 })));
  }
});
