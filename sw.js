// Działa bez internetu: własne pliki najpierw z sieci, biblioteki i kroje z pamięci.
const CACHE = 'raport-2';
const OWN = ['./', 'style.css', 'app.js', 'barbell.js', 'manifest.webmanifest', 'icon-192.png'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap';
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const CDN = ['https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const ANY = { ignoreVary: true };       // Google Fonts odpowiada z nagłówkiem Vary

async function store(c, url) {
  const res = await fetch(url);
  if (res.ok) await c.put(url, res.clone());
  return res;
}
// Już pierwsza wizyta zapisuje krój i bibliotekę 3D. Brak którejś z nich nie blokuje reszty.
async function extras(c) {
  const css = await (await store(c, FONTS)).text();
  const files = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
  await Promise.allSettled([THREE, ...files].map(u => store(c, u)));
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(OWN);
  await extras(c).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('raport-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const put = res => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); } return res; };
  if (u.origin === location.origin) e.respondWith(fetch(r).then(put).catch(() => caches.match(r, { ignoreSearch: true, ...ANY }).then(m => m || caches.match('./'))));
  else if (CDN.includes(u.origin)) e.respondWith(caches.match(r, ANY).then(m => m || fetch(r).then(put)));
});
