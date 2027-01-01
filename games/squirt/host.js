// The car screen. It runs the real game; phones send their aim and choices, and get back only what they may see.
import * as E from './engine.js';
import { LEVELS, pick } from './words.js';
import { COLORS } from './stage.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'squirt-game', AWAY = 17000, NAMES = ['Peanut', 'Tusker', 'Dumpling', 'Splash'];
let st, link, linked = false, stage, seq = Date.now(), bots = [], was = '', paused = false;
const seen = new Map(), acks = new Map(), blocked = new Set(), aim = new Map(), typed = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, g: st.g && { ...st.g, packets: [], mice: [] }, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], level: 'easy', g: null, recent: [] };
if (st.g) E.resume(st.g);
history.replaceState(null, '', location.search + '#' + st.code);

const g = () => st.g, people = () => st.g ? st.g.players : st.people, name = i => people()[i]?.name ?? '';
const on = p => p.bot || Date.now() - (seen.get(p.pid) || 0) < AWAY;
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Talking to phones ----
const snapshot = i => {
  const G = g(), p = people()[i], base = { t: 's', seq: ++seq, phase: G ? G.phase : 'lobby', you: { i, name: p.name }, ack: acks.get(p.pid) };
  if (!G) return base;
  return { ...base, next: G.next, left: Math.max(0, Math.round(G.t * 1000)), round: G.round, thief: G.phase === 'steal' ? G.thief : null, news: G.news, passed: G.pass.includes(i), can: E.canGuess(G, i),
    you: { ...base.you, out: p.out, score: p.score }, slots: G.slots.map(s => s.own), mine: Object.fromEntries(E.lettersOf(G, i).map(k => [k, G.slots[k].l])),
    players: G.players.map(q => ({ name: q.name, out: q.out })), over: G.over && { ...G.over, word: G.word } };
};
const tell = i => { const p = people()[i]; if (p && !p.bot) link?.send(p.pid, snapshot(i)); };
const tellAll = () => people().forEach((_, i) => tell(i));
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  let i = people().findIndex(p => p.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player';
    if (i < 0 && g()) {
      const seat = Number.isInteger(m.claim) && people()[m.claim];
      if (seat && !seat.bot && !on(seat)) { seat.pid = m.pid; i = m.claim; save(); }
      else return link.send(m.pid, { t: 'no', why: 'started', seats: people().flatMap((p, k) => on(p) || p.out ? [] : [{ i: k, name: p.name }]) });
    }
    if (i < 0) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (people().length >= 4) { const b = people().findIndex(p => p.bot); if (b < 0) return link.send(m.pid, { t: 'no', why: 'full' }); st.people.splice(b, 1); }
      st.people.push({ pid: m.pid, name: who }); i = st.people.length - 1; sfx.joined(); stage?.herd(st.people.length);
    } else if (!g()) people()[i].name = who;
    seen.set(m.pid, Date.now()); save(); panel(); return tell(i);
  }
  if (i < 0 || !g()) return;
  seen.set(m.pid, Date.now());
  if (m.a === 'j') {
    const a = aim.get(m.pid); if (a && m.n <= a.n && a.n - m.n < 1e4) return;
    if (![m.x, m.y, m.w].every(Number.isFinite)) return;
    aim.set(m.pid, { ...(a ?? { x: m.x, y: m.y }), n: m.n, tx: m.x, ty: m.y, fire: !!m.f, suck: !!m.r, w: m.w, at: performance.now() }); return;
  }
  if (acks.get(m.pid)?.id === m.id) return tell(i);   // a repeat of something already done
  const ev = []; let ok = false; const G = g();
  if (m.a === 'guess') { ok = E.guess(G, i, String(m.word).toUpperCase(), ev); }
  else if (m.a === 'pass') ok = E.pass(G, i);
  else if (m.a === 'steal') ok = E.steal(G, i, m.slot, ev);
  else if (m.a === 'typing') { ok = true; if (G.phase === 'guess' && !typed.has(i)) { typed.add(i); G.t = Math.max(G.t, 20) + 10; } }
  acks.set(m.pid, { id: m.id, ok }); happened(ev); changed();
}
setInterval(() => { check(); tellAll(); }, 4000);
const check = () => { const now = people().map(p => p.name + on(p)).join() + linked; if (now !== was) { was = now; panel(); } };

