// Sculpts the squirrels and the clumps of leaves as soft blended shapes, and writes them to art/models.bin. Run: node bake.mjs
import fs from 'node:fs';
import { KINDS, BONES } from '../kinds.js';
const H = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), f = (a, b, c) => hash(i + a, j + b, k + c); return mix(mix(mix(f(0, 0, 0), f(1, 0, 0), u), mix(f(0, 1, 0), f(1, 1, 0), u), v), mix(mix(f(0, 0, 1), f(1, 0, 1), u), mix(f(0, 1, 1), f(1, 1, 1), u), v), w); };
const ell = (c, r, rx = 0) => { const cs = Math.cos(rx), sn = Math.sin(rx); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const Y = y * cs + z * sn, Z = -y * sn + z * cs, a = H(x / r[0], Y / r[1], Z / r[2]), b = H(x / r[0] ** 2, Y / r[1] ** 2, Z / r[2] ** 2); return b < 1e-6 ? -Math.min(...r) : a * (a - 1) / b; }; };
const cap = (a, b, r1, r2 = r1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const t = cl(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l, 0, 1); return H(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - mix(r1, r2, t); }; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

function squirrel(q) {
  const B = BONES, two = f => [1, -1].map(s => f(s)), E = q.ear ?? 1, chub = q.chub ?? 1, parts = [];                 // [shape, bone, how softly it joins]
  parts.push([ell([0, .36, -.2], [.235 * chub, .25 * chub, .28]), 0, .1], [ell([0, .37, .1], [.185 * chub, .2, .25]), 1, .12], [cap([0, .42, .16], [0, .58, .3], .15), 1, .1], [ell([0, .655, .37], [.225, .2, .22]), 2, .08], [ell([0, .585, .555], [.105, .08, .1]), 2, .07]);
  two(s => parts.push([ell([s * .12, .585, .46], [.1, .09, .1]), s > 0 ? 16 : 17, .06], [ell([s * .135, .86, .33], [.07 * (.6 + .4 * E), .1 * E, .036], .12), s > 0 ? 18 : 19, .035]));
  if (q.tuft) two(s => parts.push([cap([s * .14, .92, .33], [s * .165, 1.1, .3], .034, .006), s > 0 ? 18 : 19, .04]));
  two(s => { const u = s > 0 ? 3 : 5, h = s > 0 ? 7 : 9; parts.push([cap([s * .13, .35, .15], [s * .14, .18, .14], .07, .055), u, .06], [cap([s * .14, .18, .14], [s * .13, .05, .2], .052, .045), u + 1, .04], [ell([s * .13, .04, .235], [.055, .042, .075]), u + 1, .03], [ell([s * .175 * chub, .27, -.17], [.105, .17, .165]), h, .06], [cap([s * .19, .15, -.1], [s * .19, .06, -.2], .055, .045), h + 1, .05], [ell([s * .19, .04, -.09], [.062, .042, .14]), h + 1, .035]); });
  const R = z => { const t = cl((-.38 - z) / 1.1, 0, 1); return (q.brush ?? 1) * (.075 + .145 * smooth(0, .42, t)) * (1 - .55 * smooth(.72, 1, t) ** 2); };
  const tail = (x, y, z) => { const Z = cl(z, -1.42, -.38), a = Math.atan2(y - .45, x), r = R(Z), lock = r * (.11 * (noise(x * 9 + 5, y * 9, z * 3.2) - .5) + .24 * (noise(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 9, z * 3.4 + r * 4) - .5) + .035 * Math.sin(Z * 21 + Math.sin(a * 2 + 1) * 2)) * smooth(-.45, -.7, Z); return (H(x / (q.flat ? 1.25 : 1), (y - .45) * (q.flat ? 1.9 : 1), z - Z) - r - lock) * (q.flat ? .6 : .85); };
  const skin = (x, y, z) => { let d = 9; for (const [f, , k] of parts) d = smin(d, f(x, y, z), k); return z < -.3 ? smin(d, tail(x, y, z), .05) : d; };
  const C = Object.fromEntries(['back', 'belly', 'face', 'paw', 'tip', 'mid'].map(k => [k, rgb(q[k] ?? q.back)])), pink = rgb('#f2a9a0'), dark = rgb('#33241d'), pale = rgb('#fbe9cd');
  const info = (x, y, z, n) => {
    const ds = parts.map(([f]) => f(x, y, z)), dt = tail(x, y, z), m = Math.min(...ds, dt), w = new Array(20).fill(0); ds.forEach((d, i) => { w[parts[i][1]] += Math.exp(-(d - m) / .03); });
    if (z < -.34) { const k = Math.exp(-(dt - m) / .03) * 2, t = cl((-.42 - z) / .2, 0, 4.999), i = Math.floor(t), f = smooth(0, 1, t - i); const body = smooth(-.48, -.38, z); w[0] += k * body; w[11 + Math.min(4, i)] += k * (1 - body) * (i < 4 ? 1 - f * .5 : 1); if (i < 4) w[12 + i] += k * (1 - body) * f * .5; if (i > 0) w[10 + i] += k * (1 - body) * (1 - f) * .25; }
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0), ax = Math.abs(x);
    const inTail = dt < Math.min(...ds) + .01 && z < -.42; let c = C.back;
    if (inTail) { const r = H(x, y - .45) / R(cl(z, -1.42, -.38)), t = (-.38 - z) / 1.1; c = blend(C.mid, C.tip, cl(smooth(.75, 1.1, t) + 1.15 * (noise(Math.cos(Math.atan2(y - .45, x)) * 2.6 + 9, Math.sin(Math.atan2(y - .45, x)) * 2.6 + 9, z * 3.4 + R(cl(z, -1.42, -.38)) * 4) - .32), 0, 1)); void r; }
    else {
      const ear = Math.min(ds[7 - 0] ?? 9, 9); void ear; const head = z > .2 && y > .5;
      if (!head) { c = blend(c, C.belly, smooth(-.25, -.62, n[1]) * (ax < .2 ? 1 : .3)); c = blend(c, C.belly, smooth(.3, .2, H(ax / 1.1, (y - .42))) * smooth(.2, .32, z) * (y < .5 ? 1 : 0)); }
      else { c = blend(C.back, C.face, .5 * smooth(.3, .5, z)); c = blend(c, C.belly, smooth(.03, -.03, y - .6 - (ax > .15 ? -.02 : 0)) * smooth(.3, .42, z)); c = blend(c, C.belly, .9 * smooth(.125, .085, H(ax - .145, (y - .695) * 1.05, (z - .53) * .6)) * (q.ring ?? 1)); }
      if (y > .77 && z > .3 && y < .96 && n[2] > .45) c = blend(c, pink, smooth(.065, .035, H(ax - .135, (y - .86) * .62)));
      if (y < .11) c = blend(c, C.paw, smooth(.11, .06, y));
      if (q.stripes && n[1] > -.1 && z < .28 && y > .3) { const k = ax / chub, on = smooth(.24, .18, z); const s = (a, b) => smooth(a - .012, a + .008, k) * (1 - smooth(b - .008, b + .012, k)); c = blend(c, dark, on * s(-.1, .022)); c = blend(c, dark, on * s(.085, .115)); c = blend(c, pale, on * s(.118, .16)); c = blend(c, dark, on * s(.163, .195)); }
      if (q.stripes && head && z > .32) c = blend(c, dark, smooth(.02, .008, Math.abs(y - .69 - (ax - .145) * .1)) * smooth(.15, .2, ax));
    }
    return { w: top, sum, c };
  };
  return { f: skin, info, lo: [-.42, -.02, -1.66], hi: [.42, 1.16, .74], s: q.cell ?? .034, ao: .32 };
}
function clump(seed, flat = .8) {
  const balls = []; for (let i = 0; i < 15; i++) { const a = i * 2.4 + seed, h = 1 - 2 * (i + .5) / 15, r = Math.sqrt(1 - h * h); balls.push([Math.cos(a) * r * .62, h * .62 * flat, Math.sin(a) * r * .62, .36 + hash(i, seed, 3) * .14]); } balls.push([0, 0, 0, .66]);
  const f = (x, y, z) => { let d = 9; for (const b of balls) d = smin(d, H(x - b[0], y - b[1], z - b[2]) - b[3], .12); return d - .06 * (noise(x * 7 + seed, y * 7, z * 7) - .5) - .035 * (noise(x * 15, y * 15 + seed, z * 15) - .5); };
  return { f, info: (x, y) => ({ c: [1, 1, 1].map(() => .72 + .28 * smooth(-.9, .7, y)) }), lo: [-1.25, -1.25, -1.25], hi: [1.25, 1.25, 1.25], ao: .5 };
}
const EDGES = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);
function net({ f, lo, hi, s }) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / s) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), v = new Float32Array(n[0] * n[1] * n[2]), P = [], N = [], I = [], id = new Int32Array(v.length).fill(-1);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const g = c => v[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))]; let c = 0, p = [0, 0, 0]; for (const [a, b] of EDGES) { const u = g(a), w = g(b); if (u < 0 !== w < 0) { const t = u / (u - w); for (let q = 0; q < 3; q++) { const A = a >> q & 1, B = b >> q & 1; p[q] += A + (B - A) * t; } c++; } } if (!c) continue;
    let q = [lo[0] + (i + p[0] / c) * s, lo[1] + (j + p[1] / c) * s, lo[2] + (k + p[2] / c) * s]; const e = s * .25, grad = q => [0, 1, 2].map(a => { const A = [...q], B = [...q]; A[a] += e; B[a] -= e; return (f(...A) - f(...B)) / (2 * e); });
    for (let r = 0; r < 2; r++) { const g2 = grad(q), l = g2[0] ** 2 + g2[1] ** 2 + g2[2] ** 2, d = f(...q); if (l > .05) q = q.map((x, a) => x - cl(d * g2[a] / l, -s * .4, s * .4)); } const m = grad(q), l = H(...m) || 1; id[at(i, j, k)] = P.length; P.push(q); N.push(m.map(x => x / l));
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const u = v[at(i, j, k)] < 0, quad = (w, a, b, c, d) => { if (u !== w < 0 && a >= 0 && b >= 0 && c >= 0 && d >= 0) u ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    quad(v[at(i + 1, j, k)], id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]); quad(v[at(i, j + 1, k)], id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]); quad(v[at(i, j, k + 1)], id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]); }
  return { P, N, I };
}
const head = {}, bufs = []; let off = 0; const add = b => { const p = Buffer.from(b.buffer, b.byteOffset, b.byteLength), pad = (4 - p.length % 4) % 4; bufs.push(p, Buffer.alloc(pad)); const o = off; off += p.length + pad; return o; };
function put(name, q) {
  const m = net(q), n = m.P.length, K = 1.75, pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4);
  m.P.forEach((p, i) => { const N = m.N[i], t = q.info(...p, N); let ao = 0, k = 1; for (const h of [.03, .07, .13, .22, .34]) { const d = h * q.ao / .32; ao += k * Math.max(0, d - q.f(p[0] + N[0] * d, p[1] + N[1] * d, p[2] + N[2] * d)) / d; k *= .8; } for (let a = 0; a < 3; a++) { pos[i * 3 + a] = Math.round(p[a] / K * 32767); nor[i * 4 + a] = Math.round(N[a] * 127); col[i * 4 + a] = Math.round(cl(t.c[a], 0, 1) * 255); } col[i * 4 + 3] = Math.round(cl(1 - ao * .42, .12, 1) * 255); if (t.w) { let left = 255; t.w.forEach(([b, w], a) => { const v = a === 3 ? left : Math.min(left, Math.round(w / t.sum * 255)); bi[i * 4 + a] = +b; bw[i * 4 + a] = v; left -= v; }); bw[i * 4] += bw[i * 4] + left <= 255 ? left : 0; } });
  head[name] = { n, i: m.I.length, scale: K, p: add(pos), m: add(nor), c: add(col), x: add(Uint16Array.from(m.I)), ...(q.skinned === false ? {} : { b: add(bi), w: add(bw) }) }; console.log(name, n, m.I.length / 3);
}
for (const [k, q] of Object.entries(KINDS)) put(k, squirrel(q));
for (const s of [1, 2, 3]) { put('clump' + s, { ...clump(s), s: .17, skinned: false }); put('far' + s, { ...clump(s), s: .29, skinned: false }); }
const j = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - j.length % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(j.length + pad.length); fs.writeFileSync(new URL('../art/models.bin', import.meta.url), Buffer.concat([len, j, pad, ...bufs])); console.log(off);
