// The car screen. It runs the game; phones send hops, and get back how their player is doing.
import * as E from './engine.js';
import { connect, random } from '../verba/link.js';
import { listener } from '../race/direct.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const COLORS = E.SEATS, $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'dodge-game', AWAY = 17000, ORDER = ['hedgehog', 'pheasant', 'dog', 'cat'];
let st, G = null, link, linked = false, stage, seq = Date.now(), was = '', paused = false;
const seen = new Map(), acks = new Map(), blocked = new Set(), hands = new Map(), moves = [];
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old?.code && Array.isArray(old.people) && Date.now() - old.at < 6 * 36e5) st = old; else if (old?.best) st = { best: old.best }; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st?.code || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], best: st?.best || 0 };
for (const p of st.people) if (!Object.hasOwn(E.ANIMALS, p.animal)) p.animal = ORDER[p.seat];
history.replaceState(null, '', location.search + '#' + st.code);
const on = p => Date.now() - (seen.get(p.pid) || 0) < AWAY, joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]), man = pid => G?.players.find(p => p.pid === pid);
const HOW = { car: 'was flattened', train: 'met the train', water: 'fell in', slow: 'got left behind' }, famous = () => G?.starship && G.phase !== 'walk' && (stage.flight > 10.2 || G.phase === 'over');

// ---- Talking to phones ----
const told_ = t => G.local ? t.replace('was', 'were') : t;
const snapshot = p => {
  const c = man(p.pid), base = { t: 's', seq: ++seq, ack: acks.get(p.pid), phase: G ? G.phase : 'lobby', you: { name: p.name, seat: p.seat, animal: p.animal }, players: st.people.map(q => ({ name: q.name, seat: q.seat, animal: q.animal })), paused };
  if (G && !c) return { ...base, phase: G.phase === 'over' ? 'lobby' : 'wait' };
  if (G) base.run = { rows: c.best, out: c.out, car: c.end?.k, left: G.left === null ? null : Math.ceil(G.left), last: G.left !== null && !c.out, solo: G.solo, alive: E.alive(G).length, winner: G.winner?.name ?? null, won: G.winner === c, starship: G.starship, fame: famous(), tie: G.phase === 'over' && !G.winner, rank: E.ranking(G).indexOf(c) + 1 };
  return base;
};
const tell = p => link?.send(p.pid, snapshot(p)), tellAll = () => st.people.forEach(tell);
function press(pid, m) {                          // hops come as a running total plus the last few, so a lost message can't lose a hop
  if (!Number.isInteger(m.q) || typeof m.d !== 'string' || typeof m.e !== 'string') return; seen.set(pid, Date.now()); let a = hands.get(pid);
  if (!a || a.e !== m.e) { if (a?.old === m.e) return; a = { e: m.e, q: Math.max(0, m.q - (m.f ? 1 : 0)), old: a?.e }; hands.set(pid, a); } const n = Math.min(m.q - a.q, m.d.length); if (n <= 0) return; a.q = m.q; if (paused || G?.phase !== 'run') return;
  for (const d of m.d.slice(-Math.min(n, 2))) if ('udlr'.includes(d)) moves.push([pid, d]);
}
const lines = listener(press);
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return; let p = st.people.find(q => q.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player', idle = !G || G.phase === 'over';
    if (!p) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      const gone = st.people.length >= 4 && idle && st.people.find(q => !on(q)); if (gone) { st.people.splice(st.people.indexOf(gone), 1); lines.drop(gone.pid); }
      if (st.people.length >= 4) return link.send(m.pid, { t: 'no', why: 'full' });
      const seat = [0, 1, 2, 3].find(s => !st.people.some(q => q.seat === s)), animal = [ORDER[seat], ...Object.keys(E.ANIMALS)].find(a => !st.people.some(q => q.animal === a)); p = { pid: m.pid, name: who, seat, animal }; st.people.push(p); st.people.sort((a, b) => a.seat - b.seat); sfx.joined(); seen.set(m.pid, Date.now()); tellAll();
    } else if (idle) p.name = who;
    seen.set(m.pid, Date.now()); save(); panel(); return tell(p);
  }
  if (!p) return; seen.set(m.pid, Date.now());
  if (m.a === 'i') return press(m.pid, m);
  if (m.a === 'rtc') return lines.offer(m.pid, m, r => link.send(m.pid, r));
  if (acks.get(m.pid)?.id === m.id) return tell(p);   // a repeat of something already done
  if (m.a === 'animal' && Object.hasOwn(E.ANIMALS, m.animal)) { p.animal = m.animal; save(); panel(); }
  if (m.a === 'go' && (!G || G.phase === 'over')) start();
  acks.set(m.pid, { id: m.id }); tellAll();
}
setInterval(() => { const now = st.people.map(p => p.pid + on(p)).join() + linked; if (now !== was) { was = now; panel(); } tellAll(); }, 4000);

