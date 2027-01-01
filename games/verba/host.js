// The car screen. It holds the real game; phones send requests and get back only what they may see.
import { TILES, EMPTY, RACK, newGame, act, preview, finish, loadWords } from './engine.js';
import { connect, random } from './link.js';
import { playerView, h, button, pop, letters } from './rack.js';
import * as sfx from './sound.js';
import qrcode from './vendor/qrcode.mjs';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), panel = $('#panel'), flyer = $('#fly'), canvas = $('#c');
const SAVE = 'amp-game', AWAY = 17000;
let st, words = null, link, stage, busy = false, linked = false, seq = Date.now(), wasOn = '';
const seen = new Map(), acks = new Map(), blocked = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };

try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 12 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);            // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], g: null, n: 0 };
history.replaceState(null, '', location.search + '#' + st.code);

const g = () => st.g, phase = () => st.g ? st.g.phase : 'lobby';
const on = p => p.local || Date.now() - (seen.get(p.pid) || 0) < AWAY;
const people = () => st.g ? st.g.players : st.people;
const joinUrl = () => new URL('../join/' + (dev ? location.search : ''), location.href.split('#')[0]);
const pretty = c => c.slice(0, 4) + '-' + c.slice(4);

// ---- Talking to players ----
const attempt = () => {
  const r = g() && preview(g(), words); if (!r) return null;
  return { ok: r.ok && !!words, err: r.err ?? (words ? undefined : 'Loading the word list.'), total: r.total, full: r.full, words: r.words.map(w => w.word).join(' + '), list: r.words };
};
const snapshot = (p, i) => {
  const base = { t: 's', seq: ++seq, phase: phase(), you: { i, name: p.name, rack: p.rack }, ack: acks.get(p.pid) };
  if (!g()) return base;
  const t = attempt(); if (t) delete t.list;
  return { ...base, game: st.n, turn: g().turn, bag: g().bag.length, staged: g().turn === i ? g().staged.map(t => t.id) : [], try: g().turn === i ? t : null,
    players: g().players.map(q => ({ name: q.name, score: q.score, on: on(q) })) };
};
const tell = pid => { const i = people().findIndex(p => p.pid === pid); if (i >= 0 && !people()[i].local) link?.send(pid, snapshot(people()[i], i)); };
const tellAll = () => people().forEach(p => tell(p.pid));

function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  let i = people().findIndex(p => p.pid === m.pid);
  if (m.a === 'hi') {
    const name = String(m.name || '').trim().slice(0, 14) || 'Player';
    if (i < 0 && g()) {
      const seat = Number.isInteger(m.claim) && people()[m.claim];
      if (seat && !on(seat)) { seat.pid = m.pid; i = m.claim; }
      else return link.send(m.pid, { t: 'no', why: 'started', seats: people().flatMap((p, k) => on(p) ? [] : [{ i: k, name: p.name }]) });
    }
    if (i < 0) {
      if (blocked.delete(m.pid)) return;         // a removed phone's last hello
      if (people().length >= 4) return link.send(m.pid, { t: 'no', why: 'full' });
      st.people.push({ pid: m.pid, name }); sfx.joined();
    } else if (!g()) people()[i].name = name;
    seen.set(m.pid, Date.now()); save(); check(); return tell(m.pid);
  }
  if (i < 0 || !g()) return;
  seen.set(m.pid, Date.now());
  if (acks.get(m.pid)?.id === m.id) return tell(m.pid);      // a repeat of something already done
  const r = request(i, m);
  acks.set(m.pid, { id: m.id, ok: r.ok, err: r.err });
  tellAll();
}
function request(i, a) {
  if (busy) return { ok: false, err: 'One moment, the last word is still landing.' };
  if (a.a === 'play' && !words) return { ok: false, err: 'The word list is still loading.' };
  const r = act(g(), i, a, words);
  if (r.ok) after(r.move);
  return r;
}
async function after(m) {
  save();
  if (!m) { sfx.rustle(); stage.stage(staged()); return draw(); }
  if (m.kind === 'play') {
    busy = true; draw();
    await stage.play(m, () => { sfx.chime(m.total); showFly(`+${m.total}`, 'big', m.words[0].cells); });
    busy = false; flyer.hidden = true;
  } else { sfx.rustle(); stage.stage([]); }
  if (phase() === 'over') { sfx.fanfare(); stage.win(); }
  draw(); tellAll(); turnToSeat();
}
const staged = () => g().staged.map(t => ({ ...t, w: TILES[t.id] === '&' }));
const check = () => { const now = people().map(p => p.name + on(p)).join() + linked; if (now !== wasOn) { wasOn = now; draw(); } };
setInterval(() => { check(); tellAll(); }, 6000);

