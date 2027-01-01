// The car screen. It runs the game; phones send what the player is pressing, and get back their score, cheeks and private map.
import * as E from './engine.js';
import { connect, random } from '../verba/link.js';
import { listener } from '../race/direct.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { icon } from './icons.js';
import { stick, hold, fresh } from './pad.js';
import { drawMap } from './map.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const COLORS = E.SEATS, $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; }, read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const SAVE = 'nuts-game', BEST = 'nuts-best', AWAY = 17000, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, time = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`, LOCAL = 'screen';
let st, G = null, link, linked = false, stage, seq = Date.now(), was = '', paused = false, loading = false, lastSolo = null;
const seen = new Map(), acks = new Map(), blocked = new Set(), hands = new Map(), mine = fresh();
const save = () => write(SAVE, { ...st, at: Date.now() });
{ const old = read(SAVE); if (old && E.LEVELS[old.level] && Date.now() - old.at < 6 * 36e5) st = old; }
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], level: 'easy', minutes: 5 };
const FIRST = ['red', 'grey', 'chipmunk', 'giant']; history.replaceState(null, '', location.search + '#' + st.code);
const on = p => Date.now() - (seen.get(p.pid) || 0) < AWAY, joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]), indexOf = pid => G ? G.squirrels.findIndex(c => c.pid === pid) : -1, solo = () => G?.squirrels.length === 1, onScreen = () => G?.squirrels[0].pid === LOCAL;
const stashes = i => Object.entries(G.stash).filter(([, s]) => s.by === i).map(([id, s]) => [+id, s.nuts.length, s.nuts.reduce((a, b) => E.NUTS[b][1] > E.NUTS[a][1] ? b : a)]);

// ---- Talking to phones ----
const says = new Map(), tellNote = (i, text, buzz) => { const pid = G.squirrels[i].pid; says.set(pid, { id: (says.get(pid)?.id ?? 0) + 1, text, buzz }); };
const nearOf = (c, i) => { const s = c.near?.spot, p = c.near?.pile; return p ? { pile: 1, full: p.full } : s ? { label: s.label, safe: s.safe, own: G.stash[s.id]?.by === i ? G.stash[s.id].nuts.length : 0 } : null; };
const snapshot = p => {
  const i = indexOf(p.pid), c = G?.squirrels[i], base = { t: 's', seq: ++seq, ack: acks.get(p.pid), phase: G && !loading ? G.phase : 'lobby', you: { name: p.name, seat: p.seat, type: p.type }, players: st.people.map(q => ({ name: q.name, seat: q.seat, type: q.type })), level: E.LEVELS[st.level].name, minutes: st.minutes, paused };
  if (G && !c) return { ...base, phase: 'wait', of: G.phase }; if (!c) return base;
  base.g = { score: c.score, count: c.count, left: Math.ceil(G.left), mouth: c.mouth, whiff: +c.whiff.toFixed(1), near: nearOf(c, i), x: +c.x.toFixed(1), z: +c.z.toFixed(1), yaw: +c.yaw.toFixed(1), stash: stashes(i), say: says.get(p.pid) };
  if (G.phase === 'over') base.top = E.ranking(G).map(i => { const q = G.squirrels[i]; return { pid: q.pid === p.pid, name: q.name, score: q.score, count: q.count }; }), base.tied = E.tied(G); return base;
};
const tell = p => link?.send(p.pid, snapshot(p)), tellAll = () => st.people.forEach(tell);
function press(pid, m) {                          // arrives by both roads, so only the newest counts
  const a = hands.get(pid); if (![m.n, m.x, m.y, m.j].every(Number.isFinite) || (a && m.n <= a.n)) return; const lim = v => Math.max(-1, Math.min(1, v)); hands.set(pid, { n: m.n, x: lim(m.x), y: lim(m.y), j: m.j, h: !!m.h, b: !!m.b, d: !!m.d, at: performance.now() }); seen.set(pid, Date.now());
}
const lines = listener(press);
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return; let p = st.people.find(q => q.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Squirrel';
    if (!p) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      const gone = st.people.length >= 4 && !G && st.people.find(q => !on(q)); if (gone) { st.people.splice(st.people.indexOf(gone), 1); lines.drop(gone.pid); } if (st.people.length >= 4) return link.send(m.pid, { t: 'no', why: 'full' });
      const seat = [0, 1, 2, 3].find(s => !st.people.some(q => q.seat === s)); p = { pid: m.pid, name: who, seat, type: FIRST[seat] }; st.people.push(p); st.people.sort((a, b) => a.seat - b.seat); sfx.joined(); seen.set(m.pid, Date.now()); tellAll();
    } else if (!G) p.name = who; seen.set(m.pid, Date.now()); save(); panel(); return tell(p);
  }
  if (!p) return; seen.set(m.pid, Date.now()); if (m.a === 'i') return press(m.pid, m); if (m.a === 'rtc') return lines.offer(m.pid, m, r => link.send(m.pid, r)); if (acks.get(m.pid)?.id === m.id) return tell(p);   // a repeat of something already done
  if (m.a === 'type' && Object.hasOwn(E.TYPES, m.type)) { p.type = m.type; save(); panel(); } if (m.a === 'go' && (!G || (G.phase === 'over' && !onScreen()))) start(); acks.set(m.pid, { id: m.id }); tellAll();
}
setInterval(() => { const now = st.people.map(p => p.pid + on(p)).join() + linked; if (now !== was) { was = now; panel(); } tellAll(); }, 4000);

