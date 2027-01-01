// The window onto the scene: drawing, sliding, pinching, and working out who was tapped.
import * as T from './vendor/three.js';
import { Kit, M, LOOKS, meshes, closeUp, clock, random, Sight, pitch, toEye } from './kit.js';
import { person, someone, elonLook, EXTRAS } from './people.js';

export const WIDE = 60, HIGH = 33.75, sinP = Math.sin(pitch), cosP = Math.cos(pitch);
const EDGE = { x: 27.5, top: -21.5, bottom: 22 };
export const LEVELS = { easy: { crowd: .55, alike: 3, over: 0 }, medium: { crowd: .8, alike: 8, over: .06 }, hard: { crowd: 1.08, alike: 18, over: .2 } };

// ---- Filling a scene ----
const surface = (mat, code, key) => { mat.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: clock.uTime, uFine: clock.uFine, uTall: clock.uTall }); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'varying vec3 vW; uniform float uTime;\n' + LOOKS + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nvec2 p=vW.xz; float lift=0., rough=.94;\n' + code + '\nfloat ao=nook(vW); diffuseColor.rgb*=mix(vec3(.56,.54,.64)*ao,vec3(1.),ao);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <normal_fragment_maps>', 'if(lift!=0.) normal=bumped(-vViewPosition,normal,lift);'); }; mat.customProgramCacheKey = () => key + code.length; return mat; };
// What the ground is like underfoot. Roads and paths painted across grass keep their own surface.
const UNDERFOOT = {
  sand: `float k=vn(p*9.)*.5+vn(p*33.)*.6+vn(p*1.3)*.5-.8, r=sin(p.y*6.5+vn(p*.9)*7.+p.x*.8); diffuseColor.rgb*=1.+.11*k+.035*r+.1*(vn(p*.17)-.5); lift=(r*.02+vn(p*2.6)*.035+vn(p*38.)*.006)*(.35+.65*uFine);`,
  mars: `float k=vn(p*7.)*.6+vn(p*29.)*.7+vn(p*1.1)*.7-1.; diffuseColor.rgb*=1.+.15*k+.16*(vn(p*.13)-.5); float r=vn(p*vec2(1.1,3.4)); lift=(r*.07+vn(p*26.)*.012)*(.3+.7*uFine);`,
  snow: `float k=vn(p*.5)*.6+vn(p*2.3)*.4; diffuseColor.rgb*=.965+.07*k; lift=(k*.16+vn(p*24.)*.006)*(.5+.5*uFine); diffuseColor.rgb+=uFine*step(.9965,h2(floor(p*26.)))*.5; rough=.8;`,
  floor: `vec2 t=abs(fract(p/2.5)-.5); float j=smoothstep(.492,.497,max(t.x,t.y)); diffuseColor.rgb*=(1.-.16*j)*(.96+.08*vn(p*.6))*(.985+.03*vn(p*40.)); rough=.3+.2*vn(p*1.4)+j*.4; lift=-j*.01*uFine;`,
  grass: `bool lawn=diffuseColor.g>max(diffuseColor.r*1.12,diffuseColor.b*1.35); if(lawn){ float k=vn(p*vec2(16.,6.))*.6+vn(p*vec2(41.,15.))*.5, big=vn(p*.3); diffuseColor.rgb*=.66+.5*k+.3*(big-.5); diffuseColor.r*=.94+.16*big; lift=k*.035*(.3+.7*uFine); } else { float k=vn(p*34.)*.6+vn(p*80.)*.4; diffuseColor.rgb*=.9+.17*k+.1*(vn(p*.5)-.5); lift=k*.008*uFine; rough=.86; }`,
};
function ground(kit, { paint, base, kind = 'sand', height }) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), k = 2048 / 100; x.fillStyle = base; x.fillRect(0, 0, 2048, 2048); x.setTransform(k, 0, 0, k, 1024, 1024); paint?.(x);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const g = new T.PlaneGeometry(100, 100, 140, height ? 300 : 140); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (height || kit.height)(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const m = new T.Mesh(g, surface(new T.MeshStandardMaterial({ map }), UNDERFOOT[kind], kind)); m.receiveShadow = true; m.userData.canvas = c; return m;
}
function water({ x, z, w, d, y = .02, deep = '#1f86b8', light = '#54c4dc', foam = .5, round }) {
  const g = round ? new T.CylinderGeometry(w / 2, w / 2, .001, 48) : new T.PlaneGeometry(w, d); if (!round) g.rotateX(-Math.PI / 2); else g.scale(1, 1, d / w);
  const L = new T.Color(light), m = new T.Mesh(g, surface(new T.MeshStandardMaterial({ color: deep }), `float t=uTime*.35; vec2 w=p+.35*vec2(vn(p*.7+t),vn(p*.7-t)); float a=vn(w*vec2(.35,.9)+vec2(t,t*.7)), b=vn(w*vec2(.8,1.9)-vec2(t*.8,t*.4)); float l=smoothstep(.07,.0,abs(a-b)); diffuseColor.rgb=mix(diffuseColor.rgb*.82,vec3(${L.r.toFixed(3)},${L.g.toFixed(3)},${L.b.toFixed(3)}),clamp(a*.6+b*.4,0.,1.)); diffuseColor.rgb+=l*l*${foam.toFixed(2)}*vec3(.5,.55,.55); rough=.14; lift=(a+b*.6)*.16+vn(w*6.+t*3.)*.012;`, 'water' + light));
  m.position.set(x, y, z); m.receiveShadow = true; return m;
}
// Tufts, daisies, pebbles and shells. The smallest ones are only drawn close up.
function litter(kit, r, floor, kind) {
  if (kind === 'floor' || kind === 'snow') return; const s = document.createElement('canvas'); s.width = s.height = 400; const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(floor.userData.canvas, 0, 0, 400, 400); const px = x.getImageData(0, 0, 400, 400).data, many = kind === 'grass' ? 2600 : 700;
  for (let i = 0; i < many; i++) {
    const a = r.in(-31, 31), b = r.in(-28, 27); if (!kit.free(a, b, .12)) continue; const k = (Math.floor((b + 50) * 4) * 400 + Math.floor((a + 50) * 4)) * 4, lawn = px[k + 1] > px[k] * 1.06; const p = kit.at(a, b, r.in(0, 6)); p.fine = true;
    if (kind === 'grass') { if (!lawn) continue; const c = `rgb(${[0, 1, 2].map(j => Math.round(px[k + j] * r.in(.78, 1.12))).join()})`; p.mat = M.leaf; for (let j = 0; j < 4; j++) { const t = j * 1.7, h = r.in(.1, .24); p.put('cone', Math.cos(t) * .05, h / 2, Math.sin(t) * .05, .035, h, .02, c, { rx: Math.sin(t) * .4, rz: -Math.cos(t) * .4 }); } if (i % 9 === 0) { p.fine = false; p.mat = M.toy; p.dot(.05, .15, 0, .1, r.pick(['#ffffff', '#ffffff', '#ffe27a', '#f7b4cc']), { h: .05 }); p.fine = true; p.dot(.05, .18, 0, .045, '#f2b92c'); } }
    else if (kind === 'sand') { if (px[k] < px[k + 2] * 1.1) continue; if (i % 4) p.dot(0, .02, 0, r.in(.05, .12), r.pick(['#cbb489', '#b9a37c', '#e9dcc0']), { h: .05 }); else { const c = r.pick(['#f7e3d4', '#f2b9a4', '#ffffff']); for (let j = 0; j < 5; j++) p.bar([0, .03, 0], [Math.sin(j * .5 - 1) * .11, .05, Math.cos(j * .5 - 1) * .11], .018, c); } }
    else { p.mat = M.rough; p.fine = i % 3 > 0; const w = r.in(.07, p.fine ? .16 : .3); p.sph(0, w * .2, 0, w, r.pick(['#8a4c36', '#a5664a', '#74402e']), { h: w * .7 }); }
  }
}

