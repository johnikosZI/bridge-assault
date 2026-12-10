// Bakes v2 character models: starts the v2 dev server, opens tools/bake-characters.html in headless
// Chromium and writes public/models/characters/<name>.glb. Needs the KayKit sources (CC0) in
// tools/src-models/ and playwright-core with a Chromium install:
//   CHROME=/path/to/chrome node v2/scripts/bake-characters.mjs
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, configFile: false, server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME });
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error(e));
  await page.goto('http://localhost:5199/tools/bake-characters.html');
  await page.waitForSelector('body[data-ready="1"]');
  const files = await page.evaluate(() => window.bakeAll());
  const out = new URL('../public/models/characters/', import.meta.url);
  await mkdir(out, { recursive: true });
  for (const [name, b64] of Object.entries(files)) {
    const buf = Buffer.from(b64, 'base64');
    await writeFile(new URL(`${name}.glb`, out), buf);
    console.log(`${name}.glb ${(buf.length / 1024).toFixed(0)} KB`);
  }
} finally {
  await browser.close();
  await server.close();
}
