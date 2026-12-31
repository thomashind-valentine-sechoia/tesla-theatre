// Rules and the computer opponent. No drawing in here, so it can also run in the background (see brain.js).
export const W = 7, H = 6;                       // cells are numbered from the bottom left, row by row
export const LINES = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const ec = c + dc * 3, er = r + dr * 3;
  if (ec < W && er >= 0 && er < H) LINES.push([0, 1, 2, 3].map(i => (r + dr * i) * W + c + dc * i));
}
const THROUGH = Array.from({ length: W * H }, (_, p) => LINES.flatMap((l, i) => l.includes(p) ? [i] : []));

// A game is just who went first and the columns played, so undo is taking the last one off.
export function read({ first, moves }) {
  const cells = Array(W * H).fill(null), tall = Array(W).fill(0); let who = first, last = null;
  for (const c of moves) { last = tall[c]++ * W + c; cells[last] = who; who = 1 - who; }
  const lines = last === null ? [] : THROUGH[last].map(i => LINES[i]).filter(l => l.every(p => cells[p] === cells[last]));
  const over = lines.length > 0 || moves.length === W * H;
  return { cells, tall, turn: who, last, over, winner: lines.length ? 1 - who : null, line: [...new Set(lines.flat())] };
}

// ---- The computer opponent: looks ahead, and counts how promising each open line of four is ----
const ORDER = [3, 2, 4, 1, 5, 0, 6], WORTH = [0, 1, 6, 30, 0], WIN = 1e6, STOP = Symbol();
export function think({ first, moves }, level, random = Math.random) {
  const start = read({ first, moves }), me = start.turn, tall = start.tall.slice(), count = [new Int8Array(LINES.length), new Int8Array(LINES.length)];
  let value = 0, filled = moves.length, until = Infinity, looked = 0;
  const add = (p, who, by) => {                  // by is 1 to place, -1 to take back; returns true for four in a row
    let four = false; const mine = count[who], theirs = count[1 - who], sign = who === me ? 1 : -1;
    for (const i of THROUGH[p]) {
      if (!theirs[i]) value -= sign * WORTH[mine[i]]; else if (!mine[i]) value += sign * WORTH[theirs[i]];
      mine[i] += by; if (mine[i] === 4) four = true;
      if (!theirs[i]) value += sign * WORTH[mine[i]]; else if (!mine[i]) value -= sign * WORTH[theirs[i]];
    }
    return four;
  };
  start.cells.forEach((w, p) => w !== null && add(p, w, 1));
  const search = (who, depth, a, b) => {
    if ((++looked & 1023) === 0 && performance.now() > until) throw STOP;
    if (filled === W * H) return 0;
    if (!depth) return who === me ? value : -value;
    for (const c of ORDER) {
      if (tall[c] === H) continue;
      const s = step(c, who, depth, a, b);
      if (s > a) a = s; if (a >= b) break;
    }
    return a;
  };
  const step = (c, who, depth, a, b) => {
    const p = tall[c] * W + c, four = add(p, who, 1); tall[c]++; filled++;
    try { return four ? WIN - filled : -search(1 - who, depth - 1, -b, -a); }
    finally { tall[c]--; filled--; add(p, who, -1); }
  };
  const open = ORDER.filter(c => tall[c] < H);
  const rate = depth => open.map(c => ({ c, s: step(c, me, depth, -Infinity, Infinity) })).sort((x, y) => y.s - x.s);
  let list;
  if (level === 'hard') {
    list = rate(5); until = performance.now() + 900;
    try { for (let d = 6; d <= W * H - filled && Math.abs(list[0].s) < WIN / 2; d++) { open.sort((x, y) => list.findIndex(m => m.c === x) - list.findIndex(m => m.c === y)); list = rate(d); } } catch (e) { if (e !== STOP) throw e; }
  } else list = rate(level === 'easy' ? 2 : 4);
  // Easy sometimes misses things; the others only choose between moves that are as good as each other.
  const slack = level === 'easy' ? (random() < .22 ? Infinity : 14) : level === 'medium' ? 3 : 0;
  const near = list.filter(m => m.s >= list[0].s - slack);
  return near[Math.floor(random() * near.length)].c;
}
