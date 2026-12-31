// Ships, islands, guns and the bomber, built in code. Each one is a single mesh with its colours painted on the corners.
import * as T from '../squirt/vendor/three.js';
import { SHIPS } from './engine.js';
const V = (x, y, z) => new T.Vector3(x, y, z), tau = Math.PI * 2;

export class Kit {
  p = []; n = []; c = [];
  add(geo, color, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], tint } = {}) {
    const o = new T.Object3D(); o.position.set(...at); o.rotation.set(...turn); typeof size === 'number' ? o.scale.setScalar(size) : o.scale.set(...size); o.updateMatrix();
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(o.matrix), P = g.attributes.position, N = g.attributes.normal, col = new T.Color(color), q = new T.Color();
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); q.copy(col); if (tint) tint(q, V(P.getX(i), P.getY(i), P.getZ(i)), V(N.getX(i), N.getY(i), N.getZ(i))); this.c.push(q.r, q.g, q.b); }
    return this;
  }
  box(w, h, d, color, x, y, z, turn) { return this.add(new T.BoxGeometry(w, h, d), color, { at: [x, y, z], turn }); }
  rod(r0, r1, l, color, at, turn, sides = 14) { return this.add(new T.CylinderGeometry(r1, r0, l, sides), color, { at, turn }); }
  ball(r, color, at, size = [1, 1, 1]) { return this.add(new T.SphereGeometry(r, 18, 12), color, { at, size }); }
  done() { const g = new T.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 3)); return g; }
}

