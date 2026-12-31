// The rules, with no drawing and no phones in it. host.js calls step() on every frame; stage.js draws what it finds here.
// Play area: x from -8 to 8, y from 0 to 6. Letter rounds use it as a wall of air, mouse rounds as the big board.
import { LEVELS } from './words.js';
export const W = 8, H = 6, FLIGHT = .42;          // seconds a drop of water spends in the air
export const DRAIN = 1 / 3, REFILL = 1 / 1.5;     // a full trunk lasts 3 seconds and takes 1.5 to fill
export const FULL = 6;                            // seconds of good aim that fill a bucket
export const TIMES = { ready: 4, bucket: 40, won: 4, guess: 25, mice: 60, steal: 15, stole: 4.5 };
export const MICE = { brown: { pts: 10, speed: 2.5 }, white: { pts: 20, speed: 4 }, gold: { pts: 50, speed: 5.6 } };
export const HOLES = [[-6.4, 1], [-3.9, 4.7], [-1.6, 2.1], [1.2, 4.9], [2.6, 1.1], [5, 3.6], [6.7, 1.2], [-6.6, 4.4]];
const EMIT = 1 / 30, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const alive = g => g.players.map((p, i) => i).filter(i => !g.players[i].out);
export const lettersOf = (g, i) => g.slots.flatMap((s, k) => s.own === i ? [k] : []);
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function newGame(people, level, word, rand = Math.random) {
  const g = {
    level, word, round: 0, hunt: 0, news: null, pass: [], over: null,
    players: people.map(p => ({ ...p, out: null, score: 0, fill: 0, know: {} })),
    slots: [...word].map(l => ({ l, own: null })), order: shuffle([...word].map((_, i) => i), rand),
  };
  ready(g, 'bucket'); return g;
}
const go = (g, phase) => { g.phase = phase; g.t = TIMES[phase] ?? 0; g.late = false; };
function ready(g, next) {
  g.next = next; go(g, 'ready'); g.packets = []; g.mice = []; g.clock = 0;
  g.players.forEach(p => { p.fill = 0; p.score = 0; p.emit = 0; });
}
export const resume = g => {                      // after the page was reloaded, start the current round again
  g.packets = []; g.mice = [];
  if (g.phase === 'bucket' || g.phase === 'mice' || g.phase === 'ready') ready(g, g.phase === 'ready' ? g.next : g.phase);
};
const give = (g, slot, i) => { g.slots[slot].own = i; g.players[i].know[slot] = g.slots[slot].l; };

// Everyone gets the same path and the same speed, just from a different place on it.
export function bucketAt(g, i) {
  const n = g.players.length, s = LEVELS[g.level].speed, t = g.clock * s, r = g.round * 1.7, f = i / n * Math.PI * 2;
  return { x: 6.7 * Math.sin(t * .62 + f + r), y: 3.1 + 2.3 * Math.sin(t * .93 + f * 2 + r * 2 + .6) * Math.cos(t * .21 + r) };
}

