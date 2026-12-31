// The car as an opponent: it looks ahead, in the background so the board keeps moving smoothly.
import { newGame, moves, legal, make, undo, inCheck, square, RAYS } from './engine.js';
// ms: most time to think. slip: how far short of its best move it may settle for, in hundredths of a pawn.
const LEVELS = { easy: { depth: 2, ms: 500, slip: 130 }, medium: { depth: 3, ms: 1200, slip: 25 }, hard: { depth: 40, ms: 2200, slip: 0 } };
const MATE = 30000, VALUE = [0, 100, 320, 332, 500, 950, 0], WEIGHT = [0, 0, 1, 1, 2, 4, 0];

// ---- Where each piece likes to stand, seen from White's side with the far row first ----
const T = s => s.trim().split(/\s+/).map(Number);
const PLACE = [null, T(`0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 12 12 20 30 30 20 12 12 5 5 10 25 25 10 5 5 0 0 5 22 22 0 0 0 5 -3 -6 2 2 -10 -3 5 5 10 10 -22 -22 10 10 5 0 0 0 0 0 0 0 0`),
  T(`-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -35 -30 -30 -30 -30 -35 -50`),
  T(`-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 8 0 2 2 0 8 -10 -20 -10 -14 -10 -10 -14 -10 -20`),
  T(`0 0 0 0 0 0 0 0 8 12 12 12 12 12 12 8 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -3 0 3 7 7 4 0 -3`),
  T(`-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 -5 0 5 5 5 5 0 -5 -10 0 5 5 5 5 0 -10 -10 0 2 2 2 0 0 -10 -20 -10 -10 0 -5 -10 -10 -20`),
  T(`-50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -50 -40 -40 -45 -50 -50 -45 -40 -40 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -12 -20 -25 -28 -28 -25 -20 -12 10 10 -8 -18 -18 -10 10 10 18 30 14 -8 0 6 32 20`)];
const KING_END = T(`-50 -35 -25 -20 -20 -25 -35 -50 -30 -12 0 5 5 0 -12 -30 -22 0 22 30 30 22 0 -22 -20 5 32 42 42 32 5 -20 -20 5 32 42 42 32 5 -20 -22 0 20 28 28 20 0 -22 -30 -15 0 3 3 0 -15 -30 -50 -35 -28 -24 -24 -28 -35 -50`);
const PASSED = [0, 130, 85, 50, 28, 14, 8, 0], files = new Int8Array(20), back = new Int8Array(20), pawns = new Int8Array(16);

function score(P) {                              // how good the board is for the side to move
  const { b } = P; let mid = 0, end = 0, phase = 0, np = 0, bw = 0, bb = 0, big = 0; files.fill(0); back.fill(-1); back.fill(8, 10);      // 0-9 White's files, 10-19 Black's
  for (let p = 0; p < 64; p++) if (b[p] === 1 || b[p] === -1) { const s = b[p], i = (s > 0 ? 1 : 11) + (p & 7), r = p >> 3; files[i]++; if (s > 0 ? r > back[i] : r < back[i]) back[i] = r; pawns[np++] = p; }
  for (let p = 0; p < 64; p++) {
    const v = b[p]; if (!v) continue; const s = v > 0 ? 1 : -1, t = v * s, q = s > 0 ? p : p ^ 56, c = p & 7;
    let m = VALUE[t] + PLACE[t][q], e = t === 6 ? KING_END[q] : t === 1 ? VALUE[1] + 8 : VALUE[t] + PLACE[t][q]; phase += WEIGHT[t]; if (t > 1 && t < 6) big += s * VALUE[t];
    if (t === 3) { if (s > 0) bw++; else bb++; }
    if (t === 3 || t === 4) {
      let n = 0; const rays = RAYS[p]; for (let d = t === 3 ? 4 : 0, z = d + 4; d < z; d++) { const ray = rays[d]; for (let i = 0; i < ray.length; i++) { n++; if (b[ray[i]]) break; } }
      m += (n - 6) * (t === 3 ? 4 : 2); e += (n - 6) * 4;
      if (t === 4 && !files[(s > 0 ? 1 : 11) + c]) m += files[(s > 0 ? 11 : 1) + c] ? 10 : 22;
    }
    if (t === 6) {                               // pawns in front of a tucked-away king
      const i = (s > 0 ? 1 : 11) + c; if (c < 3 || c > 4) for (let f = -1; f < 2; f++) if (c + f >= 0 && c + f < 8) m += files[i + f] ? 7 : -14;
    }
    mid += s * m; end += s * e;
  }
  for (let i = 0; i < np; i++) {
    const p = pawns[i], s = b[p], c = p & 7, r = p >> 3, mine = (s > 0 ? 1 : 11) + c, his = (s > 0 ? 11 : 1) + c; let v = 0, w = 0;
    if (!files[mine - 1] && !files[mine + 1]) { v -= 12; w -= 14; } if (files[mine] > 1) { v -= 7; w -= 14; }
    let free = true; for (let q = p - 8 * s; q >= 0 && q < 64 && free; q -= 8 * s) for (let f = -1; f < 2; f++) if (c + f >= 0 && c + f < 8 && b[q + f] === -s) { free = false; break; }
    if (free) { const g = PASSED[s > 0 ? r : 7 - r]; v += g * .5; w += b[p - 8 * s] ? g * .6 : g * 1.2; }
    mid += s * v; end += s * w;
  }
  if (bw > 1) { mid += 28; end += 45; } if (bb > 1) { mid -= 28; end -= 45; }
  const k = Math.min(24, phase) / 24;
  if (!np && Math.abs(big) >= 450) {              // nothing but a win to finish: push the lone king to the edge and walk ours up to it
    const s = Math.sign(big), l = s > 0 ? P.kb : P.kw, w = s > 0 ? P.kw : P.kb, d = Math.abs((l >> 3) - 3.5) + Math.abs((l & 7) - 3.5), near = Math.abs((l >> 3) - (w >> 3)) + Math.abs((l & 7) - (w & 7));
    end += s * (d * 22 + (14 - near) * 9);
  }
  return Math.round((mid * k + end * (1 - k)) * P.turn) + 10;
}

