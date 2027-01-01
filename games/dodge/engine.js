// The rules of Traffic Dodgers, with no drawing. Rows count forwards from 0, x runs across from -8 to 8, and one unit is one hop.
export const SEATS = ['#ff5a4d', '#35b6ff', '#ffc825', '#b57bff'];
export const ANIMALS = { hedgehog: 'Hedgehog', pheasant: 'Pheasant', dog: 'Dog', cat: 'Cat', optimus: 'Optimus' };
export const HALF = 8, LOOP = 68, HOP = .14, FINAL = 30, AHEAD = 27, BEHIND = 9;
// Length along the road in hops, and how often each one turns up.
export const CARS = { model3: [2, 5], modely: [2.1, 5], models: [2.3, 3], modelx: [2.3, 3], roadster: [2, 2], cybercab: [1.9, 5], cybertruck: [2.6, 5], robovan: [3, 4], semi: [5.6, 2] };
export const TRAIN = 34, WARN = 1.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function dice(seed) { let a = seed >>> 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.in = (a, b) => a + r() * (b - a); r.int = (a, b) => Math.floor(r.in(a, b + 1)); r.pick = l => l[Math.floor(r() * l.length)]; return r; }

// ---- The world ahead ----
const TALL = ['pine', 'oak', 'round', 'rock', 'bush', 'bush', 'stump', 'charger'];
function grass(G, n, open) {
  const r = G.r, was = G.path, next = clamp(was + r.int(-3, 3), -7, 7), things = new Map(), still = G.rows.get(n - 1)?.kind, tied = still === 'grass' || still === 'lily';
  const a = tied ? Math.min(was, next) : next, b = tied ? Math.max(was, next) : next; G.path = next;      // one way through is always left clear
  if (!open) for (let x = -HALF; x <= HALF; x++) if ((x < a || x > b) && r() < .2) things.set(x, r.pick(TALL));
  return { kind: 'grass', things };
}
function lane(G, n, kinds, gaps, speed, kind) {
  const r = G.r, list = []; let at = 0;
  for (;;) { const k = kinds(), len = typeof k === 'number' ? k : CARS[k][0], gap = gaps(); if (at + len + gap > LOOP) break; list.push({ k, len, x: at + len / 2 - LOOP / 2, paint: r.int(0, 5) }); at += len + gap; }
  const spare = (LOOP - at) / list.length; list.forEach((c, i) => { c.x += i * spare; }); return { kind, dir: 0, speed, list };
}
function road(G, n) {
  const r = G.r, hard = ease(n), slow = r() < .3, speed = (slow ? r.in(1.5, 2.3) : r.in(2.3, 4.6)) * hard, bag = Object.entries(CARS).flatMap(([k, [, w]]) => Array(k === 'semi' && !slow ? 0 : w).fill(k)), fixed = r() < .25 ? r.pick(bag) : null;
  const L = lane(G, n, () => fixed && fixed !== 'semi' ? fixed : r.pick(bag), () => r.in(2.7, 7.5) + speed * .45, speed, 'road'); L.dir = r() < .5 ? 1 : -1; return L;
}
function river(G, n) { const r = G.r, speed = r.in(.9, 1.9) * Math.min(1.9, ease(n)), L = lane(G, n, () => r.int(2, 4), () => r.in(1.5, 3), speed, 'river'), b = G.rows.get(n - 1); L.dir = b?.kind === 'river' ? -b.dir : r() < .5 ? 1 : -1; return L; }
function lily(G) { const r = G.r, was = G.path, next = clamp(was + r.int(-2, 2), -7, 7), pads = new Set(); for (let x = Math.min(was, next); x <= Math.max(was, next); x++) pads.add(x); for (let x = -HALF; x <= HALF; x++) if (r() < .33) pads.add(x); G.path = next; return { kind: 'lily', pads }; }
const rail = G => ({ kind: 'rail', dir: G.r() < .5 ? 1 : -1, wait: G.r.in(2, 7), x: null });
const ease = n => 1 + 2.4 * (1 - Math.exp(-Math.max(0, n) / 190));      // faster and faster: 1.6 times the speed by row 55, 2.4 by row 165
export const pace = ease;
function plan(G, n) {                             // the next few rows, as a list of kinds
  const r = G.r, last = G.last, far = Math.min(1, n / 90), kinds = ['road', 'road', 'road', 'river', 'river', 'rail'].filter(k => k !== last);
  if (last !== 'grass' && r() > .3 * far) { G.last = 'grass'; return Array(r.int(1, n < 30 ? 3 : 2)).fill('grass'); }
  const k = G.last = r.pick(kinds); if (k === 'road') return Array(r.int(1, 2 + Math.round(far * 3))).fill('road'); if (k === 'rail') return Array(r() < .25 + far * .2 ? 2 : 1).fill('rail');
  const list = Array(r.int(1, 2 + Math.round(far * 2))).fill('river'); if (r() < .35) list[r.int(0, list.length - 1)] = 'lily'; return list;
}
function make(G) {
  const n = ++G.made; let row;
  if (G.pad !== null && n >= G.pad) row = { kind: 'site' };
  else if (n < 3) row = grass(G, n, n > -3);
  else { if (!G.todo.length) G.todo = n === 3 ? ['road'] : plan(G, n); const k = G.todo.shift(); row = k === 'grass' ? grass(G, n) : k === 'road' ? road(G, n) : k === 'river' ? river(G, n) : k === 'lily' ? lily(G) : rail(G); }
  row.n = n; G.rows.set(n, row); return row;
}

