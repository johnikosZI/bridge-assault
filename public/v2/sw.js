// Retired v2 staging copy: replaces the old offline worker, clears its caches and unregisters.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.includes('/v2/')) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(new URL('../', self.registration.scope).href);
  })());
});
