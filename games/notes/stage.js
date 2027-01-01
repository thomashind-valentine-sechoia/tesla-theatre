// Draws the game. It reads everything from engine.js and decides nothing itself.
import * as T from '../verba/vendor/three.js';
import { SEATS, height, holeY, ahead, tolerance, FLOOR, BALL } from './engine.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = (r, dt) => 1 - Math.exp(-r * dt), TAU = Math.PI * 2;
export const GAP = 3.75, SPEED = 7.6; const WIDE = 3.3, TALL = 7.65, THICK = .5, EDGE = 1.5, FAR = -66, SKY = '#ffb394', CREAM = '#fff4dc', WALLS = ['#11705a', '#8b2c55', '#24508f'];
const ball = (r, n = 40) => new T.LatheGeometry(Array.from({ length: n / 2 + 1 }, (_, i) => { const a = -Math.PI / 2 + i / (n / 2) * Math.PI; return new T.Vector2(Math.max(0, Math.cos(a) * r), Math.sin(a) * r); }), n);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function join(list) {                             // several shapes, each in one colour, made into one
  const n = list.reduce((a, [g]) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), c = new T.Color(); let at = 0;
  for (const [g, paint] of list) { P.set(g.attributes.position.array, at * 3); N.set(g.attributes.normal.array, at * 3); const k = g.attributes.position.count; for (let i = 0; i < k; i++) { c.set(paint(i, g)); C.set([c.r, c.g, c.b], (at + i) * 3); } at += k; g.dispose(); }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('color', new T.BufferAttribute(C, 3)); return out;
}
const flat = g => g.index ? g.toNonIndexed() : g;

