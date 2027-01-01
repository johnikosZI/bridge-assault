import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rolldownOptions: {
      input: ['index.html', 'proto/forest.html', 'proto/ramp.html',
        'proto/graveyard.html',
        'proto/climb.html',
      ].map(path =>
        fileURLToPath(new URL(path, import.meta.url))),
    },
    target: 'es2022',
    sourcemap: false,
    reportCompressedSize: false,
  },
});