// ---- Placing tiles on the board ----
let held = null;
const free = pos => g().board[pos] === '.' && !g().staged.some(t => t.pos === pos && t.id !== held?.id);
const lift = e => e.pointerType === 'mouse' ? 0 : 46;        // a tile rides above the finger, so you can see it
canvas.addEventListener('pointerdown', e => {
  if (held || busy || phase() !== 'play') return;
  const id = stage.hit(e.clientX, e.clientY, 1.05); if (id === null) return;
  held = { id, pid: e.pointerId, x: e.clientX, y: e.clientY, moved: false, pos: null }; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!held || e.pointerId !== held.pid) return;
  if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
  held.moved = true; flyer.hidden = true;
  held.pos = stage.drag(held.id, e.clientX, e.clientY - lift(e), free);
});
const drop = async e => {
  if (!held || e.pointerId !== held.pid) return;
  const d = held, t = g().staged.find(x => x.id === d.id); held = null;
  if (!t) return;
  const wild = TILES[t.id] === '&', was = t.pos;
  if (d.moved && e.type === 'pointerup') { t.pos = d.pos; if (t.pos !== null) sfx.clack(); }
  if (wild && t.pos === null) t.l = '&';
  placed();
  if (wild && t.pos !== null && (was === null || !d.moved)) {
    const l = await letters(document.body); if (l) t.l = l; if (g()?.staged.includes(t)) placed();
  }
};
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
const placed = () => { save(); stage.stage(staged()); draw(); tellAll(); };
function showFly(text, cls, cells) {
  const { x, y } = stage.screen(cells);
  flyer.className = ''; flyer.getBoundingClientRect(); flyer.className = cls; flyer.textContent = text;
  flyer.style.left = Math.max(90, x) + 'px'; flyer.style.top = Math.max(110, y - 6) + 'px'; flyer.hidden = false;
}