// ---- One frame ----
const inputs = () => people().map((p, i) => {
  if (p.bot) return bots[i]?.in;
  const a = aim.get(p.pid); if (!a) return { x: 0, y: 3, w: 1 };
  const live = performance.now() - a.at < 1600; return { x: a.x, y: a.y, fire: live && a.fire && !a.suck, suck: live && a.suck, w: a.w };
});
let last = 0, phase = '', beeped = 0, dripped = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.12, last ? (now - last) / 1000 : 0); last = now; const G = g(), ev = []; let inp = [];
  if (G && !paused) {
    for (const a of aim.values()) { const k = 1 - Math.exp(-dt * 16); a.x += (a.tx - a.x) * k; a.y += (a.ty - a.y) * k; }
    for (let left = dt; left > 1e-4; left -= 1 / 40) {
      const d = Math.min(left, 1 / 40); G.players.forEach((p, i) => { if (p.bot && !p.out) { bots[i] ??= {}; bots[i].in = E.bot(G, i, bots[i], d); } });
      inp = inputs(); ev.push(...E.step(G, d, inp));
    }
    think(G, dt, ev); happened(ev);
    if (phase !== G.phase + G.round + G.hunt) changed();
  }
  stage.draw(G, paused ? 0 : dt, inp.length ? inp : inputs());
  for (const e of ev) { if (e.e === 'splash' || e.e === 'fill') stage.splash(e.d); if (e.e === 'mouse') { stage.burst(e.m); const p = stage.over(e.m), f = h('div', 'fly', '+' + E.MICE[e.m.kind].pts); f.style.cssText = `left:${p.x}px;top:${p.y}px;--c:${COLORS[e.i]}`; $('#hud').append(f); setTimeout(() => f.remove(), 1000); } }
  hud(G, inp);
}
function think(G, dt, ev) {                       // choices made by elephants the car is playing
  for (const i of E.alive(G)) {
    if (!G.players[i].bot || G.phase === 'over') continue; const b = bots[i] ??= {};
    if (G.phase === 'guess') { b.wait ??= 3 + Math.random() * 4; if ((b.wait -= dt) < 0 && !G.pass.includes(i)) { const w = E.botGuess(G, i); w ? E.guess(G, i, w, ev) : E.pass(G, i); } }
    else if (G.phase === 'steal' && G.thief === i) { b.wait ??= 3; if ((b.wait -= dt) < 0) { const s = G.slots.flatMap((s, k) => s.own !== i ? [k] : []), fresh = s.filter(k => !G.players[i].know[k]), from = fresh.length ? fresh : s; E.steal(G, i, from[Math.floor(Math.random() * from.length)], ev); } }
    else b.wait = undefined;
  }
}
function happened(ev) {
  for (const e of ev) {
    if (e.e === 'fill' && performance.now() - dripped > 90) { dripped = performance.now(); sfx.drip(g().players[e.i].fill); }
    if (e.e === 'mouse') sfx.squeak(e.m.kind);
    if (e.e === 'pop') sfx.pop();
    if (e.e === 'won' || e.e === 'best' || e.e === 'stole') sfx.win();
    if (e.e === 'out') setTimeout(sfx.sad, 500);
    if (e.e === 'over') sfx.fanfare();
    if (e.e === 'go') sfx.beep(true);
  }
}
function changed() {                              // a new phase, or somebody did something
  const G = g(); if (!G) return tellAll();
  const now = G.phase + G.round + G.hunt; if (now !== phase) { phase = now; beeped = 0; if (G.phase === 'guess') typed.clear(); for (const a of aim.values()) if (G.phase === 'ready') a.fire = false; }
  G.phase === 'over' ? stage.view('over', G.over.i ?? -1, .33) : stage.view('play');
  save(); panel(); banner(); word(); tellAll();
}

