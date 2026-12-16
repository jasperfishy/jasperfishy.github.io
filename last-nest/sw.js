/* Last Nest is no longer a standalone app. Browsers that installed the old one
   keep serving its cached copy from this folder until the worker script changes,
   so this worker deletes that cache and unregisters itself. */
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => /^last-nest-v\d+$/.test(key)).map((key) => caches.delete(key)));
    await self.registration.unregister();
    await self.clients.claim();
  })());
});