export function fill(scene, seed, level) {
  const r = random(seed), kit = new Kit(), floor = ground(kit, scene.ground), L = LEVELS[level], people = [], near = new Map(), water_ = [];
  const cell = (x, z) => Math.floor(x) * 512 + Math.floor(z);
  const apart = (x, z, gap) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of near.get(cell(x + i, z + j)) || []) if (Math.hypot(o.x - x, o.z - z) < gap) return false; return true; };
  const note = (x, z, o) => { const k = cell(x, z); (near.get(k) ?? near.set(k, []).get(k)).push({ x, z }); if (o) { o.x = x; o.z = z; people.push(o); } };
  const api = {
    kit, r, level, at: (...a) => kit.at(...a), block: (...a) => kit.block(...a), mover: f => kit.mover(f),
    // One person, on purpose. Extra words describe them.
    who(x, z, ry, more = {}, y = 0) { const o = someone(r, more), p = kit.at(x, z, ry, y); if (more.mv) p.mv = more.mv; person(p, o, r); if (!more.mv) note(x, z, o); else o.x = 999; return o; },
    // On something already drawn, such as a chair or a boat.
    on(pen, more = {}) { const o = someone(r, more); person(pen, o, r); const [x, , z] = pen.base; if (!pen.mv) note(x, z, o); return o; },
    crowd(n, { x0 = -33, x1 = 33, z0 = -28, z1 = 30, gap = .82, look, face, where, y = 0 } = {}) {
      n = Math.round(n * L.crowd); let tries = n * 14;
      while (n > 0 && tries-- > 0) {
        const x = r.in(x0, x1), z = r.in(z0, z1); if (where && !where(x, z)) continue; if (!kit.free(x, z, .32) || !apart(x, z, gap)) continue;
        const more = look?.(x, z, r) || {}, ry = face ? face(x, z, r) : r.in(-1.5, 1.5); api.who(x, z, ry, more, y); n--;
      }
    },
    line(x, z, dx, dz, n, more = () => ({})) { for (let i = 0; i < n; i++) api.who(x + dx * i + r.in(-.08, .08), z + dz * i + r.in(-.08, .08), Math.atan2(-dx, -dz) + r.in(-.5, .5), more(i, r)); },
    water(o) { water_.push(o); },
    wander: () => { const k = r(); return k < .3 ? { pose: 'stand' } : k < .42 ? { pose: 'hips' } : k < .52 ? { pose: 'phone', item: 'phone' } : k < .58 ? { pose: 'wave' } : k < .64 ? { pose: 'drink', item: 'cup', itemCol: r.pick(['#e23b32', '#2f6fd0', '#3f9e4d']) } : k < .69 ? { pose: 'drink', item: 'cone', itemCol: r.pick(['#ffc4dc', '#fff3d6', '#7a4a30', '#a6e0c0']) } : k < .74 ? { item: r.pick(['case', 'bag']), itemCol: r.pick(['#8d2f3a', '#24406e', '#c8954a']) } : k < .79 ? { pose: 'point' } : k < .83 ? { pose: 'think' } : k < .87 ? { pose: 'fold' } : k < .9 ? { pose: 'selfie', item: 'phone' } : k < .92 ? { item: 'balloon', pose: 'thumb', itemCol: r.pick(['#e23b32', '#f4c430', '#2f6fd0']) } : k < .94 ? { pose: 'thumb', item: 'dog', itemCol: '#e23b32' } : k < .97 ? { pose: 'hold', item: r.pick(['box', 'pizza', 'cake', 'camera', 'clip']) } : { pose: 'dance', sway: .12 }; },
  };
  kit.night = !!scene.night; scene.build(api);
  // People who might fool you: one or two of the right things, never the whole look.
  const X = scene.where || (() => true); let n = L.alike, tries = 900;
  while (n > 0 && tries--) {
    const x = r.in(-EDGE.x, EDGE.x), z = r.in(EDGE.top, EDGE.bottom); if (!X(x, z) || !kit.free(x, z, .4) || !apart(x, z, .75)) continue; const k = n-- % 4;
    api.who(x, z, r.in(-.7, .7), { size: 1.04, twin: true, ...[{ top: '#24262c', pattern: 'jacket', under: '#ffffff', legs: '#34507f', style: 'bald', hat: '' }, { top: '#24262c', pattern: 'jacket', under: '#ffffff', style: 'quiff', hair: '#e6c476', hat: '' }, { style: 'quiff', hair: '#3b2317', pattern: 'jacket', top: '#24406e', under: '#ffffff', hat: '' }, { style: 'quiff', hair: '#3b2317', pattern: 'plain', top: '#17181c', legs: '#34507f', hat: '', specs: 'shades' }][k], pose: r.pick(['stand', 'hips', 'thumb', 'wave']) });
  }
  const targets = hide(kit, r, L, X, apart, note, api);
  litter(kit, r, floor, scene.ground.kind); return { kit, people, targets, scene, ground: floor, water: water_ };
}
// Nobody is ever hidden by an object, still or moving. On the harder levels somebody else may stand a little in the way.
const SIZE = { elon: [.44, 1.78], robot: [.46, 1.52], hedgehog: [.46, .78], sink: [.46, 1.06], dog: [.56, 1.14] };
function hide(kit, r, L, where, apart, note, api) {
  const sight = new Sight(kit), out = [];
  for (const id of ['elon', 'robot', 'hedgehog', 'sink', 'dog']) {
    const [half, tall] = SIZE[id], small = id === 'hedgehog' || id === 'dog'; let best, top = -1e9;
    for (let i = 0, good = 0; i < 9000 && good < 30; i++) {
      const x = r.in(-EDGE.x, EDGE.x), z = r.in(EDGE.top, EDGE.bottom); if (!where(x, z) || !kit.free(x, z, small ? .42 : .46) || !apart(x, z, i < 6000 ? .68 : .6) || out.some(t => Math.hypot(t.x - x, t.z - z) < 7)) continue;
      const y = kit.height(x, z); let people = 0, face = 0, n = 0, thing = false;
      for (let b = 0; b <= 7 && !thing; b++) for (let a = -3; a <= 3; a++) { const h = .04 + b / 7 * tall, k = Math.min(.45, Math.max(0, h - .06) / toEye.y), c = sight.cover(x + a / 3 * half, y + h - k * toEye.y, z + (small ? .15 : .05) - k * toEye.z); n++; if (c === 2) { thing = true; break; } if (c) { people++; if (b > 3) face++; } }
      if (thing || face > (small ? 2 : 0)) continue; const over = people / n; if (over > L.over && i < 7000) continue;
      good++; const score = (over ? .3 : 0) - Math.max(0, over - L.over) * 20 + r(); if (score > top) { top = score; best = { x, z, ry: r.in(-.55, .55), y }; }
    }
    if (!best) continue;                           // no fair place to hide this one, so it sits this round out
    const pen = kit.at(best.x, best.z, best.ry); if (id === 'elon') person(pen, { ...elonLook(), pose: r.pick(['hips', 'thumb', 'stand', 'wave']) }, r); else { pen.phase = r() * 6; EXTRAS[id].draw(pen); }
    note(best.x, best.z); out.push({ id, ...best, tall: { elon: 1.66, robot: 1.5, hedgehog: .66, sink: 1, dog: 1.05 }[id], base: pen.base });
  }
  return out;
}