// ---- One frame ----
const feet = [], panOf = i => { const v = stage.views[i]; return !v || G.squirrels.length < 2 ? 0 : ((v[0] + v[2] / 2) / innerWidth * 2 - 1) * .8; };      // each player's sounds come from their side of the car
let last = 0, told = '', toldAt = 0;
const inputs = () => G.squirrels.map(c => { if (c.pid === LOCAL) return mine; const a = hands.get(c.pid); return !a ? null : performance.now() - a.at < 1500 ? a : { ...a, x: 0, y: 0, h: 0, b: 0, d: 0 }; });
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; if (loading || !stage?.ready) return; const run = G && !paused;
  if (run && dt) { const n = Math.max(1, Math.round(dt * 60)), inp = inputs(); for (let k = 0; k < n; k++) happened(E.step(G, dt / n, inp)); }
  stage.draw(G, paused ? 0 : dt, !G || G.phase === 'over' ? { shift: .165, people: st.people } : null); hud(); sfx.music(!G || G.phase === 'over' ? 'lobby' : G.left <= 60 ? 'rush' : 'play', st.level); sfx.hush(paused); if (!run) return;
  if (G.phase === 'play') G.squirrels.forEach((c, i) => { sfx.from(panOf(i)); const f = feet[i] ??= { d: 0, t: 0 }; if (c.mode !== 'air' && !c.swim && c.sp > 1.5) { f.d += c.sp * dt; if (f.d > (c.mode === 'climb' ? .85 : 1.35)) { f.d = 0; sfx.step(c.mode === 'climb'); } } if (c.work && (f.t -= dt) <= 0) { f.t = .15 + Math.random() * .05; sfx.scratch(!!c.work.pile); } });
  const key = G.phase + G.squirrels.map((c, i) => [c.score, c.mouth.join(''), c.near?.spot?.id ?? c.near?.pile?.id ?? '', c.near?.pile?.full, Math.ceil(c.whiff * 3), says.get(c.pid)?.id, stashes(i).join('.')].join()).join('|'); const gap = now - toldAt; if (gap > 900 || (key !== told && gap > 150)) { told = key; toldAt = now; tellAll(); }
}
const notes = new Map(), note = (i, text, bad, secs = 2.2) => notes.set(i, { text, bad, until: performance.now() + secs * 1000, fresh: true }), flash = new Map(), where = s => s.label.replace(/^(Tree|High|Hollow|Nest|Gap|Soft|Flower|Chimney|Gutter|Doorstep|Statue|Under|Behind)/, m => m.toLowerCase());
const WHY = { empty: 'No nuts to bury yet', pile: 'You can’t bury nuts in leaves. Dig for some instead', theirs: 'Someone’s nuts are in here! Dig them up', spotfull: 'This hiding place is full', full: 'Your cheeks are full. Bury some nuts first', room: 'Someone’s nuts are in here, but your cheeks are full!' };
function happened(ev) {
  for (const e of ev) {
    const c = G.squirrels[e.i]; stage.happen(e, G); sfx.from(c ? panOf(e.i) : 0);
    if (e.e === 'count') { shout(String(e.n)); sfx.count(); } if (e.e === 'go') { shout('Go!'); sfx.count(true); setTimeout(() => shout(''), 900); tellAll(); }
    if (e.e === 'warn') { shout(e.s === 60 ? 'One minute left' : 'Thirty seconds! Bury your nuts', 'small'); setTimeout(() => shout(''), 2600); sfx.warn(); } if (e.e === 'tick') { shout(String(e.s), 'small'); sfx.tick(); }
    if (e.e === 'gold' && G.level !== 'hard') { G.squirrels.forEach((_, i) => note(i, 'A golden acorn has appeared, up high!', false, 3.2)); sfx.gold(); }
    if (e.e === 'nut' || e.e === 'found') { sfx.munch(E.NUTS[e.k][1], c.mouth.length); if (e.e === 'found') sfx.rustle(); if (E.NUTS[e.k][1] > 3 || e.e === 'found') note(e.i, `${E.NUTS[e.k][0]}! ${many(E.NUTS[e.k][1], 'point')}`, false, 1.5); } if (e.e === 'full') { note(e.i, 'Cheeks full! Find somewhere to bury them', true); sfx.no(); }
    if (e.e === 'no') { note(e.i, WHY[e.why], true); sfx.no(); tellNote(e.i, WHY[e.why], 40); } if (e.e === 'nothing') { note(e.i, e.spot ? 'Nothing buried here' : 'Just leaves', false, 1.4); e.spot ? sfx.no() : sfx.rustle(); }
    if (e.e === 'bury') { note(e.i, `+${e.pts}! ${E.SAFETY[e.spot.safe]} spot`, false, 1.8); flash.set(e.i, 'up'); sfx.bury(e.pts); tellNote(e.i, `${many(e.n, 'nut')} buried`, [30, 40, 30]); }
    if (e.e === 'undo') { note(e.i, 'You dug up your own nuts', false, 1.8); sfx.undo(); } if (e.e === 'steal') { const v = G.squirrels[e.from]; note(e.i, `Stole ${many(e.n, 'nut')} from ${v.name}!`); note(e.from, `${c.name} stole ${many(e.n, 'nut')} of yours!`, true, 3.2); flash.set(e.from, 'down'); sfx.steal(); tellNote(e.from, `${c.name} robbed your ${where(e.spot)}!`, [120, 60, 120]); tellNote(e.i, `You robbed ${v.name}!`, [30, 40, 30]); }
    if (e.e === 'pounce') { const v = G.squirrels[e.j]; note(e.i, e.k ? `${v.name} dropped a ${E.NUTS[e.k][0].toLowerCase()}!` : 'Boing!', false, 1.5); note(e.j, `${c.name} pounced on you!`, true); sfx.boing(); tellNote(e.j, `${c.name} pounced on you!`, [150]); }
    if (e.e === 'jump') sfx.hop(); if (e.e === 'land' && e.hit > 4) sfx.thud(e.hit < 10); if (e.e === 'splash') sfx.splash();
    if (e.e === 'over') { shout(''); sfx.cheer(); if (solo()) { const k = G.level + G.minutes, all = read(BEST, {}), old = all[k] ?? 0, s = G.squirrels[0].score; G.best = { old, beat: s > old }; if (s > old) { all[k] = s; write(BEST, all); } } panel(); tellAll(); }
  }
}
function shout(t, cls = '') { const c = $('#cnt'); c.className = cls; c.replaceChildren(...(t ? [h('span', '', t)] : [])); }

