// English draughts. Squares are 0 to 63, row by row from the top. White (1) moves up the board, Black (-1) moves down and starts.
// A man is 1 or -1, a king 2 or -2. A turn is one or more steps: st.chain is the piece that has to keep taking.
export const WHITE = 1, BLACK = -1;
const NEXT = [], OVER = [];                      // for each square: neighbour and landing square in each direction, up first
for (let p = 0; p < 64; p++) {
  const r = p >> 3, c = p & 7, at = (y, x) => y >= 0 && x >= 0 && y < 8 && x < 8 ? y * 8 + x : -1;
  const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  NEXT.push(dirs.map(([y, x]) => at(r + y, c + x))); OVER.push(dirs.map(([y, x]) => at(r + 2 * y, c + 2 * x)));
}
export { NEXT };
const jumpsFrom = (b, p, out) => {
  const v = b[p], side = Math.sign(v), a = v === BLACK ? 2 : 0, z = v === WHITE ? 2 : 4;
  for (let d = a; d < z; d++) { const to = OVER[p][d], over = NEXT[p][d]; if (to >= 0 && b[to] === 0 && b[over] * side < 0) out.push({ from: p, to, over }); }
};
export function steps(b, side, chain = null) {   // every legal step; taking is compulsory
  const out = [];
  if (chain !== null) { jumpsFrom(b, chain, out); return out; }
  for (let p = 0; p < 64; p++) if (b[p] * side > 0) jumpsFrom(b, p, out);
  if (out.length) return out;
  for (let p = 0; p < 64; p++) if (b[p] * side > 0) {
    const v = b[p], a = v === BLACK ? 2 : 0, z = v === WHITE ? 2 : 4;
    for (let d = a; d < z; d++) { const to = NEXT[p][d]; if (to >= 0 && b[to] === 0) out.push({ from: p, to, over: null }); }
  }
  return out;
}
export const crowns = (v, to) => v === WHITE ? to < 8 : v === BLACK && to > 55;
export const newGame = () => {
  const b = Array.from({ length: 64 }, (_, p) => ((p >> 3) + p) % 2 === 0 ? 0 : p < 24 ? BLACK : p > 39 ? WHITE : 0);
  const st = { b, turn: BLACK, chain: null, quiet: 0, seen: {}, over: null }; st.seen[keyOf(st)] = 1; return st;
};
export const keyOf = st => st.turn + ':' + st.b.map(v => 'bm.wk'[v + 2]).join('');
export const count = (b, side) => b.reduce((n, v) => n + (v * side > 0), 0);
export const legal = st => st.over ? [] : steps(st.b, st.turn, st.chain);

export function apply(st, s) {                   // plays one legal step; says what happened
  const b = st.b, v = b[s.from], king = crowns(v, s.to);
  b[s.from] = 0; b[s.to] = king ? v * 2 : v; if (s.over !== null) b[s.over] = 0;
  st.quiet = s.over !== null || Math.abs(v) === 1 ? 0 : st.quiet + 1;
  st.chain = null;
  if (s.over !== null && !king) { const more = []; jumpsFrom(b, s.to, more); if (more.length) { st.chain = s.to; return { king, more: true }; } }
  st.turn = -st.turn;
  if (st.quiet === 0) st.seen = {};              // nothing before a capture or a man's move can come round again
  const k = keyOf(st); st.seen[k] = (st.seen[k] || 0) + 1;
  if (!steps(b, st.turn).length) st.over = { win: -st.turn, why: count(b, st.turn) ? 'stuck' : 'taken' };
  else if (st.seen[k] >= 3) st.over = { win: 0, why: 'repeat' };
  else if (st.quiet >= 80) st.over = { win: 0, why: 'quiet' };
  return { king, more: false };
}
