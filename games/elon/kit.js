// The toy box: every person, car, tent and tree is built from a handful of simple shapes, drawn thousands at a time.
import * as T from './vendor/three.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
// Boxes keep a rounded edge of the same size however they are stretched: each corner knows which way it bulges.
function roundBox(frontX = 1, frontZ = 1) {
  const pos = [], nor = [], idx = [], n = 2;                                    // steps round each edge
  const face = (ax, ay, az, s) => {
    const base = pos.length / 3, steps = []; for (const side of [-1, 1]) for (let i = 0; i <= n; i++) steps.push([side, side < 0 ? i / n - 1 : i / n]);
    for (const [sv, b] of steps) for (const [su, a] of steps) {
      const p = [0, 0, 0], d = [0, 0, 0]; p[ax] = su * .5; p[ay] = sv * .5; p[az] = s * .5; d[ax] = a; d[ay] = b; d[az] = s;
      const l = Math.hypot(...d); pos.push(...p); nor.push(d[0] / l, d[1] / l, d[2] / l);
    }
    const w = steps.length; for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = base + j * w + i, b = a + 1, c = a + w, e = c + 1; s > 0 ? idx.push(a, b, e, a, e, c) : idx.push(a, e, b, a, c, e); }
  };
  face(0, 1, 2, 1); face(0, 1, 2, -1); face(2, 0, 1, 1); face(2, 0, 1, -1); face(1, 2, 0, 1); face(1, 2, 0, -1);
  for (let i = 0; i < pos.length; i += 3) if (pos[i + 1] > 0) { pos[i] *= frontX; pos[i + 2] *= frontZ; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); return g;
}
const lathe = (pts, seg) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg);
const arc = Array.from({ length: 5 }, (_, i) => [Math.cos(i / 4 * Math.PI / 2) * .5, Math.sin(i / 4 * Math.PI / 2) - .5]); arc[4][0] = 0.0001;
const SHAPES = {
  box: [roundBox(), 1], cab: [roundBox(.62, .82), 1], roof: [roundBox(1, .02), 1], wedge: [roundBox(.5, .5), 1],
  cyl: [new T.CylinderGeometry(.5, .5, 1, 14)], cone: [new T.CylinderGeometry(.02, .5, 1, 14)], tub: [new T.CylinderGeometry(.5, .38, 1, 14)], leg: [new T.CylinderGeometry(.5, .36, 1, 7)],
  sph: [new T.SphereGeometry(.5, 14, 10)], ball: [new T.SphereGeometry(.5, 9, 6)], dot: [new T.SphereGeometry(.5, 6, 4)], big: [new T.SphereGeometry(.5, 32, 20)], hemi: [lathe(arc, 14)],
  tor: [new T.TorusGeometry(.42, .08, 6, 18)], ring: [new T.TorusGeometry(.485, .015, 5, 48)], hoop: [new T.TorusGeometry(.485, .012, 5, 28, Math.PI)], arch: [new T.TorusGeometry(.4, .1, 6, 14, Math.PI)], smile: [new T.TorusGeometry(.4, .1, 4, 6, Math.PI)],
  body: [lathe([[.0001, -.5], [.4, -.5], [.5, -.42], [.46, -.05], [.44, .25], [.36, .42], [.2, .5], [.0001, .5]], 10)],
  limb: [lathe([[.0001, -.5], [.44, -.38], [.44, .38], [.0001, .5]], 7)],
};
const LOOSE = new Set(['tor', 'ring', 'hoop', 'arch', 'smile']);                     // mostly holes, so nobody hides behind them

export function random(seed) { let a = seed >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.in = (a, b) => a + r() * (b - a); r.pick = l => l[Math.floor(r() * l.length)]; r.chance = p => r() < p; r.shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return r; }

const colours = new Map(), tint = hex => { let c = colours.get(hex); if (!c) { const k = new T.Color(hex); colours.set(hex, c = [k.r, k.g, k.b]); } return c; };
const q = new T.Quaternion(), e = new T.Euler(), up = V(0, 1, 0), t1 = V(), t2 = V(), one = V(1, 1, 1);

export class Kit {
  constructor() { this.solid = {}; this.glass = {}; this.all = []; this.blocks = []; this.movers = []; this.signs = []; this.height = () => 0; }
  // A pen draws shapes relative to a spot on the ground, facing ry. Zero faces the viewer.
  at(x, z, ry = 0, y = 0, s = 1) { return new Pen(this, new T.Matrix4().compose(V(x, y + this.height(x, z), z), q.setFromEuler(e.set(0, ry, 0)), V(s, s, s)), s); }
  block(x, z, w, d = w, ry = 0) { this.blocks.push([x, z, w / 2, d / 2, Math.cos(ry), Math.sin(ry)]); }
  free(x, z, r) { for (const [bx, bz, w, d, c, s] of this.blocks) { const dx = x - bx, dz = z - bz; if (Math.abs(dx * c - dz * s) < w + r && Math.abs(dx * s + dz * c) < d + r) return false; } return true; }
  mover(fn) { this.movers.push(fn); return this.movers.length; }              // shapes given this number travel along together
}