export function newGame({ people, seed = Date.now() }) {
  const G = { r: dice(seed), rows: new Map(), made: -BEHIND - 6, path: 0, last: 'road', todo: [], pad: null, phase: 'ready', t: 0, clock: 0, cam: -4, left: null, solo: people.length === 1, winner: null, starship: false, outs: 0, moved: false,
    players: people.map((p, i) => ({ pid: p.pid, name: p.name, seat: p.seat, animal: p.animal, x: Math.round((i - (people.length - 1) / 2) * 3), row: 0, best: 0, face: 0, hop: null, want: [], log: null, off: 0, stun: 0, out: null, at: 0 })) };
  while (G.made < G.cam + AHEAD) make(G); return G;
}
export const alive = G => G.players.filter(p => !p.out);
export const ranking = G => [...G.players].sort((a, b) => (b === G.winner) - (a === G.winner) || (b.at || 1e9) - (a.at || 1e9) || b.best - a.best);
// Where a player is being drawn, and which row they count as being in.
export const where = p => { const h = p.hop; if (!h) return { x: p.x, row: p.row, k: 1 }; const k = Math.min(1, h.t / HOP); return { x: h.fx + (p.x - h.fx) * k, row: h.fr + (p.row - h.fr) * k, k }; };
const DIRS = { u: [0, 1, 0], d: [0, -1, 2], l: [-1, 0, 1], r: [1, 0, 3] };
const shut = (G, x, n) => { const w = G.rows.get(n); return !w || n < -3 || Math.abs(x) > HALF + .3 || (w.kind === 'grass' && w.things.has(Math.round(x))) || (w.kind === 'site'); };
const wet = w => w?.kind === 'river' || w?.kind === 'lily';

