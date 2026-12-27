// Run after the production build. A broken asset URL prevents the entire offline install.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const output = new URL('../dist/', import.meta.url);
const read = (path) => readFile(new URL(path, output), 'utf8');

test('the main game and existing V2 installs use the same release and retain their launch URLs', async () => {
  const main = await read('index.html');
  const v2 = await read('v2/index.html');
  assert.doesNotMatch(main, /noindex|\/v2\//);
  assert.match(v2, /name="robots" content="noindex, nofollow"/);
  const bundles = page => [...page.matchAll(/(?:href|src)="\.\/(assets\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(bundles(main).some(path => path.endsWith('.js')));
  assert.deepEqual(bundles(main), bundles(v2));
  for (const [prefix, title, page] of [['', 'Bridge Assault', main], ['v2/', 'Bridge Assault V2', v2]]) {
    assert.ok(page.includes('<title>' + title + '</title>'));
    assert.ok(page.includes('name="apple-mobile-web-app-title" content="' + title + '"'));
    assert.ok(page.includes('id="settings-fps"') && page.includes('id="vic-veterans"'));
    const manifest = JSON.parse(await read(prefix + 'manifest.webmanifest'));
    assert.equal(manifest.name, title);
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.equal((await read(prefix + 'build.txt')).trim(), process.env.VITE_GAME_BUILD || 'local');
  }
});

test('each game caches only its own files and both Bridge Assault routes work offline', async () => {
  for (const prefix of ['', 'v2/', 'firehouse/', 'dino-ride/', 'monster-jam/', 'dad-duck/', 'aigaio/']) {
    const worker = await read(prefix + 'sw.js');
    const paths = JSON.parse(worker.match(/const paths = (\[.*?\]);/)[1]);
    assert.ok(paths.includes('index.html'));
    assert.ok(!paths.includes('build.txt'));
    for (const path of paths) {
      assert.doesNotMatch(path, /^(v2|firehouse|dino-ride|monster-jam|dad-duck|aigaio)\//);
      const bytes = await readFile(new URL(prefix + path, output));
      if (prefix === '' && !['index.html', 'manifest.webmanifest'].includes(path)) {
        assert.ok(bytes.equals(await readFile(new URL('v2/' + path, output))), path);
      }
    }
  }
});

test('Dino Ride launches and installs under its own directory with a complete offline bundle', async () => {
  const prefix = 'dino-ride/';
  const page = await read(prefix + 'index.html');
  const manifest = JSON.parse(await read(prefix + 'manifest.webmanifest'));
  assert.equal(manifest.name, 'Oliver & Dad’s Dino Ride');
  assert.equal(manifest.short_name, 'Dino Ride');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  assert.match(page, /noindex,nofollow/);
  assert.match(page, /Oliver &amp; Dad’s Dino Ride/);
  assert.match(page, /id="restore-voice"/);
  assert.match(page, /src="\.\/assets\/[^"]+\.js"/);
  const worker = await read(prefix + 'sw.js');
  assert.equal((await read(prefix + 'build.txt')).trim(), process.env.VITE_GAME_BUILD || 'local');
  assert.match(page, /id="update"/);
  assert.ok(worker.includes('dinoBuild: ' + JSON.stringify(process.env.VITE_GAME_BUILD || 'local')));
  const files = JSON.parse(worker.match(/const paths = (\[.*?\]);/)[1]);
  for (const asset of [...page.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(m => m[1])) {
    assert.ok(files.includes(asset), asset);
  }
  for (const file of ['manifest.webmanifest', 'family.webmanifest']) {
    assert.ok(files.includes(file));
    assert.ok(page.includes('./' + file));
  }
  const family = JSON.parse(await read(prefix + 'family.webmanifest'));
  assert.ok(!('start_url' in family), 'Use the saved document URL including its private fragment');
  assert.deepEqual({ ...family, start_url: './' }, manifest);
  for (const icon of manifest.icons) {
    assert.ok(files.includes(icon.src.slice(2)), icon.src);
  }
  assert.ok(files.some(file => file.endsWith('.bin')));
  assert.ok(files.every(file => !/\.(pcm|m4a|wav)$/.test(file)));
});

test('Dino Ride only activates a complete download and can reopen a family link offline', async () => {
  const scope = 'https://example.test/bridge-assault/dino-ride/';
  const handlers = {};
  let activated = 0;
  let fail = true;
  const cache = {
    async addAll() { if (fail) throw new Error('Interrupted download'); },
    async match(url) { return url === scope + 'index.html' ? 'cached game' : undefined; },
  };
  runInNewContext(await read('dino-ride/sw.js'), {
    URL, Request,
    self: {
      registration: { scope },
      addEventListener(type, handler) { handlers[type] = handler; },
      skipWaiting() { activated++; },
    },
    caches: { open: async () => cache },
  });
  const install = () => new Promise(resolve => handlers.install({ waitUntil: resolve }));
  await assert.rejects(install(), /Interrupted download/);
  assert.equal(activated, 0);
  fail = false;
  await install();
  assert.equal(activated, 1);
  let response;
  handlers.fetch({
    request: { method: 'GET', mode: 'navigate', url: scope + '?v=2#voice=example' },
    respondWith(pending) { response = pending; },
  });
  assert.equal(await response, 'cached game');
});

test('a challenge link opens the installed game offline, at either address', async () => {
  for (const prefix of ['', 'v2/']) {
    const scope = 'https://example.test/bridge-assault/' + prefix;
    const handlers = {};
    runInNewContext(await read(prefix + 'sw.js'), {
      URL, Request,
      fetch() { throw new Error('offline'); },
      self: { registration: { scope }, addEventListener(type, handler) { handlers[type] = handler; } },
      caches: { open: async () => ({ match: async url => url === scope + 'index.html' ? 'cached game' : undefined }) },
    });
    for (const page of ['', 'index.html', '?gfx=mobile']) {
      let response;
      handlers.fetch({
        request: { method: 'GET', mode: 'navigate', url: scope + page + '#by=Mia&race=AbCz' },
        respondWith(pending) { response = pending; },
      });
      assert.equal(await response, 'cached game', prefix + page);
    }
  }
});

test('Monster Ruckus stays unlisted with its own offline install in either orientation', async () => {
  const base = 'monster-jam/';
  for (const prefix of ['', 'v2/']) {
    assert.doesNotMatch(await read(prefix + 'index.html'), /monster-jam|Monster Ruckus/i);
    assert.doesNotMatch(await read(prefix + 'sw.js'), /monster-jam/);
  }
  const page = await read(base + 'index.html');
  assert.match(page, /noindex,nofollow/);
  const manifest = JSON.parse(await read(base + 'manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.orientation, 'any');
  const worker = await read(base + 'sw.js');
  const files = JSON.parse(worker.match(/const paths = (\[.*?\]);/)[1]);
  for (const asset of page.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) assert.ok(files.includes(asset[1]));
  for (const icon of manifest.icons) assert.ok(files.includes(icon.src.slice(2)));
  assert.ok(files.some(file => file.endsWith('.woff2')));
  for (const id of ['play', 'chase', 'power', 'silly', 'tracks-open', 'stadium']) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(files.some(file => file.endsWith('.bin')), 'Encrypted family audio is available offline');
  assert.equal(files.filter(file => file.endsWith('.mp3')).length, 4, 'One song per course');
  assert.equal(files.filter(file => file.endsWith('.wav')).length, 6, 'One roar per monster');
});

test('Λέξεις στο Αιγαίο stays unlisted and has its own Greek offline install', async () => {
  for (const prefix of ['', 'v2/', 'firehouse/', 'dino-ride/', 'monster-jam/']) {
    assert.doesNotMatch(await read(prefix + 'index.html'), /aigaio|Λέξεις στο Αιγαίο/i);
    assert.doesNotMatch(await read(prefix + 'sw.js'), /aigaio/);
  }
  await assert.rejects(read('v2/aigaio/index.html'), { code: 'ENOENT' });
  const page = await read('aigaio/index.html');
  assert.match(page, /<html lang="el">/);
  assert.match(page, /name="robots" content="noindex,nofollow"/);
  assert.match(page, /<title>Λέξεις στο Αιγαίο<\/title>/);
  const manifest = JSON.parse(await read('aigaio/manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  const worker = await read('aigaio/sw.js');
  const files = JSON.parse(worker.match(/const paths = (\[.*?\]);/)[1]);
  assert.match(page, /id="language"/);
  assert.match(page, /id="keyboard" lang="el"/);
  assert.match(page, /id="tiles" lang="el"/);
  assert.ok(files.some(file => file.endsWith('.mp3')), 'Music is available offline');
  for (const cue of ['buy', 'land', 'miss', 'found', 'win', 'round', 'zero']) {
    assert.ok(files.some(file => file.startsWith('assets/' + cue + '-') && file.endsWith('.wav')), cue);
  }
  for (const asset of page.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) assert.ok(files.includes(asset[1]));
  for (const icon of manifest.icons) assert.ok(files.includes(icon.src.slice(2)));
});

test('Dad, Duck! has an unlisted offline story and its own launch scope', async () => {
  for (const prefix of ['', 'v2/', 'firehouse/', 'dino-ride/', 'monster-jam/', 'aigaio/']) {
    assert.doesNotMatch(await read(prefix + 'index.html'), /dad-duck|Dad, Duck!/i);
    assert.doesNotMatch(await read(prefix + 'sw.js'), /dad-duck/);
  }
  await assert.rejects(read('v2/dad-duck/index.html'), { code: 'ENOENT' });
  assert.match(await read('dad-duck/index.html'), /noindex,nofollow/);
  const manifest = JSON.parse(await read('dad-duck/manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  const worker = await read('dad-duck/sw.js');
  for (const name of ['story-v5-1.bin', 'story-v5-2.bin']) {
    assert.ok(worker.includes(name));
    assert.ok((await readFile(new URL('dad-duck/' + name, output))).length > 100000);
  }
  assert.ok(!worker.includes('story-v4.bin'));
  assert.ok(worker.includes('waddle.mp3'));
  assert.doesNotMatch(worker, /\.jpe?g/i);
});
