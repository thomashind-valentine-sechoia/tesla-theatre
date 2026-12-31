// Sculpts the parts of the pieces that can't be turned on a lathe, and writes them to art/tops.bin. Run: node tools/bake.mjs
import fs from 'node:fs';
import { HORSE } from '../shapes.js';
const H = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);

// ---- The knight: blow the outline up like a cushion, then carve the face ----
const curve = (pts, n = 10) => pts.flatMap((_, i) => { const g = k => pts[(i + k + pts.length) % pts.length], [a, b, c, d] = [g(-1), g(0), g(1), g(2)]; return Array.from({ length: n }, (_, j) => { const t = j / n; return [0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)); }); });
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return H(x - a[0] - dx * t, y - a[1] - dy * t); };
const poly = curve(HORSE.map(([x, y]) => [x, y < .14 ? -.1 : y]));
const side = (x, y) => { let d = 1e9, inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; d = Math.min(d, seg(x, y, a, b)); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside ? d : -d; };
const G = .004, X0 = -.36, Y0 = -.12, NX = 200, NY = 330, dist = new Float32Array(NX * NY), puff = new Float32Array(NX * NY);
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) dist[j * NX + i] = side(X0 + i * G, Y0 + j * G);
for (let n = 0; n < 6000; n++) for (let c = 0; c < 2; c++) for (let j = 1; j < NY - 1; j++) for (let i = 1 + (j + c) % 2; i < NX - 1; i += 2) { const k = j * NX + i; if (dist[k] > 0) { const v = (puff[k - 1] + puff[k + 1] + puff[k - NX] + puff[k + NX] + G * G * (1 + puff[k] * 0)) / 4; puff[k] += 1.8 * (v - puff[k]); } }
for (let k = 0; k < puff.length; k++) if (dist[k] <= 0) puff[k] = dist[k] * .1;
const look = (f, x, y) => { const u = clamp((x - X0) / G, 0, NX - 2.001), v = clamp((y - Y0) / G, 0, NY - 2.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + NX] * (1 - a) + f[k + NX + 1] * a) * b; };
const back = curve(HORSE).slice(200, 290);              // the line of the mane, from between the ears to the foot
const along = (x, y) => { let d = 1e9, at = 0, s = 0; for (let i = 1; i < back.length; i++) { const a = back[i - 1], b = back[i], l = H(b[0] - a[0], b[1] - a[1]); const e = seg(x, y, a, b); if (e < d) { d = e; at = s + clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l, 0, l); } s += l; } return [d, at]; };
const relief = (x, y) => {                       // how much is raised or cut away, seen from the side
  let r = 0; const dot = (cx, cy, rx, ry, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn), u = x - cx, v = y - cy; return H((u * c + v * s) / rx, (v * c - u * s) / ry); };
  r += .03 * (1 - step(.55, 1.05, dot(.075, .765, .115, .125)));                      // cheek
  r -= .026 * (1 - step(.2, 1, dot(.178, .862, .055, .042, -.7)));                    // eye socket
  r += .03 * (1 - step(.1, 1.1, dot(.176, .86, .034, .026, -.7)));                     // eye
  r += .014 * (1 - step(.3, 1, dot(.165, .905, .06, .018, -.75)));                    // brow
  r -= .024 * (1 - step(.2, 1, dot(.322, .727, .02, .014, .9)));                      // nostril
  r += .01 * (1 - step(.6, 1.2, dot(.31, .72, .05, .05)));
  r -= .02 * (1 - step(.002, .02, Math.min(seg(x, y, [.37, .672], [.3, .683]), seg(x, y, [.3, .683], [.245, .7]))));       // mouth
  r -= .03 * (1 - step(.1, 1, dot(.078, 1.062, .016, .045, .25)));                    // ear
  const [d, s] = along(x, y), mane = 1 - step(.055, .115, d - .01 * Math.sin(s * 44));
  if (y > .3) r += mane * (.02 + .011 * Math.sin(s * 44 + d * 24)) * step(.28, .36, y) * step(0, .03, look(dist, x, y));
  return r;
};
const horse = (x, y, z) => { const h = look(puff, x, y); if (h <= 0) return Math.min(h * 10, -.0001) * 1 - z * z; const t = 1.52 * Math.sqrt(h) * (1 - .1 * step(.6, .8, y)) + .012, w = Math.max(.001, t + relief(x, y) * step(0, .035, look(dist, x, y))); return (w * w - z * z) * step(0, .02, h * 10 + .012); };
const knight = (x, y, z) => -horse(x, y, z) / (Math.abs(z) * 2 + .08);

