// The toy box: every person, car, tent and tree is built from a handful of simple shapes, drawn thousands at a time.
import * as T from './vendor/three.js';

const PITCH = 41 * Math.PI / 180;
const V = (x, y, z) => new T.Vector3(x, y, z);
// Boxes keep a rounded edge of the same size however they are stretched: each corner knows which way it bulges.
function roundBox(n, frontX = 1, frontZ = 1) {
  const pos = [], nor = [], idx = [];                                          // n is the steps round each edge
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
const arc = n => { const a = Array.from({ length: n }, (_, i) => [Math.cos(i / (n - 1) * Math.PI / 2) * .5, Math.sin(i / (n - 1) * Math.PI / 2) - .5]); a[n - 1][0] = .0001; return a; };
const limb = hi => hi ? [[.0001, -.5], [.25, -.465], [.43, -.39], [.5, -.28], [.5, .28], [.43, .39], [.25, .465], [.0001, .5]] : [[.0001, -.5], [.44, -.38], [.44, .38], [.0001, .5]];
// Push a shape's surface in and out, then work out how the light falls on it again.
const lumpy = (g, fn) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], k = fn(...v); p.setXYZ(i, v[0] * k, v[1] * (k * .5 + .5), v[2] * k); } const old = g.attributes.normal.array.slice(); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (Math.abs(p.getX(i)) < 1e-3 && Math.abs(p.getZ(i)) < 1e-3) n.setXYZ(i, old[i * 3], old[i * 3 + 1], old[i * 3 + 2]); return g; };
const leaves = (x, y, z) => 1 + .09 * Math.sin(x * 15 + 1) * Math.sin(y * 17 + z * 5) + .07 * Math.sin(z * 19 + x * 7) * Math.cos(y * 13), boughs = (x, y, z) => { const a = Math.atan2(z, x); return 1 + (.5 - y) * (.13 * Math.cos(a * 9) + .05 * Math.cos(a * 4 + 1)); };
// Everything comes twice: light for the whole picture, and finely modelled for close up.
const shapes = hi => ({
  box: [roundBox(hi ? 3 : 2), 1], cab: [roundBox(hi ? 3 : 2, .62, .82), 1], roof: [roundBox(2, 1, .02), 1], wedge: [roundBox(2, .5, .5), 1],
  cyl: [new T.CylinderGeometry(.5, .5, 1, hi ? 32 : 16)], cone: [new T.CylinderGeometry(.02, .5, 1, hi ? 32 : 16)], tub: [new T.CylinderGeometry(.5, .38, 1, hi ? 28 : 14)], leg: [new T.CylinderGeometry(.5, .36, 1, hi ? 16 : 7)],
  sph: [new T.SphereGeometry(.5, hi ? 26 : 14, hi ? 18 : 10)], ball: [new T.SphereGeometry(.5, hi ? 16 : 9, hi ? 11 : 6)], dot: [new T.SphereGeometry(.5, hi ? 12 : 6, hi ? 8 : 4)], big: [new T.SphereGeometry(.5, hi ? 56 : 36, hi ? 36 : 22)], hemi: [lathe(arc(hi ? 9 : 5), hi ? 26 : 14)],
  tor: [new T.TorusGeometry(.42, .08, hi ? 12 : 6, hi ? 36 : 18)], ring: [new T.TorusGeometry(.485, .015, 6, 64)], hoop: [new T.TorusGeometry(.485, .012, 6, 40, Math.PI)], arch: [new T.TorusGeometry(.4, .1, hi ? 10 : 6, hi ? 24 : 14, Math.PI)], smile: [new T.TorusGeometry(.4, .1, hi ? 7 : 4, hi ? 14 : 6, Math.PI)],
  body: [lathe([[.0001, -.5], [.4, -.5], [.47, -.47], [.5, -.4], [.47, -.18], [.455, .05], [.44, .22], [.38, .36], [.27, .45], [.16, .5], [.0001, .5]], hi ? 24 : 10)], limb: [lathe(limb(hi), hi ? 14 : 7)],
  leaf: [lumpy(new T.SphereGeometry(.5, hi ? 30 : 16, hi ? 22 : 11), leaves)], pine: [lumpy(new T.CylinderGeometry(.02, .5, 1, hi ? 54 : 27, hi ? 5 : 2), boughs)],
});
const LOW = shapes(false); let HIGH;