function aim(G, p, dx, dn) {                      // where a hop would land, or null when something solid is in the way
  const n = p.row + dn, w = G.rows.get(n); let x = p.x + dx; if (w?.kind !== 'river') {
    const near = Math.round(x), other = near + (Math.sign(x - near) || 1); x = near;
    if (shut(G, x, n) && Math.abs(p.x + dx - other) < .7 && !shut(G, other, n)) x = other;              // stepping off a log is a bit forgiving
  }
  return shut(G, x, n) ? null : { x, n };
}
function launch(p, x, n) { const at = where(p); p.hop = { fx: at.x, fr: at.row, t: 0 }; p.x = x; p.row = n; p.log = null; }
function move(G, p, d, ev, forced = 0) {          // returns whether the player moved
  const [dx, dn, face] = DIRS[d]; if (!forced) p.face = face; const to = aim(G, p, dx, dn); if (!to) { if (!forced) { launch(p, p.x, p.row); p.hop.stay = true; ev.push({ e: 'bonk', p }); } return false; }
  const q = alive(G).find(o => o !== p && o.row === to.n && Math.abs(o.x - to.x) < .7);
  if (q) { if (forced > 2 || !move(G, q, d, ev, forced + 1)) { if (!forced) { launch(p, p.x, p.row); p.hop.stay = true; ev.push({ e: 'bonk', p }); } return false; } q.stun = .26; q.want.length = 0; ev.push({ e: 'bump', p, q }); }
  const on = p.log; launch(p, to.x, to.n); if (p.row > p.best) p.best = p.row; if (!forced) { G.moved = true; ev.push({ e: 'hop', p }); } if (on && dn === 0) p.drift = on; else p.drift = null; return true;
}
function lose(G, p, how, ev, extra = {}) { if (p.out) return; p.out = how; p.at = ++G.outs; p.when = G.clock; const a = where(p); p.end = { x: a.x, row: Math.round(a.row), ...extra }; p.hop = null; p.want.length = 0; ev.push({ e: 'out', p, how }); }
function land(G, p, ev) {
  const stay = p.hop?.stay; p.hop = null; const w = G.rows.get(p.row); if (!w) return;
  if (w.kind === 'river') { const l = w.list.find(l => Math.abs(p.x - l.x) < l.len / 2 + .28); if (!l) return lose(G, p, 'water', ev); p.log = l; const half = (l.len - 1) / 2; p.off = clamp(Math.round(p.x - l.x + half) - half, -half, half); p.x = l.x + p.off; l.dip = 1; if (!stay) ev.push({ e: 'log', p }); }
  if (w.kind === 'lily' && !w.pads.has(Math.round(p.x))) lose(G, p, 'water', ev);
}

