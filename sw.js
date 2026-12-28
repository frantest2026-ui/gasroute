// Arranque sin cobertura. La página se pide siempre a la red y la copia solo se usa si no responde,
// así cada versión nueva llega sola. Precios, rutas, tráfico y mapas no pasan por aquí.
const CACHE = 'gasroute-1', HOME = new URL('./', self.registration.scope).href;
const OWN = ['./', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
const LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(OWN.map(u => new Request(u, { cache: 'reload' })));
  await Promise.allSettled(LIBS.map(u => c.add(u)));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gasroute-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

async function page() {
  const c = await caches.open(CACHE), old = await c.match(HOME);
  const net = fetch(HOME, { cache: 'no-cache' }).then(async r => { if (!r.ok) throw new Error(r.status); await c.put(HOME, r.clone()); return r; });
  if (!old) return net;
  net.catch(() => {});
  // Con poca cobertura no se espera más de 4 segundos
  return Promise.race([net.catch(() => old), new Promise(ok => setTimeout(() => ok(old), 4000))]);
}
async function lib(req) {
  const c = await caches.open(CACHE), hit = await c.match(req.url); if (hit) return hit;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') await c.put(req.url, r.clone()); return r;
}

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (q.mode === 'navigate' && (u.origin + u.pathname === HOME || u.origin + u.pathname === HOME + 'index.html')) { const p = page(); e.respondWith(p); e.waitUntil(p.catch(() => {})); }
  else if (LIB_HOSTS.includes(u.hostname) || OWN.slice(1).some(f => HOME + f === u.origin + u.pathname)) e.respondWith(lib(q));
});
