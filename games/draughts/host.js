// The game on the car's screen: two people taking turns, or one against the car.
import { WHITE, BLACK, newGame, legal, apply, count } from './engine.js';
import { h, button, pop } from '../verba/rack.js';
import * as sfx from '../verba/sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), panel = $('#panel'), flyer = $('#fly'), canvas = $('#c'), SAVE = 'draughts-game';
const wait = ms => new Promise(r => setTimeout(r, ms));
// solo: against the car. me: the side at the bottom, and yours when solo. hist: the start of each turn, for taking back.
let G = { st: null, solo: false, level: 'medium', me: WHITE, wins: { 1: 0, '-1': 0 }, hist: [], last: [] };
let stage, busy = false, run = 0, sel = null, grip = null;
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 12 * 36e5) G = old; } catch {}
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...G, at: Date.now() })); } catch {} };
const phase = () => !G.st ? 'lobby' : G.st.over ? 'over' : 'play';
const cars = side => G.solo && side !== G.me, colour = side => side > 0 ? 'White' : 'Black';
const name = side => G.solo ? cars(side) ? 'The car' : 'You' : colour(side);

// ---- The car thinks in the background ----
let worker = null, asks = new Map(), ask = 0;
const startWorker = () => { try { worker = new Worker(new URL('ai.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { asks.get(e.data.id)?.(e.data.s); asks.delete(e.data.id); }; worker.onerror = () => { worker = null; asks.forEach(f => f(null)); asks.clear(); }; } catch { worker = null; } };
const think = async () => {
  const got = worker && await new Promise(done => { asks.set(++ask, done); worker.postMessage({ id: ask, st: G.st, level: G.level }); });
  return got || (await import('./ai.js')).think(G.st, G.level);
};

// ---- Playing ----
const targets = p => legal(G.st).filter(s => s.from === p).map(s => s.to);
const mustTake = () => phase() === 'play' && !cars(G.st.turn) ? [...new Set(legal(G.st).filter(s => s.over !== null).map(s => s.from))] : [];
const show = () => stage.mark(phase() !== 'play' || busy || cars(G.st.turn) ? {} : { sel, to: sel === null ? [] : targets(sel), must: mustTake() });
let streak = 0;
async function play(s) {
  if (busy) return; busy = true; const me = run, st = G.st, side = st.turn;
  if (st.chain === null) { streak = 0; G.hist.push({ b: st.b.slice(), turn: st.turn, quiet: st.quiet, seen: { ...st.seen }, last: G.last }); }
  sel = null; const r = apply(st, s); G.last = [s.from, s.to]; save();
  await stage.step(s, r.king); if (me !== run) return;
  if (s.over !== null) { streak++; sfx.chime(streak > 2 ? 41 : streak > 1 ? 19 : 1); if (streak > 1) shout(['Double', 'Triple', 'Quadruple'][streak - 2] ?? `${streak} in a row`, s.to); }
  if (r.king) { sfx.chime(41); shout('King', s.to); }
  busy = false;
  if (st.over) return ended();
  if (r.more && !cars(side)) sel = st.chain;     // the same piece carries on
  draw(); show(); if (cars(st.turn)) carTurn();
}
async function carTurn() {
  const me = run, [s] = await Promise.all([think(), wait(G.st.chain === null ? 650 : 150)]);
  if (me === run && phase() === 'play' && !busy) play(s);
}
function ended() {
  const { win } = G.st.over; if (win) G.wins[win]++; save(); sel = null; draw(); stage.mark({});
  if (win && !cars(win)) { sfx.fanfare(); stage.win(win); } else sfx.chime(1);
}
function takeBack() {
  if (busy || !G.hist.length) return; let was;
  do was = G.hist.pop(); while (G.hist.length && cars(was.turn));
  if (G.st.over?.win) G.wins[G.st.over.win]--;
  run++; G.st = { b: was.b, turn: was.turn, chain: null, quiet: was.quiet, seen: was.seen, over: null }; G.last = was.last; sel = null; save();
  settle(stage.set(G.st.b, { back: G.last }));
}
async function settle(moving) { const me = ++run; busy = true; draw(); await moving; if (me !== run) return; busy = false; draw(); show(); if (phase() === 'play' && cars(G.st.turn)) carTurn(); }
function begin() {
  played('draughts'); G.st = newGame(); G.hist = []; G.last = []; sel = null; save();
  settle(Promise.all([stage.seat(), stage.set(G.st.b, { turned: G.me === BLACK })]));
}
const again = () => { if (G.solo) { G.me = -G.me; G.wins = { 1: G.wins[-1], '-1': G.wins[1] }; } begin(); };     // solo players swap colours
const lobby = () => { run++; busy = false; G.st = null; G.hist = []; G.last = []; G.wins = { 1: 0, '-1': 0 }; G.me = WHITE; sel = null; save(); stage.set(newGame().b, { turned: false }); stage.lobby(); draw(); };
function shout(text, p) {
  const { x, y } = stage.pixel(p); flyer.className = ''; flyer.getBoundingClientRect(); flyer.textContent = text; flyer.hidden = false; flyer.className = 'big';
  const half = flyer.offsetWidth / 2 + 12, edge = innerWidth > innerHeight ? panel.getBoundingClientRect().left : innerWidth;
  flyer.style.left = Math.max(half, Math.min(edge - half, x)) + 'px'; flyer.style.top = Math.max(170, y) + 'px';
}

// ---- Touch: tap a piece then a square, or drag it there ----
canvas.addEventListener('pointerdown', e => {
  if (grip || busy || phase() !== 'play' || cars(G.st.turn)) return;
  const p = stage.hit(e.clientX, e.clientY);
  if (sel !== null && targets(sel).includes(p)) return play(legal(G.st).find(s => s.from === sel && s.to === p));
  if (p !== null && targets(p).length) {
    grip = { p, id: e.pointerId, x: e.clientX, y: e.clientY, was: sel === p, moved: false, to: null }; canvas.setPointerCapture(e.pointerId);
    if (sel !== p) { sel = p; sfx.tick(); show(); }
  } else if (G.st.chain === null) { sel = null; show(); }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== grip?.id || (!grip.moved && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 9)) return;
  grip.moved = true; grip.to = stage.drag(grip.p, e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 34), targets(grip.p));
});
const drop = e => {
  if (e.pointerId !== grip?.id) return; const g = grip; grip = null;
  if (!g.moved) { if (g.was && G.st.chain === null) { sel = null; show(); } return; }
  const s = e.type === 'pointerup' && g.to !== null && phase() === 'play' && !busy && legal(G.st).find(s => s.from === g.p && s.to === g.to);
  stage.drop(g.p, !s); if (s) play(s);
};
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

// ---- The side panel ----
let pressing = false, late = false;               // never swap a button away while a finger is on it
panel.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (late) { late = false; draw(); } }));
const pick = (label, list, now, fn) => {
  const box = h('div', 'pick'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
  for (const [v, t] of list) { const b = button(t, '', () => { fn(v); save(); draw(); }); b.setAttribute('aria-pressed', v === now); box.append(b); } return box;
};
function draw() {
  if (pressing) { late = true; return; }
  const out = [], grow = () => h('div', 'grow'), st = G.st;
  if (!st) {
    out.push(h('h1', '', 'Draughts'), pick('Who is playing', [[false, 'Two players'], [true, 'Play the car']], G.solo, v => { G.solo = v; }));
    if (G.solo) out.push(pick('How good the car is', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], G.level, v => { G.level = v; }));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href);
    const row = h('div', 'row'); row.append(fs, button('Arcade', 'b', leave)); out.push(grow(), button('Start', 'b go', begin), row);
  } else {
    const list = h('div', 'people'), over = st.over;
    for (const side of [-G.me, G.me]) {
      const got = 12 - count(st.b, -side), d = h('div', (over ? over.win === side : st.turn === side) ? 'on' : ''), i = h('i', side > 0 ? 'w' : 'k'), who = h('span', '', name(side)), n = h('b', '', got);
      i.setAttribute('aria-hidden', 'true'); if (G.wins[side]) who.append(h('small', '', G.wins[side] + (G.wins[side] > 1 ? ' wins' : ' win')));
      n.setAttribute('aria-label', `${got} taken`); d.append(i, who, n); list.append(d);
    }
    const lead = side => name(side) === 'You' ? 'Your turn' : name(side) + '’s turn';
    out.push(h('h2', '', !over ? lead(st.turn) : !over.win ? 'It’s a draw' : name(over.win) === 'You' ? 'You win' : name(over.win) + ' wins'), list);
    if (over) {
      const lost = name(-over.win), say = { stuck: lost === 'You' ? 'You have no moves left.' : `${lost} has no moves left.`, repeat: 'The same position came up three times.', quiet: 'Forty moves each without a piece taken or a man moved.' }[over.why];
      if (say) out.push(h('p', '', say));
      out.push(grow(), button('Play again', 'b go', again), button('Change players', 'b', lobby), button('Arcade', 'b', leave));
    } else {
      if (!busy && mustTake().length) out.push(h('p', '', st.chain !== null ? 'Keep going. This piece can take again.' : 'You have to take.'));
      const row = h('div', 'row'); row.append(button('Take back', 'b', takeBack, busy || cars(st.turn) || st.chain !== null || !G.hist.some(x => !cars(x.turn))), button('Menu', 'b', menu)); out.push(grow(), row);
    }
  }
  panel.replaceChildren(...out);
}
const leave = () => { location.href = '../'; };
const help = () => pop(document.body, 'How to play', c => ['Move diagonally forward, one square at a time, on the dark squares. Black starts.', 'Jump over a piece to take it. If you can take, you have to, and you carry on while the same piece can take again.', 'Reach the far side and your piece becomes a king, which can also move backwards. That ends your turn.', 'You win when the other side has no pieces left or can’t move.'].forEach(t => c.append(h('p', '', t))));
const stop = win => { if (phase() !== 'play') return; run++; busy = false; G.st.over = { win, why: 'agreed' }; stage.set(G.st.b, { back: G.last }); ended(); };
const menu = () => pop(document.body, 'Menu', (card, end) => {
  const list = h('div', 'list'), b = (t, fn) => list.append(button(t, 'b', () => { end(); fn(); })), dim = document.body.classList.contains('evening');
  b(sfx.soundOn() ? 'Sound off' : 'Sound on', () => sfx.setSound(!sfx.soundOn()));
  b(dim ? 'Brighter lighting' : 'Dimmer lighting', () => light(!dim)); b('How to play', help);
  b('End game now', () => pop(document.body, 'End this game?', (c, x) => { const o = (t, fn) => c.append(button(t, 'b', () => { x(); fn(); })); if (G.solo) o('Give up', () => stop(-G.me)); else { o('White gives up', () => stop(BLACK)); o('Black gives up', () => stop(WHITE)); o('Call it a draw', () => stop(0)); } }));
  b('Change players', () => pop(document.body, 'Leave this game?', (c, x) => c.append(h('p', '', 'The game will be lost.'), button('Leave it', 'b go', () => { x(); lobby(); })))); b('Back to Arcade', leave);
  card.append(list, h('p', '', 'Your game is saved on this screen for 12 hours.'));
});
const light = evening => { document.body.classList.toggle('evening', evening); stage.light(evening); };

// ---- Go ----
const clear = () => { const r = panel.getBoundingClientRect(), wide = innerWidth > innerHeight; return { left: 16, top: 16, right: wide ? r.width + 16 : 16, bottom: wide ? 16 : r.height + 16 }; };
draw(); startWorker();
try { if (dev && new URLSearchParams(location.search).has('flat')) throw 0; stage = await (await import('./stage.js')).makeStage(canvas, clear); }
catch (e) { if (e) console.error(e); stage = (await import('./flat.js')).makeStage(canvas, clear); }
if (dev) window.game = { get G() { return G; }, get busy() { return busy; }, set G(v) { G = v; }, stage, legal, draw, show };
const hour = new Date().getHours(); light(hour < 7 || hour >= 19);
await stage.set((G.st ?? newGame()).b, { quick: true, turned: G.me === BLACK, back: G.last });
if (G.st) { stage.seat(true); sel = G.st.over || cars(G.st.turn) ? null : G.st.chain; draw(); show(); if (phase() === 'play' && cars(G.st.turn)) carTurn(); } else stage.lobby();
canvas.classList.add('ready');
try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {}
