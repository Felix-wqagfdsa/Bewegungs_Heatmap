const APP = 'pinkelkarte-v3';
const TILES = 'pinkelkarte-tiles';
const SHELL = ['./', 'index.html', 'anleitung.html', 'datenschutz.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/leaflet-heat.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== APP && k !== TILES).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trimTiles(max = 3000) {
  const c = await caches.open(TILES); const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.hostname === 'tile.openstreetmap.org') {
    // Kartenkacheln: Netz zuerst, offline aus dem Cache
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok || res.type === 'opaque') {
        const copy = res.clone();
        caches.open(TILES).then((c) => c.put(e.request, copy)).then(() => trimTiles());
      }
      return res;
    }).catch(() => caches.match(e.request)));
    return;
  }
  if (url.origin === location.origin) {
    // App-Dateien: Cache zuerst, im Hintergrund aktualisieren
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(APP).then((c) => c.put(e.request, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});