// ---- One frame ----
let last = 0, told = '', toldAt = 0, tags = new Map();
const keys = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
addEventListener('keydown', e => { const d = keys[e.key]; if (d && G?.phase === 'run' && !paused && !e.repeat) { moves.push([G.players[0].pid, d]); e.preventDefault(); } });      // a keyboard plays as the first player
const waiting = () => st.people.map((p, i) => ({ ...p, x: Math.round((i - (st.people.length - 1) / 2) * 3), row: 0, face: 0 }));
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; const run = G && !paused;
  if (run && dt) { const n = Math.max(1, Math.round(dt * 60)); for (let k = 0; k < n; k++) happened(E.step(G, dt / n, k ? [] : moves.splice(0))); }
  stage.draw(G ?? idle, G ? G.players : waiting(), paused ? 0 : dt); hud(); if (!run) return;
  const f = stage.flight; sfx.engine(G.starship && f > stage.LIFT - .7 && f < 15 ? f < 9.2 ? .9 : .9 * Math.max(0, 1 - (f - 9.2) / 3) : 0);
  const key = G.phase + G.players.map(p => p.best + (p.out ?? '')).join() + (G.left === null ? '' : Math.ceil(G.left)) + famous(); if (key !== told && now - toldAt > 260) { told = key; toldAt = now; tellAll(); }
}
const say = (t, secs = 2.2) => { const n = $('#note'); n.replaceChildren(...(t ? [h('span', '', t)] : [])); clearTimeout(say.t); if (t) say.t = setTimeout(() => n.replaceChildren(), secs * 1000); };
const shout = (t, cls = '') => { const c = $('#cnt'); c.className = cls; c.replaceChildren(...(t ? [h('span', '', t)] : [])); };
function happened(ev) {
  for (const e of ev) {
    if (G.phase === 'over' && ['bell', 'train'].includes(e.e)) continue;      // the traffic carries on quietly behind the result
    stage.happen(e, G); const p = e.p;
    if (e.e === 'count') { shout(String(e.n)); sfx.count(); } if (e.e === 'go') { shout('Go!', 'go'); sfx.count(true); setTimeout(() => shout(''), 800); tellAll(); }
    if (e.e === 'hop') sfx.hop(p.seat); if (e.e === 'log') sfx.wood(); if (e.e === 'bonk') sfx.bonk(); if (e.e === 'bump') sfx.bump(); if (e.e === 'bell') sfx.bell(); if (e.e === 'train') sfx.train();
    if (e.e === 'out') { sfx.out_(e.how, p.animal); say(`${p.name} ${told_(HOW[e.how])}`); }
    if (e.e === 'final') { sfx.final(); say(`${p.name} is the last one left. Keep going for 30 seconds!`, 3.5); tellAll(); } if (e.e === 'tick' && e.n <= 10) sfx.tick(e.n); if (e.e === 'made') { sfx.made(); say(`${p.name} made it. The traffic has stopped!`, 3.5); }
    if (e.e === 'launch') { say(''); [5, 4, 3, 2, 1].forEach((n, i) => setTimeout(() => { if (G?.phase === 'launch') sfx.tick(n); }, 200 + i * 1000)); }
    if (e.e === 'over') { if (G.solo) { const n = G.players[0].best; G.record = n > (st.best || 0); st.best = Math.max(st.best || 0, n); save(); } if (!G.starship) { sfx.win(); setTimeout(() => panel(), 1500); } else panel(); tellAll(); }
  }
}