// inputs[i] = { x, y, fire }. Returns the things that just happened, for sounds and splashes.
export function step(g, dt, inputs, rand = Math.random) {
  const ev = []; g.t -= dt;
  if (g.phase === 'bucket' || g.phase === 'mice') {
    g.clock += dt; water(g, dt, inputs, ev);
    if (g.phase === 'mice') mice(g, dt, ev, rand);
    score(g, ev);
  } else if (g.t <= 0) {
    if (g.phase === 'ready') { go(g, g.next); ev.push({ e: 'go' }); }
    else if (g.phase === 'won') { g.round++; g.round < g.slots.length ? ready(g, 'bucket') : cut(g, ev); }
    else if (g.phase === 'steal') { const s = g.slots.flatMap((s, k) => s.own !== g.thief ? [k] : []); steal(g, g.thief, s[Math.floor(rand() * s.length)], ev); }
    else if (g.phase === 'stole') talk(g);
    else if (g.phase === 'guess') hunt(g);
  }
  return ev;
}
const hunt = g => { g.hunt++; ready(g, 'mice'); };
const talk = g => { g.pass = []; go(g, 'guess'); };
function water(g, dt, inputs, ev) {
  for (const i of alive(g)) {
    const p = g.players[i], a = inputs[i];
    if (!a?.fire) { p.emit = 0; continue; }
    p.emit += dt;
    while (p.emit >= EMIT) { p.emit -= EMIT; g.packets.push({ i, x: clamp(a.x, -W, W), y: clamp(a.y, 0, H), t: p.emit }); }
  }
  for (const d of g.packets) {
    const before = d.t; d.t += dt;
    if (before >= FLIGHT || d.t < FLIGHT) continue;
    const p = g.players[d.i];
    if (g.phase === 'bucket') {
      const b = bucketAt(g, d.i);
      if (Math.abs(d.x - b.x) < 1.15 && Math.abs(d.y - b.y) < .95) { d.hit = true; p.fill = Math.min(1, p.fill + EMIT / FULL); ev.push({ e: 'fill', i: d.i, d }); }
    } else {
      d.hit = true; ev.push({ e: 'splash', i: d.i, d });
      const m = g.mice.find(m => m.up && !m.by && Math.hypot(m.x - d.x, (m.y + .15 - d.y) * 1.1) < .8);
      if (m) { m.by = d.i + 1; m.gone = 0; p.score += MICE[m.kind].pts; ev.push({ e: 'mouse', i: d.i, m }); }
    }
  }
  g.packets = g.packets.filter(d => d.t < (d.hit ? FLIGHT : FLIGHT + .55) && !g.players[d.i].out);
}
function mice(g, dt, ev, rand) {
  const live = g.mice.filter(m => !m.by).length, want = 3 + alive(g).length;
  g.wait = (g.wait ?? 0) - dt;
  if (live < want && g.wait <= 0) {
    const [a, b] = shuffle(HOLES.map((_, i) => i), rand), r = rand(), kind = r < .08 ? 'gold' : r < .34 ? 'white' : 'brown';
    const [x, y] = HOLES[a], [tx, ty] = HOLES[b];
    g.mice.push({ id: g.ids = (g.ids ?? 0) + 1, kind, x, y, sx: x, sy: y, tx, ty, k: -.12, len: Math.hypot(tx - x, ty - y), bend: (rand() - .5) * 3.4, up: false, face: 0, by: 0 });
    g.wait = .18 + rand() * .3; ev.push({ e: 'pop' });
  }
  for (const m of g.mice) {
    if (m.by) { m.gone += dt; continue; }
    m.k += dt * MICE[m.kind].speed * LEVELS[g.level].speed / Math.max(3, m.len);
    const k = clamp(m.k, 0, 1), arc = Math.sin(k * Math.PI) * m.bend, nx = -(m.ty - m.sy) / m.len, ny = (m.tx - m.sx) / m.len;
    const x = m.sx + (m.tx - m.sx) * k + nx * arc, y = clamp(m.sy + (m.ty - m.sy) * k + ny * arc, .3, H - .3);
    if (k > 0 && k < 1) m.face = Math.atan2(y - m.y, x - m.x) || m.face;
    m.x = x; m.y = y; m.up = m.k > -.04 && m.k < 1.02;
  }
  g.mice = g.mice.filter(m => m.by ? m.gone < 1.5 : m.k < 1.1);
}
function score(g, ev) {                           // has anybody won the round?
  const on = alive(g), key = g.phase === 'bucket' ? 'fill' : 'score', top = Math.max(...on.map(i => g.players[i][key]));
  const best = on.filter(i => g.players[i][key] > top - 1e-6), full = key === 'fill' && top >= 1 - 1e-6;
  if (!full && g.t > 0) return;
  if (best.length > 1 && !(full && g.late) && g.t > -20) {     // a tie: play on until somebody leads
    if (!g.late) { g.late = true; if (g.t > 0) g.t = 0; ev.push({ e: 'tie' }); if (full) best.forEach(i => { g.players[i].fill = .9; }); }
    return;
  }
  if (!top && key === 'score') { g.news = { k: 'nobody' }; go(g, 'stole'); return; }
  const i = best.length > 1 ? best[g.round % best.length] : best[0];
  if (key === 'fill') { const slot = g.order[g.round]; give(g, slot, i); g.news = { k: 'won', i, slot }; go(g, 'won'); ev.push({ e: 'won', i }); }
  else { g.thief = i; g.news = null; go(g, 'steal'); ev.push({ e: 'best', i }); }
}
function cut(g, ev) {                             // all the letters are out: anyone without one leaves
  const gone = alive(g).filter(i => !lettersOf(g, i).length);
  gone.forEach(i => { g.players[i].out = 'none'; ev.push({ e: 'out', i }); });
  g.news = { k: 'cut', gone }; if (!last(g, ev)) talk(g);
}
function last(g, ev) {                            // one player left holds every letter
  const on = alive(g); if (on.length > 1) return false;
  g.over = { i: on[0] ?? null, how: 'last' }; go(g, 'over'); ev.push({ e: 'over' }); return true;
}
export function steal(g, i, slot, ev = []) {
  const s = g.slots[slot]; if (g.phase !== 'steal' || g.thief !== i || !s || s.own === i) return false;
  const from = s.own; give(g, slot, i);
  const gone = from !== null && !lettersOf(g, from).length; g.news = { k: 'stole', i, from, slot, gone };
  ev.push({ e: 'stole', i, from }); if (gone) { g.players[from].out = 'none'; ev.push({ e: 'out', i: from }); }
  if (!last(g, ev)) go(g, 'stole'); return true;
}
export const canGuess = (g, i) => g.round >= g.slots.length && g.phase !== 'over' && g.phase !== 'ready' && !g.players[i].out;
export function guess(g, i, word, ev = []) {
  if (!canGuess(g, i)) return false;
  if (word === g.word) { g.over = { i, how: 'guess' }; go(g, 'over'); ev.push({ e: 'over' }); return true; }
  remove(g, i, 'guess', ev); return true;
}
export function remove(g, i, why, ev = []) {      // out of the game; what they held is shared among the rest
  if (g.players[i].out || g.phase === 'over') return;
  const held = lettersOf(g, i); g.players[i].out = why; ev.push({ e: 'out', i }); g.packets = g.packets.filter(d => d.i !== i);
  const on = alive(g); if (!on.length) { last(g, ev); return; }
  held.forEach(k => { const to = [...on].sort((a, b) => lettersOf(g, a).length - lettersOf(g, b).length)[0]; give(g, k, to); });
  g.flash = { i, why, n: held.length, id: (g.flash?.id ?? 0) + 1 };
  if (on.length === 1) {                          // during the letter rounds some letters may not be won yet
    g.slots.forEach((s, k) => { if (s.own === null) give(g, k, on[0]); }); last(g, ev); return;
  }
  if (g.phase === 'steal' && g.thief === i) { g.news = null; talk(g); }
  if (g.phase === 'guess') checkPass(g);
}
export function pass(g, i) { if (g.phase === 'guess' && !g.players[i].out) { if (!g.pass.includes(i)) g.pass.push(i); checkPass(g); return true; } return false; }
const checkPass = g => { if (alive(g).every(i => g.pass.includes(i))) hunt(g); };

