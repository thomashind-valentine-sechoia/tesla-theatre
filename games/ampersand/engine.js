// Ampersand: the rules. No page or network code in here, so the car, the phones and the tests all share it.
export const N = 15, CENTRE = 112, RACK = 7, FULL_RACK = 40;

// letter: [how many, points]. "&" is the wild tile.
export const LETTERS = {
  A:[9,1],B:[2,4],C:[3,3],D:[4,2],E:[12,1],F:[2,4],G:[3,3],H:[3,3],I:[8,1],J:[1,9],K:[2,5],L:[5,2],M:[3,3],N:[6,1],
  O:[8,1],P:[3,3],Q:[1,9],R:[6,1],S:[5,1],T:[6,1],U:[4,2],V:[2,5],W:[2,4],X:[1,8],Y:[2,4],Z:[1,9],'&':[2,0]};
export const TILES = Object.entries(LETTERS).flatMap(([l, [n]]) => Array(n).fill(l));   // tile id -> letter
export const points = l => LETTERS[l][1];

// Bonus squares: each entry is [rows, columns] from the centre, turned through four quarter turns like a rotor.
const ARMS = {
  '3W': [[-7,-2],[-5,6]],
  '2W': [[-3,-1],[-4,4],[-6,-3],[-2,5]],
  '3L': [[-2,-3],[-5,1],[-7,7]],
  '2L': [[-1,1],[-3,3],[-6,3],[-1,-4],[-7,-4],[-5,-3]]};
export const BONUS = Array(N * N).fill('');
for (const [kind, arms] of Object.entries(ARMS)) for (let [r, c] of arms)
  for (let i = 0; i < 4; i++) { BONUS[(r + 7) * N + c + 7] = kind; [r, c] = [c, -r]; }
BONUS[CENTRE] = '2W';

export const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// The board is a string of 225 characters: "." empty, "A" a tile, "a" a wild tile standing for A.
export const EMPTY = '.'.repeat(N * N);

// placed: [{pos, l, w}] where l is the letter it stands for and w is true for a wild tile.
export function evaluate(board, placed, words) {
  const fail = err => ({ ok: false, err, words: [], total: 0 });
  if (!placed.length) return fail('Put some tiles on the board first.');
  const at = new Map(placed.map(t => [t.pos, t]));
  if (at.size !== placed.length || placed.some(t => !(t.pos >= 0 && t.pos < N * N) || board[t.pos] !== '.')) return fail('That square is taken.');
  const rows = new Set(placed.map(t => Math.floor(t.pos / N))), cols = new Set(placed.map(t => t.pos % N));
  if (rows.size > 1 && cols.size > 1) return fail('Tiles need to be in one straight line.');
  const filled = p => at.has(p) || board[p] !== '.';
  const across = rows.size === 1;
  const step = across ? 1 : N, order = placed.map(t => t.pos).sort((a, b) => a - b);
  for (let p = order[0]; p <= order.at(-1); p += step) if (!filled(p)) return fail('There’s a gap in your word.');
  const first = board === EMPTY;
  if (first && !at.has(CENTRE)) return fail('The first word goes through the & square.');
  if (first && placed.length < 2) return fail('The first word needs two letters or more.');

  const line = (p, d) => {                       // the whole word through p, across (1) or down (N)
    const room = (q, by) => d === 1 ? Math.floor((q + by) / N) === Math.floor(q / N) && q + by >= 0 : q + by >= 0 && q + by < N * N;
    while (room(p, -d) && filled(p - d)) p -= d;
    const cells = [p];
    while (room(p, d) && filled(p + d)) cells.push(p += d);
    return cells;
  };
  const lines = [line(order[0], step), ...order.map(p => line(p, across ? N : 1))].filter(c => c.length > 1);
  if (!first && !lines.some(c => c.some(p => !at.has(p)))) return fail('New tiles need to touch a word on the board.');
  const found = lines.map(cells => {
    let sum = 0, times = 1, word = '';
    for (const p of cells) {
      const t = at.get(p), b = t ? BONUS[p] : '', old = board[p];
      word += t ? t.l : old.toUpperCase();
      const v = t ? (t.w ? 0 : points(t.l)) : old < 'a' ? points(old) : 0;
      sum += v * (b === '2L' ? 2 : b === '3L' ? 3 : 1);
      times *= b === '2W' ? 2 : b === '3W' ? 3 : 1;
    }
    return { word, score: sum * times, cells, valid: words ? words.has(word.toLowerCase()) : null };
  });
  const full = placed.length === RACK;
  const total = found.reduce((a, w) => a + w.score, 0) + (full ? FULL_RACK : 0);
  const bad = found.filter(w => w.valid === false).map(w => w.word);
  if (bad.length) return { ok: false, err: `${bad.join(' and ')} ${bad.length > 1 ? 'aren’t' : 'isn’t'} in the word list.`, words: found, total, full };
  return { ok: true, words: found, total, full };
}