export function random(seed) { let a = seed >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.in = (a, b) => a + r() * (b - a); r.pick = l => l[Math.floor(r() * l.length)]; r.chance = p => r() < p; r.shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return r; }

const colours = new Map(), tint = hex => { let c = colours.get(hex); if (!c) { const k = new T.Color(hex); colours.set(hex, c = [k.r, k.g, k.b]); } return c; };
const q = new T.Quaternion(), e = new T.Euler(), up = V(0, 1, 0), t1 = V(), t2 = V(), one = V(1, 1, 1);

export class Kit {
  constructor() { this.solid = {}; this.glass = {}; this.all = []; this.blocks = []; this.movers = []; this.signs = []; this.halo = {}; this.night = false; this.height = () => 0; }
  // A pen draws shapes relative to a spot on the ground, facing ry. Zero faces the viewer.
  at(x, z, ry = 0, y = 0, s = 1) { return new Pen(this, new T.Matrix4().compose(V(x, y + this.height(x, z), z), q.setFromEuler(e.set(0, ry, 0)), V(s, s, s)), s); }
  block(x, z, w, d = w, ry = 0) { this.blocks.push([x, z, w / 2, d / 2, Math.cos(ry), Math.sin(ry)]); }
  free(x, z, r) { for (const [bx, bz, w, d, c, s] of this.blocks) { const dx = x - bx, dz = z - bz; if (Math.abs(dx * c - dz * s) < w + r && Math.abs(dx * s + dz * c) < d + r) return false; } return true; }
  mover(fn) { this.movers.push(fn); return this.movers.length; }              // shapes given this number travel along together
}

