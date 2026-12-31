// The board in 3D: a standing walnut frame with brass rings, and brass and ivory discs that fall through it.
import * as T from '../verba/vendor/three.js';
import { studio, softShadow } from '../verba/materials.js';
import { W, H } from './engine.js';
import * as sfx from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const X = c => c - (W - 1) / 2, Y = r => r + .62, TOP = H + .24, FLOOR = -.95, HOVER = TOP + .72, G = 34, BOUNCE = .27;
const ease = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const texture = (file, repeat) => new Promise((done, fail) => new T.TextureLoader().load(new URL('../verba/art/' + file, import.meta.url).href, t => {
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); done(t);
}, undefined, fail));

function discShape(ringed) {                     // half the outline of a turned disc, spun into shape
  const R = .465, half = ringed
    ? [[0, .052], [.09, .052], [.115, .07], [.135, .07], [.16, .05], [.3, .05], [.325, .062], [.345, .09], [.43, .09], [.455, .078], [R, .055]]
    : [[0, .1], [.12, .096], [.2, .086], [.27, .066], [.3, .058], [.32, .062], [.34, .088], [.43, .09], [.455, .078], [R, .055]];
  const line = [...half.map(([x, y]) => new T.Vector2(x, -y)), ...half.reverse().map(([x, y]) => new T.Vector2(x, y))];
  const g = new T.LatheGeometry(line, 56); g.rotateX(Math.PI / 2); return g;
}

