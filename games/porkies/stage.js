// Draws the pie shop: pigs, pies and the big reveal. It is told what to show and decides nothing itself.
import * as T from './vendor/three.js';

export const COLORS = ['#e8393b', '#ffc02e', '#2f86ea', '#9a5be6', '#1fc2c9', '#f6ecd9'];
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const soft = (rate, dt) => 1 - Math.exp(-rate * dt), rnd = (a, b) => a + Math.random() * (b - a);
const back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;      // eases out with a little overshoot
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
const tex = (c, color, rep) => { const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 8; return t; };
const TOP = 1.62;                                 // height of the counter

async function models() {
  const r = await fetch(new URL('art/models.bin', import.meta.url)); if (!r.ok) throw new Error('models ' + r.status);
  const buf = await r.arrayBuffer(), len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), base = 4 + len, out = {};
  for (const [name, m] of Object.entries(head)) {
    const p = new Int16Array(buf, base + m.p, m.n * 3), q = new Int8Array(buf, base + m.m, m.n * 4), pos = new Float32Array(m.n * 3), nor = new Float32Array(m.n * 3), ao = new Float32Array(m.n);
    for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[i * 3 + k] / 32767 * m.scale; nor[i * 3 + k] = q[i * 4 + k] / 127; } ao[i] = q[i * 4 + 3] / 127; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('ao', new T.BufferAttribute(ao, 1));
    g.setIndex(new T.BufferAttribute(new Uint16Array(buf, base + m.x, m.i), 1)); out[name] = g;
  }
  return out;
}
// One material for skin, wool and pastry: baked shading in the creases, a fine surface, and a colour change where asked.
const grain = kind => tex(paint(256, 256, (k, w) => {
  k.fillStyle = '#888'; k.fillRect(0, 0, w, w);
  if (kind === 'knit') { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { k.lineWidth = 5; k.lineCap = 'round'; for (const s of [-1, 1]) { k.strokeStyle = '#ddd'; k.beginPath(); k.moveTo(x * 16 + 8, y * 16 + 13); k.lineTo(x * 16 + 8 + s * 5, y * 16 + 2); k.stroke(); } k.fillStyle = '#3335'; k.fillRect(x * 16 - 1, y * 16, 2, 16); } return; }
  for (let i = 0; i < 2600; i++) { const r = kind === 'pastry' ? rnd(1, 9) : rnd(.6, 2.4), x = Math.random() * w, y = Math.random() * w; k.fillStyle = i % 2 ? `rgba(30,30,30,${rnd(.03, .12)})` : `rgba(240,240,240,${rnd(.03, .12)})`; for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { k.beginPath(); k.arc(x + a, y + b, r, 0, 7); k.fill(); } }
}), false, [1, 1]);
function matter(opts, map, { scale = .5, bump = .02, dark = '#7a2f3a', extra = '' } = {}) {
  const m = new T.MeshStandardMaterial(opts);
  m.onBeforeCompile = s => {
    s.uniforms.uW = { value: map }; s.uniforms.uDark = { value: new T.Color(dark) };
    s.vertexShader = 'attribute float ao; varying float vAo; varying vec3 vRest; varying vec3 vRn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=ao; vRest=position; vRn=normal;');
    s.fragmentShader = 'uniform sampler2D uW; uniform vec3 uDark; varying float vAo; varying vec3 vRest; varying vec3 vRn;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tw=pow(abs(normalize(vRn)),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 tp=vRest*${scale.toFixed(3)};
        float wr=texture2D(uW,tp.zy).r*tw.x+texture2D(uW,tp.xz).r*tw.y+texture2D(uW,tp.xy).r*tw.z; ${extra}
        diffuseColor.rgb*=mix(uDark,vec3(1.),smoothstep(.0,.8,vAo)); diffuseColor.rgb*=.78+.42*wr;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1);
          vec3 gr=sign(dt)*(dFdx(wr)*r1+dFdy(wr)*r2)*${bump.toFixed(3)}; vec3 nn=abs(dt)*normal-gr; normal=length(nn)>1e-6?normalize(nn):normal; }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(.45,1.,vAo); reflectedLight.indirectSpecular*=vAo;');
  };
  m.customProgramCacheKey = () => `m${scale}${bump}${extra}`; return m;
}

