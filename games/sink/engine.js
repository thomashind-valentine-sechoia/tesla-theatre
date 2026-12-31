// The rules of Sink or Think. Runs on the car only; nothing here draws, and nothing here talks to phones.
export const SHIPS = {
  carrier: { name: 'Aircraft carrier', len: 5 }, battleship: { name: 'Battleship', len: 4 }, cruiser: { name: 'Cruiser', len: 3 },
  submarine: { name: 'Submarine', len: 3 }, patrol: { name: 'Patrol boat', len: 2 },
};
export const MODES = {
  quick: { name: 'Quick', about: '8 × 8 sea, 4 ships', n: 8, ships: ['battleship', 'cruiser', 'submarine', 'patrol'] },
  classic: { name: 'Classic', about: '10 × 10 sea, 5 ships', n: 10, ships: ['carrier', 'battleship', 'cruiser', 'submarine', 'patrol'] },
};
// dirs: how many ways the weapon can be turned. fly: seconds from firing to landing.
export const WEAPONS = {
  cannon: { name: 'Cannon', cost: 0, dirs: 1, fly: 2.1, about: 'One square' },
  sonar: { name: 'Sonar', cost: 30, dirs: 1, fly: 1.6, about: 'Counts what’s hiding in 9 squares, then you still fire' },
  triple: { name: 'Triple shot', cost: 50, dirs: 2, fly: 2.3, about: 'Three squares in a line' },
  torpedo: { name: 'Torpedo', cost: 80, dirs: 4, fly: 2.6, about: 'Runs along a line until it hits a ship' },
  rocket: { name: 'Rocket', cost: 100, dirs: 1, fly: 2.6, about: 'Five squares in a cross' },
  raid: { name: 'Air raid', cost: 160, dirs: 1, fly: 3.2, about: 'Nine squares' },
};
export const TIMES = { place: 120, aim: 45, away: 7, question: 25, right: 1.5, wrong: 4.5 };
export const PRIZE = [0, 10, 20, 30], STREAK = 3, BONUS = 20;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const pick = a => a[Math.floor(Math.random() * a.length)];
const inside = (n, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < n && y < n;

export const cellsOf = s => Array.from({ length: SHIPS[s.k].len }, (_, i) => s.v ? { x: s.x, y: s.y + i } : { x: s.x + i, y: s.y });
export const fits = (n, fleet) => { const used = new Set(); for (const s of fleet) for (const c of cellsOf(s)) { if (!inside(n, c.x, c.y) || used.has(c.y * n + c.x)) return false; used.add(c.y * n + c.x); } return true; };
export function shuffle(mode) {
  const { n, ships } = MODES[mode];
  for (;;) { const f = []; for (const k of ships) for (let t = 0; t < 200; t++) { const s = { k, x: Math.floor(Math.random() * n), y: Math.floor(Math.random() * n), v: Math.random() < .5 ? 1 : 0 }; if (fits(n, [...f, s])) { f.push(s); break; } } if (f.length === ships.length) return f; }
}
export const newGame = (people, mode) => {
  const n = MODES[mode].n;
  return { mode, n, phase: 'place', t: TIMES.place, turn: -1, go: 0, shotId: 0, shot: null, aim: null, news: null, over: null,
    players: people.map(p => ({ pid: p.pid, name: p.name, bot: !!p.bot, fleet: shuffle(mode), ready: !!p.bot, sea: Array(n * n).fill(0), pts: 0, streak: 0, out: null, scans: [], scanned: false, q: null, res: null, wait: 0, stat: { shots: 0, hits: 0, sunk: 0, right: 0, asked: 0 } })) };
};
export const isSunk = (G, i, s) => cellsOf(s).every(c => G.players[i].sea[c.y * G.n + c.x] === 2);
export const alive = G => G.players.flatMap((p, i) => p.out ? [] : [i]);
export const shipAt = (G, i, x, y) => G.players[i].fleet.find(s => cellsOf(s).some(c => c.x === x && c.y === y));
export const left = (G, i) => G.players[i].fleet.filter(s => !isSunk(G, i, s)).length;
const cheapest = Math.min(...Object.entries(WEAPONS).filter(([k, w]) => w.cost && k !== 'sonar').map(([, w]) => w.cost));

// ---- Placing ----
export function place(G, i, fleet) {
  const p = G.players[i], want = MODES[G.mode].ships; if (G.phase !== 'place' || p.ready || !Array.isArray(fleet) || fleet.length !== want.length) return false;
  const f = fleet.map(s => ({ k: String(s?.k), x: s?.x, y: s?.y, v: s?.v ? 1 : 0 })); if (f.map(s => s.k).join() !== want.join() || !fits(G.n, f)) return false;
  p.fleet = f; return true;
}
export function ready(G, i, ev) { if (G.phase !== 'place' || G.players[i].ready) return false; G.players[i].ready = true; ev.push({ e: 'ready', i }); return true; }

// ---- Whose go ----
const playable = (G, i) => { const p = G.players[i]; return !p.gone && (!p.out || p.pts >= cheapest); };       // sunk players can still fire what they can afford
function nextGo(G, ev) {
  if (alive(G).length < 2) { G.phase = 'over'; G.over = { i: alive(G)[0] ?? null }; G.shot = null; G.turn = -1; ev.push({ e: 'over', i: G.over.i }); return; }
  const N = G.players.length; let i = G.turn < 0 ? Math.floor(Math.random() * N) : (G.turn + 1) % N;
  while (!playable(G, i)) i = (i + 1) % N;
  G.turn = i; G.go++; G.phase = 'aim'; G.t = TIMES.aim; G.shot = null; const p = G.players[i]; p.scanned = false;
  const foes = targets(G, i), to = foes.includes(p.lastTo) ? p.lastTo : pick(foes); G.aim = { to, w: 'cannon', x: -1, y: -1, d: 0 }; ev.push({ e: 'turn', i });
}
export const targets = (G, i) => alive(G).filter(k => k !== i);

// ---- Aiming and firing ----
export function area(G, a) {                      // every square a weapon could touch
  const { x, y, d = 0, w } = a, n = G.n, at = (l) => l.map(([p, q]) => ({ x: x + p, y: y + q })).filter(c => inside(n, c.x, c.y));
  if (w === 'triple') return d % 2 ? at([[0, -1], [0, 0], [0, 1]]) : at([[-1, 0], [0, 0], [1, 0]]);
  if (w === 'rocket') return at([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]);
  if (w === 'raid' || w === 'sonar') return at([-1, 0, 1].flatMap(q => [-1, 0, 1].map(p => [p, q])));
  if (w === 'torpedo') { const out = []; let u = DX[d] > 0 ? 0 : DX[d] < 0 ? n - 1 : x, v = DY[d] > 0 ? 0 : DY[d] < 0 ? n - 1 : y; for (; inside(n, u, v); u += DX[d], v += DY[d]) out.push({ x: u, y: v }); return out; }
  return at([[0, 0]]);
}
export function can(G, i, a) {
  const p = G.players[i], w = a && Object.hasOwn(WEAPONS, a.w) && WEAPONS[a.w]; if (!w || G.phase !== 'aim' || G.turn !== i || !targets(G, i).includes(a.to)) return false;
  if (!inside(G.n, a.x, a.y) || !Number.isInteger(a.d ?? 0) || (a.d ?? 0) < 0 || (a.d ?? 0) >= w.dirs || p.pts < w.cost || (p.out && (!w.cost || a.w === 'sonar')) || (a.w === 'sonar' && p.scanned)) return false;
  return area(G, a).some(c => G.players[a.to].sea[c.y * G.n + c.x] === 0);
}
export function aimAt(G, i, a) {                  // only so the car can show where they're looking
  if (G.phase !== 'aim' || G.turn !== i || !targets(G, i).includes(a.to) || !Object.hasOwn(WEAPONS, a.w)) return false;
  G.aim = { to: a.to, w: a.w, x: inside(G.n, a.x, a.y) ? a.x : -1, y: inside(G.n, a.x, a.y) ? a.y : -1, d: Number.isInteger(a.d) ? ((a.d % 4) + 4) % 4 : 0 }; return true;
}
export function fire(G, i, a, ev) {
  if (!can(G, i, a)) return false;
  const p = G.players[i], w = WEAPONS[a.w], foe = G.players[a.to], fresh = c => foe.sea[c.y * G.n + c.x] === 0; let cells = area(G, a);
  p.pts -= w.cost; p.lastTo = a.to; G.aim = { ...G.aim, to: a.to, w: a.w, x: a.x, y: a.y, d: a.d ?? 0 };
  if (a.w === 'sonar') {
    p.scanned = true; const c = cells.filter(c => fresh(c) && shipAt(G, a.to, c.x, c.y)).length;
    p.scans = [...p.scans.filter(s => s.to !== a.to || s.x !== a.x || s.y !== a.y), { to: a.to, x: a.x, y: a.y, c }].slice(-12);
    G.t = Math.max(G.t, 25); G.ping = { id: ++G.shotId, from: i, to: a.to, x: a.x, y: a.y }; ev.push({ e: 'ping', ...G.ping }); return true;
  }
  if (a.w === 'torpedo') { const k = cells.findIndex(c => fresh(c) && shipAt(G, a.to, c.x, c.y)); if (k >= 0) cells = cells.slice(0, k + 1); }
  G.shot = { id: ++G.shotId, from: i, to: a.to, w: a.w, d: a.d ?? 0, x: a.x, y: a.y, landed: false, path: cells, cells: cells.filter(fresh).map(c => ({ ...c, hit: !!shipAt(G, a.to, c.x, c.y) })) };
  G.phase = 'fire'; G.t = w.fly; ev.push({ e: 'fire', shot: G.shot }); return true;
}
function land(G, ev) {
  const s = G.shot, foe = G.players[s.to], me = G.players[s.from], was = foe.fleet.filter(f => isSunk(G, s.to, f)); s.landed = true;
  for (const c of s.cells) foe.sea[c.y * G.n + c.x] = c.hit ? 2 : 1;
  s.sunk = foe.fleet.filter(f => !was.includes(f) && isSunk(G, s.to, f)).map(f => ({ ...f })); s.hits = s.cells.filter(c => c.hit).length;
  me.stat.shots++; me.stat.hits += s.hits; me.stat.sunk += s.sunk.length;
  if (!left(G, s.to)) { foe.out = 'sunk'; foe.outAt = G.go; s.out = true; }
  G.t = s.out ? 5.2 : s.sunk.length ? 4 : s.hits ? 2.8 : 2.2; ev.push({ e: 'land', shot: s });
}
export function skip(G, i, ev) { if (G.phase !== 'aim' || G.turn !== i) return false; G.news = { k: 'skip', i }; ev.push({ e: 'skip', i }); nextGo(G, ev); return true; }
export function remove(G, i, ev) {
  const p = G.players[i]; if (p.gone || G.phase === 'over') return; p.gone = true; p.out ??= 'left'; p.outAt ??= G.go; p.q = null; ev.push({ e: 'left', i });
  if (G.phase === 'place') p.ready = true;
  else if (G.phase === 'aim') { if (G.turn === i || alive(G).length < 2) nextGo(G, ev); else if (G.aim.to === i) G.aim = { ...G.aim, to: targets(G, G.turn)[0], x: -1, y: -1 }; }
}

// ---- Questions, for everyone who is waiting ----
export const asking = (G, i) => (G.phase === 'aim' || G.phase === 'fire') && G.turn !== i && !G.players[i].gone && !G.players[i].bot;
export function ask(G, i, q) { const p = G.players[i]; p.n = (p.n ?? 0) + 1; p.q = { n: p.n, id: q.id, topic: q.topic, text: q.q, o: [...q.options], a: q.answer, pts: PRIZE[q.level] ?? 10, t: TIMES.question }; p.res = null; p.idle = false; }
export function answer(G, i, n, k, ev) {
  const p = G.players[i], q = p.q; if (!q || q.n !== n || p.res || !Number.isInteger(k) || k < 0 || k > 3 || G.phase === 'over') return false;
  const ok = k === q.a; p.stat.asked++; let got = 0, bonus = 0;
  if (ok) { p.streak++; got = q.pts; if (p.streak % STREAK === 0) bonus = BONUS; p.pts += got + bonus; p.stat.right++; } else p.streak = 0;
  p.res = { k, a: q.a, ok, got, bonus }; p.wait = ok ? TIMES.right : TIMES.wrong; ev.push({ e: 'answer', i, ok, got: got + bonus }); return true;
}
export const wake = (G, i) => { G.players[i].idle = false; };

// ---- Time. next(i) deals a question; on(i) says if that phone is still there ----
export function step(G, dt, next, on = () => true) {
  const ev = []; if (G.phase === 'over') return ev;
  if (G.phase === 'place') { G.t -= dt; if (G.players.every(p => p.ready) || G.t <= 0) nextGo(G, ev); return ev; }
  G.players.forEach((p, i) => {
    if (!asking(G, i)) { if (p.q && (p.hold = (p.hold ?? 0) + dt) > 1.2) p.q = p.res = null; return; }      // a tap already on its way still counts
    p.hold = 0;
    if (p.res) { if ((p.wait -= dt) <= 0) p.q = p.res = null; }
    else if (p.q) { if ((p.q.t -= dt) <= 0) { p.q = null; p.idle = true; p.streak = 0; ev.push({ e: 'slow', i }); } }
    if (!p.q && !p.idle && on(i)) { const q = next(i); if (q) { ask(G, i, q); ev.push({ e: 'asked', i }); } }
  });
  if (G.phase === 'aim') {
    if (!G.players[G.turn].bot && !on(G.turn)) G.t = Math.min(G.t, TIMES.away);
    G.t -= dt; if (G.t <= 0) skip(G, G.turn, ev);
  } else { G.t -= dt; if (G.t <= 0) G.shot.landed ? nextGo(G, ev) : land(G, ev); }
  return ev;
}

// ---- A fleet the car plays. It only ever looks at what everyone can see ----
export function botAim(G, i) {
  const n = G.n, foes = targets(G, i), lit = k => { const s = G.players[k].sea, out = []; s.forEach((v, c) => { if (v === 2) { const x = c % n, y = Math.floor(c / n), f = shipAt(G, k, x, y); if (!isSunk(G, k, f)) out.push({ x, y }); } }); return out; };
  const p = G.players[i], hurt = foes.filter(k => lit(k).length), to = hurt.length && Math.random() < .75 ? pick(hurt) : pick(foes), sea = G.players[to].sea, free = (x, y) => inside(n, x, y) && sea[y * n + x] === 0;
  const small = Math.min(...G.players[to].fleet.filter(s => !isSunk(G, to, s)).map(s => SHIPS[s.k].len)), hits = lit(to); let best = null;
  const score = (x, y) => { let s = Math.random() * .8; if (!free(x, y)) return -1;
    if (hits.length) for (let d = 0; d < 4; d++) { const h = (k) => hits.some(c => c.x === x + DX[d] * k && c.y === y + DY[d] * k); if (h(1)) s += h(2) ? 9 : 4; }
    for (const [a, b] of [[1, 0], [0, 1]]) { let run = 1; for (const g of [1, -1]) for (let k = 1; k < 5 && free(x + a * k * g, y + b * k * g); k++) run++; if (run >= small) s += .25 * Math.min(run, 6); } return s; };
  for (let c = 0; c < n * n; c++) { const x = c % n, y = Math.floor(c / n), s = score(x, y); if (s > (best?.s ?? -.5)) best = { x, y, s }; }
  const a = { to, w: 'cannon', x: best.x, y: best.y, d: 0 }, afford = Object.keys(WEAPONS).filter(k => k !== 'sonar' && k !== 'cannon' && WEAPONS[k].cost <= p.pts);
  if (afford.length && (p.out || Math.random() < .55)) { a.w = hits.length ? pick(afford.filter(k => k !== 'torpedo').length ? afford.filter(k => k !== 'torpedo') : afford) : pick(afford);
    a.d = Math.floor(Math.random() * WEAPONS[a.w].dirs); if (a.w === 'triple' && hits.length) a.d = hits.some(h => h.y === a.y) ? 0 : 1; }
  return a;
}
