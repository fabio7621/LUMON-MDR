// Export an HTML file with all resources embedded, suitable for a local file URL.
import { build } from 'esbuild';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFile(join(root, name), 'utf8');
const files = {};
const types = { png: 'image/png', webp: 'image/webp' };
for (const name of (await readdir(join(root, 'assets'))).sort()) {
  const type = types[name.split('.').pop()];
  if (!type) continue;
  const bytes = await readFile(join(root, 'assets', name));
  files[name] = 'data:' + type + ';base64,' + bytes.toString('base64');
}

function replaceOnce(input, search, replacement) {
  if (input.split(search).length !== 2) throw new Error('Expected one occurrence of ' + search);
  return input.replace(search, () => replacement);
}

let main = await read('src/main.js');
main = replaceOnce(main, "img.src = 'assets/' + src;", "img.src = embeddedAssets[src];");
main = replaceOnce(
  main,
  "const src = 'assets/' + type + (portrait ? '-tall' : '') + '.webp';",
  "const src = embeddedAssets[type + (portrait ? '-tall' : '') + '.webp'];",
);
const bundle = await build({
  stdin: {
    contents: 'const embeddedAssets = ' + JSON.stringify(files) + ';\n' + main,
    sourcefile: 'src/main.js',
    resolveDir: join(root, 'src'),
  },
  write: false,
  bundle: true,
  format: 'iife',
  minify: true,
  legalComments: 'inline',
  target: 'es2020',
});
const js = bundle.outputFiles[0].text;
const css = await read('src/style.css');
const license = await read('node_modules/three/LICENSE');
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('Unsafe inline terminator');
let html = await read('index.html');
html = replaceOnce(html, '<link rel="stylesheet" href="style.css" />', '<style>\n' + css + '\n</style>');
html = replaceOnce(html, '<script src="app.js" defer></script>',
  '<script>\n/*! Three.js\n' + license + '*/\n' + js + '\n</script>');
await writeFile(join(root, '..', 'PLAY.html'), html);
console.log('PLAY.html · ' + Object.keys(files).length + ' embedded images');
