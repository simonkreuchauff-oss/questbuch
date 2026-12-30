// Service Worker: macht die App offline nutzbar.
// Bei jeder Änderung an den App-Dateien die Versionsnummer erhöhen.
const CACHE = 'questbuch-v37';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './icons.js', './monsters.js', './arena.js', './petgear.js', './charmaker.js', './house.js', './dungeon.js', './garden.js', './photos.js', './images/monsters/goblin.webp', './images/monsters/wolf.webp', './images/monsters/troll.webp', './fonts/fraunces-800.woff2', './fonts/nunito-600.woff2', './fonts/nunito-800.woff2', './config.js', './lib/supabase-2.121.0.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/apple-touch-icon.png', './icons/favicon.png'
];

self.addEventListener('install', (e) => {
  // cache: 'reload' holt die Dateien am Zwischenspeicher des Browsers vorbei (GitHub erlaubt 10 Minuten)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
  // cache: 'no-cache' fragt jedes Mal bei GitHub nach, ob es eine neuere Fassung gibt.
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }
  // Alles andere (Supabase-Datenbank) geht ganz normal übers Netz.
});

// Erinnerungen (Push). Die Supabase-Funktion „erinnerungen“ schickt { title, body, tag, tab, quest? }.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Questbuch', {
    body: d.body || '',
    tag: d.tag || 'questbuch',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    data: { tab: d.tab || 'today', quest: d.quest || '' },
    // Knopf direkt in der Mitteilung (Android, PC). Das iPhone zeigt keine Knöpfe,
    // dort fragt die App nach dem Antippen „Erledigt?“.
    actions: d.quest ? [{ action: 'done', title: '✓ Erledigt' }] : []
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const data = e.notification.data || {};
  const tab = data.tab || 'today';
  const quest = data.quest || '';
  const done = e.action === 'done' && quest ? 1 : 0; // Knopf „Erledigt“ gedrückt: gleich abhaken
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => c.url.startsWith(self.registration.scope));
    if (open) { open.postMessage({ type: 'open-tab', tab, quest, done }); return open.focus(); }
    return self.clients.openWindow('./?tab=' + tab + (quest ? '&quest=' + encodeURIComponent(quest) : '') + (done ? '&done=1' : ''));
  }));
});
