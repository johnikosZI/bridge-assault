import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'firehouse-directory-index',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname === '/firehouse') {
          res.writeHead(302, { Location: '/firehouse/' + url.search }).end();
          return;
        }
        if (url.pathname === '/firehouse/' || url.pathname === '/firehouse/levels.html') req.url = '/firehouse/index.html' + url.search;
        next();
      });
    },
  }],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rolldownOptions: {
      input: ['index.html', 'proto/forest.html', 'proto/ramp.html',
        'proto/graveyard.html'].map(path =>
        'proto/climb.html',
      ].map(path =>
        fileURLToPath(new URL(path, import.meta.url))),
    },
    target: 'es2022',
    sourcemap: false,
    reportCompressedSize: false,
  },
});
