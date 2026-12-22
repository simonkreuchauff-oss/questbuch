// Service Worker: macht die App offline nutzbar.
// Bei jeder Änderung an den App-Dateien die Versionsnummer erhöhen.
const CACHE = 'questbuch-v10';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './icons.js', './arena.js', './images/monsters/goblin.webp', './images/monsters/wolf.webp', './images/monsters/troll.webp', './fonts/fraunces-800.woff2', './fonts/nunito-600.woff2', './fonts/nunito-800.woff2', './config.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Eigene Dateien: zuerst Netz (damit Updates sofort ankommen), sonst Cache.
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Supabase-Bibliothek vom CDN: einmal laden, dann aus dem Cache.
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }))
    );
  }
  // Alles andere (Supabase-Datenbank) geht ganz normal übers Netz.
});
