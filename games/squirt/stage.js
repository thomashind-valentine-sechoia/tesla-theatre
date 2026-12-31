// Draws the watering hole: elephants, water, buckets and mice. It reads the game from engine.js and decides nothing itself.
import * as T from './vendor/three.js';
import { FLIGHT, HOLES, bucketAt } from './engine.js';

export const COLORS = ['#f0483e', '#ffb81f', '#37b34a', '#8d5cf0'];
const V = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const soft = (rate, dt) => 1 - Math.exp(-rate * dt), rnd = (a, b) => a + Math.random() * (b - a);
const smooth = k => k * k * (3 - 2 * k), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SX = 1.42, WALL = { y: 1.9, sy: 1.12, z: -9 }, BOARD = { y: 1.5, z: -5.6, sy: 1.34, tilt: .72 };

const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
// Blurs a whole layer once; blurring every stroke takes seconds on a slow screen.
const layer = (k, w, h, px, fn) => { const c = paint(w >> 1, h >> 1, j => { j.scale(.5, .5); fn(j); }); k.filter = `blur(${px}px)`; k.drawImage(c, 0, 0, w, h); k.filter = 'none'; };
const tex = (c, color, rep) => { const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 4; return t; };

async function models() {
  const r = await fetch(new URL('art/models.bin', import.meta.url)); if (!r.ok) throw new Error('models ' + r.status);
  const buf = await r.arrayBuffer(), len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), base = 4 + len, out = {};
  for (const [name, m] of Object.entries(head)) {
    const p = new Int16Array(buf, base + m.p, m.n * 3), q = new Int8Array(buf, base + m.m, m.n * 4), pos = new Float32Array(m.n * 3), nor = new Float32Array(m.n * 3), ao = new Float32Array(m.n);
    for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[i * 3 + k] / 32767 * m.scale; nor[i * 3 + k] = q[i * 4 + k] / 127; } ao[i] = q[i * 4 + 3] / 127; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('ao', new T.BufferAttribute(ao, 1)); g.setAttribute('rest', g.attributes.position); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, base + m.x, m.i), 1)); out[name] = g;
  }
  return out;
}

// Soft creases everywhere, plus the baked shading between legs, ears and folds.
const wrinkles = () => tex(paint(512, 512, (k, w) => {
  k.fillStyle = '#999'; k.fillRect(0, 0, w, w); k.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const x = Math.random() * w, y = Math.random() * w, a = (i % 3 ? 0 : 1.4) + rnd(-.5, .5), l = rnd(14, 64), b = rnd(-9, 9);
    k.strokeStyle = i % 4 ? `rgba(40,40,40,${rnd(.12, .4)})` : 'rgba(235,235,235,.22)'; k.lineWidth = rnd(1, 3.4);
    for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { k.beginPath(); k.moveTo(x + ox, y + oy); k.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * b, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); k.stroke(); }
  }
}), false, [1, 1]);
function hide(opts, map, { scale = .42, bump = .03, dark = '#5a4a52' } = {}) {
  const m = new T.MeshStandardMaterial(opts);
  m.onBeforeCompile = s => {
    s.uniforms.uW = { value: map }; s.uniforms.uDark = { value: new T.Color(dark) };
    s.vertexShader = 'attribute float ao; attribute vec3 rest; varying float vAo; varying vec3 vRest; varying vec3 vRn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao; vRest=rest; vRn=normal;');
    s.fragmentShader = 'uniform sampler2D uW; uniform vec3 uDark; varying float vAo; varying vec3 vRest; varying vec3 vRn;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tw=pow(abs(normalize(vRn)),vec3(3.)); tw/=tw.x+tw.y+tw.z; vec3 tp=vRest*${scale.toFixed(3)};
        float wr=texture2D(uW,tp.zy).r*tw.x+texture2D(uW,tp.xz).r*tw.y+texture2D(uW,tp.xy).r*tw.z;
        diffuseColor.rgb*=mix(uDark,vec3(1.),smoothstep(.0,.85,vAo)); diffuseColor.rgb*=.82+.3*wr;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1);
          vec3 gr=sign(dt)*(dFdx(wr)*r1+dFdy(wr)*r2)*${bump.toFixed(3)}; vec3 nn=abs(dt)*normal-gr; normal=length(nn)>1e-6?normalize(nn):normal; }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(.45,1.,vAo); reflectedLight.indirectSpecular*=vAo;');
  };
  m.customProgramCacheKey = () => `hide${scale}${bump}`; return m;
}

