import { build } from 'esbuild';
import { copyFile, cp, mkdir } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
await Promise.all([
  build({
    entryPoints: ['main.js'],
    bundle: true,
    format: 'iife',
    outfile: 'dist/app.js',
    minify: true,
    legalComments: 'inline',
    target: 'es2020',
  }),
  ...['index.html', 'style.css'].map((f) => copyFile(f, 'dist/' + f)),
  cp('assets', 'dist/assets', { recursive: true }),
  copyFile('node_modules/three/LICENSE', 'dist/THREE-LICENSE.txt'),
]);
