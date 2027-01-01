// The car screen. It runs the game; phones listen to their singer and send the note, never the sound.
import * as E from './engine.js';
import { SONGS, NAMES, ENDLESS } from './songs.js';
import { connect, random } from '../verba/link.js';
import { listener } from '../race/direct.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const COLORS = E.SEATS, $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'notes-game', AWAY = 17000, CHOICES = { mode: E.MODES, level: E.LEVELS, song: NAMES };
let st, G = null, link, linked = false, stage, seq = Date.now(), was = '', paused = false;
const seen = new Map(), acks = new Map(), blocked = new Set(), voices = new Map();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old?.code && Array.isArray(old.people) && Date.now() - old.at < 6 * 36e5) st = old; else if (old) st = { set: old.set, best: old.best }; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st?.code || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], set: st?.set, best: st?.best };
st.best ||= {}; st.set = { mode: 'battle', song: 'twinkle', level: 'easy', ...st.set }; for (const k in CHOICES) if (!Object.hasOwn(CHOICES[k], st.set[k])) st.set[k] = Object.keys(CHOICES[k])[0];
history.replaceState(null, '', location.search + '#' + st.code);
const on = p => Date.now() - (seen.get(p.pid) || 0) < AWAY, joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]), man = pid => G?.players.find(p => p.pid === pid), ready = () => st.people.filter(p => on(p) && p.mid);

// ---- Talking to phones ----
const snapshot = p => {
  const c = man(p.pid), base = { t: 's', seq: ++seq, ack: acks.get(p.pid), phase: G ? G.phase : 'lobby', you: { name: p.name, seat: p.seat, mid: p.mid }, set: st.set, count: ready().length, paused };
  if (G && !c) return { ...base, phase: G.phase === 'over' ? 'lobby' : 'wait' };
  if (c) { const w = E.ahead(G, c), next = w && w.at - G.t < 3.2 ? w : null, r = E.ranking(G), won = E.winners(G); base.run = { score: c.score, hits: c.hits, total: c.total, streak: c.streak, out: c.out, word: next?.text ?? null, solo: G.solo, mode: G.mode, song: G.song, rank: r.indexOf(c) + 1, won: won.includes(c), tie: won.length > 1, winner: won[0].name, share: Math.round(E.share(G) * 100), stars: E.stars(G), endless: G.endless, all: G.team.hits }; }
  return base;
};
const tell = p => link?.send(p.pid, snapshot(p)), tellAll = () => st.people.forEach(tell);
function voice(pid, m) {                          // the newest reading wins; a late one is dropped
  if (!Number.isInteger(m.q) || typeof m.e !== 'string') return; const old = voices.get(pid); if (old && old.e === m.e && m.q <= old.q) return; if (old && old.e !== m.e && old.gone === m.e) return;
  const ok = Number.isFinite(m.m) && m.m > 20 && m.m < 110; voices.set(pid, { e: m.e, q: m.q, gone: old && old.e !== m.e ? old.e : old?.gone, m: ok ? m.m : null, l: Math.max(0, Math.min(1, +m.l || 0)), at: performance.now() }); seen.set(pid, Date.now());
}
const lines = listener(voice), sung = pid => { const v = voices.get(pid); return v && performance.now() - v.at < 450 ? v.m : null; }, level = p => voices.get(p.pid)?.l ?? .7;
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return; let p = st.people.find(q => q.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player', idle = !G || G.phase === 'over';
    if (!p) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      const gone = st.people.length >= E.MAX && idle && st.people.find(q => !on(q)); if (gone) { st.people.splice(st.people.indexOf(gone), 1); lines.drop(gone.pid); }
      if (st.people.length >= E.MAX) return link.send(m.pid, { t: 'no', why: 'full' });
      const seat = [0, 1, 2, 3].find(s => !st.people.some(q => q.seat === s)); p = { pid: m.pid, name: who, seat, mid: null }; st.people.push(p); st.people.sort((a, b) => a.seat - b.seat); sfx.joined(); seen.set(m.pid, Date.now()); tellAll();
    } else if (idle) p.name = who;
    if (Number.isFinite(m.key) && m.key > 30 && m.key < 90) p.mid = m.key;
    seen.set(m.pid, Date.now()); save(); panel(); return tell(p);
  }
  if (!p) return; seen.set(m.pid, Date.now());
  if (m.a === 'v') return voice(m.pid, m);
  if (m.a === 'rtc') return lines.offer(m.pid, m, r => link.send(m.pid, r));
  if (acks.get(m.pid)?.id === m.id) return tell(p);   // a repeat of something already done
  const idle = !G || G.phase === 'over';
  if (m.a === 'set' && idle && Object.hasOwn(CHOICES, m.k) && Object.hasOwn(CHOICES[m.k], m.v)) choose(m.k, m.v);
  if (m.a === 'go' && idle) start();
  acks.set(m.pid, { id: m.id }); tellAll();
}
const choose = (k, v) => { st.set[k] = v; save(); panel(); tellAll(); };
setInterval(() => { const now = st.people.map(p => p.pid + on(p)).join() + linked; if (now !== was) { was = now; panel(); } tellAll(); }, 4000);

