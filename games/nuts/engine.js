// The rules: running, climbing, leaping, carrying, burying and stealing. It knows nothing about drawing or phones.
import { park, ground, floorAt, nearby, topAt, into, out, hides, LEVELS, WATER, HALF, POND, seeded } from './park.js';
export { LEVELS };
export const SEATS = ['#ff6152', '#45a8ff', '#ffd23f', '#b97bff'], MINUTES = [3, 5, 8];
export const NUTS = { acorn: ['Acorn', 1], hazel: ['Hazelnut', 2], chestnut: ['Chestnut', 3], walnut: ['Walnut', 5], brazil: ['Brazil nut', 10], gold: ['Golden acorn', 25] };
export const SKILLS = { speed: 'Running', climb: 'Climbing', dig: 'Digging', nose: 'Smell' };
export const TYPES = {
  grey: { name: 'Grey', mouth: 5, speed: 3, climb: 3, dig: 3, nose: 3, line: 'Good at everything, with room for five nuts.' },
  red: { name: 'Red', mouth: 3, speed: 4, climb: 5, dig: 3, nose: 4, line: 'The fastest climber, but with a small mouth.' },
  black: { name: 'Black', mouth: 4, speed: 5, climb: 3, dig: 3, nose: 3, faint: .5, line: 'The fastest runner. Its buried nuts are harder to sniff out.' },
  fox: { name: 'Fox', mouth: 6, speed: 2, climb: 3, dig: 5, nose: 3, line: 'Big and slow, but buries and digs in a flash.' },
  chipmunk: { name: 'Chipmunk', mouth: 8, speed: 2, climb: 2, dig: 4, nose: 2, line: 'Stretchy cheeks hold eight nuts. Little legs.' },
  flying: { name: 'Flying', mouth: 3, speed: 3, climb: 4, dig: 2, nose: 3, glide: true, line: 'Hold Jump in the air to glide from tree to tree.' },
  giant: { name: 'Giant', mouth: 6, speed: 3, climb: 4, dig: 1, nose: 2, leap: 1.28, line: 'Huge leaps and a big mouth, but a slow digger.' },
  white: { name: 'White', mouth: 4, speed: 3, climb: 3, dig: 3, nose: 5, line: 'The best nose. Spots nuts and sniffs out stashes from further away.' },
};
export const SMELL = [0, 15, 9, 4.5, 0], SAFETY = ['', 'Risky', 'Fairly safe', 'Safe', 'Top secret'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (r, dt) => 1 - Math.exp(-r * dt), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), RUN = 8.4, GRAV = 23, BODY = .36;
const ODDS = [{ acorn: 78, hazel: 22 }, { acorn: 20, hazel: 50, chestnut: 30 }, { hazel: 15, chestnut: 42, walnut: 36, brazil: 7 }, { walnut: 45, brazil: 55 }], PILE = { hazel: 15, chestnut: 30, walnut: 35, brazil: 20 };
const draw = (r, odds) => { let n = r() * Object.values(odds).reduce((a, b) => a + b); for (const k in odds) if ((n -= odds[k]) < 0) return k; return Object.keys(odds)[0]; };
export const worth = list => list.reduce((s, k) => s + NUTS[k][1], 0), noseOf = c => .5 + TYPES[c.type].nose * .17, digTime = (c, s) => (1.45 - TYPES[c.type].dig * .17) * (s.safe > 2 ? 1.25 : 1);

