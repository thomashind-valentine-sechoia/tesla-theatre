// The car screen. It runs the real game; phones shake, drag and tap, and the car decides what happens.
import * as E from './engine.js';
import { LOOK } from './pieces.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const img = p => { const i = h('img'); i.src = `art/${p}.webp`; i.alt = LOOK[p].name; i.draggable = false; return i; };
const wait = ms => new Promise(r => setTimeout(r, ms)), SAVE = 'snakes-game', AWAY = 17000;
let st, link, linked = false, stage, seq = Date.now(), was = '', epoch = 0;
const seen = new Map(), acks = new Map(), blocked = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], g: null };
if (st.g) E.next(st.g);                           // closed while a piece was walking: it has arrived
history.replaceState(null, '', location.search + '#' + st.code);

const g = () => st.g, people = () => st.g ? st.g.players : st.people, name = i => people()[i]?.name ?? '';
const on = p => p.by !== 'phone' || Date.now() - (seen.get(p.pid) || 0) < AWAY;
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Talking to phones ----
let settling = false, shaking = null;             // shaking: { i, since, last }
const list = () => { const G = g(); return E.steps(G.from, G.die); };
const snapshot = i => {
  const G = g(), p = people()[i], base = { t: 's', seq: ++seq, phase: G ? settling ? 'settle' : G.phase : 'lobby', you: { i, name: p.name, piece: p.piece, at: p.at ?? 0, out: !!p.out }, ack: acks.get(p.pid), players: people().map(q => ({ name: q.name, piece: q.piece, at: q.at ?? 0, out: !!q.out })) };
  if (!G) return base; const known = !settling && G.phase !== 'roll';
  return { ...base, n: G.n, turn: G.turn, rolling: !!shaking, die: known ? G.die : null, steps: known ? list() : null, to: known ? G.to : null, end: known ? G.end : null, ride: known && G.ride ? G.ride.kind : null, again: known && G.again, over: G.over };
};
const tell = i => { const p = people()[i]; if (p?.by === 'phone') link?.send(p.pid, snapshot(i)); };
const tellAll = () => people().forEach((_, i) => tell(i));
const free = () => E.PIECES.filter(p => !st.people.some(q => q.piece === p));
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  let i = people().findIndex(p => p.pid === m.pid); const G = g();
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player';
    if (i < 0 && G) {
      const seat = Number.isInteger(m.claim) && people()[m.claim];
      if (seat && !seat.out && seat.by === 'phone' && !on(seat)) { seat.pid = m.pid; i = m.claim; save(); }
      else return link.send(m.pid, { t: 'no', why: 'started', seats: people().flatMap((p, k) => on(p) || p.out ? [] : [{ i: k, name: p.name }]) });
    }
    if (i < 0) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (!free().length) { const c = st.people.findIndex(p => p.by === 'car'); if (c < 0) return link.send(m.pid, { t: 'no', why: 'full' }); st.people.splice(c, 1); }
      st.people.push({ pid: m.pid, name: who, piece: free()[0], by: 'phone' }); i = st.people.length - 1; sfx.play('joined'); seat_();
    } else if (!G && people()[i].name !== who) people()[i].name = who;
    seen.set(m.pid, Date.now()); save(); check(); return tell(i);
  }
  if (i < 0) return; seen.set(m.pid, Date.now());
  const mine = G && G.turn === i && m.k === G.n && !settling;
  if (m.a === 'shake') { if (mine) shake(i, Math.max(0, Math.min(1, +m.w || 0))); return; }
  if (m.a === 'drag') { if (mine && G.phase === 'move' && !finger) { dragged = Date.now(); stage.along(i, list(), Math.max(0, Math.min(G.die, +m.d || 0))); } return; }
  if (acks.get(m.pid)?.id === m.id) return tell(i);   // a repeat of something already done
  let ok = false;
  if (m.a === 'pick' && !G && free().includes(m.piece)) { st.people[i].piece = m.piece; ok = true; sfx.play('joined'); seat_(); save(); panel(); tellAll(); }
  if (m.a === 'stop' && mine) { ok = true; release(i); }
  if (m.a === 'back' && mine && G.phase === 'move') { ok = true; dragged = 0; back(); }
  if (m.a === 'go' && mine) { ok = G.phase === 'move'; if (ok) go(!!m.carried); }
  acks.set(m.pid, { id: m.id, ok }); tell(i);
}
setInterval(() => { check(); tellAll(); }, 4000);
const check = () => { const now = people().map(p => p.name + on(p)).join() + linked; if (now !== was) { was = now; panel(); } };

