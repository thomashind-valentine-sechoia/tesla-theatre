// The seven cars and their wheels. Five are sculpted in tools/bake.mjs. The Cybertruck is flat steel panels, so it is made here, and the Roadster is in roadster.js.
import * as T from '../squirt/vendor/three.js';
import { pile, box, tube, V } from './shapes.js';
import { roadster } from './roadster.js';
import { PAINTS, ONLY } from './engine.js';
export { PAINTS, ONLY };
const TINT = { ...Object.fromEntries(Object.entries(PAINTS).map(([k, v]) => [k, v[1]])), gold: '#c9a266', steel: '#a7acb1' }, METAL = { silver: .75, grey: .6, blue: .45, red: .35, gold: .6 };
// Real sizes in metres. z: axle from the middle, x: middle of the tyre, r and rb: front and back wheel, back: how far the tail reaches, wheel: which design
const SIZE = .93, AXLE = { cybertruck: [1.81, .885, .44, .44, 2.98, 'truck'], model3: [1.4375, .79, .338, .338, 2.44, 'multi'], models: [1.48, .85, .355, .355, 2.5, 'star'], modelx: [1.4825, .855, .372, .372, 2.55, 'star'], modely: [1.445, .82, .358, .358, 2.47, 'multi'], roadster: [1.4125, .865, .345, .372, 2.1, 'blade'], cybercab: [1.36, .785, .365, .385, 2.13, 'disc'] };
export const FRAME = Object.fromEntries(Object.entries(AXLE).map(([k, [z, x, r, rb, back, wheel]]) => [k, { z, x, r, rb, back, wheel, size: SIZE }]));
const GLASS = '#07090c', DARK = '#17191b', LAMP = '#ffffff', TAIL = '#ff1408';

