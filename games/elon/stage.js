// The window onto the scene: drawing, sliding, pinching, and working out who was tapped.
import * as T from './vendor/three.js';
import { Kit, meshes, clock, random, Sight, pitch, toEye } from './kit.js';
import { person, someone, elonLook, EXTRAS } from './people.js';

export const WIDE = 60, HIGH = 33.75, sinP = Math.sin(pitch), cosP = Math.cos(pitch);
const EDGE = { x: 27.5, top: -21.5, bottom: 22 };
export const LEVELS = { easy: { crowd: .55, alike: 3, seen: [.95, 1] }, medium: { crowd: .8, alike: 8, seen: [.7, 1] }, hard: { crowd: 1.08, alike: 18, seen: [.55, .86] } };

// ---- Filling a scene ----
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }\n`;
const surface = (mat, code) => { mat.onBeforeCompile = s => { s.uniforms.uTime = clock.uTime; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'varying vec3 vW; uniform float uTime;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + code); }; mat.customProgramCacheKey = () => code; return mat; };
function ground(kit, { paint, base, grain = .1, height }) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), k = 2048 / 100; x.fillStyle = base; x.fillRect(0, 0, 2048, 2048); x.setTransform(k, 0, 0, k, 1024, 1024); paint?.(x);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const g = new T.PlaneGeometry(100, 100, 140, height ? 300 : 140); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (height || kit.height)(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const m = new T.Mesh(g, surface(new T.MeshStandardMaterial({ map, roughness: .95 }), `diffuseColor.rgb*=1.+${grain.toFixed(3)}*(vn(vW.xz*9.)*.6+vn(vW.xz*31.)*.7+vn(vW.xz*1.3)*.5-.9);`)); m.receiveShadow = true; return m;
}
function water({ x, z, w, d, y = .02, deep = '#1f86b8', light = '#54c4dc', foam = .5, round }) {
  const g = round ? new T.CylinderGeometry(w / 2, w / 2, .001, 48) : new T.PlaneGeometry(w, d); if (!round) g.rotateX(-Math.PI / 2); else g.scale(1, 1, d / w);
  const L = new T.Color(light), m = new T.Mesh(g, surface(new T.MeshStandardMaterial({ color: deep, roughness: .28 }), `vec2 w=vW.xz; float t=uTime*.35; float a=vn(w*vec2(.35,.9)+vec2(t,t*.7)), b=vn(w*vec2(.8,1.9)-vec2(t*.8,t*.4)); float l=smoothstep(.09,.0,abs(a-b)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${L.r.toFixed(3)},${L.g.toFixed(3)},${L.b.toFixed(3)}),clamp(a*.55+b*.35,0.,1.)); diffuseColor.rgb+=l*${foam.toFixed(2)}*vec3(.5,.55,.55);`));
  m.position.set(x, y, z); m.receiveShadow = true; return m;
}

export function fill(scene, seed, level) {
  const r = random(seed), kit = new Kit(), L = LEVELS[level], people = [], near = new Map(), water_ = [];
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
  scene.build(api);
  // People who might fool you: one or two of the right things, never the whole look.
  const X = scene.where || (() => true); let n = L.alike, tries = 900;
  while (n > 0 && tries--) {
    const x = r.in(-EDGE.x, EDGE.x), z = r.in(EDGE.top, EDGE.bottom); if (!X(x, z) || !kit.free(x, z, .4) || !apart(x, z, .75)) continue; const k = n-- % 4;
    api.who(x, z, r.in(-.7, .7), { size: 1.04, twin: true, ...[{ top: '#24262c', pattern: 'jacket', under: '#ffffff', legs: '#34507f', style: 'bald', hat: '' }, { top: '#24262c', pattern: 'jacket', under: '#ffffff', style: 'quiff', hair: '#e6c476', hat: '' }, { style: 'quiff', hair: '#3b2317', pattern: 'jacket', top: '#24406e', under: '#ffffff', hat: '' }, { style: 'quiff', hair: '#3b2317', pattern: 'plain', top: '#17181c', legs: '#34507f', hat: '', specs: 'shades' }][k], pose: r.pick(['stand', 'hips', 'thumb', 'wave']) });
  }
  const targets = hide(kit, r, L, X, apart, note, api);
  return { kit, people, targets, scene, ground: ground(kit, scene.ground), water: water_ };
}
function hide(kit, r, L, where, apart, note, api) {
  const sight = new Sight(kit), out = [], pens = new Kit();
  for (const id of ['elon', 'robot', 'hedgehog', 'sink', 'dog']) {
    let best, bestScore = -1e9, points, look, pose = r.pick(['hips', 'thumb', 'stand', 'wave']);
    if (id === 'elon') { look = { ...elonLook(), pose }; person(pens.at(0, 0), look, random(1)); points = [...look.eye, ...look.bodyAt].map(p => p.map(v => v * 1.06)); } else points = EXTRAS[id].draw(pens.at(0, 0));
    const small = id === 'hedgehog' || id === 'dog', need = id === 'elon' ? 4 : 0;
    for (let i = 0, good = 0; i < 6000 && good < 40; i++) {
      const x = r.in(-EDGE.x, EDGE.x), z = r.in(EDGE.top, EDGE.bottom); if (!where(x, z) || !kit.free(x, z, small ? .36 : .4) || !apart(x, z, i < 4000 ? .66 : .56) || out.some(t => Math.hypot(t.x - x, t.z - z) < 7)) continue;
      const ry = r.in(-.6, .6), c = Math.cos(ry), s = Math.sin(ry), y = kit.height(x, z); let eyes = 0, seen = 0;
      points.forEach((p, k) => { if (sight.clear(x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c, null)) { seen++; if (k < 5) eyes++; } });
      const f = seen / points.length; if (eyes < need || f < .45) continue;
      const [lo, hi] = L.seen, score = -Math.max(0, lo - f) * 10 - Math.max(0, f - hi) * 4 + r() * .8; good += score > -.4;
      if (score > bestScore) { bestScore = score; best = { x, z, ry, y, f }; }
    }
    if (!best) continue;                           // no fair place to hide this one, so it sits this round out
    const pen = kit.at(best.x, best.z, best.ry); if (id === 'elon') { look.isElon = true; person(pen, look, r); } else { pen.phase = r() * 6; EXTRAS[id].draw(pen); }
    note(best.x, best.z); out.push({ id, ...best, tall: { elon: 1.66, robot: 1.5, hedgehog: .66, sink: 1, dog: 1.05 }[id], base: pen.base });
  }
  return out;
}

// ---- The window ----
export function makeStage(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  const world = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400), sun = new T.DirectionalLight('#fff', 3), sky = new T.HemisphereLight('#fff', '#888', 1.4); world.add(sun, sun.target, sky);
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 42, bottom: -42, near: 1, far: 190 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 1.6;
  const big = Math.min(4096, gl.capabilities.maxTextureSize); sun.shadow.mapSize.set(big, big);
  let w = 1, h = 1, unit = 1, ratio = Math.min(devicePixelRatio || 1, 2), now = null, want = null, view = { x: 0, v: 0, zoom: 1 }, group = null, cur = null, busyUntil = 0, pad = { top: 0, bottom: 0 }, paused = false;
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

  let last = 0, frames = 0, spent = 0, skip = false, slow = 0;
  function frame(t) {
    requestAnimationFrame(frame); if (paused || document.hidden) { last = t; return; }
    const dt = Math.min(100, t - last); last = t; skip = !skip; const active = want || t < busyUntil || touches.size; if (!active && (skip || (slow > 1 && t % 100 > 34))) return;       // at rest, half the frames are plenty
    if (want) { const k = Math.min(1, (t - want.at) / want.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; for (const p of ['x', 'v']) view[p] = want.from[p] + (want.to[p] - want.from[p]) * e; view.zoom = want.from.zoom * (want.to.zoom / want.from.zoom) ** e; if (k === 1) { const d = want.done; want = null; d(); } aim(); }
    else if (glide) { view.x += glide.x * dt; view.v += glide.v * dt; glide.x *= .92; glide.v *= .92; clamp(view); aim(); if (Math.hypot(glide.x, glide.v) * unit < .02) glide = null; else stir(80); }
    const s = t / 1000; clock.uTime.value = s; cur?.kit.movers.forEach((f, i) => clock.uMove.value[i].set(...f(s)));
    onFrame?.(); gl.render(world, cam);
    if (active && dt < 90) { spent += dt; if (++frames === 40) { const ms = spent / 40; frames = spent = 0; if (ms > 30 && slow < 3) { slow++; ratio = Math.max(.7, ratio * .8); size(); } } }  // give up sharpness before smoothness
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
      cur = made; group = new T.Mesh(); group.material.visible = false; group.add(made.ground, ...made.water.map(water), ...meshes(made.kit)); world.add(group);
      const L = made.scene.light; sun.color.set(L.sun); sun.intensity = L.power; sky.color.set(L.sky); sky.groundColor.set(L.bounce); sky.intensity = L.fill; gl.toneMappingExposure = L.exposure || 1; const d = L.from || [-.55, 1, .5]; sun.position.set(d[0] * 80, d[1] * 80, d[2] * 80); gl.setClearColor(made.scene.ground.base);
      clock.uPoke.value.fill(0); gl.shadowMap.needsUpdate = true; stir(1500);
    },
    poke(base, high) { clock.uPoke.value.set([base[0], base[1], base[2], high]); stir(900); },
    // Who is under the finger? The five things to find get a slightly bigger target.
    pick(px, py) {
      let best = null, near = 1e9; for (const t of cur.targets) { const d = off(px, py, t, t.tall) - (.4 * unit + 13); if (d < 0 && d < near) { near = d; best = { target: t }; } }
      for (const o of cur.people) { const d = off(px, py, { x: o.x, y: o.at[1], z: o.z }, 1.6 * o.size) - .32 * unit; if (d < 0 && d < near) { near = d; best = { person: o }; } } return best;
    },
    snap() { gl.render(world, cam); return canvas; },
  };
}