// ---- Before a game: your ball follows your voice. With nobody here, three balls sing by themselves. ----
let show = null; const room = { phase: 'idle', t: 0, walls: [], players: [] };
const demo = () => E.newGame({ people: [[0, 52], [1, 64], [3, 69]].map(([seat, mid]) => ({ pid: 'demo' + seat, name: '', seat, mid })), song: 'ode', level: 'easy', seed: 4 });
const pretend = (g, skill) => new Map(g.players.map(p => { const w = E.ahead(g, p); return [p.pid, w && w.at - g.t < .62 + p.seat * .05 && w.at - g.t > -.1 ? p.base + w.notes[p.pid] + Math.sin(g.t * 9 + p.seat) * skill : null]; }));
function practise(dt) {
  room.players = st.people.map(p => { const q = room.players.find(q => q.pid === p.pid) ?? { pid: p.pid, y: E.FLOOR, v: 0, quiet: 9, lo: 0, hi: 12, score: 0 }; q.seat = p.seat; q.name = p.name; q.base = (p.mid ?? 60) - 6; const m = sung(p.pid); q.note = m === null ? null : E.heard(q, m); E.follow(q, q.note, dt); return q; }); return room;
}

// ---- One frame ----
let last = 0, told = '', toldAt = 0, cued = -1;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; if (document.hidden) return;
  if (!G) {
    if (st.people.length) { stage.draw(practise(dt), { dt, level, show: false }); return hud(room); }
    if (!show || show.phase === 'over') { show = demo(); stage.cut(); } for (const e of E.step(show, dt, pretend(show, .3))) stage.happen(e, show); stage.draw(show, { dt }); return hud(null);
  }
  const run = !paused && dt; if (run) { const n = Math.max(1, Math.round(dt * 60)), now_ = new Map(G.players.map(p => [p.pid, (dev ? window.notesRobot?.(G, p) : null) ?? sung(p.pid)])); for (let k = 0; k < n; k++) happened(E.step(G, dt / n, now_)); if (G.phase !== 'over') cues(); }
  stage.draw(G, { dt: paused ? 0 : dt, level, live: G.phase !== 'over' }); hud(G); if (!run) return;
  const key = G.phase + G.players.map(p => p.score + '.' + p.total + (E.ahead(G, p)?.at - G.t < 3.2 ? E.ahead(G, p).id : '')).join(); if (key !== told && now - toldAt > 260) { told = key; toldAt = now; tellAll(); }
}
const guide = w => G.players.filter(p => w.notes[p.pid] !== undefined).map(p => p.base + w.notes[p.pid]), lift = m => m < 53 ? m + 12 : m, sounds = list => [...new Set((G.mode === 'harmony' ? list : list.slice(0, 1)).map(lift))];
function cues() {                                 // as one wall goes by, hum the next note
  const w = G.walls.find(w => w.id > cued && !w.over); if (!w) return; const before = G.walls.filter(x => x.id < w.id).at(-1), from = Math.max(w.at - 1.7, before ? before.at + .1 : -9); if (G.t < from) return; cued = w.id; sfx.cue(sounds(guide(w)), Math.min(1.1, w.at - G.t));
}
const shout = t => { $('#cnt').replaceChildren(...(t ? [h('span', '', t)] : [])); };
function pop(p, text, cls) { const i = G.players.indexOf(p), [x, y] = stage.where(i, G.players.length, Math.min(p.y + 1.5, 7), .5), d = h('div', 'pop ' + cls); d.append(h('span', '', text)); d.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; $('#pops').append(d); setTimeout(() => d.remove(), 950); }
const WHY = { low: 'Too low', high: 'Too high', quiet: 'Sing!' };
function happened(ev) {
  for (const e of ev) {
    stage.happen(e, G); const p = e.p;
    if (e.e === 'count') { shout(String(e.n)); sfx.count(); if (e.n === 3) setTimeout(() => G?.phase === 'ready' && sfx.cue(sounds(guide(G.walls[0])), 1), 350); } if (e.e === 'go') { shout('Sing!'); sfx.count(true); setTimeout(() => shout(''), 900); tellAll(); }
    if (e.e === 'pass') { pop(p, e.perfect ? 'Perfect!' : 'Good', e.perfect ? 'top' : ''); if (p.streak === 4 || p.streak === 8) sfx.streak(); } if (e.e === 'miss') { pop(p, WHY[e.why], 'bad'); sfx.smash(); } if (e.e === 'out') sfx.out_();
    if (e.e === 'wall') { const ok = G.players.filter(q => e.w.done[q.pid]); if (ok.length) sfx.pass(sounds(ok.map(q => q.base + e.w.notes[q.pid])), e.all); }
    if (e.e === 'over') {
      shout(''); const key = [G.song, G.level, G.mode === 'harmony' ? 'h' : ''].join('.'), score = G.mode === 'harmony' ? G.team.score : G.solo ? G.players[0].score : 0; if (score) { G.record = score > (st.best[key] || 0); G.best = Math.max(score, st.best[key] || 0); st.best[key] = G.best; save(); }
      sfx.win(); for (const w of G.mode === 'harmony' ? G.players : E.winners(G)) if (w.score) stage.cheer(G.players.indexOf(w), G.players.length); tellAll(); setTimeout(panel, 900);
    }
  }
}