// A hull is a run of ribs from stern to bow. wide(t) is the half width along it and rise(t) lifts the deck.
function hull(L, H, wide, rise, { keel = .3, rake = .22, ribs = 30 } = {}) {
  const prof = [[0, 0], [.55, .04], [.8, .3], [.93, .62], [1, 1]], P = [], I = [], K = prof.length * 2;
  for (let r = 0; r <= ribs; r++) {
    const t = r / ribs, w = wide(t), top = H + rise(t);
    prof.forEach(([a, b], j) => { const x = -L / 2 + t * L + (b - 1) * rake * t ** 6 * 1.4 + (1 - b) * .08 * (1 - t) ** 8; P.push(x, -keel + b * (top + keel), w * a); P[P.length - 1] *= 1 + .0 * j; });
    [...prof].reverse().forEach(([a, b]) => { const x = -L / 2 + t * L + (b - 1) * rake * t ** 6 * 1.4 + (1 - b) * .08 * (1 - t) ** 8; P.push(x, -keel + b * (top + keel), -w * a); });
    if (r < ribs) for (let j = 0; j < K; j++) { const a = r * K + j, b = r * K + (j + 1) % K; I.push(a, a + K, b, b, a + K, b + K); }
  }
  for (let j = 1; j < K - 1; j++) I.push(0, j, j + 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function deck(L, H, wide, rise, { inset = .02, ribs = 30 } = {}) {
  const P = [], I = []; for (let r = 0; r <= ribs; r++) { const t = r / ribs, w = Math.max(0, wide(t) - inset); for (const s of [-1, 1]) P.push(-L / 2 + t * L, H + rise(t) + .002, w * s); if (r < ribs) { const a = r * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const RED = '#8e2f2a', GREY = '#8d9aa6', LIGHT = '#b9c4cc', DARK = '#4a545e', TEAK = '#b98d5b', BLACK = '#20262c', GLASS = '#1d3947';
const belly = grey => (q, p) => { if (p.y < .03) q.set(RED); else if (p.y < .055) q.set(BLACK); else q.set(grey); };
const turret = (k, x, y, s, face = 1, barrels = 2) => {
  k.rod(.1 * s, .1 * s, .05 * s, DARK, [x, y + .02 * s, 0]); k.box(.2 * s, .085 * s, .19 * s, LIGHT, x - .01 * face * s, y + .08 * s, 0); k.box(.08 * s, .05 * s, .17 * s, GREY, x + .12 * face * s, y + .07 * s, 0);
  for (let b = 0; b < barrels; b++) k.rod(.017 * s, .013 * s, .32 * s, DARK, [x + .28 * face * s, y + .095 * s, (b - (barrels - 1) / 2) * .065 * s], [0, 0, -Math.PI / 2 + .07 * face], 8);
};
const mast = (k, x, y, h) => { k.rod(.014, .008, h, DARK, [x, y + h / 2, 0], undefined, 6); k.box(.012, .012, .2, DARK, x, y + h * .72, 0); k.box(.012, .012, .12, DARK, x, y + h * .88, 0); };
const funnel = (k, x, y, s) => { k.rod(.075 * s, .066 * s, .2 * s, GREY, [x, y + .1 * s, 0], [0, 0, .12]); k.rod(.068 * s, .068 * s, .04 * s, BLACK, [x - .012 * s, y + .2 * s, 0], [0, 0, .12]); };
const rails = (k, L, y, w) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add(new T.SphereGeometry(.05, 10, 8), '#d8893a', { at: [-L * .12 + i * .13, y, s * w], size: [1.1, .55, .5] }); };

const build = {
  carrier(k, L) {
    const w = t => .27 * Math.min(1, (1 - t) * 5 + .15) ** .6 * Math.min(1, .75 + t * 2), flat = () => 0; k.add(hull(L, .2, w, t => .02 * t ** 4), GREY, { tint: belly(GREY) });
    k.box(L * .97, .045, .74, DARK, -.02, .245, 0); k.box(L * .6, .045, .1, DARK, -.35, .245, -.4, [0, .06, 0]);
    k.box(L * .9, .004, .02, '#f2f4ee', 0, .27, -.1); for (let i = 0; i < 9; i++) k.box(.22, .004, .016, '#f1c84b', -2 + i * .5, .271, .03); for (const z of [-.33, .34]) k.box(L * .93, .004, .012, '#f2f4ee', 0, .27, z);
    k.box(.72, .16, .15, LIGHT, .25, .34, .29); k.box(.42, .13, .13, LIGHT, .3, .48, .29); k.box(.3, .04, .135, GLASS, .37, .505, .29); k.box(.2, .1, .1, GREY, .25, .59, .29); k.rod(.014, .008, .4, DARK, [.22, .8, .29]); k.box(.012, .05, .17, DARK, .22, .9, .29); k.rod(.05, .045, .12, BLACK, [.0, .47, .29]);
    for (const [x, z, a] of [[-1.9, .2, .5], [-1.55, .22, .5], [-1.2, .23, .5], [1.0, .24, .7], [1.35, .22, .7], [1.6, -.12, 0], [-.5, -.24, 2.9]]) { const c = Math.cos(a), s = Math.sin(a); k.box(.26, .035, .035, '#d7dee2', x, .3, z, [0, -a, 0]); k.box(.07, .012, .25, '#d7dee2', x + .01 * c, .3, z + .01 * s, [0, -a, 0]); k.box(.045, .012, .11, '#d7dee2', x - .11 * c, .305, z - .11 * s, [0, -a, 0]); }
  },
  battleship(k, L) {
    const w = t => .29 * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - .92) ** 3.1 * (t > .46 ? .8 : .78))), r = t => .07 * t ** 3; const ww = t => w(t) * (t > .8 ? 1 - ((t - .8) / .2) ** 2 : 1) + .002;
    k.add(hull(L, .2, ww, r), GREY, { tint: belly(GREY) }); k.add(deck(L, .2, ww, r), TEAK);
    turret(k, 1.15, .235, 1.12); turret(k, .74, .29, 1.12); k.rod(.13, .13, .09, GREY, [.74, .25, 0]); turret(k, -1.22, .2, 1.12, -1);
    k.box(1.25, .12, .34, GREY, -.18, .27, 0); k.box(.5, .13, .27, LIGHT, .22, .39, 0); k.box(.32, .14, .22, LIGHT, .24, .52, 0); k.box(.33, .045, .225, GLASS, .245, .54, 0); k.box(.2, .1, .16, GREY, .2, .64, 0); mast(k, .16, .66, .42);
    funnel(k, -.18, .33, 1.35); funnel(k, -.52, .33, 1.2); k.box(.26, .12, .2, LIGHT, -.75, .37, 0); mast(k, -.78, .4, .34); rails(k, 1.2, .36, .2);
    for (const s of [-1, 1]) for (const x of [-.6, -.25, .1]) { k.ball(.05, LIGHT, [x, .25, s * .235]); k.rod(.009, .008, .14, DARK, [x + .05, .27, s * .27], [0, -s * .6, -Math.PI / 2], 6); }
  },
  cruiser(k, L) {
    const w = t => .23 * Math.min(1, .72 + t) * (t > .55 ? Math.sqrt(Math.max(0, 1 - ((t - .55) / .45) ** 2.2)) : 1) + .002, r = t => .09 * t ** 3;
    k.add(hull(L, .17, w, r), GREY, { tint: belly(GREY) }); k.add(deck(L, .17, w, r), '#6d7780'); turret(k, .82, .2, .85); turret(k, -1.08, .17, .85, -1);
    k.box(1.0, .1, .28, LIGHT, -.1, .22, 0); k.box(.4, .13, .24, LIGHT, .22, .33, 0); k.box(.41, .04, .245, GLASS, .225, .36, 0); k.box(.22, .08, .16, GREY, .2, .43, 0); mast(k, .1, .42, .4); funnel(k, -.18, .27, 1.05); funnel(k, -.44, .27, .95); k.box(.2, .1, .18, LIGHT, -.66, .24, 0); rails(k, .9, .28, .16);
    k.ball(.055, '#e6ebee', [-.66, .34, 0]); 
  },
  submarine(k, L) {
    const n = 26, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = .2 * Math.min(1, Math.sqrt(t * 5.5), Math.pow((1 - t) * 2.6, .75)); return new T.Vector2(Math.max(.001, r), (.5 - t) * L); }).reverse();
    k.add(new T.LatheGeometry(pts, 22), '#3d4a55', { at: [0, .06, 0], turn: [0, 0, -Math.PI / 2], tint: (q, p) => q.set(p.y < .0 ? '#74302c' : '#3f4d59') });
    k.box(1.8, .03, .12, '#2c363f', 0, .25, 0); k.add(new T.CylinderGeometry(.5, .5, 1, 22), '#4b5a66', { at: [.32, .36, 0], size: [.5, .24, .17] }); k.box(.3, .02, .02, '#2c363f', .32, .485, 0); k.rod(.014, .014, .28, DARK, [.36, .6, 0], undefined, 8); k.box(.05, .025, .025, GLASS, .38, .73, 0); k.rod(.009, .009, .2, DARK, [.24, .56, 0], undefined, 6);
    k.box(.14, .02, .42, '#33404b', .36, .4, 0); k.box(.18, .02, .5, '#33404b', -1.28, .06, 0); k.box(.18, .42, .02, '#33404b', -1.3, .1, 0); for (let i = 0; i < 5; i++) k.box(.09, .008, .03, '#1d252c', -.85 + i * .16, .267, 0);
  },
  patrol(k, L) {
    const w = t => .2 * (t > .45 ? Math.sqrt(Math.max(0, 1 - ((t - .45) / .55) ** 2)) : 1) + .002, r = t => .1 * t ** 2;
    k.add(hull(L * .94, .13, w, r, { rake: .3 }), LIGHT, { tint: (q, p) => { if (p.y < .02) q.set(RED); else if (p.y < .05) q.set('#f2f4f5'); else q.set(LIGHT); } }); k.add(deck(L * .94, .13, w, r), '#7b858d');
    k.box(.5, .13, .24, '#eef2f4', -.02, .22, 0); k.box(.3, .1, .2, '#eef2f4', .02, .33, 0); k.box(.31, .05, .205, GLASS, .025, .335, 0); mast(k, -.06, .36, .3); turret(k, .5, .17, .55, 1, 1); k.box(.18, .05, .2, '#d8893a', -.62, .17, 0); k.rod(.04, .04, .06, DARK, [-.38, .2, .06]); k.rod(.04, .04, .06, DARK, [-.38, .2, -.06]);
  },
};
export const shipGeo = Object.fromEntries(Object.entries(SHIPS).map(([k, s]) => { let g; return [k, () => { if (g) return g; const kit = new Kit(); build[k](kit, s.len * .93); return g = kit.done(); }]; }));