export function newGame({ people, level, minutes, seed = Math.floor(Math.random() * 1e9) }) {
  const L = LEVELS[level], h = hides(level, seed), G = { level, seed, phase: 'count', t: -3.6, left: minutes * 60, minutes, nuts: [], stash: {}, spots: h.spots.map(i => park.spots[i]), piles: h.piles.map(i => ({ ...park.piles[i], id: i, full: true, wait: 0 })), rnd: seeded(seed), due: [], gold: 40, next: 1, want: L.nuts + (people.length - 1) * 8 };
  const near = [[-7, 27, 2.6], [9, 24, -2.6], [-9, -9, .9], [13, -6, -.9]], order = people.length === 1 ? [0] : [0, 3, 1, 2];
  G.squirrels = people.map((p, i) => { const [x, z, yaw] = near[order[i % 4]]; return { pid: p.pid, name: p.name, seat: p.seat, type: p.type, x, z, y: ground(x, z), vx: 0, vy: 0, vz: 0, yaw, cam: yaw, mode: 'run', on: null, n: [0, 0], lock: 0, off: null, skip: null, mouth: [], score: 0, count: 0, stole: 0, lost: 0, got: 0, work: null, near: null, whiff: 0, stun: 0, safe: 0, jumps: null, sp: 0, glide: false, swim: false, full: 0, move: 0 }; });
  for (let i = 0; i < G.want; i++) sprout(G, true); return G;
}
function sprout(G, first) {
  const L = LEVELS[G.level], r = G.rnd, tier = (n => { let i = 0; while ((n -= L.tiers[i]) > 0) i++; return Math.min(3, i); })(r() * 100), pool = park.perches.filter((p, i) => p.tier === tier && !G.nuts.some(n => n.p === i || (n.x === p.x && n.z === p.z)) && (first || !G.squirrels?.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 10))); if (!pool.length) return;
  const p = pool[Math.floor(r() * pool.length)]; G.nuts.push({ id: G.next++, k: draw(r, ODDS[tier]), x: p.x, y: p.y, z: p.z, wait: 0 });
}
const score = G => { for (const [i, c] of G.squirrels.entries()) { const all = Object.values(G.stash).filter(s => s.by === i).flatMap(s => s.nuts); c.score = worth(all); c.count = all.length; } };
export const ranking = G => G.squirrels.map((c, i) => i).sort((a, b) => { const p = G.squirrels[a], q = G.squirrels[b]; return q.score - p.score || q.count - p.count || p.seat - q.seat; });
export const tied = G => { const [a, b] = ranking(G).map(i => G.squirrels[i]); return !!b && a.score === b.score && a.count === b.count; };
const sideOf = (q, x, z) => {                     // the way out of something, and how far away its surface is
  if (q.t === 'c') { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz) || 1e-4; return { n: [dx / d, dz / d], d: d - q.r, px: q.x + dx / d * (q.r - .05), pz: q.z + dz / d * (q.r - .05) }; }
  const [a, b] = into(q, x, z), ca = clamp(a, -q.hw, q.hw), cb = clamp(b, -q.hd, q.hd); let la = a - ca, lb = b - cb, d = Math.hypot(la, lb);
  if (d < 1e-5) { const ga = q.hw - Math.abs(a), gb = q.hd - Math.abs(b); if (ga < gb) { la = Math.sign(a) || 1; lb = 0; d = -ga; } else { la = 0; lb = Math.sign(b) || 1; d = -gb; } } else { la /= d; lb /= d; }
  const [px, pz] = out(q, clamp(a, -q.hw + .05, q.hw - .05), clamp(b, -q.hd + .05, q.hd - .05)); return { n: [la * q.c + lb * q.s, -la * q.s + lb * q.c], l: [la, lb], d, px, pz };
};
function grab(c, q, s) {
  c.mode = 'climb'; c.on = q; c.vx = c.vy = c.vz = 0; c.glide = false; c.n = s.n;
  if (q.t === 'b') { const [a, b] = into(q, c.x, c.z), A = Math.abs(s.l[0]) > Math.abs(s.l[1]); c.f = A ? [Math.sign(s.l[0]), 0] : [0, Math.sign(s.l[1])]; c.u = A ? clamp(b, -q.hd, q.hd) : clamp(a, -q.hw, q.hw); }
  hug(c);
}
function hug(c) {                                 // keeps somebody flat against what they're climbing
  const q = c.on, gap = .1; if (q.t === 'c') { c.x = q.x + c.n[0] * (q.r + gap); c.z = q.z + c.n[1] * (q.r + gap); return; }
  const [fa, fb] = c.f, a = fa ? fa * (q.hw + gap) : c.u, b = fb ? fb * (q.hd + gap) : c.u;[c.x, c.z] = out(q, a, b); c.n = [fa * q.c + fb * q.s, -fa * q.s + fb * q.c];
}
function sidle(c, d) {                            // along a wall and round its corners; d above zero is to the climber's right
  const q = c.on; if (q.t === 'c') { const a = Math.atan2(c.n[0], c.n[1]) + d / (q.r + .1); c.n = [Math.sin(a), Math.cos(a)]; return; }
  const [fa, fb] = c.f, dir = fa ? -fa : fb, half = fa ? q.hd : q.hw; c.u += d * dir; if (Math.abs(c.u) > half) { const side = Math.sign(c.u); if (fa) { c.f = [0, side]; c.u = fa * q.hw; } else { c.f = [side, 0]; c.u = fb * q.hd; } }
}
const leave = (c, G) => { c.off = c.on; c.offAt = G.t; c.mode = 'air'; c.on = null; };

