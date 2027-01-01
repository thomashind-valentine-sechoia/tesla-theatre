// The game on the car's screen: two people taking turns, or one against the car.
import { WHITE, BLACK, newGame, apply, from, to, promo, victim, rookMove } from './engine.js';
import { picture } from './shapes.js';
import { h, button, pop } from '../verba/rack.js';
import * as sfx from '../verba/sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), panel = $('#panel'), flyer = $('#fly'), canvas = $('#c'), SAVE = 'chess-game', FLAT = 'chess-flat';
const wait = ms => new Promise(r => setTimeout(r, ms));
// solo: against the car. me: the side at the bottom, and yours when solo. moves: the whole game. agreed: how it ended, if not on the board.
let G = { on: false, moves: [], agreed: null, solo: false, level: 'medium', me: WHITE, wins: { 1: 0, '-1': 0 } };
let stage, busy = false, run = 0, sel = null, grip = null, asking = false;
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 12 * 36e5) G = old; } catch {}
let st = newGame(G.moves); if (G.agreed) st.over = G.agreed;
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...G, at: Date.now() })); } catch {} };
const phase = () => !G.on ? 'lobby' : st.over ? 'over' : 'play';
const cars = side => G.solo && side !== G.me, colour = side => side > 0 ? 'White' : 'Black';
const name = side => G.solo ? cars(side) ? 'The car' : 'You' : colour(side);

