import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const output = new URL('../dist/', import.meta.url);
const build = process.env.VITE_GAME_BUILD || 'local';
await writeFile(new URL('build.txt', output), build + '\n');
// The current game builds these characters in code. Leave the archived models out of both caches.
const legacyModels = ['knight', 'shieldbearer', 'charger', 'bombardier', 'necromancer']
  .map(name => join('models', 'characters', name + '.glb'));
const exclude = ['firehouse', 'dino-ride', 'monster-jam', 'dad-duck', 'aigaio', 'v2', 'combat-audio-preview.mp3', 'build.txt', ...legacyModels];
await writeOfflineWorker(new URL('firehouse/', output), 'splash-ding', []);
await writeOfflineWorker(new URL('monster-jam/', output), 'monster-jam', []);
await writeOfflineWorker(new URL('dad-duck/', output), 'dad-duck', []);
await writeOfflineWorker(new URL('aigaio/', output), 'aigaio', []);
// Without start_url, a family install starts at the document URL, including its
// private fragment. Neither manifest nor the server receives the voice key.
const familyManifest = JSON.parse(await readFile(new URL('dino-ride/manifest.webmanifest', output), 'utf8'));
delete familyManifest.start_url;
await writeFile(new URL('dino-ride/family.webmanifest', output), JSON.stringify(familyManifest, null, 2) + '\n');
await writeFile(new URL('dino-ride/build.txt', output), build + '\n');
await writeOfflineWorker(new URL('dino-ride/', output), 'dino-ride', ['build.txt']);
await writeOfflineWorker(output, 'bridge-assault', exclude);

// Keep existing /v2/ installations in their own scope. Both addresses ship
// the same bundles, while the old bookmark keeps its name and noindex tag.
const v2 = new URL('v2/', output);
await mkdir(v2, { recursive: true });
for (const name of await readdir(output)) {
  if (['v2', 'dino-ride', 'monster-jam', 'dad-duck', 'aigaio', 'sw.js', 'index.html', 'manifest.webmanifest'].includes(name)) continue;
  await cp(new URL(name, output), new URL(name, v2), { recursive: true });
}
const html = await readFile(new URL('index.html', output), 'utf8');
await writeFile(new URL('index.html', v2), html
  .replace('<head>', '<head>\n    <meta name="robots" content="noindex, nofollow" />')
  .replace('<title>Bridge Assault</title>', '<title>Bridge Assault V2</title>')
  .replace('name="apple-mobile-web-app-title" content="Bridge Assault"', 'name="apple-mobile-web-app-title" content="Bridge Assault V2"'));
const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', output), 'utf8'));
manifest.name = manifest.short_name = 'Bridge Assault V2';
await writeFile(new URL('manifest.webmanifest', v2), JSON.stringify(manifest, null, 2) + '\n');
await writeOfflineWorker(v2, 'bridge-assault', exclude);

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
  // Dino Ride activates complete downloads immediately. Its page handles safe reloads.
  const autoUpdate = game === 'dino-ride';
  const latestPage = game !== 'bridge-assault' && !autoUpdate ? `
  if (request.mode === 'navigate' && (isHome${game === 'splash-ding' ? " || url.href === new URL('levels.html', index).href" : ''})) {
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
  )${autoUpdate ? '.then(() => self.skipWaiting())' : ''});
});
${autoUpdate ? `self.addEventListener('message', event => {
  if (event.data === 'DINO_RIDE_BUILD') event.source?.postMessage({ dinoBuild: ${JSON.stringify(build)} });
});` : game === 'bridge-assault' ? `self.addEventListener('message', event => {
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
  url.search = '';${autoUpdate || game === 'bridge-assault' ? "\n  url.hash = '';" : ''}
  const isHome = request.mode === 'navigate' && (url.href === self.registration.scope || url.href === index.href);
  ${latestPage}
  if (!isHome && !assets.has(url.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(isHome ? index.href : url.href) || fetch(request)
  ));
});
`;
  await writeFile(new URL('sw.js', dist), worker);
}
