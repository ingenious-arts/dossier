// Offline-cache: alle bestanden van de app worden bij de eerste keer bewaard.
const VERSIE = 'dossier-v3';
const BESTANDEN = ['./', 'index.html', 'app.css', 'app.js', 'data.js', 'manifest.webmanifest',
  'iconen/icoon.svg', 'iconen/icoon-192.png', 'iconen/icoon-512.png', 'iconen/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request).then(res => {
    const kopie = res.clone();
    caches.open(VERSIE).then(c => c.put(e.request, kopie));
    return res;
  }).catch(() => caches.match('index.html'))));
});
