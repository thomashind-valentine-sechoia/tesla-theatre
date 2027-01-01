// The rules. Nothing here draws or makes a sound. Heights are in metres on the car screen; notes are semitones above a player's own bottom note.
import { SONGS, ENDLESS, solfa } from './songs.js';
export const SEATS = ['#ff5347', '#3fb4ff', '#ffc928', '#b47aff'], MAX = 4, STEP = .36, FLOOR = .46, BALL = .42, LIVES = 3;
export const MODES = { battle: 'Battle', turns: 'Take turns', harmony: 'Harmony' }, LEVELS = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const HOLE = { easy: .99, normal: .84, hard: .7 }, BEAT = { easy: 1.5, normal: 1.22, hard: .98 }, EARLY = .3, LATE = .06, LEAD = 6;
export const height = v => 1.75 + v * STEP, tolerance = r => r - BALL + .07;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const mod = (a, n) => ((a % n) + n) % n;

// Chord notes under a tune note, so several people can sing different notes that sound right together.
const CHORDS = [[0, 4, 7], [7, 11, 2], [5, 9, 0]], HOME = { 0: 0, 2: 1, 4: 0, 5: 2, 7: 0, 9: 2, 11: 1 };
const PART = [null, -6, -10, -14];                // the lowest note each harmony part uses; every part spans 11 semitones
function under(n, root, before, taken, from) {
  const chord = CHORDS[HOME[mod(n - root, 12)] ?? 0].map(c => mod(c + root, 12)), all = []; for (let k = Math.min(n - 1, from + 11); k >= from; k--) if (chord.includes(mod(k, 12)) && !taken.includes(k)) all.push(k);
  return all.reduce((a, b) => Math.abs(b - before) < Math.abs(a - before) ? b : a, all[0]);
}

// Everyone sings in one shared key, each in their own octave. The key picked is the one that strains the group least.
function tune(players) {
  let best = null; for (let pc = 0; pc < 12; pc++) { let worst = 0; const at = players.map(p => { const want = p.mid - (p.lo + p.hi) / 2, b = pc + 12 * Math.round((want - pc) / 12); worst = Math.max(worst, Math.abs(b - want)); return b; }); if (!best || worst < best.worst) best = { worst, at }; }
  players.forEach((p, i) => { p.base = best.at[i]; });
}
const times = streak => streak >= 8 ? 3 : streak >= 4 ? 2 : 1, most = n => { let s = 0; for (let i = 1; i <= n; i++) s += times(i); return s; };
export const comfy = (low, high) => low + Math.min(high - low, 16) / 2;      // the middle of what someone sings easily

export function newGame({ people, mode = 'battle', song = 'twinkle', level = 'easy', seed = 1 }) {
  const endless = song === ENDLESS, alone = people.length === 1; if (alone) mode = 'battle';
  const G = { phase: 'ready', t: -LEAD, mode, song, level, endless, solo: alone, walls: [], rand: rng(seed), next: 0, made: 0, n: 7, count: 4, hole: HOLE[level], team: { hits: 0, total: 0, score: 0, lives: 5 },
    players: people.map(p => ({ pid: p.pid, name: p.name, seat: p.seat, mid: p.mid, y: FLOOR, v: 0, note: null, quiet: 9, score: 0, streak: 0, top: 0, hits: 0, total: 0, perfect: 0, lives: LIVES, out: false, prev: null, lo: 0, hi: 12 })) };
  if (!endless) {
    const S = SONGS[song], P = G.players, all = S.lines.flat(); let t = 0, i = 0;
    S.lines.forEach((line, l) => { line.forEach((s, k) => { G.walls.push(wall(G, t, s.n, s.text, l, S.root, i++)); t += BEAT[level] * s.beats; }); if (mode === 'turns') t += .5; });
    for (const p of P) { const mine = G.walls.map(w => w.notes[p.pid]).filter(n => n !== undefined); p.own = mine.length; p.weight = 1; if (mine.length) { p.lo = Math.min(...mine); p.hi = Math.max(...mine); } }
    if (mode === 'turns') { const sum = P.reduce((a, p) => a + most(p.own), 0); for (const p of P) if (p.own) p.weight = sum / P.length / most(p.own); }      // lines differ in length, so a perfect singer scores the same whichever they get
    G.end = t + 1.2;
  } else { G.end = Infinity; for (const p of G.players) { p.weight = 1; if (mode === 'harmony') { const k = G.players.indexOf(p); if (k) { p.lo = PART[k]; p.hi = PART[k] + 11; } } } while (G.made < 6) more(G); }
  tune(G.players); return G;
}
const lane = (p, n) => height(n - p.lo + (12 - (p.hi - p.lo)) / 2);
export const holeY = (G, w, p) => w.notes[p.pid] === undefined ? null : Math.min(lane(p, w.notes[p.pid]), height(12));
function wall(G, at, n, text, line, root, i) {
  const live = G.players.filter(p => !p.out), w = { id: i, at, text, line, n, hole: G.hole, notes: {}, best: {}, done: {}, over: false };
  if (G.mode === 'turns') { const p = live[(G.endless ? i : line) % live.length]; if (p) w.notes[p.pid] = n; }
  else if (G.mode === 'harmony') { const taken = [n]; live.forEach((p, k) => { const m = k ? under(n, root, p.prev ?? n - [0, 4, 7, 11][k], taken, PART[k]) : n; taken.push(m); p.prev = m; w.notes[p.pid] = m; }); }
  else for (const p of live) w.notes[p.pid] = n;
  return w;
}
const PENTA = [0, 2, 4, 7, 9, 12], FULL = [0, 2, 4, 5, 7, 9, 11, 12];
function more(G) {                                // surprise notes: small steps at first, then bigger jumps, smaller holes and less time
  const k = G.made++, hard = Math.min(1, k / 45), set = k < 14 ? PENTA : FULL, far = k < 8 ? 4 : 5 + hard * 7; let n; do n = set[Math.floor(G.rand() * set.length)]; while (n === G.n || Math.abs(n - G.n) > far);
  G.hole = HOLE[G.level] - .2 * hard * (HOLE[G.level] - .55) / .44; G.n = n; G.walls.push(wall(G, G.next, n, solfa(n), 0, 0, k)); G.next += BEAT[G.level] * (1.6 - .7 * hard);
}

