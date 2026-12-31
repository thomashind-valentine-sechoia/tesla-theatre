// The 3D table. Nothing here knows the rules: it is told which cards and chips go where.
import * as T from '../verba/vendor/three.js';
import { studio, softShadow } from '../verba/materials.js';
import { cardKit, chipKit, CARD_T, CHIP_H } from '../blackjack/cards3d.js';
import { BACK } from '../blackjack/cards.js';
import * as sfx from './sound.js';

export const face = c => [3, 2, 1, 0][c & 3] * 13 + ((c >> 2) + 1) % 13;       // from this game's card numbers to the card sheet's
const VALUES = [5, 25, 100, 500, 1000, 5000], A = 8.9, B = 4.75, POW = 2.7;
const TL = [-4.35, -3.05], TR = [4.35, -3.05], RR = [6.6, .3], BR = [4.35, 3.15], BL = [-4.35, 3.15], LL = [-6.6, .3], TC = [0, -3.05];
const LAYOUT = { 0: [], 1: [BL], 2: [LL, RR], 3: [TC, BR, BL], 4: [TL, TR, BR, BL], 5: [TC, RR, BR, BL, LL], 6: [TL, TR, RR, BR, BL, LL] };      // clockwise, the way cards are dealt
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (url, color) => new Promise((done, fail) => new T.TextureLoader().load(new URL(url, import.meta.url).href, t => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; done(t); }, undefined, fail));

export function split(n, plenty) {                 // chips for an amount, small ones first. plenty: break big chips up so a stack looks like a stack
  const out = [];
  VALUES.forEach((v, k) => { const next = VALUES[k + 1]; let c = next ? n % next / v : n / v; if (next && plenty && n - c * v >= next * 2) c += next / v; c = Math.floor(c); if (c) out.push([v, c]); n -= c * v; });
  return out.reverse();
}