export async function makeStage(canvas, clear) { // clear(): how much of each edge the panel covers, in pixels
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = T.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 120);
  const [walnutMap, stoneMap] = await Promise.all([texture('walnut.jpg', .13), texture('stone.jpg', 5)]);
  scene.environment = studio(gl); scene.background = new T.Color('#0b0c0f');
  const key = new T.SpotLight('#ffe9cc', 1, 0, .37, .75, 0), rim = new T.DirectionalLight('#b9d0ff', .5);
  key.position.set(-8, 15, 17); key.target.position.set(0, 2.6, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.normalBias = .035;
  Object.assign(key.shadow.camera, { near: 8, far: 45 }); rim.position.set(9, 8, -9);
  scene.add(key, key.target, rim);

  const walnut = new T.MeshPhysicalMaterial({ map: walnutMap, bumpMap: walnutMap, bumpScale: .6, roughness: .44, clearcoat: .55, clearcoatRoughness: .2 });
  const trim = new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .27 });
  const face = [
    new T.MeshPhysicalMaterial({ color: '#d98a1f', metalness: .82, roughness: .34, clearcoat: .4, clearcoatRoughness: .2 }),
    new T.MeshPhysicalMaterial({ color: '#f4ead3', roughness: .4, clearcoat: .35, clearcoatRoughness: .18 }),
  ];
  const plain = face.map(m => m.color.clone()), lit = face.map(m => { const l = m.clone(); l.emissive = new T.Color(m.color); l.emissiveIntensity = 0; return l; });
  const shape = [discShape(true), discShape(false)];

  // ---- The board ----
  const table = new T.Mesh(new T.PlaneGeometry(110, 110), new T.MeshStandardMaterial({ map: stoneMap, roughness: .55 }));
  table.rotation.x = -Math.PI / 2; table.position.y = FLOOR; table.receiveShadow = true;
  const under = softShadow(12.5, 6.4, .3, .8); under.position.y = FLOOR + .01;
  const dark = document.createElement('canvas'); dark.width = dark.height = 512;
  { const k = dark.getContext('2d'), g = k.createRadialGradient(256, 256, 20, 256, 256, 130); g.addColorStop(0, '#0b0c0f00'); g.addColorStop(.45, '#0b0c0f8c'); g.addColorStop(1, '#0b0c0f'); k.fillStyle = g; k.fillRect(0, 0, 512, 512); }
  const darkMap = new T.CanvasTexture(dark); darkMap.colorSpace = T.SRGBColorSpace;
  const fade = new T.Mesh(new T.PlaneGeometry(110, 110), new T.MeshBasicMaterial({ map: darkMap, transparent: true, depthWrite: false, toneMapped: false }));   // the table melts into the dark
  fade.rotation.x = -Math.PI / 2; fade.position.y = FLOOR + .02; scene.add(fade);
  const board = new T.Group(), solid = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; board.add(m); return m; };
  const grain = (geo, k) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k[0] + k[2], uv.getY(i) * k[1] + k[3]); return geo; };
  {
    const s = new T.Shape(); s.moveTo(-3.62, .02); s.lineTo(3.62, .02); s.lineTo(3.62, TOP); s.lineTo(-3.62, TOP); s.closePath();
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const hole = new T.Shape(); hole.absarc(X(c), Y(r), .41, 0, Math.PI * 2, true); s.holes.push(hole); }
    const panel = off => grain(new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelOffset: -.025, bevelSegments: 2, curveSegments: 40 }), [1, 1, off, off * 1.7]);
    solid(panel(0), walnut, 0, 0, .155); solid(panel(3.1), walnut, 0, 0, -.255);
    for (const side of [-1, 1]) {
      solid(grain(new T.RoundedBoxGeometry(.46, TOP + .28 - FLOOR - .3, .82, 4, .08), [1, 7, side, 2]), walnut, side * 3.83, (TOP + .28 + FLOOR + .3) / 2, 0);
      solid(grain(new T.RoundedBoxGeometry(.72, .38, 3.5, 4, .1), [3, .5, side, 5]), walnut, side * 3.83, FLOOR + .19, 0);
      solid(new T.RoundedBoxGeometry(.54, .1, .9, 3, .04), trim, side * 3.83, TOP + .3, 0);
      solid(new T.RoundedBoxGeometry(.52, .07, .88, 3, .03), trim, side * 3.83, FLOOR + .43, 0);
    }
    for (const z of [.21, -.21]) solid(new T.BoxGeometry(7.24, .05, .1), trim, 0, TOP + .01, z);
    const rings = new T.InstancedMesh(new T.TorusGeometry(.424, .021, 10, 48), trim, W * H), m4 = new T.Matrix4();
    for (let p = 0; p < W * H; p++) rings.setMatrixAt(p, m4.makeTranslation(X(p % W), Y(Math.floor(p / W)), .282));
    rings.castShadow = rings.receiveShadow = true; rings.frustumCulled = false; board.add(rings);
  }
  const latch = solid(new T.RoundedBoxGeometry(7.5, .12, .24, 3, .04), trim, 0, .07, 0);
  const glow = (color, r, tube) => new T.Mesh(new T.TorusGeometry(r, tube, 10, 56), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  const spot = glow('#ffdc97', .36, .028), halos = Array.from({ length: 13 }, () => glow('#ffd37a', .43, .034));
  spot.position.z = .1; board.add(spot, ...halos); scene.add(table, under, board);
  const make = who => { const m = new T.Mesh(shape[who], face[who]); m.castShadow = m.receiveShadow = true; board.add(m); return m; };
  const discs = new Map();                       // cell number to mesh
  const wait = [make(0), make(1)]; wait.forEach(m => { m.visible = false; });

  // ---- Camera: stand back far enough to keep the wanted area clear of the panel ----
  const REST = { x: 0, y: 3.35, half: 4.35, high: 4.45, tilt: .1, turn: -.1 }, view = { ...REST }, corner = new T.Vector3();
  const aim = () => {
    const w0 = innerWidth, h0 = innerHeight, c = clear(), w = Math.max(80, w0 - c.left - c.right), h = Math.max(80, h0 - c.top - c.bottom);
    cam.aspect = w0 / h0; cam.setViewOffset(w0, h0, (c.right - c.left) / 2, (c.bottom - c.top) / 2, w0, h0);
    let lo = 4, hi = 90; const f = h0 / 2 / Math.tan(cam.fov * Math.PI / 360);
    for (let i = 0; i < 16; i++) {
      const d = (lo + hi) / 2, flat = Math.cos(view.tilt) * d;
      cam.position.set(view.x + Math.sin(view.turn) * flat, view.y + Math.sin(view.tilt) * d, Math.cos(view.turn) * flat);
      cam.lookAt(view.x, view.y, 0); cam.updateMatrixWorld();
      let fits = true;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        corner.set(view.x + sx * view.half, view.y + sy * view.high, .3).applyMatrix4(cam.matrixWorldInverse);
        if (corner.z > -1 || Math.abs(corner.x * f / corner.z) > w / 2 || Math.abs(corner.y * f / corner.z) > h / 2) fits = false;
      }
      if (fits) hi = d; else lo = d;
    }
  };

  // ---- Drawing happens only while something moves, to spare the car's processor ----
  const moves = new Set(); let dirty = true, fresh = true, drift = false, driftAt = 0, slow = 0, prev = 0;
  const move = (ms, fn, delay = 0) => calm ? (fn(1), dirty = fresh = true, Promise.resolve()) : new Promise(done => moves.add({ at: performance.now() + delay, ms, fn, done }));
  const frame = now => {
    requestAnimationFrame(frame);
    if (document.hidden) { prev = 0; return; }
    for (const m of moves) {
      if (now < m.at) continue;
      const t = Math.min(1, (now - m.at) / m.ms); m.fn(t); dirty = fresh = true;
      if (t === 1) { moves.delete(m); m.done(); }
    }
    if (drift && !calm) { view.turn = REST.turn + Math.sin((now - driftAt) / 5200) * .34; dirty = true; }
    if (!dirty) { prev = 0; return; }
    if (prev && now - prev > 45) { if (++slow > 25 && ratio > .8) { ratio *= .75; slow = 0; gl.setPixelRatio(ratio); } } else slow = Math.max(0, slow - 1);
    prev = now; aim(); gl.shadowMap.needsUpdate = fresh; fresh = false; dirty = moves.size > 0; gl.render(scene, cam);
  };
  const refresh = () => { fresh = dirty = true; };
  const resize = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); refresh(); };
  addEventListener('resize', resize); resize(); canvas.addEventListener('webglcontextrestored', refresh); requestAnimationFrame(frame);
  const fly = (to, ms) => { drift = false; const from = { ...view }; return move(ms, t => { const e = inOut(t); for (const k in to) view[k] = from[k] + (to[k] - from[k]) * e; }); };

  // ---- Falling: real gravity, two small bounces, and a knock that travels through the frame ----
  let shaking = 0;
  const knock = force => { const id = ++shaking; move(260, t => { if (id === shaking) { board.rotation.x = Math.sin(t * 19) * (1 - t) ** 2 * .0055 * force; } }); };
  const fall = (mesh, from, to, who, row, delay = 0, quiet = false) => {
    const legs = []; let v = Math.sqrt(2 * G * (from - to)), at = v / G;
    for (let i = 0; i < 2; i++) { v *= BOUNCE; legs.push({ at, v, len: 2 * v / G }); at += 2 * v / G; }
    const hits = [legs[0].at, legs[1].at, at], total = at; let heard = 0;
    mesh.position.y = from;
    return move(total * 1000, k => {
      const t = k * total; let y;
      if (t < legs[0].at) y = from - G * t * t / 2;
      else { const l = t < legs[1].at ? legs[0] : legs[1], u = Math.min(t - l.at, l.len); y = to + l.v * u - G * u * u / 2; }
      mesh.visible = true; mesh.position.y = k === 1 ? to : y;
      while (heard < 3 && t >= hits[heard] - 1e-6) { const force = [1, .3, .1][heard++]; if (!quiet) { sfx.land(who, row, force); if (heard === 1) knock(1); } }
    }, delay);
  };
  const burst = (n, x, y) => {                     // a shower of small brass and ivory chips
    if (calm) return;
    const chips = new T.InstancedMesh(new T.CylinderGeometry(.085, .085, .03, 14), new T.MeshStandardMaterial({ roughness: .3, metalness: .5 }), n), o = new T.Object3D(), c = new T.Color();
    const bits = Array.from({ length: n }, (_, i) => { chips.setColorAt(i, c.set(['#e0a03a', '#f4ead3', '#d2a357'][i % 3])); const a = Math.random() * 6.3, s = 1 + Math.random() * 4; return { vx: Math.cos(a) * s, vy: 2 + Math.random() * 6, vz: 1 + Math.random() * 4, r: 3 + Math.random() * 9 }; });
    chips.frustumCulled = false; scene.add(chips);
    move(2300, k => {
      const t = k * 2.3;
      bits.forEach((b, i) => { o.position.set(x + b.vx * t, y + b.vy * t - 5.5 * t * t, .5 + b.vz * t); o.rotation.set(b.r * t, b.r, b.r * t * .7); o.scale.setScalar(k > .8 ? (1 - k) / .2 : 1); o.updateMatrix(); chips.setMatrixAt(i, o.matrix); });
      chips.instanceMatrix.needsUpdate = true;
    }).then(() => { scene.remove(chips); chips.geometry.dispose(); chips.dispose(); refresh(); });
  };

  let glowing = 0;
  const settle = () => {                         // back to how things look during play
    glowing++; halos.forEach(h => { h.material.opacity = 0; }); face.forEach((m, i) => m.color.copy(plain[i]));
    discs.forEach(m => { m.material = face[m.who]; }); refresh();
  };
  const set = (p, who) => { const m = make(who); m.who = who; m.position.set(X(p % W), Y(Math.floor(p / W)), 0); discs.set(p, m); return m; };
  const wipe = () => { settle(); discs.forEach(m => board.remove(m)); discs.clear(); };
  let aimed = null, gliding = 0;

  return {
    lobby() {
      wipe(); this.aim(null); Object.assign(view, REST); drift = true; driftAt = performance.now();
      [[3, 0], [2, 1], [4, 1], [3, 0], [3, 1], [2, 0], [4, 0], [1, 0], [5, 1], [2, 0], [4, 1], [3, 0]].reduce((tall, [c, who], i) => {
        const r = tall[c]++, m = set(r * W + c, who); m.visible = false; fall(m, HOVER, Y(r), who, r, 350 + i * 170, true); return tall;
      }, Array(W).fill(0));
      refresh();
    },
    show(cells) { wipe(); cells.forEach((w, p) => w !== null && set(p, w)); return fly(REST, 900); },
    // The next disc waits above the board; landing is the cell it would fall into.
    aim(col, who, landing = null) {
      const id = ++gliding;
      if (col === null) { wait.forEach(m => { m.visible = false; }); spot.material.opacity = 0; aimed = null; return refresh(); }
      const m = wait[who], isNew = aimed !== who; wait[1 - who].visible = false; m.visible = true; aimed = who;
      const from = isNew ? { x: X(col), y: HOVER + .7 } : { x: m.position.x, y: m.position.y };
      move(isNew ? 260 : 130, t => { if (id !== gliding) return; const e = ease(t); m.position.set(from.x + (X(col) - from.x) * e, from.y + (HOVER - from.y) * e, 0); m.rotation.z = 0; });
      if (landing === null) spot.material.opacity = 0;
      else { spot.position.x = X(landing % W); spot.position.y = Y(Math.floor(landing / W)); spot.material.opacity = .75; }
      refresh();
    },
    drop(p, who) {
      const from = aimed === who ? wait[who].position.y : HOVER; this.aim(null);
      const m = set(p, who); m.position.y = from; return fall(m, from, Y(Math.floor(p / W)), who, Math.floor(p / W));
    },
    lift(p) {                                    // undo: the disc goes back up the way it came
      const m = discs.get(p); if (!m) return Promise.resolve(); discs.delete(p); const y = m.position.y;
      return move(300, t => { m.position.y = y + (HOVER + .4 - y) * inOut(t); m.scale.setScalar(t > .8 ? Math.max(.01, (1 - t) / .2) : 1); }).then(() => { board.remove(m); refresh(); });
    },
    async win(line, who) {
      const id = ++glowing, at = line.map(p => [X(p % W), Y(Math.floor(p / W))]), mid = k => at.reduce((a, q) => a + q[k], 0) / at.length;
      lit[who].emissiveIntensity = 0; fly({ x: mid(0) * .12, y: REST.y + (mid(1) - REST.y) * .3, half: 4.15, high: 4, turn: mid(0) > 0 ? .12 : -.2, tilt: .06 }, 1300);
      move(700, t => { if (id === glowing) face.forEach((m, i) => m.color.copy(plain[i]).multiplyScalar(1 - .68 * t)); }, 250);
      await Promise.all(line.map((p, i) => {
        discs.get(p).material = lit[who]; const h = halos[i]; h.position.set(at[i][0], at[i][1], .3);
        return move(320, t => { if (id === glowing) { h.material.opacity = t; h.scale.setScalar(1 + (1 - ease(t)) * .7); } }, i * 150);
      }));
      if (id !== glowing) return;
      burst(120, mid(0), mid(1));
      await move(2600, t => { if (id === glowing) { const b = .5 + .5 * Math.cos(t * Math.PI * 6); lit[who].emissiveIntensity = .1 + .28 * b * (1 - t * .5); halos.forEach((h, i) => { if (i < line.length) h.material.opacity = .65 + .35 * b; }); } });
    },
    async empty() {                              // the bar slides out and every disc falls through
      settle(); this.aim(null); const list = [...discs]; discs.clear(); fly(REST, 900);
      if (!list.length) return;
      if (calm) { list.forEach(([, m]) => board.remove(m)); return refresh(); }
      sfx.slide(); sfx.spill(list.length); move(260, t => { latch.position.x = 7.2 * inOut(t); });
      const rest = FLOOR + .1;
      await Promise.all(list.map(([p, m]) => {
        const c = p % W, y = m.position.y, x = m.position.x, land = Math.sqrt(2 * (y - rest) / G), vx = (Math.random() - .5) * 3, vz = 5 + Math.random() * 6, up = 2.5 + Math.random() * 3, spin = 4 + Math.random() * 7, len = land + 1;
        return move(len * 1000, k => {
          const t = k * len;
          if (t < land) { m.position.y = y - G * t * t / 2; return; }
          let u = t - land, hop = 2 * up / G, v = up; while (u > hop && v > .3) { u -= hop; v *= .45; hop = 2 * v / G; }
          const s = t - land; m.position.set(x + vx * s, Math.max(rest, rest + v * u - G * u * u / 2), vz * s); m.rotation.set(-Math.min(Math.PI / 2, spin * s), 0, 0);
          m.scale.setScalar(k > .85 ? Math.max(.01, (1 - k) / .15) : 1);
        }, 170 + c * 22 + Math.random() * 30).then(() => board.remove(m));
      }));
      sfx.slide(); await move(240, t => { latch.position.x = 7.2 * (1 - inOut(t)); }); refresh();
    },
    column(x, y) {                               // which column a touch is over, or null when it's off the board
      const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
      const { origin: o, direction: d } = ray.ray, k = (.28 - o.z) / d.z, wx = o.x + d.x * k, wy = o.y + d.y * k;
      return Math.abs(wx) > 4.1 || wy < -.6 || wy > HOVER + 1.2 ? null : Math.max(0, Math.min(W - 1, Math.round(wx + (W - 1) / 2)));
    },
    light(dim) { key.intensity = dim ? 2.1 : 3.6; key.color.set(dim ? '#ffd9ab' : '#ffeed8'); rim.intensity = dim ? .25 : .5; scene.environmentIntensity = dim ? .35 : .65; refresh(); },
  };
}