// ---- The island each player defends ----
const noise = (x, y, z) => Math.sin(x * 2.1 + y * 1.3) * .5 + Math.sin(y * 2.7 - z * 1.9 + 1.2) * .35 + Math.sin(z * 3.3 + x * 1.7 + 4) * .3 + Math.sin(x * 6.1 + z * 5.3) * .14;
export function rockGeo(seed) {
  const g = new T.IcosahedronGeometry(1, 14).clone(), P = g.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = noise(v.x + seed * 3, v.y, v.z + seed), up = Math.max(0, v.y), r = 1 + n * .13; let y = v.y > 0 ? Math.min(up * 1.5, .62 + up * .13) + n * .05 : v.y; P.setXYZ(i, v.x * r * 1.95, y * 1.05 - .12, v.z * r * 1.6); }
  // shared normals, so the rock is not faceted
  const key = i => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`, sum = new Map(); g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { const k = key(i), s = sum.get(k) ?? sum.set(k, V(0, 0, 0)).get(k); s.x += N.getX(i); s.y += N.getY(i); s.z += N.getZ(i); }
  for (let i = 0; i < P.count; i++) { const s = sum.get(key(i)), l = Math.hypot(s.x, s.y, s.z) || 1; N.setXYZ(i, s.x / l, s.y / l, s.z / l); }
  const a = new T.Color('#6f9a45'), b = new T.Color('#8a7a6a'), c = new T.Color('#d9bf8c'), d = new T.Color('#5d5148'), kit = new Kit();
  kit.add(g, '#fff', { tint: (q, p, n) => { const s = noise(p.x * 3, p.y * 3, p.z * 3) * .5; if (p.y < .1 + s * .05) q.copy(c); else if (n.y > .72 + s * .12 && p.y > .32) q.copy(a).multiplyScalar(1 + s * .3); else q.copy(b).lerp(d, Math.max(0, Math.min(1, .5 + s))); } });
  for (const [x, z, s] of [[-1.2, .7, .2], [-1.0, .95, .14], [.5, -1.05, .2], [1.35, .55, .13]]) kit.add(new T.IcosahedronGeometry(1, 1), '#7c6d5f', { at: [x, .5, z], size: [s, s * .8, s] });
  for (const [x, z, s] of [[-.15, -.75, .3], [.25, -.8, .22], [-1.35, -.2, .24]]) { kit.rod(.035, .025, .25, '#6b4a30', [x, .68, z], undefined, 6); for (let j = 0; j < 3; j++) kit.add(new T.ConeGeometry(s * (1 - j * .24), s * 1.3, 9), ['#3c6b3a', '#467a42', '#518a4a'][j], { at: [x, .85 + j * s * .62, z] }); }
  kit.box(.5, .3, .38, '#efe3cc', -.95, .8, .22); kit.add(new T.ConeGeometry(.42, .28, 4).clone().rotateY(Math.PI / 4), '#a4513c', { at: [-.95, 1.09, .22], size: [1.02, 1, .82] }); kit.box(.09, .16, .01, '#5b3b28', -.95, .74, .415); for (const s of [-.15, .15]) kit.box(.08, .08, .01, '#ffd98a', -.95 + s, .83, .415);
  kit.rod(.52, .5, .12, '#8b9299', [1.0, .66, .15], undefined, 28); kit.rod(.44, .44, .05, '#6b737b', [1.0, .74, .15], undefined, 28);
  return kit.done();
}
export function towerGeo(color) {               // stands on its own base so it can topple
  const k = new Kit(), R = y => .4 - y * .068, H = 2.7; for (let i = 0; i < 6; i++) { const a = i * H / 6, b = (i + 1) * H / 6; k.rod(R(a), R(b), H / 6, i % 2 ? '#f6f1e6' : color, [0, (a + b) / 2, 0], undefined, 28); }
  k.rod(.47, .43, .12, '#d9d2c4', [0, .04, 0], undefined, 28); k.box(.17, .32, .1, '#5b3b28', 0, .22, .37); for (const [y, a] of [[1.0, .5], [1.75, -.4]]) k.add(new T.BoxGeometry(.1, .17, .06), '#29363f', { at: [Math.sin(a) * R(y), y, Math.cos(a) * R(y)], turn: [0, a, 0] });
  k.rod(.36, .36, .06, '#39434c', [0, H + .02, 0], undefined, 28); for (let i = 0; i < 12; i++) { const a = i / 12 * tau; k.rod(.01, .01, .16, '#39434c', [Math.cos(a) * .34, H + .12, Math.sin(a) * .34], undefined, 5); } k.add(new T.TorusGeometry(.34, .013, 6, 32), '#39434c', { at: [0, H + .2, 0], turn: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) { const a = i / 6 * tau; k.rod(.013, .013, .36, '#39434c', [Math.cos(a) * .2, H + .23, Math.sin(a) * .2], undefined, 5); } k.rod(.27, .02, .22, color, [0, H + .52, 0], undefined, 28); k.ball(.045, '#e9c65a', [0, H + .66, 0]);
  return { geo: k.done(), lamp: H + .23 };
}
export function gunGeo(color) {
  const base = new Kit(), b = new Kit(); base.rod(.36, .33, .16, '#77828c', [0, .08, 0], undefined, 24); base.add(new T.SphereGeometry(.33, 24, 10, 0, tau, 0, Math.PI / 2), color, { at: [0, .15, 0], size: [1, .82, 1] });
  for (const s of [-1, 1]) { b.rod(.062, .05, .95, '#59636d', [.5, 0, s * .11], [0, 0, -Math.PI / 2], 14); b.rod(.07, .07, .1, '#39434c', [.97, 0, s * .11], [0, 0, -Math.PI / 2], 14); } return { base: base.done(), barrel: b.done() };
}
export function planeGeo(color) {               // flies along +x
  const k = new Kit(); k.add(new T.LatheGeometry([[0, 1], [.1, .95], [.15, .7], [.16, .2], [.12, -.5], [.05, -1.05], [0, -1.1]].reverse().map(p => new T.Vector2(...p)), 18), '#c9d2d8', { turn: [0, 0, -Math.PI / 2] });
  k.add(new T.SphereGeometry(1, 20, 10), '#c9d2d8', { at: [.2, .02, 0], size: [.27, .035, 1.5] }); for (const s of [-1, 1]) { k.box(.2, .02, .22, color, .2, .045, s * 1.12); k.rod(.075, .06, .42, '#7c8790', [.38, -.01, s * .5], [0, 0, -Math.PI / 2]); k.add(new T.CylinderGeometry(.24, .24, .012, 20), '#eef4f7', { at: [.6, -.01, s * .5], turn: [0, 0, Math.PI / 2] }); }
  k.add(new T.SphereGeometry(1, 14, 8), '#c9d2d8', { at: [-.92, .04, 0], size: [.15, .02, .48] }); k.box(.24, .32, .025, color, -.94, .18, 0, [0, 0, -.25]); k.ball(.1, GLASS, [.55, .1, 0], [1.8, .8, .8]); return k.done();
}
export function shellGeo(color) { const k = new Kit(); k.rod(.09, .09, .3, '#4b545c', [0, 0, 0], [0, 0, -Math.PI / 2]); k.add(new T.ConeGeometry(.09, .2, 14), color, { at: [.25, 0, 0], turn: [0, 0, -Math.PI / 2] }); k.box(.1, .2, .015, color, -.15, 0, 0); k.box(.1, .015, .2, color, -.15, 0, 0); return k.done(); }
export function buoyGeo() { const k = new Kit(); k.add(new T.TorusGeometry(.17, .075, 10, 24), '#ffffff', { at: [0, .03, 0], turn: [Math.PI / 2, 0, 0], tint: (q, p) => { const a = Math.atan2(p.z, p.x); q.set(Math.floor((a / tau + 1) * 8) % 2 ? '#ffffff' : '#dfe9ee'); } }); k.rod(.1, .05, .22, '#ffffff', [0, .14, 0]); k.ball(.07, '#ffffff', [0, .28, 0]); return k.done(); }
