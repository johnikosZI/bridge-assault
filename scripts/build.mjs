import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = new URL('../', import.meta.url);
const tscBin = fileURLToPath(new URL('node_modules/typescript/bin/tsc', root));

const typecheck = new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [tscBin, '--noEmit'], {
    cwd: fileURLToPath(root),
    stdio: 'inherit',
  });
  child.on('error', reject);
  child.on('exit', code => {
    if (code === 0) resolve();
    else reject(new Error(`tsc --noEmit exited with code ${code}`));
  });
});

// Each standalone game keeps its own hashed bundle and offline scope.
function buildSideGame(game) {
  return build({
    root: fileURLToPath(new URL('../' + game + '/', import.meta.url)),
    base: './',
    configFile: false,
    publicDir: '../public/' + game,
    build: {
      outDir: fileURLToPath(new URL('../dist/' + game + '/', import.meta.url)),
      emptyOutDir: true,
      target: 'es2022',
      reportCompressedSize: false,
    },
  });
}

const bundle = (async () => {
  await build({ root: fileURLToPath(root) });
  await import('./build-firehouse.mjs');
  for (const game of ['rune-march', 'dino-ride', 'monster-jam', 'aigaio']) await buildSideGame(game);
  await import('./build-offline.mjs');
})();

await Promise.all([typecheck, bundle]);