const NONE = {};
export class Pen {
  constructor(kit, m, s = 1) { this.kit = kit; this.m = m; this.s = s; this.mv = 0; this.sway = 0; this.hop = 0; this.phase = 0; this.speed = 3; this.owner = null; this.tag = 0; this.base = t1.setFromMatrixPosition(m).toArray(); }
  // Step to another spot inside this one, and draw from there.
  on(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
    const p = new Pen(this.kit, this.m.clone().multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(s, s, s))), this.s * s);
    p.mv = this.mv; p.sway = this.sway; p.hop = this.hop; p.phase = this.phase; p.speed = this.speed; p.owner = this.owner; p.base = this.base; return p;
  }
  put(shape, x, y, z, w, h, d, col, o = NONE) {
    const local = new T.Matrix4().compose(t1.set(x, y, z), o.quat ?? q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), t2.set(w, h, d)); local.premultiply(this.m);
    const r = { shape, m: local, col: tint(col), glow: o.glow || 0, base: this.base, sway: this.sway, hop: this.hop, phase: this.phase, speed: o.speed ?? this.speed, mv: this.mv, owner: this.owner };
    if (o.turn) { r.pivot = V(...o.turn.at).applyMatrix4(this.m).toArray(); r.amp = o.turn.amp; const a = t1.set(...(o.turn.axis || [0, 0, 1])).transformDirection(this.m); r.axis = [a.x, a.y, a.z]; r.spin = o.turn.spin; }
    const bin = o.glass ? this.kit.glass : this.kit.solid; (bin[shape] ??= []).push(r);
    if (!o.glass && !LOOSE.has(shape) && !this.mv) this.kit.all.push(r);
    return this;
  }
  // These stand on y. Balls and rings are centred on it.
  box(x, y, z, w, h, d, c, o) { return this.put('box', x, y + h / 2, z, w, h, d, c, o); }
  cab(x, y, z, w, h, d, c, o) { return this.put('cab', x, y + h / 2, z, w, h, d, c, o); }
  roof(x, y, z, w, h, d, c, o) { return this.put('roof', x, y + h / 2, z, w, h, d, c, o); }
  wedge(x, y, z, w, h, d, c, o) { return this.put('wedge', x, y + h / 2, z, w, h, d, c, o); }
  cyl(x, y, z, w, h, c, o) { return this.put('cyl', x, y + h / 2, z, w, h, o?.d ?? w, c, o); }
  cone(x, y, z, w, h, c, o) { return this.put('cone', x, y + h / 2, z, w, h, o?.d ?? w, c, o); }
  tub(x, y, z, w, h, c, o) { return this.put('tub', x, y + h / 2, z, w, h, o?.d ?? w, c, o); }
  hemi(x, y, z, w, h, c, o) { return this.put('hemi', x, y + h / 2, z, w, h, o?.d ?? w, c, o); }
  sph(x, y, z, w, c, o) { return this.put(w * this.s > 2.4 ? 'big' : w < .4 ? 'ball' : 'sph', x, y, z, w, o?.h ?? w, o?.d ?? w, c, o); }
  dot(x, y, z, w, c, o) { return this.put('dot', x, y, z, w, o?.h ?? w, o?.d ?? w, c, o); }
  tor(x, y, z, w, c, o) { return this.put('tor', x, y, z, w, w, o?.d ?? w, c, o); }
  // A round bar from one point to another.
  bar(a, b, r, c, o = NONE, shape = 'limb') {
    const d = t1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), quat = new T.Quaternion().setFromUnitVectors(up, d.divideScalar(len || 1));
    return this.put(shape, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r * 2, len + (shape === 'limb' ? r : 0), r * 2, c, { ...o, quat });
  }
  sign(text, x, y, z, w, h, o = {}) {
    const m = new T.Matrix4().compose(V(x, y + h / 2, z), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), one).premultiply(this.m);
    this.kit.signs.push({ text, m, w, h, ...o }); if (!o.bare) this.box(x, y, z - .06, w, h, .1, o.back || o.bg || '#ffffff', { rx: o.rx, ry: o.ry, rz: o.rz }); return this;
  }
}

