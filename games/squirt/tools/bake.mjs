// Sculpts the animals as signed distance fields and writes compact meshes to art/models.bin.
import fs from 'node:fs';
const H = Math.hypot, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx), b = (y - cy), c = (z - cz), k0 = H(a / rx, b / ry, c / rz), k1 = H(a / rx / rx, b / ry / ry, c / rz / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb) => { const p = [x - a[0], y - a[1], z - a[2]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const h = Math.max(0, Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return H(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - (ra + (rb - ra) * h); };
// The elephant faces -z. Sizes are roughly metres on a toy-proportioned calf.
const torso = (x, y, z) => { const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 1.95, .15, 1.08, 1.02, 1.5);
  d = smin(d, ell(ax, y, z, .42, 1.8, 1.0, .74, .86, .72), .35);
  return smin(d, ell(ax, y, z, .4, 1.85, -.8, .7, .84, .6), .4); };
const elephant = (x, y, z) => { const ax = Math.abs(x);
  let d = torso(x, y, z);
  for (const lz of [1.0, -.78]) { d = smin(d, cap(ax, y, z, [.56, 1.35, lz], [.6, .3, lz + (lz > 0 ? .06 : -.04)], .43, .37), .28); d = smin(d, ell(ax, y, z, .6, .17, lz + .0, .45, .2, .47), .16); }
  d = smax(d, -y + .0, .06);
  let h = ell(x, y, z, 0, 2.95, -1.75, .98, .92, .9);
  h = smin(h, ell(ax, y, z, .36, 3.42, -1.72, .52, .5, .55), .3);
  h = smin(h, ell(ax, y, z, .5, 2.55, -2.12, .44, .42, .46), .3);
  h = smin(h, cap(x, y, z, [0, 2.7, -2.3], [0, 2.5, -2.72], .5, .4), .3);
  h = smin(h, ell(x, y, z, 0, 2.17, -2.2, .34, .2, .42), .16);
  h = smax(h, -ell(x, y, z, 0, 2.27, -2.62, .3, .07, .3), .06);
  h = smax(h, -(H(ax - .6, y - 3.0, z + 2.46) - .2), .1);
  d = smin(d, h, .3);
  return d + .008 * Math.sin(y * 17 + Math.sin(x * 5) * 1.2 + Math.sin(z * 4)) * Math.sin(z * 3 + x * 2); };
const box2 = (z, y) => { const u = Math.abs(z - .15) - .82, scal = .06 * Math.cos((z - .15) * 15.3), v = 1.42 + scal - y; return Math.max(u, v); };
const shell = (x, y, z, o, lo) => Math.max(torso(x, y, z) - o, lo - torso(x, y, z));
const cloth = (x, y, z) => smax(shell(x, y, z, .085, -.14), box2(z, y), .04);
const trim = (x, y, z) => { const e = box2(z, y); return smax(shell(x, y, z, .125, -.1), Math.abs(e + .07) - .055, .03); };
const ear = (x, y, z) => { // hinge at the origin, spreads along +x, cupped forward (-z)
  const bow = .22 * Math.sin(Math.min(1.6, Math.max(0, x)) * 1.7) + .1 * y * y; const zz = z + bow;
  let o = ell(x, y, 0, .72, .18, 0, .84, .92, 1); o = smin(o, ell(x, y, 0, .5, -.62, 0, .5, .56, 1), .35);
  const rim = .055 + .035 * Math.max(0, 1 - Math.abs(o + .06) / .1);
  return smax(o, Math.abs(zz) - rim, .1); };
const mouse = (x, y, z) => { // faces -z
  let d = ell(x, y, z, 0, .3, .12, .3, .3, .46); d = smin(d, ell(x, y, z, 0, .3, -.38, .2, .19, .28), .16); d = smin(d, ell(x, y, z, 0, .27, -.64, .08, .07, .1), .09);
  return d; };
const mouseEar = (x, y, z) => smax(H(x, y) - .19, Math.abs(z + .5 * (x * x + y * y)) - .03, .04);
const acacia = (x, y, z) => { let d = 9; for (const [a, b, c, r] of [[0, 0, 0, 1.5], [1.5, -.25, .3, 1.1], [-1.4, -.2, -.3, 1.15], [.4, .25, -1.1, 1], [-.5, .1, 1.1, 1.05], [2.3, -.4, -.2, .7], [-2.3, -.4, .2, .7]]) d = smin(d, ell(x, y, z, a, b, c, r, r * .36, r), .3);
  return d + .07 * Math.sin(x * 6) * Math.sin(y * 8 + 1) * Math.sin(z * 6) + .035 * Math.sin(x * 13 + 2) * Math.sin(y * 15) * Math.sin(z * 14); };
const rock = (x, y, z) => ell(x, y, z, 0, 0, 0, 1, .7, .8) + .1 * Math.sin(x * 3 + 1) * Math.sin(y * 4) * Math.sin(z * 3.4 + 2) + .04 * Math.sin(x * 9) * Math.sin(z * 8 + y * 5);

function net(f, lo, hi, s) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const id = new Int32Array(v.length).fill(-1), P = [], I = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, p = [0, 0, 0];
    const g = (a, b, d) => v[at(i + a, j + b, k + d)];
    for (const [a, b] of EDGES) { const u = g(...a), w = g(...b); if (u < 0 !== w < 0) { const t = u / (u - w); for (let q = 0; q < 3; q++) p[q] += a[q] + (b[q] - a[q]) * t; c++; } }
    if (c) { id[at(i, j, k)] = P.length; P.push([lo[0] + (i + p[0] / c) * s, lo[1] + (j + p[1] / c) * s, lo[2] + (k + p[2] / c) * s]); }
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = v[at(i, j, k)] < 0;
    const quad = (b, q) => { if (a === b) return; const [p, r, t, u] = q.map(o => id[at(i - o[0], j - o[1], k - o[2])]); a ? I.push(p, r, t, p, t, u) : I.push(p, t, r, p, u, t); };
    quad(v[at(i + 1, j, k)] < 0, [[0, 1, 1], [0, 0, 1], [0, 0, 0], [0, 1, 0]]);
    quad(v[at(i, j + 1, k)] < 0, [[1, 0, 1], [1, 0, 0], [0, 0, 0], [0, 0, 1]]);
    quad(v[at(i, j, k + 1)] < 0, [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]]);
  }
  const e = s * .2, N = [], A = [];
  for (const p of P) {
    for (let r = 0; r < 2; r++) { const d = f(...p), m = grad(f, p, e); for (let q = 0; q < 3; q++) p[q] -= m[q] * d; }
    const m = grad(f, p, e); N.push(m);
    let o = 0; for (const [h, w] of [[.08, .3], [.2, .28], [.45, .25], [.9, .17]]) o += w * Math.max(0, Math.min(1, f(p[0] + m[0] * h, p[1] + m[1] * h, p[2] + m[2] * h) / h)); A.push(Math.max(0, Math.min(1, o)));
  }
  return { P, N, A, I };
}
const grad = (f, p, e) => { const g = [0, 1, 2].map(q => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return f(...a) - f(...b); }), l = H(...g) || 1; return g.map(x => x / l); };
const C = []; for (let i = 0; i < 8; i++) C.push([i & 1, i >> 1 & 1, i >> 2]); const EDGES = []; for (const a of C) for (const b of C) if (a.reduce((s, x, q) => s + Math.abs(x - b[q]), 0) === 1 && a.join() < b.join()) EDGES.push([a, b]);