export function step(G, dt, inputs) {
  const ev = []; if (G.phase === 'over') return ev; const t0 = G.t; G.t += dt;
  if (G.phase === 'count') { for (const n of [3, 2, 1]) if (t0 < -n && G.t >= -n) ev.push({ e: 'count', n }); if (G.t >= 0) { G.phase = 'play'; ev.push({ e: 'go' }); } G.squirrels.forEach((c, i) => { const a = inputs[i]; if (a) c.jumps = a.j; }); return ev; }
  const was = G.left; G.left = Math.max(0, G.left - dt); for (const s of [60, 30]) if (was > s && G.left <= s) ev.push({ e: 'warn', s }); for (let s = 10; s > 0; s--) if (was > s && G.left <= s) ev.push({ e: 'tick', s });
  G.squirrels.forEach((c, i) => move(G, c, i, inputs[i], dt, ev)); pounce(G, ev);
  G.squirrels.forEach((c, i) => { gather(G, c, i, ev); busy(G, c, i, inputs[i], dt, ev); });
  for (const n of G.nuts) n.wait = Math.max(0, n.wait - dt); for (const p of G.piles) if (!p.full && (p.wait -= dt) <= 0) p.full = true;
  G.due = G.due.filter(t => { if (t > G.t) return true; sprout(G); return false; }); while (G.nuts.length + G.due.length < G.want) G.due.push(G.t + 4 + G.rnd() * 8);
  if (!G.nuts.some(n => n.k === 'gold') && (G.gold -= dt) <= 0 && G.left > 20) { G.gold = 55 + G.rnd() * 25; const high = park.perches.filter(p => p.tier === 3 && !G.nuts.some(n => n.x === p.x && n.z === p.z)), p = high[Math.floor(G.rnd() * high.length)]; G.nuts.push({ id: G.next++, k: 'gold', x: p.x, y: p.y, z: p.z, wait: 0 }); ev.push({ e: 'gold' }); }
  if (G.left <= 0) { score(G); G.phase = 'over'; G.squirrels.forEach(c => { c.work = null; c.sp = 0; }); ev.push({ e: 'over' }); } return ev;
}
function move(G, c, i, a, dt, ev) {
  const S = TYPES[c.type]; c.stun = Math.max(0, c.stun - dt); c.safe = Math.max(0, c.safe - dt); c.lock = Math.max(0, c.lock - dt); c.full = Math.max(0, c.full - dt); if (c.jumps === null && a) c.jumps = a.j;
  let sx = a && !c.stun ? a.x : 0, sy = a && !c.stun ? a.y : 0, mag = Math.hypot(sx, sy); if (mag > 1) { sx /= mag; sy /= mag; mag = 1; } if (mag < .12) sx = sy = mag = 0; const hop = !!a && a.j > c.jumps; if (a) c.jumps = Math.max(c.jumps ?? 0, a.j); if (c.stun) { sx = sy = mag = 0; }
  if (c.work) { if (mag > .55 || hop) c.work = null; else sx = sy = mag = 0; } c.move = mag;
  if (c.mode === 'climb') {
    const q = c.on, v = (3.4 + S.climb * .75) * (1 - c.mouth.length * .015), faceTo = Math.atan2(-c.n[0], -c.n[1]); c.cam += turn(faceTo - c.cam) * soft(6, dt); c.yaw = faceTo;
    if (hop && !c.stun) { const k = S.leap ?? 1; leave(c, G); c.vx = c.n[0] * 7.6 * k; c.vz = c.n[1] * 7.6 * k; c.vy = 7.4 * k; c.yaw = Math.atan2(c.n[0], c.n[1]); c.lock = .5; c.x += c.n[0] * .3; c.z += c.n[1] * .3; ev.push({ e: 'jump', i }); return; }
    if (mag) { sidle(c, sx * v * .8 * dt); c.y += sy * v * dt; c.sp = v * mag; c.head = Math.atan2(sx, sy); } else c.sp = 0; hug(c);
    if (q.limbs) { if (c.skip && Math.abs(c.y - c.skip.y) > 1) c.skip = null; for (const L of q.limbs) if (L !== c.skip && mag && Math.abs(c.y - L.y - L.w) < .35 && c.n[0] * L.sx + c.n[1] * L.sz > .82) { c.mode = 'run'; c.on = q; c.skip = L; c.x = q.x + L.sx * (q.r + .7); c.z = q.z + L.sz * (q.r + .7); c.y = floorAt(c.x, c.z, c.y, .9).y; c.yaw = Math.atan2(L.sx, L.sz); c.cam = c.yaw + turn(c.cam - c.yaw) * .35; c.lock = .12; return; } }
    const inX = c.x - c.n[0] * .5, inZ = c.z - c.n[1] * .5, top = topAt(q, q.t === 'c' && !q.cone ? q.x : inX, q.t === 'c' && !q.cone ? q.z : inZ);
    if (c.y >= top - .12) { const k = q.t === 'c' ? Math.min(.45, q.r + .1) : Math.min(.5, q.hw, q.hd) + .1; c.x -= c.n[0] * k; c.z -= c.n[1] * k; c.y = topAt(q, c.x, c.z); c.mode = 'run'; c.on = null; c.skip = null; c.sp = 0; return; }
    const f = floorAt(c.x + c.n[0] * .3, c.z + c.n[1] * .3, c.y, .05); if (sy < 0 && f.y >= c.y - .03) { c.y = f.y; c.x += c.n[0] * .36; c.z += c.n[1] * .36; c.mode = 'run'; c.on = null; c.yaw = Math.atan2(c.n[0], c.n[1]); } else if (c.y < q.y0 + .1) leave(c, G);
    return;
  }
  // running, swimming or in the air
  const fx = Math.sin(c.cam), fz = Math.cos(c.cam); let mx = fx * sy - fz * sx, mz = fz * sy + fx * sx; if (c.lock && c.mode === 'air') { mx = Math.sin(c.yaw) * .6; mz = Math.cos(c.yaw) * .6; }
  const go = Math.hypot(mx, mz), top = RUN * (.84 + S.speed * .057) * (1 - c.mouth.length * .012) * (c.swim ? .5 : 1);
  if (go > .01) { const want = Math.atan2(mx, mz); c.yaw += turn(want - c.yaw) * soft(c.mode === 'air' ? 5 : 13, dt); }
  if (c.mode === 'run') {
    const k = soft(go ? 11 : 15, dt); c.vx += (mx * top - c.vx) * k; c.vz += (mz * top - c.vz) * k;
    if (hop && !c.stun) { c.mode = 'air'; c.vy = (c.swim ? 6.5 : 9.4) * (S.leap ?? 1); c.on = null; c.skip = null; c.swim = false; ev.push({ e: 'jump', i }); }
  } else {
    c.glide = !!S.glide && !!a?.h && c.vy < 1.5 && !c.stun; const k = soft(c.glide ? 2.4 : 3.2, dt), sp = c.glide ? 11.5 : Math.max(top, c.lock ? Math.hypot(c.vx, c.vz) : 0); if (c.glide && go < .1) { mx = Math.sin(c.yaw); mz = Math.cos(c.yaw); }
    if (!c.lock) { c.vx += (mx * sp - c.vx) * k; c.vz += (mz * sp - c.vz) * k; } c.vy -= GRAV * dt * (c.glide ? .5 : 1); if (c.glide) c.vy = Math.max(c.vy, -2.3); c.vy = Math.max(c.vy, -24);
  }
  c.sp = Math.hypot(c.vx, c.vz); if (go > .05) c.cam += Math.sin(turn(Math.atan2(mx, mz) - c.cam)) * 2.1 * Math.min(1, go) * dt; if (c.mode === 'air' && c.lock) c.cam += turn(c.yaw - c.cam) * soft(7, dt);
  c.x = clamp(c.x + c.vx * dt, -HALF + 1, HALF - 1); c.z = clamp(c.z + c.vz * dt, -HALF + 1, HALF - 1); if (c.mode === 'air') c.y += c.vy * dt;
  // bumping into things, and grabbing hold of them
  for (const q of nearby(c.x, c.z)) {
    const s = sideOf(q, c.x, c.z); if (s.d > BODY) continue; const high = topAt(q, s.px, s.pz); if (c.y + (c.mode === 'air' ? .2 : .42) >= high || c.y + .7 < q.y0) continue;
    const push = -(mx * s.n[0] + mz * s.n[1]), flew = -(c.vx * s.n[0] + c.vz * s.n[1]); if (q.climb && !c.stun && !(c.off === q && G.t - c.offAt < .45) && (c.mode === 'air' ? (push > .2 || flew > 2.5) : push > .55 * Math.max(.5, go))) { c.swim = false; grab(c, q, s); return; }
    const k = BODY - s.d; c.x += s.n[0] * k; c.z += s.n[1] * k; if (flew > 0) { c.vx += s.n[0] * flew; c.vz += s.n[1] * flew; }
  }
  const f = floorAt(c.x, c.z, c.y, c.mode === 'air' ? .2 + Math.max(0, -c.vy * dt) : .5), wet = Math.hypot(c.x - POND.x, c.z - POND.z) < POND.r + 1.5 ? WATER - .3 : -99;
  if (c.mode === 'run') { const fy = Math.max(f.y, f.on ? -99 : wet); c.swim = !f.on && f.y < wet; if (c.y - fy > .5) { c.mode = 'air'; c.vy = 0; } else c.y = fy; if (f.limb && !go) { } else if (f.limb) { const L = f.limb, dx = c.x - f.on.x, dz = c.z - f.on.z, offs = dx * L.sz - dz * L.sx, pull = offs * soft(5, dt); c.x -= L.sz * pull; c.z += L.sx * pull; } c.skip = f.limb ?? (c.mode === 'run' ? null : c.skip); }
  else if (c.vy <= 0) { const over = !f.on && f.y < wet, fy = over ? wet : f.y; if (c.y <= fy + .02) { ev.push({ e: over ? 'splash' : 'land', i, hit: -c.vy }); c.y = fy; c.mode = 'run'; c.vy = 0; c.glide = false; c.swim = over; c.off = null; c.lock = 0; c.skip = f.limb ?? null; } }
}
function pounce(G, ev) {                          // landing on somebody knocks a nut out of their mouth
  G.squirrels.forEach((a, i) => G.squirrels.forEach((b, j) => {
    if (i === j) return; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 1.05) return;
    if (a.mode === 'air' && a.vy < 0 && a.y > b.y + .05 && a.y < b.y + 1.1 && !b.safe) { a.vy = 7; b.stun = .8; b.safe = 3.5; b.work = null; const k = b.mouth.pop() ?? null; if (k) { const an = G.rnd() * 6.3; let x = b.x + Math.sin(an) * 2, z = b.z + Math.cos(an) * 2; const f = floorAt(x, z, b.y, .6); G.nuts.push({ id: G.next++, k, x, y: Math.max(f.y, Math.hypot(x - POND.x, z - POND.z) < POND.r ? WATER - .1 : -99) + .13, z, wait: .7, from: [b.x, b.y + .6, b.z] }); } if (b.mode === 'climb') leave(b, G); ev.push({ e: 'pounce', i, j, k }); }
    else if (d < .7 && Math.abs(a.y - b.y) < .6 && a.mode === 'run' && b.mode === 'run') { const k = (.7 - d) / 2, nx = (a.x - b.x) / (d || 1), nz = (a.z - b.z) / (d || 1); a.x += nx * k; a.z += nz * k; }
  }));
}
function gather(G, c, i, ev) {
  if (c.stun) return; const room = TYPES[c.type].mouth; for (let n = G.nuts.length - 1; n >= 0; n--) { const q = G.nuts[n]; if (q.wait || Math.abs(q.x - c.x) > 1.1 || Math.abs(q.z - c.z) > 1.1 || Math.abs(q.y - c.y - .3) > 1.1 || Math.hypot(q.x - c.x, q.z - c.z) > 1.1) continue; if (c.mouth.length >= room) { if (!c.full) ev.push({ e: 'full', i }); c.full = 2.5; continue; } G.nuts.splice(n, 1); c.mouth.push(q.k); c.got++; ev.push({ e: 'nut', i, k: q.k, x: q.x, y: q.y, z: q.z }); if (c.mouth.length === room) c.full = 2; }
}
function reach(G, c) {                            // the hiding place or leaf pile within reach
  if (c.mode === 'air' || c.swim) return null; let best = null, m = 1.55; const y = c.y + .35;
  for (const s of G.spots) { const dx = c.x - s.x, dy = y - s.y, dz = c.z - s.z; if (Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6 || Math.abs(dy) > 1.5) continue; if ((s.nx || s.nz) && dx * s.nx + dz * s.nz < -.35) continue; const d = Math.hypot(dx, dy, dz); if (d < m) { m = d; best = { spot: s }; } }
  for (const p of G.piles) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < Math.min(m, 1.5) && Math.abs(c.y - p.y) < 1) { m = d; best = { pile: p }; } } return best;
}
function busy(G, c, i, a, dt, ev) {
  c.near = c.stun ? null : reach(G, c); const s = c.near?.spot, p = c.near?.pile, held = a?.b ? 'bury' : a?.d ? 'dig' : null; if (!held) c.held = false;
  c.whiff = 0; for (const id in G.stash) { const h = G.stash[id]; if (h.by === i) continue; const q = park.spots[id], r = SMELL[q.safe] * noseOf(c) * (TYPES[G.squirrels[h.by].type].faint ?? 1); if (!r) continue; const d = Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z); c.whiff = Math.max(c.whiff, clamp(1.15 - d / r, 0, 1)); }
  if (c.work && (!held || held !== c.work.what || (c.work.spot ?? c.work.pile) !== (s ?? p))) c.work = null;
  if (!c.work && held && !c.held && c.near && !c.stun && c.move < .55) {
    const h = s && G.stash[s.id], no = why => { c.held = true; ev.push({ e: 'no', i, why, by: h?.by }); };
    if (held === 'bury') { if (p) return no('pile'); if (!c.mouth.length) return no('empty'); if (h && h.by !== i) return no('theirs'); if (h && h.nuts.length >= s.room) return no('spotfull'); }
    else if (c.mouth.length >= TYPES[c.type].mouth) return no(h && h.by !== i ? 'room' : 'full');
    c.work = { what: held, spot: s, pile: p, t: 0, of: digTime(c, s ?? { safe: 1 }) * (held === 'dig' && !p ? 1.35 : 1) };
  }
  if (!c.work || (c.work.t += dt) < c.work.of) return; const w = c.work; c.work = null; c.held = true; const room = TYPES[c.type].mouth - c.mouth.length;
  if (w.pile) { if (w.pile.full) { const k = draw(G.rnd, PILE); w.pile.full = false; w.pile.wait = 45; c.mouth.push(k); c.got++; ev.push({ e: 'found', i, k, pile: w.pile }); } else ev.push({ e: 'nothing', i, pile: w.pile }); return; }
  const h = G.stash[s.id]; if (w.what === 'bury') { if (h && h.by !== i) return ev.push({ e: 'no', i, why: 'theirs', by: h.by }); const q = G.stash[s.id] ??= { by: i, nuts: [] }; c.mouth.sort((a, b) => NUTS[b][1] - NUTS[a][1]); const put = c.mouth.splice(0, s.room - q.nuts.length); q.nuts.push(...put); score(G); return ev.push({ e: 'bury', i, n: put.length, pts: worth(put), spot: s }); }
  if (!h) return ev.push({ e: 'nothing', i, spot: s }); h.nuts.sort((a, b) => NUTS[b][1] - NUTS[a][1]); const take = h.nuts.splice(0, room); c.mouth.push(...take); if (!h.nuts.length) delete G.stash[s.id]; score(G);
  if (h.by === i) return ev.push({ e: 'undo', i, n: take.length, spot: s }); c.stole += take.length; G.squirrels[h.by].lost += take.length; ev.push({ e: 'steal', i, from: h.by, n: take.length, pts: worth(take), spot: s });
}
