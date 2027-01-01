// The park itself: where everything stands, what can be climbed, and where nuts can lie or be hidden.
// The car screen, the rules and the phones' maps all read it from here, so they always agree.
export const HALF = 58, POND = { x: 4, z: 6, r: 10.5, isle: 3 };
const tau = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const roll = (x, z) => .8 * Math.sin(x * .06 + 1) * Math.cos(z * .05) + .45 * Math.sin(x * .11 - z * .09);
const LEVEL = roll(POND.x, POND.z); export const WATER = LEVEL - .35;
export function ground(x, z) {
  const d = Math.hypot(x - POND.x, z - POND.z), e = Math.max(Math.abs(x), Math.abs(z)); let h = roll(x, z); h += (LEVEL - h) * smooth(17, 11, d);
  h -= 1.7 * smooth(POND.r, POND.r - 3.2, d) * smooth(POND.isle - .2, POND.isle + 2, d); if (d < POND.isle + 1) h += .35 * smooth(POND.isle + 1, .5, d); return h + smooth(HALF + 1, HALF + 22, e) * 5;
}
export const PATHS = [[[-58, 12], [-36, 15], [-20, 20], [-9, 16]], [[17, 10], [30, 13], [44, 10], [58, 14]], [[2, 19], [4, 34], [0, 58]], [[2, -7], [0, -18], [3, -28]], [[-58, -22], [-34, -24], [-16, -26], [3, -27], [24, -25], [40, -27], [58, -26]], [[30, 13], [33, 24]], [[-30, -25], [-27, -4], [-31, 15]]];

const solids = [], trees = [], benches = [], tables = [], logs = [], bushes = [], rocks = [], beds = [], lamps = [], runs = [], extras = [], spots = [], perches = [], piles = [];
export const park = { solids, trees, benches, tables, logs, bushes, rocks, beds, lamps, runs, extras, spots, perches, piles };
const solid = s => { s.id = solids.length; s.climb ??= true; solids.push(s); return s; };
const post = (x, z, r, h, kind, more = {}) => { const y = ground(x, z); return solid({ t: 'c', x, z, r, y0: y - .5, y1: y + h, cap: r, kind, ...more }); };
const block = (x, z, hw, hd, h, yaw, kind, more = {}) => { const y = more.base ?? ground(x, z); return solid({ t: 'b', x, z, hw, hd, y0: y - .6, y1: y + h, yaw, c: Math.cos(yaw), s: Math.sin(yaw), pitch: 0, kind, ...more }); };
export const out = (b, lx, lz) => [b.x + lx * b.c + lz * b.s, b.z - lx * b.s + lz * b.c], into = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; };
// How high the top of something is at a point on it.
export function topAt(q, x, z) { if (q.t === 'c') return q.y1 + (q.cone ? q.cone * Math.max(0, 1 - Math.hypot(x - q.x, z - q.z) / q.r) : 0); if (!q.pitch) return q.y1; return q.y1 + q.pitch * (1 - Math.min(1, Math.abs(into(q, x, z)[1]) / q.hd)); }
const spot = (kind, x, y, z, nx, nz, safe, room, label) => spots.push({ kind, x, y, z, nx, nz, safe, room, label }), perch = (x, y, z, tier) => perches.push({ x, y, z, tier });

// ---- Trees ----
// kind, x, z, trunk radius, height of the fork, number of branches
const WOOD = [['oak', -43, -8, 1.0, 8.5, 4], ['beech', -36, 1, .75, 8, 3], ['oak', -48, 4, .9, 7.5, 4], ['pine', -52, -14, .65, 11, 4], ['birch', -39, -15, .45, 7.5, 2], ['maple', -33, -11, .65, 7, 3], ['pine', -45, 27, .7, 11.5, 4], ['oak', -36, 25, 1.05, 8.5, 4], ['beech', -50, 36, .8, 8, 3], ['maple', -40, 38, .7, 7, 3], ['birch', -30, 34, .45, 7.5, 2], ['oak', -47, 49, .95, 8, 4], ['pine', -34, 48, .65, 11, 4], ['birch', -53, 20, .42, 7, 2], ['beech', -22, 44, .8, 8, 3], ['maple', -22, 30, .65, 7, 3],
  ['oak', -18, 3, 1.1, 9, 5], ['maple', -14, -13, .7, 7, 3], ['birch', 13, -12, .45, 7.5, 2], ['oak', 24, -8, 1.0, 8.5, 4], ['beech', 21, 24, .8, 8, 3], ['maple', 42, -4, .7, 7.2, 3], ['oak', 51, 27, 1.0, 8.5, 4], ['pine', 46, 42, .7, 11, 4], ['birch', 34, 47, .45, 7.5, 2], ['maple', 17, 42, .7, 7, 3], ['beech', 54, 3, .75, 8, 3], ['oak', -10, 50, .95, 8, 4], ['maple', -9, 33, .65, 6.8, 3],
  ['maple', 4, 6, .6, 5.4, 3], ['apple', -42, -40, .5, 4.4, 3], ['apple', -12, -38, .5, 4.4, 3], ['apple', 12, -45, .5, 4.6, 3], ['birch', 55, -38, .45, 7, 2]];
