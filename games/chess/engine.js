// The rules of chess. Squares are 0 to 63, row by row from the top, so a8 is 0 and h1 is 63. White moves up the board.
// Pieces are 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; Black's are negative.
// A move is one number: from, to, what a pawn becomes, and its kind (en passant, castling, or a pawn's double step).
export const WHITE = 1, BLACK = -1, PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const EP = 1, CASTLE = 2, DOUBLE = 3;
export const from = m => m & 63, to = m => m >> 6 & 63, promo = m => m >> 12 & 7, kind = m => m >> 15;
const pack = (a, z, up = 0, k = 0) => a | z << 6 | up << 12 | k << 15;
export const isCastle = m => kind(m) === CASTLE, isPassing = m => kind(m) === EP;
export const victim = (P, m) => kind(m) === EP ? to(m) + 8 * P.turn : P.b[to(m)] ? to(m) : null;      // the square a capture empties
export const rookMove = m => kind(m) !== CASTLE ? null : to(m) > from(m) ? [to(m) + 1, to(m) - 1] : [to(m) - 2, to(m) + 1];

const on = (r, c) => r >= 0 && c >= 0 && r < 8 && c < 8, DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
const RAYS = [], HOPS = [], NEAR = [];
for (let p = 0; p < 64; p++) {
  const r = p >> 3, c = p & 7, pick = l => l.filter(([y, x]) => on(r + y, c + x)).map(([y, x]) => (r + y) * 8 + c + x);
  RAYS.push(DIRS.map(([y, x]) => { const out = []; for (let i = 1; on(r + y * i, c + x * i); i++) out.push((r + y * i) * 8 + c + x * i); return out; }));
  HOPS.push(pick([[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]])); NEAR.push(pick(DIRS));
}
export { RAYS, HOPS };

// Every position gets a fingerprint, for spotting repeats and for the car's memory.
let seed = 20261231; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z = [0, 1].map(() => Int32Array.from({ length: 13 * 64 + 16 + 65 + 1 }, rnd)), zc = 832, ze = 848, zt = 913;
const flip = (P, i) => { P.lo ^= Z[0][i]; P.hi ^= Z[1][i]; };
const put = (P, p, v) => { const was = P.b[p]; if (was) flip(P, (was + 6) * 64 + p); if (v) flip(P, (v + 6) * 64 + p); P.b[p] = v; };
export const start = () => {
  const P = { b: new Int8Array(64), turn: WHITE, castle: 15, ep: -1, quiet: 0, kw: 60, kb: 4, lo: 0, hi: 0 }, back = [4, 2, 3, 5, 6, 3, 2, 4];
  for (let c = 0; c < 8; c++) { put(P, c, -back[c]); put(P, 8 + c, -1); put(P, 48 + c, 1); put(P, 56 + c, back[c]); }
  flip(P, zc + 15); flip(P, ze + 64); return P;
};
export function fromFen(fen) {
  const [rows, side, rights, ep, quiet] = fen.split(' '), P = { b: new Int8Array(64), turn: side === 'w' ? 1 : -1, castle: 0, ep: -1, quiet: +quiet || 0, kw: 0, kb: 0, lo: 0, hi: 0 }; let p = 0;
  for (const ch of rows) { if (ch === '/') continue; if (ch > '0' && ch < '9') { p += +ch; continue; } const v = ' pnbrqk'.indexOf(ch.toLowerCase()) * (ch < 'a' ? 1 : -1); put(P, p, v); if (v === 6) P.kw = p; if (v === -6) P.kb = p; p++; }
  [...'KQkq'].forEach((c, i) => { if (rights.includes(c)) P.castle |= 1 << i; }); if (ep && ep !== '-') P.ep = (8 - ep[1]) * 8 + 'abcdefgh'.indexOf(ep[0]);
  flip(P, zc + P.castle); flip(P, ze + (P.ep < 0 ? 64 : P.ep)); if (P.turn < 0) flip(P, zt); return P;
}