// ---- The side panel ----
const fitQr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return d; };
const joinBits = () => { const u = joinUrl(), p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', pretty(st.code))); return [fitQr(u.href + '#' + st.code), p]; };
const badge = p => { const i = h('i', '', [...p.name][0].toUpperCase()); i.setAttribute('aria-hidden', 'true'); return i; };
const listed = new Set();
let pressing = false, late = false;               // never swap a button away while a finger is on it
panel.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (late) { late = false; draw(); } }));
function draw() {
  if (pressing) { late = true; return; }
  const out = [];
  if (phase() === 'lobby') {
    const list = h('div', 'people');
    st.people.forEach((p, i) => {
      const d = h('div', listed.has(p.pid) ? '' : 'pop-in'); listed.add(p.pid);
      d.append(h('span', '', p.name)); if (!on(p)) d.append(h('small', '', 'offline'));
      const x = button('✕', '', () => { st.people.splice(i, 1); listed.delete(p.pid); if (!p.local) { blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); } save(); draw(); });
      x.setAttribute('aria-label', `Remove ${p.name}`); d.append(x); list.append(d);
    });
    out.push(h('h1', '', 'Verba'), h('p', '', st.people.length ? '' : 'Scan with your phone’s camera to join. Up to four can play. The driver can’t play while driving.'), ...joinBits(), list);
    if (!linked) out.push(h('p', '', 'Connecting to the phone link.'));
    if (st.people.length < 4) out.push(button('Add a player without a phone', 'b', addLocal));
    const foot = h('div', 'foot'); foot.append(button(st.people.length > 1 ? `Start with ${st.people.length} players` : 'Start', 'b go', start, !st.people.length));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href);
    fs.style.cssText = 'display:grid;place-items:center;color:inherit;text-decoration:none;font-weight:600';
    const row = h('div', 'row'); row.append(fs, button('Arcade', 'b', leave)); foot.append(row); out.push(h('div', 'grow'), foot);
  } else {
    const G = g(), who = G.players[G.turn], over = G.phase === 'over', top = Math.max(...G.players.map(p => p.score));
    const won = G.players.filter(p => p.score === top), list = h('div', 'people');
    G.players.forEach((p, i) => {
      const d = h('div', !over && i === G.turn ? 'on' : over && p.score === top ? 'on' : '');
      d.append(badge(p), h('span', '', p.name)); if (!on(p)) d.append(h('small', '', 'offline')); d.append(h('b', '', p.score)); list.append(d);
    });
    out.push(h('h2', '', over ? won.length > 1 ? 'It’s a draw' : `${won[0].name} wins` : `${who.name}’s turn`), list);
    if (over) out.push(h('p', '', 'Points for tiles left on a stand have been taken off.'), h('div', 'grow'), button('Play again', 'b go', () => begin(G.players, (G.starter + 1) % G.players.length)), button('Change players', 'b', lobby), button('Arcade', 'b', leave));
    else {
      const t = busy ? null : attempt(), last = G.log.at(-1);
      if (t) {
        const box = h('div', 'try');
        t.list.forEach(w => { const d = h('div', w.valid === false ? 'no' : ''); d.append(h('span', '', w.word), h('span', '', w.score)); box.append(d); });
        if (t.full) { const d = h('div'); d.append(h('span', '', 'All seven tiles'), h('span', '', 40)); box.append(d); }
        if (t.err) box.append(h('p', '', t.err));
        out.push(box);
        const cells = t.list[0]?.cells ?? G.staged.filter(x => x.pos !== null).map(x => x.pos);
        if (!held) t.ok ? showFly(t.total, 'ok', cells) : t.list.length ? showFly('Not a word', 'no', cells) : (flyer.hidden = true);
      } else {
        if (!busy) flyer.hidden = true;
        out.push(h('p', '', busy ? '' : G.staged.length ? 'Drag the tiles from the tray onto the board. Tap an & tile to change its letter.' : who.local ? 'Pass the screen over when you’re ready.' : 'Choosing tiles on their phone.'));
        if (last && !G.staged.length) { const n = G.players[last.i].name; out.push(h('p', '', last.kind === 'play' ? `${n} scored ${last.total} with ${last.words.map(w => w.word).join(' and ')}.` : last.kind === 'swap' ? `${n} swapped ${last.n} ${last.n > 1 ? 'tiles' : 'tile'}.` : last.kind === 'skip' ? `${n} was skipped.` : `${n} passed.`)); }
      }
      out.push(h('div', 'grow'));
      if (G.staged.length && !busy) out.push(
        button(t?.ok ? `Finish for ${t.total}` : 'Finish turn', 'b go', () => { request(G.turn, { a: 'play' }); tellAll(); }, !t?.ok),
        button('Take tiles back', 'b', () => { request(G.turn, { a: 'unstage' }); tellAll(); turnToSeat(); }));
      else if (who.local && !busy) out.push(button(`Show ${who.name}’s tiles`, 'b go', turnToSeat));
      const row = h('div', 'row'); row.append(button(`Bag: ${G.bag.length}`, 'b', () => {}, true), button('Menu', 'b', menu)); out.push(row);
      if (!linked && G.players.some(p => !p.local)) out.push(h('p', '', 'Phone link lost. Reconnecting.'));
    }
  }
  panel.className = phase() === 'lobby' ? 'lobby' : ''; panel.replaceChildren(...out);
}
const help = () => pop(document.body, 'How to play', c => ['Make words across or down, joined to words already there. The first one goes through the & square.', '2L and 3L multiply one letter. 2W and 3W multiply the whole word. Each works once, on the turn you cover it.', 'The & tile can be any letter and scores nothing. Use all seven tiles in one turn for 40 extra.', 'The game ends when the bag is empty and someone plays their last tile, or when everyone passes or swaps twice in a row.'].forEach(t => c.append(h('p', '', t))));
const leave = () => { location.href = '../'; };
const menu = () => pop(document.body, 'Menu', (card, end) => {
  const list = h('div', 'list'), b = (t, fn) => list.append(button(t, 'b', () => { end(); fn(); })), who = g().players[g().turn].name;
  b(sfx.soundOn() ? 'Sound off' : 'Sound on', () => sfx.setSound(!sfx.soundOn()));
  b(document.body.classList.contains('evening') ? 'Brighter lighting' : 'Dimmer lighting', () => light(!document.body.classList.contains('evening')));
  b('How to play', help);
  b('Reconnect a phone', () => pop(document.body, 'Scan to get back in', c => c.append(...joinBits())));
  b(`Skip ${who}`, () => { if (busy) return; const i = g().turn; if (act(g(), i, { a: 'pass' }, words).ok) { g().log.at(-1).kind = 'skip'; after(g().log.at(-1)); } });
  b('End game now', () => pop(document.body, 'End this game?', (c, x) => c.append(h('p', '', 'Scores are counted as they stand.'), button('End game', 'b go', () => { x(); if (busy || phase() !== 'play') return; g().staged = []; finish(g(), null); after({ kind: 'end' }); }))));
  b('Back to Arcade', leave);
  card.append(list, h('p', '', 'Your game is saved on this screen for 12 hours.'));
});
const light = evening => { document.body.classList.toggle('evening', evening); stage.light(evening); };

