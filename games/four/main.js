import { W, H, read, think } from './engine.js';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), panel = $('#panel'), canvas = $('#c'), SAVE = 'four-game';
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (text, cls, fn, off = false) => { const b = h('button', cls, text); b.type = 'button'; b.onclick = fn; b.disabled = off; return b; };

// st.g is the game on the board, or null on the title page. In a game against the car, the car is player 1.
let st = { level: 'medium', g: null }, stage, busy = true, col = 3, touch = null, epoch = 0;
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 12 * 36e5) { if (old.g) read(old.g); st = { level: old.level, g: old.g }; } } catch {}
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
const names = () => st.g.car ? ['You', 'The car'] : ['Brass', 'Ivory'];
const now = () => read(st.g), carsTurn = s => st.g.car && s.turn === 1 && !s.over;

// ---- Playing ----
const free = (tall, c) => tall[c] < H;
const point = () => {                            // show the waiting disc, and where it would land
  const s = st.g && now(); if (!s || s.over || busy) return stage.aim(null);
  if (carsTurn(s)) return stage.aim(3, 1);
  stage.aim(col, s.turn, free(s.tall, col) ? s.tall[col] * W + col : null);
};
async function play(c) {
  const s = now(); if (busy || s.over) return;
  if (!free(s.tall, c)) { sfx.nope(); return; }
  const mine = epoch; busy = true; st.g.moves.push(c); save();
  const p = s.tall[c] * W + c, after = now();
  if (after.over && after.winner !== null) st.g.wins[after.winner]++;
  if (after.over) save();
  const fell = stage.drop(p, s.turn); if (!after.over) draw();
  await fell; if (mine !== epoch) return;
  if (after.over) {
    draw();
    if (after.winner === null) sfx.drawn(); else { st.g.car && after.winner === 1 ? sfx.lost() : sfx.four(); stage.win(after.line, after.winner); }
    busy = false; return;
  }
  busy = false; draw(); next();
}
async function next() {
  point(); const s = now(); if (!carsTurn(s)) return;
  const mine = epoch, at = performance.now(), c = await ask({ first: st.g.first, moves: [...st.g.moves] }, st.level);
  await new Promise(r => setTimeout(r, Math.max(0, 750 - (performance.now() - at))));  // a beat, so the move can be followed
  if (mine !== epoch) return;
  stage.aim(c, 1, s.tall[c] * W + c); await new Promise(r => setTimeout(r, 260)); if (mine === epoch) play(c);
}
let brain, asked = 0;
try { brain = new Worker(new URL('brain.js', import.meta.url), { type: 'module' }); brain.addEventListener('error', () => { brain = null; }); } catch {}
const ask = (game, level) => new Promise(done => {
  const here = () => done(think(game, level === 'hard' ? 'medium' : level)); if (!brain) return here();
  const w = brain, id = ++asked, end = () => { clearTimeout(late); w.removeEventListener('message', got); w.removeEventListener('error', bad); };
  const got = e => { if (e.data.id === id) { end(); done(e.data.col); } }, bad = () => { end(); here(); }, late = setTimeout(bad, 6000);
  w.addEventListener('message', got); w.addEventListener('error', bad); w.postMessage({ id, game, level });
});
const canUndo = s => !busy && !s.over && !carsTurn(s) && st.g.moves.length > (st.g.car ? st.g.first : 0);
async function undo() {
  if (!canUndo(now())) return;
  const mine = ++epoch; busy = true; stage.aim(null);
  for (let n = st.g.car ? 2 : 1; n > 0 && st.g.moves.length; n--) { const p = now().last; st.g.moves.pop(); save(); sfx.tick(); await stage.lift(p); if (mine !== epoch) return; }
  busy = false; draw(); next();
}
async function begin(g) {
  played('four');
  const mine = ++epoch, was = st.g; busy = true; st.g = g; col = 3; save(); draw();
  if (was) await stage.empty(); else { await stage.show(read(g).cells); }
  if (mine !== epoch) return;
  busy = false; draw(); next();
}
const fresh = car => begin({ car, first: 0, moves: [], wins: [0, 0] });
const again = () => begin({ ...st.g, first: 1 - st.g.first, moves: [] });    // whoever went second goes first
const home = () => { epoch++; st.g = null; busy = false; touch = null; save(); stage.lobby(); draw(); };

// ---- Touch: press or slide to choose a column, let go to drop. Sliding off the board cancels. ----
const yours = () => st.g && !busy && !now().over && !carsTurn(now());
const steer = e => { const c = stage.column(e.clientX, e.clientY); if (c !== null && c !== col) { col = c; sfx.tick(); point(); } return c; };
canvas.addEventListener('pointerdown', e => { if (touch !== null || !yours() || steer(e) === null) return; touch = e.pointerId; canvas.setPointerCapture(touch); point(); });
canvas.addEventListener('pointermove', e => { if (yours() && (touch === e.pointerId || (touch === null && e.pointerType === 'mouse'))) steer(e); });
canvas.addEventListener('pointerup', e => { if (e.pointerId !== touch) return; touch = null; if (yours() && steer(e) !== null) play(col); });
canvas.addEventListener('pointercancel', e => { if (e.pointerId === touch) touch = null; });
addEventListener('keydown', e => {
  if ($('.pop')) { if (e.key === 'Escape') $('.pop').remove(); return; }
  if (!yours() || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (step) { col = Math.max(0, Math.min(W - 1, col + step)); point(); }
  else if (e.key >= '1' && e.key <= String(W)) { col = e.key - 1; play(col); }
  else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest?.('button,a')) { e.preventDefault(); play(col); }
});

