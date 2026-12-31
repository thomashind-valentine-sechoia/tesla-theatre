// The 3D table. Nothing here knows the rules: it is told which card, chip or person to show where.
import * as T from '../verba/vendor/three.js';
import { studio } from '../verba/materials.js';
import { cardKit, chipKit, CARD_T, CHIP_H } from './cards3d.js';
import { BACK, breakUp } from './cards.js';
import { makeDealer } from './dealer.js';
import * as sfx from './sound.js';

const V = (x, y, z) => new T.Vector3(x, y, z), wait = ms => new Promise(r => setTimeout(r, ms)), TAU = Math.PI * 2;
const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, out = t => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, BIG = [5000, 1000, 500, 100, 25, 5];
const CZ = -8.3, R = 11.7, BACKZ = -4.5, SHOE = V(5.35, .62, -2.75), GONE = V(-5.35, .1, -2.75), TRAY = V(0, .3, -3.45), DEALER = V(0, 0, -1.35), LIFT = .012;
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, color = true) => { const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const load = url => new Promise((done, fail) => new T.TextureLoader().load(new URL(url, import.meta.url).href, t => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; done(t); }, undefined, fail));

export async function makeStage(canvas, clear) {  // clear(): how much of each edge the controls cover, in pixels
  await Promise.all(['400 60px "Young Serif"', '600 40px Figtree', '800 40px Figtree'].map(f => document.fonts.load(f).catch(() => {})));
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  let ratio = Math.min(devicePixelRatio, 2); const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 120), [cards, wood] = await Promise.all([cardKit(), load('../verba/art/walnut.jpg')]), chips = chipKit(); wood.repeat.set(.11, .11);
  scene.environment = studio(gl); scene.environmentIntensity = .5; scene.background = new T.Color('#0a0608');
  const key = new T.SpotLight('#ffe6c4', 4.1, 0, .5, .8, 0), rim = new T.DirectionalLight('#8fb4ff', 1.1), fill = new T.DirectionalLight('#ffd9b0', .5);
  key.position.set(-7, 22, 9); key.target.position.set(0, 0, -.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = .03; key.shadow.bias = -.0004; Object.assign(key.shadow.camera, { near: 10, far: 42 }); rim.position.set(9, 9, -14); fill.position.set(4, 5, 14); scene.add(key, key.target, rim, fill);

  // ---- Table ----
  const mesh = (geo, mat, cast = false) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  const outline = grow => { const s = new T.Shape(), r = 14.1 + grow, x = 9.7 + grow, a = Math.asin(x / r); s.moveTo(-x, -(BACKZ - .02)); for (let i = 0; i <= 60; i++) { const t = -a + 2 * a * i / 60; s.lineTo(Math.sin(t) * r, -(CZ + Math.cos(t) * r)); } s.lineTo(x, -(BACKZ - .02)); s.closePath(); return s; };
  const W = 20.4, D = 11.4, Z0 = BACKZ - .5, [fc, fk] = cnv(2560, Math.round(2560 * D / W)), u = 2560 / W; {
    fk.setTransform(u, 0, 0, u, 1280, -Z0 * u); const g = fk.createRadialGradient(0, .4, 1, 0, .4, 11); g.addColorStop(0, '#7d1a31'); g.addColorStop(.55, '#5c1022'); g.addColorStop(1, '#2f0711'); fk.fillStyle = g; fk.fillRect(-W / 2, Z0, W, D);
    const arc = (text, r, size, font, gap, color) => { fk.fillStyle = color; fk.font = `${font.replace('$', size * 100 + 'px')}`; fk.textAlign = 'center'; const w = [...text].map(c => fk.measureText(c).width / 100 + gap), all = w.reduce((a, b) => a + b, 0) - gap; let at = -all / 2; [...text].forEach((c, i) => { const t = (at + (w[i] - gap) / 2) / r; at += w[i]; fk.save(); fk.translate(Math.sin(t) * r, CZ + Math.cos(t) * r); fk.rotate(-t); fk.scale(.01, .01); fk.fillText(c, 0, 0); fk.restore(); }); };
    const line = (r, w, a) => { fk.strokeStyle = '#e2b766'; fk.lineWidth = w; fk.beginPath(); fk.arc(0, CZ, r, Math.PI / 2 - a, Math.PI / 2 + a); fk.stroke(); };
    arc('BLACKJACK PAYS 3 TO 2', 9.28, .66, '400 $ "Young Serif", serif', .1, '#f0c777'); arc('Dealer stands on 17  ·  Insurance pays 2 to 1', 8.62, .3, '600 $ Figtree, sans-serif', .035, '#f3dcbc'); line(8.2, .035, .44); line(9.72, .035, .5); line(13.35, .05, .72);
    const n = fk.getImageData(0, 0, 2560, fc.height), d = n.data; for (let i = 0; i < d.length; i += 4) { const v = 1 + (Math.random() - .5) * .13; d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; } fk.putImageData(n, 0, 0);
  }
  const [nc, nk] = cnv(256, 256); { const n = nk.createImageData(256, 256); for (let i = 0; i < n.data.length; i += 4) { n.data[i] = n.data[i + 1] = n.data[i + 2] = 90 + Math.random() * 120; n.data[i + 3] = 255; } nk.putImageData(n, 0, 0); } const fuzz = texture(nc, false); fuzz.wrapS = fuzz.wrapT = T.RepeatWrapping; fuzz.repeat.set(9, 9);
  const plan = (shape, y) => { const g = new T.ExtrudeGeometry(shape, { depth: .5, bevelEnabled: false, curveSegments: 60 }); g.rotateX(-Math.PI / 2); g.translate(0, y - .5, 0); return g; };
  { const g = plan(outline(0), 0), p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / W + .5, 1 - (p.getZ(i) - Z0) / D); mesh(g, new T.MeshStandardMaterial({ map: texture(fc), bumpMap: fuzz, bumpScale: .5, roughness: .96, envMapIntensity: .35 })); }
  const walnut = new T.MeshPhysicalMaterial({ map: wood, color: '#b58f7c', roughness: .4, clearcoat: .7, clearcoatRoughness: .2 }), brass = new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .27 }), hide = new T.MeshPhysicalMaterial({ color: '#17141a', roughness: .5, clearcoat: .3, clearcoatRoughness: .45 }), black = new T.MeshPhysicalMaterial({ color: '#111116', roughness: .25, clearcoat: 1, clearcoatRoughness: .08 });
  mesh(plan(outline(.62), -.06), walnut);
  { const run = (grow, y) => { const r = 14.1 + grow, x = 9.7 + grow, a = Math.asin(x / r), p = [V(-x, y, BACKZ + .1), V(-x, y, -2)]; for (let i = 0; i <= 28; i++) { const t = -a + 2 * a * i / 28; p.push(V(Math.sin(t) * r, y, CZ + Math.cos(t) * r)); } p.push(V(x, y, -2), V(x, y, BACKZ + .1)); return new T.CatmullRomCurve3(p); };
    const pad = mesh(new T.TubeGeometry(run(.72, 0), 160, .56, 18), hide, true); pad.scale.y = .72; pad.position.y = .02; mesh(new T.TubeGeometry(run(.1, .035), 160, .05, 8), brass); }
  { const e = mesh(new T.RoundedBoxGeometry(19.6, .2, .34, 4, .06), walnut, true); e.position.set(0, .03, BACKZ - .08); }
  { const [c, k] = cnv(1024, 1024); k.fillStyle = '#0c0709'; k.fillRect(0, 0, 1024, 1024); k.filter = 'blur(3px)'; k.strokeStyle = '#4a2a1c'; k.lineWidth = 5; for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) for (const r of [40, 27, 14]) { k.beginPath(); k.arc(x * 64 + (y % 2) * 32, y * 64, r, Math.PI, TAU); k.stroke(); } k.filter = 'none';
    const g = k.createRadialGradient(512, 620, 60, 512, 620, 560); g.addColorStop(0, '#0a060800'); g.addColorStop(1, '#0a0608'); k.fillStyle = g; k.fillRect(0, 0, 1024, 1024); const f = mesh(new T.PlaneGeometry(64, 64), new T.MeshStandardMaterial({ map: texture(c), roughness: .9, envMapIntensity: .3 })); f.rotation.x = -Math.PI / 2; f.position.set(0, -6.5, -12); f.receiveShadow = false;
    const [bc, bk] = cnv(128, 128), h = bk.createRadialGradient(64, 64, 0, 64, 64, 62); h.addColorStop(0, '#ffffff99'); h.addColorStop(.82, '#ffffff77'); h.addColorStop(.92, '#ffffffaa'); h.addColorStop(1, '#ffffff00'); bk.fillStyle = h; bk.fillRect(0, 0, 128, 128); const bt = texture(bc);
    [[-13, -21, 2.6, '#ff9d4a'], [-9.5, -24, 1.7, '#ffd08a'], [-6.4, -20, 1.2, '#d8485f'], [6.2, -22, 1.8, '#ffb25e'], [9.6, -19.5, 2.5, '#d8485f'], [12.6, -23, 1.6, '#ffd08a'], [15.4, -20, 2.2, '#ff9d4a'], [-16.4, -23, 1.9, '#d8485f'], [3.6, -25, 1.1, '#ffd08a'], [-3.4, -25.500, 1.4, '#ff9d4a']].forEach(([x, z, s, col]) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: bt, color: col, transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending })); m.position.set(x, -2, z); m.rotation.x = -.75; scene.add(m); }); }

  // ---- Shoe, discard tray and the dealer's chips ----
  const shoe = new T.Group(); { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(2.5, 0); s.lineTo(2.5, 1.5); s.lineTo(1.05, 1.5); s.lineTo(0, .3); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }); g.translate(0, .05, -.75); const b = new T.Mesh(g, black); b.castShadow = b.receiveShadow = true; const c = cards.make(BACK); c.rotation.set(0, Math.PI / 2, 0); c.rotation.order = 'YXZ'; const holder = new T.Group(); holder.rotation.z = Math.atan2(1.2, 1.05); holder.position.set(.47, .98, 0); c.rotation.set(0, Math.PI / 2, 0); c.scale.setScalar(1.02); const flip = new T.Group(); flip.rotation.x = Math.PI; flip.add(c); holder.add(flip); const line = new T.Mesh(new T.BoxGeometry(2.4, .05, 1.62), brass); line.position.set(1.27, .16, 0); shoe.add(b, holder, line); shoe.position.set(SHOE.x + .35, .02, SHOE.z - .1); shoe.rotation.y = .5; scene.add(shoe); }
  const bin = new T.Group(); { const base = new T.Mesh(new T.RoundedBoxGeometry(1.8, .12, 2, 3, .04), black); base.position.y = .06; bin.add(base); for (const [x, z, w, d] of [[-.87, 0, .07, 2], [.87, 0, .07, 2], [0, -.97, 1.8, .07]]) { const m = new T.Mesh(new T.BoxGeometry(w, .75, d), black); m.position.set(x, .42, z); m.castShadow = true; bin.add(m); } bin.position.set(GONE.x - .5, .01, GONE.z - .2); bin.rotation.y = .4; bin.traverse(m => { m.receiveShadow = true; }); scene.add(bin); }
  const pack = new T.Mesh(new T.BoxGeometry(.99, 1, 1.39), new T.MeshStandardMaterial({ color: '#efece4', roughness: .8 })), lid = cards.make(BACK); lid.rotation.z = Math.PI; { const f = new T.Group(); f.add(pack, lid); f.position.set(0, .125, 0); bin.add(f); } let used = 0; const thick = n => { used = n; const h = Math.max(.001, n * .0065); pack.scale.y = h; pack.position.y = h / 2; lid.position.y = h + .008; pack.visible = lid.visible = n > 0; };
  { const g = new T.Group(), b = new T.Mesh(new T.RoundedBoxGeometry(6.9, .22, 1.5, 4, .08), walnut); b.position.y = .08; b.receiveShadow = b.castShadow = true; g.add(b); const rows = [5, 25, 25, 100, 100, 500, 500, 100, 100, 25, 25, 5]; const o = new T.Object3D(), per = {}; rows.forEach((v, i) => { for (let j = 0; j < 15; j++) { (per[v] ??= []).push([(i - 5.5) * .56, .2, -.56 + j * .078]); } });
    for (const v in per) { const m = new T.InstancedMesh(chips.geometry, chips.material(v), per[v].length); per[v].forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.set(Math.PI / 2, i * .7, 0); o.scale.setScalar(.78); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; g.add(m); } for (const z of [-.72, .72]) { const l = new T.Mesh(new T.BoxGeometry(6.8, .05, .05), brass); l.position.set(0, .2, z); g.add(l); } g.position.set(0, 0, TRAY.z); scene.add(g); }

  const bot = makeDealer(); bot.group.position.set(0, -1.05, -5.35); bot.group.scale.setScalar(.95); scene.add(bot.group);
  { const [c, k] = cnv(128, 128), g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#c4785a'); g.addColorStop(.45, '#6d3426'); g.addColorStop(1, '#000000'); k.fillStyle = g; k.fillRect(0, 0, 128, 128);       // a warm light behind the dealer, so a black helmet shows against a dark room
    const m = new T.Mesh(new T.PlaneGeometry(15, 11), new T.MeshBasicMaterial({ map: texture(c), transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending })); m.position.set(0, 1.4, -8.4); m.rotation.x = -.8; scene.add(m); }
  const HOME = { 1: V(3.05, .4, -2.5), '-1': V(-3.05, .4, -2.5) }, toBot = p => bot.group.worldToLocal(p.clone()), palm = s => bot.group.localToWorld(bot.arms[s].at.clone());

  // ---- Places. Each seat has its own turned frame: x across, z towards the player. ----
  let seats = 0, size = 1; const spread = n => [0, 0, .33, .29, .3, .278][n], angle = i => (i - (seats - 1) / 2) * spread(seats);
  const place = (i, x, y, z) => { const a = angle(i), t = a * .62; return V(Math.sin(a) * R + Math.cos(t) * x + Math.sin(t) * z, y, CZ + Math.cos(a) * R - Math.sin(t) * x + Math.cos(t) * z); }, turnOf = i => angle(i) * .62;
  const small = n => [1, 1, .8, .6][n], column = (h, n) => (h - (n - 1) / 2) * (n > 2 ? 1.16 : 1.62) * size;
  const cardAt = (i, h, n, k, count) => { const s = size * small(n), step = (n > 1 ? .3 : .4) * s, x = column(h, n) + (k - (count - 1) / 2) * step; return { p: place(i, x, LIFT + k * CARD_T * 1.15, -.35 - k * .1 * s), r: turnOf(i), s }; };
  const dealAt = (k, count) => { const s = 1.28, w = k * .54 + (count === 2 && k ? .62 : 0) - (count === 2 ? .58 : (count - 1) * .27); return { p: V(DEALER.x + w * s, LIFT + k * CARD_T * 1.2, DEALER.z), r: 0, s }; };
  const betAt = (i, h, n) => place(i, column(h, n), .005, 1.42 * size);

  const insAt = i => place(i, 1.05 * size, .005, 1.3 * size);

  const spots = new T.Group(); scene.add(spots);
  const [rc, rk] = cnv(256, 256); rk.strokeStyle = '#f0c777'; rk.lineWidth = 7; rk.beginPath(); rk.arc(128, 128, 116, 0, TAU); rk.stroke(); rk.lineWidth = 3; rk.beginPath(); rk.arc(128, 128, 102, 0, TAU); rk.stroke(); rk.fillStyle = '#00000022'; rk.fill(); const ringMat = new T.MeshStandardMaterial({ map: texture(rc), transparent: true, depthWrite: false, roughness: .9 });
  const [hc, hk] = cnv(256, 256); { hk.filter = 'blur(14px)'; hk.fillStyle = '#ffc65a'; hk.beginPath(); hk.roundRect(44, 44, 168, 168, 26); hk.fill(); hk.filter = 'none'; } const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: texture(hc), transparent: true, depthWrite: false, toneMapped: false, opacity: .8 })); halo.rotation.order = 'YXZ'; halo.visible = false; scene.add(halo);

  // ---- Camera ----
  const WIDE = { x: 0, z: .3, halfX: 7.6, near: 5.75, far: -5.2, tilt: .74, head: 5.15 }, view = { ...WIDE, turn: 0 }, corner = V(0, 0, 0);
  const aim = () => {
    const w0 = innerWidth, h0 = innerHeight, c = clear(), w = Math.max(80, w0 - c.left - c.right), h = Math.max(80, h0 - c.top - c.bottom); cam.aspect = w0 / h0; cam.setViewOffset(w0, h0, (c.right - c.left) / 2, (c.bottom - c.top) / 2, w0, h0); cam.updateProjectionMatrix();
    const f = h0 / 2 / Math.tan(cam.fov * Math.PI / 360), pts = [[-view.halfX, 0, view.near], [view.halfX, 0, view.near], [-view.halfX, 0, 0], [view.halfX, 0, 0], [0, view.head, view.far]]; let lo = 5, hi = 70, zc = view.z;
    for (let i = 0; i < 16; i++) { const d = (lo + hi) / 2; let top, bot, wide;       // step back until it all fits, sliding along to centre it
      for (let j = 0; j < 3; j++) { cam.position.set(view.x + Math.sin(view.turn) * Math.sin(view.tilt) * d, Math.cos(view.tilt) * d, zc + Math.cos(view.turn) * Math.sin(view.tilt) * d); cam.lookAt(view.x, 0, zc); cam.updateMatrixWorld(); top = -1e9; bot = 1e9; wide = 0; for (const [x, y, z] of pts) { corner.set(view.x + x, y, z).applyMatrix4(cam.matrixWorldInverse); top = Math.max(top, corner.y * f / -corner.z); bot = Math.min(bot, corner.y * f / -corner.z); if (x) wide = Math.max(wide, Math.abs(corner.x * f / -corner.z)); } zc -= (top + bot) / 2 / f * d / Math.cos(view.tilt); }
      if (top - bot > h || wide > w / 2) lo = d; else hi = d; }
  };

  // ---- Drawing: full speed while something moves, and gently while the dealer only breathes ----
  const moves = new Set(); let fresh = true, dirty = true, slow = 0, prev = 0, last = 0, drift = false;
  const move = (ms, fn, delay = 0) => calm ? (fn(1), fresh = true, Promise.resolve()) : new Promise(done => moves.add({ at: performance.now() + delay, ms, fn, done }));
  const tick = now => {
    requestAnimationFrame(tick); if (document.hidden) { prev = 0; return; }
    const busy = moves.size > 0 || dirty || drift; if (!busy && now - last < 40) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    for (const a of moves) { if (now < a.at) continue; const t = Math.min(1, (now - a.at) / a.ms); a.fn(t); fresh = true; if (t === 1) { moves.delete(a); a.done(); } }
    if (drift && !calm) view.turn = Math.sin(now / 9000) * .16; bot.live(now, dt, calm); if (halo.visible) halo.material.opacity = calm ? .8 : .66 + Math.sin(now / 380) * .2;
    if (busy && prev && now - prev > 45) { if (++slow > 25 && ratio > .8) { ratio *= .75; slow = 0; gl.setPixelRatio(ratio); } } else slow = Math.max(0, slow - 1); prev = busy ? now : 0;
    if (fresh) { bot.solve(1); bot.solve(-1); } aim(); gl.shadowMap.needsUpdate = fresh; fresh = dirty = false; gl.render(scene, cam); stage.after?.();
  };
  const refresh = () => { fresh = dirty = true; }, resize = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); refresh(); }; addEventListener('resize', resize); canvas.addEventListener('webglcontextrestored', refresh);
  let flight = 0; const fly = (to, ms = 900) => { const me = ++flight, from = { ...view }; return move(ms, t => { if (me !== flight) return; const e = inOut(t); for (const k in to) view[k] = mix(from[k], to[k], e); }); };

  // ---- Hands ----
  const reaches = { 1: 0, '-1': 0 }, reach = (s, p, ms, up = .5, grip = 0) => { const me = ++reaches[s], a = bot.arms[s], from = a.at.clone(), to = toBot(p), g = a.grip; return move(ms, t => { if (me !== reaches[s]) return; const e = inOut(t); a.at.lerpVectors(from, to, e); a.at.y += Math.sin(e * Math.PI) * up; a.grip = mix(g, grip, e); }); };
  const rest = (s, ms = 420) => reach(s, HOME[s], ms, .25), sideOf = p => p.x > 0 ? 1 : -1;
  for (const s of [1, -1]) bot.arms[s].at.copy(toBot(HOME[s]));

  // ---- Cards and chips on the table ----
  const table = new Map(), piles = new Map(), dropped = new Set();
  const set = (m, t) => { m.position.copy(t.p); m.rotation.set(0, t.r + (m.skew ??= (Math.random() - .5) * .035), m.down ? Math.PI : 0); m.scale.setScalar(t.s); };
  const slide = (m, t, ms, up = .1, delay = 0) => { let a, r, s; return move(ms, k => { a ??= m.position.clone(); r ??= m.rotation.y; s ??= m.scale.x; const e = out(k); m.position.lerpVectors(a, t.p, e); m.position.y += Math.sin(Math.PI * e) * up; m.rotation.y = mix(r, t.r + m.skew, e); m.scale.setScalar(mix(s, t.s, e)); }, delay); };
  const tableCard = async (id, c, t, down) => {  // out of the shoe, then thrown across the felt, turning over on the way
    const m = cards.make(c); m.down = down; m.skew = (Math.random() - .5) * .035; m.rotation.order = 'YXZ'; table.set(id, m); if (calm) { set(m, t); scene.add(m); refresh(); return; }
    const pull = V(4.35, .62, -2.1), let_ = V(mix(1.9, t.p.x, .3), .62, Math.min(-.7, mix(-1.8, t.p.z, .3))); await reach(1, pull.clone().add(V(.25, .1, -.35)), 150, .25, .5); scene.add(m); sfx.card();
    const start = pull.clone(), hold = V(-.1, -.2, .75); m.scale.setScalar(t.s); m.position.copy(start); m.rotation.set(0, 1.2, Math.PI); const turn = 1.2; reach(1, let_, 210, .1, .4);
    await move(210, k => { m.position.lerpVectors(start, V(let_.x + hold.x, .34, let_.z + hold.z), inOut(k)); m.rotation.y = mix(turn, .7, k); }); const a = m.position.clone(), spin = t.r + m.skew;
    const land = move(330, k => { const e = out(k); m.position.lerpVectors(a, t.p, e); m.position.y = mix(a.y, t.p.y, e) + Math.sin(Math.PI * Math.min(1, k * 1.25)) * (down ? .1 : .62); m.rotation.y = mix(.7, spin, e); m.rotation.z = down ? Math.PI : Math.PI * (1 - inOut(Math.min(1, k * 1.35))); if (k === 1) sfx.land(); }); m.flying = land; await wait(150);
  };
  const buildPile = (id, n, p, from) => {        // changes a pile of chips to be worth n
    const old = piles.get(id) ?? { list: [], p }, want = breakUp(n, BIG); let same = 0; while (same < want.length && old.list[same]?.value === want[same]) same++; for (const m of old.list.splice(same)) { scene.remove(m); } old.p = p;
    want.slice(same).forEach((v, j) => { const i = same + j, m = chips.make(v), tower = Math.floor(i / 10), to = p.clone().add(V((tower % 2 ? 1 : -1) * Math.ceil(tower / 2) * .74, (i % 10) * CHIP_H, tower > 2 ? .74 : 0)); m.rotation.y = Math.random() * 6; m.scale.setScalar(1.08); m.position.copy(to); old.list.push(m); scene.add(m); if (from) { const a = from.clone().add(V(Math.random() * .3, .1, 0)); m.position.copy(a); m.visible = false; move(330, k => { m.visible = true; const e = inOut(k); m.position.lerpVectors(a, to, e); m.position.y += Math.sin(Math.PI * e) * .9; if (k === 1) sfx.chip(); }, j * 45); } }); n ? piles.set(id, old) : piles.delete(id); refresh(); return wait(from && !calm ? 330 + 45 * (want.length - same) : 0);
  };
  const sweep = (id, to, ms = 480, delay = 0) => { const q = piles.get(id); if (!q) return Promise.resolve(); piles.delete(id); return Promise.all(q.list.map((m, i) => { const a = m.position.clone(); return move(ms, k => { const e = inOut(k); m.position.set(mix(a.x, to.x, e), mix(a.y, to.y + (i % 5) * CHIP_H * .4, e) + Math.sin(e * Math.PI) * .35, mix(a.z, to.z, e)); if (k === 1) { scene.remove(m); if (!i) sfx.chips(); } }, delay + i * 14); })); };
  const wallet = i => place(i, 0, .7, 3.6), shape = () => layout.map(p => p.hands.map(h => h.c.length)); let layout = [];
  const burst = (n, p) => { if (calm) return; const g = new T.BoxGeometry(.13, .02, .2), m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: .3, metalness: .6 }), n), o = new T.Object3D(), c = new T.Color(), bits = Array.from({ length: n }, (_, i) => { m.setColorAt(i, c.set(['#f0c777', '#fff3d6', '#d8485f', '#d2a357'][i % 4])); const a = Math.random() * TAU, s = .6 + Math.random() * 3.6; return { x: Math.cos(a) * s, z: Math.sin(a) * s, y: 5 + Math.random() * 5, r: 3 + Math.random() * 9 }; }); m.castShadow = true; m.frustumCulled = false; scene.add(m); move(2400, k => { const t = k * 2.4; bits.forEach((b, i) => { o.position.set(p.x + b.x * t, p.y + .3 + b.y * t - 5.2 * t * t, p.z + b.z * t); o.rotation.set(b.r * t, b.r, b.r * t * .7); o.scale.setScalar(k > .8 ? (1 - k) / .2 : 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }).then(() => { scene.remove(m); g.dispose(); m.material.dispose(); m.dispose(); }); };

  const stage = {
    after: null, get calm() { return calm; },
    seats(n) { if (n === seats) return; seats = n; size = n <= 2 ? 1.42 : n === 3 ? 1.36 : n === 4 ? 1.28 : 1.2; for (const c of [...spots.children]) spots.remove(c); for (let i = 0; i < n; i++) { const r = new T.Mesh(new T.PlaneGeometry(1.16 * size, 1.16 * size), ringMat); r.rotation.x = -Math.PI / 2; r.position.copy(betAt(i, 0, 1)); r.receiveShadow = true; spots.add(r); } WIDE.halfX = Math.max(5.6, Math.sin(angle(n - 1)) * R + 1.75); refresh(); },
    async wide(ms) { halo.visible = false; drift = false; bot.look(0); await fly({ ...WIDE, turn: 0 }, ms); },
    lobby() { drift = true; ++flight; Object.assign(view, { x: 0, z: 0, halfX: 5.8, near: 2.6, far: -4.6, tilt: 1.0, head: 6.2 }); refresh(); },
    async focus(i, h, n, count) {                // look closer at the hand whose turn it is, keeping the dealer's cards in view
      const a = place(i, 0, 0, 0), c = cardAt(i, h, n, (count - 1) / 2, count); halo.visible = true; halo.scale.set((1 + (count - 1) * .4) * size * small(n) * 1.72, 1.4 * size * small(n) * 1.62, 1); halo.position.copy(c.p); halo.position.y = .008; halo.rotation.set(-Math.PI / 2, turnOf(i), 0); bot.look(a.x / 9, .5); refresh();
      await fly({ x: a.x * .56, z: 1, halfX: Math.abs(a.x * .44) + 3.9, near: a.z + 1.42 * size + .8, far: -3.4, tilt: .64, head: 1.1, turn: 0 }, 750);
    },
    unfocus() { halo.visible = false; refresh(); },
    async sync(G, quick) {                       // put everything where the state says, with no ceremony
      for (const m of table.values()) scene.remove(m); table.clear(); for (const q of piles.values()) q.list.forEach(m => scene.remove(m)); piles.clear(); stage.seats(G.players.length); layout = G.players;
      G.players.forEach((p, i) => { p.hands.forEach((h, k) => { h.c.forEach((c, j) => { const m = cards.make(c); m.rotation.order = 'YXZ'; set(m, cardAt(i, k, p.hands.length, j, h.c.length)); table.set(`${i}.${k}.${j}`, m); scene.add(m); }); if (h.res !== 'bust' && !p.paid) buildPile(`b${i}.${k}`, h.bet, betAt(i, k, p.hands.length)); }); if (!p.hands.length && p.bet) buildPile(`b${i}.0`, p.bet, betAt(i, 0, 1)); });
      if (G.phase === 'insure' || G.phase === 'peek') G.players.forEach((p, i) => { if (p.ins) buildPile(`i${i}`, p.ins, insAt(i)); });
      G.dealer.c.forEach((c, k) => { const m = cards.make(c); m.down = k === 1 && !G.dealer.open; m.rotation.order = 'YXZ'; set(m, dealAt(k, G.dealer.c.length)); table.set('d' + k, m); scene.add(m); }); thick(Math.min(230, 312 - G.shoe.length)); refresh();
    },
    async card(i, h, k, c, G) { layout = G.players; const p = G.players[i], n = p.hands.length, count = p.hands[h].c.length, soon = Math.max(count, G.phase === 'deal' ? 2 : 0); for (let j = 0; j < k; j++) { const m = table.get(`${i}.${h}.${j}`), t = cardAt(i, h, n, j, soon); if (m && m.position.distanceTo(t.p) > .02) { await 0; slide(m, t, 260); } } await tableCard(`${i}.${h}.${k}`, c, cardAt(i, h, n, k, soon)); if (G.phase !== 'deal') { await wait(200); rest(1); } },
    async dealer(k, c, down, count) { const n = Math.max(2, count); for (let j = 0; j < k; j++) { const m = table.get('d' + j), t = dealAt(j, n); if (m && m.position.distanceTo(t.p) > .02) slide(m, t, 260); } await tableCard('d' + k, c, dealAt(k, n), down); if (k > 0) { await wait(190); rest(1); } },
    async reveal() { const m = table.get('d1'); if (!m?.down) return; m.down = false; const p = m.position.clone(); await reach(-1, V(p.x - .7, .55, p.z - .75), 380, .3); reach(-1, V(p.x - 1.3, .95, p.z - .7), 260, .1); sfx.flip(); await move(420, t => { const e = inOut(t); m.rotation.z = Math.PI * (1 - e); m.position.y = p.y + Math.sin(e * Math.PI) * .85; }); rest(-1); refresh(); },
    async peek() { const m = table.get('d1'); if (!m) return; const p = m.position.clone(); bot.look(.1, .95); await reach(-1, V(p.x - .8, .5, p.z - .7), 360, .3); await move(520, t => { const e = Math.sin(Math.PI * t); m.rotation.x = -e * .5; m.position.y = p.y + e * .34; }); m.position.copy(p); m.rotation.x = 0; rest(-1); bot.look(0); },
    bet(i, n, hold) { return buildPile(`b${i}.0`, n, betAt(i, 0, 1), hold ? null : wallet(i)); },
    pile(i, h, n, hands) { return buildPile(`b${i}.${h}`, n, betAt(i, h, hands), wallet(i)); },
    insure(i, n) { return buildPile(`i${i}`, n, insAt(i), wallet(i)); }, 
    insured(i, won) { return sweep(`i${i}`, won ? wallet(i) : TRAY); },
    async split(i, h, G) {                       // the second card moves out to start its own hand, and later hands shuffle along
      layout = G.players; const p = G.players[i], n = p.hands.length, jobs = []; for (let k = n - 1; k > h + 1; k--) { for (let j = 0; table.has(`${i}.${k - 1}.${j}`); j++) { table.set(`${i}.${k}.${j}`, table.get(`${i}.${k - 1}.${j}`)); table.delete(`${i}.${k - 1}.${j}`); } const b = piles.get(`b${i}.${k - 1}`); if (b) piles.set(`b${i}.${k}`, b); piles.delete(`b${i}.${k - 1}`); }
      table.set(`${i}.${h + 1}.0`, table.get(`${i}.${h}.1`)); table.delete(`${i}.${h}.1`); p.hands.forEach((hh, k) => { for (let j = 0; table.has(`${i}.${k}.${j}`); j++) jobs.push(slide(table.get(`${i}.${k}.${j}`), cardAt(i, k, n, j, hh.c.length), 420, .25)); const b = piles.get(`b${i}.${k}`); if (b) { const to = betAt(i, k, n), dx = to.clone().sub(b.p); b.p = to; for (const m of b.list) { const a = m.position.clone(); jobs.push(move(420, t => m.position.copy(a).addScaledVector(dx, inOut(t)))); } } }); sfx.card(); await Promise.all(jobs); await buildPile(`b${i}.${h + 1}`, p.hands[h + 1].bet, betAt(i, h + 1, n), wallet(i));
    },
    async lose(i, h) { reach(sideOf(betAt(i, 0, 1)), V(betAt(i, 0, 1).x * .5, .6, -1), 260, .3).then(() => rest(sideOf(betAt(i, 0, 1)))); await sweep(`b${i}.${h}`, TRAY, 520, 160); },
    async push(i, h) { await sweep(`b${i}.${h}`, wallet(i), 520); },
    async pay(i, h, hands, n) { const at = betAt(i, h, hands), s = sideOf(at), to = at.clone().add(V(.5 * Math.cos(turnOf(i)) * size + .3, 0, -.3)); reach(s, V(s * 1.4, .55, TRAY.z + .6), 200, .2, .6); await buildPile(`w${i}.${h}`, n, to, TRAY); rest(s); await wait(calm ? 200 : 380); sweep(`w${i}.${h}`, wallet(i), 520); await sweep(`b${i}.${h}`, wallet(i), 520); },
    async clear() {                              // cards go to the discard tray
      const all = [...table.values()]; table.clear(); halo.visible = false; if (!all.length) return; const to = bin.localToWorld(V(0, .3 + used * .0065, 0)); reach(-1, V(-1.5, .6, .2), 260, .3).then(() => reach(-1, V(-4.3, .8, -2), 420, .2)).then(() => rest(-1)); sfx.sweep();
      await Promise.all(all.map((m, i) => { const a = m.position.clone(), r = m.rotation.y, z0 = m.rotation.z, s = m.scale.x; return move(460, t => { const e = inOut(t); m.position.lerpVectors(a, to, e); m.position.y += Math.sin(e * Math.PI) * .5; m.rotation.y = mix(r, .4, e); m.rotation.z = mix(z0, Math.PI, e); m.scale.setScalar(mix(s, 1, e)); if (t === 1) scene.remove(m); }, i * 26); })); thick(Math.min(230, used + all.length)); refresh();
    },
    async shuffle() { sfx.shuffle(); reach(-1, V(-4.3, .9, -2.2), 400); await reach(1, V(4.3, .9, -2.2), 400); thick(0); for (let k = 0; k < 3; k++) await Promise.all([1, -1].map(s => reach(s, V(s * (k % 2 ? 1.5 : .6), .6, -1.6), 240, .3))); rest(1); rest(-1); },
    look: (i, y) => i == null ? bot.look(0) : bot.look(place(i, 0, 0, 0).x / 9, y ?? .4), face: bot.face, burst: (i, n = 90) => burst(n, i == null ? V(0, 0, .5) : place(i, 0, 0, 0)),
    point(i, h, n, count) { const c = cardAt(i, h, n, (count - 1) / 2, count), v = place(i, column(h, n), 0, -.35 - 1.02 * size * small(n) - (count - 1) * .1 * size * small(n)); return pixel(v.x, .02, v.z); }, dealerPoint(count) { const a = dealAt(Math.max(0, count - 1), Math.max(2, count)); return pixel(a.p.x + .78, .02, DEALER.z + .5); }, tag(i) { const v = place(i, 0, 0, 1.42 * size + .72); return pixel(v.x, 0, v.z); },
    cardSize: () => { const a = pixel(0, 0, 3), b = pixel(1, 0, 3); return b.x - a.x; }, settled: () => Promise.all([...table.values()].map(m => m.flying)),
  };
  const pixel = (x, y, z) => { const v = V(x, y, z).project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
  thick(0); resize(); requestAnimationFrame(tick); return stage;
}