// ---- Starting, and players without a phone ----
const addLocal = () => pop(document.body, 'Who’s playing on this screen?', (card, end) => {
  const f = h('form'), i = h('input'); i.maxLength = 14; i.required = true; i.setAttribute('aria-label', 'Name'); f.style.cssText = 'display:grid;gap:12px';
  const go = button('Add', 'b go', null); go.type = 'submit'; f.append(i, go);
  f.onsubmit = e => { e.preventDefault(); const name = i.value.trim(); if (!name) return; if (st.people.length < 4) st.people.push({ pid: random(20), name, local: true }); save(); end(); draw(); };
  card.append(f); setTimeout(() => i.focus());
});
const start = () => begin(st.people, 0);
async function begin(list, first) {
  st.people = list.map(({ pid, name, local }) => ({ pid, name, local })); st.n = Date.now(); st.g = newGame(st.people, first); played('verba');
  views.clear(); save(); draw(); tellAll();
  busy = true; await stage.show(EMPTY); busy = false; draw(); turnToSeat();
}
const lobby = () => { st.people = g().players.map(({ pid, name, local }) => ({ pid, name, local })); st.g = null; save(); listed.clear(); stage.lobby(); draw(); tellAll(); };

const views = new Map(), seat = $('#seat'), cover = $('#cover');
function turnToSeat() {                          // hide the stand behind a "pass the screen" page first
  seat.hidden = true; cover.hidden = true;
  if (phase() !== 'play' || busy || g().staged.length) return;
  const i = g().turn, p = g().players[i]; if (!p.local) return;
  cover.replaceChildren(h('h2', '', `Pass the screen to ${p.name}`), button('Show my tiles', 'b go', () => {
    cover.hidden = true; seat.hidden = false;
    const old = views.get(p.pid)?.el, el = old ?? h('div'); el.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0';
    seat.firstElementChild.replaceChildren(el);
    if (!old) views.set(p.pid, { el, view: playerView(el, { key: '-' + p.pid, send: a => { const r = request(i, a); if (r.ok) { seat.hidden = true; } refresh(r); tellAll(); } }) });
    const refresh = r => views.get(p.pid).view.update(snapshot(p, i), r);
    refresh();
  }), button('Look at the board', 'b', () => { cover.hidden = true; }));
  cover.hidden = false;
}

// ---- Go ----
draw();
const clear = () => { const r = panel.getBoundingClientRect(), wide = innerWidth > innerHeight; return { left: 12, top: 12, right: wide ? r.width + 12 : 12, bottom: wide ? 12 : r.height + 12 }; };
const flat = dev && new URLSearchParams(location.search).has('flat');
try { if (flat) throw 0; stage = await (await import('./stage.js')).makeStage(canvas, clear); }
catch (e) {
  if (e) console.error(e);
  stage = (await import('./flat.js')).makeStage(canvas, clear);
  canvas.style.zIndex = 3;             // still catches the touches, above the flat board
}
panel.style.zIndex = 4;
if (dev) window.amp = { get st() { return st; }, stage, get busy() { return busy; } };          // for the tests
const hour = new Date().getHours(); light(hour < 7 || hour >= 19);
if (g()) { await stage.show(g().board, true); stage.stage(staged()); draw(); turnToSeat(); } else stage.lobby();
const getWords = () => loadWords().then(w => { words = w; draw(); tellAll(); }, () => setTimeout(getWords, 8000)); getWords();
try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {}
link = await connect(st.code, 'car', hear, up => { linked = up; draw(); if (up) tellAll(); });