export function attacked(b, p, by) {             // can that side take on this square?
  for (const q of HOPS[p]) if (b[q] === 2 * by) return true;
  const c = p & 7, r = p + 8 * by;               // where a pawn would have to stand
  if (r >= 0 && r < 64) { if (c > 0 && b[r - 1] === by) return true; if (c < 7 && b[r + 1] === by) return true; }
  const rays = RAYS[p];
  for (let d = 0; d < 8; d++) {
    const ray = rays[d];
    for (let i = 0; i < ray.length; i++) { const v = b[ray[i]] * by; if (!v) continue; if (v === 5 || (v === 6 && i === 0) || v === (d < 4 ? 4 : 3)) return true; break; }
  }
  return false;
}
export const inCheck = (P, side = P.turn) => attacked(P.b, side > 0 ? P.kw : P.kb, -side);
const FREE = [[61, 62], [57, 58, 59], [5, 6], [1, 2, 3]];

export function moves(P, only = false) {         // moves that may still leave the king in check. only: just captures and new queens
  const { b, turn: s } = P, out = [], last = s > 0 ? 0 : 7, home = s > 0 ? 6 : 1;
  const pawn = (a, z, k) => { if (z >> 3 === last) { out.push(pack(a, z, 5)); if (!only) out.push(pack(a, z, 2), pack(a, z, 4), pack(a, z, 3)); } else out.push(pack(a, z, 0, k)); };
  for (let p = 0; p < 64; p++) {
    const v = b[p] * s; if (v <= 0) continue;
    if (v === 1) {
      const f = p - 8 * s, c = p & 7;
      if (!b[f] && (!only || f >> 3 === last)) { pawn(p, f, 0); if (!only && p >> 3 === home && !b[f - 8 * s]) out.push(pack(p, f - 8 * s, 0, DOUBLE)); }
      if (c > 0) { if (b[f - 1] * s < 0) pawn(p, f - 1, 0); else if (f - 1 === P.ep) out.push(pack(p, f - 1, 0, EP)); }
      if (c < 7) { if (b[f + 1] * s < 0) pawn(p, f + 1, 0); else if (f + 1 === P.ep) out.push(pack(p, f + 1, 0, EP)); }
    } else if (v === 2 || v === 6) { for (const q of v === 2 ? HOPS[p] : NEAR[p]) { const x = b[q] * s; if (x < 0 || (x === 0 && !only)) out.push(pack(p, q)); } }
    else for (let d = v === 3 ? 4 : 0, end = v === 4 ? 4 : 8; d < end; d++) for (const q of RAYS[p][d]) { const x = b[q] * s; if (x > 0) break; if (x < 0 || !only) out.push(pack(p, q)); if (x) break; }
  }
  if (!only) for (let i = s > 0 ? 0 : 2, end = i + 2; i < end; i++) {
    const k = s > 0 ? 60 : 4, way = i % 2 ? -1 : 1;
    if (P.castle >> i & 1 && FREE[i].every(q => !b[q]) && ![k, k + way, k + 2 * way].some(q => attacked(b, q, -s))) out.push(pack(k, k + 2 * way, 0, CASTLE));
  }
  return out;
}
const KEEP = new Uint8Array(64).fill(15); KEEP[60] = 12; KEEP[63] = 14; KEEP[56] = 13; KEEP[4] = 3; KEEP[7] = 11; KEEP[0] = 7;
export function make(P, m) {                     // plays a move and returns what is needed to undo it
  const a = m & 63, z = m >> 6 & 63, up = m >> 12 & 7, k = m >> 15, { b, turn: s } = P, v = b[a], u = { c: P.castle, ep: P.ep, q: P.quiet, lo: P.lo, hi: P.hi, x: b[z] };
  put(P, a, 0); put(P, z, up ? up * s : v); P.quiet = u.x || v === s ? 0 : P.quiet + 1;
  if (k === EP) put(P, z + 8 * s, 0); else if (k === CASTLE) { const [f, t] = rookMove(m); put(P, f, 0); put(P, t, 4 * s); }
  if (v === 6) P.kw = z; else if (v === -6) P.kb = z;
  const c = P.castle & KEEP[a] & KEEP[z]; if (c !== P.castle) { flip(P, zc + P.castle); flip(P, zc + c); P.castle = c; }
  let e = -1; if (k === DOUBLE && (((z & 7) > 0 && b[z - 1] === -s) || ((z & 7) < 7 && b[z + 1] === -s))) e = z + 8 * s;
  if (e !== P.ep) { flip(P, ze + (P.ep < 0 ? 64 : P.ep)); flip(P, ze + (e < 0 ? 64 : e)); P.ep = e; }
  P.turn = -s; flip(P, zt); return u;
}
export function undo(P, m, u) {
  const a = m & 63, z = m >> 6 & 63, k = m >> 15, { b } = P, s = P.turn = -P.turn, v = m >> 12 & 7 ? s : b[z];
  b[a] = v; b[z] = u.x; if (v === 6) P.kw = a; else if (v === -6) P.kb = a;
  if (k === EP) b[z + 8 * s] = -s; else if (k === CASTLE) { const [f, t] = rookMove(m); b[t] = 0; b[f] = 4 * s; }
  P.castle = u.c; P.ep = u.ep; P.quiet = u.q; P.lo = u.lo; P.hi = u.hi;
}
export const legal = P => moves(P).filter(m => { const u = make(P, m), ok = !inCheck(P, -P.turn); undo(P, m, u); return ok; });
export const keyOf = P => P.lo + ':' + P.hi;
export const square = p => 'abcdefgh'[p & 7] + (8 - (p >> 3));

