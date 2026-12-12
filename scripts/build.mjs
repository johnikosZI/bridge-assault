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

const bundle = (async () => {
  await build({ root: fileURLToPath(root) });
  await import('./build-firehouse.mjs');
  await import('./build-rune-march.mjs');
  await import('./build-offline.mjs');
})();

await Promise.all([typecheck, bundle]);
