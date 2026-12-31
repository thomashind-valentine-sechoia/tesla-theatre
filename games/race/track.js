// The three circuits, as plain numbers. The engine drives on these samples and world.js builds the scenery round them.
export const STEP = 2;                             // metres between samples
const wrap = (i, n) => ((i % n) + n) % n;
// Each point is x, z, height. Cars run through them in order; the start line is on the first.
// Sections are given as points along the way: mud is hilly and soft; tunnel and bridge are where shorter ways leave and rejoin.
export const TRACKS = {
  coast: { name: 'Coral Coast', line: 'Jungle mud, sea caves and a gorge', half: 7.5, edge: 13.5,
    pts: [[-60, 150, 5], [20, 152, 5], [100, 146, 5], [160, 118, 7], [178, 60, 9], [140, 14, 10], [88, 8, 10], [58, -30, 9], [88, -72, 9], [146, -88, 8], [156, -142, 6], [96, -170, 5], [24, -150, 5], [-22, -108, 7], [-70, -92, 9], [-128, -120, 10], [-182, -92, 10], [-184, -34, 10], [-134, 6, 10], [-126, 52, 9], [-172, 92, 7], [-150, 138, 5]],
    pads: [[.045, -3], [.8, 3]], mud: [11.4, 14.6], tunnel: [4, 9.1], bridge: [16.9, 20.1], boxes: [2.4, 6.6, 10.4, 15.3, 18.6, 21.2] },
  mars: { name: 'Red Planet', line: 'Dust hills, lava tubes and a canyon', half: 8, edge: 14,
    pts: [[0, -170, 6], [80, -168, 6], [156, -140, 9], [186, -76, 13], [164, -16, 10], [172, 48, 6], [150, 112, 7], [88, 138, 10], [28, 118, 9], [-14, 62, 8], [-60, 40, 9], [-104, 66, 10], [-132, 122, 9], [-190, 128, 7], [-222, 66, 8], [-186, 4, 10], [-112, -12, 10], [-96, -62, 9], [-150, -106, 8], [-96, -156, 6]],
    pads: [[.03, 0], [.22, -3], [.68, 0]], mud: [3.2, 6.4], tunnel: [7.9, 12.1], bridge: [14.9, 18.1], boxes: [1.6, 6.9, 10, 13.5, 16.4, 19] },
  neon: { name: 'Neon Nights', line: 'Building sites, subways and a sky bridge', half: 7, edge: 10.5,
    pts: [[-20, 134, 2], [50, 134, 2], [118, 128, 2], [150, 92, 3], [144, 44, 5], [104, 24, 6], [60, 30, 5], [28, 6, 4], [44, -34, 3], [96, -46, 2], [140, -72, 2], [130, -126, 2], [82, -140, 3], [24, -128, 5], [-12, -90, 6], [-44, -60, 6], [-96, -76, 5], [-146, -54, 5], [-148, -2, 5], [-90, 16, 5], [-76, 58, 4], [-128, 90, 3], [-112, 128, 2]],
    pads: [[.04, 2.5], [.72, -2.5]], mud: [11.6, 15], tunnel: [3.9, 10], bridge: [17.9, 21.1], boxes: [2.2, 7.4, 10.8, 16, 19.5, 22] },
};
// The ways through: how wide, how low, and how small a car has to be (its size score) to fit.
export const WAYS = { small: { half: 2.7, edge: 3.5, ceil: 4, need: 4, pull: 0 }, medium: { half: 3.8, edge: 4.8, ceil: 5.4, need: 2, pull: .42 }, bridge: { half: 1.75, edge: 2.25, need: 0, pull: 0 } };

