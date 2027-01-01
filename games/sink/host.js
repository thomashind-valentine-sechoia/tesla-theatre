// The car screen. It runs the real game; phones send what they want to do, and get back only what they may see.
import * as E from './engine.js';
import { COLORS } from './stage.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'sink-game', AWAY = 17000, NAMES = ['Captain Cod', 'Admiral Crab', 'Barnacle', 'Sea Dog'], BANK = globalThis.QUIZ_QUESTIONS ?? [];
let st, link, linked = false, stage, seq = Date.now(), bots = [], was = '', paused = false;
const seen = new Map(), acks = new Map(), blocked = new Set(), aimed = new Map();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], mode: 'quick', g: null, used: st?.used ?? [] };
history.replaceState(null, '', location.search + '#' + st.code);

const g = () => st.g, people = () => st.g ? st.g.players : st.people, name = i => people()[i]?.name ?? '';
const on = p => p.bot || Date.now() - (seen.get(p.pid) || 0) < AWAY;
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Questions ----
function deal(i) {                                // anything asked lately waits its turn, in this game or the next
  if (!BANK.length) return null; const used = new Set(st.used), last = g().players[i].topic; let left = BANK.filter(q => !used.has(q.id));
  if (left.length < BANK.length * .2) { st.used = st.used.slice(-Math.floor(BANK.length * .5)); const u = new Set(st.used); left = BANK.filter(q => !u.has(q.id)); }
  const topics = [...new Set(left.map(q => q.topic))], other = topics.filter(t => t !== last), t = (other.length ? other : topics)[Math.floor(Math.random() * (other.length || topics.length))], fit = left.filter(q => q.topic === t), q = fit[Math.floor(Math.random() * fit.length)];
  g().players[i].topic = t; st.used.push(q.id); return q;
}

// ---- Talking to phones ----
const snapshot = i => {
  const G = g(), p = people()[i], base = { t: 's', seq: ++seq, phase: G ? G.phase : 'lobby', you: { i, name: p.name }, ack: acks.get(p.pid) };
  if (!G) return base; const q = p.q;
  return { ...base, id: G.id, mode: G.mode, n: G.n, turn: G.turn, go: G.go, left: Math.max(0, Math.round(G.t * 1000)), news: G.news, over: G.over,
    you: { ...base.you, out: p.out, pts: p.pts, streak: p.streak, ready: p.ready, fleet: p.fleet, scans: p.scans, scanned: p.scanned },
    players: G.players.map((o, k) => ({ name: o.name, out: o.out, ready: o.ready, pts: o.pts, sea: o.sea.join(''), sunk: o.fleet.filter(s => G.phase === 'over' || E.isSunk(G, k, s)).map(s => s.k), wrecks: o.fleet.filter(s => E.isSunk(G, k, s)) })),
    at: G.phase === 'aim' ? G.aim?.to : undefined, shot: G.shot && { from: G.shot.from, to: G.shot.to, w: G.shot.w, landed: G.shot.landed, ...(G.shot.landed ? { hits: G.shot.hits, sunk: G.shot.sunk.map(s => s.k), out: G.shot.out } : {}) },
    q: q && { n: q.n, topic: q.topic, text: q.text, o: q.o, pts: q.pts, left: Math.round(q.t * 1000), res: p.res }, idle: p.idle, quiz: BANK.length > 0 };
};
const tell = i => { const p = people()[i]; if (p && !p.bot) link?.send(p.pid, snapshot(i)); };
const tellAll = () => people().forEach((_, i) => tell(i));
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  let i = people().findIndex(p => p.pid === m.pid && !p.gone);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player';
    if (i < 0 && g()) {
      const seat = Number.isInteger(m.claim) && people()[m.claim];
      if (seat && !seat.bot && !seat.gone && !on(seat)) { seat.pid = m.pid; i = m.claim; save(); }
      else return link.send(m.pid, { t: 'no', why: 'started', seats: people().flatMap((p, k) => on(p) || p.gone ? [] : [{ i: k, name: p.name }]) });
    }
    if (i < 0) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (people().length >= 4) { const b = people().findIndex(p => p.bot); if (b < 0) return link.send(m.pid, { t: 'no', why: 'full' }); st.people.splice(b, 1); }
      st.people.push({ pid: m.pid, name: who }); i = st.people.length - 1; sfx.horn(); stage?.islands(st.people.length);
    } else if (!g()) people()[i].name = who;
    const back = !on(people()[i]); seen.set(m.pid, Date.now()); save(); panel(); if (back && g()) return changed(); return tell(i);
  }
  if (i < 0 || !g()) return;
  seen.set(m.pid, Date.now()); const G = g(), ev = [];
  if (m.a === 'aim') { if (!(m.n > (aimed.get(m.pid) ?? 0))) return; aimed.set(m.pid, m.n); const to = G.aim?.to; if (E.aimAt(G, i, m) && G.aim.to !== to) tellAll(); return; }
  if (acks.get(m.pid)?.id === m.id) return tell(i);   // a repeat of something already done
  let ok = false;
  if (m.a === 'ready') { ok = E.place(G, i, m.fleet) && E.ready(G, i, ev); }
  else if (m.a === 'fire') ok = m.go === G.go && !paused && E.fire(G, i, { to: m.to, w: m.w, x: m.x, y: m.y, d: m.d }, ev);
  else if (m.a === 'save') ok = m.go === G.go && !!G.players[i].out && E.skip(G, i, ev);
  else if (m.a === 'answer') ok = E.answer(G, i, m.n, m.k, ev);
  else if (m.a === 'wake') { E.wake(G, i); ok = true; }
  acks.set(m.pid, { id: m.id, ok }); happened(ev); ev.some(e => e.e !== 'answer') ? changed() : tell(i);
}
setInterval(() => { check(); tellAll(); }, 4000);
const check = () => { const now = people().map(p => p.name + on(p)).join() + linked; if (now !== was) { was = now; panel(); } };