// ---- Looking ahead ----
const SIZE = 1 << 19, keys = new Int32Array(SIZE), best = new Int32Array(SIZE), info = new Int32Array(SIZE);      // info: score, depth and whether it is exact, at least, or at most
const line = [], killers = new Int32Array(256), habit = new Int32Array(8192); let nodes = 0, stop = 0;
const order = (P, list, first, ply) => {
  const { b } = P, n = list.length, w = new Int32Array(n);
  for (let i = 0; i < n; i++) { const m = list[i], x = Math.abs(b[m >> 6 & 63]), up = m >> 12 & 7; w[i] = m === first ? 1e9 : x || m >> 15 === 1 ? 1e8 + (x || 1) * 100 - Math.abs(b[m & 63]) + up : up === 5 ? 9e7 : m === killers[ply * 2] ? 8e7 : m === killers[ply * 2 + 1] ? 7e7 : habit[(P.turn > 0 ? 0 : 4096) + (m & 4095)]; }
  return w;
};
const next = (list, w, i) => { let j = i; for (let k = i + 1; k < list.length; k++) if (w[k] > w[j]) j = k; if (j !== i) { const m = list[j], v = w[j]; list[j] = list[i]; w[j] = w[i]; list[i] = m; w[i] = v; } return list[i]; };
const clock = () => { if ((++nodes & 1023) === 0 && performance.now() > stop) throw 'time'; };

function calm(P, lo, hi, ply) {                  // play out the captures before judging
  clock(); let v = score(P); if (v >= hi || ply > 60) return v; if (v > lo) lo = v; const stand = v;
  const list = moves(P, true), w = order(P, list, 0, 0);
  for (let i = 0; i < list.length; i++) {
    const m = next(list, w, i), x = Math.abs(P.b[m >> 6 & 63]) || 1; if (!(m >> 12 & 7) && stand + VALUE[x] + 180 < lo) continue;
    const u = make(P, m); if (inCheck(P, -P.turn)) { undo(P, m, u); continue; }
    const s = -calm(P, -hi, -lo, ply + 1); undo(P, m, u);
    if (s > v) v = s; if (s > lo) lo = s; if (lo >= hi) break;
  }
  return v;
}
const repeated = P => { for (let i = line.length - 4, n = P.quiet; i >= 0 && n >= 4; i -= 2, n -= 2) if (line[i] === P.lo) return true; return false; };
function search(P, depth, lo, hi, ply, skip) {
  if (P.quiet >= 100 || repeated(P)) return 0;
  const check = inCheck(P); if (check && ply < 40) depth++;
  if (depth <= 0) return calm(P, lo, hi, ply); clock(); if (ply > 90) return score(P);
  const slot = P.lo & SIZE - 1, wide = hi - lo > 1; let first = 0;
  if (keys[slot] === P.hi && info[slot]) {
    first = best[slot]; const d = info[slot] >> 2 & 63, f = info[slot] & 3; let v = info[slot] >> 8; if (v > MATE - 500) v -= ply; else if (v < 500 - MATE) v += ply;
    if (!wide && d >= depth && (f === 1 || (f === 2 && v >= hi) || (f === 3 && v <= lo))) return v;
  }
  if (!wide && !check && !skip && depth > 2 && Math.abs(hi) < MATE - 500) {      // even passing would be good enough, so stop here
    let big = false; for (let p = 0; p < 64 && !big; p++) { const v = P.b[p] * P.turn; big = v > 1 && v < 6; }
    if (big && score(P) >= hi) {
      const keep = { ep: P.ep, lo: P.lo, hi: P.hi, q: P.quiet }; pass(P); let v; line.push(P.lo);
      try { v = -search(P, depth - 3 - (depth > 6 ? 1 : 0), -hi, 1 - hi, ply + 1, true); } finally { line.pop(); P.turn = -P.turn; P.ep = keep.ep; P.lo = keep.lo; P.hi = keep.hi; P.quiet = keep.q; }
      if (v >= hi) return v > MATE - 500 ? hi : v;
    }
  }
  const list = moves(P), w = order(P, list, first, ply), was = lo; let top = -Infinity, pick = 0, n = 0;
  for (let i = 0; i < list.length; i++) {
    const m = next(list, w, i), quiet = !P.b[m >> 6 & 63] && !(m >> 12 & 7), u = make(P, m); if (inCheck(P, -P.turn)) { undo(P, m, u); continue; }
    let v; n++; line.push(P.lo);
    if (n === 1) v = -search(P, depth - 1, -hi, -lo, ply + 1);
    else {
      const less = depth > 2 && n > 3 && quiet && !check ? 1 + (n > 12 && depth > 4 ? 1 : 0) : 0;
      v = -search(P, depth - 1 - less, -lo - 1, -lo, ply + 1); if (v > lo && (less || v < hi)) v = -search(P, depth - 1, -hi, -lo, ply + 1);
    }
    line.pop(); undo(P, m, u);
    if (v > top) { top = v; pick = m; } if (v > lo) lo = v;
    if (lo >= hi) { if (quiet) { if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; } habit[(P.turn > 0 ? 0 : 4096) + (m & 4095)] += depth * depth; } break; }
  }
  if (!n) return check ? ply - MATE : 0;
  const v = top > MATE - 500 ? top + ply : top < 500 - MATE ? top - ply : top;
  keys[slot] = P.hi; best[slot] = pick; info[slot] = v << 8 | Math.min(63, depth) << 2 | (top <= was ? 3 : top >= hi ? 2 : 1); return top;
}
// Passing the turn, for the shortcut above. The fingerprint only needs to differ from the real one.
const pass = P => { P.turn = -P.turn; P.ep = -1; P.quiet = 0; P.lo ^= 0x5bd1e995; P.hi ^= 0x1b873593; };