// ---- The table's outline, and shapes swept around it ----
const PATH = (() => {
  const raw = Array.from({ length: 1441 }, (_, i) => { const a = i / 1440 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / POW) * A, Math.sign(s) * Math.abs(s) ** (2 / POW) * B]; });
  const at = [0]; for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const total = at.at(-1), N = 240, out = []; let k = 0;
  for (let i = 0; i <= N; i++) { const d = i / N * total; while (k < raw.length - 2 && at[k + 1] < d) k++; const t = Math.min(1, (d - at[k]) / (at[k + 1] - at[k] || 1)); out.push({ x: raw[k][0] + (raw[k + 1][0] - raw[k][0]) * t, z: raw[k][1] + (raw[k + 1][1] - raw[k][1]) * t, d }); }
  for (let i = 0; i <= N; i++) { const p = out[i ? i - 1 : N - 1], q = out[i < N ? i + 1 : 1], l = Math.hypot(q.x - p.x, q.z - p.z); out[i].nx = (q.z - p.z) / l; out[i].nz = -(q.x - p.x) / l; }
  return out;
})();
function sweep(profile, mat, scale = 1) {
  const P = [], N = [], U = [], I = [], n = profile.length, along = [0]; for (let j = 1; j < n; j++) along.push(along[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  for (const p of PATH) profile.forEach(([o, y], j) => {
    const a = profile[Math.max(0, j - 1)], b = profile[Math.min(n - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, out = -(b[1] - a[1]) / l, up = (b[0] - a[0]) / l;
    P.push(p.x + p.nx * o, y, p.z + p.nz * o); N.push(p.nx * out, up, p.nz * out); U.push(p.d * scale, along[j] * scale);
  });
  for (let i = 0; i < PATH.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); for (const [k, s, a] of [['position', 3, P], ['normal', 3, N], ['uv', 2, U]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); g.setIndex(I);
  const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function top(inset, y, mat) {                      // a flat lid in the shape of the table
  const P = [0, y, 0], N = [0, 1, 0], U = [.5, .5], I = [], w = A * 2, d = B * 2;
  for (const p of PATH) { const x = p.x + p.nx * inset, z = p.z + p.nz * inset; P.push(x, y, z); N.push(0, 1, 0); U.push(x / w + .5, .5 - z / d); }
  for (let i = 1; i < PATH.length; i++) I.push(0, i + 1, i);
  const g = new T.BufferGeometry(); for (const [k, s, a] of [['position', 3, P], ['normal', 3, N], ['uv', 2, U]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); g.setIndex(I);
  const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
const canvas2 = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; };
const grain = (s, lo, hi, soft) => canvas2(s, s, k => {
  const d = k.createImageData(s, s); for (let i = 0; i < d.data.length; i += 4) { const v = lo + Math.random() * (hi - lo); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } k.putImageData(d, 0, 0);
  if (soft) { k.filter = `blur(${soft}px)`; k.drawImage(k.canvas, 0, 0); }
});

export async function makeStage(canvas, clear) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = T.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 160);
  const [walnut, stone, kit] = await Promise.all([load('../verba/art/walnut.jpg', 1), load('../verba/art/stone.jpg', 1), cardKit({ anisotropy: gl.capabilities.getMaxAnisotropy() })]), chipk = chipKit();
  walnut.repeat.set(.22, .22); stone.repeat.set(7, 7);
  scene.environment = studio(gl); scene.background = new T.Color('#0a0b0d'); scene.environmentIntensity = 1;
  const key = new T.SpotLight('#ffedd2', 1.9, 0, .56, .9, 0), rim = new T.DirectionalLight('#b9d0ff', .3);
  key.position.set(-7, 24, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.normalBias = .02; Object.assign(key.shadow.camera, { near: 12, far: 46 });
  rim.position.set(14, 9, 8); scene.add(key, key.target, rim);

  // ---- Felt, walnut, brass and a padded leather rail ----
  const cloth = canvas2(2048, 1093, (k, w, h) => {
    k.fillStyle = '#0f5a43'; k.fillRect(0, 0, w, h);
    const g = k.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .52); g.addColorStop(0, '#1c7d5e'); g.addColorStop(.62, '#115e47'); g.addColorStop(1, '#083a2c'); k.fillStyle = g; k.fillRect(0, 0, w, h);
    const line = (inset, width, color) => { k.beginPath(); PATH.forEach((p, i) => { const x = (p.x - p.nx * inset) / A / 2 * w + w / 2, y = (p.z - p.nz * inset) / B / 2 * h + h / 2; i ? k.lineTo(x, y) : k.moveTo(x, y); }); k.lineWidth = width; k.strokeStyle = color; k.stroke(); };
    line(.3, 5, '#e2bd6d99'); line(.42, 1.6, '#e2bd6d80');
    for (let i = 0; i < 90000; i++) { k.fillStyle = Math.random() < .5 ? '#ffffff0a' : '#0000000f'; k.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1); }
  }); cloth.colorSpace = T.SRGBColorSpace;
  const nap = grain(256, 60, 255, .6); nap.wrapS = nap.wrapT = T.RepeatWrapping; nap.repeat.set(34, 18);
  const hide = grain(512, 0, 255, 2.2); hide.wrapS = hide.wrapT = T.RepeatWrapping; hide.repeat.set(1, 1);
  const m = {
    felt: new T.MeshStandardMaterial({ map: cloth, bumpMap: nap, bumpScale: .5, roughness: .97, envMapIntensity: .35 }),
    wood: new T.MeshPhysicalMaterial({ map: walnut, bumpMap: walnut, bumpScale: .4, color: '#c79b84', roughness: .4, clearcoat: .7, clearcoatRoughness: .16 }),
    brass: new T.MeshStandardMaterial({ color: '#d2a357', metalness: 1, roughness: .25 }),
    leather: new T.MeshPhysicalMaterial({ color: '#4a2a1e', bumpMap: hide, bumpScale: 1.4, roughness: .52, clearcoat: .25, clearcoatRoughness: .45 }),
    dark: new T.MeshStandardMaterial({ color: '#0d0b0a', roughness: .8 }),
  };
  const bead = (o, y, r) => sweep(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return [o + Math.cos(a) * r, y + Math.sin(a) * r]; }), m.brass);
  const pad = Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (1.04 - i / 20 * 1.22); return [1.1 + Math.cos(a) * .52, .07 + Math.sin(a) * .36]; });
  const floor = new T.Mesh(new T.PlaneGeometry(130, 130), new T.MeshStandardMaterial({ map: stone, roughness: .55, color: '#8b8b92' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -3; floor.receiveShadow = true;
  const under = softShadow(30, 21, .2, .9); under.position.y = -2.98;
  scene.add(floor, under, top(.04, 0, m.felt), sweep([[0, -.05], [0, .035], [.03, .055], [.55, .055], [.58, .03]], m.wood), bead(.01, .045, .035), bead(.56, .05, .03), sweep(pad, m.leather, .5), sweep([[1.56, -.1], [1.5, -.5], [.8, -.9]], m.dark));

  // Five outlines on the felt show where the shared cards go
  const BOARD = 1.22, GAP = 1.36, BZ = -.12, slotMap = canvas2(200, 280, k => { k.strokeStyle = '#e2bd6d'; k.lineWidth = 5; k.beginPath(); k.roundRect(6, 6, 188, 268, 18); k.stroke(); });
  const slots = new T.Group(), slotMat = new T.MeshBasicMaterial({ map: slotMap, transparent: true, opacity: .34, depthWrite: false });
  for (let i = 0; i < 5; i++) { const s = new T.Mesh(new T.PlaneGeometry(BOARD, BOARD * 1.4), slotMat); s.rotation.x = -Math.PI / 2; s.position.set((i - 2) * GAP, .004, BZ); slots.add(s); } scene.add(slots);

  // A soft pool of light under whoever is playing
  const glow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: canvas2(256, 256, k => { const g = k.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, 'rgba(255,206,110,.5)'); g.addColorStop(.6, 'rgba(255,200,100,.2)'); g.addColorStop(1, 'rgba(255,200,100,0)'); k.fillStyle = g; k.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = .006; glow.scale.set(5.6, 3, 1); glow.visible = false; scene.add(glow);

  // The dealer button
  const puck = new T.Group(); { const d = new T.Mesh(new T.CylinderGeometry(.33, .33, .1, 48), new T.MeshPhysicalMaterial({ color: '#f7ecd2', roughness: .35, clearcoat: .5 })); d.position.y = .05; d.castShadow = d.receiveShadow = true;
    const l = new T.Mesh(new T.PlaneGeometry(.58, .58), new T.MeshBasicMaterial({ transparent: true, map: canvas2(256, 256, k => { k.strokeStyle = k.fillStyle = '#5b1420'; k.lineWidth = 9; k.beginPath(); k.arc(128, 128, 112, 0, 7); k.stroke(); k.font = '700 58px Figtree, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('DEAL', 128, 132); }) })); l.material.map.colorSpace = T.SRGBColorSpace; l.rotation.x = -Math.PI / 2; l.position.y = .103; puck.add(d, l); puck.visible = false; scene.add(puck); }

  // ---- Where things sit ----
  let n = 0, seats = [];
  const side = s => Math.abs(s[1]) < 1, sgn = s => Math.sign(s[0]) || 1;
  const chipAt = s => side(s) ? [s[0] + sgn(s) * .35, 1.75] : s[0] ? [sgn(s) * 1.4, s[1] * (s[1] < 0 ? 1.02 : .98)] : [2.9, s[1] * .95];
  const betAt = s => side(s) ? [s[0] - sgn(s) * 2.4, .1] : [s[0] * .92, s[1] < 0 ? -1.55 : 1.78], potAt = [0, 1.42];
  const buttonAt = s => side(s) ? [s[0] - sgn(s) * 1.5, 1.55] : s[0] ? [sgn(s) * 2.6, s[1] < 0 ? -1.65 : 1.85] : [-1.7, -1.7];
  const size = total => total <= 2 ? 1.28 : total <= 4 ? 1.12 : 1.04, cardAt = (i, k, total) => { const s = seats[i], gap = total <= 2 ? 1.34 : Math.min(.84, 2.6 / (total - 1)); return { x: s[0] + (k - (total - 1) / 2) * gap, y: CARD_T / 2 + .004 + k * CARD_T * 1.5, z: s[1] }; };
  const boardAt = k => ({ x: (k - 2) * GAP, y: CARD_T, z: BZ }), AWAY = { x: 0, y: 2.6, z: -11 };

  // ---- Camera: aim at a point and stand back far enough to keep the wanted area clear of the panels ----
  const REST = { x: 0, z: .1, half: 9.6, near: 5.6, far: 5.9, tilt: .5, turn: 0 }, view = { ...REST, half: 7, tilt: .85 }, v3 = new T.Vector3();
  const aim = () => {
    const W = innerWidth, H = innerHeight, c = clear(), w = Math.max(80, W - c.left - c.right), h = Math.max(80, H - c.top - c.bottom);
    cam.aspect = W / H; cam.setViewOffset(W, H, (c.right - c.left) / 2, (c.bottom - c.top) / 2, W, H); let lo = 5, hi = 90;
    for (let i = 0; i < 16; i++) {
      const d = (lo + hi) / 2, up = Math.cos(view.tilt) * d, out = Math.sin(view.tilt) * d; cam.position.set(view.x + Math.sin(view.turn) * out, up, view.z + Math.cos(view.turn) * out); cam.lookAt(view.x, 0, view.z); cam.updateMatrixWorld(); let fits = true;
      for (const [x, z] of [[view.half, view.z], [-view.half, view.z], [view.half * .6, view.near], [-view.half * .6, view.near], [view.half * .6, -view.far], [-view.half * .6, -view.far]]) { v3.set(view.x + x, 0, z).applyMatrix4(cam.matrixWorldInverse); const f = H / 2 / Math.tan(cam.fov * Math.PI / 360) / -v3.z; if (v3.z > -1 || Math.abs(v3.x * f) > w / 2 || Math.abs(v3.y * f) > h / 2) fits = false; }
      if (fits) hi = d; else lo = d;
    }
  };
  // ---- Drawing happens only while something moves, to spare the car's processor ----
  const moves = new Set(); let dirty = true, fresh = true, drift = false, slow = 0, prev = 0, speed = 1, moved = () => {};
  const move = (ms, fn, delay = 0) => calm ? (fn(1), dirty = fresh = true, Promise.resolve()) : new Promise(done => moves.add({ at: performance.now() + delay * speed, ms: ms * speed, fn, done }));
  const frame = now => {
    requestAnimationFrame(frame);
    for (const q of moves) { if (now < q.at) continue; const t = Math.min(1, (now - q.at) / q.ms); q.fn(t); dirty = fresh = true; if (t === 1) { moves.delete(q); q.done(); } }
    if (drift && !calm) { view.turn = Math.sin(now / 9000) * .2; dirty = true; }
    if (!dirty || document.hidden) { prev = 0; return; }
    if (prev && now - prev > 45) { if (++slow > 25 && ratio > .8) { ratio *= .75; slow = 0; gl.setPixelRatio(ratio); } } else slow = Math.max(0, slow - 1);
    prev = now; aim(); gl.shadowMap.needsUpdate = fresh; fresh = false; dirty = moves.size > 0; gl.render(scene, cam); moved();
  };
  const refresh = () => { fresh = dirty = true; }, resize = () => { gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); refresh(); };
  addEventListener('resize', resize); resize(); canvas.addEventListener('webglcontextrestored', refresh); requestAnimationFrame(frame);
  const fly = (to, ms) => { const from = { ...view }; return move(ms, t => { const e = inOut(t); for (const k in to) view[k] = from[k] + (to[k] - from[k]) * e; }); };

  // ---- Cards ----
  let hands = [], board = [], loose = new Set();
  Object.assign(kit.material, { clearcoat: .06, roughness: .62, envMapIntensity: .45 });          // less shine, so faces read clearly from the back seats
  const dim = kit.material.clone(); dim.color.set('#59564f');
  const card = c => { const q = kit.make(c === null ? BACK : face(c)); scene.add(q); return q; };
  const slide = (q, to, ms, { delay = 0, lift = .9, spin = 0, flip = null, sound } = {}) => {
    let a = null, rz, ry; return move(ms, t => { if (!a) { a = q.position.clone(); rz = q.rotation.z; ry = q.rotation.y; q.visible = true; sound?.(); } const e = ease(t); q.position.set(a.x + (to.x - a.x) * e, a.y + (to.y - a.y) * e + Math.sin(Math.PI * e) * lift, a.z + (to.z - a.z) * e); q.rotation.y = ry + (spin - ry) * e; if (flip !== null) q.rotation.z = rz + (flip - rz) * inOut(t); }, delay);
  };
  const turnUp = (q, c, delay = 0) => { let done = false; const y = q.position.y; if (c !== null) kit.show(q, face(c)); return move(430, t => { if (!done) { done = true; sfx.turn(); } const e = inOut(t); q.rotation.z = Math.PI * (1 - e); q.position.y = y + Math.sin(Math.PI * e) * .62; }, delay); };
  const fit = i => hands[i].forEach(q => q.scale.set(size(hands[i].length), 1, size(hands[i].length)));
  const fan = (i, ms = 220) => (fit(i), hands[i]).map((q, k) => slide(q, cardAt(i, k, hands[i].length), ms, { lift: .05 }));
  const discard = q => slide(q, AWAY, 420, { lift: .5, spin: (Math.random() - .5) * 5, flip: Math.PI }).then(() => { scene.remove(q); refresh(); });
  const drop = q => scene.remove(q);

  // ---- Chips ----
  const piles = new Map(), HEX = [[0, 0], [.74, 0], [-.74, 0], [.37, .64], [-.37, .64], [1.11, .64]], o3 = new T.Object3D();
  const build = (n, plenty) => {
    const g = new T.Group(); let col = 0;
    for (const [v, c] of split(n, plenty)) { const q = new T.InstancedMesh(chipk.geometry, chipk.material(v), c), [x, z] = HEX[col++ % HEX.length]; for (let k = 0; k < c; k++) { o3.position.set(x + (Math.random() - .5) * .035, k * CHIP_H, z + (Math.random() - .5) * .035); o3.rotation.y = Math.random() * 6; o3.updateMatrix(); q.setMatrixAt(k, o3.matrix); } q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); }
    return g;
  };
  const wipe = g => { scene.remove(g); g.children.forEach(q => q.dispose()); };
  const pile = (id, n, [x, z], plenty) => { const old = piles.get(id); if (old?.n === n) return; if (old) wipe(old.g); piles.delete(id); if (n > 0) { const g = build(n, plenty); g.position.set(x, .004, z); scene.add(g); piles.set(id, { n, g }); } refresh(); };
  const send = (n, from, to, ms = 380, delay = 0) => { if (n <= 0) return Promise.resolve(); const g = build(n); g.position.set(from[0], .004, from[1]); g.visible = false; scene.add(g); return move(ms, t => { g.visible = true; const e = ease(t); g.position.set(from[0] + (to[0] - from[0]) * e, .004 + Math.sin(Math.PI * e) * .35, from[1] + (to[1] - from[1]) * e); }, delay).then(() => { wipe(g); sfx.chips(split(n).reduce((a, x) => a + x[1], 0)); }); };
  const burst = (x, z, count = 90) => {           // a shower of chips for the end of a game
    if (calm) return; for (const v of [25, 100, 500, 1000]) { const q = new T.InstancedMesh(chipk.geometry, chipk.material(v), count / 4 | 0), bits = Array.from({ length: q.count }, () => { const a = Math.random() * 6.3, s = 1 + Math.random() * 5; return [Math.cos(a) * s, 8 + Math.random() * 7, Math.sin(a) * s, Math.random() * 9]; }); q.castShadow = true; q.frustumCulled = false; scene.add(q);
      move(2400, k => { const t = k * 2.4; bits.forEach(([a, b, c, r], i) => { o3.position.set(x + a * t, .5 + b * t - 8 * t * t, z + c * t); o3.rotation.set(r * t, r, r * t * .6); o3.scale.setScalar(k > .85 ? (1 - k) / .15 : 1); o3.updateMatrix(); q.setMatrixAt(i, o3.matrix); }); q.instanceMatrix.needsUpdate = true; o3.rotation.set(0, 0, 0); o3.scale.setScalar(1); }).then(() => { scene.remove(q); q.dispose(); refresh(); }); }
  };

  const api = {
    set onmove(f) { moved = f; }, pace(k) { speed = k; },
    seats(count) { if (count === n) return; n = count; seats = LAYOUT[n]; api.clear(true); },
    chips(list) { list.forEach((v, i) => pile('s' + i, v, chipAt(seats[i]), true)); }, bets(list) { list.forEach((v, i) => pile('b' + i, v, betAt(seats[i]))); }, pot(v) { pile('pot', v, potAt, true); },
    clear(all) { hands.flat().forEach(drop); board.forEach(drop); loose.forEach(drop); hands = seats.map(() => []); board = []; loose.clear(); if (all) { piles.forEach(p => wipe(p.g)); piles.clear(); puck.visible = glow.visible = false; } refresh(); },
    async tidy() { const all = [...hands.flat(), ...board]; hands = seats.map(() => []); board = []; if (all.length) sfx.muck(); await Promise.all(all.map((q, i) => { q.material = kit.material; return wait(i * 12).then(() => discard(q)); })); },
    button(i) { const [x, z] = buttonAt(seats[i]), a = puck.position.clone(), first = !puck.visible; puck.visible = true; if (first) { puck.position.set(x, .004, z); return refresh(); } return move(520, t => { const e = inOut(t); puck.position.set(a.x + (x - a.x) * e, .004 + Math.sin(Math.PI * e) * .3, a.z + (z - a.z) * e); }); },
    turn(i) { glow.visible = i >= 0; if (i >= 0) { glow.position.x = seats[i][0]; glow.position.z = seats[i][1]; } refresh(); },
    slots(on) { slots.visible = on; refresh(); },
    async deal(list) {                             // [{i, c, up}], c is null for a card the car must not show
      const jobs = [], done = []; list.forEach((x, k) => { const q = card(x.up ? x.c : null); q.visible = false; q.position.set(AWAY.x, AWAY.y, AWAY.z); q.rotation.set(0, (Math.random() - .5) * 4, Math.PI); hands[x.i].push(q); jobs.push([x, q, hands[x.i].length - 1, k]); });
      hands.forEach((_, i) => fit(i));
      for (const h of hands.keys()) if (hands[h].length && list.some(x => x.i === h)) hands[h].forEach((q, k) => { if (!jobs.some(j => j[1] === q)) done.push(slide(q, cardAt(h, k, hands[h].length), 260, { lift: .05 })); });
      for (const [x, q, at, k] of jobs) done.push(slide(q, cardAt(x.i, at, hands[x.i].length), 400, { delay: k * 105, spin: (Math.random() - .5) * .05, flip: x.up ? 0 : null, sound: sfx.flick }));
      await Promise.all(done);
    },
    async board(cards, quiet) {
      const news = cards.map((c, k) => { const q = card(c); q.scale.set(BOARD, 1, BOARD); q.rotation.z = Math.PI; q.position.set(AWAY.x, AWAY.y, AWAY.z); board.push(q); return slide(q, boardAt(board.length - 1), 420, { delay: k * 110, sound: sfx.flick }).then(() => q); });
      const qs = await Promise.all(news); if (quiet) { sfx.thud(); await wait(900 * speed); } await wait(120 * speed); await Promise.all(qs.map((q, k) => turnUp(q, cards[k], k * 130)));
    },
    async reveal(i, cards, delay = 0) { const jobs = hands[i].map((q, k) => Math.abs(q.rotation.z) > 1 && cards[k] !== null ? turnUp(q, cards[k], delay + k * 70) : null); await Promise.all(jobs); },
    fold(i) { const all = hands[i]; hands[i] = []; sfx.muck(); return Promise.all(all.map(discard)); },
    async swap(i, at) { const old = at.map(k => hands[i][k]); if (!at.length) return; sfx.muck(); await Promise.all(old.map(discard)); await Promise.all(at.map((k, j) => { const q = card(null); q.rotation.z = Math.PI; q.position.set(AWAY.x, AWAY.y, AWAY.z); hands[i][k] = q; fit(i); return slide(q, cardAt(i, k, hands[i].length), 400, { delay: j * 110, sound: sfx.flick }); })); },
    async toss(i, at) { const old = at.map(k => hands[i][k]); hands[i] = hands[i].filter((_, k) => !at.includes(k)); sfx.muck(); await Promise.all([...old.map(discard), ...fan(i)]); },
    bet: (i, n) => send(n, chipAt(seats[i]), betAt(seats[i])), toPot: list => Promise.all(list.map((n, i) => send(n, betAt(seats[i]), potAt, 420))), back: (i, n) => send(n, betAt(seats[i]), chipAt(seats[i])),
    win: list => Promise.all(list.map(({ i, n }, k) => send(n, potAt, chipAt(seats[i]), 620, k * 140))),
    best(own, shared) {                            // lift the winning cards and dim the rest. own: [[seat, places]], shared: places on the table
      const lit = new Set([...own.flatMap(([i, at]) => at.map(k => hands[i][k])), ...shared.map(k => board[k])]);
      for (const q of [...hands.flat(), ...board]) { if (!q) continue; const up = lit.has(q), y = q.position.y; q.material = up ? kit.material : dim; if (up) move(300, t => { q.position.y = y + ease(t) * .26; }); q.lifted = up; } refresh();
    },
    plain() { for (const q of [...hands.flat(), ...board]) { q.material = kit.material; if (q.lifted) { q.lifted = false; const y = q.position.y; move(200, t => { q.position.y = y - .26 * ease(t); }); } } refresh(); },
    restore(s) {                                   // put everything straight back, after a reload
      api.clear(true); s.hands.forEach((h, i) => h.forEach((c, k) => { const q = card(c); q.rotation.z = c === null ? Math.PI : 0; const p = cardAt(i, k, h.length); q.position.set(p.x, p.y, p.z); hands[i].push(q); fit(i); })); s.board.forEach((c, k) => { const q = card(c); q.scale.set(BOARD, 1, BOARD); const p = boardAt(k); q.position.set(p.x, p.y, p.z); board.push(q); }); refresh();
    },
    lobby() { drift = true; n = -1; seats = LAYOUT[2]; api.clear(true); api.slots(false); hands = [[], []]; Object.assign(view, { x: 0, z: .4, half: 6.4, near: 3.6, far: 3.4, tilt: .82 });
      [50, 47, 42, 39, 34].forEach((c, k) => { const q = card(c); q.scale.set(1.5, 1, 1.5); q.position.set(AWAY.x, 3, AWAY.z); q.rotation.z = Math.PI; loose.add(q); slide(q, { x: (k - 2) * 1.22, y: .02 + k * .024, z: -.6 + Math.abs(k - 2) ** 2 * .1 }, 700, { delay: 300 + k * 130, spin: -(k - 2) * .13, flip: 0, sound: sfx.flick }); });
      [[2685, -4.4, 1.7], [1240, 3.9, 1.5], [6880, 5.2, -1.6], [385, -5.3, -1.3], [140, .5, 2.4]].forEach(([v, x, z], i) => pile('l' + i, v, [x, z], true)); refresh(); },
    async play(quick) { drift = false; loose.forEach(drop); loose.clear(); for (const [id, p] of piles) if (id[0] === 'l') { wipe(p.g); piles.delete(id); } if (quick) { Object.assign(view, REST); refresh(); } else await fly(REST, 1300); },
    close: on => fly(on ? { ...REST, half: 7.6, near: 4.6, far: 4.4, tilt: .46 } : REST, 900), burst, refresh, wait: ms => wait(ms * speed),
    at(what, i) { const s = seats[i]; if (!s && what !== 'pot') return { x: -999, y: -999 }; const p = what === 'pot' ? [potAt[0], 0, potAt[1] + .72] : what === 'bet' ? [betAt(s)[0], 0, betAt(s)[1] + (s[1] > 1 ? -1.0 : .5)] : side(s) ? [s[0], 0, s[1] - 1.0] : s[1] < 0 ? [s[0], 0, s[1] - 1.05] : [s[0], 0, s[1] + 1.05]; v3.set(...p).project(cam); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight }; },
  };
  return api;
}