// Moves everything along by dt seconds. moves is a list of [player id, 'u' | 'd' | 'l' | 'r'].
export function step(G, dt, moves = []) {
  const ev = []; G.clock += dt; G.t += dt; const running = G.phase === 'run', walking = G.phase === 'walk' || G.phase === 'launch' || G.starship;
  if (G.phase === 'ready') { const n = Math.ceil(3 - G.t); if (n !== G.said) { G.said = n; if (n > 0) ev.push({ e: 'count', n }); } if (G.t >= 3) { G.phase = 'run'; G.t = 0; ev.push({ e: 'go' }); } }
  while (G.made < G.cam + AHEAD) make(G); for (const n of G.rows.keys()) if (n < G.cam - BEHIND) G.rows.delete(n);
  // traffic, logs and trains
  for (const w of G.rows.values()) {
    if (w.list) for (const c of w.list) { let go = w.speed * dt; if (walking && w.kind === 'road') go = Math.min(go, room(w, c, G.aisle)); c.x += w.dir * go; c.still = go < w.speed * dt * .5; if (c.x * w.dir > LOOP / 2 && !(walking && w.kind === 'road')) c.x -= w.dir * LOOP; if (c.dip) c.dip = Math.max(0, c.dip - dt * 4); }
    if (w.kind === 'rail') { if (w.x === null) { if (!walking) w.wait -= dt; const warn = w.wait < WARN; if (warn && !w.warn) ev.push({ e: 'bell', row: w.n }); w.warn = warn; if (w.wait <= 0 && !walking) { w.x = -w.dir * 52; ev.push({ e: 'train', row: w.n }); } } else { w.x += w.dir * 44 * dt; if (w.x * w.dir > 54) { w.x = null; w.warn = false; w.wait = G.r.in(4, 9) / Math.sqrt(ease(w.n)); } } }
  }
  for (const [pid, d] of moves) { const p = G.players.find(q => q.pid === pid); if (p && !p.out && running && p.want.length < 2 && DIRS[d]) p.want.push(d); }
  for (const p of G.players) {
    if (p.out) continue; p.stun = Math.max(0, p.stun - dt);
    if (p.hop) { if (p.drift) { const k = p.drift.x - (p.was ?? p.drift.x); p.x += k; p.hop.fx += k; } p.hop.t += dt; if (p.hop.t >= HOP) { if (walking) p.hop = null; else land(G, p, ev); } } else if (p.log) p.x = p.log.x + p.off;
    p.was = p.drift?.x; if (p.out) continue;
    if (running && !p.hop && !p.stun && p.want.length) { move(G, p, p.want.shift(), ev); p.was = p.drift?.x; }
  }
  if (running) { danger(G, ev); follow(G, dt, ev); verdict(G, dt, ev); }
  if (G.phase === 'walk') walk(G, ev);
  if (G.phase === 'launch' && G.t > 13.5) { G.phase = 'over'; ev.push({ e: 'over' }); }
  return ev;
}
const room = (w, c, aisle) => { const front = c.x + w.dir * c.len / 2; let gap = 1e9; const see = (x, half) => { const g = (x - front) * w.dir - half; if (g > -.45) gap = Math.min(gap, g); }; if (aisle !== undefined) see(aisle, 1.1); for (const o of w.list) if (o !== c && (o.x - c.x) * w.dir > 0) see(o.x, o.len / 2); return Math.max(0, gap - .4); };
function danger(G, ev) {
  for (const p of alive(G)) {
    const a = where(p), n = a.k < .5 && p.hop ? Math.round(p.hop.fr) : p.row, w = G.rows.get(n); if (!w) continue;
    if (w.kind === 'road') { const c = w.list.find(c => Math.abs(a.x - c.x) < c.len / 2 + .24); if (c) lose(G, p, 'car', ev, { row: n, dir: w.dir, k: c.k }); }
    else if (w.kind === 'rail' && w.x !== null && Math.abs(a.x - w.x) < TRAIN / 2 + .2) lose(G, p, 'train', ev, { row: n, dir: w.dir });
    else if (wet(w) && !p.hop && Math.abs(p.x) > HALF + .9) lose(G, p, 'water', ev, { swept: true });
    if (!p.out && p.row < G.cam - .4) lose(G, p, 'slow', ev);
  }
}
function follow(G, dt) { const A = alive(G); if (!A.length) return; const lead = Math.max(...A.map(p => p.row)), want = lead - (A.length > 1 ? 7 : 4.6), creep = G.moved || G.t > 4 ? Math.min(2.2, .42 * ease(lead) + lead / 400 + (G.left !== null ? .2 : 0)) : 0; G.cam += creep * dt; if (want > G.cam) G.cam += Math.min(6, (want - G.cam) * 2.2) * dt; }
function verdict(G, dt, ev) {
  const A = alive(G);
  if (!A.length) { const last = G.players.filter(p => p.when === G.clock).sort((a, b) => b.best - a.best); G.winner = last.length > 1 && last[0].best === last[1].best ? null : last[0]; G.phase = 'over'; G.t = 0; return ev.push({ e: 'over' }); }
  if (A.length === 1 && !G.solo) {
    if (G.left === null) { G.left = FINAL; G.winner = A[0]; return ev.push({ e: 'final', p: A[0] }); }
    const was = Math.ceil(G.left); G.left = Math.max(0, G.left - dt); if (Math.ceil(G.left) !== was && G.left > 0) ev.push({ e: 'tick', n: Math.ceil(G.left) });
    if (G.left === 0) { const p = A[0]; G.winner = p; G.phase = 'walk'; G.t = 0; G.starship = true; G.pad = G.made + 1; p.want.length = 0; ev.push({ e: 'made', p }); }
  }
}
// Time's up and they made it: the traffic stops, a bridge appears, and they trot to the rocket.
export const SHIP = 7;                            // rows from the edge of the launch site to the rocket
function walk(G, ev) {
  const p = G.winner; if (p.hop) return; if (G.aisle === undefined) { G.aisle = clamp(Math.round(p.x), -HALF, HALF); p.x = p.log ? p.x : G.aisle; p.log = null; p.drift = null; for (const w of G.rows.values()) if (w.n >= p.row - 1) { w.things?.delete(G.aisle); if (wet(w)) w.bridge = G.aisle; } ev.push({ e: 'aisle' }); }
  const end = G.pad + SHIP - 2; G.cam = Math.max(G.cam, Math.min(p.row - 5, end - 6)); if (p.row >= end && p.x === 0) { G.phase = 'launch'; G.t = 0; p.face = 0; return ev.push({ e: 'launch', p }); }
  const n = Math.min(end, p.row + 1), w = G.rows.get(n), x = n >= G.pad ? p.x - Math.sign(p.x) * Math.min(1, Math.abs(p.x)) : G.aisle; if (G.t < .7 || !w) return;
  if (w.kind === 'rail' && w.x !== null) return; if (w.kind === 'road' && w.list.some(c => Math.abs(c.x - G.aisle) < c.len / 2 + .6)) return;
  launch(p, x, n); p.best = Math.max(p.best, n); p.face = 0; ev.push({ e: 'hop', p });
}