const bare = b => {                              // neither side has enough left to ever give mate
  const rest = []; for (let p = 0; p < 64; p++) { const v = Math.abs(b[p]); if (v === 1 || v === 4 || v === 5) return false; if (v === 2 || v === 3) rest.push([v, ((p >> 3) + p) % 2]); }
  return rest.length < 2 || rest.every(([v, tint]) => v === 3 && tint === rest[0][1]);
};
function written(P, m, list) {                   // the move as chess players write it, before the check sign
  if (isCastle(m)) return to(m) > from(m) ? 'O-O' : 'O-O-O';
  const v = Math.abs(P.b[from(m)]), takes = victim(P, m) !== null, sq = square(from(m)), up = promo(m) ? '=' + ' PNBRQ'[promo(m)] : '';
  if (v === 1) return (takes ? sq[0] + 'x' : '') + square(to(m)) + up;
  const twins = list.filter(o => o !== m && to(o) === to(m) && Math.abs(P.b[from(o)]) === v).map(o => square(from(o)));
  const which = !twins.length ? '' : !twins.some(t => t[0] === sq[0]) ? sq[0] : !twins.some(t => t[1] === sq[1]) ? sq[1] : sq;
  return ' PNBRQK'[v] + which + (takes ? 'x' : '') + square(to(m));
}

// ---- A whole game: it is only its list of moves, and everything else follows from that ----
export function newGame(list = []) { const g = { P: start(), moves: [], says: [], seen: {}, taken: { 1: [], '-1': [] }, legal: [], check: false, over: null }; g.seen[keyOf(g.P)] = 1; g.legal = legal(g.P); for (const m of list) if (!apply(g, m)) break; return g; }
export function apply(g, m) {
  const { P } = g; if (g.over || !g.legal.includes(m)) return false;
  const x = victim(P, m); let said = written(P, m, g.legal); if (x !== null) g.taken[P.turn].push(Math.abs(P.b[x]));
  make(P, m); g.moves.push(m); g.legal = legal(P); g.check = inCheck(P);
  if (P.ep >= 0 && !g.legal.some(isPassing)) { flip(P, ze + P.ep); flip(P, ze + 64); P.ep = -1; }      // nobody can really take in passing
  if (!P.quiet) g.seen = {}; const k = keyOf(P); g.seen[k] = (g.seen[k] || 0) + 1;
  if (!g.legal.length) g.over = g.check ? { win: -P.turn, why: 'mate' } : { win: 0, why: 'stuck' };
  else if (bare(P.b)) g.over = { win: 0, why: 'bare' }; else if (g.seen[k] >= 3) g.over = { win: 0, why: 'repeat' }; else if (P.quiet >= 100) g.over = { win: 0, why: 'quiet' };
  g.says.push(said + (g.over?.why === 'mate' ? '#' : g.check ? '+' : '')); return true;
}
