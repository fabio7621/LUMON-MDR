import { build } from 'esbuild';
import { copyFile, cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
// Paths below are relative to project/, wherever the script is run from.
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
await mkdir('dist', { recursive: true });
await Promise.all([
  build({
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    outfile: 'dist/app.js',
    minify: true,
    legalComments: 'inline',
    target: 'es2020',
  }),
  copyFile('index.html', 'dist/index.html'),
  copyFile('src/style.css', 'dist/style.css'),
  cp('assets', 'dist/assets', { recursive: true }),
  copyFile('node_modules/three/LICENSE', 'dist/THREE-LICENSE.txt'),
]);
