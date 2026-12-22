// Działa bez internetu: własne pliki najpierw z sieci, biblioteki i krój z pamięci.
const CACHE = 'raport-4';
const OWN = ['./', 'style.css', 'app.js', 'ui.js', 'model.js', 'store.js', 'cloud.js', 'config.js', 'klient.js', 'trener.js', 'figure.js', 'food.js', 'posilki.js', 'manifest.webmanifest', 'icon-192.png'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Geologica:wght@300..800&display=swap';
const JS = 'https://cdn.jsdelivr.net/npm/';
const CDN = ['https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const ANY = { ignoreVary: true };       // Google Fonts odpowiada z nagłówkiem Vary

async function store(c, url) { const r = await fetch(url); if (r.ok) await c.put(url, r.clone()); return r; }
async function lib(c, url, seen = new Set()) { // moduł razem z tym, co importuje
  if (seen.has(url)) return; seen.add(url);
  const t = await (await store(c, url)).text();
  await Promise.all([...t.matchAll(/(?:from|import)\s*["'](\/npm\/[^"']+)["']/g)].map(m => lib(c, new URL(m[1], url).href, seen)));
}
async function fonts(c) {
  const css = await (await store(c, FONTS)).text();
  await Promise.allSettled([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => store(c, m[1])));
}
async function accounts(c) { if (/KEY = '[^']/.test(await (await c.match('config.js')).text())) await lib(c, JS + '@supabase/supabase-js@2.49.4/+esm'); }

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(OWN);
  await lib(c, JS + 'htm@3.1.1/preact/standalone.module.js').catch(() => { });
  await Promise.allSettled([fonts(c), lib(c, JS + 'qrcode-generator@1.4.4/+esm'), accounts(c)]); // brak któregoś nie blokuje reszty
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
  if (u.origin === location.origin) e.respondWith(fetch(r, { cache: 'no-cache' }).then(put).catch(() => caches.match(r, { ignoreSearch: true, ...ANY }).then(m => m || caches.match('./'))));
  else if (CDN.includes(u.origin)) e.respondWith(caches.match(r, ANY).then(m => m || fetch(r).then(put)));
});
