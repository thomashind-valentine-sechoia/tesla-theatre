// The car screen. It runs the race; phones send steering and pedals, and get back their place and lap.
import * as E from './engine.js';
import { track, TRACKS } from './track.js';
import { connect, random } from '../verba/link.js';
import { listener } from './direct.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { icon } from './icons.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const COLORS = E.SEATS, $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'race-game', AWAY = 17000, nth = n => n + (['th', 'st', 'nd', 'rd'][n] ?? 'th'), clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
let st, G = null, link, linked = false, stage, seq = Date.now(), was = '', paused = false, loading = false;
const seen = new Map(), acks = new Map(), blocked = new Set(), hands = new Map();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && TRACKS[old.id] && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], id: 'coast', laps: 3, rivals: 'easy' };
const FIRST = ['cybertruck', 'roadster', 'model3', 'models'], PAINT = ['silver', 'red', 'blue', 'white'];   // until people pick for themselves
for (const p of st.people) { if (!E.CARS[p.car]) p.car = FIRST[p.seat]; if (!Object.hasOwn(E.PAINTS, p.color)) p.color = PAINT[p.seat]; }
history.replaceState(null, '', location.search + '#' + st.code);
const on = p => Date.now() - (seen.get(p.pid) || 0) < AWAY, joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]), carOf = pid => G?.cars.find(c => c.pid === pid);

// ---- Talking to phones ----
const snapshot = p => {
  const c = carOf(p.pid), base = { t: 's', seq: ++seq, ack: acks.get(p.pid), phase: G && !loading ? G.phase : 'lobby', you: { name: p.name, seat: p.seat, car: p.car, color: p.color }, players: st.people.map(q => ({ name: q.name, seat: q.seat, car: q.car })), track: TRACKS[st.id].name, paused };
  if (G && !c) return { ...base, phase: 'wait' };
  if (G && c) base.race = { place: c.place, of: G.cars.length, lap: Math.max(1, c.lap), laps: G.laps, time: c.time, best: c.laps.length ? Math.min(...c.laps) : null, wrong: !!c.wrong, items: c.items, room: E.CARS[c.car].storage, power: +c.power.toFixed(2), pilot: Math.ceil(E.helper(c)), fly: !!E.CARS[c.car].fly, wait: E.recharge(c.car), hit: c.spin > 0 };
  if (G?.phase === 'over') base.top = E.ranking(G).slice(0, 3).map(i => G.cars[i].name);
  return base;
};
const tell = p => link?.send(p.pid, snapshot(p)), tellAll = () => st.people.forEach(tell);
const orders = [];                                // weapons to fire and Autopilots to switch on, in the next frame
function steer(pid, m) {                          // steering arrives by both roads, so only the newest counts
  const a = hands.get(pid), num = v => (Number.isFinite(v) ? v : 0); if (![m.n, m.s].every(Number.isFinite) || (a && m.n <= a.n)) return; const v = { n: m.n, steer: Math.max(-1, Math.min(1, m.s)), gas: !!m.g, brake: !!m.b, f: num(m.f), a: num(m.a2), at: performance.now() }; if (Number.isFinite(m.p)) v.power = Math.max(0, Math.min(1, m.p));
  hands.set(pid, v); seen.set(pid, Date.now()); if (!a || !G || paused) return;       // buttons are sent as running totals, so a lost message can't lose a press
  if (v.f > a.f) orders.push([pid, 'use']); if (v.a > a.a) orders.push([pid, 'engage']);
}
const lines = listener(steer);
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return; let p = st.people.find(q => q.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Driver';
    if (!p) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      const gone = st.people.length >= 4 && !G && st.people.find(q => !on(q)); if (gone) { st.people.splice(st.people.indexOf(gone), 1); lines.drop(gone.pid); }
      if (st.people.length >= 4) return link.send(m.pid, { t: 'no', why: 'full' });
      const seat = [0, 1, 2, 3].find(s => !st.people.some(q => q.seat === s)); p = { pid: m.pid, name: who, seat, car: FIRST[seat], color: PAINT[seat] }; st.people.push(p); st.people.sort((a, b) => a.seat - b.seat); sfx.joined(); seen.set(m.pid, Date.now()); tellAll();
    } else if (!G) p.name = who;
    seen.set(m.pid, Date.now()); save(); panel(); return tell(p);
  }
  if (!p) return; seen.set(m.pid, Date.now());
  if (m.a === 'i') return steer(m.pid, m);
  if (m.a === 'rtc') return lines.offer(m.pid, m, r => link.send(m.pid, r));
  if (acks.get(m.pid)?.id === m.id) return tell(p);   // a repeat of something already done
  if (m.a === 'car' && Object.hasOwn(E.CARS, m.car)) { p.car = m.car; if (typeof m.color === 'string' && Object.hasOwn(E.PAINTS, m.color)) p.color = m.color; save(); panel(); }
  if (m.a === 'go' && (!G || G.phase === 'over')) start();
  if (m.a === 'reset' && G?.phase === 'race') { const c = carOf(m.pid); if (c && c.time === null && G.clock - (c.lifted ?? -9) > 3) { c.lifted = G.clock; E.reset(track(G.id), c); stage.happen({ e: 'reset', i: G.cars.indexOf(c) }, G); } }
  acks.set(m.pid, { id: m.id }); tellAll();
}
setInterval(() => { const now = st.people.map(p => p.pid + on(p)).join() + linked; if (now !== was) { was = now; panel(); } tellAll(); }, 4000);