// The note a player is on, as a place on the same scale as the holes.
export const heard = (p, midi) => Math.max(-3.2, Math.min(15, midi - p.base - p.lo + (12 - (p.hi - p.lo)) / 2));
// How a ball follows a voice. It waits a moment when the voice stops, because words have gaps in them, then drops.
export function follow(p, v, dt) {
  if (v !== null) { p.quiet = 0; p.v = 0; p.y += (height(v) - p.y) * (1 - Math.exp(-15 * dt)); p.want = v; }
  else if ((p.quiet += dt) > .24) { p.v = Math.min(9, p.v + 13 * dt); p.y -= p.v * dt; if (p.y <= FLOOR) { p.y = FLOOR; p.v = p.v > 3 ? -p.v * .35 : 0; } }
}

export function step(G, dt, voices) {
  const ev = []; if (G.phase === 'over') { for (const p of G.players) follow(p, null, dt); return ev; } G.t += dt;
  if (G.phase === 'ready') { const c = Math.ceil(-G.t - 2); if (c < G.count && c > 0) { G.count = c; ev.push({ e: 'count', n: c }); } if (G.t >= -2) { G.phase = 'run'; ev.push({ e: 'go' }); } }
  for (const p of G.players) {
    const m = voices.get(p.pid); p.note = m == null || p.out ? null : heard(p, m);
    const w = G.walls.find(w => w.done[p.pid] === undefined && w.notes[p.pid] !== undefined), at = w && G.t - w.at, hit = w && at > -.16 && w.best[p.pid] <= tolerance(w.hole);
    follow(p, p.note, dt); if (hit) p.y += (holeY(G, w, p) + Math.max(-.1, Math.min(.1, p.y - holeY(G, w, p))) - p.y) * (1 - Math.exp(-25 * dt));      // once it has earned the gap, it goes through the gap
    if (!w || at < -EARLY) continue;
    const off = p.y - holeY(G, w, p); if (w.best[p.pid] === undefined || Math.abs(off) < w.best[p.pid]) { w.best[p.pid] = Math.abs(off); } if (at < LATE) continue;
    const room = tolerance(w.hole), err = w.best[p.pid], ok = err <= room; w.done[p.pid] = ok; p.total++; G.team.total++;
    if (ok) {
      const perfect = err < room * .34; p.hits++; p.streak++; p.top = Math.max(p.top, p.streak); if (perfect) p.perfect++; const x = times(p.streak), pts = Math.round((100 + 50 * (1 - err / room)) * x * p.weight / 5) * 5; p.score += pts; G.team.hits++; G.team.score += pts; ev.push({ e: 'pass', p, w, perfect, pts });
    } else {
      p.streak = 0; if (G.endless) { if (G.mode === 'harmony') G.team.lives--; else if (--p.lives <= 0) p.out = true; } ev.push({ e: 'miss', p, w, why: p.quiet > .24 ? 'quiet' : off < 0 ? 'low' : 'high' }); if (p.out) ev.push({ e: 'out', p });
    }
  }
  for (const w of G.walls) if (!w.over && G.t > w.at + LATE) { w.over = true; const all = Object.values(w.done); ev.push({ e: 'wall', w, all: all.length > 1 && all.every(Boolean) }); }
  if (G.endless) {
    const live = G.players.filter(p => !p.out); while (live.length && G.walls.filter(w => !w.over).length < 6) more(G); while (G.walls.length && G.walls[0].at < G.t - 4) G.walls.shift();
    for (const w of G.walls) if (!w.over) for (const p of G.players) if (p.out && w.done[p.pid] === undefined) { delete w.notes[p.pid]; if (G.mode === 'turns' && !Object.keys(w.notes).length && live.length) w.notes[live[w.id % live.length].pid] = w.n; }
    if (G.end === Infinity && (G.mode === 'harmony' ? G.team.lives <= 0 : !live.length || (!G.solo && live.length === 1))) G.end = G.t + 1.6;
  }
  if (G.t >= G.end) { G.phase = 'over'; ev.push({ e: 'over' }); } return ev;
}
export const ahead = (G, p) => G.walls.find(w => w.done[p.pid] === undefined && w.notes[p.pid] !== undefined);
export const ranking = G => [...G.players].sort((a, b) => (G.endless ? a.out - b.out : 0) || b.score - a.score);
export const winners = G => { const r = ranking(G); return r.filter(p => p.score === r[0].score && p.out === r[0].out); };
export const share = G => G.team.total ? G.team.hits / G.team.total : 0, stars = G => share(G) >= .9 ? 3 : share(G) >= .7 ? 2 : share(G) >= .45 ? 1 : 0;
