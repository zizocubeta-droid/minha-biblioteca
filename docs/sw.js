const V = 'adea07a4cd', APP = 'app-' + V, CAPAS = 'capas';
const ARQ = ["./","./app.css","./app.js","./archivo.woff2","./config.js","./icone-192.png","./icone-512.png","./index.html","./manifest.webmanifest","./nuvem.js","./zxing_reader.wasm"];
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(ARQ.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('app-') && k !== APP).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    // Rede primeiro, para receber atualizações; sem internet, usa a cópia guardada.
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(x => {
      if (x.ok) { const c = x.clone(); e.waitUntil(caches.open(APP).then(k => k.put(r, c))); }
      return x;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
  } else if (r.destination === 'image') {
    e.respondWith(caches.open(CAPAS).then(async k => (await k.match(r)) || fetch(r).then(x => { e.waitUntil(k.put(r, x.clone())); return x; })));
  }
});