// ---- Words over the picture ----
const set = (e, t) => { if (e.textContent !== t) e.textContent = t; }, dots = (n, of) => { const d = h('div', 'lives'); d.setAttribute('aria-label', `${n} lives left`); for (let i = 0; i < of; i++) d.append(h('i', i < n ? '' : 'gone')); return d; };
let chipKey = '', chips = [], lineKey = '', teamKey = '';
function hud(g) {
  const live = !!G && G.phase !== 'over'; $('#menu').hidden = !live; const list = g ? g.players : [], n = list.length;
  const key = list.map(p => [p.pid, p.name, p.score, p.lives, p.out, p.streak >= 4, p.streak >= 8]).join() + live; if (key !== chipKey) {
    chipKey = key; chips = list.map(p => { const d = h('div', 'chip' + (p.out ? ' out' : '') + (live ? '' : ' name')); d.style.setProperty('--c', COLORS[p.seat]); d.append(h('span', '', p.name)); if (live && G.mode !== 'harmony') { const b = h('b', '', String(p.score)); if (p.streak >= 4) b.append(h('em', '', p.streak >= 8 ? '×3' : '×2')); d.append(b); } if (live && G.endless && G.mode !== 'harmony') d.append(dots(p.lives, E.LIVES)); return d; }); $('#chips').replaceChildren(...chips);
  }
  chips.forEach((d, i) => { const [x, y] = stage.where(i, n, -.95, 1.9); d.style.transform = `translate(${x.toFixed(1)}px,${Math.min(y, innerHeight - d.offsetHeight - 8).toFixed(1)}px) translateX(-50%)`; });
  const t = $('#team'), team = live && G.mode === 'harmony' ? [G.team.hits, G.team.total, G.team.lives, G.team.score].join() : ''; if (team !== teamKey) { teamKey = team; t.hidden = !team; if (team) t.replaceChildren(h('b', '', String(G.team.score)), G.endless ? dots(Math.max(0, G.team.lives), 5) : h('span', '', `${G.team.hits} of ${G.team.total} together`)); }
  const l = $('#line'), w = live && !G.endless && (G.walls.find(w => !w.over) ?? G.walls.at(-1)), who = w && G.mode === 'turns' ? G.players.find(p => w.notes[p.pid] !== undefined) : null, lk = w ? w.id + '.' + w.over : live && G.endless && G.mode === 'turns' ? 't' + G.walls.find(w => !w.over)?.id : ''; if (lk === lineKey) return; lineKey = lk; l.hidden = !w; if (!w) return;
  l.replaceChildren(); if (who) { l.style.setProperty('--c', COLORS[who.seat]); l.append(h('small', '', who.name)); } for (const x of G.walls.filter(x => x.line === w.line)) { l.append(h('span', x.over ? 'past' : x === w ? 'now' : '', x.text.replace(/-$/, '')), x.text.endsWith('-') ? '' : ' '); }
}