function truck() {
  const p = pile(), g = pile(), l = pile(), steel = '#ffffff';
  // Each side is a set of corners, mirrored; w is how wide the car is at a point.
  const both = (pl, c, ...a) => { for (const s of [1, -1]) { const q = a.map(([x, y, z]) => [x * s, y, z]); if (s < 0) q.reverse(); for (let i = 1; i < q.length - 1; i++) pl.quad(c, q[0], q[i], q[i + 1]); } }, across = (pl, c, ...a) => { for (let i = 1; i < a.length - 1; i++) pl.quad(c, a[0], a[i], a[i + 1]); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), PEAK = [.735, 1.78, .24], NOSE = [.9, 1.035, 2.4], TAIL_ = [.925, 1.35, -2.95], c0 = [.915, 1.03, 2.4], c1 = [.985, 1.3, .24], c2 = [.945, 1.345, -2.95];      // roof edge, and the crease along the side
  const crease = z => (z > .24 ? mix(c1, c0, (z - .24) / 2.16) : mix(c1, c2, (.24 - z) / 3.19)), edge = z => (z > .24 ? mix(PEAK, NOSE, (z - .24) / 2.16) : mix(PEAK, TAIL_, (.24 - z) / 3.19)), LOW = .42, foot = z => [z > 1.9 ? .93 - (z - 1.9) * .05 : z < -2 ? .955 - (-2 - z) * .02 : .955, LOW, z];
  // steel: the lower side, cut round the wheels, then the slope above the crease
  const F = AXLE.cybertruck[0], cut = c => [[c - .6, LOW], [c - .31, 1.0], [c + .29, 1.0], [c + .56, LOW]], low = [[-2.95, .7], [-2.41, .7], [-2.41, LOW], ...cut(-F), [.24, LOW], ...cut(F), [2.4, LOW]];
  for (let i = 0; i < low.length - 1; i++) { const [a, b] = [low[i], low[i + 1]]; if (b[0] - a[0] < .015) continue; const w = (z, y) => { const f = foot(z), c = crease(z), t = (y - LOW) / (c[1] - LOW); return [f[0] + (c[0] - f[0]) * Math.min(1, t * 1.6), y, z]; }; both(p, steel, w(...a), crease(a[0]), crease(b[0]), w(...b)); }
  const Z = [2.4, 2.05, 1.72, 1.35, 1, .6, .24, .06, -.03, -.4, -.86, -1.05, -1.6, -2.3, -2.95]; for (let i = 0; i < Z.length - 1; i++) both(p, steel, crease(Z[i + 1]), edge(Z[i + 1]), edge(Z[i]), crease(Z[i]));
  // side windows and the trim round them, a touch proud of the steel
  const slope = (z, t, o) => { const a = crease(z), b = edge(z), q = mix(a, b, t); return [q[0] + o, q[1] + o * .5, q[2]]; }; const pane = (c, o, lo, hi, ...z) => { for (let i = 0; i < z.length - 1; i++) both(g, c, slope(z[i + 1], lo, o), slope(z[i + 1], hi(z[i + 1]), o), slope(z[i], hi(z[i]), o), slope(z[i], lo, o)); }, top_ = z => (z > .24 ? .9 - (z - .24) * .14 : .9); pane(DARK, .004, .04, top_, 2.05, 1.72, 1.35, 1, .6, .24, .06, -.03, -.4, -.86, -1.05); pane(GLASS, .009, .12, z => top_(z) - .07 - Math.max(0, z - .24) * .08, 1.72, 1.35, 1, .6, .24, .06); pane(GLASS, .009, .12, z => .83, -.03, -.4, -.86);
  // front: three flat faces, with the light across the top of them
  const f = [[.915, 2.4], [.55, 2.62], [0, 2.69]], face = (pl, c, y0, y1, o, k = 0) => { for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const [a, b] = [f[i], f[i + 1]], n = 1 + o, q = [[a[0] * s * n, y0, a[1] + o + k], [a[0] * s * n, y1, a[1] + o], [b[0] * s * n, y1, b[1] + o], [b[0] * s * n, y0, b[1] + o + k]]; pl.quad(c, ...(s > 0 ? q.reverse() : q)); } };
  face(p, steel, .66, 1.035, 0); face(g, DARK, .965, 1.04, .004); face(l, LAMP, .985, 1.018, .01); face(g, DARK, .3, .66, .015, .02); face(g, '#050607', .42, .53, .04); for (const s of [1, -1]) { const q = [[.86 * s, .615, 2.47], [.86 * s, .645, 2.47], [.56 * s, .645, 2.65], [.56 * s, .615, 2.65]]; l.quad(LAMP, ...(s > 0 ? q.reverse() : q)); }
  const hood = z => 1.035 + (2.4 - z) / 2.16 * .745, at = (x, z, o = 0) => [x, hood(z) + o, z]; across(p, steel, [-.9, 1.035, 2.4], [-.55, 1.035, 2.62], [0, 1.035, 2.69], [.55, 1.035, 2.62], [.9, 1.035, 2.4], [.865, hood(1.96), 1.96], [-.865, hood(1.96), 1.96]);
  // windscreen, glass roof and bed cover
  across(p, steel, at(-.865, 1.96), at(.865, 1.96), PEAK, [-PEAK[0], PEAK[1], PEAK[2]]); across(g, GLASS, at(-.8, 1.93, .008), at(.8, 1.93, .008), at(.69, .26, .008), at(-.69, .26, .008));
  const top = (z, x, o) => [x * edge(z)[0], edge(z)[1] + o, z]; across(p, steel, top(.24, -1, 0), top(.24, 1, 0), top(-2.95, 1, 0), top(-2.95, -1, 0)); across(g, GLASS, top(.22, -.93, .008), top(.22, .93, .008), top(-1.05, .92, .008), top(-1.05, -.92, .008)); across(g, DARK, top(-1.08, -.92, .008), top(-1.08, .92, .008), top(-2.92, .94, .008), top(-2.92, -.94, .008)); for (let z = -1.3; z > -2.85; z -= .13) across(g, '#0b0c0d', top(z, -.9, .012), top(z, .9, .012), top(z - .018, .9, .012), top(z - .018, -.9, .012));
  // back: tailgate, dark strip with the red line, bumper
  const back = (pl, c, y0, y1, w, o) => pl.quad(c, [w, y0, -2.95 - o], [-w, y0, -2.95 - o], [-w, y1, -2.95 - o], [w, y1, -2.95 - o]); back(p, steel, .68, 1.35, .945, 0); back(g, DARK, 1.215, 1.345, .945, .006); back(l, TAIL, 1.285, 1.315, .92, .012); back(g, DARK, .3, .7, .955, .05); g.quad(DARK, [.93, .7, -3], [-.93, .7, -3], [-.93, .7, -2.9], [.93, .7, -2.9]); for (const s of [1, -1]) l.quad(TAIL, ...(q => (s > 0 ? q : q.reverse()))([[.86 * s, .62, -3.008], [.6 * s, .62, -3.008], [.6 * s, .66, -3.008], [.86 * s, .66, -3.008]]));
  both(g, DARK, [.955, .3, -2.98], [.955, .7, -3.0], [.965, .7, -2.4], [.965, .3, -2.36]); both(g, DARK, [.965, .3, 2.3], [.965, .66, 2.36], [.93, .66, 2.42], [.93, .3, 2.44]);
  // sills, and the angular arches that stand out over the wheels
  both(g, DARK, [.985, .27, -1.2], [.975, .45, -1.2], [.975, .45, 1.22], [.985, .27, 1.22]); for (const c of [-F, F]) { const A = [[c - .66, .27], [c - .33, 1.0], [c + .31, 1.0], [c + .62, .27]], B = [[c - .56, .27], [c - .27, .9], [c + .25, .9], [c + .52, .27]], x = 1.02; for (let i = 0; i < 3; i++) { const [a, b, d, e] = [A[i], A[i + 1], B[i + 1], B[i]], at3 = (q, w) => [w, q[1], q[0]]; both(g, DARK, at3(e, x), at3(a, x), at3(b, x), at3(d, x)); both(g, '#0d0e0f', at3(a, x), at3(a, .93), at3(b, .93), at3(b, x)); both(g, '#060707', at3(d, x), at3(d, .5), at3(e, .5), at3(e, x)); } both(g, '#050606', [.5, .27, c - .56], [.5, .9, c - .27], [.5, .9, c + .25], [.5, .27, c + .52]); }
  g.quad('#08090a', [-.93, .28, -2.9], [.93, .28, -2.9], [.93, .28, 2.4], [-.93, .28, 2.4]);
  // door seams and mirrors
  for (const z of [1.12, .02, -1.02]) { const a = foot(z), c = crease(z); both(g, '#2a2d30', [a[0] + .004, .45, z - .006], [c[0] + .004, c[1], z - .006], [c[0] + .004, c[1], z + .006], [a[0] + .004, .45, z + .006]); }
  for (const s of [1, -1]) g.add(box(.2, .15, .1), DARK, s * 1.1, 1.32, 1.02, { ry: s * .25 }).add(box(.16, .035, .06), DARK, s * .99, 1.26, 1.0); return [p, g, l];
}
// Every wheel is made .43 in radius and shrunk to fit its car.
function wheels(kind) {
  const t = pile(), r = .43, chunky = kind === 'truck', in_ = chunky ? .285 : .325, h = chunky ? .16 : .15, pts = [[in_, -h + .02], [r - .05, -h], [r - .012, -h + .035], [r, -.08], [r, .08], [r - .012, h - .035], [r - .05, h], [in_, h - .02]].map(p => new T.Vector2(...p)); t.add(new T.LatheGeometry(pts, 32), '#141517', 0, 0, 0, { rz: -Math.PI / 2 });
  const dish = (P, c) => { for (const s of [1, -1]) t.add(new T.LatheGeometry(P.map(p => new T.Vector2(...p)), 36), c, 0, 0, 0, { rz: -s * Math.PI / 2 }); };
  if (chunky) for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2; for (const s of [1, -1]) t.add(box(.1, .022, .05), '#0e0f10', s * .1, Math.cos(a) * r, Math.sin(a) * r, { rx: a }); }
  if (kind === 'disc') { dish([[.385, .1], [.37, .15], [.35, .158], [.345, .15], [.335, .158], [.12, .172], [.05, .172], [.045, .165], [0, .165]], '#b8935a'); return t.geo(); }
  t.add(tube(in_ + .005, in_ + .005, .22, 32, true), '#4a4e52', 0, 0, 0, { rz: Math.PI / 2 }); t.add(tube(in_, in_, .05, 32), '#0d0e10', 0, 0, 0, { rz: Math.PI / 2 }); t.add(tube(.2, .2, .07, 24), '#62676b', 0, 0, 0, { rz: Math.PI / 2 });
  const spoke = (s, a, w, len, d, c, twist = 0) => t.add(box(d, len, w), c, .105 * s, Math.cos(a) * len * .56, Math.sin(a) * len * .56, { rx: a + twist });
  for (const s of [1, -1]) {
    if (kind === 'star') { for (let i = 0; i < 5; i++) for (const o of [-.15, .15]) spoke(s, i / 5 * Math.PI * 2 + o, .036, .3, .045, '#b9bec3', o * .75); }
    if (kind === 'multi') for (let i = 0; i < 10; i++) spoke(s, i / 10 * Math.PI * 2, .05, .3, .04, i & 1 ? '#70767b' : '#9aa0a5', .12);
    if (kind === 'blade') for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; t.add(box(.05, .31, .075), '#15171a', .11 * s, Math.cos(a) * .18, Math.sin(a) * .18, { rx: a + .16 }).add(box(.03, .2, .05), '#2a2d31', .125 * s, Math.cos(a) * .2, Math.sin(a) * .2, { rx: a - .1 }); }
    if (kind === 'truck') { t.add(tube(.29, .29, .03, 7), '#1b1d1f', .08 * s, 0, 0, { rz: Math.PI / 2 }); for (let i = 0; i < 7; i++) spoke(s, i / 7 * Math.PI * 2, .15, .28, .045, '#8a8f93', .1); }
    t.add(tube(.06, .06, .05, 16), '#d9dde0', .11 * s, 0, 0, { rz: Math.PI / 2 }); if (!chunky) t.add(new T.TorusGeometry(in_ - .004, .014, 8, 36), '#c3c8cc', .132 * s, 0, 0, { ry: Math.PI / 2 });
  } return t.geo();
}
// Both halves of a sculpted car, joined down the middle.
function skin(buf, base, h) {
  const n = h.v, P = new Int16Array(buf, base + h.p, n * 3), M = new Int8Array(buf, base + h.m, n * 3), Z = new Int8Array(buf, base + h.z, n * 4), I = new Uint16Array(buf, base + h.i, h.n), p = new Float32Array(n * 6), m = new Float32Array(n * 6), z = new Float32Array(n * 8), idx = new Uint16Array(h.n * 2);
  for (let i = 0; i < n * 3; i++) { const s = i % 3 ? 1 : -1; p[i] = P[i] / 1e4; p[n * 3 + i] = s * p[i]; m[i] = M[i] / 127; m[n * 3 + i] = s * m[i]; } for (let i = 0; i < n * 4; i++) z[i] = z[n * 4 + i] = Z[i] / 508; for (let i = 0; i < h.n; i += 3) { idx.set([I[i], I[i + 1], I[i + 2]], i); idx.set([n + I[i], n + I[i + 2], n + I[i + 1]], h.n + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(m, 3)); g.setAttribute('zone', new T.BufferAttribute(z, 4)); g.setIndex(new T.BufferAttribute(idx, 1)); return g;
}
function mirrors(h) {
  const p = pile(), [x, y, z] = h.mirror; for (const s of [1, -1]) p.add(new T.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', s * x, y, z - .05, { rx: Math.PI / 2, sx: .125, sy: .13, sz: .07 }); return p.geo();
}
// What sits behind the paint: mirror stalks and glass, and dark linings over the wheels.
function hidden(h) {
  const p = pile(), F = FRAME[h.car]; for (const z of [1, -1]) { const r = z > 0 ? F.r : F.rb; const R = r - .066; p.add(tube(R, R, 1.14, 28), '#050606', 0, r + .114, z * F.z, { rz: Math.PI / 2 }); }
  if (h.mirror) { const [x, y, z] = h.mirror; for (const s of [1, -1]) p.add(box(.15, .028, .06), DARK, s * (x - .12), y - .055, z).add(tube(1, 1, 1, 20), '#050607', s * x, y, z - .05, { rx: Math.PI / 2, sx: .122, sy: .006, sz: .067 }); } return p.geo();
}
// front door, middle pillar, back door, and the height of the handles
const DOORS = { model3: [.76, -.27, -1.12, .835], models: [.77, -.31, -1.15, .86], modelx: [.86, -.22, -1.16, .955], modely: [.76, -.27, -1.13, .945], cybercab: [.86, -.62, -9, -9] };
// Lights, front then back: inner and outer edge, height at each, thickness at each. An inner edge below zero is a bar across the whole car.
const LIGHTS = { model3: [.4, .9, .625, .735, .022, .05, .44, .92, .945, .925, .03, .07], models: [.47, .96, .655, .79, .03, .075, .34, .97, .925, .925, .022, .06], modelx: [.47, .97, .785, .92, .03, .078, .34, .98, 1.06, 1.06, .022, .065], modely: [-1, .95, .795, .775, .019, .019, -1, .95, 1.055, 1.045, .03, .045], cybercab: [-1, .92, .665, .655, .024, .024, -1, .92, .79, .79, .022, .022] };
// Shapes for each car and distance: a list of [shape, name of its material].
export async function loadCars() {
  const buf = await (await fetch(new URL('art/cars.bin', import.meta.url))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), shapes = {};
  for (const h of list) (shapes[h.car] ??= [])[h.lod] = [[skin(buf, 4 + n, h), 'body'], [hidden(h), 'trim'], ...(h.mirror ? [[mirrors(h), 'paint']] : [])];
  const [p, g, l] = truck().map(p => p.geo()), t = [[p, 'paint'], [g, 'trim'], [l, 'light']]; shapes.cybertruck = [t, t];
  shapes.roadster = [1, .4].map(k => { const [p, g, l] = roadster(k); return [[p, 'paint'], [g, 'trim'], [l, 'light']]; }); return { shapes, wheels: Object.fromEntries(['star', 'multi', 'disc', 'truck', 'blade'].map(k => [k, wheels(k)])) };
}
export function carMaterials(car, color, env = 1) {
  color = ONLY[car] ?? (PAINTS[color] ? color : 'red'); const steel = color === 'steel', coat = { color: new T.Color(TINT[color]), metalness: METAL[color] ?? .05, roughness: color === 'gold' ? .36 : .4, clearcoat: color === 'gold' ? .35 : 1, clearcoatRoughness: color === 'gold' ? .3 : .04, envMapIntensity: env }, body = new T.MeshPhysicalMaterial({ ...coat, side: T.DoubleSide }), [a, b, c, grip] = DOORS[car] ?? [9, 9, 9, 9];
  body.customProgramCacheKey = () => 'race-skin'; body.onBeforeCompile = s => { s.uniforms.uDoor = { value: V(a, b, c) }; const L = LIGHTS[car], F = FRAME[car]; s.uniforms.uF = { value: L.slice(0, 4) }; s.uniforms.uB = { value: L.slice(6, 10) }; s.uniforms.uT = { value: [L[4], L[5], L[10], L[11]] }; s.uniforms.uEnd = { value: [F.z + F.r + .09, -F.z - F.rb - .07] }; s.uniforms.uMore = { value: V(car === 'modelx' ? .045 : .012, grip, car === 'cybercab' ? 0 : 1) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zone; varying vec4 vZ; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = zone; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vZ; varying vec3 vP; uniform vec3 uDoor, uMore; uniform vec4 uF, uB, uT; uniform vec2 uEnd;
      float cut(float f){ float w = fwidth(f) * .75 + 1e-5; return smoothstep(-w, w, f); }
      float seam(float f, float half_){ float w = fwidth(f); return (1. - smoothstep(half_, half_ + w * 1.2, abs(f))) * clamp(half_ * 2.4 / max(w, 1e-5), 0., 1.); }
      float zGlass, zTrim, zLamp, zSeam;
      // how deep a point is inside a light, and how far below its top edge
      vec2 light(vec4 q, vec2 t){ float x = abs(vP.x), k = clamp((x - max(q.x, 0.)) / (q.y - max(q.x, 0.)), 0., 1.), h = mix(t.x, t.y, k), y = vP.y - mix(q.z, q.w, k); return vec2(min(h - abs(y), min(x - q.x, q.y - x) * .7), (h - y) / h); }`).replace('#include <color_fragment>', `
      if (vZ.y < 0.) discard;
      vec2 li = vP.z > 0. ? light(uF, uT.xy) : light(uB, uT.zw); li.x = min(li.x, vP.z > 0. ? vP.z - uEnd.x : uEnd.y - vP.z); float lens = cut(li.x), bar = step(vP.z > 0. ? uF.x : uB.x, 0.);
      zLamp = cut(li.x - mix(.004, .009, bar)) * (vP.z > 0. ? mix(max(1. - smoothstep(.62, .72, li.y), smoothstep(1.3, 1.38, li.y) * (1. - smoothstep(1.66, 1.72, li.y)) * .55), 1., bar) : 1. - .6 * (1. - bar) * smoothstep(.7, .8, li.y) * (1. - smoothstep(1.35, 1.45, li.y))); zGlass = cut(vZ.x); float flank = smoothstep(.5, .6, abs(vP.x)), post = flank * cut(.03 - abs(vP.z - uDoor.y));
      zTrim = max(max(cut(vZ.x + .016), cut(vZ.z)), max(1. - cut(vZ.y - uMore.x), lens)) * (1. - zGlass * (1. - post)); zGlass *= 1. - post;
      float side = (1. - lens) * smoothstep(.62, .7, abs(vP.x)) * smoothstep(.27, .3, vP.y) * (1. - cut(vZ.x + .012)), lean = vP.z - (vP.y - .6) * .1;
      zSeam = side * max(seam(lean - uDoor.x, .004), max(seam(lean - uDoor.y, .004), seam(lean - uDoor.z, .004)));
      float grips = max(step(abs(vP.z - uDoor.y - .22), .1), step(abs(vP.z - uDoor.z - .1), .1) * step(-5., uDoor.z)); zSeam = max(zSeam, side * grips * cut(.013 - abs(vP.y - uMore.y)));
      zTrim = max(zTrim, side * uMore.z * cut(min(.022 - abs(vP.y - uMore.y + .1) , .06 - abs(vP.z - uDoor.x - .3) - (uMore.y - .1 - vP.y))));
      diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .85 * zSeam), vec3(.012, .013, .015), zTrim); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.005, .007, .01), zGlass); diffuseColor.rgb *= 1. - zLamp;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, .5, zTrim), .05, zGlass);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - max(zTrim, zGlass));')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += zLamp * (vP.z > 0. ? vec3(2.2, 2.4, 2.6) : vec3(1.3, .012, .006));').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor.rgb = vec3(.003);'); };   // the inside of the shell stays dark, seen through the wheel arches
  const metal = steel ? new T.MeshStandardMaterial({ color: TINT.steel, metalness: .5, roughness: .34, envMapIntensity: env, vertexColors: true, side: T.DoubleSide }) : new T.MeshPhysicalMaterial({ ...coat, vertexColors: true, side: T.DoubleSide });
  if (steel) { metal.customProgramCacheKey = () => 'race-steel'; metal.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, dot(gl_FragColor.rgb, vec3(.3, .59, .11)) * vec3(.96, 1., 1.05), .8);`); }; }   // warm skies would turn bare steel beige
  return { body, paint: metal, trim: new T.MeshStandardMaterial({ vertexColors: true, roughness: steel ? .42 : .3, metalness: .1, envMapIntensity: env * .9, side: T.DoubleSide }), light: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T.DoubleSide }) };
}
// The parts of one car as a group, for the race and for the pictures.
export function carParts(art, car, lod, m) { const g = new T.Group(); for (const [s, k] of art.shapes[car][lod]) { const o = new T.Mesh(s, m[k]); o.receiveShadow = true; g.add(o); } return g; }
export function stand(art, car, g) { const F = FRAME[car]; for (const x of [-1, 1]) for (const z of [-1, 1]) { const w = new T.Mesh(art.wheels[F.wheel], new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35 })), r = z > 0 ? F.r : F.rb; w.position.set(x * F.x, r, z * F.z); w.scale.setScalar(r / .43); g.add(w); } return g; }