// ---- The side panel ----
const LEVELS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
const levels = pick => { const r = h('div', 'pick'); LEVELS.forEach(([id, name]) => { const b = button(name, st.level === id ? 'b on' : 'b', () => pick(id)); b.setAttribute('aria-pressed', st.level === id); r.append(b); }); return r; };
function draw() {
  const out = [];
  if (!st.g) {
    const full = h('a', 'b', 'Go full screen'); full.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.origin + location.pathname);
    const row = h('div', 'row'), foot = h('div', 'foot'); row.append(full, button('Arcade', 'b', leave)); foot.append(row);
    const solo = h('section'); solo.append(h('h3', '', 'On your own'), levels(id => { st.level = id; save(); draw(); }), button('Play against the car', 'b', () => fresh(true)));
    const pair = h('section'); pair.append(h('h3', '', 'Together'), button('Two players', 'b go', () => fresh(false)));
    out.push(h('h1', '', 'Four in a row'), h('p', '', 'Take turns to drop a disc. The first to line up four, in any direction, wins.'), pair, solo, h('div', 'grow'), foot);
  } else {
    const s = now(), who = names(), list = h('div', 'people'), car = st.g.car;
    const title = !s.over ? car ? s.turn ? 'The car is thinking' : 'Your turn' : `${who[s.turn]}’s turn` : s.winner === null ? 'It’s a draw' : car && !s.winner ? 'You win' : `${who[s.winner]} wins`;
    who.forEach((n, i) => {
      const d = h('div', (s.over ? s.winner === i : s.turn === i) ? 'on' : ''), wins = h('b', '', st.g.wins[i]); wins.setAttribute('aria-label', `${st.g.wins[i]} won`);
      const disc = h('i', 'd' + i); disc.setAttribute('aria-hidden', 'true'); d.append(disc, h('span', '', n), wins); list.append(d);
    });
    const head = h('h2', '', title); head.setAttribute('role', 'status'); out.push(head, list);
    if (!s.over && !st.g.moves.length && !carsTurn(s)) out.push(h('p', '', 'Tap a column to drop a disc, or slide along the board and let go.'));
    out.push(h('div', 'grow'));
    if (s.over) out.push(button('Play again', 'b go', again));
    const row = h('div', 'row'); if (!s.over) row.append(button('Undo', 'b', undo, !canUndo(s))); row.append(button('Menu', 'b', menu)); out.push(row);
  }
  panel.replaceChildren(...out);
}
const pop = (title, fill) => {
  $('.pop')?.remove(); const back = h('div', 'pop'), card = h('div'), head = h('div', 'head'), end = () => back.remove(), x = button('✕', 'b x', end); x.setAttribute('aria-label', 'Close');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', title); back.onclick = e => { if (e.target === back) end(); };
  head.append(h('h3', '', title), x); card.append(head); fill(card, end); back.append(card); document.body.append(back); x.focus({ preventScroll: true });
};
const leave = () => { location.href = '../'; };
const menu = () => pop('Menu', (card, end) => {
  const list = h('div', 'list'), b = (t, fn) => list.append(button(t, 'b', () => { end(); fn(); })), dim = document.body.classList.contains('evening');
  b(sfx.soundOn() ? 'Sound off' : 'Sound on', () => sfx.setSound(!sfx.soundOn()));
  b(dim ? 'Brighter lighting' : 'Dimmer lighting', () => light(!dim));
  b('Start this game again', () => { if (!busy) begin({ ...st.g, moves: [], wins: undoneWins() }); });
  b('Change players', home); b('Back to Arcade', leave);
  if (st.g.car) card.append(h('p', '', 'How well the car plays'), levels(id => { st.level = id; save(); end(); }));
  card.append(list);
});
const undoneWins = () => { const s = now(); return st.g.wins.map((w, i) => s.over && s.winner === i ? w - 1 : w); };
const light = dim => { document.body.classList.toggle('evening', dim); stage.light(dim); };

// ---- Go ----
draw();
const clear = () => { const r = panel.getBoundingClientRect(), wide = innerWidth > innerHeight; return { left: 10, top: 10, right: wide ? r.width + 10 : 10, bottom: wide ? 10 : r.height + 10 }; };
try { if (dev && location.search.includes('flat')) throw 0; stage = await (await import('./stage.js')).makeStage(canvas, clear); }
catch (e) { if (e) console.error(e); stage = (await import('./flat.js')).makeStage(canvas, clear); }
if (dev) window.four = { get st() { return st; }, get busy() { return busy; }, stage };          // for the tests
const hour = new Date().getHours(); light(hour < 7 || hour >= 19);
busy = false;
if (st.g) { await stage.show(now().cells); const s = now(); if (s.winner !== null) stage.win(s.line, s.winner); draw(); next(); } else stage.lobby();
const awake = () => { try { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); } catch {} }; awake(); document.addEventListener('visibilitychange', awake);