// ---- The turned pieces with something cut out of them ----
const lathe = (pts, r, y) => { let d = 1e9, inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (!(a[0] === 0 && b[0] === 0)) d = Math.min(d, seg(r, y, a, b)); if ((a[1] > y) !== (b[1] > y) && r < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; } return inside ? -d : d; };
const smooth = p => { const all = curve(p, 7); return all.slice(0, (p.length - 1) * 7 + 1); };
const drop = smooth([[0, .69], [.092, .69], [.118, .73], [.148, .79], [.16, .85], [.152, .91], [.128, .97], [.094, 1.03], [.058, 1.075], [0, 1.1]]);
const bishop = (x, y, z) => { const r = H(x, z); let d = lathe(drop, r, y); const c = Math.cos(.62), s = Math.sin(.62), u = x - .085, v = y - .935, across = u * c + v * s, deep = -u * s + v * c; d = smax(d, -Math.max(Math.abs(across * 1) - .017, -deep - .1), .014); return smin(d, H(x, y - 1.115, z) - .05, .016); };
const rook = (x, y, z) => { const r = H(x, z), a = Math.atan2(z, x), n = Math.PI / 3, w = (((a % n) + n * 1.5) % n - n / 2) * r; let d = smax(smax(r - .238, .64 - y, .03), y - .868, .018); d = smax(d, r - (.17 + (y - .62) * 1.2), .03); d = smax(d, -Math.max(r - .158, .755 - y), .014); return smax(d, -Math.max(Math.abs(w) - .034, .775 - y), .014); };
const queen = (x, y, z) => { const r = H(x, z), a = Math.atan2(z, x), out = .1 + .135 * step(.86, 1.2, y) ** 1.25 + .02 * step(1.05, 1.19, y); let d = smax(smax((r - out) * .9, .87 - y, .01), y - (1.168 + .028 * Math.cos(a * 9)), .016); d = smax(d, -Math.max(r - out + .034, 1.09 - y), .014); d = smax(d, -(H(r - .262, y - 1.225, 0) - .045), .02);
  const dome = lathe([[0, 1.05], [.155, 1.05], [.152, 1.12], [.141, 1.151], [.125, 1.175], [.08, 1.205], [.045, 1.215], [0, 1.22]], r, y); d = smin(d, dome, .014); return smin(d, H(x, y - 1.25, z) - .05, .014); };

function mesh(f, lo, hi, s) {                    // surface nets, then each point is pulled onto the true surface
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), val = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(val.length).fill(-1), P = [], I = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = [0, 0, 0]; let m = 0; const v = q => val[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = v(a), q = v(a | b); if (p < 0 !== q < 0) { const t = p / (p - q); for (let e = 0; e < 3; e++) c[e] += (a >> e & 1) + (b === 1 << e ? t : 0); m++; } }
    if (m) { id[at(i, j, k)] = P.length; P.push([i, j, k].map((g, e) => lo[e] + (g + c[e] / m) * s)); }
  }
  const step3 = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let e = 0; e < 3; e++) {
    const o = at(i, j, k), a = val[o] < 0, b = val[o + step3[e]] < 0; if (a === b) continue; const u = step3[(e + 1) % 3], w = step3[(e + 2) % 3], q = [id[o], id[o - u], id[o - u - w], id[o - w]]; if (q.some(x => x < 0)) continue; if (!a) q.reverse(); I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  const grad = (p, h) => [0, 1, 2].map(e => { const a = p.slice(), b = p.slice(); a[e] += h; b[e] -= h; return (f(...a) - f(...b)) / 2 / h; });
  for (const p of P) for (let t = 0; t < 4; t++) { const g = grad(p, .002), l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1, v = f(...p); for (let e = 0; e < 3; e++) p[e] -= clamp(v * g[e] / l, -s * .3, s * .3); }
  return { P, N: P.map(p => { const g = grad(p, .0035), l = H(...g) || 1; return g.map(v => v / l); }), I };
}
const parts = [mesh(knight, [-.3, .19, -.3], [.42, 1.18, .3], .0145), mesh(bishop, [-.2, .66, -.2], [.2, 1.2, .2], .0125), mesh(rook, [-.27, .6, -.27], [.27, .9, .27], .0145), mesh(queen, [-.29, .84, -.29], [.29, 1.33, .29], .0145)];
// Each part: how many points and corners, then points (16-bit, 1 = 20000), normals (8-bit, padded to 4) and corners (16-bit).
const out = []; for (const { P, N, I } of parts) { const h = Buffer.from(new Uint32Array([P.length, I.length]).buffer), n = new Int8Array(P.length * 4); N.forEach((v, i) => v.forEach((x, e) => { n[i * 4 + e] = Math.round(x * 127); })); const p = new Int16Array(P.length * 4); P.forEach((v, i) => v.forEach((x, e) => { p[i * 4 + e] = Math.round(x * 20000); })); const c = new Uint16Array(I.length + I.length % 2); c.set(I); console.log(P.length, I.length / 3); out.push(h, Buffer.from(p.buffer), Buffer.from(n.buffer), Buffer.from(c.buffer)); }
fs.writeFileSync(new URL('../art/tops.bin', import.meta.url), Buffer.concat(out)); console.log(Buffer.concat(out).length);