const rnd = seeded(4711);
for (const [kind, x, z, r, h, n] of WOOD) {
  const y = ground(x, z), t = post(x, z, r, h, 'tree', { cap: r + .35, tree: trees.length }), a0 = rnd() * tau; t.limbs = [];
  for (let i = 0; i < n; i++) { const a = a0 + i * tau / n + (rnd() - .5) * .5, up = h * (.5 + .36 * (i / Math.max(1, n - 1))) + (rnd() - .5) * .3, len = r + 2.4 + r * 2 + rnd() * 1.3, rise = .5 + rnd() * .6; t.limbs.push({ a, y: y + up, len, rise, sx: Math.sin(a), sz: Math.cos(a), w: .2 + r * .14 }); }
  trees.push({ kind, x, z, y, r, h, s: t, a0 }); const isle = Math.hypot(x - POND.x, z - POND.z) < 3;
  for (const L of t.limbs) { perch(x + L.sx * (L.len - .5), L.y + L.rise + L.w + .12, z + L.sz * (L.len - .5), 2); perch(x + L.sx * L.len * .6, L.y + L.rise * .6 + L.w + .12, z + L.sz * L.len * .6, 2); }
  perch(x, y + h + .15, z, h > 7 || isle ? 3 : 2);
  const hole = (up, a, safe, label) => { const sx = Math.sin(a), sz = Math.cos(a); spot('hollow', x + sx * (r + .04), y + up, z + sz * (r + .04), sx, sz, safe, 6, label); }, gap = () => { let b = rnd() * tau, best = b, far = -1; for (let i = 0; i < 12; i++) { b = i / 12 * tau; const m = Math.min(...t.limbs.map(L => Math.abs(Math.atan2(Math.sin(L.a - b), Math.cos(L.a - b))))); if (m + rnd() * .2 > far) { far = m; best = b; } } return best; };
  const g = gap(); if (r > .6) hole(h * .8, g, isle ? 4 : 4, 'High hollow'); if (r > .6) hole(1.9 + rnd() * .6, g + Math.PI * (.6 + rnd() * .5), isle ? 4 : 3, 'Tree hollow');
  if (kind === 'birch' || kind === 'apple') spot('box', x + Math.sin(g) * (r + .25), y + h * .66, z + Math.cos(g) * (r + .25), Math.sin(g), Math.cos(g), kind === 'birch' ? 4 : 3, 5, 'Nest box');
}

