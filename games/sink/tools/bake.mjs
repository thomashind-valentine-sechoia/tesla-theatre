// Draws each ship from above for the phones. Serve the site on port 8123, then: NODE_PATH=<playwright's folder> node bake.mjs
import { createRequire } from 'module'; import { writeFileSync } from 'fs';
const { chromium } = createRequire((process.env.NODE_PATH || '.') + '/')('playwright'), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message));
await p.goto('http://localhost:8123/games/sink/engine.js');
const out = await p.evaluate(async () => {
  const at = f => import('http://localhost:8123/games/' + f), T = await at('squirt/vendor/three.js'), { shipGeo } = await at('sink/models.js'), { SHIPS } = await at('sink/engine.js'), res = {};
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15; gl.shadowMap.enabled = true;
  for (const [k, s] of Object.entries(SHIPS)) { const W = s.len * 110, H = 110; gl.setSize(W, H); const sc = new T.Scene(), m = new T.Mesh(shipGeo[k](), new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 })); m.castShadow = m.receiveShadow = true; sc.add(m, new T.HemisphereLight('#e4f1ff', '#4a6070', 1.7)); const l = new T.DirectionalLight('#fff0d8', 3.4); l.position.set(-3, 7, -4); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.normalBias = .02; Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); sc.add(l);
    const d = 60, c = new T.PerspectiveCamera(2 * Math.atan(.5 / d) * 180 / Math.PI, W / H, 1, 100); c.position.set(0, d, 0); c.up.set(0, 0, -1); c.lookAt(0, 0, 0); gl.render(sc, c); const q = document.createElement('canvas'); q.width = W; q.height = H; q.getContext('2d').drawImage(gl.domElement, 0, 0); res[k] = q.toDataURL('image/webp', .9); }
  return res; });
for (const [k, v] of Object.entries(out)) writeFileSync(new URL(`../art/${k}.webp`, import.meta.url), Buffer.from(v.split(',')[1], 'base64')); await b.close();