// ---- Words over the picture ----
const set = (e, t) => { if (e.textContent !== t) e.textContent = t; }; let chipKey = '', chips = [], sung = false;
function hud() {
  const live = !!G && !['launch', 'over'].includes(G.phase); $('#menu').hidden = !G || G.phase === 'over'; $('#chips').hidden = !live; const list = live && G.left === null ? G.players : [];
  const key = list.map(p => p.pid + p.animal + p.name).join(); if (key !== chipKey) { chipKey = key; chips = list.map(p => { const d = h('div', 'chip'), i = h('img'), b = h('b'); d.style.setProperty('--c', COLORS[p.seat]); i.src = `art/${p.animal}.webp`; i.alt = ''; d.append(i, h('span', '', p.name), b); if (G.solo && st.best) d.append(h('small', '', `Record ${st.best}`)); return { d, b }; }); $('#chips').replaceChildren(...chips.map(c => c.d)); }
  list.forEach((p, i) => { set(chips[i].b, String(p.best)); chips[i].d.classList.toggle('out', !!p.out); });
  const c = $('#clock'), t = live && G.phase === 'run' && G.left !== null; c.hidden = !t; if (t) { const p = E.alive(G)[0]; if (!c.firstChild) c.append(h('b'), h('span'), h('i')); set(c.children[0], String(Math.ceil(G.left))); set(c.children[1], 'seconds to Starship'); c.style.setProperty('--c', COLORS[p?.seat ?? 0]); c.style.setProperty('--k', (100 - G.left / E.FINAL * 100).toFixed(1) + '%'); c.classList.toggle('near', G.left <= 10); }
  for (const p of G ? G.players : waiting()) { let e = tags.get(p.pid); if (!e) { tags.set(p.pid, e = h('div', 'tag')); $('#tags').append(e); } const at = G?.phase === 'over' ? null : stage.tag(p); e.hidden = !at; if (!at) continue; const late = G?.phase === 'run' && p.row < G.cam + 1.6 && G.moved; set(e, late ? 'Hurry up!' : p.name); e.classList.toggle('late', late); e.style.setProperty('--c', COLORS[p.seat]); e.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(-50%,-100%)`; }
  for (const [pid, e] of tags) if (!(G ? G.players : st.people).some(p => p.pid === pid)) { e.remove(); tags.delete(pid); }
  const f = $('#fame'), sing = famous(); if (sing !== sung) { sung = sing; f.hidden = !sing; f.className = ''; if (sing) { const t = h('h1'); t.append(G.winner.name, ' is ', h('em', '', 'Terafabulous')); f.replaceChildren(t); sfx.fanfare(); } }
  const five = G?.phase === 'launch' && stage.flight > .2 && stage.flight < stage.LIFT + .8 ? Math.ceil(stage.LIFT - stage.flight) : null, word = five === null ? null : five > 0 ? String(five) : 'Lift off!'; if (word !== hud.word) { hud.word = word; if (word) { const d = h('h1', '', word); f.hidden = false; f.className = 'count'; f.replaceChildren(d); } else if (!sing) { f.hidden = true; } }
}

// ---- The side panel: joining, and the result ----
const side = $('#panel'); let pressing = false, pending = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (pending) { pending = false; panel(); } }));
let qr; const joinBits = () => { const u = joinUrl(), p = h('p', '', `Scan with your phone’s camera, or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `), d = h('div', 'join'); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); if (!qr) { const q = qrcode(0, 'M'); q.addData(u.href + '#' + st.code); q.make(); qr = h('div'); qr.id = 'qr'; qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); qr.firstChild.setAttribute('aria-label', 'QR code to join'); } d.append(qr.cloneNode(true), p); return d; };
const face = (a, c) => { const d = h('li', 'seat'), i = h('img'); i.src = `art/${a}.webp`; i.alt = ''; d.style.setProperty('--c', c); d.append(i); return d; };
function panel() {
  if (pressing) { pending = true; return; } const over = G?.phase === 'over', stars = over && G.starship, open = !G || (over && !stars); side.hidden = !open; $('#title').hidden = !!G; $('#again').hidden = !stars; if (stage) stage.shift = open ? side.offsetWidth / innerWidth : 0;
  if (stars) { const go = button('Play again', 'go', start); return $('#again').replaceChildren(go, button('Change players', '', lobby), button('Arcade', '', leave)); } if (!open) return; const out = [], list = h('ul'); list.id = 'seats';
  if (!G) {
    const n = st.people.length; for (let s = 0; s < 4; s++) { const p = st.people.find(q => q.seat === s); if (!p) { const d = h('li', 'seat free'); d.append(h('span', '', 'Free seat')); list.append(d); continue; } const d = face(p.animal, COLORS[s]), b = h('b', '', p.name); b.append(h('small', '', on(p) ? E.ANIMALS[p.animal] : 'Offline')); const x = button('✕', '', () => { st.people.splice(st.people.indexOf(p), 1); blocked.add(p.pid); lines.drop(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); save(); panel(); tellAll(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(b, x); list.append(d); }
    out.push(h('p', '', linked ? 'One to four can play, each with a phone. The driver can’t play while driving.' : 'Connecting to the phone link.'), joinBits(), list, h('div', 'grow'), button(n ? `Start with ${n} ${n > 1 ? 'players' : 'player'}` : 'Waiting for players', 'go', start, !n || !stage), button('Single player on this screen', '', choose, !stage));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else {
    const w = G.winner, best = Math.max(...G.players.map(p => p.best)); for (const p of E.ranking(G)) { const d = face(p.animal, COLORS[p.seat]), b = h('b', '', p.name); b.append(h('small', '', p.out ? HOW[p.out][0].toUpperCase() + HOW[p.out].slice(1) : '')); d.append(b, h('time', '', `${p.best} ${p.best === 1 ? 'hop' : 'hops'}`)); list.append(d); }
    const near = Math.max(1, Math.ceil(G.left ?? 0)); out.push(h('h2', '', G.solo ? `${best} ${best === 1 ? 'hop' : 'hops'}` : w ? `${w.name} wins!` : 'It’s a draw!'), h('p', '', G.solo ? G.record ? 'That’s the new record for this car.' : `The record is ${st.best}.` : G.left !== null ? `Starship was ${near} ${near === 1 ? 'second' : 'seconds'} away.` : 'Nobody was left to reach Starship.'), list, h('div', 'grow'), button('Play again', 'go', () => start(G.local))); const r = h('div', 'row'); r.append(button(G.local ? 'Main menu' : 'Change players', '', lobby), button('Arcade', '', leave)); if (G.local) out.push(button('Change character', '', () => { lobby(); choose(); })); out.push(r);
  }
  side.replaceChildren(...out);
}
let idle = null; const scenery = () => { idle = E.newGame({ people: [{ pid: '-' }], seed: 11 }); idle.phase = 'idle'; idle.players = []; };
const fresh = () => { paused = false; moves.length = 0; last = 0; shout(''); say(''); $('#fame').hidden = true; sung = false; hud.word = null; told = ''; stage.cut(); sfx.engine(0); };
// One player on this screen, with no phone: local is the character they picked.
const choose = () => show('Play on this screen', c => { const g = h('div'); g.id = 'pick'; for (const [a, label] of Object.entries(E.ANIMALS)) { const b = button('', '', () => { st.here = a; close(); start(a); }), i = h('img'); i.src = `art/${a}.webp`; i.alt = ''; b.append(i, h('span', '', label)); b.setAttribute('aria-pressed', a === st.here); g.append(b); } c.append(h('p', '', 'Swipe up, down, left or right anywhere on the screen to hop. A tap hops forwards. The driver can’t play while driving.'), h('p', '', 'Pick your character to start:'), g); });
const swipes = new Map(), FAR = 28;               // a swipe counts as soon as it has gone far enough, without waiting for the finger to lift
const flick = d => { if (G?.phase === 'run' && !paused) moves.push([G.players[0].pid, d]); };
addEventListener('pointerdown', e => { if (G?.local && !paused && !e.target.closest('button,a,#panel,#pop')) swipes.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
addEventListener('pointermove', e => { const a = swipes.get(e.pointerId); if (!a || a.done) return; const x = e.clientX - a.x, y = e.clientY - a.y; if (Math.hypot(x, y) < FAR) return; a.done = true; flick(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u'); });
addEventListener('pointerup', e => { const a = swipes.get(e.pointerId); swipes.delete(e.pointerId); if (a && !a.done) flick('u'); }); addEventListener('pointercancel', e => swipes.delete(e.pointerId));
document.addEventListener('contextmenu', e => e.preventDefault());
function start(local) {
  if (!stage || (G && G.phase !== 'over')) return; if (typeof local === 'string') { G = E.newGame({ people: [{ pid: 'here', name: 'You', seat: 0, animal: local }], seed: Math.random() * 2 ** 32 }); G.local = local; played('dodge'); fresh(); say('Swipe to hop', 3.5); save(); panel(); return tellAll(); }
  if (!st.people.length) return; for (const p of st.people.filter(p => !on(p))) if (st.people.length > 1) { st.people.splice(st.people.indexOf(p), 1); lines.drop(p.pid); } G = E.newGame({ people: st.people, seed: dev && +new URLSearchParams(location.search).get('seed') || Math.random() * 2 ** 32 }); played('dodge'); fresh(); save(); panel(); tellAll();
}
const lobby = () => { G = null; fresh(); panel(); tellAll(); }, leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (title, fill) => { paused = !!G; sfx.engine(0); const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; tellAll(); }, close = () => { pop.hidden = true; paused = false; last = 0; tellAll(); };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => ['Use the arrows on your phone to hop, or swipe on this screen in single player. Get across the roads, rivers and railway lines without being hit or falling in.', 'Pick a hedgehog, pheasant, dog, cat or Optimus on your phone.', 'Hop into someone to shove them one space. Pushing them under a Cybertruck is allowed.', 'In the river, stand on logs and lily pads. Logs will carry you off the side if you stay too long.', 'When the lights flash at a railway line, a train is coming.', 'Keep up. Fall too far behind and a drone takes you away.', 'The last one left wins. If they survive another 30 seconds, they reach Starship.', 'On your own, see how far you can get. The traffic gets faster the further you go.'].forEach(t => c.append(h('p', '', t))));
$('#menu').onclick = () => show('Paused', c => c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), ...(G.local ? [] : [button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(joinBits())))]), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave)));
addEventListener('resize', () => panel());

// ---- Go ----
panel();
const online = connect('dodge' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); }).then(l => { link = l; });
try { stage = (await import('./stage.js')).makeStage($('#c')); scenery(); } catch (e) { console.error(e); show('This screen can’t draw the game', c => c.append(h('p', '', 'Traffic Dodgers needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
await online; panel(); requestAnimationFrame(frame);
if (dev) window.dodge = { get G() { return G; }, st, stage, start, moves, seen, E };
