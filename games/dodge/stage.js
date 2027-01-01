// Draws the game. It reads everything from engine.js and decides nothing itself.
import * as T from '../squirt/vendor/three.js';
import { box } from '../race/shapes.js';
import { carGeos, animalGeos, scenery, rocket, starbase, PAINTS, BOOST, DOOR } from './models.js';
import { where, SEATS, LOOP, SHIP, HOP, HALF } from './engine.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = (r, dt) => 1 - Math.exp(-r * dt), ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEVEL = { grass: 0, road: -.14, river: -.16, lily: -.2, rail: -.1, site: -.02 }, NIGHT = new T.Color('#05070f'), DAY = new T.Color('#8fd3f0');
const spot = (n, s) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };        // the same random number every time for the same place

export function makeStage(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const fixed = +new URLSearchParams(location.search).get('ratio'); let ratio = fixed || Math.min(devicePixelRatio, 1.5), slow = 0, W = 1, H = 1, shift = 0;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 900), sky = DAY.clone(); scene.background = sky; scene.fog = new T.Fog(sky, 130, 420);
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; gl.setPixelRatio(ratio); gl.setSize(W, H, false); cam.aspect = W / H; }; addEventListener('resize', size); size();
  const hemi = new T.HemisphereLight('#ffffff', '#a9b98c', 1.75), sun = new T.DirectionalLight('#fff3dc', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(hemi, sun, sun.target);

  // ---- Pools: one drawing call for every copy of a thing ----
  const world = new T.Group(); scene.add(world); const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), paintMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), plain = new T.MeshStandardMaterial({ roughness: 1 });
  const o = new T.Object3D(), tint = new T.Color();
  const pool = (geo, max, { mat = solid, cast = true, take = true, color = false, home = world } = {}) => { const m = new T.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = take; m.count = 0; if (color) m.setColorAt(0, tint.set('#fff')); home.add(m);
    return { m, start() { m.count = 0; }, put(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, c, rx = 0, rz = 0) { if (m.count >= max) return; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); if (c) m.setColorAt(m.count, tint.set(c)); m.count++; }, done() { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }; };
  const S = scenery(), G0 = carGeos(), cars = Object.fromEntries(Object.entries(G0).map(([k, g]) => [k, { skin: g.skin && pool(g.skin, 70, { mat: paintMat, color: true }), rest: pool(g.rest, 70) }])), carList = Object.values(cars).flatMap(c => [c.skin, c.rest].filter(Boolean));
  const unit = box(1, 1, 1), ground = pool(unit, 400, { mat: plain, cast: false, color: true }), marks = pool(unit, 900, { mat: plain, cast: false, color: true }), still = Object.fromEntries(['pine', 'oak', 'round', 'rock', 'bush', 'stump', 'charger', 'lily', 'rails', 'post'].map(k => [k, pool(S[k], 420, { cast: !['rails', 'lily'].includes(k) })])), stillList = [ground, marks, ...Object.values(still)];
  const moving = Object.fromEntries(['log2', 'log3', 'log4', 'plank', 'train', 'drone'].map(k => [k, pool(S[k], k === 'train' ? 8 : 90)])), lampMat = new T.MeshBasicMaterial({}), lamps = pool(unit, 60, { mat: lampMat, cast: false, take: false, color: true }), foam = pool(unit, 260, { mat: plain, cast: false, color: true }), moveList = [...carList, ...Object.values(moving), lamps, foam];
  const BITS = 900, bits = [], bitPool = pool(unit, BITS, { mat: new T.MeshStandardMaterial({ roughness: 1, emissive: '#fff', emissiveIntensity: .12 }), cast: false, take: false, color: true, home: scene });
  const bit = (x, y, z, vx, vy, vz, c, s, life, { fall = 12, grow = -1, drag = 0, floor = -.1 } = {}) => { if (bits.length < BITS) bits.push({ x, y, z, vx, vy, vz, c, s, life, full: life, fall, grow, drag, floor, r: Math.random() * 3 }); };
  const burst = (x, y, z, cs, n, v, s = .16) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, k = Math.random() * v; bit(x, y + .1, z, Math.cos(a) * k, 1.5 + Math.random() * v * 1.3, Math.sin(a) * k, cs[i % cs.length], s * (.6 + Math.random() * .8), .5 + Math.random() * .5); } };

  // ---- The ground: rebuilt only when a new row comes into view ----
  let built = '';
  function lay(G) {
    const ns = [...G.rows.keys()], key = ns[0] + '.' + ns.length + '.' + ns.at(-1) + G.aisle + G.pad; if (key === built) return; built = key; for (const p of stillList) p.start();
    for (const w of G.rows.values()) {
      const n = w.n, z = -n, y = LEVEL[w.kind], wide = 110, strip = (c, x = 0, width = wide, top = y, d = 1.002) => ground.put(x, top - .5, z, 0, width, 1, d, c), sides = (c, top = y + .002) => { for (const s of [-1, 1]) ground.put(s * (HALF + .5 + 25), top - .5, z, 0, 50, 1, 1.002, c); };
      if (w.kind === 'grass') { strip(n & 1 ? '#9fd352' : '#95ca49'); sides(n & 1 ? '#7fb340' : '#77ab39'); for (const [x, k] of w.things) still[k].put(x, y, z, k === 'charger' ? 0 : Math.floor(spot(n, x) * 4) * Math.PI / 2, .92 + spot(n, x + 40) * .16); for (let i = 0; i < 46; i++) { const s = i & 1 ? 1 : -1, x = s * (HALF + 1 + (i >> 1)), r = spot(n, x); if (r < .46) still[['pine', 'oak', 'round', 'pine', 'rock', 'bush'][Math.floor(r / .46 * 6)]].put(x, y, z, Math.floor(r * 97) % 4 * Math.PI / 2, .95 + r * .5); } for (let i = 0; i < 4; i++) { const x = spot(n, i + 70) * 16 - 8, r = spot(n, i + 90); if (r < .5) marks.put(x, y + .02, z + r - .25, 0, .1, .05, .1, ['#fff', '#ffd23f', '#ff8fb0', '#7fc63e'][i]); } }
      if (w.kind === 'road') { strip('#545b69'); sides('#4a515e'); if (G.rows.get(n + 1)?.kind === 'road') for (let x = -27; x < 28; x += 3) marks.put(x + (n & 1 ? .7 : 0), y + .004, z - .5, 0, 1.2, .01, .07, '#aab2c0'); else marks.put(0, y + .004, z - .47, 0, wide, .01, .05, '#788192'); }
      if (w.kind === 'river' || w.kind === 'lily') { strip(w.kind === 'lily' ? '#43b9ea' : '#3fb2e6', 0, wide, -.34); sides('#359fd3', -.338); w.pads?.forEach(x => still.lily.put(x, -.36, z, spot(n, x) * 6)); }
      if (w.kind === 'rail') { strip('#8f8a88', 0, wide, y - .04); sides('#827d7b', y - .038); still.rails.put(0, y - .04, z); for (const x of [-4.5, 4.5]) still.post.put(x, y - .02, z + .46, 0, .8); }
      if (w.kind === 'site') strip(n & 1 ? '#ead9a6' : '#e6d49d', 0, 260);
      if (w.kind === 'grass' && ['river', 'lily'].includes(G.rows.get(n - 1)?.kind)) marks.put(0, -.2, z + .5, 0, wide, .28, .06, '#8a6a3f');
    }
    for (const p of stillList) p.done();
  }

  // ---- Starbase ----
  const base = new T.Group(), R = rocket(), ship = new T.Group(), boost = new T.Group(), stack = new T.Group(), bare = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .15 }), mesh = (g, m = solid) => { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; return q; };
  boost.add(mesh(R.booster, bare)); ship.add(mesh(R.ship, bare), mesh(R.rim)); ship.position.y = BOOST; stack.add(boost, ship); scene.add(stack); base.add(mesh(starbase()));
  const sea = new T.Mesh(new T.PlaneGeometry(1400, 900), new T.MeshStandardMaterial({ color: '#35a5d8', roughness: .6 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, .0, -13 - 450); const sand = new T.Mesh(new T.PlaneGeometry(1400, 60), new T.MeshStandardMaterial({ color: '#e8d6a1', roughness: 1 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -.03, -16); sand.receiveShadow = true; base.add(sea, sand); const turf = new T.Mesh(new T.PlaneGeometry(600, 300), new T.MeshStandardMaterial({ color: '#86bd44', roughness: 1 })); turf.rotation.x = -Math.PI / 2; turf.position.set(0, -.6, 150); base.add(turf); scene.add(base); base.visible = stack.visible = false;
  const glow = (color, opacity) => new T.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, fog: false }), fire = new T.Group(), fireMat = glow('#ffc14d', .8), coreMat = glow('#fffbe8', 1), edge = glow('#ff7a1f', .6); [[1.0, 5.2, edge], [.74, 4, fireMat], [.45, 2.8, coreMat]].forEach(([r, h, m], i) => { const c = new T.Mesh(new T.ConeGeometry(r, h, 10), m); c.rotation.x = Math.PI; c.position.y = -h / 2 - .1; c.renderOrder = 6 + i; fire.add(c); }); stack.add(fire); fire.visible = false;
  const space = new T.Group(); { const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), r = 420; p.set([Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r], i * 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const stars = new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })); space.add(stars); space.stars = stars.material;
    const e = new T.IcosahedronGeometry(90, 12), q = e.attributes.position, c = new Float32Array(q.count * 3), v = V(), k = new T.Color(); for (let i = 0; i < q.count; i += 3) { v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(V(q.getX(i + j), q.getY(i + j), q.getZ(i + j))); v.divideScalar(270); const land = Math.sin(v.x * 5 + 1) * Math.cos(v.z * 4.5 + v.y * 3) + .6 * Math.sin(v.y * 9 + v.x * 7), cloud = Math.sin(v.x * 11 + v.y * 15) * Math.cos(v.z * 13 - v.x * 5); k.set(Math.abs(v.y) > .97 || cloud > .62 ? '#ffffff' : land > .42 ? land > .8 ? '#c9b26b' : '#58b04a' : '#2f8fe0'); for (let j = 0; j < 3; j++) c.set([k.r, k.g, k.b], (i + j) * 3); } e.setAttribute('color', new T.BufferAttribute(c, 3)); const earth = new T.Mesh(e, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, fog: false })); space.add(earth); space.earth = earth; } scene.add(space); space.visible = false;

  // ---- The players ----
  const A = animalGeos(), people = new Map(), ringGeo = new T.RingGeometry(.4, .52, 4, 1, Math.PI / 4); ringGeo.rotateX(-Math.PI / 2);
  function actor(p) { let a = people.get(p.pid); if (a && a.kind === p.animal && a.seat === p.seat) return a; if (a) scene.remove(a.g, a.ring); const g = new T.Group(), m = A[p.animal], body = mesh(m.body); g.add(body); a = { kind: p.animal, seat: p.seat, g, parts: m.parts.map(q => { const e = mesh(q.geo); e.position.set(...q.at); e.kind = q.kind; e.tilt = q.tilt || 0; g.add(e); return e; }), yaw: Math.PI, pop: 1, y: 0, ring: new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: SEATS[p.seat], transparent: true, opacity: .95, depthWrite: false })) }; scene.add(g, a.ring); people.set(p.pid, a); return a; }
  const limbs = (a, hop, n) => { for (const q of a.parts) { const s = Math.sign(q.position.x); if (q.kind === 'wing') q.rotation.z = s * (hop ? 1.3 + Math.sin(clock * 50) * .5 : .1); if (q.kind === 'arm') q.rotation.set(hop ? (calm ? .4 : 2.5) : Math.sin(clock * 2 + s) * .08, 0, s * .1); if (q.kind === 'wag') q.rotation.set(q.tilt, 0, Math.sin(clock * 11 + n) * .5); if (q.kind === 'tail') q.rotation.set(q.tilt + (hop ? .35 : 0), Math.sin(clock * 2.6 + n) * .25, 0); } };
  const TURN = [0, Math.PI / 2, Math.PI, -Math.PI / 2]; let clock = 0;
  function cast(list, G, dt) {
    for (const [pid, a] of people) if (!list.some(p => p.pid === pid)) { scene.remove(a.g, a.ring); people.delete(pid); }
    list.forEach((p, n) => {
      const a = actor(p), g = a.g; const at = where(p), w = G?.rows.get(p.row), lvl = k => { const r = G?.rows.get(k); return r ? LEVEL[r.kind] + (r.bridge !== undefined ? .08 : 0) : 0; };
      let yaw = TURN[p.face]; const lobby = G?.phase === 'idle'; if (lobby) yaw = Math.PI + .25 + Math.sin(clock * .7 + n) * .5; a.yaw += Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)) * soft(22, dt); g.visible = true; g.rotation.set(0, a.yaw, 0); a.pop = mix(a.pop, 1, soft(14, dt));
      if (p.out) { a.ring.visible = false; gone(p, a, G, dt); return; }
      const h = p.hop ? Math.sin(Math.PI * at.k) : 0, idle = lobby && !calm ? Math.max(0, Math.sin(clock * 4.4 + n * 1.3)) ** 6 * .35 : 0, y = p.hop ? mix(lvl(p.hop.fr), lvl(p.row), at.k) : lvl(p.row) - (w?.kind === 'river' && p.log ? (p.log.dip || 0) * .08 : 0); a.y = y;
      g.position.set(at.x, y + h * (p.hop?.stay ? .22 : .55) + idle, -at.row); if (p.hop && !a.was) a.pop = .78; if (!p.hop && a.was) a.pop = .74; a.was = !!p.hop; const s = a.pop + (p.hop ? .12 * h : 0); g.scale.set(2 - s > 1 ? 1 + (1 - s) * .6 : 1, s, 2 - s > 1 ? 1 + (1 - s) * .6 : 1); if (p.stun) g.rotation.z = Math.sin(clock * 40) * .2;
      a.ring.visible = true; a.ring.position.set(at.x, y + .03, -at.row); a.ring.scale.setScalar(1 - h * .25); limbs(a, !!p.hop, n);
    });
  }
  function gone(p, a, G, dt) {                    // each way of going out looks different
    const g = a.g, t = G.clock - p.when, e = p.end, z = -e.row, y = LEVEL[G.rows.get(e.row)?.kind] ?? 0; if (p.out === 'car') { g.position.set(e.x, y + .02, z); g.scale.set(1.35, Math.max(.07, 1 - t * 14), 1.35); }
    else if (p.out === 'train') { const u = Math.min(t, 3); g.position.set(e.x + e.dir * u * 15, Math.max(-3, y + u * 13 - u * u * 11), z + u * 4); g.rotation.set(u * 9, u * 7, u * 5); g.visible = t < 2.4; }
    else if (p.out === 'water') { g.position.set(e.x + (e.swept ? Math.sign(e.x) * t * 2 : 0), y - t * 3.4, z); g.visible = t < .6; }
    else { const u = Math.max(0, t - .55), yy = y + u * u * 9; g.position.set(e.x, yy, z + u * 2); g.scale.setScalar(1); moving.drone.put(e.x, yy + 1.5 + Math.max(0, .55 - t) * 16, z + u * 2, 0, 1.1); g.visible = t < 2.2; if (t > 2.2) return; }
  }

  // ---- The flight ----
  let L = null;                                   // set while the rocket is the star of the show
  const PADS = 1.55, LIFT = 5.2, SPLIT = 9.2;
  const height = t => { const u = Math.max(0, t - LIFT); return 1.6 * u * u + 1.1 * u ** 3; };
  function flight(G, dt) {
    const show = G && G.pad !== null; base.visible = stack.visible = !!show; if (!show) { space.visible = false; L = null; sky.copy(DAY); scene.fog.far = 420; space.stars.opacity = 0; world.visible = true; return; }
    const z0 = -(G.pad + SHIP), fly = G.phase === 'launch' || G.phase === 'over'; base.position.set(0, 0, z0); if (!fly) { stack.position.set(0, PADS, z0); boost.visible = true; boost.position.set(0, 0, 0); boost.rotation.set(0, 0, 0); ship.position.y = BOOST; fire.visible = false; fire.position.y = 0; return; }
    L ??= { t: 0, said: 9 }; L.t = G.phase === 'launch' ? G.t : L.t + dt; const t = L.t, up = Math.min(height(t), 900 + t * 3), jolt = !calm && t > LIFT - .7 && t < LIFT + 3.2 ? .06 : 0; stack.position.set((Math.random() - .5) * jolt, PADS + up, z0 + (Math.random() - .5) * jolt); L.up = up;
    const a = actor(G.winner), g = a.g, x0 = 0, y1 = PADS + BOOST + DOOR + .05; a.ring.visible = false; g.visible = true;                // hop up to the window, turn round and wave
    if (t < 1.3) { const k = ease(t / 1.2); g.position.set(x0, mix(0, y1, k) + Math.sin(k * Math.PI) * 2.4, mix(z0 + 2, z0 + 1.34, k)); g.scale.setScalar(mix(1, 1.05, k)); limbs(a, true, 0); } else { g.position.set(0, y1 + up + (calm ? 0 : Math.abs(Math.sin(clock * 5)) * .08), z0 + 1.34); g.rotation.set(0, Math.PI, 0); g.scale.setScalar(1.05); limbs(a, t > SPLIT || Math.sin(clock * 3) > 0, 0); } if (t > .8) { a.yaw = Math.PI; g.rotation.y = Math.PI * ease((t - .8) / .4); }
    const lit = t > LIFT - .7; fire.visible = lit; const sp = t > SPLIT; fire.position.y = sp ? BOOST : 0; const f = lit ? Math.min(1, (t - LIFT + .7) * 2) * (sp ? .62 : 1) : 0; fire.scale.set(f * (.94 + Math.random() * .12), f * (.85 + Math.random() * .3), f); if (sp) { const u = t - SPLIT; boost.position.set(-u * 1.2, -u * u * 2.2 - u * 1.5, -u); boost.rotation.set(u * .12, 0, u * .28); boost.visible = u < 6; }
    if (t > LIFT - 1.6 && up < 50 && dt) { const k = lit ? 9 : 2; for (let i = 0; i < k; i++) { const q = Math.random() * 6.283, v = lit ? 5 + Math.random() * 9 : 2; bit(Math.cos(q) * .8, .3, z0 + Math.sin(q) * .8, Math.cos(q) * v, Math.random() * 1.6, Math.sin(q) * v * .8, Math.random() < .2 ? '#ffd9a0' : ['#f3f5f7', '#dfe4e9', '#ffffff'][i % 3], .35 + Math.random() * .5, 1 + Math.random() * 1.3, { fall: -.5, grow: .75, drag: 1.3 }); } if (lit) for (let i = 0; i < 3; i++) bit((Math.random() - .5), PADS + up - 3.6, z0 + (Math.random() - .5), (Math.random() - .5) * 2, -3, (Math.random() - .5) * 2, i ? '#eef1f4' : '#ffb45a', .6 + Math.random() * .6, 1 + Math.random(), { fall: 0, grow: .9, drag: 1 }); }
    const dark = ease((up - 15) / 70); sky.copy(DAY).lerp(NIGHT, dark); space.visible = dark > .02; space.stars.opacity = dark; space.position.set(0, PADS + up, z0); space.earth.position.set(46, -78 + Math.max(0, 1 - dark) * -120, -120); space.earth.rotation.set(1.15, clock * .02, .5); space.earth.visible = dark > .3; world.visible = base.visible = up < 100;
  }

  // ---- Camera: a long lens from above for the game, then down low for the rocket ----
  const eye = V(), look = V(), toEye = V(), toLook = V(); let fov = 20, jump = true, shake = 0, xMid = 0;
  const PITCH = 54 * Math.PI / 180, YAW = .2;
  function shoot(G, list, dt) {
    const r = Math.tan(20 * Math.PI / 360), usable = 1 - shift, asp = W * usable / H, close = list.filter(p => !p.out).length <= 1 && G && G.phase !== 'ready'; let f = 20, rate = 7;
    if (L) { const z0 = -(G.pad + SHIP), t = L.t, y = PADS + L.up, tall = asp < 1.25 ? 1.35 : 1; rate = 2.6; if (t < 1.5) { toLook.set(0, 6.5, z0); toEye.set(11 * tall, 9, z0 + 42 * tall); } else if (t < LIFT + 1.1) { toLook.set(0, 8.6, z0); toEye.set(-14 * tall, 5.5, z0 + 45 * tall); rate = 1.9; } else if (t < SPLIT + .1) { toLook.set(0, y + 6, z0); toEye.set(-15 * tall, Math.max(5.5, y - 1), z0 + 45 * tall); rate = 30; } else { const u = ease((t - SPLIT - .1) / 1.5); toLook.set(0, y + mix(6, 13.6, u), z0); toEye.set(mix(-14, 7, u) * tall, mix(y - 1, y + 15, u), z0 + mix(45, 36, u) * tall); rate = 30; } f = 27; if (rate === 30) { if (!L.hold) { L.hold = true; L.off = eye.clone().sub(toEye); L.lo = look.clone().sub(toLook); } L.off.multiplyScalar(1 - soft(2.2, dt)); L.lo.multiplyScalar(1 - soft(2.2, dt)); eye.copy(toEye).add(L.off); look.copy(toLook).add(L.lo); } }
    else {
      const row = G ? G.cam : -4, across = Math.max(close ? 15.5 : 21, 15 * Math.sin(PITCH) * asp), dist = across / 2 / (r * asp), live = list.filter(p => !p.out), mid = live.length ? live.reduce((s, p) => s + where(p).x, 0) / live.length : xMid; xMid = mix(xMid, clamp(mid * (close ? .6 : .25), -4, 4), soft(2.5, dt));
      const walk = G?.phase === 'walk' && G.winner.row > G.pad - 9, rows = across / asp / Math.sin(PITCH); toLook.set(xMid, 0, -(row + rows * .47 + (G ? 0 : .6))); const d = V(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)).multiplyScalar(dist); toEye.copy(toLook).add(d); if (walk) { toLook.set(0, 2.6, -(G.pad + 2)); toEye.set(9, 21, -(G.pad - 42)); rate = 1.8; } }
    if (!L?.hold) { const k = jump ? 1 : soft(rate, dt); look.lerp(toLook, k); eye.lerp(toEye, k); } jump = false; fov = mix(fov, f, soft(3, dt)); shake = Math.max(0, shake - dt * 2.4); const q = calm ? 0 : shake * .22; if (q) { look.x += (Math.random() - .5) * q; look.y += (Math.random() - .5) * q; }
    cam.fov = fov; cam.aspect = W / H; cam.position.copy(eye); cam.lookAt(look); if (shift) cam.setViewOffset(W, H, shift * W / 2, 0, W, H); else cam.clearViewOffset(); cam.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360)) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const fx = look.x, fz = look.z; if (L?.up > 30) { sun.target.position.copy(stack.position); sun.position.copy(stack.position).add(V(18, 26, 30)); } else { sun.target.position.set(Math.round(fx), 0, Math.round(fz)); sun.position.copy(sun.target.position).add(V(-13, 30, 11)); } const big = !!L; if (big !== sun.big) { sun.big = big; Object.assign(sun.shadow.camera, big ? { left: -30, right: 30, top: 34, bottom: -24 } : { left: -22, right: 22, top: 20, bottom: -20 }); sun.shadow.camera.updateProjectionMatrix(); }
  }

  const tags = V();
  return {
    set shift(v) { shift = v; }, get canvas() { return canvas; }, cam,
    cut() { jump = true; built = ''; bits.length = 0; L = null; },
    get flight() { return L ? L.t : 0; }, LIFT,
    // Where a name should float over a player, in screen pixels.
    tag(p) { const a = people.get(p.pid); if (!a || p.out || L) return null; tags.copy(a.g.position); tags.y += 1.45; tags.project(cam); return [(tags.x + 1) / 2 * W, (1 - tags.y) / 2 * H]; },
    happen(e, G) {
      const p = e.p, at = p && (p.end ?? where(p)), x = at?.x, z = -(at?.row ?? 0), y = at ? LEVEL[G.rows.get(Math.round(at.row))?.kind] ?? 0 : 0;
      if (e.e === 'hop' && Math.random() < .7) for (let i = 0; i < 2; i++) bit(x, y + .05, z, (Math.random() - .5) * 2, .8, (Math.random() - .5) * 2, '#ffffff', .09, .25, { fall: 3 }); if (e.e === 'bump') { const b = where(e.q); burst(b.x, .5, -b.row, ['#fff', '#ffd23f'], 10, 3, .12); shake = Math.max(shake, .35); }
      if (e.e === 'out') { if (e.how === 'water') burst(x, -.1, z, ['#fff', '#8fe0ff', '#4cc0ef'], 30, 3.4, .17); if (e.how === 'car') burst(x, .1, z, [SEATS[p.seat], '#fff'], 18, 3.2); if (e.how === 'train') burst(x, .3, z, [SEATS[p.seat], '#fff', '#ffd23f'], 30, 6); shake = e.how === 'slow' ? shake : 1; }
      if (e.e === 'aisle') for (const w of G.rows.values()) if (w.bridge !== undefined) burst(w.bridge, -.1, -w.n, ['#fff', '#8fe0ff'], 6, 2, .12); if (e.e === 'train') shake = Math.max(shake, .5);
    },
    draw(G, list, dt) {
      clock += dt; if (canvas.clientWidth !== W || canvas.clientHeight !== H) size(); for (const p of moveList) p.start(); if (G && world.visible) { lay(G);
        for (const w of G.rows.values()) { const z = -w.n, y = LEVEL[w.kind];
          if (w.kind === 'road') for (const c of w.list) { if (Math.abs(c.x) > 32) continue; const q = cars[c.k], ry = w.dir > 0 ? 0 : Math.PI, hop = calm ? 0 : Math.max(0, Math.sin(clock * 16 + c.x * 1.7)) * (c.still ? 0 : .018); q.skin?.put(c.x, y + hop, z, ry, 1, 1, 1, PAINTS[c.paint]); q.rest.put(c.x, y + hop, z, ry); if (c.still && Math.sin(clock * 9) > 0) for (const s of [-1, 1]) lamps.put(c.x + s * (c.len / 2 - .1), y + .42, z + .44, 0, .14, .1, .06, '#ffb02e'); }
          if (w.kind === 'river') { for (const l of w.list) if (Math.abs(l.x) < 32) moving['log' + l.len].put(l.x, -.47 + Math.sin(clock * 2 + l.x * .2 + w.n) * .015 - (l.dip || 0) * .08, z); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const k = (spot(w.n, i) + clock * .5) % 1; foam.put(s * (HALF + .65) + (k - .5) * .5, -.32, z - .38 + i * .25, 0, .34 * (1 - Math.abs(k - .5)), .06, .2, '#fff'); } for (let i = 0; i < 2; i++) { const x = ((spot(w.n, i + 9) * 60 + clock * w.speed * w.dir) % 60 + 60) % 60 - 30; foam.put(x, -.335, z + (i - .5) * .5, 0, .8, .01, .06, '#9adcf7'); } }
          if (w.bridge !== undefined) moving.plank.put(w.bridge, -.16 - Math.max(0, .5 - G.t) * (G.phase === 'walk' ? 1 : 0), z);
          if (w.kind === 'rail') { if (w.x !== null) moving.train.put(w.x, y, z, w.dir > 0 ? 0 : Math.PI); for (const px of [-4.5, 4.5]) for (const s of [-1, 1]) { const on = (w.warn || w.x !== null) && Math.sin(clock * 14) * s > 0; lamps.put(px + s * .13, y + .88, z + .52, 0, .15, .15, .05, on ? '#ff2a2a' : '#5a1f22'); } } } }
      cast(list, G, dt); flight(G, dt); for (const p of moveList) p.done();
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits[i] = bits.at(-1); bits.pop(); continue; } const d = Math.exp(-b.drag * dt); b.vx *= d; b.vz *= d; b.vy = b.vy * d - b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.floor && b.fall > 0) { b.y = b.floor; b.vy = 0; } } bitPool.start(); for (const b of bits) { const k = b.life / b.full, s = b.s * (b.grow > 0 ? (1 + (1 - k) * b.grow * 2) * Math.min(1, k * 2.4) : Math.min(1, k * 2)); bitPool.put(b.x, b.y, b.z, b.r, s, s, s, b.c); } bitPool.done();
      shoot(G, list, dt); gl.render(scene, cam);
      if (!fixed && dt > 0) { slow = mix(slow, dt > .024 ? 1 : 0, .02); if (slow > .6 && ratio > .7) { ratio = Math.max(.7, ratio * .85); slow = 0; size(); } }
    },
    get info() { return { calls: gl.info.render.calls, tris: gl.info.render.triangles, ratio }; },
  };
}
