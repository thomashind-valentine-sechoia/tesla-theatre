// Draws the island, the board, the pieces and the dice. It is told what happened and shows it; the rules live in engine.js.
import * as T from '../squirt/vendor/three.js';
import { cell, square, steps, LAST } from './engine.js';
import { models, makePiece, clay, soft, LOOK } from './pieces.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, UP = V(0, 1, 0);
export const W = 1.5, D = 1.12, H = .5, SIZE = .62;
const top = (n, out = V()) => { const { c, r } = cell(n); return out.set((c - 4.5) * W, r * H, (4.5 - r) * D); };
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
const tex = (c, color, rep) => { const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 8; return t; };

// ---- The shape of the island ----
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const HW = 5 * W, FZ = 5 * D, PAD = V(-9.9, 4.1, -6.9);
export function ground(x, z) {
  const ramp = clamp(4.5 - z / D, 0, 9) * H, dx = Math.max(0, Math.abs(x) - HW), df = Math.max(0, z - FZ), db = Math.max(0, -z - FZ), d = Math.hypot(dx, df * 1.5, db * .8), n = noise(x * .45 + 9, z * .45 + 4) * .65 + noise(x * 1.1, z * 1.1) * .35;
  const edge = 4.2 + ramp * .75 + n * 2.4, k = smooth(1 - d / edge); let h = lerp(-2.1, ramp - .3, k) + smooth(d / 1.6) * k * (n - .42) * (1.1 + ramp * .75);
  const peak = (px, pz, r, top) => { const q = Math.hypot(x - px, z - pz) / r; if (q < 1) h = Math.max(h, lerp(h, top * (1 - q * .55) + (n - .5) * 2.2 * q, smooth((1 - q) * 1.5))); };
  peak(9.6, -8.8, 5.2, 8.2); peak(3.2, -10.4, 5, 7.4); peak(-3.6, -10.8, 5, 8.6); const p = smooth(1.6 - Math.hypot(x - PAD.x, z - PAD.z) / 2.1); return lerp(h, PAD.y, p);
}

function roundedBox(w, h, d, r, n = 5) {
  const g = new T.BoxGeometry(w, h, d, n, n, n), p = g.attributes.position, m = g.attributes.normal, v = V(), c = V(), sz = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) {                       // pull the outer ring of points into the corner, then round it off
    v.fromBufferAttribute(p, i); ['x', 'y', 'z'].forEach((a, k) => { const q = v[a] / sz[k]; v[a] = Math.abs(q) > .999 ? v[a] : Math.sign(q) * (sz[k] - r * (1 - Math.max(0, (Math.abs(q) - .5) * 2)) * (Math.abs(q) > .01 ? 1 : 0)) * (Math.abs(q) > .01 ? 1 : 0); });
    c.set(clamp(v.x, -sz[0] + r, sz[0] - r), clamp(v.y, -sz[1] + r, sz[1] - r), clamp(v.z, -sz[2] + r, sz[2] - r)); v.sub(c).normalize(); m.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  const uv = g.attributes.uv, S = [w, h, d], pick = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]], per = p.count / 6; for (let i = 0; i < p.count; i++) { const [a, b] = pick[Math.floor(i / per)], q = [p.getX(i), p.getY(i), p.getZ(i)]; uv.setXY(i, q[a] / S[a] + .5, q[b] / S[b] + .5); }
  return g;
}
const merge = list => {                           // [geometry, matrix, colour] into one mesh
  const P = [], N = [], C = [], I = [], v = V(), c = new T.Color(); let base = 0;
  for (const [g, m, color] of list) { const p = g.attributes.position, q = g.attributes.normal, n3 = m.clone(); c.set(color); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).transformDirection(n3); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); } const ix = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i); for (const k of ix) I.push(k + base); base += p.count; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); return g;
};
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const o = new T.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); return o.matrix; };

