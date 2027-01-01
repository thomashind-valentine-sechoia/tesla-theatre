// The new Roadster: a sharp wedge made of large, nearly flat faces. Each face is stretched between lines that run from nose to tail,
// measured from Tesla's pictures. Metres, z forwards, 0 half way between the axles. Only the left half is described; the right is its mirror image.
import * as T from '../squirt/vendor/three.js';
import { pile, tube, V } from './shapes.js';
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// A line through points [z, x, y], with z falling. Bends are softened a little.
const line = P => { const at = z => { z = clamp(z, P.at(-1)[0], P[0][0]); let i = 0; while (i < P.length - 2 && z < P[i + 1][0]) i++; const a = P[i], b = P[i + 1], t = (a[0] - z) / (a[0] - b[0]); return [mix(a[1], b[1], t), mix(a[2], b[2], t)]; }; return (z, soft = .07) => { const a = at(z), b = at(z + soft), c = at(z - soft); return [(a[0] * 2 + b[0] + c[0]) / 4, (a[1] * 2 + b[1] + c[1]) / 4, z]; }; };
const F = 1.4125, RF = .362, RR = .395, WF = .345, WR = .372;
const HOOD = line([[2.12, .68, .435], [1.7, .6, .615], [1.25, .47, .79]]);                                                   // where the flat bonnet meets the wing
const EDGE = line([[2.12, .69, .43], [1.95, .83, .505], [1.75, .915, .615], [1.58, .96, .69], [1.42, .985, .732], [1.15, .995, .752], [.7, .985, .768], [0, .972, .787], [-.8, .978, .815], [-1.4, .985, .85], [-2.08, .965, .868]]);   // the shoulder
const SILL = line([[1.25, .8, .79], [1.1, .815, .795], [.5, .83, .825], [-.3, .825, .87], [-.85, .78, .9], [-1.2, .68, .9], [-1.7, .52, .885], [-2.08, .43, .868]]);                        // under the side windows
const RAIL = line([[1.16, .8, .792], [.9, .72, .885], [.55, .615, 1.01], [.25, .545, 1.085], [0, .515, 1.118], [-.4, .505, 1.108], [-.8, .48, 1.065], [-1.2, .41, .995], [-1.7, .3, .915], [-2.08, .27, .872]]);   // edge of the glass roof
const DARK = '#101214', GLASS = '#1b110b', WHITE = '#ffffff';
export function roadster(fine = 1) {
  const p = pile(), g = pile(), l = pile();
  // A face: at(u, v) gives each point, and it is smoothed within itself but creased where it meets the next one.
  const face = (to, color, nu, nv, at, mirror = true) => {
    nu = Math.max(1, Math.round(nu * fine)); nv = Math.max(1, Math.round(nv * fine)); const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(...at(i / nu, j / nv));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, b + 1, a, b + 1, a + 1); }
    const s = new T.BufferGeometry(); s.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); s.setIndex(I); s.computeVertexNormals(); const N = s.attributes.normal.array, m = Math.floor(nu / 2) * (nv + 1) + Math.floor(nv / 2);
    if (N[m * 3] * P[m * 3] + N[m * 3 + 1] * (P[m * 3 + 1] - .5) * 2 + N[m * 3 + 2] * P[m * 3 + 2] * .4 < 0) { for (let k = 0; k < N.length; k++) N[k] *= -1; for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; }
    to.raw(P, N, I, color, mirror);
  }, between = (A, B, z0, z1, o = 0) => (u, v) => { const z = mix(z0, z1, u), a = A(z), b = B(z); return [mix(a[0], b[0], v) + o, mix(a[1], b[1], v) + o, z]; };
  const nose = x => 2.23 - .235 * x * x, front = x => 1.25 + .05 * (1 - (x / .47) ** 2);        // the nose and the foot of the windscreen both bow forwards in the middle
  // bonnet, wings, roof
  face(p, WHITE, 10, 8, (u, v) => { const z = mix(2.12, 1.25, u), e = HOOD(z, 0), x = e[0] * v; return [x, e[1] + (1 - v * v) * mix(.02, .018, u), z + mix(nose(x) - 2.12, front(x) - 1.25, u)]; });
  face(p, WHITE, 14, 4, between(HOOD, EDGE, 2.12, 1.25));
  face(p, WHITE, 2, 4, (u, v) => { const a = [mix(.47, .8, u), .79, mix(1.25, 1.16, u)], b = EDGE(mix(1.25, 1.16, u)); return a.map((k, i) => mix(k, b[i], v)); });
  face(p, WHITE, 34, 4, between(SILL, EDGE, 1.16, -2.08));
  face(p, WHITE, 34, 3, between(SILL, RAIL, 1.15, -2.08));
  const top = z => { const r = RAIL(z); return [r[0] - .028, r[1] + .004]; };
  face(g, GLASS, 30, 8, (u, v) => { const z = mix(1.16, -1.66, u), [x, y] = top(z), c = (1 - v ** 4) * .028; return [x * v, y + c * Math.min(1, u * 8), z + (1 - Math.min(1, u * 3)) * (v < .59 ? front(x * v) - 1.16 : mix(.09, 0, (v - .59) / .41))]; });
  face(p, WHITE, 30, 1, (u, v) => { const z = mix(1.155, -2.08, u), r = RAIL(z), t = top(z); return [mix(t[0], r[0], v), mix(t[1] + .006, r[1], v), z]; });
  face(p, WHITE, 4, 3, (u, v) => { const z = mix(-1.655, -2.08, u), [x, y] = top(z); return [x * v, y + (1 - v * v) * .02 * (1 - u), z]; });
  // side windows, in two panes
  const pane = (a0, a1, b0, b1) => face(g, GLASS, 12, 3, (u, v) => { const z = mix(mix(a0, b0, v), mix(a1, b1, v), u), s = SILL(z), r = RAIL(z), t = mix(.09, .86, v); return [mix(s[0], r[0], t) + .006, mix(s[1], r[1], t) + .004, z]; });
  pane(1.0, -.3, .93, -.42); pane(-.34, -.82, -.46, -1.03);
  // sides, cut round the wheels, with the black sill below
  const sill = z => (z > F ? .225 : z > .9 ? .235 : z > -.45 ? mix(.235, .3, (.9 - z) / 1.35) : z > -1 ? mix(.3, .46, (-.45 - z) / .55) : .5), cut = (z, c, r, R) => { const d = Math.abs(z - c); return d < R ? r + Math.sqrt(R * R - d * d) : 0; }, foot = z => Math.max(sill(z), cut(z, F, WF, RF), cut(z, -F, WR, RR));
  const stops = [2.12]; for (const [a, b, n] of [[2.12, F + RF, 8], [F + RF - .0005, F - RF + .0005, 26], [F - RF, -F + RR, 30], [-F + RR - .0005, -F - RR + .0005, 26], [-F - RR, -2.08, 6]]) for (let i = 1; i <= Math.round(n * fine); i++) stops.push(mix(a, b, i / Math.round(n * fine)));
  const n = stops.length - 1, flank = (z, y) => { const e = EDGE(z), t = clamp((e[1] - y) / .5, 0, 1); return [e[0] + .012 * Math.sin(t * Math.PI) - .02 * t * t, y, z]; };
  const keep = fine; fine = 1; face(p, WHITE, n, keep < 1 ? 2 : 5, (u, v) => { const z = stops[Math.round(u * n)]; return flank(z, mix(EDGE(z)[1], foot(z), v)); }); fine = keep;
  const skirt = (a, b, lo) => face(g, DARK, 14, 1, (u, v) => { const z = mix(a, b, u), q = flank(z, foot(z)); return v ? [q[0] + .012, lo, z] : [q[0] + .004, q[1], z]; }); skirt(F - RF, -F + RR, .11); skirt(-F - RR, -2.06, .24); skirt(2.1, F + RF, .13);
  for (const [z, c, r, R] of [[F, F, WF, RF], [-F, -F, WR, RR]]) face(g, '#060707', 20, 1, (u, v) => { const a = u * Math.PI, k = z + Math.cos(a) * R, y = r + Math.sin(a) * R; return [v ? .6 : flank(k, y)[0], y - v * .07, k]; });
  g.quad('#020202', [-.6, .12, -2], [.6, .12, -2], [.6, .12, 2], [-.6, .12, 2]); for (const z of [F, -F]) g.add(tube(.24, .24, 1.2, 24), '#020202', 0, .36, z, { rz: Math.PI / 2 });
  // nose: a dark mouth under a thin line of light, and a splitter
  const mouth = (c, to, y0, y1, o, w = .69) => face(to, c, 1, 8, (u, v) => [w * v, mix(y0, y1, u), nose(w * v) + o]); mouth('#08090a', g, .2, .445, -.07); mouth(DARK, g, .2, .25, -.01); mouth(WHITE, l, .418, .43, .004); mouth(DARK, g, .405, .44, -.002); mouth(DARK, g, .13, .19, .03, .78); face(g, DARK, 1, 8, (u, v) => [.78 * v, .19, nose(.78 * v) + mix(-.1, .03, u)]);
  // slim headlights beside the bonnet, and the dark slot behind each front wheel
  const on = (to, c, a, o) => { const q = a.map(([z, t]) => { const h = HOOD(z), e = EDGE(z); return [mix(h[0], e[0], t), mix(h[1], e[1], t) + o, z]; }); to.quad(c, q[0], q[1], q[2], q[3]); to.quad(c, ...q.map(([x, y, z]) => [-x, y, z]).reverse()); };
  on(g, DARK, [[2.07, .06], [1.985, .9], [1.93, .78], [1.92, .06]], .008); on(l, WHITE, [[2.05, .1], [1.99, .8], [1.95, .78], [1.97, .1]], .012);
  const slot = (z0, z1, y, h, c, o) => { for (const s of [1, -1]) { const q = [[z0, y], [z1, y], [z1 + .05, y + h], [z0, y + h]].map(([z, k]) => { const f = flank(z, k); return [(f[0] + o) * s, k, z]; }); g.quad(c, ...(s > 0 ? q : q.reverse())); } }; slot(1.0, .72, .625, .035, '#050606', .006);
  for (const [a, b] of [[.62, .8], [-.45, -.4]]) for (const s of [1, -1]) for (let k = 0; k < 8; k++) { const at = t => { const z = mix(b, a, t); return flank(z, mix(EDGE(z)[1], sill(z), t)); }, A = at(k / 8), B = at((k + 1) / 8), q = [[A, -.005], [B, -.005], [B, .005], [A, .005]].map(([[x, y, z], o]) => [(x + .003) * s, y, z + o]); g.quad('#3a3e42', ...(s > 0 ? q : q.reverse())); }
  // tail: one red line in a dark recess, a white lip with the plate, then four gold nozzles
  const back = (to, c, w, y0, y1, z0, z1, w1 = w) => to.quad(c, [w, y0, z0], [-w, y0, z0], [-w1, y1, z1], [w1, y1, z1]); back(g, DARK, .955, .7, .868, -2.05, -2.081, .965); back(l, '#ff1408', .93, .772, .797, -2.073, -2.078); back(p, WHITE, .66, .6, .7, -1.99, -2.06, .955); back(g, DARK, .95, .24, .7, -1.98, -2.03, .955); back(g, '#0a0b0c', .62, .2, .33, -2.07, -2.07); back(g, '#0a0b0c', .62, .33, .47, -2.07, -1.99);
  back(g, '#aeb3b7', .15, .575, .69, -2.075, -2.085); for (const x of [-.45, -.15, .15, .45]) g.add(tube(.066, .056, .07, 18), '#b98a3a', x, .385, -2.065, { rx: Math.PI / 2 }).add(tube(.05, .05, .074, 18), '#1a1206', x, .385, -2.067, { rx: Math.PI / 2 });
  for (const s of [1, -1]) g.add(new T.BoxGeometry(.03, .2, .3), DARK, s * .6, .2, -1.98);
  return [p, g, l].map(k => k.geo());
}