// ---- A turn ----
function shake(i, power) {
  const G = g(); if (!G || G.phase !== 'roll' || G.turn !== i || settling) return false;
  const fresh = !shaking; shaking ??= { i, since: Date.now() }; if (shaking.freed) return false; shaking.last = Date.now(); shaking.power = power; stage.shake(power); if (fresh) { panel(); tellAll(); } return true;
}
async function release(i) {                       // the die only settles once the shaking stops
  const G = g(), me = epoch; if (!G || G.phase !== 'roll' || G.turn !== i || settling || shaking?.freed) return;
  if (!shaking) shake(i, .6); shaking.freed = true; const left = 500 - (Date.now() - shaking.since); if (left > 0) await wait(left); if (me !== epoch) return;
  shaking = null; settling = true; E.roll(G); panel(); tellAll(); save(); const ok = await stage.settle(G.die); if (me !== epoch || !ok) return; settling = false; changed();
}
let finger = null, dragged = 0;
async function go(carried) {
  const G = g(), me = epoch, i = G.turn; if (settling || !E.go(G)) return; finger = null; dragged = 0; stage.mark(null); save(); panel(); tellAll(); const same = () => me === epoch;
  const path = list(); if (G.to !== path[0] && path.includes(E.LAST) && G.to !== E.LAST) say('Too far! Back down you go');
  if (!(carried ? await stage.land(i, G.to) : await stage.hop(i, path)) || !same()) return;
  if (G.ride) { say(G.ride.kind === 'ladder' ? `Up the ladder to ${G.end}!` : G.ride.kind === 'snake' ? `Snake! Down to ${G.end}` : `Down the slide to ${G.end}`); if (!await stage.ride(i, G.ride) || !same()) return; } else await wait(260);
  if (!same()) return; stage.rest(i); const again = G.again; E.next(G); if (again && G.phase === 'roll') say(`A six! ${name(i)} rolls again`); changed();
}
async function back() { const G = g(), i = G.turn, me = epoch; if (await stage.land(i, G.players[i].at) && me === epoch && g()?.phase === 'move') stage.rest(i); }
let thought = 0;
function changed() {                              // a new turn, a die to act on, or the end
  const G = g(); if (!G) return tellAll(); const over = G.phase === 'over'; thought++;
  if (G.phase === 'move') stage.mark(list(), G.to); else stage.mark(null);
  if (over) { stage.view('over', G.over.i ?? -1); if (G.over.i !== null) sfx.play('fanfare'); } else stage.view('play');
  if (G.phase === 'roll') sfx.play('turn');
  save(); panel(); tellAll(); if (!over && G.players[G.turn].by === 'car') drive(G.turn, thought);
}
async function drive(i, mine) {                   // the car takes its own turn
  const G = g(), ok = () => g() === G && thought === mine; await wait(700); if (!ok()) return;
  if (G.phase === 'roll') { const end = Date.now() + 700 + Math.random() * 600; while (Date.now() < end) { shake(i, .7); await wait(60); if (!ok()) return; } release(i); }
  else if (G.phase === 'move') go();
}

// ---- Touching the car screen ----
const cv = $('#c'), myMove = () => g()?.phase === 'move' && !settling && g().players[g().turn].by !== 'car';
cv.addEventListener('pointerdown', e => { if (finger || !stage || !myMove() || !stage.near(g().turn, e.clientX, e.clientY)) return; finger = { id: e.pointerId, n: null }; cv.setPointerCapture(e.pointerId); move(e); });
const move = e => { if (finger?.id !== e.pointerId) return; const u = stage.under(e.clientX, e.clientY); finger.n = u.n; stage.lift(g().turn, u.p); stage.hover(u.n); };
cv.addEventListener('pointermove', move);
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (finger?.id !== e.pointerId) return; const n = finger.n; finger = null; stage.hover(null); if (!myMove()) return; const G = g(); if (t === 'pointerup' && n === G.to) return go(true); if (n && n !== G.players[G.turn].at) { sfx.play('no'); say(`That’s ${n}. Drop it on ${G.to}`); } back(); });

// ---- Words over the board ----
let sayT; const say = text => { clearTimeout(sayT); $('#say').replaceChildren(h('h2', '', text)); sayT = setTimeout(() => $('#say').replaceChildren(), 2600); };