// ---- What each player sees over their view ----
let huds = [], shown = ''; const set = (e, t) => { if (e.textContent !== t) e.textContent = t; }, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
const pad = $('#hands'), chart = h('canvas'), control = { s: stick(mine), h: hold(mine, 'h', 'Jump', ''), b: hold(mine, 'b', 'Bury', 'Hold'), d: hold(mine, 'd', 'Dig', 'Hold') }; { const q = h('div', 'btns'); q.append(control.h, control.b, control.d); pad.append(control.s, q, chart); }
const advice = (c, i) => { const s = c.near?.spot, p = c.near?.pile; if (p) return [p.full ? 'Hold Dig to search the leaves' : 'You’ve searched these leaves', '']; if (!s) return null; const own = G.stash[s.id]?.by === i ? G.stash[s.id].nuts.length : 0; return [c.mouth.length && own < s.room ? 'Hold Bury to hide your nuts' : own ? 'Hold Dig to get them back' : 'Hold Dig to look for nuts', `${s.label}: ${E.SAFETY[s.safe].toLowerCase()}${own ? `, ${own} of yours inside` : ''}`]; };
function hud() {
  const live = !!G && G.phase !== 'over', list = live ? G.squirrels : [], n = list.length, key = list.map(c => c.pid).join() + innerWidth + 'x' + innerHeight + stage.views.length + live; hide(pad, !live || !onScreen()); hide($('#clock'), !live);
  if (key !== shown) {
    shown = key; huds = list.map((c, i) => { const v = stage.views[i]; if (!v) return null; const d = h('div', n === 3 ? 'hud low' : i % 2 ? 'hud r' : 'hud'), q = { d, pts: h('div', 'pts'), bag: h('div', 'bag'), tip: h('div', 'tip'), ms: h('div', 'ms'), wf: h('div', 'wf') }; d.style.cssText = `left:${v[0]}px;top:${v[1]}px;width:${v[2]}px;height:${v[3]}px;--c:${COLORS[c.seat]}`; q.num = h('b', '', '0'); q.cnt = h('span'); q.pts.append(q.num, q.cnt); if (c.pid !== LOCAL) q.bag.append(h('span', '', c.name)); q.slots = Array.from({ length: E.TYPES[c.type].mouth }, () => { const b = h('i'); q.bag.append(b); return b; }); q.bar = h('em'); q.say = h('span'); q.sub = h('small'); q.tip.append(q.bar, q.say, q.sub); q.wf.append(icon('nose'), h('span', '', 'Buried nuts nearby')); d.append(q.pts, q.bag, q.tip, q.ms, q.wf); return q; }).filter(Boolean); $('#huds').replaceChildren(...huds.map(q => q.d)); if (huds.length < n) shown = '';
    const k = $('#clock'); k.classList.toggle('hub', n === 4); k.style.left = '50%'; k.style.top = n === 4 ? '50%' : '14px';
  }
  if (!live) return; set($('#time'), time(G.left)); $('#clock').classList.toggle('late', G.left <= 30); const now = performance.now();
  list.forEach((c, i) => {
    const q = huds[i]; if (!q) return; if (q.score !== c.score) { q.score = c.score; q.num.replaceChildren(String(c.score), h('small', '', c.score === 1 ? 'point' : 'points')); } set(q.cnt, `${many(c.count, 'nut')} buried`); const f = flash.get(i); if (f) { flash.delete(i); q.pts.className = 'pts'; void q.pts.offsetWidth; q.pts.classList.add(f); }
    const bag = c.mouth.join(); if (q.was !== bag) { q.was = bag; q.slots.forEach((b, k) => { const t = c.mouth[k] ?? ''; if (b.dataset.k === t) return; b.dataset.k = t; b.className = t ? 'has' : ''; b.replaceChildren(...(t ? [icon(t)] : [])); }); }
    const t = G.phase === 'play' && !c.stun ? advice(c, i) : null; hide(q.tip, !t); if (t) { set(q.say, t[0]); set(q.sub, t[1]); q.bar.style.transform = `scaleX(${c.work ? Math.min(1, c.work.t / c.work.of).toFixed(2) : 0})`; } hide(q.wf, c.whiff < .05); if (c.whiff >= .05) q.wf.style.transform = `scale(${(.8 + .35 * c.whiff).toFixed(2)})`;
    const m = notes.get(i), up = m && now < m.until, off = c.pid !== LOCAL && G.phase === 'play' && (!hands.has(c.pid) || now - hands.get(c.pid).at > 6000); set(q.ms, up ? m.text : off ? 'Waiting for your phone' : G.phase === 'count' ? 'Bury more points than anyone else'.slice(0, n > 1 ? 99 : 0) || 'Bury as many nuts as you can' : ''); q.ms.classList.toggle('bad', !!(up && m.bad)); if (up && m.fresh) { m.fresh = false; q.ms.classList.remove('in'); void q.ms.offsetWidth; q.ms.classList.add('in'); }
  });
  if (onScreen()) { const c = G.squirrels[0], near = c.near, own = near?.spot && G.stash[near.spot.id]; control.b.classList.toggle('off', !(near?.spot && c.mouth.length)); control.d.classList.toggle('off', !(near?.pile?.full || own)); if (now - (chart.at ?? 0) > 120) { chart.at = now; drawMap(chart, { stashes: stashes(0), me: { x: c.x, z: c.z, yaw: c.yaw, color: COLORS[c.seat] } }); } }
}
// A keyboard works too, for anyone trying it on a computer.
const KEYS = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'n', KeyS: 'n', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'h', KeyE: 'b', KeyQ: 'd' }, down = new Set(), typed = (e, v) => { const k = KEYS[e.code]; if (!k || !onScreen() || G.phase === 'over' || paused) return; e.preventDefault(); if (v && down.has(k)) return; v ? down.add(k) : down.delete(k); mine.x = down.has('r') - down.has('l'); mine.y = down.has('u') - down.has('n'); if (k === 'h' && v) mine.j++; if ('hbd'.includes(k)) mine[k] = v ? 1 : 0; }; addEventListener('keydown', e => typed(e, true)); addEventListener('keyup', e => typed(e, false));
const letGo = () => { down.clear(); Object.values(control).forEach(c => c.lift()); Object.assign(mine, { x: 0, y: 0, h: 0, b: 0, d: 0 }); };