// ---- One frame ----
let last = 0, beeped = 0, saidAt = 0, pingAt = -1e4;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.12, last ? (now - last) / 1000 : 0); last = now; const G = g();
  if (G && !paused) {
    think(G, dt); const ev = E.step(G, dt, deal, i => on(G.players[i])); happened(ev);
    for (const e of ev) if (e.e === 'asked' || e.e === 'slow') tell(e.i);
    if (ev.some(e => !['asked', 'slow'].includes(e.e))) changed();
  }
  stage.draw(G, paused ? 0 : dt); hud(G);
}
function think(G, dt) {                           // fleets the car is playing
  G.players.forEach((p, i) => { if (!p.bot || p.gone) return; const b = bots[i] ??= { study: 6 };
    if (G.phase === 'aim' && G.turn === i) {
      if (b.go !== G.go) { b.go = G.go; b.wait = 2.6 + Math.random() * 2; b.plan = E.botAim(G, i); b.show = 1 + Math.random() * .6; E.aimAt(G, i, { ...b.plan, x: -1 }); }
      b.wait -= dt; b.show -= dt; if (b.show < 0 && G.aim.x < 0) E.aimAt(G, i, b.plan);
      if (b.wait < 0) { const ev = []; if (!E.fire(G, i, b.plan, ev)) { b.go = -1; return; } happened(ev); changed(); }
    } else if (G.phase === 'aim' || G.phase === 'fire') { if ((b.study -= dt) < 0) { b.study = 9 + Math.random() * 5; if (Math.random() < .6) { const got = E.PRIZE[1 + Math.floor(Math.random() * 3)]; p.pts += got; float(i, '+' + got); } } } });
}
function float(i, text) { const p = stage.foot(i), f = h('div', 'fly', text); f.style.left = p.x + 'px'; f.style.top = p.y - 60 + 'px'; $('#hud').append(f); setTimeout(() => f.remove(), 1500); }
function happened(ev) {
  for (const e of ev) {
    if (e.e === 'turn') { pingAt = -1e4; sfx.turn(); beeped = 0; }
    if (e.e === 'ping') { sfx.ping(); pingAt = performance.now(); }
    if (e.e === 'answer' && e.ok) { sfx.coin(); float(e.i, '+' + e.got); }
    if (e.e === 'ready') sfx.horn();
    if (e.e === 'over') setTimeout(sfx.fanfare, 600);
    if (e.e === 'fire' || e.e === 'land' || e.e === 'turn') saidAt = performance.now();
  }
}
let shown = '';
function changed() {
  const G = g(); if (!G) return tellAll(); const v = G.phase === 'over' ? 'over' : 'play';
  if (v !== shown) { shown = v; v === 'over' ? stage.view('over', G.over.i ?? -1, .33) : (cut(), stage.view('play')); }
  save(); panel(); tellAll();
}
const cut = () => { const f = $('#fade'); f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); };

