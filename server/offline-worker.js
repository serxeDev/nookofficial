/*
 * Keeps a full copy of Nook on this computer, so it opens with no internet and with its server
 * switched off. server/offline.js fills in the capital words. While the server answers, its
 * files are used, so changes show straight away; the copy is only for when it does not.
 */
const CACHE = 'nook-__HASH__', VERSION = '__VERSION__';
const FILES = __FILES__;
const known = new Set(FILES);
const PATIENCE = 4000; // How long a slow server may take before the copy is used

self.addEventListener('install', (e) => {
  // All or nothing: a half-finished copy never replaces a complete one.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((all) => Promise.all(all.filter((k) => k.startsWith('nook-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const settingsAlone = () => new Response(JSON.stringify({ canOpenLinks: false, version: VERSION }), { headers: { 'Content-Type': 'application/json' } });

async function answer(request, spare) {
  const net = fetch(request);
  net.catch(() => {}); // Handled below, or no longer needed
  const late = new Promise((r) => { setTimeout(r, PATIENCE); });
  try {
    const res = await Promise.race([net, late]);
    if (res && res.status < 500) return res;
  } catch { /* No server: use the copy */ }
  return (await spare()) || net;
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const copyOf = (path) => async () => (await caches.open(CACHE)).match(path);
  if (url.pathname === '/api/config') e.respondWith(answer(request, async () => settingsAlone()));
  else if (known.has(url.pathname)) e.respondWith(answer(request, copyOf(url.pathname)));
  else if (request.mode === 'navigate') e.respondWith(answer(request, copyOf('/index.html')));
});