// ---- The side panel: joining, and the result ----
const side = $('#panel'), pick = $('#pick'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
for (const e of [side, pick]) e.addEventListener('pointerdown', () => { pressing = true; }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
let qr; const joinBits = () => { const u = joinUrl(), p = h('p', '', `Scan with your phone’s camera, or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `), d = h('div', 'join'); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); if (!qr) { const q = qrcode(0, 'M'); q.addData(u.href + '#' + st.code); q.make(); qr = h('div'); qr.id = 'qr'; qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); qr.firstChild.setAttribute('aria-label', 'QR code to join'); } d.append(qr.cloneNode(true), p); return d; };
const seg = (label, opts, now, fn) => { const s = h('div', 'seg'); s.append(h('span', '', label), ...opts.map(([k, t]) => { const b = button(t, '', () => fn(k)); b.setAttribute('aria-pressed', k === now); return b; })); return s; }, photo = t => { const i = h('img'); i.src = `art/${t}.webp`; i.alt = ''; return i; };
function choose(level) { if (loading || st.level === level) return; st.level = level; save(); panel(); build().then(panel); tellAll(); }
async function build() { if (stage.ready === st.level) return; loading = true; $('#veil').classList.remove('off'); await new Promise(r => setTimeout(r, 380)); await stage.load(st.level); loading = false; last = 0; $('#veil').classList.add('off'); }
function panel() {
  if (pressing) { waiting = true; return; } const over = G?.phase === 'over', open = !G || over; side.hidden = !open; $('#title').hidden = pick.hidden = !!G; if (!open) return; const out = [];
  if (!G) {
    const n = st.people.length, seats = h('div'); seats.id = 'seats'; for (let s = 0; s < 4; s++) { const p = st.people.find(q => q.seat === s), d = h('div', 'seat' + (p ? '' : ' free')); d.style.setProperty('--c', COLORS[s]); if (p) { const b = h('b', '', p.name); b.append(h('small', '', on(p) ? E.TYPES[p.type].name : 'Offline')); const x = button('✕', '', () => { st.people.splice(st.people.indexOf(p), 1); blocked.add(p.pid); lines.drop(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); save(); panel(); tellAll(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(photo(p.type), b, x); } else d.append(h('span', '', 'Free seat')); seats.append(d); }
    out.push(h('p', '', linked ? 'One to four can play, each with a phone. The driver can’t play while driving.' : 'Connecting to the phone link.'), joinBits(), seats, h('div', 'grow'), button(n ? `Start with ${many(n, 'player')}` : 'Waiting for players', 'go', () => start(), !n || loading), button('Play alone on this screen', '', alone, loading));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
    const lv = h('div'); lv.id = 'levels'; for (const [id, L] of Object.entries(E.LEVELS)) { const b = button('', '', () => choose(id)); b.append(h('b', '', L.name), h('small', '', L.line)); b.setAttribute('aria-pressed', id === st.level); lv.append(b); } const bar = h('div'); bar.id = 'bar'; bar.append(seg('Minutes', E.MINUTES.map(m => [m, String(m)]), st.minutes, k => { st.minutes = k; save(); panel(); tellAll(); }), ...sounds()); pick.replaceChildren(lv, bar);
  } else {
    const R = E.ranking(G), w = G.squirrels[R[0]], list = h('ol'); list.id = 'res'; for (const i of R) { const c = G.squirrels[i], l = h('li'), d = h('div'), b = h('strong', '', String(c.score)); l.style.setProperty('--c', COLORS[c.seat]); d.append(h('b', '', c.pid === LOCAL ? `${E.TYPES[c.type].name} squirrel` : c.name), h('small', '', [`${many(c.count, 'nut')} buried`, ...(c.stole ? [`stole ${c.stole}`] : []), ...(c.lost ? [`lost ${c.lost}`] : [])].join(', '))); if (c.mouth.length) d.append(h('small', '', `${many(c.mouth.length, 'nut')} still in cheeks, so not counted`)); b.append(h('small', '', c.score === 1 ? 'point' : 'points')); l.append(photo(c.type), d, b); list.append(l); }
    const B = G.best; out.push(h('h2', '', solo() ? (B?.beat ? 'New record!' : 'Time’s up!') : E.tied(G) ? 'It’s a draw!' : `${w.name} wins!`), ...(B ? [h('p', '', B.beat ? (B.old ? `You beat your best of ${many(B.old, 'point')}.` : `That’s the score to beat on ${E.LEVELS[G.level].name}.`) : B.old ? `Your best on ${E.LEVELS[G.level].name} is ${many(B.old, 'point')}.` : 'Only buried nuts count, so hide some next time.')] : []), list, h('div', 'grow'), button('Play again', 'go', () => onScreen() ? begin([{ pid: LOCAL, name: '', seat: 0, type: lastSolo }]) : start())); const r = h('div', 'row'); r.append(button('Change game', '', lobby), button('Arcade', '', leave)); out.push(r);
  } side.replaceChildren(...out);
}
async function begin(people) { if (loading || !stage) return; G = null; panel(); await build(); notes.clear(); flash.clear(); says.clear(); stage.clear(); letGo(); mine.j = 0; G = E.newGame({ people, level: st.level, minutes: st.minutes }); played('nuts'); paused = false; stage.cut(); shout(''); told = ''; save(); panel(); tellAll(); }
function start() { if (!st.people.length) return; for (const p of st.people.filter(p => !on(p))) if (st.people.length > 1) st.people.splice(st.people.indexOf(p), 1); return begin(st.people); }
const alone = () => show('Pick your squirrel', c => { const g = h('div', 'pics'), say = h('p', '', 'Use the joystick to run and climb, and the buttons to jump, bury and dig. The driver can’t play while driving.'); for (const [k, t] of Object.entries(E.TYPES)) { const b = button('', '', () => { lastSolo = k; close(); begin([{ pid: LOCAL, name: '', seat: 0, type: k }]); }); b.append(photo(k), t.name); b.title = t.line; g.append(b); } c.append(say, g); });
const lobby = () => { G = null; paused = false; shout(''); stage.cut(); stage.clear(); panel(); tellAll(); }, leave = () => { location.href = '../'; };
const toggle = (word, get, set) => { const b = button('', '', () => { set(!get()); say(); }), say = () => { b.textContent = `${word} ${get() ? 'on' : 'off'}`; b.setAttribute('aria-pressed', get()); }; say(); return b; }, sounds = () => [toggle('Music', sfx.songOn, sfx.setSong), toggle('Sounds', sfx.soundOn, sfx.setSound)];
addEventListener('click', e => { if (e.target.closest?.('button:not(.hold), a')) { sfx.from(0); sfx.tap(); } });
const pop = $('#pop'), show = (title, fill) => { paused = !!G && G.phase !== 'over'; letGo(); const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; tellAll(); }, close = () => { pop.hidden = true; paused = false; last = 0; tellAll(); }; pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => { const w = h('div', 'worth'); for (const [k, [name, n]] of Object.entries(E.NUTS)) { const s = h('span', '', `${name}: ${n}`); s.prepend(icon(k)); w.append(s); } const say = t => h('p', '', t); c.append(say('Run over nuts to stuff them in your cheeks, then hold Bury at a hiding place. Only buried nuts score, and the most points when time runs out wins.'), w, say('Push against a tree, lamp post, fence or wall to climb it. Jump to leap off. The best nuts are up high, and piles of leaves can hide good ones.'), say('Dashed rings mark hiding places near you. Hold Dig at one to steal whatever’s inside. Nuts in risky spots smell, so rivals can sniff them out. Nuts in top secret spots don’t smell at all.'), say('Your phone shows a map of your own nuts that nobody else can see. Land on a rival’s head to knock a nut out of their cheeks.'), h('p', 'credit', 'Music: “Pizzicato Workshop” by Llorakh (sped up in the last minute) and “Orchestral Cartoon Suspense” by tyops, from freesound.org, CC BY 4.0. Also jstarrcreative and DanJFilms.')); });
$('#menu').onclick = () => show('Paused', c => c.append(...sounds(), button('How to play', '', help), ...(onScreen() ? [] : [button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(joinBits())))]), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave)));

// ---- Go ----
panel(); const online = connect('nuts' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); }).then(l => { link = l; });
try { stage = await (await import('./stage.js')).makeStage($('#c')); await build(); }
catch (e) { console.error(e); $('#veil').classList.add('off'); show('This screen can’t draw the game', c => c.append(h('p', '', 'Nut Hunt needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
panel(); requestAnimationFrame(frame); await online; panel();
if (dev) window.nuts = { get G() { return G; }, st, stage, hands, mine, start, begin, E, lines };