// ---- The side panel ----
const side = $('#panel'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
let held = null; const act = button('', 'go'); act.id = 'act';     // hold to shake, let go to roll
const hold = e => { const G = g(); if (held || G?.phase !== 'roll' || settling || shaking || G.players[G.turn].by === 'car') return; e.preventDefault(); try { act.setPointerCapture(e.pointerId); } catch {} const i = G.turn; act.classList.add('down'); act.textContent = 'Let go to roll'; held = { i, t: setInterval(() => shake(i, .55 + Math.random() * .4), 60) }; shake(i, .7); };
const unhold = () => { if (!held) return; clearInterval(held.t); const { i } = held; held = null; act.classList.remove('down'); release(i); };
act.addEventListener('pointerdown', hold); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) act.addEventListener(t, unhold);
act.addEventListener('keydown', e => { if (e.repeat || (e.key !== ' ' && e.key !== 'Enter') || g()?.phase !== 'roll') return; hold(e); }); act.addEventListener('keyup', unhold);
act.addEventListener('click', () => { if (myMove() && act.dataset.for === 'move') go(); });
const joinBits = () => { const u = joinUrl(), url = u.href + '#' + st.code, q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); const p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); return [d, p]; };
function panel() {
  if (pressing) { waiting = true; return; } const G = g(), out = [];
  if (!G) {
    const n = st.people.length, seats = h('div', 'seats');
    for (const p of E.PIECES) { const i = st.people.findIndex(q => q.piece === p), q = st.people[i], b = button('', 'seat' + (q ? '' : ' free'), () => q ? taken(i) : add(p)); b.style.setProperty('--c', LOOK[p].color); b.append(img(p), h('b', '', q?.name ?? LOOK[p].name), h('small', '', !q ? 'Tap to add' : q.by === 'car' ? 'The car' : q.by === 'here' ? 'Here' : on(q) ? 'Phone' : 'Offline')); seats.append(b); }
    out.push(h('h1', '', 'Snakes and Ladders'), h('p', '', linked ? 'Scan to play on your phone. Up to four can play, but not the driver while driving.' : 'Connecting to the phone link.'), ...joinBits(), seats, h('div', 'grow'), button(n > 1 ? `Start with ${n} players` : n ? 'Add one more player' : 'Waiting for players', 'go', start, n < 2));
    const fs = h('a', 'b', 'Full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else if (G.phase === 'over') {
    const w = G.over.i, who = h('div', 'who'); if (w !== null) { who.style.setProperty('--c', LOOK[G.players[w].piece].color); who.append(img(G.players[w].piece)); } const t = h('div'); t.append(h('h2', '', w === null ? 'Game over' : `${name(w)} wins!`)); who.append(t);
    out.push(who, h('p', '', w === null ? '' : G.over.alone ? 'Everyone else has left.' : `First to the summit, in ${G.players[w].rolls} rolls.`), standings(G), h('div', 'grow'), button('Play again', 'go', start), button('Change players', '', lobby), button('Arcade', '', leave));
  } else {
    const p = G.players[G.turn], who = h('div', 'who'), t = h('div'); who.style.setProperty('--c', LOOK[p.piece].color); t.append(h('h2', '', p.name)); who.append(img(p.piece), t);
    const known = G.phase !== 'roll' && !settling, phone = p.by === 'phone', car = p.by === 'car', away = phone && !on(p);
    t.append(h('p', '', shaking ? 'Shaking the die' : settling ? 'Here it comes' : G.phase === 'roll' ? car ? 'The car is rolling' : away ? 'Phone offline, so roll here' : phone ? 'Shake your phone to roll' : 'Your turn to roll' : G.phase === 'move' ? `Rolled a ${G.die}` : G.ride ? G.ride.kind === 'ladder' ? 'Going up!' : 'Going down!' : `Rolled a ${G.die}`));
    act.className = 'go' + (G.phase === 'roll' && phone && !away ? ' quiet' : '') + (held ? ' down' : ''); act.dataset.for = known ? 'move' : 'roll'; act.style.visibility = G.phase === 'moving' ? 'hidden' : ''; act.disabled = !held && (settling || !!shaking || car || G.phase === 'moving');
    if (!held) act.textContent = known ? `Go to ${G.to}` : phone && !away ? 'Or hold here, and let go to roll' : 'Hold to shake, let go to roll';
    out.push(who, act, h('p', '', G.phase === 'move' && !settling && !car ? 'Or drag the piece to the glowing square.' : '\u00a0'), h('div', 'grow'), standings(G)); const r = h('div', 'row'); r.append(button('Menu', '', menu), button(sfx.soundOn() ? 'Sound on' : 'Sound off', '', () => { sfx.setSound(!sfx.soundOn()); panel(); })); out.push(r);
  }
  const focus = document.activeElement === act; side.replaceChildren(...out); if (focus && act.isConnected) act.focus();
}
const standings = G => { const l = h('div', 'list'); (G.phase === 'over' ? E.places(G) : G.players.map((_, i) => i)).forEach(i => { const p = G.players[i], r = h('div', 'row1' + (i === G.turn && G.phase !== 'over' ? ' on' : '')), s = h('span', '', p.name); r.style.setProperty('--c', LOOK[p.piece].color); if (p.out || !on(p)) s.append(h('em', '', p.out ? 'left' : 'offline')); const at = G.phase === 'moving' && i === G.turn ? G.from : p.at; r.append(img(p.piece), s, h('strong', '', p.out ? '' : at || 'Start')); l.append(r); }); return l; };
const pop = $('#pop'), show = (title, fill) => { const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const seat_ = () => { stage?.setPieces(st.people); stage?.sync(null); };
const add = p => show(`Who’s playing the ${LOOK[p].name}?`, c => { const put = by => () => { if (free().includes(p)) { st.people.push({ pid: random(20), name: LOOK[p].name, piece: p, by }); sfx.play('joined'); seat_(); save(); } close(); panel(); tellAll(); }; c.append(button('Someone using this screen', 'go', put('here')), button('The car', '', put('car')), h('p', '', 'To play on a phone, scan the code instead. You choose your piece there.')); });
const taken = i => { const p = st.people[i]; show(p.name, c => c.append(button('Remove from the game', '', () => { const k = st.people.indexOf(p); if (k >= 0) { st.people.splice(k, 1); if (p.by === 'phone') { blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); } seat_(); save(); } close(); panel(); tellAll(); }))); };
const reset = () => { epoch++; thought++; shaking = null; settling = false; finger = null; if (held) { clearInterval(held.t); held = null; act.classList.remove('down'); } stage.shake(null); clearTimeout(sayT); $('#say').replaceChildren(); };
const stay = () => st.g.players.filter(p => !p.out).map(({ pid, name, piece, by }) => ({ pid, name, piece, by }));
const setUp = () => { stage.setBoard(g().board); stage.setPieces(g().players); stage.sync(g()); };
const start = () => { if (st.g) st.people = stay(); if (st.people.length < 2) return lobby(); reset(); const first = st.g?.over?.i ? 1 : 0; if (first) st.people.push(st.people.shift()); st.g = E.newGame(st.people, Math.floor(Math.random() * 1e9)); played('snakes'); setUp(); changed(); };
const lobby = () => { if (st.g) st.people = stay(); reset(); st.g = null; seat_(); stage.mark(null); stage.view('lobby'); save(); panel(); tellAll(); };
const leave = () => { location.href = '../'; };
const help = () => show('How to play', c => ['Start on the beach and race to square 100 at the summit. The board is different every game.', 'On your turn, shake your phone. The die keeps tumbling until you stop. If your phone can’t sense shaking, hold the die on it and let go.', 'Then drag your piece to the glowing square, on your phone or on this screen, or tap Go.', 'Land at the foot of a ladder and you climb it. Land on a snake’s head or the top of a slide and down you go.', 'A six gives you another roll. Roll too many at the top and you walk back down by the extra.'].forEach(t => c.append(h('p', '', t))));
const menu = () => show('Menu', c => c.append(button('How to play', '', help), button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(...joinBits()))), button('Remove a player', '', () => show('Who’s leaving?', d => E.alive(g()).forEach(i => d.append(button(name(i), '', () => { const G = g(), mine = G.turn === i; if (mine) { reset(); if (G.phase === 'moving') E.next(G); stage.sync(G); } if (G.phase !== 'over') E.remove(G, i); close(); mine || G.phase === 'over' ? changed() : (save(), panel(), tellAll()); }))))), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave), h('p', '', 'The game stays saved on this screen for six hours.')));

