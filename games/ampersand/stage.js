import * as T from './vendor/three.js';
import { BONUS, CENTRE, N, points } from './engine.js';
import { clack } from './sound.js';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ&abcdefghijklmnopqrstuvwxyz';      // small letters are wild tiles
const INK = '#141a2e', BLUE = '#1d3db3', FILL = { '': '#2a49c0', '2L': '#a5d3ff', '3L': '#2fc4a7', '2W': '#ffc93c', '3W': '#ff6f52' };
const TOP = .02, TILE_H = .3, px = p => p % N - 7, pz = p => Math.floor(p / N) - 7;
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function makeStage(canvas, clear) {  // clear(): how much of each edge the panels cover, in pixels
  await Promise.all([document.fonts.load('100px "Young Serif"'), document.fonts.load('700 100px Figtree')]);
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.toneMapping = T.NeutralToneMapping;
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 120);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; pm.dispose();
  const sun = new T.DirectionalLight('#fff', 2), sky = new T.HemisphereLight('#fff', '#c9d2e4', .5);
  sun.position.set(-9, 17, -8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 40 });
  scene.add(sun, sky);

  // ---- Board ----
  const table = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShadowMaterial({ opacity: .3 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -.75; table.receiveShadow = true;
  const body = new T.Mesh(new T.RoundedBoxGeometry(16.7, .75, 16.7, 5, .26), new T.MeshPhysicalMaterial({ color: BLUE, roughness: .32, clearcoat: .7, clearcoatRoughness: .2 }));
  body.position.y = -.375; body.receiveShadow = body.castShadow = true;
  const S = 2040, C = S / 15, art = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = art.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  BONUS.forEach((b, p) => {
    const x = p % N * C, y = Math.floor(p / N) * C;
    g.fillStyle = FILL[b]; g.fillRect(x, y, C, C);
    if (!b) return;
    g.fillStyle = INK;
    if (p === CENTRE) { g.font = '400 112px "Young Serif"'; g.fillText('&', x + C / 2, y + C * .8); }
    else { g.font = '700 72px Figtree'; g.fillText(b, x + C / 2, y + C * .69); }
  });
  const tex = c => Object.assign(new T.CanvasTexture(c), { colorSpace: T.SRGBColorSpace, anisotropy: 8 });
  const face = new T.Mesh(new T.PlaneGeometry(15, 15), new T.MeshStandardMaterial({ map: tex(art), roughness: .55 }));
  face.rotation.x = -Math.PI / 2; face.position.y = TOP - .01; face.receiveShadow = true;
  const ribs = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#1f3ba6', roughness: .4 }), 32), m4 = new T.Matrix4();
  for (let i = 0; i < 16; i++) {
    ribs.setMatrixAt(i, m4.makeScale(15.06, .12, .06).setPosition(0, .04, i - 7.5));
    ribs.setMatrixAt(16 + i, m4.makeScale(.06, .12, 15.06).setPosition(i - 7.5, .04, 0));
  }
  ribs.castShadow = ribs.receiveShadow = true;
  const RAIL = 9.75;                               // the tray where a player's tiles wait
  const tray = new T.Mesh(new T.RoundedBoxGeometry(9.4, .4, 1.5, 4, .18), new T.MeshPhysicalMaterial({ color: '#16307f', roughness: .5, clearcoat: .3 }));
  tray.position.set(0, -.52, RAIL); tray.castShadow = tray.receiveShadow = true;
  const target = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75 }));
  target.rotation.x = -Math.PI / 2; target.position.y = TOP + .01; target.visible = false;
  scene.add(table, body, face, ribs, tray, target);

  // ---- Tiles: one body shape, and one letter decal per glyph cut from a shared sheet ----
  const A = 256, sheet = Object.assign(document.createElement('canvas'), { width: A * 8, height: A * 8 }), k = sheet.getContext('2d');
  k.textAlign = 'center';
  [...GLYPHS].forEach((ch, i) => {
    const x = i % 8 * A, y = (i >> 3) * A, wild = ch >= 'a' || ch === '&';
    k.fillStyle = wild ? BLUE : INK; k.font = '400 184px "Young Serif"';
    const up = ch.toUpperCase(), w = k.measureText(up).width, fit = Math.min(1, 178 / w);
    k.save(); k.translate(x + A / 2 - (wild ? 0 : 8), y + 190); k.scale(fit, 1); k.fillText(up, 0, 0); k.restore();
    if (!wild) { k.font = '700 54px Figtree'; k.fillText(points(ch), x + 220, y + 226); }
  });
  const ink = new T.MeshStandardMaterial({ map: tex(sheet), transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
  const china = new T.MeshPhysicalMaterial({ color: '#fbf9f2', roughness: .28, clearcoat: .8, clearcoatRoughness: .12 });
  const slab = new T.RoundedBoxGeometry(.92, TILE_H, .92, 4, .08), decals = {};
  const decal = ch => decals[ch] ??= (() => {
    const geo = new T.PlaneGeometry(.86, .86), i = GLYPHS.indexOf(ch), u = i % 8 / 8, v = 1 - (i >> 3) / 8, d = 1 / 8;
    geo.attributes.uv.set([u, v, u + d, v, u, v - d, u + d, v - d]); geo.rotateX(-Math.PI / 2); return geo;
  })();
  const makeTile = ch => {
    const t = new T.Group(), b = new T.Mesh(slab, china), l = new T.Mesh(decal(ch), ink);
    b.castShadow = b.receiveShadow = true; b.position.y = TILE_H / 2; l.position.y = TILE_H + .003; l.receiveShadow = true;
    t.add(b, l); return t;
  };
  let tiles = new Map();
  const put = (p, ch) => { const t = makeTile(ch); t.position.set(px(p), TOP, pz(p)); scene.add(t); tiles.set(p, t); return t; };
  const wipe = () => { held.forEach(t => scene.remove(t.mesh)); held.clear(); tiles.forEach(t => scene.remove(t)); tiles = new Map(); };

  // ---- Camera: aim at a point and stand back far enough to keep the wanted area clear of the panels ----
  const REST = { x: 0, z: .95, half: 8.5, deep: 9.7, tilt: .24, turn: 0 }, view = { ...REST };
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
  const move = (ms, fn, delay = 0) => calm ? (fn(1), dirty = true, Promise.resolve()) : new Promise(done => moves.add({ at: performance.now() + delay, ms, fn, done }));
  const frame = now => {
    requestAnimationFrame(frame);
    for (const m of moves) {
      if (now < m.at) continue;
      const t = Math.min(1, (now - m.at) / m.ms); m.fn(t); dirty = true;
      if (t === 1) { moves.delete(m); m.done(); }
    }
    if (drift && !calm) { view.turn = Math.sin(now / 9000) * .22; dirty = true; }
    if (!dirty || document.hidden) { prev = 0; return; }
    if (prev && now - prev > 45) { if (++slow > 25 && ratio > .8) { ratio *= .75; slow = 0; gl.setPixelRatio(ratio); } } else slow = Math.max(0, slow - 1);
    prev = now;
    aim(); gl.shadowMap.needsUpdate = moves.size > 0 || fresh; fresh = false; dirty = moves.size > 0;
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
    const chips = new T.InstancedMesh(new T.BoxGeometry(.3, .08, .3), new T.MeshStandardMaterial({ roughness: .35 }), n), o = new T.Object3D(), c = new T.Color();
    const bits = Array.from({ length: n }, (_, i) => { chips.setColorAt(i, c.set(Object.values(FILL)[i % 5])); const a = Math.random() * 6.3, s = 1 + Math.random() * 7; return { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 9 + Math.random() * 7, r: Math.random() * 9 }; });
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
      const at = (r, c, ch) => put(r * N + c, ch), all = [...'AMPERSAND'].map((c, i) => at(7, 3 + i, c));
      [...'ARK'].forEach((c, i) => all.push(at(8 + i, 5, c))); [...'RIVE'].forEach((c, i) => all.push(at(8 + i, 11, c)));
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
        const to = x.pos === null ? [(inTray.indexOf(x) - (inTray.length - 1) / 2) * 1.22, -.32, RAIL] : [px(x.pos), TOP, pz(x.pos)];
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
    light(evening) {
      sun.intensity = evening ? 1.1 : 1.75; sun.color.set(evening ? '#ffd9a8' : '#ffffff'); sky.intensity = evening ? .12 : .5;
      scene.environmentIntensity = evening ? .28 : .42; table.material.opacity = evening ? .55 : .26; refresh();
    },
    refresh,
  };
}