// ---- Drawing it ----
const HEAD = `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iCol; attribute vec4 iPiv; attribute vec4 iBase; attribute vec4 iAnim; attribute vec4 iAxis;
uniform float uTime; uniform vec4 uPoke; uniform vec3 uMove[12]; varying vec4 vCol; varying vec3 vAt; varying vec3 vOut;
vec3 turnBy(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }
vec3 gN;
vec3 place(vec3 p, vec3 n){
  vec3 X=vec3(iA.x,iB.x,iC.x), Y=vec3(iA.y,iB.y,iC.y), Z=vec3(iA.z,iB.z,iC.z), O=vec3(iA.w,iB.w,iC.w), L=max(vec3(length(X),length(Y),length(Z)),vec3(1e-5));
  #ifdef ROUND
    float r=min(.09,min(L.x,min(L.y,L.z))*.3); vec3 q=p*(1.-2.*r/L)+n*r/L; gN=X/L.x*n.x+Y/L.y*n.y+Z/L.z*n.z;
  #else
    vec3 q=p; gN=X/L.x*(n.x/L.x)+Y/L.y*(n.y/L.y)+Z/L.z*(n.z/L.z);
  #endif
  vec3 w=X*q.x+Y*q.y+Z*q.z+O;
  float t=uTime*iAnim.y+iAnim.x, a=iPiv.w>50. ? t*(iPiv.w-100.) : iPiv.w*sin(t);
  if(iPiv.w!=0.){ w=iPiv.xyz+turnBy(w-iPiv.xyz,iAxis.xyz,a); gN=turnBy(gN,iAxis.xyz,a); }
  float s=iAnim.z*sin(uTime*iAnim.y*.5+iAnim.x*1.7);
  if(s!=0.){ w=iBase.xyz+turnBy(w-iBase.xyz,vec3(0,0,1),s); gN=turnBy(gN,vec3(0,0,1),s); }
  float up=iAnim.w*abs(sin(t*.5+.4));
  if(uPoke.w>0. && distance(iBase.xz,uPoke.xz)<.02) up+=uPoke.w;
  w.y+=up; vec3 go=iAxis.w>0.?uMove[int(iAxis.w+.5)-1]:vec3(0); w+=go; vAt=w; vOut=vec3(iBase.w);
  gN=normalize(gN); return w; }
`;
const uniforms = { uTime: { value: 0 }, uPoke: { value: new Float32Array(4) }, uMove: { value: Array.from({ length: 12 }, () => V()) } };
export const clock = uniforms;
const dress = (mat, round, depth) => {
  if (round) mat.defines = { ...mat.defines, ROUND: '' };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 placed=place(position,normal); vec3 objectNormal=gN; vCol=iCol;')
      .replace('#include <begin_vertex>', depth ? 'vec3 transformed=place(position,normal); if(iAxis.w>0.) transformed.y-=900.;' : 'vec3 transformed=placed;');
    if (!depth) s.fragmentShader = 'varying vec4 vCol; varying vec3 vAt; varying vec3 vOut;\n' + s.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vCol.rgb; float low=clamp((vAt.y-vOut.x)/.55,0.,1.); diffuseColor.rgb*=mix(.62,1.,low*(2.-low));')
      .replace('#include <opaque_fragment>', 'float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.); outgoingLight+=rim*(diffuseColor.rgb*.35+.03); outgoingLight=mix(outgoingLight,vCol.rgb*1.25,vCol.a);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => (depth ? 'd' : 'c') + !!round; return mat;
};
const mats = {};
const material = (round, glass) => mats[`${!!round}${!!glass}`] ??= dress(new T.MeshStandardMaterial({ roughness: glass ? .15 : .5, metalness: 0, transparent: !!glass, opacity: glass ? .22 : 1, depthWrite: !glass }), round);
const shade = round => mats['s' + !!round] ??= dress(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), round, true);

