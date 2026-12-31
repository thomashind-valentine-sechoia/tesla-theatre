// Sculpts the four pieces, the snakes' heads and the scenery as signed distance fields, and writes compact meshes to art/models.bin.
import fs from 'node:fs';
const H = Math.hypot, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx), b = (y - cy), c = (z - cz), k0 = H(a / rx, b / ry, c / rz), k1 = H(a / rx / rx, b / ry / ry, c / rz / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb) => { const p = [x - a[0], y - a[1], z - a[2]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const h = Math.max(0, Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return H(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - (ra + (rb - ra) * h); };

const box = (x, y, z, c, h, r) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r; return H(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; };
const S = Math.abs;
// Every piece faces +z and is cut into parts, each sculpted around its own joint: head at the neck, arm at the shoulder, leg at the hip.
// Arms and legs are the ones on the +x side; the game mirrors them.
const parts_ = {
  monkey: {
    head: (x, y, z) => { const ax = S(x); let d = ell(x, y, z, 0, .5, 0, .45, .44, .41); d = smin(d, ell(ax, y, z, .49, .5, -.02, .17, .19, .075), .06); return smin(d, cap(x, y, z, [0, .88, .02], [.06, 1.04, .12], .09, .025), .1); },
    face: (x, y, z) => { const ax = S(x); let d = ell(ax, y, z, .15, .58, .27, .195, .21, .165); d = smin(d, ell(x, y, z, 0, .32, .3, .27, .19, .22), .1); return Math.min(d, ell(ax, y, z, .5, .5, .035, .11, .13, .045)); },
    body: (x, y, z) => ell(x, y, z, 0, .28, -.02, .29, .36, .25),
    belly: (x, y, z) => ell(x, y, z, 0, .25, .09, .215, .27, .175),
    arm: (x, y, z) => cap(x, y, z, [0, 0, 0], [.1, -.4, .03], .1, .08),
    hand: (x, y, z) => smin(ell(x, y, z, .115, -.49, .04, .095, .11, .1), cap(x, y, z, [.06, -.45, .1], [.03, -.52, .14], .035, .03), .04),
    leg: (x, y, z) => cap(x, y, z, [0, .02, 0], [.02, -.36, .01], .135, .1),
    foot: (x, y, z) => smax(ell(x, y, z, .03, -.46, .08, .125, .1, .2), -y - .54, .03),
  },
  dog: {
    head: (x, y, z) => { let d = ell(x, y, z, 0, .52, 0, .43, .42, .39); return smin(d, ell(x, y, z, 0, .33, .25, .25, .2, .25), .12); },
    face: (x, y, z) => { const ax = S(x); let d = ell(ax, y, z, .085, .345, .4, .155, .135, .19); d = smin(d, ell(x, y, z, 0, .25, .34, .15, .1, .18), .05); return smin(d, ell(x, y, z, 0, .68, .26, .085, .27, .15), .12); },
    patch: (x, y, z) => ell(x, y, z, .19, .61, .26, .165, .185, .135),
    ear: (x, y, z) => { const u = ell(x, y, z, .46, .5, -.01, .1, .31, .19); return smin(u, cap(x, y, z, [.24, .85, -.04], [.42, .74, -.02], .06, .09), .1); },
    body: (x, y, z) => ell(x, y, z, 0, .28, -.02, .28, .36, .25),
    belly: (x, y, z) => ell(x, y, z, 0, .3, .1, .19, .3, .17),
    arm: (x, y, z) => cap(x, y, z, [0, 0, 0], [.09, -.36, .03], .11, .085),
    hand: (x, y, z) => ell(x, y, z, .1, -.45, .05, .11, .11, .12) + .012 * Math.max(0, Math.cos((x - .1) * 60)) * (z > .08 ? 1 : 0),
    leg: (x, y, z) => cap(x, y, z, [0, .02, 0], [.02, -.34, .01], .14, .11),
    foot: (x, y, z) => smax(ell(x, y, z, .025, -.45, .07, .135, .11, .19), -y - .54, .03),
  },
  robot: {
    head: (x, y, z) => { let d = smin(ell(x, y, z, 0, .52, -.02, .34, .4, .35), ell(x, y, z, 0, .36, .0, .29, .28, .3), .1); return smin(d, box(S(x), y, z, [.33, .47, -.03], [.035, .1, .09], .03), .03); },
    face: (x, y, z) => { const d = smin(ell(x, y, z, 0, .52, .025, .315, .37, .345), ell(x, y, z, 0, .36, .04, .262, .25, .3), .1); return smax(d, .09 - z + .5 * S(x) * S(x), .04); },
    dark: (x, y, z) => { let d = cap(x, y, z, [0, -.02, 0], [0, .14, 0], .13, .12); return d; },
    body: (x, y, z) => { const t = 1 - .22 * (.5 - y); let d = box(x / t, y, z, [0, .39, 0], [.31, .2, .19], .11); d = smax(d, -(S(y - .26 - .5 * S(x)) - .012), .02); return Math.min(d, box(x, y, z, [0, -.02, 0], [.2, .1, .15], .08)); },
    waist: (x, y, z) => Math.min(box(x, y, z, [0, .19, 0], [.18, .2, .13], .09), ell(S(x), y, z, .31, .5, 0, .1, .1, .1)),
    arm: (x, y, z) => Math.min(box(x, y, z, [.05, -.1, 0], [.078, .15, .085], .055), box(x, y, z, [.09, -.36, .02], [.07, .115, .075], .05)),
    hand: (x, y, z) => { let d = cap(x, y, z, [.02, .02, 0], [.09, -.42, .02], .055, .05); d = smin(d, box(x, y, z, [.1, -.52, .035], [.05, .065, .06], .035), .03); return smin(d, cap(x, y, z, [.06, -.5, .08], [.05, -.57, .11], .025, .022), .02); },
    leg: (x, y, z) => Math.min(box(x, y, z, [.0, -.1, 0], [.105, .13, .11], .07), box(x, y, z, [.02, -.33, 0], [.092, .105, .1], .06)),
    foot: (x, y, z) => { let d = cap(x, y, z, [0, .04, 0], [.02, -.42, 0], .07, .06); return smin(d, box(x, y, z, [.03, -.485, .06], [.105, .055, .175], .045), .05); },
  },
  hog: {
    head: (x, y, z) => { let d = ell(x, y, z, 0, .47, .05, .37, .37, .35); d = smin(d, cap(x, y, z, [0, .37, .3], [0, .42, .55], .17, .06), .14); return smin(d, ell(S(x), y, z, .28, .8, .13, .1, .11, .055), .04); },
    shell: (x, y, z) => ell(x, y, z, 0, .52, -.07, .43, .43, .37),
    shades: (x, y, z) => { const h = smin(ell(x, y, z, 0, .47, .05, .37, .37, .35), cap(x, y, z, [0, .37, .3], [0, .42, .55], .17, .06), .14), ax = S(x), lo = .5 - .11 * Math.max(0, 1 - S(ax - .19) / .17) , hi = .665 + .03 * ax * 3; return smax(smax(Math.max(h - .06, -h - .02), Math.max(lo - y, y - hi), .015), .06 - z, .02); },
    bar: (x, y, z) => { const h = smin(ell(x, y, z, 0, .47, .05, .37, .37, .35), cap(x, y, z, [0, .37, .3], [0, .42, .55], .17, .06), .14); return Math.max(h - .074, -h + .03, S(y - .635 - .09 * S(x)) - .013, .13 - z); },
    back: (x, y, z) => ell(x, y, z, 0, .3, -.09, .3, .36, .25),
    body: (x, y, z) => ell(x, y, z, 0, .27, .05, .26, .34, .24),
    arm: (x, y, z) => smin(cap(x, y, z, [0, 0, 0], [.1, -.34, .04], .085, .07), ell(x, y, z, .11, -.43, .06, .085, .09, .09), .05),
    leg: (x, y, z) => cap(x, y, z, [0, .02, 0], [.02, -.36, .01], .12, .09),
    foot: (x, y, z) => smax(ell(x, y, z, .03, -.45, .08, .12, .1, .19), -y - .54, .03),
  },
};
const snake = (x, y, z) => { const ax = S(x); let d = ell(x, y, z, 0, .02, .16, .3, .19, .34); d = smin(d, ell(x, y, z, 0, -.02, .42, .22, .12, .2), .14); d = smin(d, cap(x, y, z, [0, 0, -.2], [0, 0, .1], .17, .2), .15); d = smin(d, ell(ax, y, z, .15, .17, .24, .1, .1, .11), .05); d = smax(d, -(S(y + .055 + .12 * ax * ax * 3 - .03) - .008 - (z < .1 ? -1 : 0)), .02); return d; };
const rock = (x, y, z) => ell(x, y, z, 0, 0, 0, 1, .7, .8) + .1 * Math.sin(x * 3 + 1) * Math.sin(y * 4) * Math.sin(z * 3.4 + 2) + .04 * Math.sin(x * 9) * Math.sin(z * 8 + y * 5);
const cloud = (x, y, z) => { let d = 9; for (const [a, b, c, r] of [[0, .1, 0, .85], [.95, -.1, .1, .62], [-.95, -.08, 0, .66], [.45, .35, -.2, .55], [-.5, .42, .1, .5], [1.6, -.25, 0, .36], [-1.6, -.24, .1, .38]]) d = smin(d, H(x - a, y - b, z - c) - r, .25); return smax(d, -y - .45, .2); };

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

const span = { head: [[-.8, -.12, -.6], [.8, 1.2, .8]], face: 0, patch: 0, ear: 0, shell: 0, shades: 0, bar: 0, dark: 0, body: [[-.6, -.3, -.5], [.6, .9, .5]], belly: 1, waist: 1, back: 1, arm: [[-.3, -.75, -.3], [.4, .25, .35]], hand: 2, leg: [[-.3, -.7, -.3], [.35, .3, .45]], foot: 3 };
const spans = [span.head, span.body, span.arm, span.leg], fine = { bar: .014, shades: .02 };
for (const [who, p] of Object.entries(parts_)) for (const [k, f] of Object.entries(p)) { const [lo, hi] = Array.isArray(span[k]) ? span[k] : spans[span[k]]; add(who + '.' + k, net(f, lo, hi, fine[k] ?? (who === 'robot' ? .026 : .034)), 2); }
add('snake', net(snake, [-.5, -.35, -.5], [.5, .45, .8], .032), 2);
add('rock', net(rock, [-1.3, -1, -1.1], [1.3, 1, 1.1], .13), 2);
add('cloud', net(cloud, [-2.2, -.7, -1.2], [2.2, 1.2, 1.2], .12), 5);
let head = Buffer.from(JSON.stringify(out)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
fs.writeFileSync(new URL('../art/models.bin', import.meta.url), Buffer.concat([len, head, ...parts])); console.log('bytes', 4 + head.length + off);
