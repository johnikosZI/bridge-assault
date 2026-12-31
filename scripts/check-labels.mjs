// PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/check-labels.mjs
// Draws army labels on this computer's graphics card and compares the batched shader with the one-label drawing.
// AGENTS.md explains the fault this catches.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  configFile: false,
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  plugins: [{
    name: 'label-check',
    configureServer(vite) {
      vite.middlewares.use('/label-check', async (_, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end(await vite.transformIndexHtml('/label-check', `<!doctype html><script type="module">
          import * as THREE from 'three';
          import * as textures from '/src/game/textures.ts';
          Object.assign(window, { THREE, textures });
        </script>`));
      });
    },
  }],
});

let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/label-check`);
  await page.waitForFunction(() => window.textures);
  const result = await page.evaluate(() => {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const gl = renderer.getContext();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    const setUp = batch => {
      const scene = new THREE.Scene();
      textures.setActiveCounterBatch(batch);
      if (batch) scene.add(batch.mesh);
      const counter = textures.createSquadCounterSprite();
      scene.add(counter.sprite);
      return { scene, batch, counter };
    };
    const batched = setUp(new textures.CounterBatch(8));
    const single = setUp(null);
    const wrong = {};
    let drawn = 0, blank = 0;
    for (const [width, height, places] of [[700, 420, 40], [1280, 720, 12], [1920, 1080, 12], [390, 844, 40]]) {
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const draw = ({ scene, batch, counter }, count, x) => {
        counter.update(count);
        counter.sprite.position.set(x, 2, 1.8);
        batch?.sync(scene);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      };
      for (const count of [7, 45, 137, 308, 1234, 98765]) {
        for (let i = 0; i < places; i++) {
          camera.position.set(0.3 * Math.sin(i), 6 + (0.21 * i) % 4, 9 + (0.37 * i) % 5);
          camera.lookAt(0, 1, -6);
          const x = (-3 + 6 * i / places + 0.00137 * i) * Math.min(1, camera.aspect); // keep it in a narrow window
          const want = draw(single, count, x), got = draw(batched, count, x);
          let differ = 0, lit = 0;
          for (let p = 0; p < want.length; p += 4) {
            if (want[p + 2] > 120) lit++;
            if (Math.abs(want[p] - got[p]) + Math.abs(want[p + 1] - got[p + 1]) + Math.abs(want[p + 2] - got[p + 2]) > 120) differ++;
          }
          drawn++;
          if (!lit) blank++;
          if (differ > 8) wrong[count] = (wrong[count] ?? 0) + 1;
        }
      }
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return { card: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), drawn, blank, wrong };
  });
  console.log(result);
  assert.doesNotMatch(result.card, /SwiftShader|Basic Render/i, 'needs a real graphics card: software drawing hides this fault');
  assert.equal(result.blank, 0, 'every label should be on screen');
  assert.deepEqual(result.wrong, {}, 'labels show the wrong digits');
} finally {
  await browser?.close();
  await server.close();
}