// ---- Lamp posts, walls, fences and buildings ----
for (const [x, z] of [[-47, 16], [-28, 11], [-13, 21], [26, 9], [45, 14], [0, 27], [6, 44], [-2, -13], [-40, -20], [-20, -22], [14, -23], [34, -22], [50, -22], [-25, -10], [29, 20]]) { const s = post(x, z, .17, 6.3, 'lamp', { cap: .62 }); lamps.push(s); perch(x, s.y1 + .13, z, 3); }
const run = (kind, x1, z1, x2, z2, h, t) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 6)), yaw = -Math.atan2(z2 - z1, x2 - x1), R = { kind, h, t, bits: [] }; for (let i = 0; i < n; i++) { const k = (i + .5) / n, b = block(x1 + (x2 - x1) * k, z1 + (z2 - z1) * k, L / n / 2 + .02, t, h, yaw, kind); R.bits.push(b); if (i % 2 === 0) perch(b.x, b.y1 + .13, b.z, 2); } runs.push(R); return R; };
const nook = (b, along, side, safe) => { const [x, z] = out(b, along, side * (b.hd + .04)), [nx, nz] = [b.s * side, b.c * side]; spot('brick', x, b.y0 + .6 + 1.25, z, nx, nz, safe, 4, 'Gap in the wall'); };
const back = [run('brick', -56, -53, -2, -53, 3, .32), run('brick', 4, -53, 56, -53, 3, .32)], front = [run('brick', -52, -30, -36, -30, 2.1, .28), run('brick', -31, -30, -8, -30, 2.1, .28), run('brick', 8, -30, 24, -30, 2.1, .28)];
nook(back[0].bits[1], 1, 1, 3); nook(back[0].bits[5], -1, 1, 3); nook(back[1].bits[3], 1, 1, 3); nook(front[0].bits[1], 0, -1, 3); nook(front[1].bits[1], 1, 1, 2); nook(front[1].bits[3], 0, -1, 3); nook(front[2].bits[0], 1, -1, 3); nook(front[2].bits[2], 0, 1, 2);
run('fence', -31, -31, -31, -44, 1.9, .12); run('fence', -8, -31, -8, -46, 1.9, .12); run('fence', 8, -52, 8, -39, 1.9, .12); run('fence', -52, -31, -52, -52, 1.9, .12);
const stone = [run('stone', 36, 33, 36, 52, 1.5, .4), run('stone', -14, 22, -27, 24, 1.3, .4), run('stone', 33, 0, 33, 7, 1.5, .4), run('stone', -57, 42, -53, 29, 1.4, .4)]; nook(stone[0].bits[1], 0, -1, 2); nook(stone[0].bits[2], 1, 1, 3); nook(stone[1].bits[0], 0, -1, 2); nook(stone[3].bits[0], 0, 1, 3);
run('rail', 10, 32, 10, 56, 1.5, .1); run('rail', 24, 32, 36, 32, 1.5, .1); run('rail', 40, -12, 57, -12, 1.5, .1);
const shed = (x, z, yaw, tint) => { const b = block(x, z, 2.6, 2, 3.2, yaw, 'shed', { pitch: 1.3, tint }); extras.push(b); perch(x, b.y1 + 1.45, z, 2); { const [a, c] = out(b, 1.6, 1.1); perch(a, topAt(b, a, c) + .13, c, 2); } { const [a, c] = out(b, -1.2, -2.25); spot('under', a, ground(a, c) + .1, c, -b.s, -b.c, 3, 6, 'Under the shed'); } return b; };
shed(-46, -47, 0, '#5f7f6b'); shed(-18, -48, .12, '#8a5a3c'); shed(16, -36, -.1, '#48687f');
const house = block(41, -43, 8, 5.2, 5.4, 0, 'house', { pitch: 3.6 }), stack = block(46, -43, .9, .8, 1.9, 0, 'chimney', { base: house.y1 + 3.1 }); extras.push(house, stack);
spot('pot', 46, stack.y1 + .1, -43, 0, 0, 4, 8, 'Chimney pot'); perch(38, house.y1 + 3.75, -43, 3); perch(34.5, topAt(house, 34.5, -40) + .13, -40, 3); perch(44, topAt(house, 44, -46) + .13, -46, 3); spot('gutter', 36, house.y1 + .1, -37.9, 0, 1, 4, 5, 'Gutter'); spot('under', 48.5, ground(50, -37.5) + .1, -37.5, 0, 1, 2, 6, 'Doorstep');
const stage = { x: 36, z: 22 }, floor = post(stage.x, stage.z, 5.3, .8, 'deck', { climb: true }), roof = solid({ t: 'c', x: stage.x, z: stage.z, r: 5.2, y0: floor.y1 + 4.4, y1: floor.y1 + 4.7, cap: 5.2, cone: 2.6, kind: 'bandroof', climb: true }); extras.push(floor, roof);
for (let i = 0; i < 6; i++) { const a = i / 6 * tau + .3; solid({ t: 'c', x: stage.x + Math.sin(a) * 5.05, z: stage.z + Math.cos(a) * 5.05, r: .15, cap: .4, y0: floor.y1 - .2, y1: roof.y1 + .05, kind: 'bandpost' }); }
perch(stage.x, roof.y1 + 2.75, stage.z, 3); perch(stage.x + 2, floor.y1 + .13, stage.z - 2, 1); perch(stage.x - 3, topAt(roof, stage.x - 3, stage.z + 1) + .13, stage.z + 1, 3); spot('under', stage.x - 5.35, ground(stage.x - 5.5, stage.z) + .1, stage.z, -1, 0, 3, 6, 'Under the bandstand');
const phone = block(-5, 23, .8, .8, 4.2, .2, 'phonebox'), mail = post(22, 15.5, .5, 2.4, 'postbox', { cap: .6 }), statue = post(-4, -20, 1.1, 1.5, 'plinth'), man = solid({ t: 'c', x: -4, z: -20, r: .42, cap: .5, y0: statue.y1 - .1, y1: statue.y1 + 3, kind: 'statue' }); extras.push(phone, mail, statue, man);
perch(-5, phone.y1 + .15, 23, 3); perch(22, mail.y1 + .15, 15.5, 2); perch(-4, man.y1 + .15, -20, 3); spot('pot', -4, statue.y1 + .15, -18.95, 0, 1, 2, 4, 'Statue’s foot');
for (const [x, z, yaw] of [[-40, 11.5, 0], [-18, 15.5, .3], [20, 7, 0], [39, 15.5, Math.PI], [5.5, 38, -Math.PI / 2], [-3.5, -10, Math.PI / 2], [-45, -27, Math.PI], [27, -28, Math.PI], [-8.5, 8, Math.PI / 2], [15, -3, -.8]]) { const b = block(x, z, 1.5, .5, .95, yaw, 'bench'); benches.push(b); perch(x, b.y1 + .13, z, 1); const [a, c] = out(b, .8, -.95); perch(a, ground(a, c) + .13, c, 1); }
for (const [x, z, yaw] of [[-26, 52, .3], [28, 37, -.2], [45, 20, .9], [-22, -42, .1]]) { const b = block(x, z, 1.5, .8, 1.3, yaw, 'table'); tables.push(b); perch(x, b.y1 + .13, z, 1); }
for (const [x, z] of [[-23, 22], [23, 11.5], [2.5, 31], [9, -25], [-36, -27], [42, 8]]) { const s = post(x, z, .48, 1.6, 'bin', { cap: .55 }); extras.push(s); perch(x, s.y1 + .1, z, 1); }
for (const [x, z, yaw, L] of [[-42, 18, .5, 2.6], [-29, 42, -.4, 2.3], [-54, -2, 1.3, 2.4], [14, 51, .2, 2.5], [49, 33, 1.1, 2.3], [30, -14, -.3, 2.3], [-15, -4, .8, 2]]) { const b = block(x, z, L, .5, 1, yaw, 'log'); logs.push(b); perch(x, b.y1 + .13, z, 1); const [a, c] = out(b, L + .1, 0); spot('log', a, ground(a, c) + .35, c, b.c, -b.s, 2, 6, 'Hollow log'); }
for (const [x, z, r] of [[-30, 8, .9], [-51, 11, 1.2], [14, 16, .8], [52, 48, 1.3], [-17, 56, 1], [25, 2, .8], [-5, -4, .7], [47, -16, 1]]) { const s = post(x, z, r, r * .9, 'rock'); rocks.push(s); perch(x, s.y1 + .1, z, 1); const a = rnd() * tau, sx = Math.sin(a), sz = Math.cos(a); spot('rock', x + sx * (r + .1), ground(x + sx * r, z + sz * r) + .1, z + sz * (r + .1), sx, sz, 2, 4, 'Behind a rock'); }
for (const [x, z, yaw] of [[-42, -34, 0], [-24, -35, 0], [-3, -45, 1.57], [14, -32, 0], [35, -34.5, 0], [-9, 24.5, .2], [11, 20, -.5], [30, 27.5, .6]]) { const b = block(x, z, 1.9, .7, .6, yaw, 'bed'); beds.push(b); spot('bed', x, b.y1 + .05, z, 0, 0, 2, 5, 'Flower bed'); }