const out = {}, parts = []; let off = 0;
const add = (name, m, scale) => {
  const n = m.P.length, pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), idx = n < 65536 ? new Uint16Array(m.I) : null;
  m.P.forEach((p, i) => { p.forEach((v, q) => pos[i * 3 + q] = Math.round(v / scale * 32767)); m.N[i].forEach((v, q) => nor[i * 4 + q] = Math.round(v * 127)); nor[i * 4 + 3] = Math.round(m.A[i] * 127); });
  const push = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc((4 - b.length % 4) % 4), at = off; parts.push(b, pad); off += b.length + pad.length; return at; };
  out[name] = { n, i: m.I.length, scale, p: push(pos), m: push(nor), x: push(idx) }; console.log(name, n, m.I.length / 3);
};
add('elephant', net(elephant, [-1.7, -.15, -3.4], [1.7, 4.2, 2.1], .095), 5);
add('cloth', net(cloth, [-1.5, 1.2, -1], [1.5, 3.2, 1.3], .075), 5);
add('trim', net(trim, [-1.5, 1.2, -1], [1.5, 3.3, 1.3], .055), 5);
add('ear', net(ear, [-.4, -1.5, -.8], [1.8, 1.4, .4], .055), 5);
add('mouse', net(mouse, [-.5, -.1, -.9], [.5, .8, .8], .05), 2);
add('mouseEar', net(mouseEar, [-.3, -.3, -.2], [.3, .3, .2], .028), 2);
add('acacia', net(acacia, [-3.4, -1, -2.6], [3.4, 1.1, 2.6], .17), 5);
add('rock', net(rock, [-1.3, -1, -1.1], [1.3, 1, 1.1], .13), 2);
let head = Buffer.from(JSON.stringify(out)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
fs.writeFileSync(new URL('../art/models.bin', import.meta.url), Buffer.concat([len, head, ...parts])); console.log('bytes', 4 + head.length + off);
