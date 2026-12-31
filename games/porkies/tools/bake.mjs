// Sculpts the pigs and pies as signed distance fields and writes compact meshes to art/models.bin.
import fs from 'node:fs';
const H = Math.hypot, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx), b = (y - cy), c = (z - cz), k0 = H(a / rx, b / ry, c / rz), k1 = H(a / rx / rx, b / ry / ry, c / rz / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb) => { const p = [x - a[0], y - a[1], z - a[2]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const h = Math.max(0, Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return H(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - (ra + (rb - ra) * h); };
const mixn = (t, a, b) => Math.max(a, Math.min(b, t));
// Pigs face +z. The origin is the neck for heads, the seat for bodies and the shoulder for arms.
const face = (x, y, z) => { const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 1.02, 0, 1.12, 1.04, 1.0);
  d = smin(d, ell(ax, y, z, .56, .66, .34, .62, .56, .6), .35);
  d = smin(d, ell(x, y, z, 0, .3, .1, .78, .42, .74), .35);
  d = smin(d, cap(x, y, z, [0, .84, .7], [0, .84, 1.12], .56, .47), .3);
  const r = H(x / 1.2, y - .86) , disc = smax(r - .44, Math.abs(z - 1.36) - .17, .12); d = smin(d, disc, .1);
  d = smax(d, -ell(ax, y, z, .19, .88, 1.56, .085, .145, .17), .05);
  const mx = x * .9, my = .27 + .95 * mx * mx, mouth = smax(H(y - my, (z - (.98 - .34 * mx * mx)) * .55) - .045, ax - .58, .05); d = smax(d, -mouth, .06);
  d = smax(d, -(H(ax - .46, y - 1.36, z - .98) - .2), .12);
  return d; };
const ear = (x, y, z) => { const t = mixn(y / 1.05, 0, 1.2), bend = .55 * t * t, zz = z - bend + .35 * x * x; let w = .46 * Math.sqrt(Math.max(0, 1 - t * .86)) + .02; const e = Math.max(Math.abs(x) - w, -y - .15, y - 1.08);
  return smax(e * .8, Math.abs(zz) - (.07 + .03 * Math.max(0, 1 - Math.abs(e + .08) / .1)), .12) * .8; };
const body = (x, y, z) => { let d = ell(x, y, z, 0, .9, 0, 1.22, 1.35, 1.02); d = smin(d, ell(Math.abs(x), y, z, .72, 1.62, 0, .5, .5, .56), .3); d = smax(d, y - 2.2, .1); return d + .012 * Math.sin(x * 24) * Math.max(0, 1 - Math.abs(z) * 0); };
const collar = (x, y, z) => { const r = H(x / 1.04, z), a = Math.atan2(z, x); return H(r - .72, (y - 2.04)) - .17 - .014 * Math.sin(a * 34); };
const arm = (x, y, z) => { let d = cap(x, y, z, [0, 0, 0], [.16, -.78, .42], .4, .33); d = smin(d, cap(x, y, z, [.16, -.78, .42], [.0, -.86, 1.16], .33, .27), .2); return d; };
const cuff = (x, y, z) => smax(H(x, y + .86) - .34, Math.abs(z - 1.14) - .11, .08) + .012 * Math.sin(Math.atan2(y + .86, x) * 22);
const trotter = (x, y, z) => { let d = cap(x, y, z, [0, -.86, 1.1], [0, -.87, 1.5], .23, .25); return d; };
const hoof = (x, y, z) => { let d = ell(Math.abs(x), y, z, .13, -.9, 1.74, .15, .2, .27); return smax(d, -y - 1.12, .05); };
// A pork pie: hot-water crust, bulging sides, crimped lid.
const crust = (x, y, z) => { const r = H(x, z), a = Math.atan2(z, x), s = .97 + .07 * Math.sin(mixn(y, 0, 1) * Math.PI) ; return smax(r - s, Math.abs(y - .47) - .47, .16) + .012 * Math.sin(a * 5 + y * 3) * Math.sin(y * 7 + a * 2); };
const bowl = (x, y, z) => smax(crust(x, y, z), -smax(H(x, z) - .8, .2 - y, .08), .05);
const lid = (x, y, z) => { const r = H(x, z), a = Math.atan2(z, x), w = .075 * Math.cos(a * 22);
  let d = smax(H(x, y + 1.62, z) - 1.84, -y - .02, .06); d = Math.max(d, r - 1.0);
  const rim = H(r - .98, (y - .08 - w * .5) * .95) - .13 - w * .35; d = smin(d, rim, .08);
  for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + .4, cx = Math.cos(q) * .43, cz = Math.sin(q) * .43, u = (x - cx) * Math.cos(q) + (z - cz) * Math.sin(q), v = -(x - cx) * Math.sin(q) + (z - cz) * Math.cos(q), wd = .17 * Math.sqrt(Math.max(0, 1 - (u / .3) ** 2)), top = Math.sqrt(Math.max(0, 1.84 * 1.84 - r * r)) - 1.62; const leaf = smax(smax(Math.abs(u) - .29, Math.abs(v) - wd, .04) * .8, Math.abs(y - top - .02) - .05 + .02 * Math.max(0, 1 - Math.abs(v) / .03), .05); d = smin(d, leaf, .03); }
  return smax(d, -(r - .11), .05); };
const pie = (x, y, z) => smin(crust(x, y, z), lid(x, y - .86, z), .05);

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
add('head', net(face, [-1.5, -.4, -1.3], [1.5, 2.4, 1.9], .06), 5);
add('ear', net(ear, [-.8, -.4, -.7], [.8, 1.4, 1], .05), 5);
add('body', net(body, [-1.6, -.7, -1.3], [1.6, 2.5, 1.3], .09), 5);
add('collar', net(collar, [-1.1, 1.7, -1.1], [1.1, 2.4, 1.1], .055), 5);
add('arm', net(arm, [-.7, -1.5, -.7], [.8, .7, 1.7], .07), 5);
add('cuff', net(cuff, [-.6, -1.5, .8], [.6, -.3, 1.5], .05), 5);
add('trotter', net(trotter, [-.5, -1.4, .7], [.5, -.4, 2], .055), 5);
add('hoof', net(hoof, [-.5, -1.4, 1.3], [.5, -.5, 2.2], .04), 5);
add('bowl', net(bowl, [-1.3, -.2, -1.3], [1.3, 1.2, 1.3], .05), 2);
add('lid', net(lid, [-1.4, -.2, -1.4], [1.4, .6, 1.4], .04), 2);
add('pie', net(pie, [-1.4, -.2, -1.4], [1.4, 1.5, 1.4], .062), 2);
let head = Buffer.from(JSON.stringify(out)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
fs.writeFileSync(new URL('../art/models.bin', import.meta.url), Buffer.concat([len, head, ...parts])); console.log('bytes', 4 + head.length + off);
