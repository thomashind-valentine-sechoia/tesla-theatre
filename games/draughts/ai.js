// The car as an opponent: it looks ahead, in the background so the board keeps moving smoothly.
import { steps, crowns, keyOf } from './engine.js';
const LEVELS = { easy: { depth: 2, ms: 300, slip: 60 }, medium: { depth: 5, ms: 600, slip: 10 }, hard: { depth: 40, ms: 1200, slip: 0 } };
const WIN = 100000;
let nodes = 0, stop = 0;

function score(b, side) {                        // how good the board is for the side to move
  let men = 0, all = 0, place = 0; const w = [], k = [];
  for (let p = 1; p < 63; p++) {
    const v = b[p]; if (!v) continue;
    const s = Math.sign(v), r = p >> 3, c = p & 7, on = s > 0 ? 7 - r : r; all++;
    if (v === s) { men += s * 100; place += s * (on * 2 + (on === 0 && (c === 1 || c === 2 || c === 5 || c === 6) ? 9 : 0) + (c > 1 && c < 6 && on > 1 ? 3 : 0)); }
    else { men += s * 145; place += s * (r > 0 && r < 7 && c > 0 && c < 7 ? 7 : 0); }
    (s > 0 ? w : k).push(p);
  }
  let v = men + place + Math.sign(men) * (24 - all) * 3;                             // ahead: swap pieces off
  if (all < 9 && Math.abs(men) > 60) {                                               // and close in
    let d = 0; for (const a of w) for (const e of k) d += Math.max(Math.abs((a >> 3) - (e >> 3)), Math.abs((a & 7) - (e & 7)));
    v -= Math.sign(men) * d * 2 / Math.max(1, Math.min(w.length, k.length));
  }
  return v * side;
}
const make = (b, s) => { const v = b[s.from], x = s.over === null ? 0 : b[s.over], king = crowns(v, s.to); b[s.from] = 0; b[s.to] = king ? v * 2 : v; if (s.over !== null) b[s.over] = 0; return { v, x, king }; };
const undo = (b, s, m) => { b[s.to] = 0; b[s.from] = m.v; if (s.over !== null) b[s.over] = m.x; };
function follow(b, side, s, m, depth, ply, lo, hi) {           // value of the position after a step, for the side that made it
  if (s.over !== null && !m.king && steps(b, side, s.to).length) return search(b, side, s.to, depth, ply, lo, hi);
  return -search(b, -side, null, depth - 1, ply + 1, -hi, -lo);
}
function search(b, side, chain, depth, ply, lo, hi) {
  if ((++nodes & 1023) === 0 && performance.now() > stop) throw 'time';
  const list = steps(b, side, chain);
  if (!list.length) return ply - WIN;
  if (depth <= 0 && list[0].over === null) return score(b, side);
  let best = -Infinity;
  for (const s of list) {
    const m = make(b, s), v = follow(b, side, s, m, depth, ply, lo, hi); undo(b, s, m);
    if (v > best) best = v; if (v > lo) lo = v; if (lo >= hi) break;
  }
  return best;
}
export function think(st, level) {
  const { depth, ms, slip } = LEVELS[level], side = st.turn;
  let list = steps(st.b, side, st.chain).map(s => ({ s, v: 0, luck: Math.random() }));
  if (list.length < 2) return list[0].s;
  list.sort((a, b) => a.luck - b.luck);
  let best = list[0].s; stop = performance.now() + ms;
  for (let d = 1; d <= depth; d++) {
    const b = st.b.slice(); let lo = -Infinity;
    try {
      for (const x of list) {
        const m = make(b, x.s); 
        x.v = follow(b, side, x.s, m, d, 0, slip ? -Infinity : lo, Infinity);
        const back = st.seen[keyOf({ b, turn: -side })]; undo(b, x.s, m);
        if (back && x.v > 0 && x.v < WIN / 2) x.v = 1;         // winning: don't go round in circles
        if (x.v > lo) lo = x.v;
      }
    } catch (e) { if (e !== 'time') throw e; break; }
    list.sort((a, b) => b.v - a.v); best = list[0].s;
    if (Math.abs(list[0].v) > WIN / 2) break;
  }
  if (slip) best = list.map(x => ({ s: x.s, v: x.v + x.luck * slip })).sort((a, b) => b.v - a.v)[0].s;
  return best;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => postMessage({ id: e.data.id, s: think(e.data.st, e.data.level) });
