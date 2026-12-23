// Offline-cache. Eerst het netwerk (dus altijd de nieuwste versie), zonder internet de bewaarde kopie.
const VERSIE = 'dossier-v5';
const BESTANDEN = ['./', 'index.html', 'app.css', 'app.js', 'data.js', 'manifest.webmanifest',
  'iconen/icoon.svg', 'iconen/icoon-192.png', 'iconen/icoon-512.png', 'iconen/apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' slaat de browsercache over, zodat er nooit een oude kopie in de offline-opslag komt.
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(res => {
    if (res.ok) { const kopie = res.clone(); caches.open(VERSIE).then(c => c.put(e.request, kopie)); }
    return res;
  }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(hit => hit || caches.match('index.html'))));
});