// ---- What the car screen says ----
const say = $('#say'); let said = '';
function put(title, text = '', cls = '') { const k = title + '|' + text + cls; if (k === said) return; said = k; say.className = cls; say.hidden = !title && !text; const out = []; if (title) out.push(h('h2', 'in', title)); if (text) out.push(h('p', '', text)); say.replaceChildren(...out); }
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), lower = k => E.SHIPS[k].name.toLowerCase(), s_ = n => /s$/i.test(n) ? n + '’' : n + '’s';
function banner(G) {
  if (!G || G.phase === 'over') return put('');
  if (G.phase === 'place') { const w = G.players.filter(p => !p.ready).map(p => p.name); return put('Hide your fleet', `Drag your ships into place on your phone, then tap Ready. ${w.length ? `Waiting for ${list(w)}.` : ''}`, 'mid'); }
  if (G.phase === 'fire') { const s = G.shot; if (!s.landed) return put(s.w === 'cannon' ? '' : E.WEAPONS[s.w].name + '!'); if (performance.now() - saidAt < 550) return;
    if (s.out) return put(`${s_(name(s.to))} fleet is sunk!`, G.players[s.to].bot ? '' : 'Keep answering questions. You can still fire any weapon you can afford.');
    if (s.sunk.length) return put(s.sunk.length > 1 ? `${s.sunk.length} ships sunk!` : `${E.SHIPS[s.sunk[0].k].name} sunk!`, `${name(s.to)} has ${E.left(G, s.to)} ${E.left(G, s.to) === 1 ? 'ship' : 'ships'} left.`); return put(s.hits > 1 ? `${s.hits} hits!` : s.hits ? 'Hit!' : 'Miss'); }
  const first = G.go <= G.players.length && !G.players[G.turn].bot; put('', first && performance.now() - saidAt < 9000 ? `${name(G.turn)}, pick a player and a square on your phone. Everyone else, answer questions to earn better weapons.` : '');
}
const tags = $('#tags'); let tagged = '';
function hud(G) {
  const P = people(), key = P.map(p => p.pid + p.name).join() + !!G + G?.id; if (key !== tagged) {
    tagged = key; tags.className = G ? '' : 'lobby';
    tags.replaceChildren(...P.map((p, i) => { const d = h('div', 'tag'), r = h('div'); d.style.setProperty('--c', COLORS[i]); r.append(h('b', '', p.name)); d.append(r); (G ? null : r)?.append(h('small')); if (G) { const l = h('p'); p.fleet.forEach(s => { const x = h('span', 'pip'); x.style.setProperty('--l', E.SHIPS[s.k].len); l.append(x); }); l.append(h('small')); d.append(l); }
      else { const x = button('✕', '', () => { st.people.splice(i, 1); if (!p.bot) { blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); } stage.islands(st.people.length); save(); panel(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(x); } return d; }));
  }
  const over = G?.phase === 'over', W = innerWidth, H = innerHeight;
  P.forEach((p, i) => { const d = tags.children[i]; if (!d) return; d.hidden = !!over; if (over) return; const a = stage.foot(i), w = d.offsetWidth, t = d.offsetHeight, x = Math.max(8, Math.min((G ? W : W * .67) - w - 8, a.x - w / 2)), y = Math.min(H - t - 8, a.y); d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; d.classList.toggle('away', a.x < -40 || a.x > W + 40 || a.y < 40 || a.y > H + 30 || a.y < 130 && !!G); d.classList.toggle('on', !!G && G.turn === i);
    const s = d.querySelector('small'), text = !on(p) ? 'offline' : !G ? '' : p.gone ? 'left' : G.phase === 'place' ? (p.ready ? 'Ready' : '') : `${p.pts} pts`; if (s.textContent !== text) s.textContent = text;
    if (G) p.fleet.forEach((f, k) => { const e = d.lastChild.children[k]; e.classList.toggle('sunk', E.isSunk(G, i, f)); }); });
  $('#top').hidden = !G || over; banner(G); if (!G || over) return;
  const n = $('#now'), text = G.phase === 'place' ? 'Get ready' : G.phase === 'fire' ? `${name(G.shot.from)} fires at ${name(G.shot.to)}` : performance.now() - pingAt < 5000 ? `${name(G.turn)} scans ${s_(name(G.ping.to))} sea` : G.aim && G.players.length > 2 ? `${name(G.turn)} is aiming at ${name(G.aim.to)}` : `${s_(name(G.turn))} go`, k = text + G.turn;
  if (n.dataset.k !== k) { n.dataset.k = k; const c = h('i'); c.style.setProperty('--c', COLORS[G.turn] ?? '#fff'); n.replaceChildren(...(G.turn >= 0 ? [c] : []), h('span', '', text)); }
  const c = $('#clock'), left = Math.max(0, Math.ceil(G.t)); c.style.visibility = G.phase === 'fire' ? 'hidden' : ''; if (c.textContent !== String(left)) c.textContent = left; c.classList.toggle('hot', left <= 10 && G.phase === 'aim'); if (G.phase === 'aim' && left <= 5 && left > 0 && left !== beeped) { beeped = left; sfx.tick(); }
}

// ---- The side panel: joining, and the end of a game ----
const side = $('#panel'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
const fitQr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return d; };
const joinBits = () => { const u = joinUrl(), p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); return [fitQr(u.href + '#' + st.code), p]; };
function panel() {
  if (pressing) { waiting = true; return; }
  const G = g(), out = []; side.hidden = !!G && G.phase !== 'over'; if (side.hidden) return;
  if (!G) {
    const n = st.people.length, L = h('div', 'levels');
    for (const [k, l] of Object.entries(E.MODES)) { const b = button('', '', () => { st.mode = k; save(); panel(); }); b.append(h('span', '', l.name), h('small', '', l.about)); b.setAttribute('aria-pressed', st.mode === k); L.append(b); }
    out.push(h('h1', '', 'Sink or Think'), h('p', '', linked ? 'Scan with your phone’s camera to join. Two to four can play, but not the driver while driving.' : 'Connecting to the phone link.'), ...joinBits(), L, h('div', 'grow'));
    if (n < 4) out.push(button('Add a fleet played by the car', '', () => { const free = NAMES.find(x => !st.people.some(p => p.name === x)); st.people.push({ pid: random(20), name: free, bot: true }); stage.islands(st.people.length); save(); panel(); }));
    out.push(button(n > 1 ? `Start with ${n} players` : n ? 'Waiting for one more player' : 'Waiting for players', 'go', start, n < 2 || !st.people.some(p => !p.bot)));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else {
    const w = G.over.i, t = h('table'), head = h('tr'); ['', 'Hits', 'Ships sunk', 'Questions right'].forEach(x => head.append(h('th', '', x))); t.append(head);
    G.players.map((p, i) => ({ p, i })).sort((a, b) => (b.i === w) - (a.i === w) || (b.p.outAt ?? 0) - (a.p.outAt ?? 0)).forEach(({ p, i }) => { const r = h('tr'); [p.name, p.stat.hits, p.stat.sunk, p.bot ? '–' : p.stat.right].forEach((x, k) => { const d = h('td', '', x); if (!k) d.style.setProperty('--c', COLORS[i]); r.append(d); }); t.append(r); });
    out.push(h('h2', '', w === null ? 'Nobody wins' : `${name(w)} wins!`), h('p', '', w === null ? 'Every fleet is at the bottom of the sea.' : 'The last fleet afloat.'), t, h('div', 'grow'), button('Play again', 'go', start), button('Change players or sea', '', lobby), button('Arcade', '', leave));
  }
  side.replaceChildren(...out);
}
const crew = () => st.g.players.filter(p => !p.gone).map(({ pid, name, bot }) => ({ pid, name, bot }));
const start = () => { if (st.g) { st.people = crew(); if (st.people.length < 2) return lobby(); } st.g = E.newGame(st.people, st.mode); played('sink'); st.g.id = random(6); bots = []; said = tagged = ''; shown = ''; paused = false; stage.islands(st.people.length); changed(); };
const lobby = () => { st.people = crew(); st.g = null; shown = ''; put(''); cut(); stage.islands(st.people.length); stage.view('lobby', -1, .33); save(); panel(); tellAll(); };
const leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (title, fill) => { paused = !!g(); const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; paused = false; };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => ['Hide your ships on your phone. Nobody else can see them until they sink.', 'On your go, choose a player, choose a square and fire. White buoys are misses and red squares are hits.', 'While you wait, answer questions on your phone. Right answers earn 10, 20 or 30 points, and three in a row earns 20 more.', 'Spend points on your go: Sonar 30, Triple shot 50, Torpedo 80, Rocket 100, Air raid 160.', 'When your last ship sinks you can’t win, but you can still answer questions and fire the weapons you can afford.', 'The last fleet afloat wins.'].forEach(t => c.append(h('p', '', t))));
$('#menu').onclick = () => show('Paused', c => {
  c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(...joinBits()))),
    button('Remove a player', '', () => show('Who’s leaving?', d => { g().players.forEach((p, i) => { if (!p.gone) d.append(button(p.name, '', () => { const ev = []; E.remove(g(), i, ev); close(); happened(ev); changed(); })); }); })), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave));
  c.append(h('p', '', 'The game waits while this is open, and stays saved on this screen for six hours.'));
});

// ---- Go ----
panel();
try { stage = await (await import('./stage.js')).makeStage($('#c')); }
catch (e) { console.error(e); $('#fade').classList.remove('on'); show('This screen can’t draw the game', c => c.append(h('p', '', 'Sink or Think needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
Object.assign(stage, { bang: (s, k) => k ? sfx[k]() : sfx.gun(s), hit: sfx.hit, miss: sfx.miss, sink: sfx.sink, fall: sfx.fall, pop: sfx.pop });
stage.islands(people().length); g() ? changed() : stage.view('lobby', -1, .33);
if (dev) window.sink = { E, get st() { return st; }, stage, changed, start };     // for the tests
requestAnimationFrame(frame); cut();
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('sink' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); });