// ---- Open ground ----
const toPath = (x, z) => { let m = 99; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1], k = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); m = Math.min(m, Math.hypot(x - a - (c - a) * k, z - b - (d - b) * k)); } return Math.min(m, Math.abs(Math.hypot(x - POND.x, z - POND.z) - 13.3)); };
export const pathWidth = 1.5; export { toPath };
const pad = (q, x, z) => { if (q.t === 'c') return Math.hypot(x - q.x, z - q.z) - q.r; const [a, b] = into(q, x, z); return Math.hypot(Math.max(0, Math.abs(a) - q.hw), Math.max(0, Math.abs(b) - q.hd)); };
const free = (x, z, r) => Math.max(Math.abs(x), Math.abs(z)) < HALF - 2 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 1 && solids.every(q => q.kind === 'bandroof' || pad(q, x, z) > r), taken = [], clear = (x, z, r) => free(x, z, r) && taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r);
const find = (r, road, near) => { for (let i = 0; i < 400; i++) { let x, z; if (near) { const t = trees[Math.floor(rnd() * trees.length)], a = rnd() * tau, d = t.r + 1.2 + rnd() * 5; x = t.x + Math.sin(a) * d; z = t.z + Math.cos(a) * d; } else { x = (rnd() * 2 - 1) * (HALF - 3); z = (rnd() * 2 - 1) * (HALF - 3); } if (clear(x, z, r) && toPath(x, z) > road) return [x, z]; } return null; };
for (let i = 0; i < 26; i++) { const p = find(1.5, 3); if (!p) break; taken.push([...p, 1.3]); const r = .9 + rnd() * .5; bushes.push({ x: p[0], z: p[1], y: ground(...p), r, berry: rnd() < .4 }); if (i < 14) spot('bush', p[0], ground(...p) + .1, p[1], 0, 0, 2, 5, 'Under a bush'); else perch(p[0], ground(...p) + .14, p[1], 1); }
for (let i = 0; i < 16; i++) { const p = find(1.4, 2.6, true); if (!p) break; taken.push([...p, 1.3]); piles.push({ x: p[0], z: p[1], y: ground(...p) }); }
for (let i = 0; i < 34; i++) { const p = find(.8, 2.4); if (!p) break; taken.push([...p, .9]); spot('soil', p[0], ground(...p) + .1, p[1], 0, 0, 1, 4, 'Soft soil'); }
for (let i = 0; i < 90; i++) { const p = find(.3, 0, i % 3 > 0); if (p) { taken.push([...p, .25]); perch(p[0], ground(...p) + .13, p[1], 0); } }
spots.forEach((s, i) => { s.id = i; });