const NONE = {};
// What things are made of. It decides how they shine and what their surface looks like close up.
export const M = { toy: 0, skin: 1, cloth: 2, hair: 3, gloss: 4, wood: 5, leaf: 6, metal: 7, rough: 8 };
const MADE = new Map([...['#a8713f', '#7f5530', '#6d4a30', '#8a5a30', '#7a5233', '#9a6236', '#7f4e2a', '#6b4226', '#b98a58', '#a97a4a', '#7a5534', '#6b4a30', '#a57a4c', '#8f6740'].map(c => [c, 5]), ...['#8f979f', '#9aa1a8', '#cfd4da', '#b9bec5', '#aeb6be', '#d9dee3'].map(c => [c, 7]), ...['#1d2731'].map(c => [c, 4])]);
export class Pen {
  constructor(kit, m, s = 1) { this.kit = kit; this.m = m; this.s = s; this.mv = 0; this.sway = 0; this.hop = 0; this.phase = 0; this.speed = 3; this.owner = null; this.mat = null; this.look = null; this.fine = false; this.base = t1.setFromMatrixPosition(m).toArray(); }
  // Step to another spot inside this one, and draw from there.
  on(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
    const p = new Pen(this.kit, this.m.clone().multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(s, s, s))), this.s * s);
    p.mv = this.mv; p.sway = this.sway; p.hop = this.hop; p.phase = this.phase; p.speed = this.speed; p.owner = this.owner; p.base = this.base; p.mat = this.mat; p.look = this.look; p.fine = this.fine; return p;
  }
  put(shape, x, y, z, w, h, d, col, o = NONE) {
    const local = new T.Matrix4().compose(t1.set(x, y, z), o.quat ?? q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), t2.set(w, h, d)); local.premultiply(this.m);
    const r = { shape, m: local, col: tint(col), glow: o.glow || 0, base: this.base, sway: this.sway, hop: this.hop, phase: this.phase, speed: o.speed ?? this.speed, mv: this.mv, owner: this.owner, fine: o.fine || this.fine };
    const k = this.look; r.mat = o.mat ?? (k ? (col === k.skin ? 1 : col === k.hair ? 3 : this.mat ?? 2) : this.mat ?? MADE.get(col) ?? 0);
    if (o.turn) { r.pivot = V(...o.turn.at).applyMatrix4(this.m).toArray(); r.amp = o.turn.amp; const a = t1.set(...(o.turn.axis || [0, 0, 1])).transformDirection(this.m); r.axis = [a.x, a.y, a.z]; r.spin = o.turn.spin; }
    const bin = o.glass ? this.kit.glass : this.kit.solid; (bin[shape] ??= []).push(r); r.shape = shape;
    if (!r.fine) this.kit.all.push(r);
    if (this.kit.night && r.glow >= .9 && !o.glass && (shape === 'dot' || shape === 'ball' || shape === 'sph')) { const m = local.clone().scale(t2.set(4.2, 4.2, 4.2)); (this.kit.halo.ball ??= []).push({ ...r, m }); }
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
uniform float uTime; uniform vec4 uPoke; uniform vec3 uMove[12]; varying vec4 vCol; varying vec3 vAt; varying vec3 vIn;
vec3 turnBy(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }
vec3 gN;
vec3 place(vec3 p, vec3 n){
  vec3 X=vec3(iA.x,iB.x,iC.x), Y=vec3(iA.y,iB.y,iC.y), Z=vec3(iA.z,iB.z,iC.z), O=vec3(iA.w,iB.w,iC.w), L=max(vec3(length(X),length(Y),length(Z)),vec3(1e-5));
  #ifdef ROUND
    float r=min(.09,min(L.x,min(L.y,L.z))*.3); vec3 q=p*(1.-2.*r/L)+n*r/L; gN=X/L.x*n.x+Y/L.y*n.y+Z/L.z*n.z;
  #else
    vec3 q=p; gN=X/L.x*(n.x/L.x)+Y/L.y*(n.y/L.y)+Z/L.z*(n.z/L.z);
  #endif
  vIn=q*L; vec3 w=X*q.x+Y*q.y+Z*q.z+O;
  float t=uTime*iAnim.y+iAnim.x, a=iPiv.w>50. ? t*(iPiv.w-100.) : iPiv.w*sin(t);
  if(iPiv.w!=0.){ w=iPiv.xyz+turnBy(w-iPiv.xyz,iAxis.xyz,a); gN=turnBy(gN,iAxis.xyz,a); }
  float s=iAnim.z*sin(uTime*iAnim.y*.5+iAnim.x*1.7);
  if(s!=0.){ w=iBase.xyz+turnBy(w-iBase.xyz,vec3(0,0,1),s); gN=turnBy(gN,vec3(0,0,1),s); }
  float up=iAnim.w*abs(sin(t*.5+.4));
  if(uPoke.w>0. && distance(iBase.xz,uPoke.xz)<.02) up+=uPoke.w;
  w.y+=up; vec3 go=iAxis.w>0.?uMove[int(iAxis.w+.5)-1]:vec3(0); w+=go; vAt=w;
  gN=normalize(gN); return w; }