// ---- A few well-known openings, so games don't all start the same ----
const BOOK = `e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7
e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6
e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3 f8b4
e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5
e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6
e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5
e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7
e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6
e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8f5
d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8
d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5
d2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6 f4g3 e8g8
d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8
d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5
c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5
g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7 d2d3 e8g8`.split('\n').map(l => l.split(' '));
const plain = m => square(m & 63) + square(m >> 6 & 63);
const fromBook = g => {
  const so = g.moves.map(plain), fits = BOOK.filter(l => l.length > so.length && so.every((m, i) => l[i] === m)); if (!fits.length) return null;
  const say = fits[Math.random() * fits.length | 0][so.length]; return g.legal.find(m => plain(m) === say) ?? null;
};

export function think(list, level, test) {       // the moves so far, and how hard to try. test: { P, ms } to try it on any position
  const { depth, ms, slip } = LEVELS[level], g = test?.P ? null : newGame(list), P = test?.P ?? g.P, all = (g ? g.legal : legal(P)).map(m => ({ m, v: 0, luck: Math.random() }));
  if (all.length < 2) return all[0]?.m ?? null;
  const known = g && fromBook(g); if (known) return known;
  line.length = 0; if (g) { const h = newGame(); line.push(h.P.lo); for (const m of g.moves) { make(h.P, m); line.push(h.P.lo); } line[line.length - 1] = P.lo; } else line.push(P.lo);
  killers.fill(0); for (let i = 0; i < habit.length; i++) habit[i] >>= 3; nodes = 0; stop = performance.now() + (test?.ms ?? ms); const depthOf = line.length;
  all.sort((a, b) => a.luck - b.luck); let pick = all[0].m, reached = 0; const keep = { b: P.b.slice(), ...['turn', 'castle', 'ep', 'quiet', 'kw', 'kb', 'lo', 'hi'].reduce((o, k) => (o[k] = P[k], o), {}) };
  for (let d = 1; d <= depth; d++) {
    let lo = -Infinity, now = null;
    try {
      for (const x of all) {
        const u = make(P, x.m); line.push(P.lo); let v;
        if (slip || lo === -Infinity) v = -search(P, d - 1, -MATE, MATE, 1);
        else { v = -search(P, d - 1, -lo - 1, -lo, 1); if (v > lo) v = -search(P, d - 1, -MATE, -lo, 1); }
        line.pop(); undo(P, x.m, u); x.v = v; if (v > lo) { lo = v; now = x; if (!slip) pick = x.m; }
      }
    } catch (e) { if (e !== 'time') throw e; line.length = depthOf; Object.assign(P, keep); P.b = keep.b; break; }
    reached = d; if (slip) { all.sort((a, b) => b.v - a.v); pick = all[0].m; } else { all.splice(all.indexOf(now), 1); all.unshift(now); }
    if (Math.abs(lo) > MATE - 500 && MATE - Math.abs(lo) <= d) break;
  }
  if (slip && all[0].v < MATE - 500) pick = all.map(x => ({ m: x.m, v: x.v + x.luck * slip })).sort((a, b) => b.v - a.v)[0].m;
  if (test) Object.assign(test, { nodes, reached }); return pick;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => postMessage({ id: e.data.id, m: think(e.data.moves, e.data.level) });