export function makeStage(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.NeutralToneMapping;
  const fixed = +new URLSearchParams(location.search).get('ratio'); let ratio = fixed || Math.min(devicePixelRatio, 1.5), slow = 0, W = 1, H = 1, shift = 0, lanes = 1, wide = 1, time = 0, shake = 0;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 200); scene.background = new T.Color(SKY); scene.fog = { isFog: true, name: '', color: new T.Color(SKY), near: 34, far: 84 };
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; gl.setPixelRatio(ratio); gl.setSize(W, H, false); cam.aspect = W / H; }; addEventListener('resize', size); size();
  const sun = new T.DirectionalLight('#fff6e6', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; sun.position.set(-7, 13, 20); sun.target.position.set(0, 2, -3); scene.add(new T.HemisphereLight('#fff6ec', '#f0a58c', 2.3), sun, sun.target);
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .75, ...o }), mesh = (g, m, cast = true) => { const q = new T.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; return q; };

  // ---- The room ----
  const floor = mesh(new T.PlaneGeometry(240, 200), std('#e8846a', { roughness: 1 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -3, -60); scene.add(floor);
  const o = new T.Object3D(), tint = new T.Color(), many = (geo, mat, max, cast = true) => { const m = new T.InstancedMesh(geo, mat, max); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const put = (m, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, c) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); if (c) m.setColorAt(m.count, tint.set(c)); m.count++; }, done = m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  // organ pipes down both sides, which rise with the singing
  const pipeGeo = new T.LatheGeometry([[0, 0], [.16, 0], [.52, .9], [.52, 1.5], [.52, 9.9], [.57, 9.95], [.57, 10.1], [.44, 10.1], [.44, 9]].map(p => new T.Vector2(...p)), 20), pipes = many(pipeGeo, std('#ffffff', { roughness: .38, metalness: .25 }), 72, false);
  const glow = [0, 0, 0, 0, 0, 0, 0, 0]; let pipeKey = '';
  function organ(dt, loud) {
    time += dt; glow.forEach((g, i) => { glow[i] = mix(g, loud * (.45 + .55 * Math.sin(time * 5 + i * 1.7) ** 2), soft(8, dt)); }); const key = glow.map(g => g.toFixed(2)).join() + wide; if (key === pipeKey) return; pipeKey = key; pipes.count = 0;
    for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const k = i % 8, up = -5.2 + [0, 1.5, 2.6, 3.3, 3.3, 2.6, 1.5, .4][k] + glow[k] * 1.7, x = s * (wide / 2 + 3.3 + (i & 1) * .25), z = 1 - i * 1.28; put(pipes, x, up, z, 1, 1, 1, 0, 0, 0, i & 1 ? '#f7c35c' : '#fff0d2'); } done(pipes);
  }

  // ---- Conveyor belts ----
  const beltPic = picture(256, 256, (c, w, h) => { c.fillStyle = '#2c2530'; c.fillRect(0, 0, w, h); c.fillStyle = '#3b3340'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 4); c.strokeStyle = '#ffb043'; c.lineWidth = 22; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(58, 88); c.lineTo(128, 158); c.lineTo(198, 88); c.stroke(); });
  beltPic.wrapS = beltPic.wrapT = T.RepeatWrapping; const LONG = EDGE - FAR; beltPic.repeat.set(1, LONG / WIDE); const beltTop = new T.PlaneGeometry(WIDE, LONG), beltMat = new T.MeshStandardMaterial({ map: beltPic, roughness: .9 }), lipGeo = new T.CylinderGeometry(.42, .42, WIDE, 24), rollGeo = new T.CylinderGeometry(.17, .17, WIDE + .3, 16), rail = new T.BoxGeometry(.2, .62, LONG + .2), leg = new T.BoxGeometry(.34, 3, .34), cream = std(CREAM), dark = std('#2c2530', { roughness: .9 });
  const belts = SEATS.map(c => { const g = new T.Group(), top = mesh(beltTop, beltMat, false); top.rotation.x = -Math.PI / 2; top.position.set(0, 0, (EDGE + FAR) / 2); const lip = mesh(lipGeo, dark); lip.rotation.z = Math.PI / 2; lip.position.set(0, -.42, EDGE); const roll = mesh(rollGeo, cream); roll.rotation.z = Math.PI / 2; roll.position.set(0, -.42, EDGE); g.add(top, lip, roll); const m = std(c, { roughness: .5 }); for (const s of [-1, 1]) { const r = mesh(rail, m); r.position.set(s * (WIDE / 2 + .1), -.24, (EDGE + FAR) / 2); g.add(r); for (let i = 0; i < 5; i++) { const l = mesh(leg, cream); l.position.set(s * (WIDE / 2 + .1), -1.6, .6 - i * 9); g.add(l); } } g.visible = false; scene.add(g); return { g, m }; });

  // ---- Walls ----
  const wallMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), shapes = new Map(), signs = new Map(), panels = new Map();
  const round = (s, x, y, w, h, r) => { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false); return s; };
  const circle = (y, r) => { const s = new T.Shape(); s.absarc(0, y, r, 0, TAU, false); return s; };
  function wallGeo(y, r, paint) {
    const key = [y.toFixed(2), r.toFixed(2), paint].join(); let g = shapes.get(key); if (g) return g; if (shapes.size > 90) { const [k, old] = shapes.entries().next().value; old.dispose(); shapes.delete(k); }
    const body = round(new T.Shape(), -WIDE / 2, .03, WIDE, TALL, .28); body.holes.push(circle(y, r)); const rim = circle(y, r + .17); rim.holes.push(circle(y, r)); const deep = { bevelEnabled: false, curveSegments: 40 }, a = flat(new T.ExtrudeGeometry(body, { ...deep, depth: THICK })), b = flat(new T.ExtrudeGeometry(rim, { ...deep, depth: THICK + .16 })); b.translate(0, 0, -.08);
    const base = new T.Color(paint), nor = a.attributes.normal;
    g = join([[a, i => { if (Math.abs(nor.getZ(i)) < .5) return CREAM; return base; }], [b, () => CREAM]]); g.translate(0, 0, -THICK / 2); shapes.set(key, g); return g;
  }
  const signGeo = new T.PlaneGeometry(2.5, 1.05), boardGeo = new T.RoundedBoxGeometry(2.66, 1.2, .24, 3, .1), boardMat = std(CREAM), sign = text => { let m = signs.get(text); if (!m) { m = new T.MeshStandardMaterial({ roughness: .8, map: picture(400, 168, (c, w, h) => { c.fillStyle = CREAM; c.fillRect(0, 0, w, h); let s = 122; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a1526'; do c.font = `${s}px Shrikhand`; while (c.measureText(text).width > w - 26 && (s -= 4) > 40); c.fillText(text, w / 2, h * .54); }) }); signs.set(text, m); } return m; };
  const spare = [], panel = () => { const p = spare.pop() ?? (() => { const g = new T.Group(), body = mesh(signGeo, wallMat), face = mesh(signGeo, boardMat, false), board = mesh(boardGeo, boardMat); board.position.y = TALL + .62; face.position.set(0, TALL + .62, .125); g.add(body, board, face); scene.add(g); return { g, body, face, board }; })(); p.g.visible = true; return p; };
  const bin = (k, p) => { p.g.visible = false; spare.push(p); panels.delete(k); };
  const flashes = many(new T.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: .7 }), 620), bits = [];
  const BOX = (x, y, z, vx, vy, vz, c, s, life, fall = 16, thin = 1) => { if (bits.length < 620) bits.push({ x, y, z, vx, vy, vz, c, s, life, full: life, fall, thin, a: Math.random() * 6, b: Math.random() * 6, w: (Math.random() - .5) * 14 }); };

  // ---- The balls ----
  const bodyGeo = ball(BALL, 44), eyeGeo = ball(.125, 20), pupilGeo = ball(.066, 14), cupGeo = new T.CylinderGeometry(.19, .21, .15, 24), padGeo = new T.CylinderGeometry(.205, .205, .07, 24), bandGeo = new T.TorusGeometry(.475, .05, 10, 30, Math.PI), white = std('#ffffff', { roughness: .25 }), black = std('#20141c', { roughness: .3 }), mouthMat = std('#5c1426', { roughness: .9 });
  const balls = new Map(), makeBall = seat => {
    const g = new T.Group(), skin = new T.MeshPhysicalMaterial({ color: SEATS[seat], roughness: .34, clearcoat: .7, clearcoatRoughness: .2 }), body = mesh(bodyGeo, skin), head = new T.Group(); head.add(body);
    for (const s of [-1, 1]) { const e = mesh(eyeGeo, white, false), p = mesh(pupilGeo, black, false); e.position.set(s * .15, .1, .345); p.position.set(s * .145, .105, .43); head.add(e, p); const c = mesh(cupGeo, cream), d = mesh(padGeo, black); c.rotation.z = d.rotation.z = Math.PI / 2; c.position.set(s * .5, 0, 0); d.position.set(s * .42, 0, 0); head.add(c, d); }
    const mouth = mesh(ball(.13, 20), mouthMat, false), band = mesh(bandGeo, cream); mouth.position.set(0, -.13, .345); head.add(mouth, band); g.add(head); scene.add(g); return { g, head, mouth, skin, seat, open: 0, hurt: 9, spin: 0, last: 0, squash: 0, tx: null };
  };
  const ringGeo = new T.TorusGeometry(1, .055, 10, 56), rings = SEATS.map(() => { const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true })); m.visible = false; m.renderOrder = 5; scene.add(m); return m; }), dots = many(ball(.065, 12), new T.MeshBasicMaterial({ color: '#ffffff' }), 80, false); dots.receiveShadow = false;

  const laneX = (i, n) => (i - (n - 1) / 2) * GAP, at = new T.Vector3();
  function happen(e, G) {
    if (e.e !== 'pass' && e.e !== 'miss') return; const i = G.players.indexOf(e.p), x = laneX(i, G.players.length), y = holeY(G, e.w, e.p), b = balls.get(e.p.pid);
    if (e.e === 'pass') { const n = e.perfect ? 26 : 12; for (let k = 0; k < n; k++) { const a = k / n * TAU; BOX(x + Math.cos(a) * e.w.hole, y + Math.sin(a) * e.w.hole, .5, Math.cos(a) * 3.4, Math.sin(a) * 3.4 + 1, 1.5, [CREAM, '#ffc928', SEATS[e.p.seat]][k % 3], .15, .7, 7, .35); } if (b) b.squash = .5; return; }
    const key = e.w.id + '/' + e.p.pid, p = panels.get(key), paint = WALLS[e.w.line % WALLS.length]; e.w.broken = { ...e.w.broken, [e.p.pid]: true }; if (p) bin(key, p); if (b) b.hurt = 0; shake = calm ? 0 : .28;
    for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 11; gy++) { const px = (gx - 2) * .64, py = .4 + gy * .69; if (Math.hypot(px, py - y) < e.w.hole - .1) continue; const dx = px, dy = py - e.p.y, d = Math.hypot(dx, dy) + .5; BOX(x + px, py, .2, dx / d * 5 + Math.random() - .5, dy / d * 4 + 2 + Math.random() * 2, 2 + 7 / d + Math.random() * 2, (gx + gy) % 5 ? paint : CREAM, .6, 1.1 + Math.random() * .4, 19, .7); }
  }
  function draw(G, { dt = 0, live = true, level = () => 0, show = true } = {}) {
    const ms = dt * 1000; if (!fixed && ms > 30 && ms < 100) { if (++slow > 50 && ratio > .7) { ratio = Math.max(.7, ratio * .85); slow = 0; size(); } } else slow = Math.max(0, slow - .5);
    const P = G.players, n = P.length; lanes = mix(lanes, n, soft(5, dt)); wide = Math.max(2, n) * GAP; let loud = 0;
    beltPic.offset.y = (beltPic.offset.y + (live ? dt : 0) * SPEED / WIDE) % 1;
    belts.forEach((b, i) => { b.g.visible = i < n; if (i < n) { b.g.position.x = laneX(i, n); b.m.color.set(SEATS[P[i].seat]); } });
    const keep = new Set();
    if (show) for (const w of G.walls) { const z = (G.t - w.at) * SPEED; if (z < FAR + 4 || z > EDGE + SPEED * .5) continue; P.forEach((p, i) => { const y = holeY(G, w, p); if (y === null || w.broken?.[p.pid]) return; const key = w.id + '/' + p.pid; keep.add(key); let q = panels.get(key); if (!q) { q = panel(); panels.set(key, q); q.body.geometry = wallGeo(y, w.hole, WALLS[w.line % WALLS.length]); q.face.material = sign(w.text); } const s = Math.max(0, (z - EDGE + .3) / SPEED / .3); q.g.position.set(laneX(i, n), -s * s * 5.5, Math.min(z, EDGE - .3 + s * .5)); q.g.rotation.x = s * .75; q.body.castShadow = q.board.castShadow = z > -22; }); }
    for (const [k, p] of panels) if (!keep.has(k)) bin(k, p);
    dots.count = 0; rings.forEach(r => { r.visible = false; });
    P.forEach((p, i) => {
      let b = balls.get(p.pid); if (!b || b.seat !== p.seat) { if (b) scene.remove(b.g); balls.set(p.pid, b = makeBall(p.seat)); b.y = p.y; } const x = laneX(i, n), l = p.note === null ? 0 : level(p); loud = Math.max(loud, l);
      b.hurt += dt; b.squash = Math.max(0, b.squash - dt * 2.5); const h = b.hurt < .9 ? Math.sin(Math.min(1, b.hurt / .9) * Math.PI) : 0, vy = dt ? (p.y - b.y) / dt : 0; b.y = p.y; b.stretch = mix(b.stretch ?? 0, clamp(vy * .03, -.18, .18), soft(18, dt));
      b.g.position.set(x, p.y, h * 1.5); b.g.visible = !p.out || b.hurt < .9; b.open = mix(b.open, p.note === null ? 0 : .5 + l * .5, soft(20, dt)); b.mouth.scale.set(1 - b.open * .1, .28 + b.open * .95, .55);
      const rolling = live && p.y <= FLOOR + .02 && p.quiet > .9; if (rolling) b.spin += dt * 5; else b.spin = mix(b.spin, Math.round(b.spin / TAU) * TAU, soft(12, dt)); b.head.rotation.set(b.spin + (b.hurt < .9 ? b.hurt / .9 * TAU : 0) - clamp(vy * .03, -.35, .35), 0, p.note === null ? 0 : Math.sin(time * 7 + i) * .08); const q = b.stretch - b.squash * Math.sin(b.squash * 18) * .25; b.g.scale.set(1 - q * .6, 1 + q, 1 - q * .6);
      const w = show && G.phase !== 'over' && !p.out && ahead(G, p); if (!w || w.at - G.t > 3.4) { b.tx = null; return; }
      const y = holeY(G, w, p), r = rings[i], near = Math.abs(p.y - y) < tolerance(w.hole); b.tx = b.tx === null ? y : mix(b.tx, y, soft(14, dt)); r.visible = true; r.position.set(x, b.tx, .1); const big = w.hole + (near ? 0 : Math.sin(time * 6) * .04); r.scale.set(big, big, near ? 1.9 : 1.1); r.material.color.set(near ? '#8dffb0' : '#ffffff');
      const gap = b.tx - p.y, len = Math.abs(gap) - w.hole - BALL; if (len > 0) for (let k = 0; k < 14; k++) { const d = BALL + .2 + k * .32; if (d > Math.abs(gap) - w.hole) break; put(dots, x, p.y + Math.sign(gap) * d, .1); }
    });
    for (const [pid, b] of balls) if (!P.some(p => p.pid === pid)) { scene.remove(b.g); balls.delete(pid); } done(dots); organ(dt, loud);
    flashes.count = 0; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; } b.vy -= b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.w * dt; const s = b.s * Math.min(1, b.life / b.full * 2.5); put(flashes, b.x, b.y, b.z, s, s, s * b.thin, b.a, b.b, b.a * .7, b.c); } done(flashes);
    // The camera stands back just far enough to fit every lane.
    shake = Math.max(0, shake - dt); const view = 1 - shift, aspect = W * view / H, tan = Math.tan(cam.fov * Math.PI / 360), side = lanes * GAP + 1.3, high = shift ? 13.4 : 12, back = Math.max(high / 2 / tan, side / 2 / tan / aspect) + 1.5, lift = back * .2, j = shake * .35; cam.position.set((lanes < 1.5 ? back * .2 : 0) + Math.sin(time * 90) * j, 4.1 + lift + Math.cos(time * 77) * j, back); cam.lookAt(0, shift ? 4.5 : 4.05, 0);
    cam.setViewOffset(W, H, W * shift / 2, 0, W, H); cam.updateProjectionMatrix(); gl.render(scene, cam);
  }
  return { draw, happen, cut() { for (const [k, p] of panels) bin(k, p); bits.length = 0; }, set shift(v) { shift = v; }, where(i, n, y, z = 0) { at.set(laneX(i, n), y, z).project(cam); return [(at.x + 1) / 2 * W, (1 - at.y) / 2 * H]; }, cheer(i, n) { for (let k = 0; k < 70; k++) BOX(laneX(i, n) + (Math.random() - .5) * 2, 1, .5, (Math.random() - .5) * 7, 7 + Math.random() * 7, Math.random() * 3, [...SEATS, CREAM][k % 5], .17, 2 + Math.random(), 9, .3); }, info: gl.info };
}
