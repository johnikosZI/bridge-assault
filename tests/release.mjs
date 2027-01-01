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

test('both addresses cache the complete game and nothing else', async () => {
  for (const prefix of ['', 'v2/']) {
    const worker = await read(prefix + 'sw.js');
    const paths = JSON.parse(worker.match(/const paths = (\[.*?\]);/)[1]);
    assert.ok(paths.includes('index.html'));
    assert.ok(!paths.includes('build.txt'));
    for (const path of paths) {
      assert.doesNotMatch(path, /^v2\//);
      const bytes = await readFile(new URL(prefix + path, output));
      if (prefix === '' && !['index.html', 'manifest.webmanifest'].includes(path)) {
        assert.ok(bytes.equals(await readFile(new URL('v2/' + path, output))), path);
      }
    }
  }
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