const cache = {};
export function track(id) {
  if (cache[id]) return cache[id];
  const def = TRACKS[id], P = def.pts, n = P.length, fine = [];
  for (let i = 0; i < n; i++) {                    // a smooth closed curve through every point
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => P[wrap(i + k, n)]), gap = (p, q) => Math.max(1e-3, Math.hypot(p[0] - q[0], p[1] - q[1]) ** .5);
    const t0 = 0, t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
    for (let s = 0; s < 80; s++) {
      const t = t1 + (t2 - t1) * s / 80, mix = (p, q, u, v) => p.map((x, k) => (x * (v - t) + q[k] * (t - u)) / (v - u));
      const A = mix(a, b, t0, t1), B = mix(b, c, t1, t2), C = mix(c, d, t2, t3); fine.push(mix(mix(A, B, t0, t2), mix(B, C, t1, t3), t1, t2));
    }
  }
  const T = { id, ...def, main: true }, blurY = [6, 2]; fill(T, fine, true); blur(T.x, 3, 2, true); blur(T.z, 3, 2, true); blur(T.y, ...blurY, true); T.T = T;
  const spot = p => { const [a, b] = [Math.floor(p), Math.ceil(p)].map(q => near(T, ...P[wrap(q, n)])); return Math.round(a + wrap(b - a, T.N) * (p - Math.floor(p))) % T.N; };
  T.mudAt = def.mud.map(spot); T.mud = new Uint8Array(T.N); const [m0, m1] = T.mudAt; for (let i = m0; i <= m1; i++) { T.mud[i] = 1; const u = (i - m0) / (m1 - m0), e = Math.min(1, u * 5, (1 - u) * 5); T.y[i] += e * (1.25 * Math.sin((i - m0) * T.ds / 5.4) + .7 * Math.sin((i - m0) * T.ds / 9.7 + 1)); }
  lines(T, true); T.boosts = def.pads.map(([f, d]) => ({ i: Math.round(f * T.N) % T.N, d }));

  // ---- The shorter ways ----
  T.paths = [T]; T.forks = [];
  for (const [kind, [p, q], list] of [['tunnel', def.tunnel, ['medium', 'small']], ['bridge', def.bridge, ['bridge']]]) {
    const a = spot(p), b = spot(q), mid = (a + Math.round((b - a) / 2)) % T.N, fork = { kind, a, b, ways: [] }; T.forks.push(fork);
    const side = Math.sign(-(T.x[b] - T.x[a]) * T.tz[a] + (T.z[b] - T.z[a]) * T.tx[a] - (-(T.x[mid] - T.x[a]) * T.tz[a] + (T.z[mid] - T.z[a]) * T.tx[a])); fork.side = side;
    for (const k of list) {
      const w = WAYS[k], off = side * (T.half - (k === 'medium' ? w.half * 1.1 : w.half * .8)), end = i => [T.x[i] - T.tz[i] * off, T.z[i] + T.tx[i] * off], A = end(a), B = end(b), chord = Math.hypot(A[0] - B[0], A[1] - B[1]), pts = [], pull = w.pull, C = [(A[0] + B[0]) / 2 * (1 - pull) + T.x[mid] * pull, (A[1] + B[1]) / 2 * (1 - pull) + T.z[mid] * pull], dir = [(B[0] - A[0]) / chord, (B[1] - A[1]) / chord], ta = [T.tx[a], T.tz[a]], tb = [T.tx[b], T.tz[b]];
      const leg = (P0, T0, P1, T1) => { const l = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) * .95; for (let s = 0; s < 120; s++) { const t = s / 120, h = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t]; pts.push([0, 1].map(c => P0[c] * h[0] + T0[c] * l * h[1] + P1[c] * h[2] + T1[c] * l * h[3]).concat(0)); } };
      leg(A, ta, C, dir); leg(C, dir, B, tb); pts.push([...B, 0]); const W = { ...w, id: T.paths.length, kind: k, fork, from: a, to: b, T }; fill(W, pts, false); const M = W.N; W.mud = new Uint8Array(M);
      const ya = T.y[a] + off * T.bank[a], yb = T.y[b] + off * T.bank[b]; for (let i = 0; i < M; i++) { const u = i / (M - 1); W.y[i] = ya + (yb - ya) * u; } lines(W, false);
      for (let i = 0; i < M; i++) { const at = locate(T, W.x[i], W.z[i], undefined), r = Math.abs(at.d) / T.edge, u = i / (M - 1), on = 1 - Math.min(1, Math.max(0, (r - .75) / .5)); W.y[i] = W.y[i] * (1 - on) + height(T, at) * on - (k === 'bridge' ? 2.2 * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (u - .16) / .68)))) : 0); W.join = W.join ?? []; W.join[i] = r < 1; W.bank[i] = on * T.bank[at.i] * (W.tx[i] * T.tx[at.i] + W.tz[i] * T.tz[at.i]); }
      blur(W.y, 2, 2, false); slopes(W, false); fork.ways.push(W); T.paths.push(W);
    }
  }
  // Which stretches run under the hill: only once they've parted from their neighbours.
  const tf = T.forks[0], group = [T, ...tf.ways]; for (const p of group) { p.under = new Uint8Array(p.N); const lo = p.main ? tf.a : 0, hi = p.main ? tf.b : p.N - 1; for (let i = lo; i <= hi; i++) p.under[i] = +group.every(o => { if (o === p) return true; const from = o.main ? tf.a - 20 : 0, to = o.main ? tf.b + 20 : o.N; for (let j = from; j < to; j++) if (Math.hypot(p.x[i] - o.x[wrap(j, o.N)], p.z[i] - o.z[wrap(j, o.N)]) < p.edge + o.edge + 3) return false; return true; });
    let s = -1, best = [0, 0]; for (let i = lo; i <= hi + 1; i++) { if (i <= hi && p.under[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - s > best[1] - best[0]) best = [s, i - 1]; s = -1; } } p.under.fill(0); for (let i = best[0]; i <= best[1]; i++) p.under[i] = 1; p.tunnel = best; } T.ceil = 8.4;
  T.boxes = def.boxes.flatMap(p => { const i = spot(p); return [-.66, 0, .66].map(d => ({ p: 0, i, d: d * T.half })); }); for (const w of T.paths.slice(1)) if (w.kind !== 'bridge') T.boxes.push({ p: w.id, i: Math.round(w.N * .5), d: 0 });
  return cache[id] = T;
}
function near(T, x, z) { let b = 1e9, k = 0; for (let i = 0; i < T.N; i++) { const d = (x - T.x[i]) ** 2 + (z - T.z[i]) ** 2; if (d < b) { b = d; k = i; } } return k; }
function fill(T, fine, loop) {                    // evenly spaced samples along a rough line
  let len = 0; const at = [0], F = fine.length, last = loop ? F : F - 1; for (let i = 0; i < last; i++) { const p = fine[i], q = fine[(i + 1) % F]; len += Math.hypot(p[0] - q[0], p[1] - q[1]); at.push(len); }
  const N = Math.round(len / STEP) + (loop ? 0 : 1), ds = len / (loop ? N : N - 1), arr = () => new Float64Array(N); Object.assign(T, { N, ds, len, x: arr(), z: arr(), y: arr(), tx: arr(), tz: arr(), k: arr(), bank: arr(), slope: arr() });
  for (let i = 0, j = 0; i < N; i++) { const s = Math.min(i * ds, len - 1e-6); while (at[j + 1] < s) j++; const f = (s - at[j]) / (at[j + 1] - at[j]), p = fine[j], q = fine[(j + 1) % F]; T.x[i] = p[0] + (q[0] - p[0]) * f; T.z[i] = p[1] + (q[1] - p[1]) * f; T.y[i] = p[2] + (q[2] - p[2]) * f; }
}
const nb = (i, N, loop) => (loop ? wrap(i, N) : Math.max(0, Math.min(N - 1, i)));
function blur(a, r, times, loop) { const N = a.length; for (let t = 0; t < times; t++) { const b = a.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += b[nb(i + j, N, loop)]; a[i] = s / (2 * r + 1); } } }
function slopes(T, loop) { const N = T.N; for (let i = 0; i < N; i++) { const a = nb(i - 1, N, loop), b = nb(i + 1, N, loop); T.slope[i] = (T.y[b] - T.y[a]) / Math.hypot(T.x[b] - T.x[a], T.z[b] - T.z[a]); } }
function lines(T, loop) {
  const N = T.N; for (let i = 0; i < N; i++) { const a = nb(i - 1, N, loop), b = nb(i + 1, N, loop), dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz); T.tx[i] = dx / l; T.tz[i] = dz / l; } slopes(T, loop);
  for (let i = 0; i < N; i++) { const a = nb(i - 1, N, loop), b = nb(i + 1, N, loop); T.k[i] = (T.tz[b] * T.tx[a] - T.tx[b] * T.tz[a]) / (2 * T.ds); }   // positive bends right
  blur(T.k, 2, 2, loop); if (loop) { for (let i = 0; i < N; i++) T.bank[i] = -Math.max(-.12, Math.min(.12, T.k[i] * 4)); blur(T.bank, 6, 2, true); }
}
// Where a point sits on a path: nearest sample, how far along it, and distance to the right of the middle.
export function locate(P, x, z, hint, reach = 8) {
  let best = 1e9, bi = 0; const from = hint === undefined ? 0 : hint - reach, to = hint === undefined ? P.N : hint + reach + 1;
  for (let j = from; j < to; j++) { const i = P.main ? wrap(j, P.N) : j; if (i < 0 || i >= P.N) continue; const d = (x - P.x[i]) ** 2 + (z - P.z[i]) ** 2; if (d < best) { best = d; bi = i; } }
  const dx = x - P.x[bi], dz = z - P.z[bi]; return { i: bi, f: (dx * P.tx[bi] + dz * P.tz[bi]) / P.ds, d: -dx * P.tz[bi] + dz * P.tx[bi] };
}
export const height = (P, { i, f, d }) => { const j = nb(i + Math.sign(f || 1), P.N, P.main), a = Math.min(1, Math.abs(f)); return (P.y[i] + d * P.bank[i]) * (1 - a) + (P.y[j] + d * P.bank[j]) * a; };
// How far round the lap a spot is, in metres of the main road. Shorter ways count for the whole stretch they skip.
export const progress = (P, i, f = 0) => (P.main ? (i + f) * P.ds : (P.from + (P.to - P.from) * (i + f) / (P.N - 1)) * P.T.ds);