// ---- The car thinks in the background ----
let worker = null, asks = new Map(), ask = 0;
const startWorker = () => { try { worker = new Worker(new URL('ai.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { asks.get(e.data.id)?.(e.data.m); asks.delete(e.data.id); }; worker.onerror = () => { worker = null; asks.forEach(f => f(null)); asks.clear(); }; } catch { worker = null; } };
const think = async () => {
  const got = worker && await new Promise(done => { asks.set(++ask, done); worker.postMessage({ id: ask, moves: G.moves, level: G.level }); });
  return got || (await import('./ai.js')).think(G.moves, G.level);
};

// ---- Playing ----
const movesOf = p => st.legal.filter(m => from(m) === p), targets = p => [...new Set(movesOf(p).map(to))], turn = () => st.P.turn;
const show = () => stage.mark(phase() !== 'play' || busy || cars(turn()) ? {} : { sel, to: sel === null ? [] : targets(sel) });
const king = side => side > 0 ? st.P.kw : st.P.kb, last = () => G.moves.length ? [from(G.moves.at(-1)), to(G.moves.at(-1))] : [];
async function choose(p, q) {                    // a pawn reaching the far side can become one of four pieces
  const all = movesOf(p).filter(m => to(m) === q); if (all.length < 2) return play(all[0]);
  const me = run, side = turn(); asking = true;
  const m = await pop(document.body, 'What should your pawn become?', (card, end) => { const row = h('div', 'up'); for (const [t, n] of [[5, 'Queen'], [4, 'Rook'], [3, 'Bishop'], [2, 'Knight']]) { const b = button('', 'b', () => end(all.find(m => promo(m) === t))); b.innerHTML = picture(t, side); b.append(h('span', '', n)); row.append(b); } card.append(row); });
  asking = false; if (me !== run) return; if (m) play(m); else { sel = null; show(); }
}
async function play(m) {
  if (busy || !st.legal.includes(m)) return; busy = true; sel = null; const me = run;
  const s = { from: from(m), to: to(m), over: victim(st.P, m), rook: rookMove(m), promo: promo(m) }; apply(st, m); G.moves.push(m); save(); draw();
  await stage.step(s); if (me !== run) return; busy = false;
  if (st.check) stage.alarm(king(turn()));
  if (st.over) return ended();
  if (st.check) { sfx.joined(); shout('Check', king(turn())); }
  draw(); show(); if (cars(turn())) carTurn();
}
async function carTurn() {
  const me = run, [m] = await Promise.all([think(), wait(750)]);
  if (me === run && phase() === 'play' && !busy) play(m);
}
async function ended() {
  const { win } = st.over, me = run; if (win) G.wins[win]++; save(); sel = null; draw(); stage.mark({});
  if (!win) return sfx.chime(1);
  if (st.over.why === 'mate') shout('Checkmate', king(-win)); await stage.topple(king(-win)); if (me !== run) return;
  if (!cars(win)) { sfx.fanfare(); stage.win(); } else sfx.chime(1);
}
const canBack = () => !busy && !asking && G.moves.length > (G.solo && G.me === BLACK ? 1 : 0) && (st.over || !cars(turn()));
function takeBack() {
  if (!canBack()) return; if (st.over?.win) G.wins[st.over.win]--;
  if (G.agreed) G.agreed = null; else do G.moves.pop(); while (cars(G.moves.length % 2 ? BLACK : WHITE));
  st = newGame(G.moves); sel = null; save(); settle(lay());
}
const lay = o => stage.set(st.P.b, st.taken, { back: last(), turned: G.me === BLACK, ...o });
async function settle(moving) { const me = ++run; busy = true; draw(); await moving; if (me !== run) return; busy = false; if (st.check) stage.alarm(king(turn())); draw(); show(); if (phase() === 'play' && cars(turn())) carTurn(); }
function begin() { played('chess'); G.on = true; G.moves = []; G.agreed = null; st = newGame(); sel = null; save(); settle(Promise.all([stage.seat(), lay()])); }
const again = () => { if (G.solo) { G.me = -G.me; G.wins = { 1: G.wins[-1], '-1': G.wins[1] }; } begin(); };     // solo players swap colours
const lobby = () => { run++; busy = false; Object.assign(G, { on: false, moves: [], agreed: null, wins: { 1: 0, '-1': 0 } }); if (!G.solo) G.me = WHITE; st = newGame(); sel = null; save(); lay(); stage.lobby(); draw(); };
function shout(text, p) {
  const { x, y } = stage.pixel(p); flyer.className = ''; flyer.getBoundingClientRect(); flyer.textContent = text; flyer.hidden = false; flyer.className = 'big';
  const half = flyer.offsetWidth / 2 + 12, edge = innerWidth > innerHeight ? panel.getBoundingClientRect().left : innerWidth;
  flyer.style.left = Math.max(half, Math.min(edge - half, x)) + 'px'; flyer.style.top = Math.max(170, y - 60) + 'px';
}

// ---- Touch: tap a piece then a square, or drag it there ----
canvas.addEventListener('pointerdown', e => {
  if (grip || busy || asking || phase() !== 'play' || cars(turn())) return;
  const can = sel === null ? [] : targets(sel), p = stage.hit(e.clientX, e.clientY, can, st.legal.map(from));
  if (can.includes(p)) return choose(sel, p);
  if (p !== null && targets(p).length) {
    grip = { p, id: e.pointerId, x: e.clientX, y: e.clientY, was: sel === p, moved: false, to: null }; canvas.setPointerCapture(e.pointerId);
    if (sel !== p) { sel = p; sfx.tick(); show(); }
  } else { sel = null; show(); }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== grip?.id || (!grip.moved && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 9)) return;
  grip.moved = true; grip.to = stage.drag(grip.p, e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 34), targets(grip.p));
});
const drop = e => {
  if (e.pointerId !== grip?.id) return; const g = grip; grip = null;
  if (!g.moved) { if (g.was) { sel = null; show(); } return; }
  const ok = e.type === 'pointerup' && g.to !== null && phase() === 'play' && !busy, many = ok && movesOf(g.p).filter(m => to(m) === g.to).length > 1;
  stage.drop(g.p, !ok || many); if (ok) choose(g.p, g.to);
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
const WORTH = [0, 1, 3, 3, 5, 9], WHY = { stuck: 'Stalemate. There are no moves left, but the king isn’t in check.', bare: 'Neither side has enough pieces left to win.', repeat: 'The same position came up three times.', quiet: 'Fifty moves each without a piece taken or a pawn moved.' };
function draw() {
  if (pressing) { late = true; return; }
  const out = [], grow = () => h('div', 'grow');
  if (!G.on) {
    out.push(h('h1', '', 'Chess'), pick('Who is playing', [[false, 'Two players'], [true, 'Play the car']], G.solo, v => { G.solo = v; if (!v && G.me === BLACK) { G.me = WHITE; lay(); } }));
    if (G.solo) out.push(pick('How good the car is', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], G.level, v => { G.level = v; }), pick('Your pieces', [[WHITE, 'Play white'], [BLACK, 'Play black']], G.me, v => { if (v !== G.me) { G.me = v; lay(); } }));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href);
    const row = h('div', 'row'); row.append(fs, button('Arcade', 'b', leave)); out.push(grow(), button('Start', 'b go', begin), row);
  } else {
    const list = h('div', 'people'), over = st.over, worth = side => st.P.b.reduce((n, v) => n + (v * side > 0 ? WORTH[Math.abs(v)] ?? 0 : 0), 0);
    for (const side of [-G.me, G.me]) {
      const up = worth(side) - worth(-side), d = h('div', (over ? over.win === side : turn() === side) ? 'on' : ''), i = h('i'), who = h('span', '', name(side)); i.innerHTML = picture(6, side);
      if (G.wins[side]) who.append(h('small', '', G.wins[side] + (G.wins[side] > 1 ? ' wins' : ' win')));
      d.append(i, who); if (up > 0) { const n = h('b', '', '+' + up); n.setAttribute('role', 'img'); n.setAttribute('aria-label', `Ahead by ${up}`); d.append(n); } list.append(d);
    }
    const lead = side => name(side) === 'You' ? 'Your turn' : name(side) + '’s turn', say = over ? over.why === 'mate' ? 'Checkmate.' : WHY[over.why] : st.check ? name(turn()) === 'You' ? 'You’re in check.' : name(turn()) + ' is in check.' : '';
    out.push(h('h2', '', !over ? lead(turn()) : !over.win ? 'It’s a draw' : name(over.win) === 'You' ? 'You win' : name(over.win) + ' wins'), list);
    if (say) out.push(h('p', '', say));
    const said = h('div', 'said'); said.setAttribute('aria-label', 'Moves so far'); st.says.forEach((t, i) => { if (i % 2 === 0) said.append(h('span', 'n', i / 2 + 1)); said.append(h('span', i === st.says.length - 1 ? 'now' : '', t)); }); out.push(said);
    if (over) { const row = h('div', 'row'); row.append(button('Take back', 'b', takeBack, !canBack()), button('Change players', 'b', lobby)); out.push(button('Play again', 'b go', again), row, button('Arcade', 'b', leave)); }
    else { const row = h('div', 'row'); row.append(button('Take back', 'b', takeBack, !canBack()), button('Menu', 'b', menu)); out.push(row); }
  }
  panel.replaceChildren(...out); const said = panel.querySelector('.said'); if (said) said.scrollTop = said.scrollHeight;
}
const leave = () => { location.href = '../'; };
const help = () => pop(document.body, 'How to play', c => ['Tap a piece to see where it can go, then tap a glowing spot, or drag the piece there. An orange ring means you can take that piece.', 'Attack the other king so it can’t escape. That is checkmate, and it wins the game. If your own king is in check, you have to deal with it straight away.', 'To castle, move your king two squares towards a rook. It works when neither has moved, nothing is between them, and the king isn’t in check or passing through it.', 'A pawn that moves two squares past an enemy pawn can be taken as if it had moved one, but only on the very next move. A pawn that reaches the far side becomes a better piece.'].forEach(t => c.append(h('p', '', t))));
const stop = win => { if (phase() !== 'play') return; run++; busy = false; asking = false; st.over = G.agreed = { win, why: 'agreed' }; ended(); };
const menu = () => pop(document.body, 'Menu', (card, end) => {
  const list = h('div', 'list'), b = (t, fn) => list.append(button(t, 'b', () => { end(); fn(); })), dim = document.body.classList.contains('evening');
  b(sfx.soundOn() ? 'Sound off' : 'Sound on', () => sfx.setSound(!sfx.soundOn()));
  b(dim ? 'Brighter lighting' : 'Dimmer lighting', () => light(!dim)); b(flat ? '3D board' : 'Flat board', () => { try { localStorage.setItem(FLAT, flat ? '' : 'yes'); } catch {} location.reload(); });
  if (!G.solo) b('Turn the board', () => { if (busy) return; G.me = -G.me; sel = null; save(); settle(lay()); }); b('How to play', help);
  b('End game now', () => pop(document.body, 'End this game?', (c, x) => { const o = (t, fn) => c.append(button(t, 'b', () => { x(); fn(); })); if (G.solo) o('Give up', () => stop(-G.me)); else { o('White gives up', () => stop(BLACK)); o('Black gives up', () => stop(WHITE)); o('Call it a draw', () => stop(0)); } }));
  b('Change players', () => pop(document.body, 'Leave this game?', (c, x) => c.append(h('p', '', 'The game will be lost.'), button('Leave it', 'b go', () => { x(); lobby(); })))); b('Back to Arcade', leave);
  card.append(list, h('p', '', 'Your game is saved on this screen for 12 hours.'));
});
const light = evening => { document.body.classList.toggle('evening', evening); stage.light(evening); };

// ---- Go ----
const clear = () => { const r = panel.getBoundingClientRect(), wide = innerWidth > innerHeight; return { left: 16, top: 16, right: wide ? r.width + 16 : 16, bottom: wide ? 16 : r.height + 16 }; };
let flat = false; try { flat = localStorage.getItem(FLAT) === 'yes'; } catch {}
draw(); startWorker();
try { if (flat || (dev && new URLSearchParams(location.search).has('flat'))) throw 0; stage = await (await import('./stage.js')).makeStage(canvas, clear); }
catch (e) { if (e) console.error(e); flat = true; document.body.classList.add('plain'); stage = (await import('./flat.js')).makeStage(canvas, clear); }
if (dev) window.game = { get G() { return G; }, get st() { return st; }, get busy() { return busy; }, load(moves) { G.moves = moves; G.on = true; st = newGame(moves); stage.seat(true); lay({ quick: true }); settle(); }, stage, play, draw };
const hour = new Date().getHours(); light(hour < 7 || hour >= 19);
await lay({ quick: true });
if (G.on) { stage.seat(true); if (st.check) stage.alarm(king(turn())); if (st.over?.win) stage.topple(king(-st.over.win)); draw(); show(); if (phase() === 'play' && cars(turn())) carTurn(); } else stage.lobby();
canvas.classList.add('ready');
try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {}
