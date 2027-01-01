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
// A TV's graphics chip is far weaker than a car's, so its copy of the 3D library does less: one soft shadow sample instead of five,
// shadow pictures of half the size, no second layer of shine on varnished things,
// and no glints at all on rough things, where they hardly show. The games that move all the time also go without edge smoothing.
// The board and card games, which share Verba's copy of the library, keep it: they only draw when something changes.
const swap = (code, from, to, file) => { const out = code.replace(from, to); if (out === code) throw new Error(`games/tools/tv.mjs: ${file} has changed, so "${from}" no longer matches`); return out; };
const lighter = (code, file) => {
  code = swap(code, /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[^;]*\) \* 0\.2;/, 'shadow = texture( shadowMap, shadowCoord.xyz );', file);
  code = swap(code, /(void RE_Direct_Physical\([^{]*\{[^;]*;\s*vec3 irradiance = dotNL \* directLight\.color;)/, '$1\n#ifdef TV_MATTE\nreflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * .96; return;\n#endif', file);
  code = swap(code, /vec3 iblRadiance = (getIBLRadiance\( geometryViewDir, geometryNormal, material\.roughness \));/, '#ifdef TV_MATTE\nvec3 iblRadiance = vec3( 0.0 );\n#else\nvec3 iblRadiance = $1;\n#endif', file);
  const list = code.slice(code.lastIndexOf('export{')), name = k => list.match(new RegExp(`[{,]([\\w$]+) as ${k}[,}]`))?.[1] ?? (new RegExp(`[{,]${k}[,}]`).test(list) ? k : null);
  const sun = name('DirectionalLight'), shiny = name('MeshPhysicalMaterial'), plain = name('MeshStandardMaterial');
  code = code.replace(/export\{[^]*?\};/, all => {
    let more = `class TvSun extends ${sun}{constructor(...a){super(...a);const m=this.shadow.mapSize,set=m.set;m.set=(x,y)=>set.call(m,x/2,y/2)}}class TvPlain extends ${plain}{constructor(o){super(o);if(this.roughness>=.7&&!this.metalness)this.defines={...this.defines,TV_MATTE:''}}}`; all = all.replace(`${plain} as MeshStandardMaterial`, 'TvPlain as MeshStandardMaterial'); all = all.replace(`${sun} as DirectionalLight`, 'TvSun as DirectionalLight');
    if (shiny) { more += `class TvShiny extends TvPlain{constructor(o={}){const p={};for(const k in o)if(!/^(clearcoat|sheen|specular|ior|reflectivity|transmission|thickness|iridescence|anisotropy|attenuation)/.test(k))p[k]=o[k];super(p)}}`; all = all.replace(`${shiny} as MeshPhysicalMaterial`, 'TvShiny as MeshPhysicalMaterial'); }
    if (!file.startsWith('verba/')) { const gl = name('WebGLRenderer'); more += `class TvGL extends ${gl}{constructor(o){super({...o,antialias:false})}}`; all = swap(all, `${gl} as WebGLRenderer`, 'TvGL as WebGLRenderer', file); }
    return more + all;
  });
  if (!code.includes('TvSun as ') || !code.includes('TvPlain as ') || (shiny && !code.includes('TvShiny as '))) throw new Error('games/tools/tv.mjs: could not lighten ' + file);
  return code;
};
const plugin = { name: 'tv', setup(b) {
  b.onLoad({ filter: /\.m?js$/ }, ({ path: file }) => {
    let code = fs.readFileSync(file, 'utf8'); const here = path.relative(games, file).split(path.sep).join('/'), game = here.split('/')[0];
    if (here.includes('/vendor/three')) return { contents: lighter(code, here), loader: 'js' };
    if (here.endsWith('/stage.js') && game !== 'sketch') {     // games start at the sharpness run.js picks for a TV, and may go lower if it still struggles
      code = code.replace(/devicePixelRatio( \|\| 1)?/g, 'tvRatio').replace(/ratio > \.\d+/g, 'ratio > tvRatio * .7').replace(/Math\.max\(\.\d+, ratio/g, 'Math.max(tvRatio * .7, ratio')
        .replace(/dt > \.0(24|3)\b/g, 'dt > .042').replace('ms > 30 ', 'ms > 42 ').replace(' keen = 1,', ' keen = .6,');      // run.js holds TVs to a steady 30 pictures a second
    }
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