export async function makeStage(canvas) {
  const M = await models(), gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02;
  const fixed = +new URLSearchParams(location.search).get('ratio'); let ratio = fixed || Math.min(devicePixelRatio, 1.75), slow = 0;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .5, 220); scene.fog = new T.Fog('#f3c79a', 30, 120);
  const add = (geo, mat, parent = scene, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

  // ---- Light and sky: late afternoon, sun low behind the camera's left shoulder ----
  { const room = new T.Scene(), sky = paint(64, 256, (k, w, h) => { const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5d9fd0'); g.addColorStop(.38, '#b7d6dc'); g.addColorStop(.5, '#ffd9a0'); g.addColorStop(.53, '#a5794c'); g.addColorStop(1, '#6d5236'); k.fillStyle = g; k.fillRect(0, 0, w, h); });
    room.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.MeshBasicMaterial({ map: tex(sky, 1), side: T.BackSide })));
    const sun = new T.Mesh(new T.SphereGeometry(5, 12, 8), new T.MeshBasicMaterial({ color: new T.Color('#ffe2b0').multiplyScalar(28) })); sun.position.set(-26, 24, 28); room.add(sun);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .02).texture; pm.dispose(); scene.environmentIntensity = .62; }
  const sun = new T.DirectionalLight('#ffe0b4', 3.1); sun.position.set(-15, 21, 17); sun.target.position.set(0, 0, -4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .05; sun.shadow.bias = -.0004; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 17, bottom: -15, near: 5, far: 60 }); scene.add(sun, sun.target);
  const rim = new T.DirectionalLight('#9fd2ff', .7); rim.position.set(12, 10, -18); scene.add(rim);

  const backdrop = paint(2048, 1024, (k, w, h) => {
    const g = k.createLinearGradient(0, 0, 0, h * .8); g.addColorStop(0, '#3f8fc4'); g.addColorStop(.42, '#8cc3d6'); g.addColorStop(.72, '#fbdca6'); g.addColorStop(1, '#ffbf7a'); k.fillStyle = g; k.fillRect(0, 0, w, h);
    const s = k.createRadialGradient(w * .7, h * .7, 0, w * .7, h * .7, w * .4); s.addColorStop(0, '#fff3cfee'); s.addColorStop(.12, '#ffe5a7aa'); s.addColorStop(1, '#ffd08a00'); k.fillStyle = s; k.fillRect(0, 0, w, h);
    layer(k, w, h, 5, k => { for (let c = 0; c < 16; c++) { const x = Math.random() * w, y = rnd(h * .12, h * .52), sz = rnd(26, 64) * (.5 + y / h); for (let i = 0; i < 16; i++) { const u = rnd(-3, 3); k.fillStyle = i < 7 ? '#e8b99455' : '#fff6e688'; k.beginPath(); k.ellipse(x + u * sz, y + (i < 7 ? sz * .22 : -Math.random() * sz * .35) + Math.abs(u) * 4, sz * rnd(.5, 1.1), sz * rnd(.16, .34), 0, 0, 7); k.fill(); } } });
    [['#d9a77e', .745, 34, 2.1], ['#b98a63', .785, 26, 5.3], ['#8f7a4c', .82, 14, 9.7]].forEach(([c, y, a, f], j) => { k.fillStyle = c; k.beginPath(); k.moveTo(0, h); for (let x = 0; x <= w; x += 8) { const u = x / w * f; k.lineTo(x, h * y - a * (Math.sin(u * 6.1 + j) + .6 * Math.sin(u * 13 + j * 2) + .25 * Math.sin(u * 31))); } k.lineTo(w, h); k.fill(); });
  });
  const far = new T.Mesh(new T.PlaneGeometry(230, 115), new T.MeshBasicMaterial({ map: tex(backdrop, 1), fog: false, toneMapped: false })); far.position.set(0, 26, -90); scene.add(far);

  // ---- Ground and water ----
  const G = 150, grass = paint(2048, 2048, (k, w) => {
    k.fillStyle = '#a58a45'; k.fillRect(0, 0, w, w); const u = w / G, X = x => (x + G / 2) * u, Z = z => (z + G / 2) * u;
    layer(k, w, w, 6, k => { for (let i = 0; i < 420; i++) { k.fillStyle = ['#7f8a3a55', '#c2a35a55', '#8d6f3a44', '#94983f55'][i % 4]; k.beginPath(); k.ellipse(Math.random() * w, Math.random() * w, rnd(20, 90), rnd(8, 34), 0, 0, 7); k.fill(); } });
    layer(k, w, w, 5, k => { for (const [c, r] of [['#c9a468', 5.2], ['#b18a54', 3], ['#7a5c3a', 1.1]]) { k.fillStyle = c; k.beginPath(); k.ellipse(X(0), Z(-13), (22 + r) * u, (11.4 + r) * u, 0, 0, 7); k.fill(); }
    k.fillStyle = '#c4a067aa'; k.fillRect(X(-13), Z(-3), 26 * u, 11 * u); });
    for (let i = 0; i < 9000; i++) { k.fillStyle = i % 2 ? '#5e4a2333' : '#ffe9ad2c'; k.fillRect(Math.random() * w, Math.random() * w, rnd(1, 3), rnd(1, 3)); }
  });
  const grit = tex(paint(256, 256, (k, w) => { const d = k.createImageData(w, w); for (let i = 0; i < w * w; i++) { const v = 90 + Math.random() * 130; d.data.set([v, v, v, 255], i * 4); } k.putImageData(d, 0, 0); }), false, [40, 40]);
  add(new T.PlaneGeometry(G, G), new T.MeshStandardMaterial({ map: tex(grass, 1), bumpMap: grit, bumpScale: 1.5, roughness: 1, envMapIntensity: .5 }), scene, 0, 0, 0, false).rotation.x = -Math.PI / 2;
  const waves = [[1, 2, 0], [-2, 1, 1], [3, 1, 2], [-1, 4, 4], [5, -2, 1], [4, 5, 3], [-6, 3, 5]];
  const ripple = tex(paint(256, 256, (k, w) => { const d = k.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let a = 0, b = 0; for (const [p, q, f] of waves) { const c = Math.cos((p * x + q * y) / w * 6.2832 + f * 1.3) / Math.hypot(p, q); a += p * c; b += q * c; } d.data.set([128 + a * 26, 128 + b * 26, 255, 255], (y * w + x) * 4); } k.putImageData(d, 0, 0); }), false, [6, 3]);
  const pool = add(new T.CircleGeometry(1, 72), new T.MeshStandardMaterial({ color: '#1d6f80', roughness: .07, metalness: .15, normalMap: ripple, normalScale: new T.Vector2(.17, .17), envMapIntensity: 1.5 }), scene, 0, .04, -13, false); pool.rotation.x = -Math.PI / 2; pool.scale.set(22, 11.4, 1);

  { const bark = new T.MeshStandardMaterial({ color: '#5b4330', roughness: 1 }), W0 = wrinkles(), leaf = hide({ color: '#6c8a35', roughness: .95 }, W0, { scale: .7, bump: .1, dark: '#34421c' }), stone = hide({ color: '#a89a88', roughness: .95 }, W0, { scale: .5, bump: .08, dark: '#5c4a3e' });
    for (const [x, z, s] of [[-24, -27, 2.4], [25, -30, 2.7], [-39, -42, 2.8], [10, -46, 2.2], [44, -48, 3], [-12, -55, 2.4]]) {
      const t = new T.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = x; scene.add(t); add(M.acacia, leaf, t, 0, 3.6, 0);
      for (const a of [.5, 2.6, 4.4]) add(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, -.1, 0), V(Math.cos(a) * .12, 1.3, Math.sin(a) * .12), V(Math.cos(a) * .9, 2.5, Math.sin(a) * .7), V(Math.cos(a) * 1.5, 3.4, Math.sin(a) * 1.1)]), 10, .13, 6), bark, t);
    }
    for (const [x, z, s] of [[-19, -7, 1.7], [-21, -9.4, 1.1], [18.5, -5.6, 1.3], [21, -8, 2], [23, -10, 1.2], [-15.5, -22.6, 1.4], [15, -23, 1.8]]) { const r = add(M.rock, stone, scene, x, s * .35, z); r.scale.setScalar(s); r.rotation.y = x * 2; }
    const blade = new T.BufferGeometry(), P = [], N = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .1 + (i % 3) * .07, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .55 + (i * 37 % 10) / 14, b = Math.cos(a) * .3, d = Math.sin(a) * .3; P.push(x - .035, 0, z, x + .035, 0, z, x + b, h, z + d); N.push(b, .8, d, b, .8, d, b, 1, d); }
    blade.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); blade.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3));
    const tufts = new T.InstancedMesh(blade, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 }), 900), o = new T.Object3D(), c = new T.Color(); let n = 0;
    while (n < 900) { const x = rnd(-46, 46), z = rnd(-50, 9); if ((x / 23) ** 2 + ((z + 13) / 12.2) ** 2 < 1 || (Math.abs(x) < 14 && z > -4)) continue; const reed = (x / 25) ** 2 + ((z + 13) / 14) ** 2 < 1; o.position.set(x, 0, z); o.rotation.y = x * 9; o.scale.set(rnd(1.2, 2.2), reed ? rnd(1.6, 3) : rnd(.8, 1.7), rnd(1.2, 2.2)); o.updateMatrix(); tufts.setMatrixAt(n, o.matrix); tufts.setColorAt(n++, c.set(reed ? '#7d8f3c' : ['#b39a45', '#9a9440', '#c7ab5a'][n % 3])); }
    tufts.receiveShadow = true; scene.add(tufts); }

  // ---- Elephants ----
  const crease = wrinkles(), skin = hide({ color: '#a3a0ad', roughness: .78 }, crease), inner = hide({ color: '#d79a94', roughness: .8 }, crease);
  const gold = new T.MeshStandardMaterial({ color: '#f2c14e', roughness: .34, metalness: .75 }), ivory = new T.MeshStandardMaterial({ color: '#fff3dc', roughness: .35 }), black = new T.MeshPhysicalMaterial({ color: '#1c1214', roughness: .12, clearcoat: 1 }), white = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .25 });
  const wood = new T.MeshStandardMaterial({ color: '#9a6236', roughness: .8 }), wet = new T.MeshStandardMaterial({ color: '#2f93b5', roughness: .05, envMapIntensity: 1.6 });
  const ball = new T.SphereGeometry(1, 20, 14), RING = 30, SIDE = 12;
  const flat = new T.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI * .5);
  const BASE = [0, 2.6, -2.5];
  const POSE = {
    rest: [[0, 2.15, -3.1], [0, 1.35, -3.22], [0, .72, -3.12], [0, .5, -3.5]],
    suck: [[.3, 2.7, -3.15], [1.15, 2.8, -3.6], [1.85, 2.1, -3.6], [1.95, .75, -3.35]],
    joy: [[0, 2.55, -3.3], [0, 3.35, -3.9], [0, 4.3, -3.75], [0, 4.95, -4.1]],
  };
  const makeElephant = color => {
    const root = new T.Group(), body = new T.Group(); root.add(body); scene.add(root);
    add(M.elephant, skin, body);
    const cloth = new T.MeshStandardMaterial({ color, roughness: .82 }); add(M.cloth, hideCloth(cloth), body); add(M.trim, gold, body);
    const ears = [1, -1].map(s => { const e = new T.Group(); e.position.set(s * .74, 3.12, -1.42); e.scale.set(s, 1, 1); body.add(e); add(M.ear, skin, e); const i = add(M.ear, inner, e, .07, .0, -.06, false); i.scale.set(.86, .86, .95); return e; });
    const lids = [];
    for (const s of [1, -1]) {
      const eye = new T.Group(); eye.position.set(s * .56, 3.02, -2.42); eye.rotation.y = -s * .42; body.add(eye);
      const w = add(ball, white, eye, 0, 0, 0, false); w.scale.set(.2, .235, .14); const p = add(ball, black, eye, s * -.02, -.01, -.075, false); p.scale.set(.135, .165, .09); const g = add(ball, white, eye, .045, .07, -.15, false); g.scale.setScalar(.036);
      const lid = add(flat, skin0, eye, 0, 0, .01, false); lid.scale.set(.23, .26, .19); lids.push(lid);
      const tusk = add(new T.TubeGeometry(new T.CatmullRomCurve3([V(s * .36, 2.42, -2.4), V(s * .43, 2.2, -2.8), V(s * .42, 2.26, -3.12)]), 8, .1, 8), ivory, body); const t = add(ball, ivory, body, s * .42, 2.26, -3.12); t.scale.setScalar(.1);
      for (const z of [-1.2, .62]) for (const a of [-.55, 0, .55]) { const n = add(ball, ivory, body, s * .6 + Math.sin(a) * .42, .15, z - Math.cos(a) * .0 + (1 - Math.cos(a)) * .3, false); n.scale.set(.12, .12, .07); n.rotation.y = -a; }
    }
    const tail = new T.Group(); tail.position.set(0, 2.25, 1.62); body.add(tail); add(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, -.1), V(0, -.15, .22), V(0, -.65, .32), V(.03, -1.05, .28)]), 12, .06, 7), skin0, tail); const tuft = add(ball, new T.MeshStandardMaterial({ color: '#4a4048', roughness: 1 }), tail, .03, -1.18, .28); tuft.scale.set(.1, .22, .1);
    const geo = new T.BufferGeometry(), n = (RING + 1) * SIDE + 1, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), rest = new Float32Array(n * 3), ao = new Float32Array(n).fill(1), idx = [];
    for (let r = 0; r <= RING; r++) for (let a = 0; a < SIDE; a++) { const t = a / SIDE * 6.2832; rest.set([Math.cos(t) * .4, -r * .115, Math.sin(t) * .4], (r * SIDE + a) * 3); if (r < RING) { const p = r * SIDE + a, q = r * SIDE + (a + 1) % SIDE; idx.push(p, p + SIDE, q, q, p + SIDE, q + SIDE); } else idx.push(r * SIDE + a, n - 1, r * SIDE + (a + 1) % SIDE); }
    ao[n - 1] = 0; for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['rest', rest, 3], ['ao', ao, 1]]) geo.setAttribute(k, new T.BufferAttribute(a, s)); geo.setIndex(idx);
    const trunk = add(geo, skin, body); trunk.frustumCulled = false;
    const tub = new T.Group(); root.add(tub); tub.position.set(1.95, 0, -3.3);
    add(new T.LatheGeometry([[.0, .02], [.56, .02], [.66, .72], [.6, .74], [.53, .2]].map(p => new T.Vector2(...p)), 28), wood, tub); add(new T.TorusGeometry(.655, .05, 8, 32), new T.MeshStandardMaterial({ color, roughness: .5 }), tub, 0, .7, 0).rotation.x = Math.PI / 2; add(new T.TorusGeometry(.6, .025, 6, 32), gold, tub, 0, .3, 0).rotation.x = Math.PI / 2;
    const top = add(new T.CircleGeometry(.61, 28), wet, tub, 0, .6, 0, false); top.rotation.x = -Math.PI / 2;
    // the jet of water
    const jet = new T.BufferGeometry(), jn = JET * JS, jp = new Float32Array(jn * 3), jm = new Float32Array(jn * 3), ji = [];
    for (let r = 0; r < JET - 1; r++) for (let a = 0; a < JS; a++) { const p = r * JS + a, q = r * JS + (a + 1) % JS; ji.push(p, p + JS, q, q, p + JS, q + JS); }
    jet.setAttribute('position', new T.BufferAttribute(jp, 3)); jet.setAttribute('normal', new T.BufferAttribute(jm, 3)); jet.setIndex(ji);
    const jetMesh = new T.Mesh(jet, aqua); jetMesh.frustumCulled = false; jetMesh.renderOrder = 3; scene.add(jetMesh);
    const ring = new T.Group(); scene.add(ring); for (const [r, w, c] of [[.62, .17, '#ffffff'], [.62, .11, color]]) { const m = new T.Mesh(new T.RingGeometry(r - w / 2, r + w / 2, 40), new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false, toneMapped: false })); m.renderOrder = 6; ring.add(m); }
    const dot = new T.Mesh(new T.CircleGeometry(.11, 20), new T.MeshBasicMaterial({ color, depthTest: false, transparent: true, fog: false, toneMapped: false })); dot.renderOrder = 7; ring.add(dot); ring.visible = false;
    return { root, body, ears, lids, tail, trunk, geo, jet, jetMesh, ring, tub, color, w: { fire: 0, suck: 0, joy: 0 }, ax: 0, ay: 0, tip: V(0, 0, 0), dir: V(0, 1, 0), yaw: Math.PI, x: 0, seed: Math.random() * 9, blink: rnd(1, 5), gulp: 0, out: 0 };
  };
  const skin0 = new T.MeshStandardMaterial({ color: '#97939f', roughness: .8 });
  const hideCloth = m => { const h = hide({ color: m.color, roughness: .85 }, crease, { scale: 1.5, bump: .02, dark: '#6a4a5a' }); return h; };
  const JET = 66, JS = 7, aqua = new T.MeshStandardMaterial({ color: '#c4ecff', roughness: .06, metalness: .05, transparent: true, opacity: .84, envMapIntensity: 1.7, emissive: '#3aa5d8', emissiveIntensity: .22 });

  // ---- Buckets hanging from balloons ----
  const glass = new T.MeshStandardMaterial({ color: '#e9f8ff', roughness: .06, transparent: true, opacity: .3, envMapIntensity: 2, side: T.DoubleSide, depthWrite: false }), rope = new T.MeshStandardMaterial({ color: '#f6e7c8', roughness: 1 }), inside = new T.MeshStandardMaterial({ color: '#2ba7e0', roughness: .08, envMapIntensity: 1.2, emissive: '#1487c4', emissiveIntensity: .3 });
  const R0 = .92, R1 = 1.28, BH = 2;
  const makeBucket = color => {
    const g = new T.Group(), swing = new T.Group(); g.add(swing); scene.add(g); const paintM = new T.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: .8 });
    const wall = add(new T.LatheGeometry([[0, -BH], [R0, -BH], [R1, 0]].map(p => new T.Vector2(...p)), 36), glass, swing, 0, 0, 0, false); wall.renderOrder = 2;
    for (const [y, r, w] of [[0, R1, .12], [-BH, R0, .12], [-BH * .5, (R0 + R1) / 2, .05]]) { const t = add(new T.TorusGeometry(r, w, 10, 40), paintM, swing, 0, y, 0); t.rotation.x = Math.PI / 2; }
    const fill = add(new T.CylinderGeometry(1, 1, 1, 32), inside, swing, 0, -BH, 0, false);
    const handle = add(new T.TorusGeometry(R1, .045, 8, 32, Math.PI), gold, swing); handle.scale.y = 1.15;
    const bal = new T.Group(); bal.position.y = 1.45; swing.add(bal); const s = add(new T.CylinderGeometry(.025, .025, 1.1, 6), rope, bal, 0, .55, 0); s.castShadow = false;
    add(new T.LatheGeometry(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI, y = -Math.cos(a); return new T.Vector2(Math.sin(a) * (1 + y * .12), y < 0 ? 1.6 + y * (1.6 - .0) * (1 - .12 * Math.sin(a)) : 1.6 + y * 1.04); }), 32), paintM, bal, 0, 1.05, 0);
    return { g, swing, fill, bal, px: null, level: 0, show: 0, wob: 0 };
  };

  // ---- The big cheeseboard ----
  const board = new T.Group(), top = new T.Group(); scene.add(board); board.add(top); board.position.set(0, BOARD.y, BOARD.z); board.rotation.x = -BOARD.tilt;
  { const loadT = new T.CanvasTexture(paint(1024, 512, (k, w, h) => {
      for (let p = 0; p < 6; p++) { const y = p * h / 6; k.fillStyle = ['#c98f55', '#d29a5e', '#c2874d', '#d5a066', '#c78c52', '#cf965a'][p]; k.fillRect(0, y, w, h / 6); for (let i = 0; i < 46; i++) { k.strokeStyle = i % 3 ? '#7a472433' : '#ffe0a82e'; k.lineWidth = rnd(.6, 2.6); const v = y + Math.random() * h / 6, f = rnd(0, 6), a = rnd(1, 5); k.beginPath(); for (let x = 0; x <= w; x += 16) k.lineTo(x, clamp(v + Math.sin(x / 130 + f) * a, y + 1, y + h / 6 - 1)); k.stroke(); } k.fillStyle = '#5a321788'; k.fillRect(0, y, w, 2.5); }
    })); loadT.colorSpace = T.SRGBColorSpace; loadT.anisotropy = 8;
    const face = new T.MeshStandardMaterial({ map: loadT, roughness: .55 }), edge = new T.MeshStandardMaterial({ color: '#8d5630', roughness: .6 }), w = 16 * SX + 2.6, h = 6 * BOARD.sy + 1.6, cy = 3 * BOARD.sy;
    add(new T.BoxGeometry(w, h, .7), [edge, edge, edge, edge, face, edge], top, 0, cy, -.35);
    for (const s of [-1, 1]) { add(new T.CylinderGeometry(.2, .2, w, 12), edge, top, 0, cy + s * h / 2, .0).rotation.z = Math.PI / 2; add(new T.CylinderGeometry(.2, .2, h, 12), edge, top, s * w / 2, cy, .0); add(ball, gold, top, s * w / 2, cy + h / 2, 0).scale.setScalar(.34); add(ball, gold, top, s * w / 2, cy - h / 2, 0).scale.setScalar(.34); }
    const hole = new T.MeshStandardMaterial({ color: '#1d0f08', roughness: 1 }); for (const [x, y] of HOLES) { add(new T.CircleGeometry(.72, 32), hole, top, x * SX, y * BOARD.sy, .012, false); add(new T.TorusGeometry(.74, .09, 8, 36), edge, top, x * SX, y * BOARD.sy, .02); }
    const cheese = new T.MeshStandardMaterial({ color: '#ffc93d', roughness: .5 }), rind = new T.MeshStandardMaterial({ color: '#e9a52a', roughness: .6 }), pit = new T.MeshStandardMaterial({ color: '#d99c22', roughness: .8 });
    for (const [x, y, r] of [[-10.6, 7.1, 2.2], [10.2, 7.2, 3.9]]) { const c = new T.Group(); c.position.set(x, y, .0); c.rotation.set(Math.PI / 2, r, 0); top.add(c); add(new T.CylinderGeometry(1.7, 1.7, 1.05, 28, 1, false, 0, .95), cheese, c, 0, .53, 0); add(new T.CylinderGeometry(1.73, 1.73, 1.08, 28, 1, true, 0, .95), rind, c, 0, .53, 0); for (const a of [0, .95]) { const p = new T.Group(); p.rotation.y = a - Math.PI / 2; c.add(p); add(new T.PlaneGeometry(1.7, 1.05), Object.assign(cheese.clone(), { side: T.DoubleSide }), p, .85, .53, 0); for (const [u, v, s] of [[.5, .4, .14], [1, .7, .2], [1.35, .3, .13], [.85, .22, .09]]) { const q = add(ball, pit, p, u, v, 0, false); q.scale.set(s, s, .03); } } for (const [u, v, s] of [[.5, .7, .15], [.3, 1.2, .2], [.85, 1.15, .13]]) { const q = add(ball, pit, c, Math.sin(.95 * v / 1.8) * 1.2 + (u - .5) * .3, 1.06, Math.cos(.95 * v / 1.8) * 1.15, false); q.scale.set(s, .03, s); } }
  }
  const FUR = { brown: ['#8d6a4d', '#e8a79a'], white: ['#f4f1ec', '#f3a9b4'], gold: ['#ffc21a', '#fff0b0'] }, pink = new T.MeshStandardMaterial({ color: '#ee9aa0', roughness: .6 });
  const furs = Object.fromEntries(Object.entries(FUR).map(([k, [c, e]]) => [k, { fur: hide({ color: c, roughness: k === 'gold' ? .25 : .9, metalness: k === 'gold' ? .85 : 0 }, crease, { scale: 1.6, bump: .02, dark: k === 'gold' ? '#c07a10' : '#7a6058' }), ear: new T.MeshStandardMaterial({ color: e, roughness: .7 }) }]));
  const tailGeo = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, .2, .5), V(.05, .14, .85), V(-.12, .12, 1.15), V(.06, .16, 1.45)]), 14, .032, 6);
  const mice = new Map(), spare = { brown: [], white: [], gold: [] };
  const makeMouse = kind => {
    const g = new T.Group(), up = new T.Group(), f = furs[kind]; g.add(up); up.rotation.x = Math.PI / 2; const b = new T.Group(); up.add(b); add(M.mouse, f.fur, b);
    for (const s of [1, -1]) { const e = add(M.mouseEar, f.fur, b, s * .19, .55, -.3); e.rotation.set(-.25, -s * .35, -s * .3); const i = add(M.mouseEar, f.ear, b, s * .19, .55, -.325, false); i.scale.setScalar(.74); i.rotation.copy(e.rotation); const y = add(ball, black, b, s * .13, .39, -.55, false); y.scale.setScalar(.05); }
    add(ball, pink, b, 0, .28, -.735, false).scale.setScalar(.045); add(tailGeo, pink, b, 0, 0, 0, false);
    const feet = [[.17, -.25], [-.17, -.25], [.2, .3], [-.2, .3]].map(([x, z]) => { const p = add(ball, pink, b, x, .05, z, false); p.scale.set(.065, .05, .11); return p; });
    g.scale.setScalar(1.72); top.add(g); return { g, b, feet, kind };
  };

  // ---- Loose drops, and confetti for the winner ----
  const DROPS = 640, drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), aqua, DROPS), bits = Array.from({ length: DROPS }, () => ({ life: 0, p: V(0, 0, 0), v: V(0, 0, 0), r: 0 })); let next = 0;
  drops.frustumCulled = false; drops.renderOrder = 3; scene.add(drops);
  const drop = (p, v, r, life = 1) => { const b = bits[next = (next + 1) % DROPS]; b.p.copy(p); b.v.copy(v); b.r = r; b.life = life; };
  const CONF = 220, conf = new T.InstancedMesh(new T.PlaneGeometry(.26, .16), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .5 }), CONF); conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  const flakes = Array.from({ length: CONF }, (_, i) => { conf.setColorAt(i, new T.Color([...COLORS, '#ffffff', '#4cc3f0'][i % 6])); return { x: rnd(-13, 13), y: rnd(0, 16), z: rnd(-4, 7), s: rnd(1.2, 2.6), a: rnd(0, 6), w: rnd(1, 4) }; });

  // ---- Cameras: [position, look at] ----
  const VIEWS = { lobby: [V(0, 3.6, 16.5), V(0, 3.3, 0)], play: [V(0, 8.3, 18.4), V(0, 3.75, -6)], over: [V(0, 3.2, 14), V(0, 3.3, 0)] };
  const eye = VIEWS.lobby[0].clone(), look = VIEWS.lobby[1].clone(); let view = 'lobby', focus = 0, shift = 0, shiftNow = 0;
  let herd = [], pails = [], boardUp = 0, time = 0, winner = -1;
  const o = new T.Object3D(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0), q1 = new T.Quaternion();
  const place = i => (i - (herd.length - 1) / 2) * (herd.length > 3 ? 4.15 : 4.9);
  const target = (mode, x, y, out) => mode === 'mice' ? out.set(x * SX, BOARD.y + y * BOARD.sy * Math.cos(BOARD.tilt) + .1, BOARD.z - y * BOARD.sy * Math.sin(BOARD.tilt) + .1) : out.set(x * SX, WALL.y + y * WALL.sy, WALL.z);
  const flying = (p, t, out) => { const s = t / FLIGHT, h = p.arc; return out.set(lerp(p.a.x, p.b.x, s), lerp(p.a.y, p.b.y, s) + 4 * h * s * (1 - s), lerp(p.a.z, p.b.z, s)); };

  const pts = [], cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  function trunk(e, dt) {
    const w = e.w, aim = clamp(e.ax, -1.6, 1.6), fire = [[aim * .1, 2.6, -3.3], [aim * .28, 3.4, -3.95], [aim * .62, 4.35, -3.85], [aim * .95, 4.95 + e.ay * .3, -4.25]];
    const total = Math.min(1, w.fire + w.suck + w.joy), sway = Math.sin(time * 1.3 + e.seed) * .16 * (1 - total); pts.length = 0; pts.push(BASE);
    for (let k = 0; k < 4; k++) pts.push([0, 1, 2].map(a => lerp(POSE.rest[k][a] + (a === 0 ? sway * (k + 1) * .5 : 0), (fire[k][a] * w.fire + POSE.suck[k][a] * w.suck + (POSE.joy[k][a] + (a ? 0 : Math.sin(time * 5) * .12 * k)) * w.joy) / Math.max(.001, w.fire + w.suck + w.joy), total)));
    const P = e.geo.attributes.position.array, N = e.geo.attributes.normal.array, at = (u, out) => { const f = Math.min(3.9999, u * 4), i = Math.floor(f), t = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(4, i + 2)]; return out.set(cat(a[0], b[0], c[0], d[0], t), cat(a[1], b[1], c[1], d[1], t), cat(a[2], b[2], c[2], d[2], t)); };
    const nx = v3.set(1, 0, 0), T0 = V(0, 0, 0), B = V(0, 0, 0); e.gulp += dt * (w.suck > .5 ? 2.4 : 1.6);
    for (let r = 0; r <= RING; r++) {
      const u = r / RING; at(u, v1); at(Math.min(1, u + .02), v2); at(Math.max(0, u - .02), T0); T0.subVectors(v2, T0).normalize();
      nx.addScaledVector(T0, -nx.dot(T0)).normalize(); B.crossVectors(T0, nx);
      const bulge = w.suck > .3 ? .055 * Math.max(0, Math.sin((u * 2.2 + e.gulp) * 6.28)) ** 3 : w.fire > .3 ? .03 * Math.sin(u * 14 - time * 34) : 0;
      const rad = lerp(.43, .2, Math.pow(u, .75)) + .012 * Math.sin(u * 95) + bulge + (u > .95 ? .035 : 0);
      for (let a = 0; a < SIDE; a++) { const g = a / SIDE * 6.2832, c = Math.cos(g), s = Math.sin(g), k = (r * SIDE + a) * 3; for (let q = 0; q < 3; q++) { const n = nx.getComponent(q) * c + B.getComponent(q) * s; N[k + q] = n; P[k + q] = v1.getComponent(q) + n * rad; } }
      if (r === RING) { const k = P.length - 3; e.dir.copy(T0); v2.copy(v1).addScaledVector(T0, -.1).toArray(P, k); T0.toArray(N, k); }
    }
    e.geo.attributes.position.needsUpdate = e.geo.attributes.normal.needsUpdate = true;
    e.root.updateMatrixWorld(true); e.tip.copy(v1).applyMatrix4(e.body.matrixWorld); e.dir.transformDirection(e.body.matrixWorld);
  }

  function jet(e, list, firing) {                 // joins this elephant's drops into one stream
    const P = e.jet.attributes.position.array, N = e.jet.attributes.normal.array; let n = 0, was = null; const C = [];
    if (firing) C.push([e.tip, .15]);
    for (let i = list.length - 1; i >= 0 && C.length < JET - 1; i--) { const p = list[i]; if (was !== null && p.t - was > .075) C.push([C.at(-1)[0], 0], [p.at, 0]); const s = p.t / FLIGHT;
      if (was !== null && p.t - was <= .075 && C.length < JET - 1) { const q = list[i + 1], m = (p.t - q.t) / 2; C.push([flying(q, q.t + m, V(0, 0, 0)).lerp(flying(p, p.t - m, v2), .5), C.at(-1)[1]]); }
      was = p.t; C.push([p.at, (.13 + .07 * Math.min(1, s) + .035 * Math.sin(p.id * 2.3)) * (s > 1 ? Math.max(0, 1 - (s - 1) * .85) : 1)]); }
    if (list.length && list[0].t < FLIGHT * .97 && C.length) C.at(-1)[1] *= .4;
    e.jetMesh.visible = C.length > 1; if (!e.jetMesh.visible) return;
    const side = V(1, 0, 0), d = V(0, 0, 0), b = V(0, 0, 0);
    for (let r = 0; r < JET; r++) {
      const [p, rad] = C[Math.min(r, C.length - 1)], a = C[Math.max(0, Math.min(r, C.length - 1) - 1)][0], c = C[Math.min(C.length - 1, r + 1)][0];
      d.subVectors(c, a); if (d.lengthSq() < 1e-6) d.set(0, 0, -1); d.normalize(); side.addScaledVector(d, -side.dot(d)); if (side.lengthSq() < 1e-4) side.set(0, 1, 0); side.normalize(); b.crossVectors(d, side);
      for (let k = 0; k < JS; k++) { const g = k / JS * 6.2832, x = Math.cos(g), y = Math.sin(g), R = r >= C.length ? 0 : rad; for (let q = 0; q < 3; q++) { const m = side.getComponent(q) * x + b.getComponent(q) * y; N[n] = m; P[n++] = p.getComponent(q) + m * R; } }
    }
    e.jet.attributes.position.needsUpdate = e.jet.attributes.normal.needsUpdate = true;
  }

  let uid = 0;
  function draw(g, dt, inputs) {
    dt = Math.min(dt, .1); time += dt; const mode = g?.phase === 'ready' ? g.next : g?.phase, hunting = !!g && (mode === 'mice' || mode === 'steal'), over = g?.phase === 'over';
    // camera
    const to = VIEWS[view], k = soft(2.6, dt); focus = lerp(focus, view === 'over' && winner >= 0 && herd[winner] ? place(winner) : 0, k);
    eye.lerp(v1.copy(to[0]).setX(focus * .92), k); look.lerp(v1.copy(to[1]).setX(focus * .92), k);
    const drift = calm ? 0 : Math.sin(time * .23) * (view === 'play' ? .25 : .9); shiftNow = lerp(shiftNow, shift, k);
    const A = innerWidth / innerHeight, wide = view === 'play' ? 1.62 : view === 'lobby' ? 1.9 : 1.2, back = Math.max(1, wide / (A * (1 - shiftNow)));
    cam.aspect = A; cam.position.copy(look).addScaledVector(v2.subVectors(eye, look), view === 'lobby' && herd.length < 3 ? Math.max(.82, back * .82) : back); cam.position.x += drift; cam.lookAt(look);
    shiftNow > .002 ? cam.setViewOffset(innerWidth, innerHeight, innerWidth * shiftNow / 2, 0, innerWidth, innerHeight) : cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    ripple.offset.set(time * .012, time * .02);
    // elephants
    herd.forEach((e, i) => {
      const p = g?.players[i], a = inputs?.[i] ?? {}, live = p && !p.out, playing = live && (g.phase === 'bucket' || g.phase === 'mice'), fire = playing && a.fire, suck = playing && a.suck && !fire, joy = over && i === winner;
      for (const [w, on] of [['fire', fire || (playing && !suck)], ['suck', suck], ['joy', joy]]) e.w[w] = lerp(e.w[w], on ? 1 : 0, soft(w === 'suck' ? 9 : 7, dt));
      const face = !g || over ? Math.PI : 0; e.yaw = lerp(e.yaw, face + (p?.out && !over ? (place(i) < 0 ? 1 : -1) * 1.5 : 0), soft(3, dt));
      e.out = p?.out ? Math.min(1, e.out + dt / 3.2) : 0; const home = place(i), gone = smooth(e.out) * 24 * (home < 0 ? -1 : 1); e.x = lerp(e.x, home, soft(4, dt));
      e.root.position.set(e.x + gone, 0, 2.9); e.root.scale.setScalar(.92); e.root.visible = e.out < 1; e.tub.visible = e.out < .02 && !over && !!g;
      const walk = e.out > 0 && e.out < 1 ? 1 : 0, bob = calm ? 0 : 1;
      e.body.rotation.set((e.w.fire * (fire ? -.05 : -.02) + e.w.joy * -.1) + (fire ? Math.sin(time * 40) * .004 : 0), e.yaw + clamp(e.ax, -1.6, 1.6) * -.16 * e.w.fire, (Math.sin(time * 1.1 + e.seed) * .014 + walk * Math.sin(time * 11) * .06) * bob);
      e.body.position.y = (Math.sin(time * 1.9 + e.seed) * .012 + walk * Math.abs(Math.sin(time * 11)) * .1 + (joy ? Math.abs(Math.sin(time * 5.5)) * .28 : 0)) * bob;
      const flap = Math.sin(time * (joy ? 14 : 1.5 + e.seed * .06) + e.seed) * (joy ? .35 : .13) + Math.max(0, Math.sin(time * .6 + e.seed) - .9) * 2.4 * Math.sin(time * 13);
      e.ears.forEach((r, s) => { r.rotation.set(.08, (s ? 1 : -1) * (.42 + flap * bob), (s ? 1 : -1) * -.06); });
      e.tail.rotation.z = Math.sin(time * 2.1 + e.seed * 3) * .32 * bob; e.blink -= dt; if (e.blink < -.14) e.blink = rnd(1.6, 5.5); e.lids.forEach(l => { l.rotation.x = e.blink < 0 ? -.95 : .72 - (p?.out ? .7 : 0); });
      if (playing) { target(mode, a.x ?? 0, a.y ?? 3, v2); const ax = (v2.x - e.x) / 9; e.ax = lerp(e.ax, ax, soft(14, dt)); e.ay = lerp(e.ay, ((a.y ?? 3) - 3) / 3, soft(14, dt)); }
      trunk(e, dt);
      e.ring.visible = !!playing; if (playing) { e.ring.position.copy(target(mode, a.x ?? 0, a.y ?? 3, v2)); if (mode === 'mice') e.ring.rotation.set(-BOARD.tilt, 0, 0); else e.ring.quaternion.copy(cam.quaternion); e.ring.scale.setScalar(lerp(e.ring.scale.x, fire ? .86 : 1.15, soft(12, dt))); }
      if (suck && Math.random() < dt * 26) drop(v1.set(e.x + 1.8 + rnd(-.4, .4), .62, -.14 + rnd(-.4, .4)), v2.set(rnd(-1, 1), rnd(1.5, 3.4), rnd(-1, 1)), rnd(.04, .09), .6);
      if (joy) for (let n = 0; n < 4; n++) drop(e.tip, v2.set(rnd(-2.6, 2.6), rnd(6, 10), rnd(-2.6, 2.6)), rnd(.05, .13), 2);
      const mine = g && !over ? g.packets.filter(d => d.i === i) : [];
      for (const d of mine) {
        if (!d.a) { d.a = e.tip.clone(); d.b = target(mode, d.x, d.y, V(0, 0, 0)); d.arc = mode === 'mice' ? 1.5 : 2.7; d.at = V(0, 0, 0); d.id = uid++; }
        flying(d, d.t, d.at); if (Math.random() < dt * 3.2) { flying(d, d.t + .02, v2).sub(d.at).multiplyScalar(26); v2.x += rnd(-1.4, 1.4); v2.y += rnd(-1, 1.4); drop(d.at, v2, rnd(.03, .085), .7); }
      }
      jet(e, mine, fire);
    });
    // buckets
    pails.forEach((b, i) => {
      const p = g?.players[i], on = g && !p.out && (mode === 'bucket' || (g.phase === 'won')); b.show = lerp(b.show, on ? 1 : 0, soft(on ? 3 : 2.2, dt)); b.g.visible = b.show > .02 && !!g; if (!b.g.visible) { b.px = null; b.level = 0; return; }
      const at = bucketAt(g, i); target('bucket', at.x, at.y, v1); const x = v1.x, y = v1.y + (1 - smooth(b.show)) * 13, vx = b.px === null ? 0 : (x - b.px) / Math.max(dt, .004); b.px = x;
      b.g.position.set(x, y, WALL.z - .4 + i * .35 - .5); b.wob = lerp(b.wob, clamp(-vx * .05, -.4, .4), soft(3, dt)); b.swing.rotation.z = b.wob + Math.sin(time * 2 + i) * .03; b.bal.rotation.z = -b.wob * .8;
      b.level = lerp(b.level, p.fill, soft(8, dt)); const h = Math.max(.02, b.level * (BH - .1)), r = lerp(R0, R1, b.level * .95) - .07; b.fill.scale.set(lerp(R0, r, .55), h, lerp(R0, r, .55)); b.fill.position.y = -BH + h / 2 + .03; b.fill.visible = b.level > .01;
    });
    // mice
    boardUp = lerp(boardUp, hunting || (g && (mode === 'stole')) ? 1 : 0, soft(3.2, dt)); board.visible = boardUp > .01; board.position.y = BOARD.y - (1 - boardUp) * 9;
    const seen = new Set();
    for (const m of g?.mice ?? []) {
      seen.add(m.id); let s = mice.get(m.id); if (!s) { mice.set(m.id, s = spare[m.kind].pop() ?? makeMouse(m.kind)); s.g.visible = true; }
      const sunk = m.by ? 0 : clamp(Math.min(m.k + .12, 1.1 - m.k) * 10, 0, 1), t = m.gone ?? 0; s.g.position.set(m.x * SX, m.y * BOARD.sy - 7 * t * t - t, m.by ? 5.5 * t - 5 * t * t + .1 : (sunk - 1) * 1.6 + .02); s.g.rotation.z = m.face - Math.PI / 2;
      s.g.visible = m.by ? t < 1.3 : m.up || sunk > .05; s.b.rotation.set(m.by ? t * 11 : 0, 0, m.by ? t * 7 : Math.sin(time * 26 + m.id) * .07); s.b.position.y = m.by ? 0 : Math.abs(Math.sin(time * 24 + m.id)) * .06; s.feet.forEach((f, n) => { f.position.z = [-.25, -.25, .3, .3][n] + Math.sin(time * 30 + m.id + (n % 3 ? 3.1 : 0)) * .1; });
    }
    for (const [id, s] of mice) if (!seen.has(id)) { s.g.visible = false; mice.delete(id); spare[s.kind].push(s); }
    // loose water
    bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 13 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .04) b.life = 0; const s = b.life > 0 ? b.r * Math.min(1, b.life * 5) : 0; o.position.copy(b.p); o.scale.set(s, s * (1 + Math.min(1.2, Math.abs(b.v.y) * .09)), s); } else o.scale.setScalar(0); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); }); drops.instanceMatrix.needsUpdate = true;
    conf.visible = over && winner >= 0 && !calm; if (conf.visible) { flakes.forEach((f, i) => { f.y -= f.s * dt; if (f.y < 0) f.y = 14; o.position.set(focus + f.x + Math.sin(time * f.w + f.a) * .5, f.y, f.z); o.rotation.set(time * f.w, f.a + time, time * f.w * .7); o.scale.setScalar(1); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true; o.rotation.set(0, 0, 0); }
    gl.render(scene, cam);
    if (dt > .042 && !fixed) { if (++slow > 40 && ratio > .7) { ratio *= .8; slow = 0; size(); } } else slow = Math.max(0, slow - .5);
  }
  const size = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); }; addEventListener('resize', size); size();
  const px = v => { v.project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  const dispose = o => { scene.remove(o); };
  return {
    draw,
    herd(n) { while (herd.length > n) { const e = herd.pop(); [e.root, e.jetMesh, e.ring].forEach(dispose); dispose(pails.pop().g); } while (herd.length < n) { const i = herd.length, e = makeElephant(COLORS[i]); herd.push(e); pails.push(makeBucket(COLORS[i])); e.x = place(i) + 12; } },
    view(name, i = -1, side = 0) { view = name; winner = i; shift = side; },
    splash(d, big) { const p = d.b; if (!p) return; for (let n = big ? 3 : 2; n--;) drop(p, v2.set(rnd(-2.4, 2.4), rnd(1.5, 4.6), rnd(.2, 2.6)), rnd(.04, .11), .7); },
    burst(m) { target('mice', m.x, m.y, v1); for (let n = 26; n--;) drop(v1, v2.set(rnd(-5, 5), rnd(2, 7), rnd(0, 5)), rnd(.05, .16), 1); },
    over: (m) => px(target('mice', m.x, m.y, v1).add(v2.set(0, 1, 0))),
    foot: i => herd[i] ? px(v1.set(herd[i].x, 0, 5.2)) : { x: 0, y: 0 }, head: i => herd[i] ? px(v1.set(herd[i].x, 4.3, 2.9)) : { x: 0, y: 0 },
  };
}
