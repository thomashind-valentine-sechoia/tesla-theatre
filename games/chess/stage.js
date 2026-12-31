// The 3D board. Nothing here knows the rules: it is told what moves where.
import * as T from '../verba/vendor/three.js';
import { studio, frame as woodFrame, softShadow } from '../verba/materials.js';
import { clack } from '../verba/sound.js';
import { BODY, HEIGHT, CROSS } from './shapes.js';

const load = (url, color) => new Promise((done, fail) => new T.TextureLoader().load(new URL(url, import.meta.url).href, t => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; done(t); }, undefined, fail));
const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TRAY = 5.38, BED = -.35, SMALL = .66;       // how far out the side trays are, the level inside them, and the size of pieces there

export async function makeStage(canvas, clear) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.toneMapping = T.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 120);
  const [walnut, stone, squares, tops] = await Promise.all([load('../verba/art/walnut.jpg', 1), load('../verba/art/stone.jpg', 1), load('../draughts/art/board.webp', 1), fetch(new URL('art/tops.bin', import.meta.url)).then(r => { if (!r.ok) throw Error('pieces'); return r.arrayBuffer(); }), document.fonts.load('600 40px Figtree').catch(() => {})]);
  for (const t of [walnut, stone]) t.wrapS = t.wrapT = T.RepeatWrapping;
  walnut.repeat.set(.16, .16); stone.repeat.set(6, 6);
  const m = {
    walnut: new T.MeshPhysicalMaterial({ map: walnut, bumpMap: walnut, bumpScale: .5, color: '#b58f7c', roughness: .44, clearcoat: .6, clearcoatRoughness: .2 }),
    stone: new T.MeshStandardMaterial({ map: stone, roughness: .62 }),
    brass: new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .27 }),
    felt: new T.MeshStandardMaterial({ color: '#1f4c3e', roughness: .95, envMapIntensity: .4 }),
    top: new T.MeshPhysicalMaterial({ map: squares, bumpMap: squares, bumpScale: .4, roughness: .5, clearcoat: .45, clearcoatRoughness: .3 }),
    ivory: new T.MeshPhysicalMaterial({ color: '#f0dcb4', roughness: .36, clearcoat: .5, clearcoatRoughness: .16 }),
    ebony: new T.MeshPhysicalMaterial({ color: '#231c1e', roughness: .3, clearcoat: .8, clearcoatRoughness: .16, envMapIntensity: 1.5 }),
  };
  scene.environment = studio(gl); scene.background = new T.Color('#0b0c0f');
  const key = new T.SpotLight('#ffeed8', 1, 0, .34, .9, 0), rim = new T.DirectionalLight('#b9d0ff', .35);
  key.position.set(-12, 22, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = .035;
  Object.assign(key.shadow.camera, { near: 12, far: 45 }); rim.position.set(10, 9, -14); scene.add(key, key.target, rim);

  // ---- Table, board and the two trays where taken pieces go ----
  const table = new T.Mesh(new T.PlaneGeometry(110, 110), m.stone); table.rotation.x = -Math.PI / 2; table.position.y = -.75; table.receiveShadow = true;
  const face = new T.Mesh(new T.PlaneGeometry(8, 8), m.top); face.rotation.x = -Math.PI / 2; face.position.y = 0; face.receiveShadow = true;
  const under = softShadow(12.6, 12.6, .19, .85); under.position.y = -.74;
  const edge = woodFrame(m, 8, .7, .78, .08); for (const arm of edge.children) { const rail = arm.children[1]; rail.scale.y = .25; rail.position.y = .008; rail.receiveShadow = false; }
  edge.position.y = -.014; scene.add(table, face, under, edge);
  for (const side of [-1, 1]) {
    const g = new T.Group(), base = new T.Mesh(new T.RoundedBoxGeometry(1.2, .36, 7.4, 4, .08), m.walnut), bed = new T.Mesh(new T.BoxGeometry(.92, .04, 7.06), m.felt);
    const uv = base.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, uv.getY(i) * 7.4 + side, u * 1.2 + 3); }
    base.position.y = -.555; bed.position.y = BED - .02; base.castShadow = base.receiveShadow = bed.receiveShadow = true; g.add(base, bed);
    for (const x of [-.47, .47]) { const l = new T.Mesh(new T.BoxGeometry(.04, .06, 7.14), m.brass); l.position.set(x, BED, 0); g.add(l); }
    for (const z of [-3.55, 3.55]) { const l = new T.Mesh(new T.BoxGeometry(.98, .06, .04), m.brass); l.position.set(0, BED, z); g.add(l); }
    const sh = softShadow(3.2, 9.6, .19, .8); sh.position.y = -.735; g.add(sh); g.position.x = side * TRAY; scene.add(g);
  }

  // ---- Letters and numbers round the board, which move when it is turned ----
  const signs = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const k = c.getContext('2d'); k.font = '600 46px Figtree, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#e8bd72'; [...'abcdefgh12345678'].forEach((s, i) => k.fillText(s, i % 8 * 128 + 64, (i >> 3) * 64 + 34));
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; const mat = new T.MeshStandardMaterial({ map, transparent: true, roughness: .45, metalness: .3, polygonOffset: true, polygonOffsetFactor: -3 });
    return Array.from({ length: 16 }, (_, i) => { const g = new T.PlaneGeometry(.6, .3), u = i % 8 / 8, v = i > 7 ? 0 : .5; g.attributes.uv.set([u, v + .5, u + .125, v + .5, u, v, u + .125, v]); g.rotateX(-Math.PI / 2); const s = new T.Mesh(g, mat); scene.add(s); return s; });
  })();
  const label = () => signs.forEach((s, i) => { if (i < 8) s.position.set(px(i), .002, 4.2); else s.position.set(-4.2, .002, pz((15 - i) * 8)); });

  // ---- Pieces: a turned body, with a sculpted top from art/tops.bin where a lathe can't make it ----
  const sculpted = (() => { let at = 0; return [KNIGHT, BISHOP, ROOK, QUEEN].reduce((all, t) => {
    const [n, k] = new Uint32Array(tops, at, 2); at += 8; const p = new Int16Array(tops, at, n * 4); at += n * 8; const q = new Int8Array(tops, at, n * 4); at += n * 4; const index = new Uint16Array(tops, at, k); at += (k + k % 2) * 2;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { pos[i * 3 + e] = p[i * 4 + e] / 20000; nor[i * 3 + e] = q[i * 4 + e] / 127; }
    all[t] = { pos, nor, index }; return all; }, {}); })();
  const shape = t => {
    const parts = [new T.LatheGeometry(BODY[t].map(([x, y]) => new T.Vector2(x, y)), 44)].map(g => ({ pos: g.attributes.position.array, nor: g.attributes.normal.array, index: g.index.array }));
    if (sculpted[t]) parts.push(sculpted[t]);
    if (t === KING) { const s = new T.Shape(); CROSS.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .034, bevelEnabled: true, bevelSize: .011, bevelThickness: .013, bevelSegments: 3 }); g.translate(0, 1.345, -.017); const pos = g.attributes.position.array; parts.push({ pos, nor: g.attributes.normal.array, index: Array.from({ length: pos.length / 3 }, (_, i) => i) }); }
    const pos = [], nor = [], index = []; for (const p of parts) { const base = pos.length / 3; for (const v of p.pos) pos.push(v); for (const v of p.nor) nor.push(v); for (const v of p.index) index.push(v + base); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(index), 1)); return g;
  };
  const shapes = [null, 1, 2, 3, 4, 5, 6].map(t => t && shape(t));
  const make = v => { const t = new T.Mesh(shapes[Math.abs(v)], v > 0 ? m.ivory : m.ebony); t.castShadow = t.receiveShadow = true; t.rotation.order = 'YXZ'; t.v = v; pose(t); scene.add(t); return t; };
  // Knights stand partly side on, so the head can be made out from the seats. Bishops show their cut.
  const pose = t => { const k = Math.abs(t.v); t.rotation.set(0, k === KNIGHT ? (t.v * S() > 0 ? 2.75 : .4) : k === BISHOP ? -.5 : 0, 0); };
  let flip = false, down = null;                 // flip: Black sits at the bottom
  const S = () => flip ? -1 : 1, px = p => ((p & 7) - 3.5) * S(), pz = p => ((p >> 3) - 3.5) * S();
  const spot = p => new T.Vector3(px(p), .002, pz(p));
  const slot = (side, i) => { const near = side * S() > 0 ? 1 : -1; return new T.Vector3(near * (TRAY + (i % 2 ? .225 : -.225)), BED, near * (3.12 - (i >> 1) * .89)); };   // what a side has taken lies on its own right
  const on = new Map(), taken = { 1: [], '-1': [] };       // square -> piece, and what each side has taken
  label();

  // ---- Markers: brass rings on pieces, and glowing spots where a piece can go ----
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'), g = k.createRadialGradient(64, 64, 4, 64, 64, 60); g.addColorStop(0, '#fff3cf'); g.addColorStop(.12, '#ffdc94'); g.addColorStop(.4, '#ffc24d'); g.addColorStop(.46, '#ffb93a77'); g.addColorStop(1, '#ffb84000'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const dots = Array.from({ length: 28 }, () => { const d = new T.Mesh(new T.PlaneGeometry(.84, .84), new T.MeshBasicMaterial({ map: glow, toneMapped: false, transparent: true, depthWrite: false, depthTest: false })); d.renderOrder = 5; d.rotation.x = -Math.PI / 2; d.visible = false; scene.add(d); return d; });
  const ringShape = new T.TorusGeometry(.44, .03, 10, 64); ringShape.rotateX(Math.PI / 2);
  const ringMat = new T.MeshBasicMaterial({ color: '#ffc044', toneMapped: false }), takeMat = new T.MeshBasicMaterial({ color: '#ff6a3c', toneMapped: false }), rings = Array.from({ length: 10 }, (_, i) => { const r = new T.Mesh(ringShape, i ? takeMat : ringMat); r.visible = false; scene.add(r); return r; });
  const lastMat = new T.MeshBasicMaterial({ color: '#ffb93a', toneMapped: false, transparent: true, opacity: .22, depthWrite: false });
  const trail = [0, 1].map(() => { const t = new T.Mesh(new T.PlaneGeometry(.97, .97), lastMat); t.rotation.x = -Math.PI / 2; t.position.y = .004; t.visible = false; scene.add(t); return t; });

  const alarm = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: glow, color: '#ff3a1c', toneMapped: false, transparent: true, depthWrite: false })); alarm.rotation.x = -Math.PI / 2; alarm.position.y = .006; alarm.visible = false; scene.add(alarm);

  // ---- Camera: aim at a point and stand back far enough to keep the wanted area clear of the panels ----
  const REST = { x: 0, z: -.15, half: 5.95, deep: 4.9, tilt: .58, turn: 0 }, view = { ...REST }, corner = new T.Vector3();
  const aim = () => {
    const W = innerWidth, H = innerHeight, c = clear(), w = Math.max(80, W - c.left - c.right), h = Math.max(80, H - c.top - c.bottom);
    cam.aspect = W / H; cam.setViewOffset(W, H, (c.right - c.left) / 2, (c.bottom - c.top) / 2, W, H);
    let lo = 4, hi = 80;
    for (let i = 0; i < 18; i++) {
      const d = (lo + hi) / 2, up = Math.cos(view.tilt) * d, out = Math.sin(view.tilt) * d;
      cam.position.set(view.x + Math.sin(view.turn) * out, up, view.z + Math.cos(view.turn) * out);
      cam.up.set(0, 1, 0); cam.lookAt(view.x, 0, view.z); cam.updateMatrixWorld();
      let fits = true;
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        corner.set(view.x + sx * view.half, 0, view.z + sz * view.deep).applyMatrix4(cam.matrixWorldInverse);
        const f = H / 2 / Math.tan(cam.fov * Math.PI / 360) / -corner.z;
        if (corner.z > -1 || Math.abs(corner.x * f) > w / 2 || Math.abs(corner.y * f) > h / 2) fits = false;
      }
      if (fits) hi = d; else lo = d;
    }
  };

  // ---- Drawing happens only while something moves, to spare the car's processor ----
  const moves = new Set(); let dirty = true, fresh = true, drift = false, slow = 0, prev = 0;
  const move = (ms, fn, delay = 0) => calm ? (fn(1), dirty = fresh = true, Promise.resolve()) : new Promise(done => moves.add({ at: performance.now() + delay, ms, fn, done }));
  const tick = now => {
    requestAnimationFrame(tick);
    for (const a of moves) {
      if (now < a.at) continue;
      const t = Math.min(1, (now - a.at) / a.ms); a.fn(t); dirty = fresh = true;
      if (t === 1) { moves.delete(a); a.done(); }
    }
    if (drift && !calm) { view.turn = Math.sin(now / 9000) * .3; dirty = true; }
    if (!dirty || document.hidden) { prev = 0; return; }
    if (prev && now - prev > 45) { if (++slow > 25 && ratio > .8) { ratio *= .75; slow = 0; gl.setPixelRatio(ratio); } } else slow = Math.max(0, slow - 1);
    prev = now; aim(); gl.shadowMap.needsUpdate = fresh; fresh = false; dirty = moves.size > 0; gl.render(scene, cam);
  };
  const refresh = () => { fresh = dirty = true; };
  const resize = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); refresh(); };
  addEventListener('resize', resize); resize(); canvas.addEventListener('webglcontextrestored', refresh); requestAnimationFrame(tick);
  const fly = (to, ms) => { const from = { ...view }; return move(ms, t => { const e = inOut(t); for (const k in to) view[k] = from[k] + (to[k] - from[k]) * e; }); };

  const arc = (t, to, ms, up, delay = 0, size = 1) => {    // lift, carry and set down with a click
    let from = null, was = 1;
    return move(ms, k => {
      if (!from) { from = t.position.clone(); was = t.scale.x; } const e = inOut(k);
      t.position.lerpVectors(from, to, e); t.position.y += Math.sin(Math.PI * e) * up; t.scale.setScalar(was + (size - was) * e);
      if (k === 1) clack();
    }, delay);
  };
  const remove = t => scene.remove(t);
  const reach = (p, q) => Math.hypot(px(p) - px(q), pz(p) - pz(q));
  const burst = (n, x = 0, z = 0) => {
    if (calm) return;
    const chips = new T.InstancedMesh(new T.BoxGeometry(.17, .03, .17), new T.MeshStandardMaterial({ roughness: .3, metalness: .5 }), n), o = new T.Object3D(), c = new T.Color();
    const bits = Array.from({ length: n }, (_, i) => { chips.setColorAt(i, c.set(['#d3a24a', '#f3ead6', '#1d7a5c', '#8d5a34'][i % 4])); const a = Math.random() * 6.3, s = 1 + Math.random() * 4.5; return { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 6 + Math.random() * 5, r: Math.random() * 9 }; });
    chips.castShadow = true; chips.frustumCulled = false; scene.add(chips);
    move(2600, k => {
      const t = k * 2.6;
      bits.forEach((b, i) => { o.position.set(x + b.vx * t, .4 + b.vy * t - 6 * t * t, z + b.vz * t); o.rotation.set(b.r * t, b.r, b.r * t * .7); o.scale.setScalar(k > .85 ? (1 - k) / .15 : 1); o.updateMatrix(); chips.setMatrixAt(i, o.matrix); });
      chips.instanceMatrix.needsUpdate = true;
    }).then(() => { scene.remove(chips); chips.geometry.dispose(); chips.material.dispose(); chips.dispose(); refresh(); });
  };
  const ray = new T.Raycaster();
  const ground = (x, y, height) => { ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); const { origin: o, direction: d } = ray.ray, k = (height - o.y) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; };
  const square = q => { const c = Math.round(q.x * S() + 3.5), r = Math.round(q.z * S() + 3.5); return c >= 0 && r >= 0 && c < 8 && r < 8 ? r * 8 + c : null; };

  const stage = {
    // Put every piece where the board and trays say, carrying over whatever is already out.
    async set(b, won, { turned = flip, quick = false, back = [] } = {}) {
      stage.mark({}); stage.alarm(null); const turning = turned !== flip; flip = turned; stage.last(back); label(); const jobs = [], spare = [], out = { 1: taken[1], '-1': taken[-1] }; let n = 0;
      const get = v => { const i = spare.findIndex(t => t.v === v); return i < 0 ? null : spare.splice(i, 1)[0]; };
      const go = (t, to, size, up) => { pose(t); if (quick || !t.placed) { t.position.copy(to); t.scale.setScalar(size); } else if (t.position.distanceTo(to) > .01) jobs.push(arc(t, to, 520, up, n++ * 28, size)); t.placed = true; };
      for (const [p, t] of [...on]) if (b[p] !== t.v) { on.delete(p); spare.push(t); }
      for (const s of [1, -1]) { taken[s] = out[s].filter((t, i) => { const ok = Math.abs(t.v) === won[s][i]; if (!ok) spare.push(t); return ok; }); if (taken[s].some((t, i) => t !== out[s][i])) { spare.push(...taken[s]); taken[s] = []; } }
      for (const [p, t] of on) go(t, spot(p), 1, turning ? 1.4 : .5);
      for (let p = 0; p < 64; p++) if (b[p] && !on.has(p)) { const t = get(b[p]) ?? make(b[p]); on.set(p, t); go(t, spot(p), 1, 1.6); }
      for (const s of [1, -1]) won[s].forEach((k, i) => { const t = taken[s][i] ??= get(-s * k) ?? make(-s * k); go(t, slot(s, i), SMALL, 1.6); });
      spare.forEach(remove); refresh(); await Promise.all(jobs);
    },
    look(v) { drift = false; Object.assign(view, v); refresh(); },      // for taking pictures
    lobby() { Object.assign(view, { x: 0, z: -.3, half: 5.7, deep: 4.2, tilt: 1.1 }); drift = true; refresh(); },
    async seat(quick) { drift = false; if (quick) Object.assign(view, REST); else await fly(REST, 1500); refresh(); },
    async step({ from, to, over, rook, promo }) {
      const t = on.get(from), side = Math.sign(t.v), end = spot(to), v = over === null ? null : on.get(over); on.delete(from); if (v) on.delete(over); on.set(to, t); stage.mark({}); stage.alarm(null); stage.last([from, to]);
      down = null; const near = Math.hypot(t.position.x - end.x, t.position.z - end.z) < .5, hop = Math.abs(t.v) === KNIGHT, jobs = [];       // near: dragged there already
      if (v) { const i = taken[side].push(v) - 1; jobs.push(arc(v, slot(side, i), 620, 2, 0, SMALL)); }
      jobs.push(arc(t, end, near ? 130 : (hop ? 460 : 340) + reach(from, to) * 28, near ? 0 : hop ? 1.5 : v ? .7 : .3, v ? 150 : 0));
      if (rook) { const r = on.get(rook[0]); on.delete(rook[0]); on.set(rook[1], r); jobs.push(arc(r, spot(rook[1]), 460, 1.75, near ? 60 : 260)); }
      await Promise.all(jobs);
      if (promo) {                               // the pawn sinks away and the new piece drops in with a spin
        const q = make(side * promo), a = q.rotation.y; q.placed = true; q.position.copy(end); q.visible = false; on.set(to, q);
        await move(170, k => { t.scale.setScalar(Math.max(.01, 1 - k)); }); remove(t); q.visible = true; burst(50, end.x, end.z);
        await move(560, k => { const f = Math.min(1, k / .75), e = Math.max(0, (k - .75) / .25); q.position.y = .002 + 3.2 * (1 - f * f) + Math.sin(e * Math.PI) * .07; q.rotation.y = a + (1 - f) * 6; if (k === 1) clack(); });
      }
      refresh();
    },
    last(ps) { trail.forEach((t, i) => { t.visible = ps[i] != null; if (t.visible) { t.position.x = px(ps[i]); t.position.z = pz(ps[i]); } }); refresh(); },
    alarm(p) { alarm.visible = p !== null; if (alarm.visible) { alarm.position.x = px(p); alarm.position.z = pz(p); } refresh(); },       // a king in check
    mark({ sel = null, to = [] }) {              // sel: the piece picked up. to: where it can go.
      if (down !== null && down !== sel && on.has(down)) { const t = on.get(down), a = t.position.clone(), b = spot(down); move(140, k => t.position.lerpVectors(a, b, k)); }
      if (sel !== null && down !== sel) { const t = on.get(sel), a = t.position.clone(), b = spot(sel); b.y = .2; move(140, k => { if (down === sel && !t.held) t.position.lerpVectors(a, b, k); }); }
      down = sel; const free = to.filter(p => !on.has(p)), takes = to.filter(p => on.has(p));
      dots.forEach((d, i) => { d.visible = i < free.length; d.at = free[i]; if (d.visible) d.position.set(px(free[i]), .008, pz(free[i])); });
      [sel, ...Array.from({ length: 9 }, (_, i) => takes[i] ?? null)].forEach((p, i) => { rings[i].visible = p !== null; rings[i].at = p; if (p !== null) rings[i].position.set(px(p), .03, pz(p)); });
      refresh();
    },
    // What a touch means: a place the chosen piece can go first, then the nearest piece under the finger, then the square.
    hit(x, y, to = [], own = []) {
      const flat = ground(x, y, 0); for (const p of to) if (!on.has(p) && Math.hypot(flat.x - px(p), flat.z - pz(p)) < .4) return p;
      let best = null, front = -99; const keen = p => pz(p) + (to.includes(p) || own.includes(p) ? 50 : 0);     // pieces that can do something come first
      for (const [p, t] of on) for (let h = .05, top = HEIGHT[Math.abs(t.v)]; h < top; h += .12) { const q = ground(x, y, h + t.position.y); if (Math.hypot(q.x - px(p), q.z - pz(p)) < (h < .25 ? .4 : .24) && keen(p) > front) { front = keen(p); best = p; } }
      return best ?? square(flat);
    },
    drag(p, x, y, to) {                          // returns the square it would land on
      const t = on.get(p), q = ground(x, y, .25); if (!t) return null; t.held = true; t.position.set(q.x, .16, q.z); refresh();
      let best = null, far = .85; for (const s of to) { const d = Math.hypot(q.x - px(s), q.z - pz(s)); if (d < far) { far = d; best = s; } }
      for (const d of [...dots, ...rings.slice(1)]) d.scale.setScalar(best !== null && d.at === best ? 1.3 : 1); return best;
    },
    drop(p, home) { const t = on.get(p); for (const d of [...dots, ...rings]) d.scale.setScalar(1); if (!t) return; t.held = false; if (home) { const a = t.position.clone(), b = spot(p); b.y = down === p ? .2 : .002; move(170, k => t.position.lerpVectors(a, b, inOut(k))); } },
    pixel(p) { const v = new T.Vector3(px(p), on.has(p) ? HEIGHT[Math.abs(on.get(p).v)] * .7 : 0, pz(p)).project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; },
    win() { burst(200); setTimeout(() => burst(140, 2, 1), 500); },
    async topple(p) {                            // the beaten king falls over, towards an empty square if there is one
      const t = on.get(p); if (!t) return; const x = px(p), z = pz(p), R = .36, clearWay = a => { const q = square({ x: x + Math.round(Math.cos(a)), z: z - Math.round(Math.sin(a)) }); return q === null || !on.has(q); };
      const way = [0, 4, 7, 5, 1, 3, 6, 2].map(i => i * Math.PI / 4).find(clearWay) ?? 0; t.rotation.y = way;
      await move(900, k => { const e = k < .72 ? (k / .72) ** 2.4 : 1 - Math.sin((k - .72) / .28 * Math.PI) * .045, a = e * 1.7; t.rotation.z = -a; const o = R * (1 - Math.cos(a)); t.position.set(x + Math.cos(way) * o, .002 + R * Math.sin(Math.min(a, Math.PI / 2)) - (a > Math.PI / 2 ? .015 : 0), z - Math.sin(way) * o); if (k === 1) clack(); }, 250);
    },
    light(dim) { key.intensity = dim ? 3 : 3.8; key.color.set(dim ? '#ffd9ab' : '#ffeed8'); rim.intensity = dim ? .5 : .55; scene.environmentIntensity = dim ? .52 : .66; refresh(); },
  };
  return stage;
}
