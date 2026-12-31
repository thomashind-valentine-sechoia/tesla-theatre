// The rules, with no drawing and no phones in them. host.js calls step() on every frame.
import { LEVELS } from './words.js';
export const TIMES = { pick: 20, ready: 3.2, draw: 80, show: 7.5 }, MAX = 6, CAR = 'car';

const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9 -]/g, '').replace(/^(a|an|the)\s+/, '').replace(/[ -]/g, '');
const same = (a, b) => a === b || a + 's' === b || b + 's' === a;
export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let was = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const up = row[j]; row[j] = Math.min(up + 1, row[j - 1] + 1, was + (a[i - 1] !== b[j - 1])); was = up; } }
  return row[b.length];
}
export function judge(text, words) {              // 'right', 'close' or 'wrong'
  const t = plain(text), all = words.map(plain); if (!t) return 'wrong';
  if (all.some(w => same(t, w))) return 'right';
  return all.some(w => w.length > 3 && distance(t, w) <= (w.length > 7 ? 2 : 1)) ? 'close' : 'wrong';
}

export const player = (g, pid) => g.players.find(p => p.pid === pid);
export const nameOf = (g, pid) => pid === CAR ? 'The car' : player(g, pid)?.name ?? 'Someone';
export const guessers = g => g.players.filter(p => p.pid !== g.drawer);
export const mask = g => [...g.word].map((c, i) => !/[a-z0-9]/i.test(c) ? c : g.shown.includes(i) ? c.toUpperCase() : '_').join('');

export function newGame(people, { rounds = 2, car = false } = {}, id = '') {
  const g = { id, players: people.map(p => ({ pid: p.pid, name: p.name, c: p.c, score: 0 })), rounds, car, round: 0, turn: 0, queue: [], solved: {}, last: {}, shown: [], word: '', also: [] };
  next(g); return g;
}
function next(g) {
  if (!g.queue.length) {
    if (g.round >= g.rounds) { g.phase = 'over'; g.drawer = null; g.t = 0; return; }
    g.round++; const alone = g.players.length < 2;    // one person on their own guesses what the car draws
    g.queue = [...(alone ? [] : g.players.map(p => p.pid)), ...(alone ? [CAR, CAR, CAR] : g.car ? [CAR] : [])];
  }
  g.drawer = g.queue.shift(); g.turn++; g.solved = {}; g.last = {}; g.shown = []; g.word = ''; g.also = []; g.level = 'easy'; g.choices = null; g.why = null;
  go(g, 'pick');
}
const go = (g, phase) => { g.phase = phase; g.t = TIMES[phase]; };
export function choose(g, pid, k) {
  if (g.phase !== 'pick' || pid !== g.drawer || !g.choices?.[k]) return false;
  const c = g.choices[k]; Object.assign(g, { word: c.word, also: c.also, level: c.level }); go(g, 'ready'); return true;
}
export const worth = g => Math.round((50 + 50 * Math.max(0, g.t) / TIMES.draw) * LEVELS[g.level].times / 5) * 5;
export function guess(g, pid, text) {
  if (g.phase !== 'draw' || pid === g.drawer || !player(g, pid) || g.solved[pid]) return { k: 'late' };
  const k = judge(text, [g.word, ...g.also]);
  if (k === 'right') { const pts = worth(g); g.solved[pid] = pts; player(g, pid).score += pts; g.last[pid] = { k, pts }; return { k, pts, place: Object.keys(g.solved).length }; }
  g.last[pid] = { k, text: k === 'close' ? '' : text, n: (g.last[pid]?.n ?? 0) + 1 };   // a near miss would give the word away
  return { k };
}
export function finish(g, why) {
  if (g.phase !== 'draw' && g.phase !== 'pick' && g.phase !== 'ready') return;
  if (g.phase !== 'draw') { next(g); return; }
  const from = guessers(g), sum = Object.values(g.solved).reduce((a, b) => a + b, 0), p = player(g, g.drawer);
  g.earned = p && from.length ? Math.round(sum / from.length / 2 / 5) * 5 : 0;     // half of the average guess
  if (p) p.score += g.earned;
  g.why = why; go(g, 'show');
}
// Returns what just happened. on(pid) says whether that phone is still there.
export function step(g, dt, on, rand = Math.random) {
  const ev = []; if (g.phase === 'over') return ev;
  g.t -= dt; const there = g.drawer === CAR || on(g.drawer);
  g.away = there ? 0 : (g.away ?? 0) + dt;
  if (g.away > (g.phase === 'draw' ? 14 : 5) && g.phase !== 'show') { g.away = 0; finish(g, 'left'); return ['gone']; }
  if (g.phase === 'draw') {
    const letters = [...g.word].flatMap((c, i) => /[a-z0-9]/i.test(c) ? [i] : []), n = letters.length;
    const due = n < 4 ? 0 : (g.t < TIMES.draw * .5) + (g.t < TIMES.draw * .25) + (n > 8 && g.t < TIMES.draw * .35) + (n > 8 && g.t < TIMES.draw * .15);
    if (g.shown.length < due) { const left = letters.filter(i => !g.shown.includes(i)); g.shown.push(left[Math.floor(rand() * left.length)]); ev.push('hint'); }
    const waiting = guessers(g).filter(p => !g.solved[p.pid] && on(p.pid));
    if (!waiting.length && Object.keys(g.solved).length) { finish(g, 'all'); ev.push('show'); }
    else if (g.t <= 0) { finish(g, 'time'); ev.push('show'); }
  } else if (g.t <= 0) {
    if (g.phase === 'pick') choose(g, g.drawer, 0);
    else if (g.phase === 'ready') { go(g, 'draw'); ev.push('go'); }
    else if (g.phase === 'show') { next(g); ev.push(g.phase === 'over' ? 'over' : 'next'); }
  }
  return ev;
}
export function join(g, p) { g.players.push({ pid: p.pid, name: p.name, c: p.c, score: 0 }); if (g.phase !== 'over' && g.players.length > 1) g.queue.push(p.pid); }
export function remove(g, pid) {
  g.players = g.players.filter(p => p.pid !== pid); g.queue = g.queue.filter(q => q !== pid); delete g.solved[pid];
  if (!g.players.length) { g.phase = 'over'; return; }
  if (g.drawer === pid && g.phase !== 'over') { if (g.phase === 'draw') finish(g, 'left'); else if (g.phase !== 'show') next(g); }
}
export const ranking = g => [...g.players].sort((a, b) => b.score - a.score);
