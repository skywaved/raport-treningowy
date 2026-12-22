// Działa bez internetu: własne pliki najpierw z sieci, biblioteki i kroje z pamięci.
const CACHE = 'raport-1';
const OWN = ['./', 'style.css', 'app.js', 'barbell.js', 'manifest.webmanifest', 'icon-192.png'];
const CDN = ['https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(OWN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('raport-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const put = res => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); } return res; };
  if (u.origin === location.origin) e.respondWith(fetch(r).then(put).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./'))));
  else if (CDN.includes(u.origin)) e.respondWith(caches.match(r).then(m => m || fetch(r).then(put)));
});