`;
const V4 = () => ({ value: new Float32Array(4) });
const uniforms = { uTime: { value: 0 }, uPoke: V4(), uMove: { value: Array.from({ length: 12 }, () => V()) }, uFine: { value: 0 }, uTall: { value: null }, uWarm: { value: 1 } };
export const clock = uniforms;
// Shared by people, ground and water: noise, bumps, and the soft darkness where things crowd together.
export const LOOKS = `uniform float uFine; uniform sampler2D uTall;
float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*13.7); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 bumped(vec3 at, vec3 n, float h){ vec3 sx=dFdx(at), sy=dFdy(at), a=cross(sy,n), b=cross(n,sx); float d=dot(sx,a); return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b)); }
float nook(vec3 w){ vec2 uv=vec2(w.x,-w.z)/100.+.5; float a=textureLod(uTall,uv,1.6).r*10.-w.y, b=textureLod(uTall,uv,3.6).r*10.-w.y; return 1.-.46*smoothstep(.02,1.5,a)-.34*smoothstep(.05,1.9,b); }
`;
const dress = (mat, round, kind) => {
  if (round) mat.defines = { ...mat.defines, ROUND: '' };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms); const still = kind === 'd' || kind === 'h';
    s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 placed=place(position,normal); vec3 objectNormal=gN; vCol=iCol;')
      .replace('#include <begin_vertex>', still ? 'vec3 transformed=place(position,normal); if(iAxis.w>0.) transformed.y-=900.;' : 'vec3 transformed=placed;');
    if (kind === 'h') s.fragmentShader = 'varying vec3 vAt;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor=vec4(vec3(clamp(vAt.y/10.,0.,1.)),1.);').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
    if (still) return;
    s.fragmentShader = 'varying vec4 vCol; varying vec3 vAt; varying vec3 vIn;\n' + LOOKS + s.fragmentShader
      .replace('#include <color_fragment>', `diffuseColor.rgb=vCol.rgb; int made=int(floor(vCol.a+.001)); float shine=clamp((vCol.a-float(made))*1.02,0.,1.), rough=.42, metal=0., lift=0.;
        if(made==1) rough=.5; else if(made==2) rough=.86; else if(made==3) rough=.46; else if(made==4) rough=.16; else if(made==5) rough=.66; else if(made==6) rough=.78; else if(made==7){ rough=.3; metal=.55; } else if(made==8) rough=.93;
        #ifndef USE_TRANSMISSION
        if(made==5) diffuseColor.rgb*=.8+.34*vn(vec2(vIn.x+vIn.z,vIn.y)*vec2(6.,6.)+vn(vIn.xz*3.)*2.);
        if(made==6) diffuseColor.rgb*=.72+.5*vn(vAt.xz*3.2+vAt.y*2.7);
        if(uFine>0.){
          if(made==2){ vec2 c=vIn.xy*62.+vIn.z*40.; lift=sin(c.x)*sin(c.y)*.0022+vn(vIn.xy*9.+vIn.z*7.)*.028; diffuseColor.rgb*=1.+uFine*(.09*sin(c.x)*sin(c.y)-.02); }
          else if(made==3){ float a=atan(vIn.x,vIn.z+.02), k=vn(vec2(a*13.,vIn.y*2.5))+.6*vn(vec2(a*31.,vIn.y*4.)); lift=k*.017; diffuseColor.rgb*=1.+uFine*(k-.8)*.42; }
          else if(made==5) lift=vn(vec2((vIn.x+vIn.z)*5.,vIn.y*42.))*.008;
          else if(made==6){ float k=vn(vAt.xy*13.+vAt.z*9.); lift=k*.05; diffuseColor.rgb*=1.+uFine*(k-.5)*.55; }
          else if(made==8){ float k=vn(vAt.xz*21.+vAt.y*17.); lift=k*.014; diffuseColor.rgb*=1.+uFine*(k-.5)*.13; }
          lift*=uFine;
        }
        #endif
        float ao=nook(vAt); diffuseColor.rgb*=mix(vec3(.6,.56,.64)*ao,vec3(1.),ao);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', 'if(lift!=0.) normal=bumped(-vViewPosition,normal,lift);')
      .replace('#include <opaque_fragment>', `float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.); outgoingLight+=rim*(diffuseColor.rgb*(made==2?.5:.32)+.02); if(made==1) outgoingLight+=diffuseColor.rgb*vec3(.13,.035,.02)*(.5+rim);
        outgoingLight=mix(outgoingLight,vCol.rgb*1.25,shine);\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => kind + !!round; return mat;
};
const mats = {}, black = { color: '#000' };
const make = { c: () => new T.MeshStandardMaterial({ roughness: .5 }), g: () => new T.MeshStandardMaterial({ roughness: .1, transparent: true, opacity: .2, depthWrite: false }), d: () => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), h: () => new T.MeshBasicMaterial(black) };
const material = (kind, round) => mats[kind + !!round] ??= dress(make[kind](), round, kind);
// A soft glow round each bulb after dark.
const glow = () => mats.halo ??= (() => { const m = new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }); m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = HEAD + 'varying vec3 vN;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=place(position,normal); vN=normalMatrix*gN; vCol=iCol;'); s.fragmentShader = 'varying vec4 vCol; varying vec3 vN;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float k=max(normalize(vN).z,0.); gl_FragColor=vec4(vCol.rgb,k*k*k*.42);'); }; return m; })();

const NAMES = ['iA', 'iB', 'iC', 'iCol', 'iPiv', 'iBase', 'iAnim', 'iAxis'], WORDS = 32;
function pack(list) {
  const a = new Float32Array(list.length * WORDS);
  list.forEach((r, i) => { const m = r.m.elements; a.set([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], ...r.col, (r.mat || 0) + Math.min(.98, r.glow), ...(r.pivot ? [...r.pivot, r.spin ? 100 + r.amp : r.amp] : [0, 0, 0, 0]), ...r.base, r.base[1], r.phase, r.speed, r.sway, r.hop, ...(r.axis || [0, 0, 1]), r.mv], i * WORDS); });
  return a;
}
function mesh(shape, data, count, kind, hi) {
  const [src, round] = (hi ? HIGH ??= shapes(true) : LOW)[shape], g = new T.InstancedBufferGeometry(), b = new T.InstancedInterleavedBuffer(data, WORDS);
  g.index = src.index; g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); g.instanceCount = count; NAMES.forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(b, 4, i * 4)));
  const m = new T.Mesh(g, kind === 'halo' ? glow() : material(kind, round)); m.frustumCulled = false; m.castShadow = kind === 'c' && !hi; m.receiveShadow = kind === 'c'; m.customDepthMaterial = material('d', round); m.userData = { buffer: b, tall: kind === 'c' && material('h', round) }; if (kind !== 'c') m.renderOrder = kind === 'g' ? 5 : 6; return m;
}
// Everything, drawn at one level of detail.
export function meshes(kit, hi = false) {
  const out = [], all = (bin, kind) => { for (const [s, l] of Object.entries(bin || {})) { const keep = hi ? l : l.filter(r => !r.fine); if (keep.length) out.push(mesh(s, pack(keep), keep.length, kind, hi)); } };
  all(kit.solid, 'c'); all(kit.glass, 'g'); all(kit.halo, 'halo'); return [...out, ...kit.signs.map(signMesh)];
}
// Close up: finely modelled shapes, but only the ones inside the window.
export function closeUp(kit) {
  const sets = Object.entries(kit.solid).map(([s, l]) => { const data = pack(l), n = l.length, where = new Float32Array(n * 3); l.forEach((r, i) => { const m = r.m.elements; where.set(r.mv ? [0, 0, 1e9] : [m[12], m[13] * Math.cos(PITCH) - m[14] * Math.sin(PITCH), Math.hypot(m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]) / 2 + (r.pivot ? 1 : .2)], i * 3); }); const m = mesh(s, new Float32Array(n * WORDS), 0, 'c', true); m.userData.buffer.setUsage(T.DynamicDrawUsage); return { data, where, n, m }; });
  return { list: sets.map(s => s.m), cull(x0, x1, v0, v1) { for (const { data, where, n, m } of sets) { const b = m.userData.buffer, a = b.array; let c = 0; for (let i = 0; i < n; i++) { const x = where[i * 3], v = where[i * 3 + 1], r = where[i * 3 + 2]; if (x + r < x0 || x - r > x1 || v + r < v0 || v - r > v1) continue; a.set(data.subarray(i * WORDS, i * WORDS + WORDS), c++ * WORDS); } m.geometry.instanceCount = c; m.visible = c > 0; b.clearUpdateRanges(); b.addUpdateRange(0, c * WORDS); b.needsUpdate = true; } } };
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
// ---- Who can be seen from where the viewer sits ----
export const pitch = PITCH;
export const toEye = V(0, Math.sin(PITCH), Math.cos(PITCH));
const ROUND = new Set(['sph', 'ball', 'dot', 'big', 'limb', 'body', 'leaf']), TUBE = new Set(['cyl', 'cone', 'tub', 'leg', 'hemi', 'pine']);
export class Sight {
  constructor(kit) {
    this.cells = new Map(); const S = this.size = 2, inv = new T.Matrix4(), c = Math.cos(PITCH), s = Math.sin(PITCH); this.paths = new Set();
    const routes = kit.movers.map(f => { const l = []; for (let t = 0; t < 420; t += .2) { const [x, y, z] = f(t); l.push([x, y * c - z * s]); } return l; }), boxes = new Map();
    for (const r of [...kit.all, ...Object.values(kit.glass).flat()]) {      // file each shape under the patch of screen it covers
      const m = r.m.elements, cx = m[12], cy = m[13] * c - m[14] * s, rad = Math.hypot(m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]) / 2 + (r.shape === 'leaf' || r.shape === 'pine' ? .1 : 0);
      if (r.mv) { const b = boxes.get(r.mv) ?? boxes.set(r.mv, [1e9, -1e9, 1e9, -1e9]).get(r.mv); b[0] = Math.min(b[0], cx - rad); b[1] = Math.max(b[1], cx + rad); b[2] = Math.min(b[2], cy - rad); b[3] = Math.max(b[3], cy + rad); continue; }
      const it = { inv: inv.copy(r.m).invert().elements.slice(), owner: r.owner, round: ROUND.has(r.shape), cyl: TUBE.has(r.shape) };
      if (r.amp && !r.owner) { const p = r.pivot, d = Math.hypot(cx - p[0], m[13] - p[1], m[14] - p[2]) * (r.spin ? 1 : Math.min(1, r.amp * 1.2)) + rad, [x, v] = r.spin ? [p[0], p[1] * c - p[2] * s] : [cx, cy]; for (let i = Math.floor(x - d); i <= x + d; i++) for (let j = Math.floor(v - d); j <= v + d; j++) this.paths.add(i * 4096 + j); }   // and wherever swinging things swing
      for (let i = Math.floor((cx - rad) / S); i <= Math.floor((cx + rad) / S); i++) for (let j = Math.floor((cy - rad) / S); j <= Math.floor((cy + rad) / S); j++) { const k = i * 4096 + j; (this.cells.get(k) ?? this.cells.set(k, []).get(k)).push(it); }
    }
    for (const [mv, b] of boxes) for (const [x, v] of routes[mv - 1]) for (let i = Math.floor(b[0] + x); i <= b[1] + x; i++) for (let j = Math.floor(b[2] + v); j <= b[3] + v; j++) this.paths.add(i * 4096 + j);   // wherever moving things ever go
  }
  // What is between this point and the viewer? 0 for nothing, 1 for a person, 2 for a thing.
  cover(x, y, z) {
    const S = this.size, v = y * Math.cos(PITCH) - z * Math.sin(PITCH); if (this.paths.has(Math.floor(x) * 4096 + Math.floor(v))) return 2;
    const cell = this.cells.get(Math.floor(x / S) * 4096 + Math.floor(v / S)); if (!cell) return 0; let worst = 0;
    for (const { inv: m, owner: o, round, cyl } of cell) {
      if (o && worst) continue;
      const px = m[0] * x + m[4] * y + m[8] * z + m[12], py = m[1] * x + m[5] * y + m[9] * z + m[13], pz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const vx = m[4] * toEye.y + m[8] * toEye.z, vy = m[5] * toEye.y + m[9] * toEye.z, vz = m[6] * toEye.y + m[10] * toEye.z; let hit = false;
      if (round) { const a = vx * vx + vy * vy + vz * vz, b = px * vx + py * vy + pz * vz, c = px * px + py * py + pz * pz - .27, d = b * b - a * c; hit = d > 0 && -b + Math.sqrt(d) > 0; }
      else {
        let lo = 0, hi = 1e9; const slab = (p, v) => { if (Math.abs(v) < 1e-9) { if (Math.abs(p) > .5) hi = -1; return; } const a = (-.5 - p) / v, b = (.5 - p) / v; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); };
        slab(py, vy); if (cyl) { const a = vx * vx + vz * vz, b = px * vx + pz * vz, c = px * px + pz * pz - .25, d = b * b - a * c; if (d <= 0) hi = -1; else if (a > 1e-12) { const q = Math.sqrt(d); lo = Math.max(lo, (-b - q) / a); hi = Math.min(hi, (-b + q) / a); } } else { slab(px, vx); slab(pz, vz); } hit = hi > lo;
      }
      if (hit) { if (!o) return 2; worst = 1; }
    }
    return worst;
  }
}
