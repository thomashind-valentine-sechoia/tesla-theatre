// The seven cars and their wheels. Six are sculpted in tools/bake.mjs; the Cybertruck is flat panels, so it is made here.
import * as T from '../squirt/vendor/three.js';
import { pile, box, tube, V } from './shapes.js';
export const COLORS = ['#f0483e', '#ffb81f', '#37b34a', '#8d5cf0', '#c99a45'];
// wheel positions as in tools/bake.mjs, and how big the car is next to the others
const AXLE = { cybertruck: [1.4, .84, .43, 1.12], model3: [1.42, .785, .43, .97], models: [1.48, .82, .44, 1], modelx: [1.46, .81, .46, 1.04], modely: [1.42, .795, .45, 1], roadster: [1.38, .81, .43, .98], cybercab: [1.36, .775, .43, .96] };
export const FRAME = Object.fromEntries(Object.entries(AXLE).map(([k, [z, x, r, size]]) => [k, { z, x, r, size, fat: r / .43 }]));
export const WHEEL = { z: 1.4, x: .84, r: .43 };
const GLASS = '#0b0f14', DARK = '#16181b', LAMP = '#ffffff', TAIL = '#ff1408';

function truck() {
  const p = pile(), g = pile(), l = pile(), w = .98, side = [[-2.2, .5], [-2.16, 1.02], [-.35, 1.62], [2.02, .86], [2.2, .74], [2.14, .42]], at = ([z, y]) => (y > 1 ? w - .24 * (y - 1.02) / .6 : z > 1.8 ? w - .1 * (z - 1.8) / .4 : z < -2.1 ? w - .02 : w);
  // sides are cut round the wheels
  const belt = [[-2.16, 1.02], [2.02, .86]], low = .3, arch = c => [[c - .72, low], [c - .5, .86], [c + .5, .86], [c + .72, low]], bottom = [[-2.2, .5], [-2.06, low], ...arch(-WHEEL.z), ...arch(WHEEL.z), [2.06, .36], [2.14, .42]], top = z => 1.02 + (z + 2.16) / 4.18 * -.16;
  for (const s of [1, -1]) {
    const q = (c, ...a) => (s > 0 ? a : a.reverse()), put = (pl, col, ...a) => pl.quad(col, ...q(0, ...a.map(([z, y, x]) => [(x ?? w) * s, y, z])));
    for (let i = 0; i < bottom.length - 1; i++) { const [a, b] = [bottom[i], bottom[i + 1]]; if (Math.abs(b[0] - a[0]) < .01) continue; put(p, '#fff', a, [a[0], top(a[0])], [b[0], top(b[0])], b); }
    put(p, '#fff', belt[0], [-.35, 1.62, w - .24], belt[1]);
    // windows, a touch proud of the panel
    const up = (z, y) => [z, y, w - .24 * (y - top(z)) / (1.62 - top(-.35)) + .006]; put(g, GLASS, up(-.95, 1.03), up(-.95, 1.3), up(-.36, 1.52), up(-.02, 1.43)); put(g, GLASS, up(-.95, 1.03), up(-.02, 1.43), up(1.28, 1.0), up(1.2, .95));
    for (const c of [-WHEEL.z, WHEEL.z]) { const A = arch(c); for (let i = 0; i < 3; i++) { const [a, b] = [A[i], A[i + 1]], o = (v, k) => c + (v - c) * k; put(g, DARK, [a[0], a[1], w + .05], [o(a[0], 1.16), a[1] + (a[1] > .5 ? .09 : 0), w + .05], [o(b[0], 1.16), b[1] + (b[1] > .5 ? .09 : 0), w + .05], [b[0], b[1], w + .05]); put(g, DARK, [a[0], a[1], w + .05], [b[0], b[1], w + .05], [b[0], b[1], .5], [a[0], a[1], .5]); } }
    put(g, DARK, [-.56, .24, w + .02], [-.56, .4, w + .02], [.56, .4, w + .02], [.56, .24, w + .02]);
  }
  const across = (pl, col, a, b, xa, xb = xa) => pl.quad(col, [-xa, a[1], a[0]], [xa, a[1], a[0]], [xb, b[1], b[0]], [-xb, b[1], b[0]]);
  across(p, '#fff', [2.02, .86], [-.35, 1.62], w, w - .24); across(p, '#fff', [-.35, 1.62], [-2.16, 1.02], w - .24, w); across(p, '#fff', [2.14, .42], [2.2, .74], w); across(p, '#fff', [2.2, .74], [2.02, .86], w); across(p, '#fff', [-2.16, 1.02], [-2.2, .5], w); across(g, DARK, [2.06, .3], [2.14, .42], w); across(g, DARK, [-2.2, .5], [-2.06, .3], w);
  const on = (z0, k) => { const f = (z0 + .35) / 2.37; return [z0, 1.62 - .76 * f + k]; }; across(g, GLASS, on(1.18, .006), on(-.34, .006), .9, .73); across(g, DARK, [-.6, 1.547], [-2.1, 1.05], .72, .9);
  g.quad(DARK, [-w, .3, -2.06], [w, .3, -2.06], [w, .3, 2.06], [-w, .3, 2.06]);
  across(l, LAMP, [2.207, .735], [2.06, .845], .93); across(l, TAIL, [-2.17, .985], [-2.182, .9], .93); return [p, g, l];
}
function wheels(disc) {
  const t = pile(), r = WHEEL.r, pts = [[.24, -.13], [r - .07, -.15], [r - .015, -.12], [r, -.06], [r, .06], [r - .015, .12], [r - .07, .15], [.24, .13]].map(p => new T.Vector2(...p)); t.add(new T.LatheGeometry(pts, 26), '#17181a', 0, 0, 0, { rz: -Math.PI / 2 });
  t.add(tube(.3, .3, .2, 26, true), '#8b929a', 0, 0, 0, { rz: Math.PI / 2 }); t.add(tube(.29, .29, .06, 26), '#23262a', 0, 0, 0, { rz: Math.PI / 2 });
  if (disc) { for (const s of [1, -1]) { t.add(new T.LatheGeometry([[.36, .1], [.345, .15], [.2, .165], [.12, .17], [0, .175]].map(p => new T.Vector2(...p)), 30), '#c99a45', 0, 0, 0, { rz: -s * Math.PI / 2 }); for (const a of [.6, 2.7, 4.8]) t.add(box(.012, .012, .2), '#7d5d22', .167 * s, Math.cos(a) * .19, Math.sin(a) * .19, { rx: a }); } return t.geo(); }
  for (const s of [1, -1]) { for (let i = 0; i < 5; i++) for (const o of [-.17, .17]) { const a = i / 5 * Math.PI * 2 + o; t.add(box(.035, .27, .045), '#d5dade', .1 * s, Math.cos(a) * .155, Math.sin(a) * .155, { rx: a }); } t.add(tube(.07, .07, .05, 12), '#eef2f5', .105 * s, 0, 0, { rz: Math.PI / 2 }); t.add(new T.TorusGeometry(.3, .018, 6, 26), '#e8ecef', .125 * s, 0, 0, { ry: Math.PI / 2 }); }
  return t.geo();
}
// Both halves of a sculpted car, joined down the middle.
function skin(buf, base, h) {
  const n = h.v, P = new Int16Array(buf, base + h.p, n * 3), M = new Int8Array(buf, base + h.m, n * 3), Z = new Int8Array(buf, base + h.z, n * 4), I = new Uint16Array(buf, base + h.i, h.n), p = new Float32Array(n * 6), m = new Float32Array(n * 6), z = new Float32Array(n * 8), idx = new Uint16Array(h.n * 2);
  for (let i = 0; i < n * 3; i++) { const s = i % 3 ? 1 : -1; p[i] = P[i] / 1e4; p[n * 3 + i] = s * p[i]; m[i] = M[i] / 127; m[n * 3 + i] = s * m[i]; } for (let i = 0; i < n * 4; i++) z[i] = z[n * 4 + i] = Z[i] / 508; for (let i = 0; i < h.n; i += 3) { idx.set([I[i], I[i + 1], I[i + 2]], i); idx.set([n + I[i], n + I[i + 2], n + I[i + 1]], h.n + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(m, 3)); g.setAttribute('zone', new T.BufferAttribute(z, 4)); g.setIndex(new T.BufferAttribute(idx, 1)); return g;
}
function mirrors(h) {
  const p = pile(); if (h.mirror) for (const s of [1, -1]) { const [x, y, z] = h.mirror; p.add(new T.SphereGeometry(1, 12, 8), DARK, s * x, y, z, { sx: .105, sy: .062, sz: .075 }).add(box(.16, .022, .05), DARK, s * (x - .12), y - .045, z); }
  return p.geo();
}
const DOORS = { model3: [.72, -.22, -1.02], models: [.74, -.26, -1.08], modelx: [.74, -.2, -1.1], modely: [.72, -.22, -1.02], roadster: [.62, -.55, -9], cybercab: [.72, -.62, -9] };
// Shapes for each car and distance: a list of [shape, name of its material].
export async function loadCars() {
  const buf = await (await fetch(new URL('art/cars.bin', import.meta.url))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), shapes = {};
  for (const h of list) (shapes[h.car] ??= [])[h.lod] = [[skin(buf, 4 + n, h), 'body'], ...(h.mirror ? [[mirrors(h), 'trim']] : [])];
  const [p, g, l] = truck().map(p => p.geo()), t = [[p, 'paint'], [g, 'trim'], [l, 'light']]; shapes.cybertruck = [t, t]; return { shapes, wheel: wheels(), disc: wheels(true) };
}
export function carMaterials(seat, env = 1, car = '') {
  const gold = seat > 3, coat = { color: new T.Color(COLORS[seat]).multiplyScalar(gold ? .95 : .72), metalness: gold ? .62 : .2, roughness: gold ? .34 : .42, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: env }, body = new T.MeshPhysicalMaterial({ ...coat, side: T.DoubleSide }), d = DOORS[car] ?? [9, 9, 9], clad = car === 'modelx' || car === 'modely' ? .035 : .014;
  body.customProgramCacheKey = () => 'race-skin'; body.onBeforeCompile = s => { s.uniforms.uDoor = { value: V(...d) }; s.uniforms.uClad = { value: clad };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zone; varying vec4 vZ; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = zone; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vZ; varying vec3 vP; uniform vec3 uDoor; uniform float uClad;
      float cut(float f){ float w = fwidth(f) * .75 + 1e-5; return smoothstep(-w, w, f); }
      float seam(float f, float half_){ float w = fwidth(f); return (1. - smoothstep(half_, half_ + w * 1.2, abs(f))) * clamp(half_ * 2.4 / max(w, 1e-5), 0., 1.); }
      float zGlass, zTrim, zLamp, zSeam;`).replace('#include <color_fragment>', `
      if (vZ.y < 0.) discard;
      zLamp = cut(vZ.w); zGlass = cut(vZ.x); zTrim = max(max(cut(vZ.x + .016), cut(vZ.z)), 1. - cut(vZ.y - uClad)) * (1. - zGlass);
      float side = smoothstep(.62, .7, abs(vP.x)) * smoothstep(.27, .3, vP.y) * (1. - cut(vZ.x + .012)), lean = vP.z - (vP.y - .6) * .12;
      zSeam = side * max(seam(lean - uDoor.x, .005), max(seam(lean - uDoor.y, .005), seam(lean - uDoor.z, .005)));
      zSeam = max(zSeam, side * seam(vP.y - .74, .008) * step(abs(abs(lean - uDoor.y - .24) - .0), .09));
      diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .8 * zSeam), vec3(.014, .016, .019), zTrim); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006, .009, .013), zGlass); diffuseColor.rgb *= 1. - zLamp;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, .55, zTrim), .06, zGlass);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - max(zTrim, zGlass));')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += zLamp * (vP.z > 0. ? vec3(2.6, 2.8, 3.) : vec3(1.5, .015, .005));').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor.rgb = vec3(.003);'); };   // the inside of the shell stays dark, seen through the wheel arches
  return { body, paint: new T.MeshPhysicalMaterial({ ...coat, vertexColors: true, side: T.DoubleSide }), trim: new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .1, envMapIntensity: env * .9, side: T.DoubleSide }), light: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T.DoubleSide }) };
}
// The parts of one car as a group, for the race and for the pictures.
export function carParts(art, car, lod, m) { const g = new T.Group(); for (const [s, k] of art.shapes[car][lod]) { const o = new T.Mesh(s, m[k]); o.receiveShadow = true; g.add(o); } return g; }
