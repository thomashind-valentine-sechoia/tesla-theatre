// The 3D board. Nothing here knows the rules: it is told what moves where.
import * as T from '../verba/vendor/three.js';
import { studio, frame as woodFrame, softShadow } from '../verba/materials.js';
import { clack } from '../verba/sound.js';

const load = (url, color) => new Promise((done, fail) => new T.TextureLoader().load(new URL(url, import.meta.url).href, t => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; done(t); }, undefined, fail));
const wait = ms => new Promise(r => setTimeout(r, ms));
const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HIGH = .2, TRAY = 5.38, BED = -.35;       // a piece's height, how far out the side trays are, and the level inside them

export async function makeStage(canvas, clear) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.toneMapping = T.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 120);
  const [walnut, stone, squares] = await Promise.all([load('../verba/art/walnut.jpg', 1), load('../verba/art/stone.jpg', 1), load('art/board.webp', 1)]);
  for (const t of [walnut, stone]) t.wrapS = t.wrapT = T.RepeatWrapping;
  walnut.repeat.set(.16, .16); stone.repeat.set(6, 6);
  const m = {
    walnut: new T.MeshPhysicalMaterial({ map: walnut, bumpMap: walnut, bumpScale: .5, color: '#b58f7c', roughness: .44, clearcoat: .6, clearcoatRoughness: .2 }),
    stone: new T.MeshStandardMaterial({ map: stone, roughness: .62 }),
    brass: new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .27 }),
    gold: new T.MeshStandardMaterial({ color: '#d9a441', metalness: .55, roughness: .32, emissive: '#6b4508', emissiveIntensity: .55 }),
    felt: new T.MeshStandardMaterial({ color: '#1f4c3e', roughness: .95, envMapIntensity: .4 }),
    top: new T.MeshPhysicalMaterial({ map: squares, bumpMap: squares, bumpScale: .4, roughness: .5, clearcoat: .45, clearcoatRoughness: .3 }),
    ivory: new T.MeshPhysicalMaterial({ color: '#f7ecd2', roughness: .38, clearcoat: .4, clearcoatRoughness: .16 }),
    ebony: new T.MeshPhysicalMaterial({ color: '#0d0c0e', roughness: .34, clearcoat: .8, clearcoatRoughness: .16, envMapIntensity: 1.5 }),
  };
  scene.environment = studio(gl); scene.background = new T.Color('#0b0c0f');
  const key = new T.SpotLight('#ffeed8', 1, 0, .34, .9, 0), rim = new T.DirectionalLight('#b9d0ff', .35);
  key.position.set(-13, 22, -9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { near: 12, far: 45 }); rim.position.set(14, 9, 6); scene.add(key, key.target, rim);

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

  // ---- Pieces: turned discs with a grooved top. A king is two high, with a brass crown. ----
  const turned = new T.LatheGeometry([[0, 0], [.36, 0], [.395, .018], [.41, .05], [.41, .13], [.4, .165], [.375, .188], [.345, .192], [.325, .18], [.31, .16], [.295, .155], [.28, .168], [.262, .18], [.24, .176], [.225, .16], [.21, .152], [0, .15]].map(([x, y]) => new T.Vector2(x, y)), 72);
  const crown = (() => {
    const s = new T.Shape(); s.moveTo(-.19, -.13);
    for (const [x, y] of [[.19, -.13], [.235, .1], [.115, .01], [0, .175], [-.115, .01], [-.235, .1]]) s.lineTo(x, y);
    s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .025, bevelEnabled: true, bevelSize: .012, bevelThickness: .014, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); return g;
  })();
  const ringShape = new T.TorusGeometry(.455, .028, 10, 72); ringShape.rotateX(Math.PI / 2);
  const make = side => {
    const g = new T.Group(), mat = side > 0 ? m.ivory : m.ebony, disc = new T.Mesh(turned, mat), cap = new T.Group(), lid = new T.Mesh(turned, mat), sign = new T.Mesh(crown, m.gold);
    lid.castShadow = lid.receiveShadow = disc.castShadow = disc.receiveShadow = sign.castShadow = true; sign.position.y = .165;
    cap.add(lid, sign); cap.position.y = HIGH; cap.visible = false; disc.rotation.y = Math.random() * 6; g.add(disc, cap);
    g.side = side; g.cap = cap; return g;
  };
  let flip = false, down = null;                 // flip: Black sits at the bottom
  const S = () => flip ? -1 : 1, px = p => ((p & 7) - 3.5) * S(), pz = p => ((p >> 3) - 3.5) * S();
  const spot = p => new T.Vector3(px(p), .002, pz(p));
  const slot = (side, i) => { const near = side * S() < 0 ? 1 : -1; return new T.Vector3(near * TRAY, BED + (i > 5 ? HIGH : 0), near * (2.9 - i % 6 * 1.16)); };   // a player's winnings lie on their own right
  const on = new Map(), taken = { 1: [], '-1': [] };       // square -> piece, and the pieces in the trays
  for (const side of [1, -1]) for (let i = 0; i < 12; i++) { const t = make(side); t.position.copy(slot(side, i)); taken[side].push(t); scene.add(t); }

  // ---- Markers: brass rings on pieces, and glowing spots where a piece can go ----
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'), g = k.createRadialGradient(64, 64, 4, 64, 64, 60); g.addColorStop(0, '#fff3cf'); g.addColorStop(.12, '#ffdc94'); g.addColorStop(.4, '#ffc24d'); g.addColorStop(.46, '#ffb93a77'); g.addColorStop(1, '#ffb84000'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const dots = Array.from({ length: 4 }, () => { const d = new T.Mesh(new T.PlaneGeometry(.98, .98), new T.MeshBasicMaterial({ map: glow, toneMapped: false, transparent: true, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.visible = false; scene.add(d); return d; });
  const ringMat = new T.MeshBasicMaterial({ color: '#ffc044', toneMapped: false }), rings = Array.from({ length: 12 }, () => { const r = new T.Mesh(ringShape, ringMat); r.visible = false; scene.add(r); return r; });
  const lastMat = new T.MeshBasicMaterial({ color: '#ffb93a', toneMapped: false, transparent: true, opacity: .22, depthWrite: false });
  const trail = [0, 1].map(() => { const t = new T.Mesh(new T.PlaneGeometry(.97, .97), lastMat); t.rotation.x = -Math.PI / 2; t.position.y = .004; t.visible = false; scene.add(t); return t; });

  // ---- Camera: aim at a point and stand back far enough to keep the wanted area clear of the panels ----
  const REST = { x: 0, z: .1, half: 5.9, deep: 4.8, tilt: .42, turn: 0 }, view = { ...REST }, corner = new T.Vector3();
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

  const arc = (t, to, ms, up, delay = 0) => {    // lift, carry and set down with a click
    let from = null;
    return move(ms, k => {
      from ??= t.position.clone(); const e = inOut(k);
      t.position.lerpVectors(from, to, e); t.position.y += Math.sin(Math.PI * e) * up;
      if (k === 1) clack();
    }, delay);
  };
  const crownIt = (t, yes, quick) => {
    if (t.cap.visible === yes) return Promise.resolve();
    t.cap.visible = yes; if (!yes || quick) return Promise.resolve();
    return move(520, k => { const f = Math.min(1, k / .75), a = Math.max(0, (k - .75) / .25); t.cap.position.y = HIGH + 3.2 * (1 - f * f) + Math.sin(a * Math.PI) * .07; t.cap.rotation.y = (1 - f) * 5; if (k === 1) clack(); });
  };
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
  const toTray = side => { const i = taken[side].length; return slot(side, i); };

  const stage = {
    // Put every piece where the board says, carrying over whatever is already out.
    async set(b, { turned = flip, quick = false, back = [] } = {}) {
      stage.mark({}); stage.last(back); const turning = turned !== flip; flip = turned; const jobs = [], spare = { 1: [], '-1': [] }; let n = 0;
      const go = (t, to, up) => { if (quick) t.position.copy(to); else if (t.position.distanceTo(to) > .01) jobs.push(arc(t, to, 520, up, n++ * 32)); };
      for (const [p, t] of [...on]) if (Math.sign(b[p]) !== t.side) { on.delete(p); spare[t.side].push(t); } else go(t, spot(p), .8);
      for (let p = 0; p < 64; p++) if (b[p] && !on.has(p)) { const s = Math.sign(b[p]), t = spare[s].pop() ?? taken[s].pop(); on.set(p, t); go(t, spot(p), 1.5); }
      for (const s of [1, -1]) { for (const t of spare[s]) { taken[s].push(t); } taken[s].forEach((t, i) => { crownIt(t, false); if (turning || spare[s].includes(t)) go(t, slot(s, i), 1.5); }); }
      for (const [p, t] of on) crownIt(t, Math.abs(b[p]) === 2, true);
      refresh(); await Promise.all(jobs);
    },
    lobby() { Object.assign(view, { x: 0, z: .3, half: 4.4, deep: 3.4, tilt: 1.02 }); drift = true; refresh(); },
    async seat(quick) { drift = false; if (quick) Object.assign(view, REST); else await fly(REST, 1500); refresh(); },
    async step(s, king) {
      const t = on.get(s.from), to = spot(s.to); on.delete(s.from); on.set(s.to, t); stage.mark({}); stage.last([s.from, s.to]);
      down = null; const near = Math.hypot(t.position.x - to.x, t.position.z - to.z) < .5;       // dragged there already
      await arc(t, to, near ? 130 : s.over === null ? 330 : 430, near ? 0 : s.over === null ? .28 : .95);
      if (s.over !== null) {
        const v = on.get(s.over); on.delete(s.over); const to = toTray(v.side); taken[v.side].push(v); crownIt(v, false);
        const go = arc(v, to, 560, 1.7); if (king) await go; else await wait(calm ? 0 : 190);
      }
      if (king) { await crownIt(t, true); }
    },
    last(ps) { trail.forEach((t, i) => { t.visible = ps[i] != null; if (t.visible) { t.position.x = px(ps[i]); t.position.z = pz(ps[i]); } }); refresh(); },
    mark({ sel = null, to = [], must = [] }) {   // sel: the piece picked up. to: where it can go. must: pieces that have to take.
      if (down !== null && down !== sel && on.has(down)) { const t = on.get(down), a = t.position.clone(), b = spot(down); move(140, k => t.position.lerpVectors(a, b, k)); }
      if (sel !== null && down !== sel) { const t = on.get(sel), a = t.position.clone(), b = spot(sel); b.y = .22; move(140, k => { if (down === sel && !t.held) t.position.lerpVectors(a, b, k); }); }
      down = sel;
      dots.forEach((d, i) => { d.visible = i < to.length; if (d.visible) d.position.set(px(to[i]), .008, pz(to[i])); });
      const ringed = sel === null ? must : [sel]; rings.forEach((r, i) => { r.visible = i < ringed.length; if (r.visible) r.position.set(px(ringed[i]), .03, pz(ringed[i])); });
      refresh();
    },
    hit(x, y) {                                  // the piece under a touch, allowing for its height, or else the square
      let best = null, far = .58;
      for (const [p, t] of on) { const q = ground(x, y, t.cap.visible ? .34 : .17), d = Math.hypot(q.x - px(p), q.z - pz(p)); if (d < far) { far = d; best = p; } }
      return best ?? square(ground(x, y, 0));
    },
    drag(p, x, y, to) {                          // returns the square it would land on
      const t = on.get(p), q = ground(x, y, .55); if (!t) return null; t.held = true; t.position.set(q.x, .55, q.z); refresh();
      let best = null, far = .85; for (const s of to) { const d = Math.hypot(q.x - px(s), q.z - pz(s)); if (d < far) { far = d; best = s; } }
      dots.forEach((d, i) => { d.scale.setScalar(to[i] === best ? 1.35 : 1); }); return best;
    },
    drop(p, home) { const t = on.get(p); dots.forEach(d => d.scale.setScalar(1)); if (!t) return; t.held = false; if (home) { const a = t.position.clone(), b = spot(p); b.y = down === p ? .22 : .002; move(170, k => t.position.lerpVectors(a, b, inOut(k))); } },
    pixel(p) { const v = new T.Vector3(px(p), .3, pz(p)).project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; },
    win(side) {
      burst(200); setTimeout(() => burst(140, 2, 1), 500);
      for (const t of on.values()) if (t.side === side) { const y = t.position.y; move(620, k => { t.position.y = y + Math.sin(k * Math.PI) * .7; }, (t.position.x + t.position.z + 8) * 70); }
    },
    light(dim) { key.intensity = dim ? 2.1 : 3.8; key.color.set(dim ? '#ffd9ab' : '#ffeed8'); rim.intensity = dim ? .15 : .4; scene.environmentIntensity = dim ? .32 : .62; refresh(); },
  };
  return stage;
}