function batch(shape, list, glass) {
  const [src, round] = SHAPES[shape], g = new T.InstancedBufferGeometry(), n = list.length;
  g.index = src.index; g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); g.instanceCount = n;
  const f = () => new Float32Array(n * 4), A = f(), B = f(), C = f(), Col = f(), Piv = f(), Base = f(), Anim = f(), Axis = f();
  list.forEach((r, i) => {
    const k = i * 4, m = r.m.elements;
    A.set([m[0], m[4], m[8], m[12]], k); B.set([m[1], m[5], m[9], m[13]], k); C.set([m[2], m[6], m[10], m[14]], k);
    Col.set([...r.col, r.glow], k); Piv.set(r.pivot ? [...r.pivot, r.spin ? 100 + r.amp : r.amp] : [0, 0, 0, 0], k);
    Base.set([...r.base, r.base[1]], k); Anim.set([r.phase, r.speed, r.sway, r.hop], k); Axis.set([...(r.axis || [0, 0, 1]), r.mv], k);
  });
  for (const [name, a] of Object.entries({ iA: A, iB: B, iC: C, iCol: Col, iPiv: Piv, iBase: Base, iAnim: Anim, iAxis: Axis })) g.setAttribute(name, new T.InstancedBufferAttribute(a, 4));
  const mesh = new T.Mesh(g, material(round, glass)); mesh.frustumCulled = false; mesh.castShadow = !glass; mesh.receiveShadow = !glass; mesh.customDepthMaterial = shade(round); if (glass) mesh.renderOrder = 5; return mesh;
}
function signMesh({ text, m, w, h, bg = '#ffffff', ink = '#15171c', glow, font = '"Bagel Fat One"', draw }) {
  const c = document.createElement('canvas'), k = Math.min(110, 1024 / w); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (draw) draw(x, c.width, c.height); else {
    const lines = text.split('\n'); let size = c.height / lines.length * .74; x.font = `${size}px ${font}`; const wide = Math.max(...lines.map(l => x.measureText(l).width)); if (wide > c.width * .9) { size *= c.width * .9 / wide; x.font = `${size}px ${font}`; }
    lines.forEach((l, i) => x.fillText(l, c.width / 2, c.height * (i + .5) / lines.length + size * .05));
  }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const mesh = new T.Mesh(new T.PlaneGeometry(w * .97, h * .94), new T.MeshStandardMaterial({ map, roughness: .6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow ? .9 : .3 }));
  mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.receiveShadow = true; return mesh;
}
export function meshes(kit) {
  const out = []; for (const [s, l] of Object.entries(kit.solid)) out.push(batch(s, l)); for (const [s, l] of Object.entries(kit.glass)) out.push(batch(s, l, true));
  return [...out, ...kit.signs.map(signMesh)];
}

// ---- Who can be seen from where the viewer sits ----
const PITCH = 41 * Math.PI / 180; export const pitch = PITCH;
export const toEye = V(0, Math.sin(PITCH), Math.cos(PITCH));
export class Sight {
  constructor(kit) {
    this.cells = new Map(); const S = this.size = 3, inv = new T.Matrix4();
    for (const r of kit.all) {                     // file each shape under the patch of screen it covers
      const m = r.m.elements, cx = m[12], cy = m[13] * Math.cos(PITCH) - m[14] * Math.sin(PITCH), rad = Math.hypot(m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]) / 2;
      const it = { inv: inv.copy(r.m).invert().elements.slice(), owner: r.owner, round: ['sph', 'ball', 'dot', 'big', 'limb', 'body'].includes(r.shape), cyl: ['cyl', 'cone', 'tub', 'leg', 'hemi'].includes(r.shape), tall: { cone: .5, cab: .8, roof: .5, wedge: .7 }[r.shape] };
      for (let i = Math.floor((cx - rad) / S); i <= Math.floor((cx + rad) / S); i++) for (let j = Math.floor((cy - rad) / S); j <= Math.floor((cy + rad) / S); j++) { const k = i * 4096 + j; (this.cells.get(k) ?? this.cells.set(k, []).get(k)).push(it); }
    }
  }
  clear(x, y, z, owner) {                          // is anything between this point and the viewer?
    const S = this.size, cell = this.cells.get(Math.floor(x / S) * 4096 + Math.floor((y * Math.cos(PITCH) - z * Math.sin(PITCH)) / S)); if (!cell) return true;
    const dx = 0, dy = toEye.y, dz = toEye.z;
    for (const { inv: m, owner: o, round, cyl, tall } of cell) {
      if (o === owner) continue;
      const px = m[0] * x + m[4] * y + m[8] * z + m[12], py = m[1] * x + m[5] * y + m[9] * z + m[13], pz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const vx = m[0] * dx + m[4] * dy + m[8] * dz, vy = m[1] * dx + m[5] * dy + m[9] * dz, vz = m[2] * dx + m[6] * dy + m[10] * dz;
      if (round) { const a = vx * vx + vy * vy + vz * vz, b = px * vx + py * vy + pz * vz, c = px * px + py * py + pz * pz - .25, d = b * b - a * c; if (d > 0 && -b + Math.sqrt(d) > 0) return false; continue; }
      let lo = 0, hi = 1e9;
      const slab = (p, v) => { if (Math.abs(v) < 1e-9) { if (Math.abs(p) > .5) hi = -1; return; } const a = (-.5 - p) / v, b = (.5 - p) / v; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); };
      slab(py, vy); if (cyl) { const a = vx * vx + vz * vz, b = px * vx + pz * vz, c = px * px + pz * pz - .25 * (tall || 1), d = b * b - a * c; if (d <= 0) continue; const s = Math.sqrt(d); lo = Math.max(lo, (-b - s) / a); hi = Math.min(hi, (-b + s) / a); } else { slab(px, vx); slab(pz, vz); }
      if (hi > lo) return false;
    }
    return true;
  }
}