export async function makeStage(canvas) {
  const M = await models(), gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.08;
  const fixed = +new URLSearchParams(location.search).get('ratio'); let ratio = fixed || Math.min(devicePixelRatio, 1.75), slow = 0;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .5, 90); scene.background = new T.Color('#0a2a22');
  const add = (geo, mat, parent = scene, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
  const std = (color, roughness = .6, more = {}) => new T.MeshStandardMaterial({ color, roughness, ...more });
  const lathe = (pts, seg = 40) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg), tube = (pts, r, n = 16) => new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, 8), ball = new T.SphereGeometry(1, 28, 20), cap = new T.SphereGeometry(1, 24, 10, 0, 6.2832, 0, Math.PI / 2);

  // ---- Light: a warm shop in the evening ----
  { const room = new T.Scene(), g = paint(16, 256, (k, w, h) => { const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6b5638'); g.addColorStop(.45, '#7d7a5c'); g.addColorStop(.6, '#2f4a3b'); g.addColorStop(1, '#2a1d14'); k.fillStyle = g; k.fillRect(0, 0, w, h); });
    room.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.MeshBasicMaterial({ map: tex(g, 1), side: T.BackSide })));
    for (const [x, y, z, r, c, p] of [[-22, 26, 20, 5, '#ffe2b4', 26], [18, 24, 24, 4, '#ffd9a0', 18], [30, 8, 6, 5, '#bfe0ff', 6]]) { const b = new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p) })); b.position.set(x, y, z); room.add(b); }
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .02).texture; pm.dispose(); scene.environmentIntensity = .72; }
  const key = new T.DirectionalLight('#ffe4bd', 2.7); key.position.set(-8, 15, 15); key.target.position.set(0, 2, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = .04; key.shadow.bias = -.0004; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -15, right: 15, top: 11, bottom: -9, near: 2, far: 44 }); scene.add(key, key.target);
  const rim = new T.DirectionalLight('#9fe0ff', .8); rim.position.set(10, 9, -8); scene.add(rim);

  // ---- The shop ----
  const tileW = 1.5, tileH = .75, U = 8, W = 16, glaze = ['#0f5a45', '#126350', '#0d5240', '#15694f', '#0f5e4b', '#0b4c3b'];
  const wallC = paint(1024, 1024, (k, w, h) => { k.fillStyle = '#06271e'; k.fillRect(0, 0, w, h); for (let y = 0; y < W; y++) for (let x = 0; x <= U; x++) { const a = w / U, b = h / W, X = (x - (y % 2) * .5) * a, Y = y * b, c = glaze[(x % U * 7 + y * 5 + (x % U) * y) % 6], g = k.createLinearGradient(0, Y, 0, Y + b); g.addColorStop(0, '#ffffff30'); g.addColorStop(.18, '#ffffff08'); g.addColorStop(1, '#00000038'); for (const f of [c, g]) { k.fillStyle = f; k.beginPath(); k.roundRect(X + 2.5, Y + 2.5, a - 5, b - 5, 6); k.fill(); } } });
  const wallB = paint(1024, 1024, (k, w, h) => { k.fillStyle = '#000'; k.fillRect(0, 0, w, h); for (let y = 0; y < W; y++) for (let x = 0; x <= U; x++) { const a = w / U, b = h / W, X = (x - (y % 2) * .5) * a, Y = y * b; for (const [i, c] of [[2, '#555'], [4, '#999'], [6, '#ccc'], [9, '#e8e8e8']]) { k.fillStyle = c; k.beginPath(); k.roundRect(X + i, Y + i, a - i * 2, b - i * 2, 7); k.fill(); } } });
  const span = [60 / (tileW * U), 27 / (tileH * W)], wall = add(new T.PlaneGeometry(60, 27), new T.MeshStandardMaterial({ map: tex(wallC, 1, span), bumpMap: tex(wallB, 0, span), bumpScale: 3, roughness: .2, envMapIntensity: 1.1 }), scene, 0, 10, -4.6, false);
  const glow = tex(paint(256, 256, (k, w) => { const g = k.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#ffdf9ecc'); g.addColorStop(.35, '#ffc97055'); g.addColorStop(1, '#ffb84a00'); k.fillStyle = g; k.fillRect(0, 0, w, w); }), 1), light = (x, y, z, s, o = .5, p = scene) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: glow, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); p.add(m); return m; };
  const brass = std('#d9a441', .28, { metalness: .9 }), wood = std('#5a331d', .5), dark = std('#3a2013', .55);
  const veins = paint(2048, 512, (k, w, h) => { k.fillStyle = '#efe9df'; k.fillRect(0, 0, w, h); for (let i = 0; i < 80; i++) { let x = rnd(-100, w), y = rnd(0, h), a = rnd(-.6, .2); k.strokeStyle = `rgba(${i % 4 ? '120,120,118' : '170,140,100'},${rnd(.05, .3)})`; k.lineWidth = rnd(.6, i % 9 ? 3 : 9); k.beginPath(); k.moveTo(x, y); for (let j = 0; j < 26; j++) { a += rnd(-.35, .35); a *= .9; x += Math.cos(a) * 26; y += Math.sin(a) * 26; k.lineTo(x, y); } k.stroke(); } });
  const marble = std('#ffffff', .16, { map: tex(veins, 1) }); add(new T.BoxGeometry(34, .3, 3.5), marble, scene, 0, TOP - .15, .85);
  add(new T.BoxGeometry(33.4, 4, 3), wood, scene, 0, TOP - 2.3, .7); add(tube([V(-17, TOP - .75, 2.75), V(17, TOP - .75, 2.75)], .07, 2), brass);
  for (let x = -15; x <= 15; x += 3) { add(new T.BoxGeometry(2.5, 2.6, .12), dark, scene, x, -.6, 2.24); add(new T.BoxGeometry(.16, .2, .5), brass, scene, x + 1.5, TOP - .75, 2.5); }
  const crustMap = grain('pastry'), bake = 'float hot=smoothstep(.45,1.,vRn.y)*.55+smoothstep(.55,.35,wr)*.6; diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.52,.32),clamp(hot,0.,1.));';
  const pastry = matter({ color: '#f3b563', roughness: .42 }, crustMap, { scale: .42, bump: .05, dark: '#8a4a1e', extra: bake }), golden = matter({ color: '#ffcf4a', roughness: .2, metalness: .85, emissive: '#a35a00', emissiveIntensity: .35 }, crustMap, { scale: .42, bump: .03, dark: '#c07010' });
  { const plank = std('#6d4124', .5), jars = ['#c8452f', '#e3a33a', '#7d9a3c', '#8c4a78'];
    for (const [x0, y] of [[-11.5, 6.4], [11.5, 6.4], [-11.5, 9.1], [11.5, 9.1], [0, 9.1]]) {
      add(new T.BoxGeometry(9, .2, 1.3), plank, scene, x0, y, -3.95); for (const s of [-3.9, 3.9]) add(tube([V(x0 + s, y - .1, -3.4), V(x0 + s, y - .5, -3.9), V(x0 + s, y - .9, -4.5)], .06, 8), brass);
      for (let i = 0; i < 6; i++) { const x = x0 - 3.7 + i * 1.48, kind = (i * 3 + x0 + y | 0) % 3; if (kind) { for (let j = 0; j <= (i + (y | 0)) % 2; j++) { const p = add(M.pie, pastry, scene, x, y + .1 + j * .62, -3.9); p.scale.setScalar(.58); p.rotation.y = i * 2 + j; } }
        else { add(lathe([[0, 0], [.46, 0], [.5, .1], [.5, .85], [.36, 1.02], [.36, 1.1]], 24), std(jars[(i + (y | 0)) % 4], .12), scene, x, y + .1, -3.9); add(new T.CylinderGeometry(.42, .42, .18, 24), brass, scene, x, y + 1.27, -3.9); } }
    } }
  for (const x of [-9, 0, 9]) { add(new T.CylinderGeometry(.03, .03, 8, 6), brass, scene, x, 14.2, 1); add(lathe([[.1, .9], [.3, .75], [.5, .4], [1.35, 0], [1.3, -.02], [.45, .33], [0, .4]], 36), std('#f2ead8', .3, { side: T.DoubleSide }), scene, x, 9.6, 1); add(ball, new T.MeshBasicMaterial({ color: '#fff0c8' }), scene, x, 9.72, 1, false).scale.setScalar(.3); light(x, 9.5, 1.4, 6, .55); light(x, 8, -4.5, 13, .5); }

  // ---- Pigs ----
  const skinMap = grain('skin'), knit = grain('knit');
  const skin = matter({ color: '#f2a29c', roughness: .5 }, skinMap, { scale: .7, bump: .012, extra: 'float sn=smoothstep(1.34,1.48,vRest.z)*step(.2,vRest.y); float ck=smoothstep(.55,.0,distance(vec3(abs(vRest.x),vRest.yz),vec3(.86,.7,.72))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.27,.29),clamp(sn*.55+ck*.32,0.,1.));' });
  const earSkin = matter({ color: '#ee9893', roughness: .55 }, skinMap, { scale: .7, bump: .012, extra: 'float inr=smoothstep(.02,.4,vRn.z)*smoothstep(.95,.5,vRest.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.26,.3),inr*.6);' }), lidSkin = std('#e98f8c', .5);
  const white = std('#ffffff', .15), black = new T.MeshPhysicalMaterial({ color: '#170c0c', roughness: .08, clearcoat: 1 }), hoofM = matter({ color: '#6b4038', roughness: .4 }, skinMap, { dark: '#3a1c18' }), browM = std('#8d3f38', .8), felt = c => std(c, .75), band = std('#1b1716', .5);
  const hats = [
    (g, c) => { add(lathe([[.74, 0], [.72, .3], [.62, .62], [.35, .82], [0, .86]]), felt(c), g); add(lathe([[.7, .02], [1.06, .02], [1.14, .1], [1.12, .14], [1.02, .08], [.7, .08]]), felt(c), g); add(new T.CylinderGeometry(.755, .765, .17, 40, 1, true), band, g, 0, .14, 0); },
    (g, c) => { add(new T.CylinderGeometry(.78, .78, .42, 40), std('#f0d79a', .8), g, 0, .25, 0); add(lathe([[0, 0], [1.2, 0], [1.2, .09], [0, .09]]), std('#f0d79a', .8), g); add(new T.CylinderGeometry(.795, .795, .24, 40, 1, true), felt(c), g, 0, .2, 0); },
    (g, c) => { const m = felt(c), a = add(ball, m, g, 0, .16, -.06); a.scale.set(1.02, .36, 1.02); const p = add(cap, m, g, 0, .04, .62); p.scale.set(.74, .14, .62); add(ball, m, g, 0, .52, -.06).scale.set(.1, .06, .1); },
    (g, c) => { add(lathe([[.62, 0], [.62, .05], [.72, 1.3], [.68, 1.36], [0, 1.36]]), std(c, .38), g); add(lathe([[.6, 0], [1.02, .04], [1.1, .14], [1.07, .18], [.98, .1], [.6, .08]]), std(c, .38), g); add(new T.CylinderGeometry(.65, .64, .24, 40, 1, true), band, g, 0, .2, 0); },
    (g, c) => { const m = matter({ color: c, roughness: .9 }, knit, { scale: 1.1, bump: .05, dark: '#0d6f74' }), geo = lathe([[.9, -.1], [.88, .1], [.74, .56], [.4, .9], [0, .98]]); geo.setAttribute('ao', new T.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1)); add(geo, m, g); add(new T.TorusGeometry(.88, .16, 12, 40), std('#ffffff', .95), g, 0, -.02, 0).rotation.x = Math.PI / 2; add(ball, std('#ffffff', 1), g, 0, 1.1, 0).scale.setScalar(.27); },
    (g, c) => { add(new T.ConeGeometry(.66, 1.45, 32), std(c, .5), g, 0, .72, 0); for (let i = 0; i < 9; i++) { const y = .2 + i * .115, r = .67 * (1 - y / 1.45) + .01, a = i * 2.2; add(ball, std(COLORS[i % 5], .5), g, Math.cos(a) * r, y, Math.sin(a) * r, false).scale.setScalar(.085); } add(ball, std('#ff8fa3', 1), g, 0, 1.5, 0).scale.setScalar(.2); },
  ];
  const chef = g => { const m = std('#fffdf6', .85); add(new T.CylinderGeometry(.72, .68, .6, 36), m, g, 0, .28, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; add(ball, m, g, Math.cos(a) * .52, .86, Math.sin(a) * .52).scale.set(.46, .42, .46); } add(ball, m, g, 0, 1.08, 0).scale.set(.62, .42, .62); };
  const makeHead = (parent, i) => {
    const g = new T.Group(); parent.add(g); add(M.head, skin, g);
    const ears = [1, -1].map(s => { const e = new T.Group(); e.position.set(s * .74, 1.6, -.02); e.scale.setScalar(.92); g.add(e); add(M.ear, earSkin, e); return e; });
    const eyes = [1, -1].map(s => { const e = new T.Group(); e.position.set(s * .43, 1.4, .82); g.add(e); add(ball, white, e, 0, 0, 0, false).scale.set(.245, .275, .2); const p = new T.Group(); e.add(p); add(ball, black, p, 0, 0, .125, false).scale.set(.125, .145, .095); add(ball, white, p, .045, .06, .208, false).scale.setScalar(.034); const lid = new T.Group(); e.add(lid); add(cap, lidSkin, lid, 0, 0, 0, false).scale.set(.272, .3, .235); const b = add(tube([V(-.24, -.03, .05), V(0, .07, .09), V(.24, -.03, .02)], .05, 10), browM, g, s * .45, 1.8, .84, false); return { p, lid, b, s }; });
    const hat = new T.Group(); hat.position.set(0, 1.86, -.12); hat.rotation.set(-.1, 0, i === 'baker' ? 0 : [.13, -.12, .06, -.16, .05, .18][i]); hat.scale.setScalar(.9); g.add(hat); i === 'baker' ? chef(hat) : hats[i](hat, COLORS[i]);
    return { g, ears, eyes, hat, blink: rnd(1, 5), lx: 0, ly: 0, lid: 0, brow: 0 };
  };
  const face = (h, dt, lx, ly, tired, brow) => { h.lx += (lx - h.lx) * soft(11, dt); h.ly += (ly - h.ly) * soft(11, dt); h.lid += (tired - h.lid) * soft(7, dt); h.brow += (brow - h.brow) * soft(8, dt); if ((h.blink -= dt) < -.13) h.blink = rnd(1.6, 6); const shut = h.blink < 0 ? 1 : h.lid; for (const e of h.eyes) { e.p.rotation.set(-h.ly * .55, h.lx * .6, 0); e.lid.rotation.x = lerp(-1.15, .75, shut); e.b.rotation.z = e.s * h.brow * .4; e.b.position.y = 1.8 + Math.max(0, -h.brow) * .1; } };
  const makePig = i => {
    const root = new T.Group(); scene.add(root); const wool = matter({ color: COLORS[i], roughness: .92 }, knit, { scale: 1.25, bump: .05, dark: '#4a3340' }), up = new T.Group(); root.add(up); up.position.y = .95;
    add(M.body, wool, up); add(M.collar, wool, up); const neck = new T.Group(); neck.position.set(0, 2.05, .08); up.add(neck); const head = makeHead(neck, i);
    const arms = [1, -1].map(s => { const a = new T.Group(); a.position.set(s * 1.02, 1.72, .18); a.scale.x = s; up.add(a); add(M.arm, wool, a); add(M.cuff, wool, a); add(M.trotter, trot, a); add(M.hoof, hoofM, a); return a; });
    const plate = new T.Group(); root.add(plate); plate.position.set(0, TOP, 1.62); add(lathe([[0, .03], [.62, .03], [.86, .12], [.88, .09], [.6, 0], [0, 0]]), std('#fbf8f1', .15), plate); const p = add(M.pie, pastry, plate, 0, .04, 0); p.scale.setScalar(.56); plate.visible = false;
    return { i, root, up, neck, head, arms, plate, x: 0, serve: 0, joy: 0, sad: 0, duck: 0, hand: 0, seed: rnd(0, 9), gx: 0, gy: 0, gt: 0, lean: 0 };
  };
  const trot = matter({ color: '#f2a29c', roughness: .5 }, skinMap, { scale: .7, bump: .012 });

  // ---- Stacks of pies won, and the pie on show ----
  const CAP = 200, stack = new T.InstancedMesh(M.pie, pastry, CAP); stack.castShadow = stack.receiveShadow = true; stack.frustumCulled = false; stack.count = 0; scene.add(stack); let shown = [];
  const big = new T.Group(), dish = new T.Group(); scene.add(big); big.position.set(0, TOP, 1.05); big.visible = false; big.add(dish);
  add(lathe([[0, 0], [.7, 0], [.62, .1], [.2, .2], [.17, .62], [.4, .74], [1.3, .8], [1.34, .9], [1.28, .88], [0, .84]]), std('#fbf8f1', .14), big); dish.position.y = .86; dish.scale.setScalar(1.12);
  const bowl = add(M.bowl, pastry, dish), lidG = new T.Group(); dish.add(lidG); lidG.position.y = .88; const lid = add(M.lid, pastry, lidG), gravy = add(new T.CircleGeometry(.8, 40), std('#4d2410', .25), dish, 0, .5, 0, false); gravy.rotation.x = -Math.PI / 2;
  const rays = new T.Mesh(new T.PlaneGeometry(17, 17), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, map: tex(paint(512, 512, (k, w) => { k.translate(w / 2, w / 2); for (let i = 0; i < 18; i++) { const g = k.createRadialGradient(0, 0, 20, 0, 0, w / 2); g.addColorStop(0, '#ffe08acc'); g.addColorStop(1, '#ffc23a00'); k.fillStyle = g; k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, w / 2, i / 18 * 6.283, i / 18 * 6.283 + .19); k.fill(); } }), 1) })); rays.position.set(0, 2.2, -1.3); big.add(rays); const halo = light(0, 1.8, .2, 7, 0, big);
  const steamT = tex(paint(128, 128, (k, w) => { const g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#ffffff66'); g.addColorStop(1, '#ffffff00'); k.fillStyle = g; k.fillRect(0, 0, w, w); }), 1), puffs = Array.from({ length: 26 }, () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: steamT, transparent: true, depthWrite: false, opacity: 0 })); m.renderOrder = 4; scene.add(m); return { m, life: 0 }; }); let nextPuff = 0;
  const puff = (x, y, z, s, v = 1) => { const p = puffs[nextPuff = (nextPuff + 1) % puffs.length]; p.m.position.set(x, y, z); p.life = 1; p.s = s; p.v = v; p.d = rnd(-.25, .25); };
  const poppers = new Map(), popper = i => { if (!poppers.has(i)) { const g = new T.Group(); dish.add(g); poppers.set(i, { g, h: makeHead(g, i) }); } return poppers.get(i); };
  const CONF = 260, conf = new T.InstancedMesh(new T.PlaneGeometry(.2, .12), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .5 }), CONF); conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  const flakes = Array.from({ length: CONF }, (_, i) => { conf.setColorAt(i, new T.Color([...COLORS, '#ff8fa3', '#ffd34d'][i % 8])); return { p: V(0, -9, 0), v: V(0, 0, 0), a: rnd(0, 6), w: rnd(2, 6) }; }); let party = 0;
  const burst = (n, x, y, z, pow) => { party = 6; conf.visible = true; for (let i = 0; i < n; i++) { const f = flakes[i], a = rnd(0, 6.28), r = rnd(.2, 1) * pow; f.p.set(x, y, z); f.v.set(Math.cos(a) * r, rnd(5, 11) * pow / 4, Math.abs(Math.sin(a)) * r * .5); } };

  // ---- Cameras: [height, distance, look height] ----
  const VIEWS = { lobby: [5.4, 15.5, 4.3], play: [7.2, 18.5, 5.7], reveal: [6.2, 15.4, 5.2], over: [4.6, 13.5, 4] };
  let view = 'lobby', at = VIEWS.lobby.slice(), pigs = [], shift = 0, shiftNow = 0, time = 0, focus = 0, focusNow = 0, W0 = 0, H0 = 0, bigKey = '', bigT = 0, opened = 0; const o = new T.Object3D(), v = V(0, 0, 0);
  const gap = () => pigs.length > 5 ? 3.05 : pigs.length > 4 ? 3.45 : 4.1, spot = i => (i - (pigs.length - 1) / 2) * gap();
  function size() { const w = innerWidth, h = innerHeight; if (w === W0 && h === H0) return; W0 = w; H0 = h; gl.setPixelRatio(ratio); gl.setSize(w, h, false); }

  function draw(S, dt) {
    size(); time += dt; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, B = S.big;
    // the pie on show
    if (B && B.key !== bigKey) { bigKey = B.key; bigT = 0; opened = 0; bowl.material = lid.material = pastry; lidG.position.set(0, .88, 0); lidG.rotation.set(0, 0, 0); for (const p of poppers.values()) p.g.visible = false; } big.visible = !!B; if (!B) bigKey = '';
    let boom = false, k = 0;
    if (B) { bigT += dt; const e = Math.min(1, bigT / .45); big.scale.setScalar(Math.max(.01, back(e))); dish.rotation.y = B.open ? 0 : Math.sin(bigT * 1.6) * .25; dish.rotation.z = B.open ? 0 : Math.sin(bigT * 31) * .022 * clamp(bigT - .8, 0, 1.6);
      if (Math.random() < dt * 7) puff(rnd(-.4, .4), TOP + 2.3, 1.1, rnd(.9, 1.6));
      if (B.open) { if (!opened) { boom = true; for (let i = 0; i < 9; i++) puff(rnd(-.9, .9), TOP + 2, 1.5, rnd(1.4, 2.6), 1.7); if (B.true) { bowl.material = lid.material = golden; burst(CONF, 0, TOP + 2, 1.2, 4.2); } } opened += dt; k = Math.min(1, opened / .55); const t = opened;
        if (B.true) { lidG.position.set(0, .88 + 1.15 * back(k) + Math.sin(time * 2.4) * .06, 0); lidG.rotation.y += dt * 1.1; }
        else { lidG.position.set(1.5 * k + .12, .88 + Math.sin(Math.min(1, t / .6) * 2.6) * 1.9 - Math.max(0, t / .6 - .45) * .9 * Math.min(1, k) , -.5 * k); lidG.position.y = Math.max(.42, lidG.position.y); lidG.rotation.z = -Math.min(1.25, t * 3); }
        (B.true ? [] : B.heads).forEach((i, j, all) => { const p = popper(i), n = all.length, s = n > 1 ? .58 : .84; p.g.visible = true; p.g.scale.setScalar(s); const w = Math.exp(-t * 3) * Math.sin(t * 13); p.g.position.set((j - (n - 1) / 2) * .92, lerp(-1.3, n > 1 ? .78 : .7, back(k)) + w * .2, .12); p.g.rotation.set(w * .1, Math.sin(time * 1.3 + j) * .22, Math.sin(time * 2.1 + j) * .07); face(p.h, dt, Math.sin(time * 1.7) * .9, .1, .32, .75); for (const [q, s2] of [[p.h.ears[0], 1], [p.h.ears[1], -1]]) q.rotation.set(.15, 0, -s2 * (.5 + w * .5)); }); }
    }
    gravy.visible = !B?.true; rays.material.opacity += ((B?.open && B.true ? .8 : 0) - rays.material.opacity) * soft(6, dt); rays.rotation.z += dt * .22; halo.material.opacity = rays.material.opacity;
    // the pigs
    pigs.forEach((p, i) => { const s = S.pigs[i] ?? {}; let tx = spot(i); if (view === 'reveal') { const L = pigs.length >> 1, right = i >= L, side = right ? pigs.length - L : L, k = right ? i - L : L - 1 - i; tx = (right ? 1 : -1) * (3.1 + k * Math.min(3.3, 4.5 / Math.max(1, side - 1))); } if (view === 'over' && S.win?.length) tx = S.win.includes(i) ? (S.win.indexOf(i) - (S.win.length - 1) / 2) * 3.3 : tx + Math.sign(tx - spot(S.win[0]) || 1) * 3; p.x += (tx - p.x) * soft(7, dt); p.root.position.x = p.x;
      const win = view === 'over' && S.win?.includes(i), hide = s.gone || (B?.open && !B.true && B.heads.includes(i) && opened > 0) || (view === 'over' && !win);
      for (const [q, t, r] of [['duck', hide ? 1 : 0, 9], ['joy', s.joy || win ? 1 : 0, 8], ['sad', s.sad ? 1 : 0, 6], ['hand', s.hand ? 1 : 0, 8], ['serve', s.serve ? 1 : 0, 0]]) p[q] = r ? p[q] + (t - p[q]) * soft(r, dt) : clamp(p[q] + (t ? dt / .5 : -dt / .2), 0, 1);
      const br = Math.sin(time * 2 + p.seed), hop = calm ? 0 : Math.abs(Math.sin(time * 5.4 + p.seed)) * p.joy; p.up.position.y = .95 + br * .03 + hop * .42 - p.duck * 5.2; p.up.rotation.z = Math.sin(time * 5.4 + p.seed) * .06 * p.joy; p.root.visible = p.duck < .98;
      p.gt -= dt; if (p.gt < 0) { p.gt = rnd(.5, 2.4); p.gx = rnd(-1, 1); p.gy = rnd(-.25, .25); }
      let lx = p.gx * .4, ly = p.gy; if (s.look === 'up') { lx = -p.x * .06; ly = .85; } else if (s.look === 'write') { lx = p.gx * .5; ly = -.6; } else if (s.look === 'pie') { lx = clamp(-p.x * .25, -1, 1); ly = -.25; } else if (s.look === 'sly') { lx = p.gx > 0 ? 1 : -1; ly = .05; }
      face(p.head, dt, lx, ly, clamp(p.sad * .55 + (s.look === 'sly' ? .3 : 0), 0, .7), s.look === 'sly' ? .6 : p.sad ? -.7 * p.sad : -.15 - p.joy * .5);
      p.neck.rotation.y += (lx * .42 - p.neck.rotation.y) * soft(6, dt); p.neck.rotation.x += (-ly * .22 + p.sad * .22 - p.neck.rotation.x) * soft(6, dt); p.neck.rotation.z = Math.sin(time * 1.1 + p.seed) * .035 + Math.sin(time * 5.4 + p.seed) * .09 * p.joy;
      [1, -1].forEach((q, j) => { p.head.ears[j].rotation.set(.12 + p.sad * .9 + Math.sin(time * 5.4 + p.seed) * .12 * p.joy, 0, -q * (.5 + p.sad * .5 + Math.max(0, Math.sin(time * .9 + p.seed + j * 2) - .96) * 6)); const w = s.look === 'write' && !s.serve ? Math.sin(time * 9 + p.seed) * .05 * j : 0, up = Math.max(p.joy, j ? 0 : p.hand); p.arms[j].rotation.set(-1.75 * up + w - p.duck * .6, 0, q * .18 * up + (up ? Math.sin(time * 8 + j) * .12 * up : 0)); });
      p.plate.visible = p.serve > 0 && !hide; const sv = back(p.serve); p.plate.scale.setScalar(Math.max(.01, sv)); p.plate.position.y = TOP; if (s.serve && p.serve < .9 && p.serve > .3 && Math.random() < .3) puff(p.x, TOP + .9, 1.9, .8); if (s.serve && Math.random() < dt * 1.2) puff(p.x + rnd(-.2, .2), TOP + .8, 1.8, rnd(.5, .9)); });
    // the stacks
    let n = 0, landed = 0; const most = Math.max(7, ...S.pigs.map(s => s.score || 0)), h = Math.min(.35, 2.5 / most), show = view !== 'over' && view !== 'lobby';
    if (show) pigs.forEach((p, i) => { const want = S.pigs[i]?.score || 0; shown[i] ??= want; const was = Math.floor(shown[i]); shown[i] = want < shown[i] ? want : Math.min(want, shown[i] + dt * 3.4); if (Math.floor(shown[i]) > was) landed++; const N = Math.ceil(shown[i]); for (let j = 0; j < N && n < CAP; j++) { const f = j < Math.floor(shown[i]) ? 0 : 1 - (shown[i] - j); o.position.set(p.x + gap() * .5 - .06, TOP + j * h + f * f * 3, .5); o.scale.set(.4, h / 1.03, .4); o.rotation.set(0, j * 2.3 + i, 0); o.updateMatrix(); stack.setMatrixAt(n++, o.matrix); } });
    stack.count = n; stack.visible = n > 0; stack.instanceMatrix.needsUpdate = true;
    for (const p of puffs) { if (p.life <= 0) continue; p.life -= dt / 1.7; p.m.position.y += dt * 1.1 * p.v; p.m.position.x += dt * p.d; const s = p.s * (1.7 - p.life); p.m.scale.set(s, s, 1); p.m.material.opacity = Math.max(0, p.life) * (1 - p.life) * 2.4; }
    if (view === 'over' && S.win?.length && party < 1) burst(CONF, rnd(-4, 4), 8, 1, 4); party -= dt;
    if (conf.visible) { flakes.forEach((f, i) => { f.v.y = Math.max(-1.9, f.v.y - 11 * dt); f.v.x *= 1 - dt; f.p.addScaledVector(f.v, dt); f.p.x += Math.sin(time * 3 + i) * dt * .6; o.position.copy(f.p); o.scale.setScalar(1); o.rotation.set(time * f.w + f.a, f.a, time * f.w * .6); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true; if (party < 0) conf.visible = false; }
    // the camera
    const q = VIEWS[view], a = innerWidth / innerHeight, free = 1 - shift; let dist = q[1]; if (view !== 'over' && view !== 'reveal') { const need = (pigs.length * gap() + 1.4) / (2 * Math.tan(17 * Math.PI / 180) * a * free) + 1.5; dist = view === 'lobby' ? Math.max(12.5, need) : Math.max(q[1], need); }
    const r = soft(calm ? 30 : 4, dt); at[0] += (q[0] - at[0]) * r; at[1] += (dist - at[1]) * r; at[2] += (q[2] - at[2]) * r; shiftNow += (shift - shiftNow) * soft(6, dt);
    cam.aspect = a; cam.position.set(calm ? 0 : Math.sin(time * .23) * .35, at[0], at[1]); cam.lookAt(v.set(0, at[2], 0)); cam.setViewOffset(innerWidth, innerHeight, shiftNow * innerWidth / 2, 0, innerWidth, innerHeight); cam.updateProjectionMatrix();
    gl.render(scene, cam);
    if (!fixed && dt > .034 && dt < .119) { if (++slow > 50 && ratio > .8) { ratio *= .82; slow = 0; W0 = 0; } } else slow = Math.max(0, slow - .4);
    return { landed, boom };
  }
  return { draw, seats(n) { while (pigs.length < n) { const p = makePig(pigs.length); pigs.push(p); p.x = spot(pigs.length - 1) + 1; p.duck = 1; } while (pigs.length > n) scene.remove(pigs.pop().root); shown.length = Math.min(shown.length, n); },
    view(name, s = 0) { view = name; shift = s; }, reset() { shown = pigs.map(() => 0); },
    foot(i) { const p = pigs[i]; if (!p) return { x: 0 }; v.set(p.x, TOP, 2.6).project(cam); return { x: (v.x + 1) / 2 * innerWidth }; }, get ratio() { return ratio; }, info: gl.info };
}
