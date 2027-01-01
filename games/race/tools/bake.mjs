// Sculpts the six curved cars as signed distance fields and writes compact meshes to art/cars.bin. Run: node bake.mjs
import fs from 'node:fs';
const H = Math.hypot, S = Math.abs, smin = (a, b, k) => { const h = Math.max(k - S(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const box = (x, y, z, c, h, r) => { const a = S(x - c[0]) - h[0] + r, b = S(y - c[1]) - h[1] + r, d = S(z - c[2]) - h[2] + r; return H(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; };
const curve = P => z => { const n = P.length, k = P[0][0] < P[n - 1][0] ? 1 : -1; if ((z - P[0][0]) * k <= 0) return P[0][1]; for (let i = 0; i < n - 1; i++) if ((z - P[i + 1][0]) * k <= 0) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)], h = p2[0] - p1[0], t = (z - p1[0]) / h, m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h; return p1[1] * (2 * t ** 3 - 3 * t * t + 1) + m1 * (t ** 3 - 2 * t * t + t) + p2[1] * (3 * t * t - 2 * t ** 3) + m2 * (t ** 3 - t * t); } return P[n - 1][1]; };
const smooth = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const trace = (P, step = .06) => { const c = curve(P), o = [], a = P[0][0], b = P.at(-1)[0], n = Math.max(2, Math.ceil(S(b - a) / step)); for (let i = 0; i <= n; i++) { const z = a + (b - a) * i / n; o.push([z, c(z)]); } return o; };
// Distance to an outline drawn as points, below zero inside. Results are kept, because every slice of the car asks for the same ones.
function outline(P) { const memo = new Map(); return (x, y) => { const k = x * 7919.13 + y; let r = memo.get(k); if (r !== undefined) return r; let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = cl((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; } r = s * Math.sqrt(d); if (memo.size < 4e5) memo.set(k, r); return r; }; }
// Every car in metres, with z forwards and 0 half way between the axles. The proportions were measured from pictures and published sizes.
// h: axle from the middle, wr and wb: front and back wheel, zf/zr: ends, w: half width, low: ground clearance, hood: bonnet line, belt: line under the windows,
// roof: windscreen, roof and back window, cab: half width of the cabin at the belt, glass: back end of the roof glass, win: back end of the side windows
const SHAPES = {
  models: { h: 1.48, wr: .355, zf: 2.435, zr: -2.5, w: .985, low: .17, hood: [[2.37, .64], [2.3, .69], [2.075, .775], [1.835, .845], [1.595, .9], [1.355, .945], [1.1, .975]], belt: [[1.1, .955], [.4, .985], [-.6, 1.01], [-1.6, 1.035], [-2.1, 1.035], [-2.36, 1.04]], roof: [[1.12, .95], [.995, 1.03], [.875, 1.09], [.635, 1.21], [.395, 1.3], [.155, 1.37], [-.085, 1.405], [-.325, 1.43], [-.565, 1.437], [-.925, 1.42], [-1.165, 1.385], [-1.405, 1.33], [-1.645, 1.27], [-1.885, 1.2], [-2.125, 1.11], [-2.3, 1.035]], cab: [.845, .8, .74, .6], glass: -1.93, win: -1.62, lip: [1.055, .75], grille: [.29, .05, .52], vents: 1 },
  model3: { h: 1.4375, wr: .338, zf: 2.28, zr: -2.44, w: .925, low: .16, hood: [[2.235, .62], [2.17, .675], [2.0, .755], [1.7, .85], [1.4, .915], [1.15, .955], [1.0, .97]], belt: [[1.0, .945], [.3, .96], [-.6, .99], [-1.5, 1.025], [-2.0, 1.06], [-2.33, 1.085]], roof: [[1.03, .94], [.9, 1.025], [.7, 1.13], [.4, 1.268], [.1, 1.366], [-.2, 1.424], [-.5, 1.442], [-.8, 1.428], [-1.1, 1.378], [-1.4, 1.298], [-1.7, 1.2], [-1.95, 1.115], [-2.1, 1.05]], cab: [.795, .765, .7, .56], glass: -1.72, win: -1.6, grille: [.265, .03, .56] },
  modely: { h: 1.445, wr: .358, zf: 2.31, zr: -2.47, w: .96, low: .21, hood: [[2.265, .74], [2.2, .79], [2.0, .87], [1.7, .965], [1.4, 1.035], [1.15, 1.08], [1.0, 1.1]], belt: [[1.0, 1.07], [.3, 1.085], [-.6, 1.115], [-1.5, 1.155], [-2.0, 1.19], [-2.36, 1.21]], roof: [[1.03, 1.07], [.9, 1.155], [.7, 1.265], [.4, 1.425], [.1, 1.54], [-.2, 1.605], [-.5, 1.625], [-.8, 1.616], [-1.1, 1.575], [-1.4, 1.503], [-1.7, 1.405], [-1.95, 1.305], [-2.2, 1.18]], cab: [.83, .8, .745, .62], glass: -1.93, win: -1.88, grille: [.31, .055, .6], vents: 1, sill: .1 },
  modelx: { h: 1.4825, wr: .372, zf: 2.43, zr: -2.55, w: .998, low: .22, hood: [[2.38, .755], [2.3, .815], [2.1, .9], [1.8, 1.0], [1.5, 1.065], [1.28, 1.1]], belt: [[1.28, 1.075], [.5, 1.095], [-.6, 1.13], [-1.5, 1.17], [-2.1, 1.2], [-2.42, 1.215]], roof: [[1.31, 1.07], [1.15, 1.16], [.95, 1.262], [.7, 1.38], [.4, 1.505], [.1, 1.605], [-.2, 1.664], [-.5, 1.683], [-.8, 1.675], [-1.1, 1.635], [-1.4, 1.565], [-1.7, 1.465], [-1.95, 1.37], [-2.2, 1.26], [-2.35, 1.18]], cab: [.86, .835, .785, .66], glass: -2.0, win: -2.06, lip: [1.255, .8], grille: [.35, .035, .62], vents: 1, sill: .12, clad: .04 },
  roadster: { h: 1.375, wr: .345, wb: .365, zf: 2.23, zr: -2.2, w: .985, low: .13, hood: [[2.17, .5], [2.08, .56], [1.85, .665], [1.55, .755], [1.25, .81], [1.0, .845]], belt: [[1.0, .82], [.4, .825], [-.4, .845], [-1.0, .875], [-1.6, .9], [-2.1, .915]], roof: [[1.03, .815], [.85, .905], [.6, 1.005], [.3, 1.09], [0, 1.13], [-.3, 1.135], [-.6, 1.105], [-.9, 1.05], [-1.2, .985], [-1.5, .92], [-1.75, .87]], cab: [.77, .72, .6, .42], glass: -1.35, win: -1.08, fender: .055, lip: [.93, .78], grille: [.23, .05, .62], sill: .06, haunch: .02 },
  cybercab: { h: 1.36, wr: .365, wb: .385, zf: 2.1, zr: -2.13, w: .93, low: .16, hood: [[2.06, .655], [1.98, .705], [1.75, .79], [1.45, .875], [1.2, .925], [1.05, .945]], belt: [[1.05, .915], [.3, .925], [-.6, .94], [-1.4, .955], [-2.05, .95]], roof: [[1.08, .91], [.92, 1.0], [.7, 1.105], [.4, 1.228], [.1, 1.32], [-.2, 1.366], [-.5, 1.362], [-.8, 1.32], [-1.1, 1.253], [-1.4, 1.172], [-1.7, 1.085], [-1.95, 1.005], [-2.08, .95]], cab: [.79, .765, .72, .66], glass: -.42, win: -1.5, grille: [.25, .03, .5], sill: .14, flat: 1 },
};
const NOSE = [[0, 0], [.004, .2], [.03, .4], [.11, .61], [.2, .74], [.32, .87], [.46, .955], [.62, .995], [.75, 1]], STERN = [[0, 0], [.003, .4], [.05, .64], [.13, .77], [.25, .87], [.4, .94], [.56, .985], [.7, 1]];
function sculpt(q) {
  const WR = q.wr, WB = q.wb ?? q.wr, belt = curve(q.belt), cowl = q.roof[0][0], end = q.belt.at(-1), [cA, cB, cC, cD] = q.cab, rl = q.roof.at(-1)[0];
  // the lower body from the side, the cabin from the side, and both from above
  const side = outline([[q.zf - .22, q.low], [q.zf - .02, q.low + .1], [q.zf, q.low + .2], [q.zf - .01, q.hood[0][1] - .1], ...trace(q.hood), ...trace(q.belt), [end[0] - .015, end[1] - .1], [q.zr + .05, q.low + .56], [q.zr, q.low + .43], [q.zr + .01, q.low + .28], [q.zr + .22, q.low + .06], [q.zr + .5, q.low]]);
  const roof = outline([...trace(q.roof), [rl, .6], [cowl, .6]]);
  const right = [...NOSE.map(([t, f]) => [f * q.w, q.zf - t]), ...[...STERN].reverse().map(([t, f]) => [f * q.w, q.zr + t])], plan = outline([...right, ...[...right].reverse().map(([x, z]) => [-x, z])]);
  const cr = [[0, cowl + .06], [cA * .5, cowl + .01], [cA * .86, cowl - .13], [cA * .965, cowl - .32], [cA, cowl - .7], [cA, -.35], [cB, -1.0], [cC, -1.55], [cD, rl + .12], [cD * .6, rl]], cabin = outline([...cr, ...[...cr].reverse().map(([x, z]) => [-x, z])]);
  const wall = (ax, y, z) => { const b = belt(cl(z, end[0], cowl)); return cabin(ax, z) + .43 * (y - b); }, lid = (ax, y, z) => roof(z, y + .045 * (ax / .7) ** 2);
  const solid = (ax, y, z) => { const waist = (q.flat ? .015 : .026) * smooth(q.h - .3, q.h - .95, S(z)), tuck = 1.35 * Math.max(0, y - belt(z) + .24) ** 2 + .3 * Math.max(0, .36 - y) + (q.flat ? 0 : .03) * Math.exp(-(((y - q.low - .27) / .14) ** 2)) * smooth(1.0, .45, S(z)) - (q.haunch ?? 0) * smooth(-.6, -1.2, z), bulge = (q.fender ?? .018) * Math.exp(-(((ax - .74) / .17) ** 2)) * Math.max(Math.exp(-(((z - q.h) / .5) ** 2)), .8 * Math.exp(-(((z + q.h) / .55) ** 2)));
    let d = smax(side(z, y > .5 ? y + .03 * (ax / q.w) ** 2 - bulge : y), plan(ax, z) + waist + tuck, .1); 
    if (q.lip) d = smin(d, box(ax, y, z, [0, q.lip[0] - .06 * (ax / q.w) ** 2, end[0] + .06 + .17 * (ax / q.w) ** 2], [q.lip[1], .03, .12], .026), .07); return d; };
  const cab = (ax, y, z) => smax(lid(ax, y, z), wall(ax, y, z), .11), skin = (x, y, z) => { const ax = S(x); return smin(solid(ax, y, z), cab(ax, y, z), .06); };
  const arch = (ax, y, z) => Math.max(Math.min(H(y - WR, z - q.h) - WR, H(y - WB, z + q.h) - WB) - .052, .55 - ax);
  const zone = (x, y, z) => { const ax = S(x), b = belt(cl(z, end[0], cowl)), l = lid(ax, y, z), w = wall(ax, y, z), above = y - b;
    const top = Math.min(-w - .06, above - .012, z - q.glass, cowl + .06 - z), u = cl((-.35 - z) / (-.35 - q.win), 0, 2), pane = Math.min(-l - .062, above - .03, z - q.win, cowl - .24 - z, ((curve(q.roof)(Math.max(z, -.35)) - belt(-.35) - .05) * (1 - u ** 2.6) + .03 - above) * .6), glass = Math.max(top, w > -.05 ? pane : -9);
    const [gy, gt, gx] = q.grille, face = z > q.h + WR + .1;
    const dark = Math.max(q.low + (q.sill ?? .045) - y, face ? Math.min(gt - S(y - gy), gx - ax) : -1, face && q.vents ? Math.min(.035 - S(y - gy - .16), .06 - S(ax - .8)) : -1, z < -q.h - WB ? Math.min(q.low + .22 - y, .68 - ax) : -1);
    const e = .02, g = [skin(ax + e, y, z) - skin(ax - e, y, z), skin(ax, y + e, z) - skin(ax, y - e, z), skin(ax, y, z + e) - skin(ax, y, z - e)], up = g[1] / (H(...g) || 1);
    return [glass, Math.max(arch(ax, y, z), (up - .6) * .8), dark, -1]; };
  const mz = cowl - .42; return { skin, zone, mirror: [cA + .13, belt(mz) + .085, mz] };
}
const EDGES = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);
function net(f, s, ext) {                         // surface nets on the right half; the left is a mirror image
  const lo = [-s * 1.5, .08, -ext], n = [Math.ceil(1.1 / s) + 3, Math.ceil(1.75 / s), Math.ceil(ext * 2 / s) + 1], at = (i, j, k) => i + n[0] * (j + n[1] * k), v = new Float32Array(n[0] * n[1] * n[2]);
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
  const c = sculpt(q), m = net(c.skin, lod ? .12 : .048, 2.7), n = m.P.length / 3, Z = new Int8Array(n * 4); for (let i = 0; i < n; i++) c.zone(...m.P.slice(i * 3, i * 3 + 3)).forEach((v, k) => { Z[i * 4 + k] = Math.round(cl(v / .25, -1, 1) * 127); });
  head.push({ car, lod, v: n, n: m.I.length, p: add(Int16Array.from(m.P, x => Math.round(x * 10000))), m: add(Int8Array.from(m.N, x => Math.round(x * 127))), z: add(Z), i: add(Uint16Array.from(m.I)), mirror: car === 'cybercab' ? null : c.mirror }); console.log(car, lod, n, m.I.length / 3);
}
const j = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4), pad = Buffer.alloc((4 - (j.length % 4)) % 4, 32); len.writeUInt32LE(j.length + pad.length); fs.writeFileSync(new URL('../art/cars.bin', import.meta.url), Buffer.concat([len, j, pad, ...bufs])); console.log(off);
