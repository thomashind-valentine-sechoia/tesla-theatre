// Sculpts the six curved cars as signed distance fields and writes compact meshes to art/cars.bin. Run: node bake.mjs
import fs from 'node:fs';
const H = Math.hypot, S = Math.abs, smin = (a, b, k) => { const h = Math.max(k - S(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = x - cx, b = y - cy, c = z - cz, k0 = H(a / rx, b / ry, c / rz), k1 = H(a / rx / rx, b / ry / ry, c / rz / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const box = (x, y, z, c, h, r) => { const a = S(x - c[0]) - h[0] + r, b = S(y - c[1]) - h[1] + r, d = S(z - c[2]) - h[2] + r; return H(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; };
const curve = P => z => { if (z <= P[0][0]) return P[0][1]; for (let i = 0; i < P.length - 1; i++) if (z <= P[i + 1][0]) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], h = p2[0] - p1[0], t = (z - p1[0]) / h, m1 = (p2[1] - p0[1]) / Math.max(.01, p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / Math.max(.01, p3[0] - p1[0]) * h; return p1[1] * (2 * t ** 3 - 3 * t * t + 1) + m1 * (t ** 3 - 2 * t * t + t) + p2[1] * (3 * t * t - 2 * t ** 3) + m2 * (t ** 3 - t * t); } return P.at(-1)[1]; };
// hl: half length, w: half width, wz: axle from the middle, wr: wheel, top: bonnet and boot line, roof: roof line (glass from z0 to z1),
// cw: half width of the cabin, hip: rear wing swell, lip: boot spoiler, cover: solid panel instead of glass behind this point, bar: full width lights
const SHAPES = {
  model3: { hl: 2.14, w: .95, wz: 1.42, wr: .43, top: curve([[-2.2, .9], [-1.85, .99], [-1.2, .97], [0, .91], [1, .87], [1.6, .76], [2.0, .62], [2.2, .5]]), roof: curve([[-1.75, .97], [-1.2, 1.2], [-.6, 1.4], [-.05, 1.45], [.5, 1.32], [1.28, .84]]), z0: -1.75, z1: 1.28, cw: .75, hip: .07, lip: .03, lamp: .035 },
  models: { hl: 2.34, w: 1.0, wz: 1.48, wr: .44, top: curve([[-2.4, .86], [-2, .95], [-1.3, .96], [-.3, .89], [.8, .85], [1.5, .77], [2.05, .63], [2.4, .48]]), roof: curve([[-2.12, .94], [-1.5, 1.13], [-.75, 1.34], [-.1, 1.4], [.45, 1.28], [1.22, .82]]), z0: -2.12, z1: 1.22, cw: .77, hip: .12, lip: .05, lamp: .04 },
  modelx: { hl: 2.28, w: 1.0, wz: 1.46, wr: .46, top: curve([[-2.35, 1.0], [-1.9, 1.1], [-1, 1.08], [0, 1.02], [1, 1.0], [1.6, .88], [2.0, .72], [2.35, .54]]), roof: curve([[-2.12, 1.1], [-1.75, 1.42], [-1.1, 1.64], [-.4, 1.74], [.15, 1.68], [.7, 1.4], [1.36, .95]]), z0: -2.12, z1: 1.36, cw: .8, hip: .08, lip: .06, lamp: .045 },
  modely: { hl: 2.14, w: .97, wz: 1.42, wr: .45, top: curve([[-2.2, .98], [-1.8, 1.07], [-1, 1.04], [0, .98], [1, .95], [1.6, .83], [2.0, .67], [2.2, .52]]), roof: curve([[-2.0, 1.07], [-1.6, 1.36], [-1.0, 1.57], [-.3, 1.65], [.2, 1.57], [.7, 1.34], [1.3, .91]]), z0: -2.0, z1: 1.3, cw: .78, hip: .08, lip: .05, lamp: .02, bar: 1 },
  roadster: { hl: 2.08, w: 1.0, wz: 1.38, wr: .43, top: curve([[-2.15, .86], [-1.7, .93], [-1.2, .92], [-.5, .82], [.4, .76], [1.2, .75], [1.75, .6], [2.15, .42]]), roof: curve([[-1.72, .88], [-1.2, 1.04], [-.6, 1.19], [-.15, 1.22], [.3, 1.09], [1.02, .73]]), z0: -1.72, z1: 1.02, cw: .72, hip: .17, lip: .08, lamp: .035, scoop: 1 },
  cybercab: { hl: 2.02, w: .97, wz: 1.36, wr: .43, top: curve([[-2.1, .82], [-1.7, .95], [-1, .97], [0, .92], [1, .86], [1.6, .74], [1.95, .6], [2.1, .52]]), roof: curve([[-1.95, .82], [-1.45, 1.08], [-.8, 1.33], [-.15, 1.42], [.4, 1.31], [.8, 1.12], [1.35, .78]]), z0: -1.95, z1: 1.35, cw: .8, hip: .09, lip: 0, lamp: .022, bar: 1, cover: -.55 },
};
// One smooth skin for each car. Where the paint stops and the glass, trim, lights and wheel arches start is kept as a distance at
// each corner (zone), and the shader in cars.js cuts along it, so the edges stay sharp however coarse the mesh is.
function sculpt(q) {
  const WZ = q.wz, WR = q.wr, plan = z => q.w * (1 - .2 * S(z / q.hl) ** 5), arch = (ax, y, z) => { const r = Math.min(H(y - .42, z - WZ), H(y - .42, z + WZ)); return Math.max(r - WR - .075, .55 - ax); };
  const solid = (x, y, z) => { const ax = S(x), t = q.top(z); let d = smax(y - t - .02 * Math.cos(x * 1.6), .2 + .6 * Math.max(0, S(z) - 1.72) - y, .14); d = smax(d, ax - plan(z) + .07 * Math.max(0, y - .5) + .16 * Math.max(0, .42 - y), .16); d = smax(d, S(z) - q.hl + .22 * (ax / q.w) ** 2 + .12 * S(y - .55), .22);
    for (const s of [1, -1]) d = smin(d, ell(ax, y, z, q.w - .32, .5, s * WZ, .32 + (s < 0 ? q.hip : q.hip * .6), (s < 0 ? .45 + q.hip * .3 : .43) + WR - .43, .74), .26);
    if (q.scoop) d = smax(d, -(ell(ax, y, z, q.w + .07, .56, -.42, .17, .16, .52)), .1); else d = smax(d, -(ell(ax, y, z, q.w + .075, .47, 0, .12, .16, .85)), .12);          // a crease along the doors
    if (q.lip) d = smin(d, box(x, y, z, [0, q.top(-q.hl + .12) + q.lip * .5, -q.hl + .16], [q.w * .8, .035 + q.lip * .4, .12], .03), .1);
    return smax(d, .19 + .55 * Math.max(0, S(z) - 1.62) - y, .07); };
  const cab = (x, y, z) => { const ax = S(x), r = q.roof(z); return smax(smax(y - r + .1 * (ax / q.cw) ** 2, ax - q.cw + .3 * Math.max(0, y - q.top(z) + .1) + .06 * z * z * .4, .16), Math.max(.55 - y, z - q.z1, q.z0 - z), .05); };
  const skin = (x, y, z) => smin(solid(x, y, z), cab(x, y, z), .035);
  const zone = (x, y, z) => { const ax = S(x), b = solid(x, y, z), c = cab(x, y, z), r = q.roof(z);
    const glass = Math.min(b - c - .02, Math.max(S(y - r + .1) - .052, .3 - ax), q.cover ? Math.max(z - q.cover - .3 * (y - 1), -9) : 9);
    const dark = Math.max(.27 - y, Math.min(.05 - S(y - .33), .6 - ax, z - 1), Math.min(.085 - S(y - .37), .66 - ax, -1 - z));
    const line = q.top(q.hl - .3), y0 = q.top(-q.hl) - .15, lamp = z > 0 ? (q.bar ? Math.min(q.lamp - S(y - line + .085), q.w * .84 - ax, z - 1.2) : Math.min(q.lamp + .02 * (ax - .5) - S(y - line + .12 - .16 * (ax - .6)), .17 - S(ax - .69), z - 1.2)) : Math.min((q.bar || q.scoop ? .022 : .045 - .03 * Math.max(0, 1 - ax / .5)) - S(y - y0), q.w * .86 - ax, -z - q.hl + .5);
    const e = .02, g = [skin(ax + e, y, z) - skin(ax - e, y, z), skin(ax, y + e, z) - skin(ax, y - e, z), skin(ax, y, z + e) - skin(ax, y, z - e)], up = g[1] / (H(...g) || 1);
    return [glass, Math.max(arch(ax, y, z), (up - .54) * .9), dark, lamp]; };
  return { skin, zone, mirror: [q.cw + .13, q.top(.6) + .1, .62] };
}
const EDGES = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);
function net(f, s, ext) {                         // surface nets on the right half; the left is a mirror image
  const lo = [-s * 1.5, .08, -ext], n = [Math.ceil(1.45 / s) + 2, Math.ceil(1.75 / s), Math.ceil(ext * 2 / s) + 1], at = (i, j, k) => i + n[0] * (j + n[1] * k), v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const id = new Int32Array(v.length).fill(-1), P = [], N = [], I = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const g = c => v[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))]; let c = 0, p = [0, 0, 0];
    for (const [a, b] of EDGES) { const u = g(a), w = g(b); if (u < 0 !== w < 0) { const t = u / (u - w); for (let q = 0; q < 3; q++) { const A = a >> q & 1, B = b >> q & 1; p[q] += A + (B - A) * t; } c++; } }
    if (!c) continue; let q = [lo[0] + (i + p[0] / c) * s, lo[1] + (j + p[1] / c) * s, lo[2] + (k + p[2] / c) * s]; const e = s * .3, grad = q => [0, 1, 2].map(a => { const A = [...q], B = [...q]; A[a] += e; B[a] -= e; return (f(...A) - f(...B)) / (2 * e); });
    for (let r = 0; r < 3; r++) { const g2 = grad(q), l = g2[0] ** 2 + g2[1] ** 2 + g2[2] ** 2, d = f(...q); if (l > .05) q = q.map((x, a) => x - cl(d * g2[a] / l, -s * .4, s * .4)); }
    const m = grad(q), l = H(...m) || 1; id[at(i, j, k)] = P.length / 3; P.push(...q); N.push(m[0] / l, m[1] / l, m[2] / l);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const u = v[at(i, j, k)] < 0; const quad = (w, a, b, c, d) => { if (u !== w < 0) u ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    quad(v[at(i + 1, j, k)], id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
    quad(v[at(i, j + 1, k)], id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]);
    quad(v[at(i, j, k + 1)], id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
  }
  // keep only the triangles on the right-hand side, and pull the seam onto the middle
  const used = new Map(), P2 = [], N2 = [], I2 = [], put = a => { if (!used.has(a)) { used.set(a, P2.length / 3); const x = P[a * 3]; P2.push(Math.max(0, x), P[a * 3 + 1], P[a * 3 + 2]); N2.push(x <= 0 ? 0 : N[a * 3], N[a * 3 + 1], N[a * 3 + 2]); } return used.get(a); };
  for (let t = 0; t < I.length; t += 3) { const tri = I.slice(t, t + 3); if (tri.every(a => P[a * 3] <= 1e-6)) continue; I2.push(...tri.map(put)); } return { P: P2, N: N2, I: I2 };
}
const head = [], bufs = []; let off = 0; const add = b => { const p = Buffer.from(b.buffer, b.byteOffset, b.byteLength), pad = (4 - p.length % 4) % 4; bufs.push(p, Buffer.alloc(pad)); const o = off; off += p.length + pad; return o; };
for (const [car, q] of Object.entries(SHAPES)) for (const lod of [0, 1]) {
  const c = sculpt(q), m = net(c.skin, lod ? .13 : .05, q.hl + .3), n = m.P.length / 3, Z = new Int8Array(n * 4); for (let i = 0; i < n; i++) c.zone(...m.P.slice(i * 3, i * 3 + 3)).forEach((v, k) => { Z[i * 4 + k] = Math.round(cl(v / .25, -1, 1) * 127); });
  head.push({ car, lod, v: n, n: m.I.length, p: add(Int16Array.from(m.P, x => Math.round(x * 10000))), m: add(Int8Array.from(m.N, x => Math.round(x * 127))), z: add(Z), i: add(Uint16Array.from(m.I)), mirror: car === 'cybercab' ? null : c.mirror }); console.log(car, lod, n, m.I.length / 3);
}
const j = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4), pad = Buffer.alloc((4 - (j.length % 4)) % 4, 32); len.writeUInt32LE(j.length + pad.length); fs.writeFileSync(new URL('../art/cars.bin', import.meta.url), Buffer.concat([len, j, pad, ...bufs])); console.log(off);