export async function makeStage(canvas, fx = () => {}) {
  const [M] = await Promise.all([models(), document.fonts.load('80px Bagel', '0123456789')]), gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.autoClear = false;
  const fixed = +new URLSearchParams(location.search).get('ratio'); let ratio = fixed || Math.min(devicePixelRatio, 1.75), slow = 0;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .5, 260); scene.fog = new T.Fog('#bfe6ee', 45, 170);
  const add = (geo, mat, to = scene, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; };
  const std = (color, roughness = .7, more = {}) => new T.MeshStandardMaterial({ color, roughness, ...more });

  // ---- Light, sky and sea ----
  const skyT = tex(paint(16, 512, (k, w, h) => { const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2f8fd6'); g.addColorStop(.34, '#79c8ec'); g.addColorStop(.5, '#d9f3f2'); g.addColorStop(.51, '#8fd0d2'); g.addColorStop(1, '#5b9d8a'); k.fillStyle = g; k.fillRect(0, 0, w, h); }), 1);
  scene.add(new T.Mesh(new T.SphereGeometry(220, 24, 24), new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false, toneMapped: false })));
  { const room = new T.Scene(); room.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.MeshBasicMaterial({ map: skyT, side: T.BackSide }))); const s = new T.Mesh(new T.SphereGeometry(5, 12, 8), new T.MeshBasicMaterial({ color: new T.Color('#fff3d6').multiplyScalar(30) })); s.position.set(-22, 32, 20); room.add(s); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .02).texture; pm.dispose(); scene.environmentIntensity = .62; }
  const sun = new T.DirectionalLight('#fff0d2', 2.9); sun.position.set(-13, 24, 13); sun.target.position.set(0, 2, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.bias = -.0004; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 13, bottom: -12, near: 5, far: 55 }); scene.add(sun, sun.target);
  const waves = [[1, 2, 0], [-2, 1, 1], [3, 1, 2], [-1, 4, 4], [5, -2, 1], [4, 5, 3], [-6, 3, 5]];
  const ripple = tex(paint(256, 256, (k, w) => { const d = k.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 0, b = 0; for (const [p, q, f] of waves) { const c = Math.cos((p * x + q * y) / w * 6.2832 + f * 1.3) / Math.hypot(p, q); a += p * c; b += q * c; } d.data.set([128 + a * 26, 128 + b * 26, 255, 255], (y * w + x) * 4); } k.putImageData(d, 0, 0); }), false, [46, 46]);
  const sea = add(new T.CircleGeometry(200, 48), new T.MeshStandardMaterial({ color: '#1fb2c4', roughness: .12, transparent: true, opacity: .74, normalMap: ripple, normalScale: new T.Vector2(.22, .22), envMapIntensity: 1.1 }), scene, 0, -.72, 0, false); sea.rotation.x = -Math.PI / 2;
  add(new T.CircleGeometry(210, 32), new T.MeshStandardMaterial({ color: '#1c86a8', roughness: 1 }), scene, 0, -2.3, 0, false).rotation.x = -Math.PI / 2;

  // ---- The island ----
  { const nx = 150, nz = 120, x0 = -27, x1 = 27, z0 = -21, z1 = 17, P = [], C = [], I = [], c = new T.Color(), k = new T.Color();
    const tone = (x, z, y) => { const n = noise(x * .8, z * .8), e = .35, s = Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e), t = y + (n - .5) * 1.1;
      c.set(t < -.95 ? '#4fb7b0' : t < .45 ? '#f0d49a' : t < 1.9 ? '#79b34a' : t < 3.1 ? '#4f9a4c' : t < 4.3 ? '#8b8f86' : '#f4f8fb'); if (s > 1.25 && t > .45) c.lerp(k.set(t > 4.6 ? '#b9c8d6' : '#94806c'), smooth((s - 1.25) * 1.6)); return c.multiplyScalar(.9 + n * .18); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz), y = ground(x, z); P.push(x, y, z); tone(x, z, y); C.push(c.r, c.g, c.b); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals();
    const grit = tex(paint(256, 256, (k, w) => { const d = k.createImageData(w, w); for (let i = 0; i < w * w; i++) { const v = 100 + Math.random() * 110; d.data.set([v, v, v, 255], i * 4); } k.putImageData(d, 0, 0); }), false); add(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .7 })); grit.dispose(); }

  // ---- Trees, rocks and clouds ----
  const inst = (geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, spots = { palm: [], pine: [], bush: [], rock: [], flower: [] };
    for (let i = 0; i < 1500; i++) { const x = (r() - .5) * 36, z = -14 + r() * 24, y = ground(x, z), dx = Math.abs(x) - HW, near = dx < .75 && z > -FZ - .7 && z < FZ + 2.6; if (near || Math.hypot(x - PAD.x, z - PAD.z) < 2.6) continue; const slope = Math.abs(ground(x + .5, z) - ground(x - .5, z)) + Math.abs(ground(x, z + .5) - ground(x, z - .5));
      const kind = y < -.5 ? null : y < .5 ? (r() < .3 ? 'palm' : r() < .3 ? 'rock' : null) : y < 2.2 ? (r() < .35 ? 'palm' : r() < .7 ? 'bush' : 'flower') : y < 4.4 ? (r() < .8 ? 'pine' : 'rock') : r() < .25 ? 'pine' : null; if (!kind || slope > 1.5) continue;
      const min = { palm: 1.7, pine: 1, bush: .8, rock: 1.3, flower: .5 }[kind]; if (Object.values(spots).flat().some(q => Math.hypot(q[0] - x, q[2] - z) < min)) continue; if (z > FZ + 1.5 && Math.abs(x) < 8) continue; spots[kind].push([x, y, z, r()]); }
    const trunk = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, -.2, 0), V(.06, .6, 0), V(.22, 1.2, 0), V(.48, 1.75, 0)]), 10, .085, 7), fronds = [];
    for (let f = 0; f < 9; f++) { const a = f / 9 * 6.283 + (f % 2) * .2, P = [], N = [], I = []; for (let q = 0; q <= 7; q++) { const t = q / 7, w = .17 * Math.sin(Math.PI * Math.pow(t, .7) * .97 + .06), y = .22 * Math.sin(t * 2.2) - t * t * .75; for (const e of [-1, 0, 1]) { P.push(t * 1.05, y - Math.abs(e) * w * .5, e * w); N.push(.2, .95, e * .45); } if (q < 7) for (const e of [0, 1]) { const b = q * 3 + e; I.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); fronds.push([g, at(.48, 1.74, 0, 0, a, 0, 1 - (f % 3) * .08), f % 2 ? '#4fae4b' : '#7cc653']); }
    const nut = new T.SphereGeometry(.09, 8, 6), palm = merge([[trunk, at(0, 0, 0), '#a9764a'], ...fronds, ...[0, 2, 4].map(a => [nut, at(.48 + Math.cos(a) * .1, 1.66, Math.sin(a) * .1), '#6b4226'])]);
    const cone = (r, h) => new T.ConeGeometry(r, h, 9), pine = merge([[new T.CylinderGeometry(.07, .1, .4, 6), at(0, .1, 0), '#7a5233'], [cone(.5, .75), at(0, .55, 0), '#2f7a55'], [cone(.4, .65), at(0, .95, 0), '#3a8a60'], [cone(.28, .55), at(0, 1.32, 0), '#4b9d6e']]), snowy = merge([[new T.CylinderGeometry(.07, .1, .4, 6), at(0, .1, 0), '#7a5233'], [cone(.5, .75), at(0, .55, 0), '#5e9c8a'], [cone(.4, .65), at(0, .95, 0), '#c9e2e4'], [cone(.28, .55), at(0, 1.32, 0), '#ffffff']]);
    const green = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }), big = q => .75 + q[3] * .45;
    inst(palm, green, spots.palm.map(q => at(q[0], q[1], q[2], 0, q[3] * 40, 0, big(q)))); inst(pine, green, spots.pine.filter(q => q[1] < 3.4).map(q => at(q[0], q[1], q[2], 0, q[3] * 9, 0, big(q)))); inst(snowy, green, spots.pine.filter(q => q[1] >= 3.4).map(q => at(q[0], q[1], q[2], 0, q[3] * 9, 0, big(q))));
    const stone = clay({ color: '#a8a39a', roughness: .95 }, 0), leaf = clay({ color: '#5fa647', roughness: .9 }, .2); inst(M.rock, stone, spots.rock.map(q => at(q[0], q[1] + .05, q[2], q[3], q[3] * 20, 0, .3 + q[3] * .35))); inst(M.rock, leaf, spots.bush.map(q => at(q[0], q[1] + .1, q[2], 0, q[3] * 20, 0, .34 + q[3] * .2)));
    const fl = merge([[new T.SphereGeometry(.08, 8, 6), at(0, .16, 0), '#ffd23c'], ...[0, 1, 2, 3, 4].map(i => [new T.SphereGeometry(.08, 8, 6), at(Math.cos(i * 1.257) * .11, .15, Math.sin(i * 1.257) * .11), i % 2 ? '#ff7aa8' : '#ff94ba'])]); inst(fl, green, spots.flower.map(q => at(q[0], q[1], q[2], 0, q[3] * 9, 0, 1 + q[3]))); }
  const puff = clay({ color: '#ffffff', roughness: 1 }, .1), clouds = [[-15, 6.2, -13, 1.5], [14, 7.4, -13.5, 1.8], [3, 9.6, -17, 2], [20, 3.5, -6, 1.1], [-20, 3.2, -3, 1.2]].map(([x, y, z, s]) => { const m = add(M.cloud, puff, scene, x, y, z, false); m.scale.setScalar(s); m.receiveShadow = false; return m; });

  // ---- The hundred steps ----
  const BIOME = [['#f7dca0', '#e9bf74'], ['#f7dca0', '#e9bf74'], ['#b9dd6c', '#8fc44d'], ['#a4d562', '#74b848'], ['#7fcf83', '#4fae6b'], ['#f0ab74', '#dc8353'], ['#eb9c78', '#cf7354'], ['#b9b6e0', '#918cc9'], ['#b4d3f0', '#86b2e0'], ['#ffffff', '#d5e8f6']];
  const box = new T.InstancedMesh(roundedBox(W - .05, .82, D - .05, .085), std('#ffffff', .62), LAST), cc = new T.Color(); box.castShadow = box.receiveShadow = true; box.frustumCulled = false; scene.add(box);
  for (let n = 1; n <= LAST; n++) { const p = top(n), { c, r } = cell(n); box.setMatrixAt(n - 1, at(p.x, p.y - .41, p.z)); box.setColorAt(n - 1, cc.set(n === LAST ? '#ffc933' : BIOME[r][(c + r) % 2])); }
  { const cw = 256, ch = 192, sheet = paint(cw * 10, ch * 10, k => { k.textBaseline = 'alphabetic'; for (let n = 1; n <= LAST; n++) { const { c, r } = cell(n), x = c * cw, y = (9 - r) * ch;
        k.font = '86px Bagel'; k.textAlign = 'left'; k.fillStyle = r >= 7 ? '#2a3b66' : r >= 5 ? '#5f2413' : r >= 2 ? '#1d4a26' : '#7a4a14'; if (n === LAST) { k.font = '104px Bagel'; k.textAlign = 'center'; k.fillStyle = '#7a4300'; k.fillText('100', x + cw / 2, y + ch - 46); } else k.fillText(n, x + 20, y + ch - 24); } });
    const P = [], N = [], U = [], I = []; for (let n = 1; n <= LAST; n++) { const p = top(n), { c, r } = cell(n), b = (n - 1) * 4, w = (W - .1) / 2, d = (D - .1) / 2; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(p.x + (i * 2 - 1) * w, p.y + .004, p.z + (1 - j * 2) * d); N.push(0, 1, 0); U.push((c + i) / 10, (r + j) / 10); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(U), 2)); g.setIndex(I);
    const m = add(g, new T.MeshStandardMaterial({ map: tex(sheet, 1), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), scene, 0, 0, 0, false); m.renderOrder = 1; }

  // ---- The rocket waiting at the summit ----
  const rocket = new T.Group(), steel = std('#dfe4ea', .24, { metalness: .85 }), char = std('#23262c', .5, { metalness: .4 }); rocket.position.copy(PAD); scene.add(rocket);
  add(new T.LatheGeometry([[0, .3], [.5, .3], [.54, .5], [.54, 2.7], [.5, 3.15], [.36, 3.65], [.16, 4], [0, 4.12]].map(p => new T.Vector2(...p)), 32), steel, rocket); for (const y of [.9, 1.5, 2.1, 2.7]) add(new T.TorusGeometry(.542, .012, 6, 40), char, rocket, 0, y, 0, false).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { const f = add(roundedBox(.5, .9, .07, .03), char, rocket, s * .66, .8, 0); f.rotation.z = s * .22; const e = add(roundedBox(.34, .55, .06, .025), char, rocket, s * .55, 3.05, 0); e.rotation.z = s * .3; } for (const a of [.5, 2.6, 4.7]) add(new T.CylinderGeometry(.1, .17, .32, 16), char, rocket, Math.cos(a) * .22, .2, Math.sin(a) * .22);
  add(new T.CircleGeometry(.17, 24), std('#7fd6ff', .1, { emissive: '#2b8fc4', emissiveIntensity: .5 }), rocket, 0, 2.55, .546, false); add(new T.TorusGeometry(.18, .03, 8, 28), char, rocket, 0, 2.55, .54);
  add(new T.CylinderGeometry(1.35, 1.5, .24, 40), std('#8f979f', .8), scene, PAD.x, PAD.y + .02, PAD.z); add(new T.TorusGeometry(1.1, .05, 8, 48), std('#ffc933', .5), scene, PAD.x, PAD.y + .145, PAD.z).rotation.x = Math.PI / 2;
  const flame = new T.Mesh(new T.ConeGeometry(.42, 2.4, 20, 1, true), new T.MeshBasicMaterial({ color: new T.Color('#ffb347').multiplyScalar(2.4), transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); flame.rotation.x = Math.PI; flame.position.y = -.95; flame.visible = false; rocket.add(flame);

  // ---- Ladders, slides and snakes ----
  const clock = { value: 0 }, kit = new T.Group(); let runs = []; scene.add(kit);
  const lift = (rows, t) => .14 + .4 * smooth(Math.min(t, 1 - t) * Math.max(3, rows * 1.25)) + .055 * rows * Math.sin(t * Math.PI);
  const route = (run, wig, waves, n = 40) => { const a = top(run.from), b = top(run.to), rows = Math.abs(cell(run.from).r - cell(run.to).r), lat = V(b.z - a.z, 0, a.x - b.x).normalize(), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y += lift(rows, t); p.addScaledVector(lat, Math.sin(t * Math.PI * 2 * waves) * wig * Math.sin(t * Math.PI) ** .6); pts.push(p); } return { pts, rows, lat }; };
  const frames = (curve, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = curve.getPointAt(t), f = curve.getTangentAt(t), s = V().crossVectors(f, UP).normalize(), u = V().crossVectors(s, f); return { p, f, s, u, t }; });
  const tube = (fr, SIDE, rad, squash = 1) => { const P = [], N = [], U = [], S = [], I = []; fr.forEach((q, i) => { const r = rad(q.t); for (let a = 0; a <= SIDE; a++) { const g = a / SIDE * 6.2832, x = Math.cos(g), y = Math.sin(g); P.push(q.p.x + (q.s.x * x + q.u.x * y * squash) * r, q.p.y + (q.s.y * x + q.u.y * y * squash) * r, q.p.z + (q.s.z * x + q.u.z * y * squash) * r); N.push(q.s.x * x + q.u.x * y, q.s.y * x + q.u.y * y, q.s.z * x + q.u.z * y); U.push(q.t, a / SIDE); S.push(q.s.x, q.s.z, q.t); if (i < fr.length - 1 && a < SIDE) { const b = i * (SIDE + 1) + a, c = b + SIDE + 1; I.push(b, c, b + 1, b + 1, c, c + 1); } } }); const g = new T.BufferGeometry(); for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['sway', S, 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), n)); g.setIndex(I); return g; };
  const SNAKES = [['#e23b4e', '#ffd34d', '#ffe9c9'], ['#7a43d6', '#ff9ad0', '#f1e2ff'], ['#0f9d8a', '#c8f26a', '#e6ffe6'], ['#f27a1a', '#3b2a5c', '#ffeccc'], ['#2768d8', '#7be0ff', '#e2f3ff'], ['#d63a9b', '#ffe066', '#ffe3f1'], ['#4a9a2a', '#f6f06a', '#f4ffd8']], TOYS = ['#ff4f6d', '#22a7f0', '#ffb400'];
  const slither = m => { m.onBeforeCompile = s => { s.uniforms.uT = clock; s.vertexShader = 'attribute vec3 sway; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat sw=sin(sway.z*26.-uT*2.4)*.05*smoothstep(.08,.3,sway.z); transformed+=vec3(sway.x,0.,sway.y)*sw;`); }; m.customProgramCacheKey = () => 'slither'; return m; };
  const ballG = new T.SphereGeometry(1, 16, 12), black = new T.MeshPhysicalMaterial({ color: '#120d10', roughness: .08, clearcoat: 1 }), white = std('#ffffff', .25), pink = std('#ff4668', .5), wood = std('#ffffff', .6, { vertexColors: true });
  function build(kind, run, k) {
    const g = new T.Group(), out = { ...run, g }; kit.add(g);
    if (kind === 'ladder') {
      const { pts, lat } = route(run, 0, 1), c = new T.CatmullRomCurve3(pts), len = c.getLength(), list = [], hue = [['#ffcf4a', '#e8553a'], ['#fff3dc', '#2f8fd6'], ['#ffe08a', '#3aa05a']][k % 3];
      for (const s of [-1, 1]) { const rail = pts.map(p => p.clone().addScaledVector(lat, s * .27)); const ends = [rail[0].clone().setY(rail[0].y - .16), ...rail, rail.at(-1).clone().addScaledVector(c.getTangentAt(1), .22)]; list.push([new T.TubeGeometry(new T.CatmullRomCurve3(ends), 44, .06, 9), at(0, 0, 0), hue[0]]); for (const e of [ends[0], ends.at(-1)]) list.push([ballG, at(e.x, e.y, e.z, 0, 0, 0, .085), hue[1]]); }
      const rungs = Math.max(2, Math.round(len / .36)), o = new T.Object3D(); for (let i = 0; i < rungs; i++) { const p = c.getPointAt((i + .5) / rungs); o.position.copy(p); o.quaternion.setFromUnitVectors(UP, lat); o.updateMatrix(); list.push([new T.CylinderGeometry(.045, .045, .56, 8), o.matrix.clone(), hue[1]]); }
      add(merge(list), wood, g); Object.assign(out, { curve: c, len, r: 0 });
    } else if (kind === 'slide') {
      const { pts } = route(run, .3, Math.max(1, Math.round(Math.abs(run.to - run.from) / 40)) / 1), a = pts[0], c = new T.CatmullRomCurve3([a.clone().add(V(0, .3, -.1)), ...pts.slice(3)]), fr = frames(c, 70), P = [], N = [], I = [], S = 14, R = .36, col = TOYS[k % 3];
      fr.forEach((q, i) => { for (let j = 0; j <= S; j++) { const g = lerp(-1.75, 1.75, j / S), x = Math.sin(g), y = 1 - Math.cos(g); P.push(q.p.x + q.s.x * x * R + q.u.x * y * R * .85, q.p.y + q.s.y * x * R + q.u.y * y * R * .85, q.p.z + q.s.z * x * R + q.u.z * y * R * .85); N.push(-q.s.x * x + q.u.x * Math.cos(g), -q.s.y * x + q.u.y * Math.cos(g), -q.s.z * x + q.u.z * Math.cos(g)); if (i < 70 && j < S) { const b = i * (S + 1) + j, e = b + S + 1; I.push(b, b + 1, e, b + 1, e + 1, e); } } });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); geo.setIndex(I); add(geo, new T.MeshPhysicalMaterial({ color: col, roughness: .22, clearcoat: 1, side: T.DoubleSide }), g);
      for (const s of [-1, 1]) add(tube(fr.map(q => ({ ...q, p: q.p.clone().addScaledVector(q.s, s * R * .985).addScaledVector(q.u, R * 1.0) })), 8, () => .055), std('#ffffff', .35), g);
      const mouth = fr[1], arch = add(new T.TorusGeometry(.42, .07, 10, 30, Math.PI), std('#ffffff', .35), g); arch.position.copy(mouth.p).addScaledVector(mouth.u, .1); arch.quaternion.setFromUnitVectors(V(0, 0, 1), V(mouth.f.x, 0, mouth.f.z).normalize()); Object.assign(out, { curve: c, len: c.getLength(), r: .03 });
    } else {
      const long = top(run.from).distanceTo(top(run.to)), { pts, lat } = route(run, .27, Math.max(1, Math.round(long / 2.6))), a = top(run.from), [c1, c2, c3] = SNAKES[k % 7];
      const c = new T.CatmullRomCurve3([a.clone().add(V(0, .86, .12)), a.clone().add(V(0, .62, -.12)), a.clone().add(V(0, .34, -.2)), a.clone().add(V(0, .27, .08)).addScaledVector(lat, .06), ...pts.slice(5)]), n = Math.round(clamp(c.getLength() * 16, 70, 170)), fr = frames(c, n), rad = t => .2 * Math.min(1, .72 + t * 3) * Math.min(1, Math.pow(Math.max(0, 1 - t) * 3.4, .7)) + .008;
      const skin = tex(paint(256, 128, (q, w, h) => { q.fillStyle = c1; q.fillRect(0, 0, w, h); q.fillStyle = c2; q.beginPath(); q.moveTo(w * .5 - 58, h * .25); q.lineTo(w * .5, h * .25 - 30); q.lineTo(w * .5 + 58, h * .25); q.lineTo(w * .5, h * .25 + 30); q.fill(); q.fillStyle = c1; q.beginPath(); q.moveTo(w * .5 - 26, h * .25); q.lineTo(w * .5, h * .25 - 13); q.lineTo(w * .5 + 26, h * .25); q.lineTo(w * .5, h * .25 + 13); q.fill(); for (const y of [0, .5]) { q.fillStyle = c2; q.beginPath(); q.arc(0, h * y, 13, 0, 7); q.arc(w, h * y, 13, 0, 7); q.fill(); } q.fillStyle = c3; q.fillRect(0, h * .6, w, h * .3); q.fillStyle = '#0000001c'; for (let x = 0; x < w; x += 16) q.fillRect(x, h * .6, 3, h * .3); }), 1, [Math.max(3, Math.round(c.getLength() / .62)), 1]); skin.flipY = false;
      const body = add(tube(fr, 14, rad, .92), slither(new T.MeshPhysicalMaterial({ map: skin, roughness: .38, clearcoat: .6 })), g); body.frustumCulled = false;
      const head = new T.Group(), hp = c.getPointAt(0); head.position.copy(hp); g.add(head); head.scale.setScalar(1.02); add(M.snake, clay({ color: c1, roughness: .38, clearcoat: .6 }), head);
      const lids = [1, -1].map(s => { const e = new T.Group(); e.position.set(s * .165, .185, .3); e.rotation.y = s * .4; head.add(e); add(ballG, white, e, 0, 0, 0, false).scale.setScalar(.098); const p = add(ballG, black, e, 0, .005, .05, false); p.scale.set(.05, .068, .055); const gl = add(ballG, white, e, .022, .035, .1, false); gl.scale.setScalar(.014); return e; });
      for (const s of [1, -1]) add(ballG, black, head, s * .07, .035, .605, false).scale.setScalar(.018); const tongue = new T.Group(); tongue.position.set(0, -.05, .56); head.add(tongue); add(roundedBox(.045, .016, .26, .008, 2), pink, tongue, 0, 0, .12, false); for (const s of [1, -1]) add(roundedBox(.03, .014, .12, .006, 2), pink, tongue, s * .032, 0, .28, false).rotation.y = s * .5;
      Object.assign(out, { curve: c, len: c.getLength(), r: .17, head, tongue, lids, seed: k * 1.7, look: 0, skip: .09 });
    }
    return out;
  }
  const drop = o => { o.traverse?.(m => { if (m.geometry && m.geometry !== ballG && !Object.values(M).includes(m.geometry)) m.geometry.dispose(); if (m.material?.map && m.material.map !== skyT) m.material.map.dispose(); }); o.removeFromParent(); };
  let seed = null;
  function setBoard(b) { if (b.seed === seed) return; seed = b.seed; [...kit.children].forEach(drop); const k = { ladder: 0, slide: 0, snake: 0 }; runs = b.runs.map(r => build(r.kind, r, k[r.kind]++)); }

  // ---- Pieces and the markers under them ----
  let men = [], game = null, time = 0; const o = new T.Object3D(), v1 = V(), v2 = V(), v3 = V(), m4 = new T.Matrix4();
  const flat = (geo, color, opacity) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.visible = false; scene.add(m); return m; };
  const goal = flat(new T.RingGeometry(.42, .56, 40), '#ffffff', 1), goalFill = flat(new T.CircleGeometry(.42, 40), '#ffffff', .45), dots = Array.from({ length: 5 }, () => flat(new T.CircleGeometry(.15, 24), '#ffffff', .95));
  const arrow = add(new T.ConeGeometry(.26, .5, 4), std('#ffffff', .35, { emissiveIntensity: .35 }), scene); arrow.rotation.x = Math.PI; arrow.visible = false; let mark = null, hover = null;
  const START = i => { const x = -6.9 + i * 1.02, z = FZ + .85; return V(x, ground(x, z), z); };
  const home = i => {                             // pieces sharing a square stand side by side
    const p = game?.players[i]; if (!p || !p.at) return START(i); const mates = game.players.map((q, k) => k).filter(k => game.players[k].at === p.at && !game.players[k].out && !(men[k]?.busy && k !== i)), k = mates.indexOf(i), n = mates.length, out = top(p.at, v1).clone(); out.z -= .06;
    if (n > 1) { const row = n > 2 ? (k < Math.ceil(n / 2) ? 0 : 1) : 0, inRow = n > 2 ? (row ? n - Math.ceil(n / 2) : Math.ceil(n / 2)) : n, c = n > 2 && row ? k - Math.ceil(n / 2) : k; out.x += (c - (inRow - 1) / 2) * .58; if (n > 2) out.z += row ? .22 : -.24; }
    if (runs.some(r => r.kind === 'snake' && r.from === p.at)) out.x += .45; return out; };
  function setPieces(list) {
    men.forEach(m => { drop(m.root); drop(m.ring); }); men = list.map((p, i) => { const m = makePiece(p.piece, M); m.root.scale.setScalar(SIZE); scene.add(m.root); m.ring = flat(new T.RingGeometry(.3, .4, 36), LOOK[p.piece].color, .95); m.pos = V(); m.yaw = 0; m.mode = null; m.busy = false; m.size = SIZE; return m; });
  }
  const sync = g => { game = g; tasks.length = 0; run_++; mark = null; men.forEach((m, i) => { m.busy = false; m.mode = null; m.pos.copy(home(i)); m.root.quaternion.identity(); }); follow = null; launch = -1; rocket.position.copy(PAD); rocket.rotation.set(0, 0, 0); flame.visible = false; tray.want = 0; };

  // ---- Things that take time ----
  const tasks = []; let run_ = 0, follow = null, launch = -1;
  const during = (dur, fn) => new Promise(done => tasks.push({ t: 0, dur, fn, done }));
  const face = (m, dx, dz, k) => { const a = Math.atan2(dx, dz + 1e-6); let d = clamp(a, -1.9, 1.9) * .8 - m.yaw; m.yaw += d * k; };
  async function hop(i, list) {
    const m = men[i], me = run_; m.busy = true; m.mode = 'hop'; follow = { i, near: .66 }; let from = m.pos.clone();
    for (const [n, q] of list.entries()) { const to = top(q).clone(); to.z -= .06; const a = from; let sound = false; await during(.34, (k, dt) => { m.k = k; m.pos.lerpVectors(a, to, smooth(k)); m.pos.y = lerp(a.y, to.y, k) + Math.sin(k * Math.PI) * (.62 + Math.max(0, to.y - a.y) * .5); face(m, to.x - a.x, to.z - a.z, soft(12, dt)); if (!sound && k > .86) { sound = true; fx('hop', n); dust(to, 5); } }); if (me !== run_) return false; from = to; }
    m.mode = null; return true;
  }
  async function ride(i, spec) {
    const m = men[i], me = run_, r = runs.find(r => r.from === spec.from); if (!r) return true; m.busy = true; const start = m.pos.clone(), up = r.kind === 'ladder', side = Math.sign(r.curve.getPointAt(1).x - r.curve.getPointAt(0).x) || 1;
    follow = { i, near: up ? .42 : .45, side: side * (up ? -.34 : .3), low: up ? .1 : .16 }; if (r.kind === 'snake') { r.look = 1; fx('hiss'); } await during(r.kind === 'snake' ? .8 : .45, () => { m.mode = r.kind === 'snake' ? 'sad' : up ? 'cheer' : 'idle'; }); if (me !== run_) return false;
    const u0 = r.skip ?? 0, stand = (u, q) => { const p = r.curve.getPointAt(u, v1), f = r.curve.getTangentAt(u, v2), s = v3.crossVectors(f, UP).normalize(), n = V().crossVectors(s, f); q.p.copy(p).addScaledVector(n, up ? .2 : r.r); if (up) { const z = n.clone().negate(), x = V().crossVectors(f, z); m4.makeBasis(x, f, z); } else { const x = V().crossVectors(n, f); m4.makeBasis(x, n, f); } q.q.setFromRotationMatrix(m4); return q; }, q = { p: V(), q: new T.Quaternion() }, q0 = m.root.quaternion.clone();
    stand(u0, q); const p1 = q.p.clone(), q1 = q.q.clone(); await during(.38, k => { m.mode = up ? 'climb' : 'slide'; m.pos.lerpVectors(start, p1, smooth(k)); m.pos.y += Math.sin(k * Math.PI) * .5; m.quat = q0.clone().slerp(q1, smooth(k)); }); if (me !== run_) return false;
    let tick = 0; if (!up) fx('slide', r.len); await during(up ? .5 + r.len * .3 : .55 + r.len * .15, (k, dt) => { const e = up ? k : k * k * (2.1 - 1.1 * k), u = lerp(u0, up ? .985 : .95, e); stand(u, q); m.pos.copy(q.p); m.quat.slerp(q.q, soft(20, dt)); if (up && k * r.len / .36 > tick) { tick++; fx('rung', tick); } if (!up && Math.random() < dt * 14) dust(m.pos, 1); }); if (me !== run_) return false;
    const last = m.pos.clone(), ql = m.quat.clone(), end = home(i); m.yaw = 0; await during(.42, k => { m.mode = 'hop'; m.k = k; m.pos.lerpVectors(last, end, smooth(k)); m.pos.y += Math.sin(k * Math.PI) * .55; m.quat = ql.clone().slerp(new T.Quaternion(), smooth(k)); }); if (me !== run_) return false;
    m.quat = null; dust(end, 8); fx(up ? 'top' : 'bump'); r.look = 0; await during(up ? .75 : .85, () => { m.mode = up ? 'cheer' : 'sad'; }); m.mode = null; return me === run_;
  }
  const rest = i => { const m = men[i]; if (m) { m.busy = false; m.mode = null; m.quat = null; } follow = null; };
  const along = (i, list, k) => {                 // a finger is moving the piece: k squares along its path
    const m = men[i], from = game.players[i].at ? top(game.players[i].at).clone() : START(i), pts = [from, ...list.map(n => top(n).clone())], a = Math.min(list.length - 1, Math.floor(k)), t = clamp(k - a, 0, 1); m.busy = true; m.mode = 'held'; m.goalPos = pts[a].clone().lerp(pts[a + 1], t); m.goalPos.y += .55; };
  const lift_ = (i, p) => { const m = men[i]; m.busy = true; m.mode = 'held'; m.goalPos = p; };
  const land = async (i, n) => { const m = men[i], me = run_; m.goalPos = null; m.mode = 'hop'; const a = m.pos.clone(), b = n ? top(n).clone() : home(i); b.z -= n ? .06 : 0; await during(.22, k => { m.k = .5 + k / 2; m.pos.lerpVectors(a, b, k * k); }); if (me !== run_) return false; m.mode = null; fx('hop', 3); dust(b, 6); return true; };

  // ---- Dust, smoke and confetti ----
  const PUFF = 140, puffs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: '#fffaf0', roughness: 1, transparent: true, opacity: .8 }), PUFF), bits = Array.from({ length: PUFF }, () => ({ life: 0, max: 1, p: V(), v: V(), r: 0 })); puffs.frustumCulled = false; scene.add(puffs); let nx = 0;
  const blow = (p, v, r, life) => { const b = bits[nx = (nx + 1) % PUFF]; b.p.copy(p); b.v.copy(v); b.r = r; b.life = b.max = life; }, dust = (p, n) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28); blow(v3.copy(p).add(v2.set(Math.cos(a) * .2, .06, Math.sin(a) * .2)), v2.set(Math.cos(a) * 1.1, rnd(.3, .9), Math.sin(a) * 1.1), rnd(.05, .1), rnd(.3, .55)); } };
  const CONF = 260, conf = new T.InstancedMesh(new T.PlaneGeometry(.17, .11), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), CONF); conf.frustumCulled = false; conf.visible = false; scene.add(conf); const flakes = Array.from({ length: CONF }, (_, i) => { conf.setColorAt(i, new T.Color(['#ff4b5c', '#ffc933', '#3b9dff', '#35c56a', '#ffffff', '#b06cff'][i % 6])); return { x: rnd(-6, 6), y: rnd(0, 8), z: rnd(-3, 5), s: rnd(.8, 1.7), a: rnd(0, 6), w: rnd(1, 4) }; });

  // ---- The die, in its own little tray in front of everything ----
  const table = new T.Scene(), eyeD = new T.PerspectiveCamera(30, 1, .5, 40), tray = new T.Group(); table.environment = scene.environment; table.environmentIntensity = .7; eyeD.position.set(0, 8.6, 6.4); eyeD.lookAt(0, .1, 0); table.add(tray);
  { const l = new T.DirectionalLight('#fff2dc', 2.8); l.position.set(-4, 9, 3); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 4; l.shadow.normalBias = .02; Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); table.add(l);
    add(new T.LatheGeometry([[0, -.3], [2.25, -.3], [2.42, -.1], [2.42, .42], [2.32, .52], [2.2, .42], [2.12, .02], [0, 0]].map(p => new T.Vector2(...p)).reverse(), 64), std('#9b5a30', .45), tray); const felt = add(new T.CircleGeometry(2.13, 64), std('#176b62', .98), tray, 0, .02, 0, false); felt.rotation.x = -Math.PI / 2; add(new T.TorusGeometry(2.33, .06, 10, 72), std('#ffc933', .3, { metalness: .6 }), tray, 0, .5, 0).rotation.x = Math.PI / 2; }
  const SIDES = [3, 4, 1, 6, 2, 5], NORMAL = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)], SPOT = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const DS = 1.2, die = add(roundedBox(DS, DS, DS, .17, 9), SIDES.map(n => new T.MeshPhysicalMaterial({ map: tex(paint(256, 256, k => { k.fillStyle = '#fffaf0'; k.fillRect(0, 0, 256, 256); for (const [x, y] of SPOT[n]) { k.fillStyle = n === 1 ? '#e8402a' : '#1c2b3f'; k.beginPath(); k.arc(128 + x * 62, 128 + y * 62, n === 1 ? 42 : 27, 0, 7); k.fill(); } }), 1), roughness: .22, clearcoat: 1 })), tray);
  let shaking = null, spin = V(3, 5, 2), dp = V(0, 1.4, 0), rolled = null; tray.want = tray.show = 0; const e3 = new T.Quaternion();
  const shake = power => { if (power === null) { shaking = null; if (!rolled) tray.want = 0; return; } if (shaking === null) { rolled = null; tray.want = 1; } shaking = power; };
  const floorOf = q => { m4.makeRotationFromQuaternion(q); const e = m4.elements; return (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) * DS / 2 * .95 + .02; };
  async function settle(n) {                      // let go: fall, bounce, and stop with n on top
    const me = run_; shaking = null; rolled = n; tray.want = 1; const up = NORMAL[SIDES.indexOf(n)], q1 = new T.Quaternion().setFromUnitVectors(up, UP); q1.premultiply(e3.setFromAxisAngle(UP, rnd(-.5, .5))); const ax = V(rnd(-1, 1), rnd(-.3, .3), rnd(-1, 1)).normalize(), ang = rnd(9, 12) * (Math.random() < .5 ? 1 : -1), a = dp.clone(), b = V(rnd(-.7, .7), 0, rnd(-.6, .6)), hops = [[.2, .52, 1], [.52, .74, .36], [.74, .87, .1]]; let hit = 0;
    await during(1.35, k => { const e = Math.min(1, k / .88), left = (1 - e) ** 1.7; die.quaternion.copy(q1).premultiply(e3.setFromAxisAngle(ax, ang * left)); let y = 0; if (k < .2) y = Math.max(0, a.y - .6) * (1 - (k / .2) ** 2); for (const [s, f, h] of hops) if (k >= s && k < f) { const u = (k - s) / (f - s); y = h * 4 * u * (1 - u); } die.position.set(lerp(a.x, b.x, 1 - (1 - e) ** 2), floorOf(die.quaternion) + y, lerp(a.z, b.z, 1 - (1 - e) ** 2)); for (const [j, s] of [.2, .52, .74, .87].entries()) if (k >= s && hit <= j) { hit = j + 1; fx('knock', 1 - j * .24); } });
    if (me !== run_) return false; dp.copy(die.position); fx('rolled', n); await during(.75, () => {}); if (me !== run_) return false; tray.want = 0; rolled = null; return true;
  }

  // ---- Cameras ----
  const ELEV = .86, away = V(0, Math.sin(ELEV), Math.cos(ELEV)), over = { look: V(0, 2, 0), d: 34 }, trial = new T.PerspectiveCamera(26, 1, .5, 260), corners = [[-HW - .2, 0, FZ + 1.3], [HW + .2, 0, FZ + 1.3], [HW, 4.5, -FZ], [-HW, 4.5, -FZ], [-HW - .3, 5.9, -4.2 * D], [HW, 5.4, -4.4 * D]].map(p => V(...p));
  let view = 'play', shift = 0, shiftNow = 0, champ = -1; const eye = V(0, 26, 24), look = V(0, 2, 0), wantE = V(), wantL = V();
  const fit = () => {                             // stand just far enough back to see every square beside the panel
    trial.aspect = innerWidth / innerHeight; trial.updateProjectionMatrix(); over.look.set(0, 2, 0); const need = d => { trial.position.copy(over.look).addScaledVector(away, d); trial.lookAt(over.look); trial.updateMatrixWorld(); trial.matrixWorldInverse.copy(trial.matrixWorld).invert(); let x = 0, a = 9, b = -9; for (const c of corners) { v1.copy(c).project(trial); x = Math.max(x, Math.abs(v1.x)); a = Math.min(a, v1.y); b = Math.max(b, v1.y); } return { x: x / (1 - shift) / .975, a, b }; };
    for (let j = 0; j < 4; j++) { let lo = 12, hi = 90; for (let i = 0; i < 16; i++) { const d = (lo + hi) / 2, n = need(d); Math.max(n.x, (n.b - n.a) / 1.9) > 1 ? lo = d : hi = d; } over.d = hi; const n = need(hi), mid = (n.a + n.b) / 2; over.look.y += mid * hi * Math.tan(.227) * Math.cos(ELEV); over.look.z -= mid * hi * Math.tan(.227) * Math.sin(ELEV); } };
  const size = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); fit(); }; addEventListener('resize', size);
  const px = v => { v.project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  const near = (i, x, y) => { const m = men[i]; if (!m) return false; const p = px(v1.copy(m.pos).setY(m.pos.y + .6)), q = px(v2.copy(m.pos).setY(m.pos.y + 1.6)); return Math.hypot(p.x - x, p.y - y) < Math.max(56, Math.abs(p.y - q.y) * 1.25); };
  const under = (x, y) => {                       // which square is under this point on the glass
    const f = v1.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize(); let best = null; for (let r = 9; r >= 0; r--) { const t = (r * H - cam.position.y) / f.y, X = cam.position.x + f.x * t, Z = cam.position.z + f.z * t, c = Math.round(X / W + 4.5); if (Math.abs(Z - (4.5 - r) * D) <= D / 2 + (r === 0 && Z > 0 ? 1 : 0) && c >= 0 && c <= 9) { best = { n: square(c, r), p: V(X, r * H, Z) }; break; } }
    if (!best) { const t = (2 - cam.position.y) / f.y; best = { n: null, p: V(cam.position.x + f.x * t, 2, cam.position.z + f.z * t) }; } best.p.y += .5; return best; };

  function draw(dt) {
    dt = Math.min(dt, .1); time += dt; clock.value = calm ? 0 : time;
    for (const t of [...tasks]) { t.t += dt; const k = Math.min(1, t.t / t.dur); t.fn(k, dt); if (k >= 1) { const i = tasks.indexOf(t); if (i >= 0) { tasks.splice(i, 1); t.done(); } } }
    const g = game, turn = g && !g.over ? g.turn : -1, live = g && !g.over;
    men.forEach((m, i) => {
      const p = g?.players[i]; m.root.visible = !p?.out; m.ring.visible = !!live && i === turn && g.phase !== 'moving' && !m.busy; if (!m.root.visible) return;
      if (!m.busy) { const h = home(i); m.pos.lerp(h, soft(9, dt)); face(m, 0, 1, soft(6, dt)); } else if (m.goalPos) { m.pos.lerp(m.goalPos, soft(16, dt)); face(m, 0, 1, soft(8, dt)); }
      const mode = m.mode ?? (view === 'over' && i === champ ? 'cheer' : i === turn && shaking !== null ? 'shake' : 'idle'); m.pose(mode, time, dt, m.k); m.root.position.copy(m.pos); if (m.quat) m.root.quaternion.copy(m.quat); else m.root.rotation.set(0, m.yaw, 0);
      if (m.ring.visible) { m.ring.position.copy(m.pos).setY(m.pos.y + .012); m.ring.scale.setScalar(1.05 + Math.sin(time * 4) * .08); }
    });
    const col = turn >= 0 ? LOOK[g.players[turn].piece].color : '#fff', show = !!mark && live; goal.visible = goalFill.visible = arrow.visible = show; dots.forEach((d, i) => { const n = show && mark.list[i]; d.visible = !!n && i < mark.list.length - 1; if (d.visible) { top(n, d.position); d.position.y += .012; d.material.color.set(col); d.scale.setScalar(.85 + .25 * Math.max(0, Math.sin(time * 5 - i * .8))); } });
    if (show) { top(mark.to, goal.position); goal.position.y += .014; goalFill.position.copy(goal.position); goal.material.color.set('#ffffff'); goalFill.material.color.set(col); const s = 1 + Math.sin(time * 5) * .07; goal.scale.setScalar(s); goalFill.scale.setScalar(hover === mark.to ? 1.3 : 1); arrow.position.copy(goal.position).setY(goal.position.y + 1.15 + Math.abs(Math.sin(time * 3.4)) * .3); arrow.rotation.y = time * 1.6; arrow.material.color.set(col); arrow.material.emissive.set(col); }
    for (const r of runs) if (r.head) { const near_ = follow && men[follow.i] && r.look ? 1 : 0; r.nod = lerp(r.nod ?? 0, near_, soft(6, dt)); const w = calm ? 0 : time + r.seed; r.head.rotation.set(.32 + Math.sin(w * 1.1) * .06 - r.nod * .1, Math.sin(w * .7) * .3 * (1 - r.nod) + r.nod * .75, Math.sin(w * .9) * .05); const f = Math.sin(w * 1.3) > .55 || r.nod > .3; r.tongue.scale.z = lerp(r.tongue.scale.z, f ? 1 + Math.sin(w * 30) * .2 : .05, soft(16, dt)); r.lids.forEach(e => { e.scale.y = Math.sin(w * .83) > .985 ? .12 : 1; }); }
    ripple.offset.set(time * .006, time * .01); clouds.forEach((c, i) => { c.position.x += dt * (.1 + i * .02); if (c.position.x > 27) c.position.x = -27; });
    if (launch >= 0) { launch += dt; const t = Math.max(0, launch - 1.2), y = 1.1 * t * t; rocket.position.set(PAD.x + (t < .1 ? Math.sin(time * 60) * .012 : 0), PAD.y + y, PAD.z); flame.visible = launch > .5 && y < 60; flame.scale.set(1 + Math.random() * .15, .8 + Math.random() * .35, 1); if (y < 14 && Math.random() < dt * 60) { const a = rnd(0, 6.28); blow(v3.copy(rocket.position).setY(Math.max(PAD.y + .2, rocket.position.y - .4)), v2.set(Math.cos(a) * rnd(1, 2.6), rnd(-.2, .5), Math.sin(a) * rnd(1, 2.6)), rnd(.25, .5), rnd(1, 2)); } rocket.visible = y < 60; } else rocket.visible = true;
    bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.multiplyScalar(1 - dt * 2); b.p.addScaledVector(b.v, dt); o.position.copy(b.p); o.scale.setScalar(Math.max(0, b.r * Math.sin(Math.min(1, 1 - b.life / b.max + .25) * Math.PI) * 1.4)); } else o.scale.setScalar(0); o.rotation.set(0, 0, 0); o.updateMatrix(); puffs.setMatrixAt(i, o.matrix); }); puffs.instanceMatrix.needsUpdate = true;
    conf.visible = view === 'over' && champ >= 0 && !calm; if (conf.visible) { const c = men[champ].pos; flakes.forEach((f, i) => { f.y -= f.s * dt; if (f.y < 0) f.y = 8; o.position.set(c.x + f.x + Math.sin(time * f.w + f.a) * .4, c.y + f.y - .5, c.z + f.z); o.rotation.set(time * f.w, f.a + time, time * f.w * .7); o.scale.setScalar(1); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true; }
    // camera
    let k = 2.4; wantL.copy(over.look); wantE.copy(over.look).addScaledVector(away, over.d); const A = innerWidth / innerHeight;
    if (view === 'over' && men[champ]) { const p = men[champ].pos; wantL.set(p.x - .5, p.y + 1.25, p.z - .4); wantE.set(p.x + 2.6 + Math.sin(time * .2) * .9, p.y + 2.1, p.z + 8.6 * Math.max(1, 1.5 / A)); k = 1.7; }
    else if (view === 'lobby') { const c = -6.9 + 1.02 * (Math.max(2, men.length) - 1) / 2; wantL.set(c + .75, 1.45, 5); wantE.set(c + 1.6 + Math.sin(time * .17) * .8, 2.5, 5 + 11.4 * Math.max(1, 1.25 / (A * (1 - shift)))); }
    else if (follow && men[follow.i]) { const p = men[follow.i].pos, d = over.d * follow.near; v1.set(Math.sin(follow.side ?? 0), Math.sin(ELEV - (follow.low ?? 0)) / Math.cos(ELEV - (follow.low ?? 0)), Math.cos(follow.side ?? 0)).normalize(); const pull = follow.near < .6 ? .85 : .55; wantL.lerp(v2.copy(p).setY(p.y + .5), pull); wantE.copy(wantL).addScaledVector(v1, d); k = 2.8; }
    eye.lerp(wantE, soft(k, dt)); look.lerp(wantL, soft(k + .4, dt)); shiftNow = lerp(shiftNow, shift, soft(4, dt)); cam.aspect = A; cam.position.copy(eye); cam.lookAt(look); shiftNow > .002 ? cam.setViewOffset(innerWidth, innerHeight, innerWidth * shiftNow / 2, 0, innerWidth, innerHeight) : cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    gl.setViewport(0, 0, innerWidth, innerHeight); gl.setScissorTest(false); gl.clear(); gl.render(scene, cam);
    // die
    tray.show = lerp(tray.show, tray.want, soft(tray.want ? 11 : 8, dt)); if (tray.show > .02) {
      if (shaking !== null) { const w = .5 + shaking; dp.lerp(v1.set(Math.sin(time * 17) * .75 * w, 1.3 + Math.abs(Math.sin(time * 13)) * .8 * w, Math.cos(time * 14) * .55 * w), soft(18, dt)); spin.set(9 + Math.sin(time * 5) * 4, 7, 8 + Math.cos(time * 4) * 5).multiplyScalar(w); die.position.copy(dp); die.quaternion.premultiply(e3.setFromAxisAngle(v2.copy(spin).normalize(), spin.length() * dt)); }
      const s = tray.show; tray.scale.setScalar(Math.max(.01, s)); tray.position.y = 0; const free = innerWidth * (1 - shift), d = Math.min(innerHeight * .66, free * .7); gl.setViewport(free / 2 - d / 2, innerHeight * .5 - d * .5, d, d); gl.clearDepth(); gl.render(table, eyeD); gl.setViewport(0, 0, innerWidth, innerHeight); }
    if (dt > .042 && !fixed) { if (++slow > 40 && ratio > .7) { ratio *= .8; slow = 0; size(); } } else slow = Math.max(0, slow - .5);
  }
  size();
  return {
    draw, setBoard, setPieces, sync, hop, ride, rest, along, lift: lift_, land, shake, settle, near, under, steps, M,
    mark: (list, to) => { mark = list ? { list, to } : null; }, hover: n => { hover = n; }, jump: () => { fit(); if (view === 'lobby') { eye.set(-4, 5, 18); look.set(-4, 2, 4); } else { eye.copy(over.look).addScaledVector(away, over.d); look.copy(over.look); } shiftNow = shift; },
    view(name, i = -1, side = shift) { const was = shift; view = name; champ = i; shift = side; if (was !== side) fit(); if (name === 'over' && i >= 0 && launch < 0) launch = 0; if (name !== 'over') launch = -1; },
    get busy() { return tasks.length > 0; }, three: { scene, cam, gl, T, men: () => men },
  };
}
