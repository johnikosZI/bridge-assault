// Keep all generated assets under this game's own service worker scope.
import { build } from 'vite';
import { fileURLToPath } from 'node:url';

await build({
  root: fileURLToPath(new URL('../rune-march/', import.meta.url)),
  base: './',
  configFile: false,
  publicDir: '../public/rune-march',
  build: {
    outDir: fileURLToPath(new URL('../dist/rune-march/', import.meta.url)),
    emptyOutDir: true,
    target: 'es2022',
    reportCompressedSize: false,
  },
});
