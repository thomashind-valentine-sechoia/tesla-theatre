// Cards and chips as 3D models, for the car. Cards lie flat on x and z, face up, with the top of the card towards -z.
import * as T from '../verba/vendor/three.js';
import { ART, BACK, COLS, ROWS, CHIPS, drawChip } from './cards.js';
export const CARD_W = 1, CARD_H = 1.4, CARD_T = .014, CHIP_R = .34, CHIP_H = .075;

// anisotropy: pass gl.capabilities.getMaxAnisotropy(). Returns make(card), show(mesh, card) and the shared material.
export async function cardKit({ anisotropy = 8 } = {}) {
  const map = await new Promise((done, fail) => new T.TextureLoader().load(ART, done, undefined, fail));
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = anisotropy;
  const material = new T.MeshPhysicalMaterial({ map, roughness: .42, clearcoat: .25, clearcoatRoughness: .35, envMapIntensity: .7 });
  const rim = []; { const r = .068, w = CARD_W / 2 - r, d = CARD_H / 2 - r; for (const [x, z, a] of [[w, d, 0], [-w, d, 1], [-w, -d, 2], [w, -d, 3]]) for (let i = 0; i <= 6; i++) { const t = (a + i / 6) * Math.PI / 2; rim.push([x + Math.cos(t) * r, z + Math.sin(t) * r]); } }
  const uv = (c, x, z, flip) => { const u = (flip ? .5 - x : x + .5) * .99 + .005, v = (z / CARD_H + .5) * .99 + .005; return [(c % COLS + u) / COLS, 1 - (Math.floor(c / COLS) + v) / ROWS]; };
  const built = {}, geometry = c => built[c] ??= (() => {          // one mesh and one material, so each card is a single draw
    const P = [], N = [], U = [], I = [], n = rim.length, h = CARD_T / 2, white = [(1.5) / COLS, .1];
    for (const side of [1, -1]) { const at = P.length / 3; P.push(0, side * h, 0); N.push(0, side, 0); U.push(...uv(side > 0 ? c : BACK, 0, 0, side < 0)); for (const [x, z] of rim) { P.push(x, side * h, z); N.push(0, side, 0); U.push(...uv(side > 0 ? c : BACK, x, z, side < 0)); } for (let i = 0; i < n; i++) { const a = at + 1 + i, b = at + 1 + (i + 1) % n; side > 0 ? I.push(at, b, a) : I.push(at, a, b); } }
    const at = P.length / 3; for (const [x, z] of rim) { const l = Math.hypot(x, z); for (const s of [1, -1]) { P.push(x, s * h, z); N.push(x / l, 0, z / l); U.push(...white); } }
    for (let i = 0; i < n; i++) { const a = at + i * 2, b = at + (i + 1) % n * 2; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(), f = (k, s, a) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); f('position', 3, P); f('normal', 3, N); f('uv', 2, U); g.setIndex(I); return g;
  })();
  return { material, make(c) { const m = new T.Mesh(geometry(c), material); m.castShadow = m.receiveShadow = true; m.card = c; return m; }, show(m, c) { m.geometry = geometry(c); m.card = c; } };
}

// make(value) gives one chip standing on y = 0. Values are the keys of CHIPS.
export function chipKit({ anisotropy = 8 } = {}) {
  const r = CHIP_R, h = CHIP_H, b = .012, prof = [[0, 0], [r - b, 0], [r - b, 0], [r, b], [r, b], [r, h - b], [r, h - b], [r - b, h], [r - b, h], [0, h]], P = [], N = [], U = [], I = [], S = 48;
  prof.forEach(([q, y], i) => { const [q2, y2] = prof[i ^ 1], s = i & 1 ? -1 : 1, dq = (q2 - q) * s, dy = (y2 - y) * s, l = Math.hypot(dq, dy) || 1; for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); P.push(c * q, y, z * q); N.push(c * dy / l, -dq / l, z * dy / l); U.push(.5 + c * q / r * .498, .5 - z * q / r * .498); } });
  for (let i = 0; i < prof.length; i += 2) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, d = a + S + 1; I.push(a, d, a + 1, a + 1, d, d + 1); }
  const g = new T.BufferGeometry(); for (const [k, s, a] of [['position', 3, P], ['normal', 3, N], ['uv', 2, U]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); g.setIndex(I);
  const mats = {}, mat = v => mats[v] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d'); k.fillStyle = CHIPS[v][0]; k.fillRect(0, 0, 512, 512); drawChip(k, v, 512); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = anisotropy; return new T.MeshPhysicalMaterial({ map: t, roughness: .38, clearcoat: .35, clearcoatRoughness: .3 }); })();
  return { geometry: g, material: mat, make(v) { const m = new T.Mesh(g, mat(v)); m.castShadow = m.receiveShadow = true; m.value = v; return m; } };
}
