// A saved game can still be controlled by an older offline worker. Give new HTML
// a content-addressed game script so that worker cannot supply an older module.
import { build } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = new URL('../dist/firehouse/', import.meta.url);
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    target: 'es2022',
    reportCompressedSize: false,
    outDir: fileURLToPath(dir),
    emptyOutDir: false,
    lib: { entry: fileURLToPath(new URL('../public/firehouse/game.js', import.meta.url)), formats: ['es'] },
    rollupOptions: { output: { entryFileNames: 'play-[hash].js' } }
  }
});
const entry = [result].flat().flatMap(bundle => bundle.output).find(file => file.isEntry);
const html = (await readFile(new URL('index.html', dir), 'utf8')).replace('src="./game.js"', 'src="./' + entry.fileName + '"');
for (const page of ['index.html', 'levels.html']) await writeFile(new URL(page, dir), html);