// ---- What the car screen says ----
const say = $('#say'); let said = '', flashed = 0, flashing = null;
function put(title, text, cls = '') { const key = title + '|' + text; if (key === said) return; said = key; say.className = cls; say.hidden = !title && !text; const out = []; if (title) out.push(h('h2', 'in', title)); if (text) out.push(h('p', '', text)); say.replaceChildren(...out); }
const others = (G, i) => { const n = E.lettersOf(G, i).length; return `${n || 'no'} ${n === 1 ? 'letter' : 'letters'}`; };
function banner() {
  const G = g(); if (!G) return put('', '');
  if (G.flash && G.flash.id !== flashed && G.phase !== 'over') { flashed = G.flash.id; flashing = { until: performance.now() + 4200, title: G.flash.why === 'guess' ? `${name(G.flash.i)} guessed wrong!` : `${name(G.flash.i)} has left`, text: G.flash.why === 'guess' ? `They’re out${G.flash.n ? ', and their letters are shared among everyone still in' : ''}.` : 'Their letters are shared among everyone still in.' }; }
  if (flashing && performance.now() < flashing.until && G.phase !== 'over') return put(flashing.title, flashing.text); flashing = null;
  const N = G.news, first = G.round === 0;
  switch (G.phase) {
    case 'ready': { const n = Math.ceil(G.t); if (n > 3) return put(G.next === 'bucket' ? `Letter ${G.round + 1}` : 'Mouse hunt!', G.next === 'bucket' ? first ? 'Hold your phone to squirt, and drag to aim. First to fill their own bucket wins a letter.' : 'Fill the bucket in your colour.' : 'Squirt as many mice as you can. Brown 10, white 20, gold 50.'); return put(String(Math.max(1, n)), '', 'count'); }
    case 'bucket': return G.late ? put('Neck and neck!', 'The next drop wins.') : put('', '');
    case 'mice': return G.late ? put('It’s a tie!', 'The next mouse wins.') : put('', '');
    case 'won': return put(`${name(N.i)} wins letter ${N.slot + 1}`, 'It’s on their phone. Nobody else can see it.');
    case 'steal': return put(`${name(G.thief)} wins the hunt!`, 'They’re choosing a letter to take.');
    case 'stole': return N.k === 'nobody' ? put('Not one mouse!', 'Nobody takes a letter this time.') : put(`${name(N.i)} takes letter ${N.slot + 1}`, N.gone ? `That was ${name(N.from)}’s last one, so they’re out.` : `${name(N.from)} has ${others(G, N.from)} left.`);
    case 'guess': { const out = N?.k === 'cut' && N.gone.length ? `${N.gone.map(name).join(' and ')} won no letters and ${N.gone.length > 1 ? 'are' : 'is'} out. ` : ''; return put('Know the word?', out + 'Guess on your phone, or tap Keep playing. A wrong guess puts you out.'); }
    default: return put('', '');
  }
}
let drawn = '';
function word() {
  const G = g(), row = $('#word'); if (!G) return; const now = G.slots.map(s => s.own ?? '-').join() + G.word; if (now === drawn) return; const old = drawn.split(','); drawn = now;
  row.replaceChildren(...G.slots.map((s, k) => { const d = h('div', s.own === null ? 'none' : 'own' + (old[k]?.[0] !== String(s.own) ? ' new' : '')); if (s.own === null) d.textContent = '?'; else { d.style.setProperty('--c', COLORS[s.own]); d.setAttribute('aria-label', `Letter ${k + 1}, held by ${name(s.own)}`); } return d; }));
}
const tags = $('#tags'); let tagged = '';
function hud(G, inp) {
  const list = people(), key = list.map(p => p.pid + p.name).join() + !!G;
  if (key !== tagged) {
    tagged = key; tags.className = G ? '' : 'lobby';
    tags.replaceChildren(...list.map((p, i) => { const d = h('div', 'tag'); d.style.setProperty('--c', COLORS[i]); const r = h('div'); r.append(h('span', '', p.name), h('small')); const t = h('div', 'tank'); t.append(h('i')); d.append(r, t);
      if (!G) { const x = button('✕', '', () => { st.people.splice(i, 1); if (!p.bot) { blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); } stage.herd(st.people.length); save(); panel(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(x); } return d; }));
  }
  const over = G?.phase === 'over', mode = G?.phase === 'ready' ? G.next : G?.phase;
  list.forEach((p, i) => { const d = tags.children[i], at = stage.foot(i); if (!d) return; d.style.left = at.x + 'px'; d.hidden = !!over; d.classList.toggle('gone', !!p.out);
    const s = d.querySelector('small'), t = !G ? (on(p) ? '' : 'offline') : p.out ? 'out' : !on(p) ? 'offline' : mode === 'mice' || mode === 'steal' ? `${p.score} pts` : others(G, i); if (s.textContent !== t) s.textContent = t;
    if (G) { const w = p.out ? 0 : inp[i]?.w ?? 1, k = d.querySelector('.tank'); k.firstChild.style.transform = `scaleX(${w.toFixed(3)})`; k.classList.toggle('low', w < .25); } });
  $('#top').hidden = !G || over; if (!G || over) { sfx.flow(0, 0); return; }
  const r = mode === 'mice' || mode === 'steal' || G.phase === 'stole' ? `Mouse hunt ${G.hunt}` : G.round < G.slots.length ? `Letter ${G.round + 1} of ${G.slots.length}` : 'Guess the word'; if ($('#round').textContent !== r) $('#round').textContent = r;
  const c = $('#clock'), left = Math.max(0, Math.ceil(G.phase === 'ready' ? E.TIMES[G.next] : G.t)), show = ['ready', 'bucket', 'mice', 'steal', 'guess'].includes(G.phase); c.style.visibility = show ? '' : 'hidden'; const txt = G.late ? '!' : String(left); if (c.textContent !== txt) c.textContent = txt; c.classList.toggle('hot', G.phase !== 'ready' && left <= 5);
  if (G.phase === 'ready') { const n = Math.ceil(G.t); if (n <= 3 && n > 0 && n !== beeped) { beeped = n; sfx.beep(); } } if ((G.phase === 'mice' || G.phase === 'bucket') && left <= 5 && left > 0 && left !== beeped) { beeped = left; sfx.beep(); }
  banner(); const live = G.phase === 'bucket' || G.phase === 'mice'; sfx.flow(live && !paused ? inp.filter((a, i) => a?.fire && !G.players[i].out).length : 0, live && !paused && inp.some((a, i) => a?.suck && !G.players[i].out));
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
    for (const [k, l] of Object.entries(LEVELS)) { const b = button('', '', () => { st.level = k; save(); panel(); }); b.append(h('span', '', l.name), h('small', '', l.letters)); b.setAttribute('aria-pressed', st.level === k); L.append(b); }
    out.push(h('h1', '', 'Word Squirt'), h('p', '', linked ? 'Scan with your phone’s camera to join. Two to four can play. The driver can’t play while driving.' : 'Connecting to the phone link.'), ...joinBits(), L, h('div', 'grow'));
    if (n < 4) out.push(button('Add an elephant played by the car', '', () => { const free = NAMES.find(x => !st.people.some(p => p.name === x)); st.people.push({ pid: random(20), name: free, bot: true }); stage.herd(st.people.length); save(); panel(); }));
    out.push(button(n > 1 ? `Start with ${n} players` : n ? 'Waiting for one more player' : 'Waiting for players', 'go', start, n < 2 || !st.people.some(p => !p.bot) && !dev));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else {
    const w = G.over.i, row = h('div', 'slots'); row.id = 'overWord'; row.style.setProperty('--n', G.slots.length); G.slots.forEach(s => row.append(h('div', '', s.l)));
    out.push(h('h2', '', w === null ? 'Nobody wins' : `${name(w)} wins!`), h('p', '', G.over.how === 'guess' ? `${name(w)} guessed the word:` : 'The last elephant standing. The word was:'), row, h('div', 'grow'), button('Play again', 'go', start), button('Change players or level', '', lobby), button('Arcade', '', leave));
  }
  side.replaceChildren(...out);
}
const start = () => {
  if (st.g) st.people = st.g.players.map(({ pid, name, bot }) => ({ pid, name, bot }));
  const w = pick(st.level, st.recent ??= []); st.recent.push(w); st.recent = st.recent.slice(-60);
  st.g = E.newGame(st.people, st.level, w); played('squirt'); bots = []; drawn = said = phase = ''; flashed = 0; flashing = null; paused = false; changed();
};
const lobby = () => { st.people = st.g.players.map(({ pid, name, bot }) => ({ pid, name, bot })); st.g = null; put('', ''); stage.view('lobby', -1, .33); save(); panel(); tellAll(); };
const leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (title, fill) => { paused = !!g(); const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; paused = false; };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => ['Your phone is the trunk. Hold a finger on the water to squirt, and drag to aim.', 'The water runs out. Hold Refill to suck up more from your tub. You don’t have to wait until it’s full.', 'Fill your own bucket first to win a letter. It appears only on your phone, with its place in the word.', 'When all the letters are won, anyone without one is out.', 'Then squirt mice for a minute. The best shot takes a letter from someone else. Lose your last letter and you’re out.', 'From then on you can guess the word at any time. Get it right and you win. Get it wrong and you’re out, and your letters are shared among everyone still in.'].forEach(t => c.append(h('p', '', t))));
$('#menu').onclick = () => show('Paused', c => {
  c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(...joinBits()))),
    button('Remove a player', '', () => show('Who’s leaving?', d => { d.append(h('p', '', 'Their letters are shared among everyone still in.')); E.alive(g()).forEach(i => d.append(button(name(i), '', () => { const ev = []; E.remove(g(), i, 'left', ev); close(); happened(ev); changed(); }))); })), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave));
  c.append(h('p', '', 'The game waits while this is open, and stays saved on this screen for six hours.'));
});

// ---- Go ----
panel();
try { stage = await (await import('./stage.js')).makeStage($('#c')); }
catch (e) { console.error(e); show('This screen can’t draw the game', c => c.append(h('p', '', 'Word Squirt needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
stage.herd(people().length); g() ? changed() : stage.view('lobby', -1, .33);
if (dev) window.squirt = { E, get st() { return st; }, stage, changed, get bots() { return bots; } };     // for the tests
requestAnimationFrame(frame);
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('squirt' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); });