// ---- Go ----
panel();
try { stage = await (await import('./stage.js')).makeStage(cv, sfx.play); }
catch (e) { console.error(e); show('This screen can’t draw the game', c => c.append(h('p', '', 'Snakes and Ladders needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
const measure = () => stage.view(g() ? g().phase === 'over' ? 'over' : 'play' : 'lobby', g()?.over?.i ?? -1, side.offsetWidth / innerWidth); addEventListener('resize', measure);
if (g()) { setUp(); measure(); changed(); } else { stage.setBoard(E.makeBoard(Math.floor(Math.random() * 1e9))); seat_(); measure(); } stage.jump();
if (dev) window.snakes = { E, get st() { return st; }, stage, changed, go, release, shake };     // for the tests
let last = 0, rattled = 0;
const frame = now => {
  requestAnimationFrame(frame); stage.draw(last ? Math.min(.1, (now - last) / 1000) : 0); last = now;
  if (shaking) { if (!shaking.freed && Date.now() - shaking.last > 1700) release(shaking.i); else if (now - rattled > 130 - 70 * (shaking.power ?? .5)) { rattled = now; sfx.play('rattle', shaking.power ?? .5); } }
  if (dragged && Date.now() - dragged > 4000) { dragged = 0; if (g()?.phase === 'move') back(); }     // the phone went quiet mid-drag
};
requestAnimationFrame(frame);
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('snakes' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); });