// ---- Looking things up quickly ----
const CELL = 8, grid = new Map(), key = (i, j) => i * 1000 + j, wide = q => q.t === 'c' ? Math.max(q.r, q.cap, ...(q.limbs ?? []).map(L => L.len)) : Math.hypot(q.hw, q.hd);
for (const q of solids) { const w = wide(q) + 1.2; for (let i = Math.floor((q.x - w) / CELL); i <= Math.floor((q.x + w) / CELL); i++) for (let j = Math.floor((q.z - w) / CELL); j <= Math.floor((q.z + w) / CELL); j++) { const k = key(i, j); (grid.get(k) ?? grid.set(k, []).get(k)).push(q); } }
const NONE = []; export const nearby = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE;
// The highest thing under somebody's feet: { y, on, limb }
export function floorAt(x, z, y, step = .5) {
  let best = ground(x, z), on = null, limb = null;
  for (const q of nearby(x, z)) {
    const top = q.t === 'c' ? Math.hypot(x - q.x, z - q.z) < q.cap ? topAt(q, x, z) : null : (([a, b]) => Math.abs(a) < q.hw && Math.abs(b) < q.hd ? topAt(q, x, z) : null)(into(q, x, z)); if (top !== null && top <= y + step && top > best) { best = top; on = q; limb = null; }
    if (q.limbs) for (const L of q.limbs) { const dx = x - q.x, dz = z - q.z, k = dx * L.sx + dz * L.sz; if (k < q.r || k > L.len + .25) continue; const off = dx * L.sz - dz * L.sx; if (Math.abs(off) > L.w + .28) continue; const h = L.y + L.rise * k / L.len + L.w; if (h <= y + step && h > best) { best = h; on = q; limb = L; } }
  }
  return { y: best, on, limb };
}
// The holes and hiding places in use this time. Easy has the most.
export const LEVELS = { easy: { name: 'Easy', line: 'Plenty of nuts, and lots of places to hide them', nuts: 95, spots: 72, piles: 16, nose: 17, tiers: [46, 24, 22, 8] }, medium: { name: 'Medium', line: 'Fewer nuts, and you’ll need to climb for them', nuts: 58, spots: 42, piles: 11, nose: 9, tiers: [30, 27, 30, 13] }, hard: { name: 'Hard', line: 'Nuts are scarce at dusk, with few places to hide them', nuts: 32, spots: 22, piles: 7, nose: 4, tiers: [18, 25, 36, 21] } };
export function hides(level, seed) {
  const r = seeded(seed * 31 + 7), L = LEVELS[level], out = [], groups = [1, 2, 3, 4].map(s => spots.filter(q => q.safe === s).map(q => [r(), q]).sort((a, b) => a[0] - b[0]).map(q => q[1]));
  for (let i = 0; out.length < L.spots && groups.some(g => g.length); i++) { const q = groups[i % 4].pop(); if (q) out.push(q.id); } return { spots: out.sort((a, b) => a - b), piles: piles.map((p, i) => [r(), i]).sort((a, b) => a[0] - b[0]).slice(0, L.piles).map(p => p[1]) };
}
