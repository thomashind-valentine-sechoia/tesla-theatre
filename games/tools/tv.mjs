// Makes the copies of the games that older browsers run, such as the one in a 2021 LG TV (Chromium 79). Run it after changing any game:
//   npm install --prefix /tmp/tv esbuild@0.28.2 && NODE_PATH=/tmp/tv/node_modules node games/tools/tv.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const { build } = createRequire(import.meta.url)('esbuild');
const games = fileURLToPath(new URL('..', import.meta.url)), out = path.join(games, 'tv'), entries = {}, workers = {};
for (const g of fs.readdirSync(games)) {
  const page = path.join(games, g, 'index.html'), main = fs.existsSync(page) && fs.readFileSync(page, 'utf8').match(/src="\.\.\/run\.js" data-main="([^"]+)"/);
  if (main) entries[g] = path.join(games, g, main[1]);
}
const mains = new Set(Object.values(entries));
const plugin = { name: 'tv', setup(b) {
  b.onLoad({ filter: /\.m?js$/ }, ({ path: file }) => {
    let code = fs.readFileSync(file, 'utf8'); const here = path.relative(games, file).split(path.sep).join('/'), game = here.split('/')[0];
    if (here.includes('/vendor/three')) return { contents: code, loader: 'js' };
    code = code.replace(/new Worker\(new URL\('([^']+)', import\.meta\.url\), \{ type: 'module' \}\)/g, (_, f) => { workers[`${game}-worker`] = path.join(path.dirname(file), f); return `new Worker(new URL('./${game}-worker.js', import.meta.url))`; });
    code = code.replace(/(new URL\((?!'\.\/[a-z]+-worker\.js')[^;]*?, )import\.meta\.url/g, `$1new URL('../${here}', import.meta.url)`);
    code = code.replace(/(\d[\d.]*|\})cq([wh])\b/g, (_, n, a) => n === '}' ? `}cq${a}` : `calc(${n}*var(--cq${a}))`).replace(/`(\$\{[^}]*\})cq([wh])`/g, '`calc(${$1}*var(--cq$2))`'.replace('${$1}', '$1'));
    if (mains.has(file)) {                       // these wait for things at the top level, which older browsers can't do
      const lines = code.split('\n'), top = lines.filter(l => /^import\b/.test(l)), rest = lines.map(l => /^import\b/.test(l) ? '' : l);
      code = `${top.join('\n')}\n(async () => {\n${rest.join('\n')}\n})();`;
    }
    return { contents: code, loader: 'js' };
  });
} };
const common = { bundle: true, minify: true, target: 'chrome79', outdir: out, legalComments: 'inline', logLevel: 'warning', plugins: [plugin] };
fs.rmSync(out, { recursive: true, force: true });
await build({ ...common, entryPoints: entries, format: 'esm', splitting: true, chunkNames: 'part-[hash]' });
await build({ ...common, entryPoints: workers, format: 'iife' });
console.log(`${Object.keys(entries).length} games, ${Object.keys(workers).length} workers, ${(fs.readdirSync(out).reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(1)} MB in games/tv`);