// ---- An elephant played by the car ----
export function bot(g, i, b, dt, rand = Math.random) {   // b keeps its own state between calls; returns an input
  b.x ??= 0; b.y ??= 3; b.w ??= 1; b.n = (b.n ?? 0) + dt; b.t = (b.t ?? 0) + dt;
  if (g.phase !== 'bucket' && g.phase !== 'mice') { b.w = 1; b.suck = false; return { x: b.x, y: b.y, fire: false, suck: false, w: b.w }; }
  let to = null;
  if (g.phase === 'bucket') to = bucketAt({ ...g, clock: g.clock + FLIGHT }, i);
  else {
    let m = g.mice.find(m => m.id === b.id && m.up && !m.by && m.k < .9);
    if (!m) { m = g.mice.filter(m => m.up && !m.by && m.k < .75).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[Math.floor(rand() * 2)]; b.id = m?.id; }
    if (m) { const v = MICE[m.kind].speed * FLIGHT; to = { x: m.x + Math.cos(m.face) * v, y: m.y + Math.sin(m.face) * v }; }
  }
  if (b.n > .7) { b.n = 0; b.ex = (rand() - .5) * 2.7; b.ey = (rand() - .5) * 2.2; }
  if (to) { const k = 1 - Math.exp(-dt * 4.2); b.x += (to.x + (b.ex ?? 0) - b.x) * k; b.y += (to.y + (b.ey ?? 0) - b.y) * k; }
  if (b.w <= 0) b.suck = true; if (b.suck && b.w >= (b.fillTo ??= .55 + rand() * .45)) { b.suck = false; b.fillTo = null; }
  const fire = !b.suck && !!to; b.w = clamp(b.w + dt * (b.suck ? REFILL : fire ? -DRAIN : 0), 0, 1);
  return { x: b.x, y: b.y, fire: fire && b.w > 0, suck: b.suck, w: b.w };
}
export function botGuess(g, i, rand = Math.random) {     // only when it has seen most of the word and one answer is left
  const know = g.players[i].know, n = Object.keys(know).length; if (n < g.word.length * .7 || rand() < .4) return null;
  const fits = LEVELS[g.level].words.filter(w => w.length === g.word.length && Object.entries(know).every(([k, l]) => w[k] === l));
  return fits.length === 1 ? fits[0] : null;
}
