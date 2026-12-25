// Regenerates public/uniforms/*.webp (shop portraits) from the current trooper geometry.
//   CHROME=/path/to/chrome node scripts/render-portraits.mjs
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, configFile: false, server: { port: 5196, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error(e));
  await page.goto('http://localhost:5196/tools/render-portraits.html');
  await page.waitForSelector('body[data-ready="1"]', { state: 'attached' });
  // Pass --market for the commander and weapon art instead of the uniform catalog.
  const market = process.argv.includes('--market');
  const output = new URL(market ? '../public/market/' : '../public/uniforms/', import.meta.url);
  await mkdir(output, { recursive: true });
  const files = market
    ? await page.evaluate(async () => (await import('/scripts/render-market.js')).renderMarket())
    : await page.evaluate(() => window.renderAll());
  for (const [name, url] of Object.entries(files)) {
    await writeFile(new URL(name + '.webp', output), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(Object.keys(files).length + ' portraits');
} finally {
  await browser.close();
  await server.close();
}