// ---- One frame ----
let last = 0, told = '', counting = 0;
const inputs = () => G.cars.map(c => { const a = !c.bot && hands.get(c.pid); return a && performance.now() - a.at < 1300 ? a : null; });
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; if (loading || !stage?.ready) return;
  const run = G && !paused, ev = [];
  if (run && dt) { const n = Math.max(1, Math.round(dt * 60)), inp = inputs(); for (let k = 0; k < n; k++) ev.push(...E.step(G, dt / n, inp)); for (const [pid, what] of orders.splice(0)) { const c = carOf(pid); if (!c) continue; if (what === 'use') E.use(G, G.cars.indexOf(c), ev); else E.engage(G, c, ev); } happened(ev); }
  if (!stage.ready) return; stage.draw(G, paused ? 0 : dt, !G || G.phase === 'over' ? { shift: .165 } : null); hud(dt);
  if (run) { const mine = G.cars.filter(c => !c.bot); sfx.drive(G.phase === 'over' ? [] : mine.map(c => ({ v: G.phase === 'grid' ? (c.gas ? .3 : 0) : Math.min(1.3, Math.abs(c.v) / E.TOP), gas: c.gas, boost: c.boost > 0, slide: c.drift ? 1 : c.brake && c.v > 14 ? .5 : 0 }))); const t = G.phase + mine.map(c => c.place + '.' + c.lap + c.time + !!c.wrong + c.items + Math.floor(c.power * 12) + Math.ceil(E.helper(c)) + (c.spin > 0)).join(); if (t !== told && now - (frame.at ?? 0) > 260) { told = t; frame.at = now; tellAll(); } } else sfx.drive([]);
}
const notes = new Map(), note = (c, text, bad, secs = 2) => notes.set(c, { text, bad, until: performance.now() + secs * 1000 });
function happened(ev) {
  for (const e of ev) {
    const c = G.cars[e.i], me = c && !c.bot; stage.happen(e, G);
    if (e.e === 'count') { counting = e.n; shout(String(e.n)); stage.lights(e.n); sfx.count(); }
    if (e.e === 'go') { shout('Go!', 'go'); stage.lights('go'); sfx.count(true); setTimeout(() => shout(''), 900); setTimeout(() => stage.lights(0), 6000); tellAll(); }
    if (me && e.e === 'start') note(c, 'Perfect start!'); if (me && ['pad', 'boost', 'start'].includes(e.e)) sfx.boost();
    if ((e.e === 'wall' && me) || (e.e === 'bump' && (me || !G.cars[e.j].bot))) sfx.bump(e.hit); if (e.e === 'land' && me) sfx.bump(3);
    if (e.e === 'lap' && me && c.time === null) { sfx.lap(); note(c, e.lap === G.laps ? 'Final lap!' : `${clock(e.t)}${c.laps.length > 1 && e.t <= Math.min(...c.laps) ? ' Best lap!' : ''}`); }
    const who = G.cars[e.by]?.name;
    if (e.e === 'box' && me) { sfx.box(); note(c, e.got ? c.items.slice(-e.got).map(k => E.ITEMS[k]).join(' and ') : 'No room for more', false, 1.4); }
    if (e.e === 'use' && me) sfx.fire(e.k); if (e.e === 'hit' && (me || (G.cars[e.by] && !G.cars[e.by].bot))) sfx.zapped();
    if (e.e === 'hit') { if (me) note(c, e.by === e.i ? 'Your own ice!' : e.k === 'slick' ? `${who}’s ice!` : `${who} hit you`, true); if (e.by !== e.i && G.cars[e.by] && !G.cars[e.by].bot) note(G.cars[e.by], `Got ${c.name}!`); }
    if (e.e === 'saved' && me) note(c, 'Sentry Mode blocked it'); if (e.e === 'pilot' && me) sfx.pilot(); if (e.e === 'ready' && me) { sfx.pilotReady(); note(c, E.CARS[c.car].fly ? 'Ready to fly' : 'Autopilot is ready', false, 1.4); }
    if (me && e.e === 'fly') { sfx.boost(); note(c, 'Tap again to flip', false, 1.6); } if (me && e.e === 'flip') sfx.flip(); if (me && e.e === 'stunt') { sfx.boost(); note(c, e.n > 1 ? `${e.n} flips!` : 'Flip!', false, 1.4); }
    if (e.e === 'tight' && me) note(c, 'Too big for that tunnel', true); if (e.e === 'fall' && me) { sfx.fell(); note(c, 'Off the bridge!', true); }
    if (e.e === 'finish' && me) sfx.cheer(e.place === 1);
    if (e.e === 'over') { stage.cut(); panel(); tellAll(); }
  }
}
function shout(t, cls = '') { const c = $('#cnt'); c.className = cls; c.replaceChildren(...(t ? [h('span', '', t)] : [])); }

