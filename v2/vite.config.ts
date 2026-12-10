import { defineConfig } from 'vite';

// Bridge Assault v2: same game, swapped-in CC0 assets. Builds into dist/v2 next to the live game.
export default defineConfig({
  base: './',
  server: {
    port: 5174,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    outDir: '../dist/v2',
    emptyOutDir: true,
  },
});