// ---- The window ----
export function makeStage(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), pm = new T.PMREMGenerator(gl);
  const tall = new T.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }), above = new T.OrthographicCamera(-50, 50, 50, -50, 0, 60); above.position.set(0, 50, 0); above.up.set(0, 0, -1); above.lookAt(0, 0, 0); clock.uTall.value = tall.texture;
  gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  const world = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400), sun = new T.DirectionalLight('#fff', 3), sky = new T.HemisphereLight('#fff', '#888', 1.4); world.add(sun, sun.target, sky);
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 42, bottom: -42, near: 1, far: 190 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 1.6;
  const big = Math.min(4096, gl.capabilities.maxTextureSize); sun.shadow.mapSize.set(big, big);
  let w = 1, h = 1, unit = 1, ratio = Math.min(devicePixelRatio || 1, 2), now = null, want = null, view = { x: 0, v: 0, zoom: 1 }, group = null, cur = null, busyUntil = 0, pad = { top: 0, bottom: 0 }, paused = false, far = [], close = null, seenAt = null, air = null;
  const maxZoom = () => Math.max(3, 190 / (Math.max(w / WIDE, h / HIGH) * 1.35));
  const clamp = o => {
    o.zoom = Math.min(maxZoom(), Math.max(1, o.zoom)); const u = Math.max(w / WIDE, h / HIGH) * o.zoom, a = Math.max(0, WIDE / 2 - w / u / 2), b = HIGH / 2 - h / u / 2, up = pad.top / u, down = pad.bottom / u;
    o.x = Math.min(a, Math.max(-a, o.x)); o.v = Math.min(b + up, Math.max(-b - down, o.v)); return o;
  };
  const aim = () => {
    unit = Math.max(w / WIDE, h / HIGH) * view.zoom; const W = w / unit / 2, H = h / unit / 2; cam.left = -W; cam.right = W; cam.top = H; cam.bottom = -H; cam.updateProjectionMatrix();
    const cx = view.x, cz = -view.v * sinP, cy = view.v * cosP; cam.position.set(cx + toEye.x * 150, cy + toEye.y * 150, cz + toEye.z * 150); cam.up.set(0, cosP, -sinP); cam.lookAt(cx, cy, cz);
  };
  const size = () => { w = innerWidth; h = innerHeight; gl.setPixelRatio(ratio); gl.setSize(w, h, false); clamp(view); aim(); stir(); };
  const stir = (ms = 600) => { busyUntil = Math.max(busyUntil, performance.now() + ms); };
  addEventListener('resize', size);
  const flat = (x, y, z) => [w / 2 + (x - view.x) * unit, h / 2 - (y * cosP - z * sinP - view.v) * unit];
  const go = (to, ms = 900) => new Promise(done => { want = { from: { ...view }, to: clamp({ ...view, ...to }), at: performance.now(), ms, done }; });
  const ahead = (x, y, z, zoom) => ({ x, v: y * cosP - z * sinP, zoom });

  // Close up, swap in the finely modelled shapes for whatever is in the window.
  function detail() {
    if (!close) return; const near = view.zoom > 2.3 && slow < 2, k = Math.min(1, Math.max(0, (view.zoom - 1.5) / 1)); clock.uFine.value = slow < 3 ? k * k * (3 - 2 * k) : 0; for (const m of far) m.visible = !near; if (!near) { for (const m of close.list) m.visible = false; seenAt = null; return; }
    const a = w / unit / 2, b = h / unit / 2, s = seenAt; if (s && view.x - a > s[0] && view.x + a < s[1] && view.v - b > s[2] && view.v + b < s[3] && view.zoom < s[4] * 1.5) { for (const m of close.list) m.visible = m.geometry.instanceCount > 0; return; }
    seenAt = [view.x - a * 1.3 - .5, view.x + a * 1.3 + .5, view.v - b * 1.3 - .5, view.v + b * 1.3 + .5, view.zoom]; close.cull(...seenAt);
  }
  // The sky and the ground, as the toys reflect them.
  function surroundings(L) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, L.sky); g.addColorStop(.36, '#ffffff'); g.addColorStop(.5, L.sky); g.addColorStop(.54, L.bounce); g.addColorStop(1, L.bounce); x.fillStyle = g; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ffffff'; x.fillRect(8, 9, 26, 13); x.fillRect(74, 7, 16, 16);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const s = new T.Scene(), ball = new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.MeshBasicMaterial({ map, side: T.BackSide, toneMapped: false })); ball.material.color.setScalar(1.25); s.add(ball); air?.dispose(); air = pm.fromScene(s, .03); world.environment = air.texture; world.environmentIntensity = L.air ?? .42; map.dispose(); ball.geometry.dispose(); ball.material.dispose();
  }
  let last = 0, frames = 0, spent = 0, skip = false, slow = 0;
  function frame(t) {
    requestAnimationFrame(frame); if (paused || document.hidden) { last = t; return; }
    const dt = Math.min(100, t - last); last = t; skip = !skip; const active = want || t < busyUntil || touches.size; if (!active && (skip || (slow > 1 && t % 100 > 34))) return;       // at rest, half the frames are plenty
    if (want) { const k = Math.min(1, (t - want.at) / want.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; for (const p of ['x', 'v']) view[p] = want.from[p] + (want.to[p] - want.from[p]) * e; view.zoom = want.from.zoom * (want.to.zoom / want.from.zoom) ** e; if (k === 1) { const d = want.done; want = null; d(); } aim(); }
    else if (glide) { view.x += glide.x * dt; view.v += glide.v * dt; glide.x *= .92; glide.v *= .92; clamp(view); aim(); if (Math.hypot(glide.x, glide.v) * unit < .02) glide = null; else stir(80); }
    const s = t / 1000; clock.uTime.value = s; cur?.kit.movers.forEach((f, i) => clock.uMove.value[i].set(...f(s)));
    onFrame?.(); detail(); gl.render(world, cam);
    if (active && dt < 90) { spent += dt; if (++frames === 40) { const ms = spent / 40; frames = spent = 0; if (ms > 30 && slow < 4) { slow++; ratio = Math.max(.7, ratio * .84); size(); } } }  // give up sharpness before smoothness
  }

  // ---- Fingers ----
  const touches = new Map(); let glide = null, moved = 0, pinch = null, onTap, onFrame, locked = false, trail = [];
  const zoomAt = (px, py, zoom) => { const x = view.x + (px - w / 2) / unit, v = view.v - (py - h / 2) / unit; view.zoom = zoom; clamp(view); unit = Math.max(w / WIDE, h / HIGH) * view.zoom; view.x = x - (px - w / 2) / unit; view.v = v + (py - h / 2) / unit; clamp(view); aim(); stir(); };
  const pair = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  canvas.addEventListener('pointerdown', e => { if (locked) return; canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); glide = null; if (want) { want.done(); want = null; } if (touches.size === 1) { moved = 0; trail = []; } if (touches.size === 2) { pinch = { ...pair(), zoom: view.zoom }; moved = 99; } });
  canvas.addEventListener('pointermove', e => {
    const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (touches.size === 1) { moved += Math.hypot(dx, dy); if (moved < 9) return; view.x -= dx / unit; view.v += dy / unit; clamp(view); aim(); trail.push([performance.now(), dx, dy]); if (trail.length > 6) trail.shift(); }
    else if (touches.size === 2 && pinch) { const n = pair(); view.x -= (n.x - pinch.x) / unit; view.v += (n.y - pinch.y) / unit; pinch.x = n.x; pinch.y = n.y; zoomAt(n.x, n.y, pinch.zoom * n.d / pinch.d); }
    stir();
  });
  const lift = e => { if (!touches.delete(e.pointerId)) return; if (touches.size === 1) { pinch = null; return; } if (touches.size || locked) return; if (e.type === 'pointerup' && moved < 9) onTap?.(e.clientX, e.clientY); else if (trail.length > 2 && performance.now() - trail.at(-1)[0] < 60) { const ms = Math.max(16, trail.at(-1)[0] - trail[0][0]), s = i => trail.reduce((a, t) => a + t[i], 0) / ms / unit; glide = { x: -s(1), v: s(2) }; stir(); } };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (!locked) zoomAt(e.clientX, e.clientY, view.zoom * Math.exp(-e.deltaY * .0014)); }, { passive: false });

  const off = (px, py, o, tall) => { const [ax, ay] = flat(o.x, o.y || 0, o.z), by = ay - tall * cosP * unit, y = Math.max(by, Math.min(ay, py)); return Math.hypot(px - ax, py - y); };
  size(); requestAnimationFrame(frame);
  return {
    view, flat, go, stir, get unit() { return unit; }, get zoom() { return view.zoom; }, get maxZoom() { return maxZoom(); },
    set onTap(f) { onTap = f; }, set onFrame(f) { onFrame = f; }, set locked(v) { locked = v; if (v) { touches.clear(); glide = null; } }, set paused(v) { paused = v; }, set pad(p) { pad = p; clamp(view); aim(); },
    zoomBy(k) { go({ zoom: view.zoom * k }, 280); },
    to(o, zoom, ms) { return go(ahead(o.x, (o.y || 0) + .8, o.z, zoom), ms); },
    show(made) {
      if (group) { world.remove(group); group.traverse(m => { m.geometry?.dispose(); if (m.material?.map) { m.material.map.dispose(); m.material.dispose(); } }); }
      cur = made; group = new T.Mesh(); group.material.visible = false; far = meshes(made.kit); close = closeUp(made.kit); seenAt = null; group.add(made.ground, ...made.water.map(water), ...far, ...close.list); for (const m of close.list) m.visible = false; far = far.filter(m => m.castShadow); world.add(group);
      const L = made.scene.light; sun.color.set(L.sun); sun.intensity = L.power; sky.color.set(L.sky); sky.groundColor.set(L.bounce); sky.intensity = L.fill * .42; surroundings(L); gl.toneMappingExposure = L.exposure || 1; const d = L.from || [-.55, 1, .5]; sun.position.set(d[0] * 80, d[1] * 80, d[2] * 80); gl.setClearColor(made.scene.ground.base);
      clock.uPoke.value.fill(0); clock.uMove.value.forEach(v => v.set(0, 0, 0));
      const kept = far.map(m => m.material), tops = new T.Scene(), tone = gl.toneMapping; far.forEach(m => { m.material = m.userData.tall; }); gl.toneMapping = 0; gl.shadowMap.enabled = false; const home = group; for (const m of [...far]) tops.add(m); gl.setRenderTarget(tall); gl.setClearColor('#000'); gl.render(tops, above); gl.setRenderTarget(null); far.forEach((m, i) => { m.material = kept[i]; home.add(m); }); gl.toneMapping = tone; gl.shadowMap.enabled = true; gl.setClearColor(made.scene.ground.base);   // how high everything stands, seen from above
      for (const m of far) m.visible = true; gl.shadowMap.needsUpdate = true; gl.render(world, cam); stir(1500);
    },
    poke(base, high) { clock.uPoke.value.set([base[0], base[1], base[2], high]); stir(900); },
    // Who is under the finger? The five things to find get a slightly bigger target.
    pick(px, py) {
      let best = null, near = 1e9; for (const t of cur.targets) { const d = off(px, py, t, t.tall) - (.4 * unit + 13); if (d < 0 && d < near) { near = d; best = { target: t }; } }
      for (const o of cur.people) { const d = off(px, py, { x: o.x, y: o.at[1], z: o.z }, 1.6 * o.size) - .32 * unit; if (d < 0 && d < near) { near = d; best = { person: o }; } } return best;
    },
    snap() { detail(); gl.render(world, cam); return canvas; },
  };
}
