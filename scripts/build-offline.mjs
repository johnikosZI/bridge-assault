import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = new URL('../dist/', import.meta.url);
const build = process.env.VITE_GAME_BUILD || 'local';
await writeFile(new URL('build.txt', output), build + '\n');
// The archived character bakes are no longer needed for offline play.
const legacyModels = ['knight', 'shieldbearer', 'charger', 'bombardier', 'necromancer']
  .map(name => join('models', 'characters', name + '.glb'));
await writeOfflineWorker(output, 'bridge-assault', ['firehouse', 'v2', 'combat-audio-preview.mp3', 'build.txt', ...legacyModels]);
await writeOfflineWorker(new URL('firehouse/', output), 'splash-ding', []);

async function writeOfflineWorker(dist, game, exclude) {
  const files = [];
  async function collect(path = '') {
    for (const entry of await readdir(new URL(path, dist), { withFileTypes: true })) {
      const name = join(path, entry.name);
      if (exclude.includes(name) || name === 'sw.js') continue;
      if (entry.isDirectory()) await collect(name + '/');
      else files.push(name);
    }
  }
  await collect();
  files.sort();
  const hash = createHash('sha256');
  for (const path of files) hash.update(path).update(await readFile(new URL(path, dist)));
  const version = hash.digest('hex').slice(0, 16);
  // Each active client keeps a complete release, including audio and squad portraits.
  // The firehouse HTML names its versioned bundle. Prefer the deployed picker
  // on a new visit, while retaining the installed shell and bundle for offline use.
  const latestFirehousePage = game === 'splash-ding' ? `
  if (request.mode === 'navigate' && (isHome || url.href === new URL('levels.html', index).href)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) return response;
      } catch {}
      const cache = await caches.open(cacheName);
      return await cache.match(index.href) || Response.error();
    })());
    return;
  }` : '';
  const worker = `
const prefix = '${game}:' + self.registration.scope + ':';
const cacheName = prefix + '${version}';
const paths = ${JSON.stringify(files)};
const assets = new Set(paths.map(path => new URL(path, self.registration.scope).href));
const index = new URL('index.html', self.registration.scope);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })))
  ));
});
${game === 'bridge-assault' ? `self.addEventListener('message', event => {
  if (event.data === 'APPLY_GAME_UPDATE') event.waitUntil(self.skipWaiting());
});` : ''}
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
  ${latestFirehousePage}
  if (!isHome && !assets.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(isHome ? index.href : url.href) || fetch(request)
  ));
});
`;
  await writeFile(new URL('sw.js', dist), worker);
}