// ---- What each driver sees over their view ----
let huds = [], shown = '';
const set = (e, t) => { if (e.textContent !== t) e.textContent = t; }, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
function hud(dt) {
  const live = !!G && G.phase !== 'over', mine = live ? G.cars.filter(c => !c.bot) : [], key = mine.map(c => c.pid).join() + innerWidth + 'x' + innerHeight + stage.views.length;
  if (key !== shown) {
    shown = key; huds = mine.map((c, i) => { const v = stage.views[i], d = h('div', 'hud'), q = { d, pl: h('div', 'pl'), lp: h('div', 'lp'), nm: h('div', 'nm', c.name), sp: h('div', 'sp'), ms: h('div', 'ms'), ch: h('div', 'ch'), low: h('div', 'low'), bag: h('div', 'bag'), ap: h('div', 'ap') }; if (!v) return null; const S = E.CARS[c.car]; q.slots = Array.from({ length: S.storage }, () => { const b = h('i'); q.bag.append(b); return b; }); q.apb = h('i'); q.apt = h('span'); q.ap.append(q.apb, icon(S.fly ? 'fly' : 'auto'), q.apt); if (v[0] > 5) d.classList.add('r'); d.style.cssText = `left:${v[0]}px;top:${v[1]}px;width:${v[2]}px;height:${v[3]}px;--c:${COLORS[c.seat]}`; q.num = document.createTextNode(''); q.th = h('small'); q.pl.append(q.num, q.th); q.kph = document.createTextNode('0'); q.sp.append(q.kph, h('small', '', 'mph')); q.bar = h('i'); q.ch.append(q.bar); q.low.append(q.bag, q.ap, q.sp); d.append(q.pl, q.lp, q.nm, q.low, q.ms, q.ch); return q; }).filter(Boolean); $('#huds').replaceChildren(...huds.map(q => q.d)); if (huds.length < mine.length) shown = ''; plot(mine.length);
  }
  hide($('#menu'), !live); hide($('#map'), !live); $('#menu').classList.toggle('mid', mine.length > 1 && stage.views[1]?.[1] === 0); if (!live) return;
  mine.forEach((c, i) => { const q = huds[i]; if (!q) return; const P = nth(c.place); set(q.num, String(c.place)); set(q.th, P.slice(-2)); set(q.lp, `Lap ${Math.max(1, c.lap)} of ${G.laps}`); set(q.kph, String(Math.round(Math.abs(c.v) * E.MPH)));
    const bag = c.items.join(); if (q.was !== bag) { q.was = bag; q.slots.forEach((b, n) => { b.className = c.items[n] ? 'has' : ''; b.replaceChildren(...(c.items[n] ? [icon(c.items[n])] : [])); }); }
    const left = E.helper(c), on_ = left > 0, fly = E.CARS[c.car].fly; q.apb.style.transform = `scaleX(${(on_ ? left / E.PILOT : c.power).toFixed(2)})`; q.ap.className = 'ap' + (on_ ? ' on' : c.power >= 1 ? ' full' : ''); set(q.apt, fly ? on_ ? `Flying ${Math.ceil(left)}` : c.power >= 1 ? 'Ready to fly' : `Fly in ${Math.ceil((1 - c.power) * E.recharge(c.car))}` : on_ ? `Autopilot ${Math.ceil(left)}` : c.power >= 1 ? 'Autopilot ready' : 'Autopilot');
    hide(q.ch, !c.drift); q.bar.style.transform = `scaleX(${c.charge.toFixed(2)})`; q.ch.classList.toggle('full', c.charge > .8);
    const n = notes.get(c), t = c.time !== null ? `Finished ${P}` : c.auto >= 1 ? 'Phone lost, car driving itself' : n && performance.now() < n.until ? n.text : c.wrong ? 'Wrong way!' : G.phase === 'grid' && G.t < -3 ? c.name : ''; set(q.ms, t); q.ms.classList.toggle('bad', c.auto >= 1 || (n && performance.now() < n.until ? !!n.bad : c.wrong)); });
  chart(mine.length);
}
const map = $('#map'); let line = null;
function plot(n) {                                // the little map: in the middle for four, in the empty quarter for three
  if (!n) return; const T = track(G.id), W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio), s = n === 3 ? Math.min(W, H) * .4 : n === 4 ? Math.min(W, H) * .21 : Math.min(W, H) * .24, x = n === 3 ? W * .75 - s / 2 : n === 1 ? W - s - 14 : W / 2 - s / 2, y = n === 3 ? H * .75 - s / 2 : n === 4 ? H / 2 - s / 2 : n === 1 ? 84 : H - s - 14; map.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px${n === 3 ? ';background:none' : ''}`; map.width = map.height = s * d;
  const x0 = Math.min(...T.x), x1 = Math.max(...T.x), z0 = Math.min(...T.z), z1 = Math.max(...T.z), k = s * .8 / Math.max(x1 - x0, z1 - z0); line = { d, s, k, at: (x, z) => [s / 2 + (x - (x0 + x1) / 2) * k, s / 2 + (z - (z0 + z1) / 2) * k], path: new Path2D(), short: new Path2D() }; for (const P of T.paths.slice(1)) for (let i = 0; i < P.N; i += 2) line.short[i ? 'lineTo' : 'moveTo'](...line.at(P.x[i], P.z[i])); for (let i = 0; i < T.N; i += 2) line.path.lineTo(...line.at(T.x[i], T.z[i])); line.path.closePath();
}
function chart() { const k = map.getContext('2d'), L = line; if (!L) return; k.setTransform(L.d, 0, 0, L.d, 0, 0); k.clearRect(0, 0, L.s, L.s); k.lineJoin = 'round'; k.strokeStyle = '#7fe0ff'; k.lineWidth = Math.max(2, L.s * .016); k.stroke(L.short); k.strokeStyle = '#ffffffd9'; k.lineWidth = Math.max(4, L.s * .035); k.stroke(L.path); for (const c of [...G.cars].sort((a, b) => b.bot - a.bot)) { const r = L.s * (c.bot ? .026 : .045); k.beginPath(); k.arc(...L.at(c.x, c.z), r, 0, 7); k.fillStyle = c.bot ? '#c99a45' : COLORS[c.seat]; k.fill(); k.lineWidth = c.bot ? 1.5 : 2.5; k.strokeStyle = '#0e1318'; k.stroke(); } }

// ---- The side panel: joining, and the result ----
const side = $('#panel'), pick = $('#pick'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
for (const e of [side, pick]) e.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
let qr; const joinBits = () => { const u = joinUrl(), p = h('p', '', `Scan with your phone’s camera, or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `), d = h('div', 'join'); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); if (!qr) { const q = qrcode(0, 'M'); q.addData(u.href + '#' + st.code); q.make(); qr = h('div'); qr.id = 'qr'; qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); qr.firstChild.setAttribute('aria-label', 'QR code to join'); } d.append(qr.cloneNode(true), p); return [d]; };
const shapeOf = id => { const T = track(id), p = []; for (let i = 0; i < T.N; i += 5) p.push(`${T.x[i] | 0},${T.z[i] | 0}`); const x0 = Math.min(...T.x) - 16, z0 = Math.min(...T.z) - 16, s = document.createElement('div'); s.innerHTML = `<svg aria-hidden="true" viewBox="${x0} ${z0} ${Math.max(...T.x) + 16 - x0} ${Math.max(...T.z) + 16 - z0}"><polygon points="${p.join(' ')}"/></svg>`; return s.firstChild; };
const seg = (label, opts, now, fn) => { const s = h('div', 'seg'); s.append(h('span', '', label), ...opts.map(([k, t]) => { const b = button(t, '', () => fn(k)); b.setAttribute('aria-pressed', k === now); return b; })); return s; };
function choose(id) { if (loading || st.id === id) return; st.id = id; save(); build().then(panel); panel(); tellAll(); }
async function build() { if (stage.ready === st.id) return; loading = true; $('#veil').classList.remove('off'); await new Promise(r => setTimeout(r, 380)); await stage.load(st.id); loading = false; last = 0; $('#veil').classList.add('off'); }
function panel() {
  if (pressing) { waiting = true; return; } const over = G?.phase === 'over', open = !G || over; side.hidden = !open; side.classList.toggle('over', over); $('#title').hidden = pick.hidden = !!G; if (!open) return; const out = [];
  if (!G) {
    const n = st.people.length, seats = h('div'); seats.id = 'seats';
    for (let s = 0; s < 4; s++) { const p = st.people.find(q => q.seat === s), d = h('div', 'seat' + (p ? '' : ' free')); d.style.setProperty('--c', COLORS[s]); if (p) { const i = h('img'), b = h('b', '', p.name); i.src = `art/${p.car}-${E.paintOf(p)}.webp`; i.alt = ''; b.append(h('small', '', on(p) ? E.CARS[p.car].name : 'Offline')); const x = button('✕', '', () => { st.people.splice(st.people.indexOf(p), 1); blocked.add(p.pid); lines.drop(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); save(); panel(); tellAll(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(i, b, x); } else d.append(h('span', '', 'Free seat')); seats.append(d); }
    out.push(h('p', '', linked ? 'One to four can play, each with a phone. The driver can’t play while driving.' : 'Connecting to the phone link.'), ...joinBits(), seats, h('div', 'grow'), button(n ? `Start with ${n} ${n > 1 ? 'players' : 'player'}` : 'Waiting for players', 'go', start, !n || loading));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
    const tr = h('div'); tr.id = 'tracks'; for (const [id, t] of Object.entries(TRACKS)) { const b = button('', '', () => choose(id)); b.append(h('b', '', t.name), h('small', '', t.line), shapeOf(id)); b.setAttribute('aria-pressed', id === st.id); tr.append(b); }
    const o = h('div'); o.id = 'opts'; o.append(seg('Laps', E.LAPS.map(l => [l, String(l)]), st.laps, k => { st.laps = k; save(); panel(); }), seg('Computer cars', Object.entries(E.RIVALS), st.rivals, k => { st.rivals = k; save(); panel(); })); pick.replaceChildren(tr, o);
  } else {
    const R = E.ranking(G), w = G.cars[R[0]], list = h('ol'); list.id = 'res'; R.forEach((i, n) => { const c = G.cars[i], l = h('li', c.bot ? '' : 'me'), nm = h('span', '', c.name); l.style.setProperty('--c', c.bot ? '#c99a45' : COLORS[c.seat]); if (!c.bot && c.laps.length) nm.append(h('small', '', `Best lap ${clock(Math.min(...c.laps))}`)); l.append(h('i', '', String(n + 1)), nm, h('time', '', c.time !== null ? n ? `+${(c.time - w.time).toFixed(1)}s` : clock(c.time) : c.bot ? '' : 'Not finished')); list.append(l); });
    const ids = Object.keys(TRACKS), next = ids[(ids.indexOf(G.id) + 1) % 3]; out.push(h('h2', '', `${w.name} wins!`), list, h('div', 'grow'), button('Race again', 'go', start), button(`Next track: ${TRACKS[next].name}`, '', () => { st.id = next; start(); })); const r = h('div', 'row'); r.append(button('Change players', '', lobby), button('Arcade', '', leave)); out.push(r);
  }
  side.replaceChildren(...out);
}
async function start() {
  if (loading || !st.people.length || !stage) return; for (const p of st.people.filter(p => !on(p))) if (st.people.length > 1) st.people.splice(st.people.indexOf(p), 1);
  G = null; panel(); await build(); notes.clear(); G = E.newRace({ people: st.people, id: st.id, laps: st.laps, rivals: st.rivals }); played('race'); paused = false; stage.cut(); stage.lights(0); shout(''); told = ''; save(); panel(); tellAll();
}
const lobby = () => { G = null; paused = false; shout(''); stage.cut(); panel(); tellAll(); }, leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (title, fill) => { paused = !!G; const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; tellAll(); }, close = () => { pop.hidden = true; paused = false; last = 0; tellAll(); };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => ['Hold your phone sideways, like a steering wheel, and tilt it to steer. Hold the right side to accelerate and the left side to brake.', 'Pick a car and its paint on your phone, and choose one that suits the track. The Cybertruck flies through mud, the Roadster is fastest on the road, and the Model X carries the most weapons.', 'Three tunnels go through each hill. The smallest is the shortest, but only small cars fit.', 'Drive through the floating crates to collect weapons, then tap the weapon button to fire.', 'Autopilot drives perfectly for five seconds. Save it for the rope bridge, which is a short cut if you don’t fall off.', 'The Roadster flies instead. Tap Fly to take off for five seconds, and tap it again in the air to flip. Steer to roll sideways, or brake for a backflip. Each flip gives you a burst of speed when you land.', 'To drift, hold both pedals in a bend. Let go of the brake when the bar fills for a burst of speed.', 'The gold Cybercabs are driven by the computer. Pick one yourself and you steer it with a joystick.', 'If a phone drops out, its car drives itself until the phone is back.'].forEach(t => c.append(h('p', '', t))));
$('#menu').onclick = () => show('Paused', c => c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(...joinBits()))), button('Start this race again', '', () => { close(); start(); }), button('End this race', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave)));

// ---- Go ----
panel(); let begun;
const online = connect('racer' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); }).then(l => { link = l; });
try { stage = await (await import('./stage.js')).makeStage($('#c')); await build(); begun = true; }
catch (e) { console.error(e); $('#veil').classList.add('off'); show('This screen can’t draw the game', c => c.append(h('p', '', 'Ludicrous Racers needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
await online; panel(); requestAnimationFrame(frame);
if (dev) window.race = { get G() { return G; }, st, stage, hands, start, lines };
