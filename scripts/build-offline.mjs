import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
const files = [];
async function collect(path = '') {
  for (const entry of await readdir(new URL(path, dist), { withFileTypes: true })) {
    const name = join(path, entry.name);
    if (entry.isDirectory()) await collect(name + '/');
    else if (!['sw.js', 'combat-audio-preview.mp3'].includes(name)) files.push(name);
  }
}
await collect();
files.sort();
const hash = createHash('sha256');
for (const path of files) hash.update(path).update(await readFile(new URL(path, dist)));
const version = hash.digest('hex').slice(0, 16);
// Each active client keeps a complete release, including audio and squad portraits.
const worker = `
const prefix = 'bridge-assault:' + self.registration.scope + ':';
const cacheName = prefix + '${version}';
const paths = ${JSON.stringify(files)};
const assets = new Set(paths.map(path => new URL(path, self.registration.scope).href));
const index = new URL('index.html', self.registration.scope);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })))
  ));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  const isHome = request.mode === 'navigate' && (url.href === self.registration.scope || url.href === index.href);
  if (!isHome && !assets.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(isHome ? index.href : url.href) || fetch(request)
  ));
});
`;
await writeFile(new URL('sw.js', dist), worker);
