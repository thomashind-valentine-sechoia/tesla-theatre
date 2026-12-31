import * as T from './vendor/three.js';
import { materials, studio, frame as woodFrame, softShadow, tileKit } from './materials.js';
import { N } from './engine.js';
import { clack } from './sound.js';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ&abcdefghijklmnopqrstuvwxyz';      // small letters are wild tiles
const CHIPS = ['#d3a24a', '#b1432f', '#1d7a70', '#6d95b8', '#efe6d0'];
const TOP = -.01, px = p => p % N - 7, pz = p => Math.floor(p / N) - 7;
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function makeStage(canvas, clear) {  // clear(): how much of each edge the panels cover, in pixels
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.toneMapping = T.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 160), m = await materials();
  scene.environment = studio(gl); scene.background = new T.Color('#0b0c0f');
  const key = new T.SpotLight('#ffe9cc', 1, 0, .5, .85, 0), rimLight = new T.DirectionalLight('#b9d0ff', .35);
  key.position.set(-15, 24, -9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { near: 12, far: 50 }); rimLight.position.set(16, 9, 6);
  scene.add(key, key.target, rimLight);

  // ---- Board: a walnut frame with brass inlay around an ink-blue playing field, on a stone table ----
  const table = new T.Mesh(new T.PlaneGeometry(110, 110), m.stone); table.rotation.x = -Math.PI / 2; table.position.y = -.9; table.receiveShadow = true;
  const face = new T.Mesh(new T.PlaneGeometry(15, 15), m.field); face.rotation.x = -Math.PI / 2; face.position.y = -.02; face.receiveShadow = true;
  const under = softShadow(22.4, 22.4, .19, .85); under.position.y = -.89;
  const RAIL = 9.7, tray = new T.Group();        // where a player's tiles wait
  {
    const base = new T.Mesh(new T.RoundedBoxGeometry(10, .5, 1.7, 4, .1), m.walnut), bed = new T.Mesh(new T.BoxGeometry(9.3, .04, 1.16), m.leather);
    const uv = base.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 1.7 + 4);
    bed.position.y = .245; base.castShadow = base.receiveShadow = bed.receiveShadow = true; tray.add(base, bed);
    for (const z of [-.6, .6]) { const l = new T.Mesh(new T.BoxGeometry(9.36, .06, .045), m.brass); l.position.set(0, .245, z); tray.add(l); }
    for (const x of [-4.67, 4.67]) { const l = new T.Mesh(new T.BoxGeometry(.045, .06, 1.24), m.brass); l.position.set(x, .245, 0); tray.add(l); }
    const sh = softShadow(12.4, 3.6, .17, .8); sh.position.y = -.24; tray.add(sh); tray.position.set(0, -.65, RAIL);
  }
  const target = new T.Mesh(new T.PlaneGeometry(.95, .95), new T.MeshBasicMaterial({ color: '#ffe2a6', transparent: true, opacity: .6 }));
  target.rotation.x = -Math.PI / 2; target.position.y = TOP; target.visible = false;
  scene.add(table, under, woodFrame(m, 15, .9, .95), face, tray, target);
  const kit = tileKit(m, GLYPHS), decal = kit.decal, makeTile = ch => { const t = kit.make(ch); t.rotation.y = (Math.random() - .5) * .022; return t; };
  let tiles = new Map();
  const put = (p, ch) => { const t = makeTile(ch); t.position.set(px(p), TOP, pz(p)); scene.add(t); tiles.set(p, t); return t; };
  const wipe = () => { held.forEach(t => scene.remove(t.mesh)); held.clear(); tiles.forEach(t => scene.remove(t)); tiles = new Map(); };

  // ---- Camera: aim at a point and stand back far enough to keep the wanted area clear of the panels ----
  const REST = { x: 0, z: 1.25, half: 8.45, deep: 9.5, tilt: .27, turn: 0 }, view = { ...REST };
  const corner = new T.Vector3();
  const aim = () => {
    const W = innerWidth, H = innerHeight, c = clear(), w = Math.max(80, W - c.left - c.right), h = Math.max(80, H - c.top - c.bottom);
    cam.aspect = W / H; cam.setViewOffset(W, H, (c.right - c.left) / 2, (c.bottom - c.top) / 2, W, H);
    let lo = 4, hi = 90;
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
  const moves = new Set(); let dirty = true, drift = false, slow = 0, prev = 0;
  const move = (ms, fn, delay = 0) => calm ? (fn(1), dirty = fresh = true, Promise.resolve()) : new Promise(done => moves.add({ at: performance.now() + delay, ms, fn, done }));
  const frame = now => {
    requestAnimationFrame(frame);
    for (const m of moves) {
      if (now < m.at) continue;
      const t = Math.min(1, (now - m.at) / m.ms); m.fn(t); dirty = fresh = true;
      if (t === 1) { moves.delete(m); m.done(); }
    }
    if (drift && !calm) { view.turn = Math.sin(now / 9000) * .22; dirty = true; }
    if (!dirty || document.hidden) { prev = 0; return; }
    if (prev && now - prev > 45) { if (++slow > 25 && ratio > .8) { ratio *= .75; slow = 0; gl.setPixelRatio(ratio); } } else slow = Math.max(0, slow - 1);
    prev = now;
    aim(); gl.shadowMap.needsUpdate = fresh; fresh = false; dirty = moves.size > 0;
    gl.render(scene, cam);
  };
  let fresh = true;
  const refresh = () => { fresh = dirty = true; };
  const resize = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); refresh(); };
  addEventListener('resize', resize); resize();
  canvas.addEventListener('webglcontextrestored', refresh);
  requestAnimationFrame(frame);

  const fly = (to, ms) => { const from = { ...view }; return move(ms, t => { const e = inOut(t); for (const key in to) view[key] = from[key] + (to[key] - from[key]) * e; }); };
  const dropIn = (t, delay, from = 7) => {
    const y = t.position.y, spin = (Math.random() - .5) * 1.6, tip = (Math.random() - .5) * .9; let hit = false;
    t.visible = false;
    return move(460, k => {
      t.visible = true;
      const fall = Math.min(1, k / .72), after = Math.max(0, (k - .72) / .28);
      t.position.y = y + from * (1 - fall * fall) + Math.sin(after * Math.PI) * .16;
      t.rotation.set(tip * (1 - fall), spin * (1 - fall), 0);
      if (fall === 1 && !hit) { hit = true; clack(); }
    }, delay);
  };
  const move_ = (t, delay) => move(420, k => { t.position.y = TOP + Math.sin(k * Math.PI) * .45; }, delay);
  const held = new Map(), ray = new T.Raycaster(); let hold = null;
  const ground = (x, y, height) => {             // screen point to a point on the level of the board
    ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    const { origin: o, direction: d } = ray.ray, k = (height - o.y) / d.y;
    return { x: o.x + d.x * k, z: o.z + d.z * k };
  };
  const pixel = (x, y, z) => { const v = new T.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  const burst = (n, x = 0, z = 0) => {             // a shower of little enamel chips
    if (calm) return;
    const chips = new T.InstancedMesh(new T.BoxGeometry(.26, .05, .26), new T.MeshStandardMaterial({ roughness: .3, metalness: .5 }), n), o = new T.Object3D(), c = new T.Color();
    const bits = Array.from({ length: n }, (_, i) => { chips.setColorAt(i, c.set(CHIPS[i % 5])); const a = Math.random() * 6.3, s = 1 + Math.random() * 7; return { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 9 + Math.random() * 7, r: Math.random() * 9 }; });
    chips.castShadow = true; chips.frustumCulled = false; scene.add(chips);
    move(2600, k => {
      const t = k * 2.6;
      bits.forEach((b, i) => { o.position.set(x + b.vx * t, .4 + b.vy * t - 9 * t * t, z + b.vz * t); o.rotation.set(b.r * t, b.r, b.r * t * .7); o.scale.setScalar(k > .85 ? (1 - k) / .15 : 1); o.updateMatrix(); chips.setMatrixAt(i, o.matrix); });
      chips.instanceMatrix.needsUpdate = true;
    }).then(() => { scene.remove(chips); chips.dispose(); refresh(); });
  };

  return {
    lobby() {                                    // the title, spelled out on the board
      wipe(); tray.visible = false; Object.assign(view, { x: 0, z: 0, half: 7, deep: 6.6, tilt: .8 }); drift = true;
      const at = (r, c, ch) => put(r * N + c, ch), all = [...'VERBA'].map((c, i) => at(7, 5 + i, c));
      for (const [r, c, ch] of [[4, 5, 'D'], [5, 5, 'R'], [6, 5, 'I'], [8, 5, 'E'], [6, 9, 'P'], [8, 9, 'R'], [9, 9, 'K']]) all.push(at(r, c, ch));     // drive and park
      all.forEach((t, i) => dropIn(t, 300 + i * 85, 9)); refresh();
    },
    async show(board, quick) {
      drift = false; wipe(); tray.visible = true;
      [...board].forEach((c, p) => c !== '.' && put(p, c)); refresh();
      if (quick) Object.assign(view, REST); else await fly(REST, 1400);
    },
    screen(cells) {                              // where a word is, in pixels
      return pixel(cells.reduce((a, p) => a + px(p), 0) / cells.length, .4, Math.min(...cells.map(pz)) - .3);
    },
    async play(move, scored) {                   // the tiles are already down: look closer, then count it up
      held.forEach((t, id) => { if (t.pos == null) { scene.remove(t.mesh); } else tiles.set(t.pos, t.mesh); }); held.clear();
      const main = move.words[0].cells;
      const x = main.reduce((a, p) => a + px(p), 0) / main.length, z = main.reduce((a, p) => a + pz(p), 0) / main.length;
      const span = Math.max(4.6, main.length / 2 + 2);
      await fly({ x: x * .8, z: z * .8, half: span, deep: span, tilt: .5 }, 750);
      scored();
      const cells = [...new Set(move.words.flatMap(w => w.cells))].map(p => tiles.get(p)).filter(Boolean);
      await Promise.all(cells.map((t, i) => move_(t, i * 55)));
      if (move.full) burst(110, x, z);
      await wait(900);
      await fly(REST, 900);
    },
    // ---- Tiles being placed. list: [{id, pos, l, w}], pos null while still in the tray. ----
    stage(list) {
      for (const [id, t] of held) if (!list.some(x => x.id === id)) { held.delete(id); scene.remove(t.mesh); }
      const inTray = list.filter(x => x.pos === null);
      list.forEach((x, i) => {
        const ch = x.w && x.l !== '&' ? x.l.toLowerCase() : x.l;
        let t = held.get(x.id); const isNew = !t;
        if (t && t.ch !== ch) { t.mesh.children[1].geometry = decal(ch); t.ch = ch; }
        if (!t) { held.set(x.id, t = { mesh: makeTile(ch), ch }); scene.add(t.mesh); }
        t.pos = x.pos;
        const to = x.pos === null ? [(inTray.indexOf(x) - (inTray.length - 1) / 2) * 1.22, -.38, RAIL] : [px(x.pos), TOP, pz(x.pos)];
        if (isNew) { t.mesh.position.set(...to); dropIn(t.mesh, i * 90, 6); }
        else { const m = t.mesh, a = m.position.clone(), b = new T.Vector3(...to); if (a.distanceTo(b) > .01) move(170, k => { if (hold !== m) m.position.lerpVectors(a, b, ease(k)); }); }
      });
      target.visible = false; hold = null; refresh();
    },
    spotOf: pos => pixel(px(pos), 1, pz(pos)), spot: id => { const m = held.get(id).mesh.position; return pixel(m.x, .3, m.z); },
    hit(x, y, reach) {                           // the nearest movable tile to a touch
      const p = ground(x, y, .2); let best = null, far = reach;
      held.forEach((t, id) => { const d = Math.max(Math.abs(t.mesh.position.x - p.x), Math.abs(t.mesh.position.z - p.z)); if (d < far) { far = d; best = id; } });
      return best;
    },
    drag(id, x, y, free) {                       // returns the square the tile would drop into
      const t = held.get(id); if (!t) return null;
      const p = ground(x, y, 1); hold = t.mesh;
      t.mesh.position.set(p.x, 1, p.z);
      const c = Math.round(p.x) + 7, r = Math.round(p.z) + 7, pos = c >= 0 && r >= 0 && c < N && r < N && free(r * N + c) ? r * N + c : null;
      target.visible = pos !== null; if (pos !== null) target.position.set(px(pos), target.position.y, pz(pos));
      refresh(); return pos;
    },
    win() { burst(220); setTimeout(() => burst(160, 3, 2), 500); [...tiles.values()].forEach(t => move(600, k => { t.position.y = TOP + Math.sin(k * Math.PI) * .9; }, (t.position.x + t.position.z + 14) * 45)); },
    light(dim) { key.intensity = dim ? 2 : 3.7; key.color.set(dim ? '#ffd9ab' : '#ffeed8'); rimLight.intensity = dim ? .12 : .35; scene.environmentIntensity = dim ? .3 : .6; refresh(); },
    refresh,
  };
}