let loading;
export const loadWords = () => loading ??= fetch(new URL('words.txt', import.meta.url)).then(r => {
  if (!r.ok) throw Error('Word list ' + r.status);
  return r.text();
}).then(unpack).catch(e => { loading = null; throw e; });
export function unpack(text) {                   // each word is: letters shared with the last word (0-F), then the rest
  const set = new Set(); let prev = '';
  for (const [, n, rest] of text.matchAll(/([0-9A-F])([a-z]+)/g)) set.add(prev = prev.slice(0, parseInt(n, 16)) + rest);
  return set;
}

// ---- The game itself. The car runs this; phones only ask. ----
export const newGame = (players, starter = 0) => {
  const g = { phase: 'play', bag: shuffle(TILES.map((_, i) => i)), board: EMPTY, turn: starter, starter, log: [], idle: 0, staged: [],
    players: players.map(p => ({ pid: p.pid, name: p.name, local: p.local, rack: [], score: 0, done: null })) };
  g.players.forEach(p => deal(g, p));
  return g;
};
const deal = (g, p) => { while (p.rack.length < RACK && g.bag.length) p.rack.push(g.bag.pop()); };
const next = g => { g.turn = (g.turn + 1) % g.players.length; };

export function act(g, i, a, words) {            // returns {ok, err?, move?}
  const p = g.players[i], no = err => ({ ok: false, err });
  if (g.phase !== 'play') return no('The game is over.');
  if (g.turn !== i) return no('It’s not your turn yet.');
  const move = { i, kind: a.a };
  if (a.a === 'stage') {                         // tiles go to the tray on the car screen, not yet on the board
    const ids = [...new Set(a.ids)].filter(id => !g.staged.some(t => t.id === id));
    if (!ids.length || ids.some(id => !p.rack.includes(id))) return no('Choose the tiles to play.');
    g.staged.push(...ids.map(id => ({ id, pos: null, l: TILES[id] })));
    return { ok: true };
  }
  if (a.a === 'unstage') { g.staged = []; return { ok: true }; }
  if (a.a === 'play') a = { ...a, tiles: g.staged.filter(t => t.pos !== null) };   // any still in the tray go back
  if (a.a === 'play') {
    if (!Array.isArray(a.tiles) || new Set(a.tiles.map(t => t.id)).size !== a.tiles.length || a.tiles.some(t => !p.rack.includes(t.id))) return no('Those tiles aren’t on your stand.');
    const placed = a.tiles.map(t => { const w = TILES[t.id] === '&'; return { pos: t.pos | 0, w, l: w ? String(t.l) : TILES[t.id] }; });
    if (placed.some(t => !/^[A-Z]$/.test(t.l))) return no('Choose a letter for your & tile.');
    const r = evaluate(g.board, placed, words);
    if (!r.ok) return no(r.err);
    const b = [...g.board];
    for (const t of placed) b[t.pos] = t.w ? t.l.toLowerCase() : t.l;
    g.board = b.join('');
    p.rack = p.rack.filter(id => !a.tiles.some(t => t.id === id));
    p.score += r.total; g.idle = 0;
    Object.assign(move, { tiles: placed, words: r.words.map(({ word, score, cells }) => ({ word, score, cells })), total: r.total, full: r.full });
    deal(g, p);
  } else if (a.a === 'swap') {
    const ids = [...new Set(a.ids)];
    if (!ids.length || ids.some(id => !p.rack.includes(id))) return no('Choose the tiles to swap.');
    if (g.bag.length < ids.length) return no(`Only ${g.bag.length} left in the bag.`);
    p.rack = p.rack.filter(id => !ids.includes(id));
    deal(g, p);
    g.bag.push(...ids); shuffle(g.bag);
    move.n = ids.length; g.idle++;
  } else if (a.a === 'pass') g.idle++;
  else return no('Unknown move.');
  g.log.push(move); g.staged = [];
  if (!p.rack.length || g.idle >= g.players.length * 2) finish(g, p.rack.length ? null : p);
  else next(g);
  return { ok: true, move };
}

export function finish(g, out) {                 // tiles left on a stand come off your score; whoever went out gets them
  let pot = 0;
  for (const p of g.players) {
    const left = p.rack.reduce((a, id) => a + points(TILES[id]), 0);
    p.score -= left; pot += left; p.left = left;
  }
  if (out) out.score += pot;
  g.phase = 'over';
}

export function preview(g, words) {              // what the tiles placed so far would score
  const down = g.staged.filter(t => t.pos !== null);
  if (!down.length) return null;
  if (down.some(t => t.l === '&')) return { ok: false, err: 'Choose a letter for the & tile.', words: [], total: 0 };
  return evaluate(g.board, down.map(t => ({ pos: t.pos, l: t.l, w: TILES[t.id] === '&' })), words);
}
