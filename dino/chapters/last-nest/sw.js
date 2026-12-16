/* Last Nest service worker — precache everything, cache-first with
   network fallback so the game plays fully offline after first load.
   Only used when the page is opened directly; inside Dinosaur Universe the
   hub's own worker serves this folder. */
const CACHE = 'last-nest-chapter-v1';
const ASSETS = [
  '.',
  'index.html',
  'css/style.css',
  'js/core.js',
  'js/audio.js',
  'js/art.js',
  'js/game.js',
  'js/main.js',
  'manifest.webmanifest',
  'assets/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    // Only this game's own older caches: the hub and the site keep theirs.
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('last-nest-chapter-') && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('index.html'));
    })
  );
});