// ---- The side panel: joining, choosing, and the result ----
const side = $('#panel'); let pressing = false, pending = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (pending) { pending = false; panel(); } }));
let qr; const joinBits = () => { const u = joinUrl(), p = h('p', '', `Scan with your phone’s camera, or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `), d = h('div', 'join'); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); if (!qr) { const q = qrcode(0, 'M'); q.addData(u.href + '#' + st.code); q.make(); qr = h('div'); qr.id = 'qr'; qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); qr.firstChild.setAttribute('aria-label', 'QR code to join'); } d.append(qr.cloneNode(true), p); return d; };
const pick = (k, label) => { const d = h('div', 'pick'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); for (const [v, t] of Object.entries(CHOICES[k])) { const b = button(t, '', () => choose(k, v)); b.setAttribute('aria-pressed', st.set[k] === v); d.append(b); } return d; };
const songButton = () => { const b = button('', 'song', songs); b.append(h('span', '', 'Song'), h('b', '', NAMES[st.set.song])); return b; };
const songs = () => dialog('Pick a song', c => { const g = h('div', 'songs'); for (const [k, t] of Object.entries(NAMES)) { const b = button(t, '', () => { close(); choose('song', k); }); b.setAttribute('aria-pressed', st.set.song === k); g.append(b); } c.append(g, h('p', '', `${NAMES[ENDLESS]} keeps going, faster and faster, until you run out of lives.`)); });
const face = p => { const d = h('li', 'seat'); d.style.setProperty('--c', COLORS[p.seat]); d.append(h('i')); return d; }, STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3.100 6.600 7.100.900-5.200 5 1.300 7.100L12 17.900l-6.300 3.500L7 14.300l-5.200-5 7.100-.900z"/></svg>';
const starRow = n => { const d = h('div', 'stars'); d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${n} of 3 stars`); d.innerHTML = STAR.repeat(3); [...d.children].forEach((s, i) => i < n && s.classList.add('on')); return d; };
function panel() {
  if (pressing) { pending = true; return; } const over = G?.phase === 'over', open = !G || over; side.hidden = !open; $('#title').hidden = !!G; if (stage) stage.shift = open ? side.offsetWidth / innerWidth : 0; if (!open) return; const out = [], list = h('ul'); list.id = 'seats';
  if (!G) {
    list.className = 'four'; for (let s = 0; s < E.MAX; s++) { const p = st.people.find(q => q.seat === s); if (!p) { const d = h('li', 'seat free'); d.append(h('span', '', 'Free')); list.append(d); continue; } const d = face(p), b = h('b', '', p.name); b.append(h('small', '', !on(p) ? 'Offline' : p.mid ? 'Ready' : 'Setting up')); const x = button('✕', '', () => { st.people.splice(st.people.indexOf(p), 1); blocked.add(p.pid); lines.drop(p.pid); voices.delete(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); save(); panel(); tellAll(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(b, x); list.append(d); }
    const n = ready().length, fs = h('a', 'b', 'Full screen'), r = h('div', 'row'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); r.append(fs, button('How to play', '', help), button('Arcade', '', leave));
    out.push(h('p', '', linked ? 'Sing into your phone to lift your ball through the holes. The driver can’t play while driving.' : 'Connecting to the phone link.'), joinBits(), list, h('div', 'grow'), pick('mode', 'Kind of game'), songButton(), pick('level', 'Difficulty'), button(n > 1 ? `Start with ${n} players` : n ? 'Start on your own' : st.people.length ? 'Waiting for a voice' : 'Waiting for players', 'go', start, !n || !stage), r);
  } else {
    const w = E.winners(G), team = G.mode === 'harmony', pc = Math.round(E.share(G) * 100), score = team ? G.team.score : G.players[0].score;
    for (const p of E.ranking(G)) { const d = face(p), b = h('b', '', p.name); b.append(h('small', '', `${p.hits} of ${p.total} notes, ${p.perfect} perfect`)); d.append(b, h('strong', '', String(p.score))); list.append(d); }
    if (G.solo || team) { out.push(h('h2', '', G.endless ? `${G.team.hits} ${G.team.hits === 1 ? 'note' : 'notes'}` : pc >= 90 ? 'Beautiful!' : pc >= 70 ? 'Lovely singing' : pc >= 45 ? 'Not bad!' : 'Keep practising')); if (!G.endless) out.push(starRow(E.stars(G)), h('p', '', `${pc}% of the notes${team ? ', together' : ''}.`)); out.push(h('p', '', G.record ? `${score} points. That’s the new record for this car.` : G.best ? `The record is ${G.best} points.` : 'No points this time.')); }
    else out.push(h('h2', '', w.length > 1 ? 'It’s a draw!' : `${w[0].name} wins!`), h('p', '', `${NAMES[G.song]}, ${E.LEVELS[G.level].toLowerCase()}`));
    const r = h('div', 'row'); r.append(button('Change players', '', lobby), button('Arcade', '', leave)); out.push(list, h('div', 'grow'), pick('mode', 'Kind of game'), songButton(), pick('level', 'Difficulty'), button('Play again', 'go', start), r);
  }
  side.replaceChildren(...out); if (stage) stage.shift = side.offsetWidth / innerWidth;
}
const fresh = () => { paused = false; last = 0; told = ''; cued = -1; shout(''); stage.cut(); lineKey = teamKey = chipKey = '-'; };
function start() {
  if (!stage || (G && G.phase !== 'over')) return; const people = ready(); if (!people.length) { if (G) lobby(); return; }
  G = E.newGame({ people, ...st.set, seed: Math.random() * 2 ** 32 }); played('notes'); fresh(); save(); panel(); tellAll();
}
const lobby = () => { G = null; show = null; fresh(); panel(); tellAll(); }, leave = () => { location.href = '../'; };
const box = $('#pop'), dialog = (title, fill) => { paused = !!G && G.phase !== 'over'; const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); box.replaceChildren(c); box.hidden = false; tellAll(); }, close = () => { box.hidden = true; paused = false; last = 0; tellAll(); };
box.addEventListener('click', e => { if (e.target === box) close(); });
const help = () => dialog('How to play', c => ['Each player sings into their own phone. The higher you sing, the higher your ball goes. When you stop, it drops.', 'Each wall is the next note of the song. Get your ball inside the white ring, and hold the note until the wall has gone by. The ring turns green when you’re in the right place.', 'You hear each note just before you need it. Everyone sings in their own range, so deep and high voices can play together.', 'Battle: everyone sings every note, and the most points wins. Four in a row doubles your points, and eight trebles them.', 'Take turns: you sing one line each. This works best if the phones pick up each other’s singing.', 'Harmony: you each get a different note, and together they make chords. You share one score.'].forEach(t => c.append(h('p', '', t))));
const toggle = (get, put, name) => { const text = () => `Turn ${name} ${get() ? 'off' : 'on'}`, b = button(text(), '', () => { put(!get()); b.textContent = text(); }); return b; };
$('#menu').onclick = () => dialog('Paused', c => c.append(toggle(sfx.soundOn, sfx.setSound, 'sound'), toggle(sfx.guideOn, sfx.setGuide, 'guide notes'), button('How to play', '', help), button('Reconnect a phone', '', () => dialog('Scan to get back in', d => d.append(joinBits()))), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave)));
addEventListener('resize', () => panel()); document.addEventListener('contextmenu', e => e.preventDefault());

// ---- Go ----
panel();
const online = connect('notes' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); }).then(l => { link = l; });
if (document.fonts) await Promise.race([document.fonts.load('40px Shrikhand'), new Promise(r => setTimeout(r, 2500))]).catch(() => {});      // the signs on the walls are drawn in it
try { stage = (await import('./stage.js')).makeStage($('#c')); } catch (e) { console.error(e); dialog('This screen can’t draw the game', c => c.append(h('p', '', 'Hole Notes needs 3D graphics. Close other tabs, then reload the page.'))); throw e; }
await online; panel(); requestAnimationFrame(frame);
if (dev) window.notes = { get G() { return G; }, st, stage, start, seen, voices, lines, E, set paused(v) { paused = v; } };
