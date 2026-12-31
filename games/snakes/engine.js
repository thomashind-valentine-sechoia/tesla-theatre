// The rules, with no drawing in them. Squares are 1 to 100, row 0 is the beach and row 9 is the summit.
export const PIECES = ['monkey', 'dog', 'robot', 'hog'];
export const LAST = 100;
export const cell = n => { const r = Math.floor((n - 1) / 10), i = (n - 1) % 10; return { c: r % 2 ? 9 - i : i, r }; };
export const square = (c, r) => r * 10 + (r % 2 ? 9 - c : c) + 1;

// ---- A new mountain every game ----
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const W = 1.36;                                   // squares are wider than they are deep, so distances are measured that way
const gap = (p, q, a, b) => {                     // shortest distance between two straight runs
  const P = [p, q, a, b].map(n => { const { c, r } = cell(n); return [c * W, r]; }), sub = (u, v) => [u[0] - v[0], u[1] - v[1]], x = (u, v) => u[0] * v[1] - u[1] * v[0];
  const side = (u, v, w) => Math.sign(x(sub(v, u), sub(w, u)));
  if (side(P[0], P[1], P[2]) !== side(P[0], P[1], P[3]) && side(P[2], P[3], P[0]) !== side(P[2], P[3], P[1])) return 0;
  const d = (o, u, v) => { const e = sub(v, u), f = sub(o, u), k = Math.max(0, Math.min(1, (f[0] * e[0] + f[1] * e[1]) / (e[0] ** 2 + e[1] ** 2))); return Math.hypot(f[0] - e[0] * k, f[1] - e[1] * k); };
  return Math.min(d(P[0], P[2], P[3]), d(P[1], P[2], P[3]), d(P[2], P[0], P[1]), d(P[3], P[0], P[1]));
};
// How many rows each one climbs or drops, and where its top may be.
const PLAN = [['snake', 5, 8, 9], ['ladder', 5, 6], ['ladder', 3, 4], ['slide', 4, 6], ['snake', 3, 5, 9], ['snake', 3, 5], ['slide', 2, 3], ['ladder', 3, 4], ['ladder', 2, 3, 3], ['snake', 2, 4], ['snake', 2, 3], ['ladder', 2, 3], ['ladder', 1, 2], ['snake', 1, 2], ['ladder', 1, 2]];
export function makeBoard(seed) {
  for (let go = 0; ; go++) {
    const rand = rng(seed + go * 7919), pick = (a, b) => a + Math.floor(rand() * (b - a + 1)), runs = [];
    for (const [kind, lo, hi, top] of PLAN) {
      for (let t = 0; t < 260; t++) {
        const rows = pick(lo, hi), up = top ?? pick(rows, 9), down = up - rows; if (down < 0) continue;
        const c = pick(0, 9), slant = kind === 'ladder' ? 3 : 4, b = square(c + pick(-slant, slant), down), a = square(c, up);
        const far = cell(b).c; if (far < 0 || far > 9 || a > 98 || b < 2 || cell(b).r !== down) continue;
        if (Math.abs(far - c) > rows * 1.6 + 1) continue;
        if (kind !== 'ladder' && runs.filter(r => r.kind !== 'ladder' && cell(r.from).r === up).length > 1) continue;   // two ways down in a row is plenty
        if (runs.some(r => gap(a, b, r.from, r.to) < .98)) continue;
        runs.push(kind === 'ladder' ? { kind, from: b, to: a } : { kind, from: a, to: b }); break;
      }
    }
    const n = k => runs.filter(r => r.kind === k).length;
    if (go < 400 ? n('ladder') >= 6 && n('snake') >= 5 && n('slide') >= 2 : runs.length >= 10) return { seed, runs };
  }
}

// ---- Playing ----
const fair = () => { let v; do v = crypto.getRandomValues(new Uint8Array(1))[0]; while (v >= 252); return v % 6 + 1; };
export const newGame = (people, seed) => ({ board: makeBoard(seed), players: people.map(p => ({ ...p, at: 0, rolls: 0 })), turn: 0, phase: 'roll', n: 1, die: null, from: 0, to: 0, end: 0, ride: null, again: false, over: null });
export const alive = g => g.players.map((_, i) => i).filter(i => !g.players[i].out);
// Rolling too many at the top turns the piece round and walks it back.
export const steps = (from, die) => Array.from({ length: die }, (_, i) => { const n = from + i + 1; return n > LAST ? 2 * LAST - n : n; });
export function roll(g, die = fair()) {
  if (g.phase !== 'roll') return false;
  const p = g.players[g.turn]; p.rolls++; g.die = die; g.from = p.at; g.to = steps(p.at, die).at(-1); g.ride = g.board.runs.find(r => r.from === g.to) ?? null;
  g.end = g.ride ? g.ride.to : g.to; g.again = die === 6 && g.end !== LAST; g.phase = 'move'; return true;
}
export function go(g) {                           // the piece belongs on its new square from here on, and the screen catches up
  if (g.phase !== 'move') return false;
  g.players[g.turn].at = g.end; g.phase = 'moving'; return true;
}
export function next(g) {
  if (g.phase !== 'moving') return false; const p = g.players[g.turn];
  if (p.at === LAST) { g.phase = 'over'; g.over = { i: g.turn }; return true; }
  pass(g, g.again); return true;
}
function pass(g, again) {
  const n = g.players.length; g.n++; g.phase = 'roll'; g.die = null; g.ride = null; g.again = false;
  if (!again) do g.turn = (g.turn + 1) % n; while (g.players[g.turn].out);
}
export function remove(g, i) {
  if (g.phase === 'over' || g.players[i].out) return; g.players[i].out = true;
  const left = alive(g); if (left.length < 2) { g.phase = 'over'; g.over = { i: left[0] ?? null, alone: true }; } else if (g.turn === i) pass(g, false);
}
export const places = g => alive(g).sort((a, b) => g.players[b].at - g.players[a].at);
