// The car screen. It runs the real game; phones send ink, guesses and choices, and get back only what they may see.
import * as E from './engine.js';
import { WORDS, choices, split } from './words.js';
import { clean, W, H } from './ink.js';
import { Receiver } from './link.js';
import { makeStage } from './stage.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const COLORS = ['#e5352b', '#ffb81f', '#1f9a50', '#2fb4ea', '#8440c8', '#ff7fb5'], SAVE = 'sketch-game', AWAY = 17000, CAR = E.CAR;
let st, link, linked = false, stage, seq = Date.now(), paused = false, doodles = {}, script = null, receiver, was = '';
const seen = new Map(), done = new Map(), blocked = new Set();
const save = () => { const s = JSON.stringify({ ...st, at: Date.now() }); try { localStorage.setItem(SAVE, s); } catch { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, gallery: [], at: Date.now() })); } catch {} } };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], rounds: 2, car: null, g: null, used: [], ink: [], gallery: [] };
history.replaceState(null, '', location.search + '#' + st.code);

const g = () => st.g, people = () => st.g ? st.g.players : st.people, on = pid => Date.now() - (seen.get(pid) || 0) < AWAY, turn = () => `${g().id}-${g().turn}`;
const carToo = () => st.people.length < 2 || (st.car ?? st.people.length < 3);
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Talking to phones ----
function snapshot(p) {
  const G = g(), base = { t: 's', pad: W, seq: ++seq, phase: G ? G.phase : 'lobby', you: { name: p.name, c: COLORS[p.c], score: p.score ?? 0 } }; if (!G) return base;
  const mine = G.drawer === p.pid, knows = mine || G.solved[p.pid] || G.phase === 'show';
  return { ...base, turn: turn(), left: Math.max(0, Math.round(G.t * 1000)), paused, mine, by: G.drawer ? E.nameOf(G, G.drawer) : '', car: G.drawer === CAR, mask: G.word && G.phase !== 'ready' ? E.mask(G) : '', word: knows ? G.word : '', got: G.solved[p.pid] ?? 0, earned: mine && G.phase === 'show' ? G.earned : 0,
    choices: mine && G.phase === 'pick' ? G.choices?.map(c => ({ word: c.word, level: c.level })) : null, ink: mine ? st.ink.length : 0, solved: Object.keys(G.solved).length, of: E.guessers(G).length,
    rank: G.phase === 'over' ? E.ranking(G).map(q => ({ name: q.name, score: q.score, me: q.pid === p.pid })) : null };
}
const tell = p => p && link?.send(p.pid, snapshot(p)), tellAll = () => people().forEach(tell);
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  const G = g(); let p = people().find(q => q.pid === m.pid);
  if (m.a === 'hi') {
    const name = String(m.name || '').trim().slice(0, 12) || 'Player';
    if (!p) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (people().length >= E.MAX) return link.send(m.pid, { t: 'no', why: 'full' });
      const c = COLORS.findIndex((_, i) => !people().some(q => q.c === i)); p = { pid: m.pid, name, c };
      if (G) E.join(G, p); else st.people.push(p); sfx.joined(); seen.set(m.pid, Date.now()); G ? changed() : (save(), panel());
    } else if (!G && p.name !== name) { p.name = name; panel(); }
    seen.set(m.pid, Date.now()); return tell(p);
  }
  if (!p || !G) return; seen.set(m.pid, Date.now());
  if (m.a === 'ink') {
    if (G.phase !== 'draw' || G.drawer !== m.pid || m.turn !== turn()) return;
    const gap = receiver.take(m.n, m.c), now = performance.now(), say = gap => link.send(m.pid, { t: 'got', turn: turn(), n: receiver.got, gap });
    if (gap) { const at = receiver.got; clearTimeout(receiver.late); receiver.late = setTimeout(() => { if (receiver.got === at && g()?.phase === 'draw') say(true); }, 130); }
    else if (now - (receiver.told ?? 0) > 300) { receiver.told = now; say(false); } else { clearTimeout(receiver.soon); receiver.soon = setTimeout(() => say(false), 320); }
    return;
  }
  if (typeof m.id !== 'string') return; if (done.has(m.id)) return link.send(m.pid, done.get(m.id));     // a repeat of something already done
  let ans = { t: 'ans', id: m.id };
  if (paused) return;
  if (m.a === 'pick' && m.turn === turn()) ans.ok = E.choose(G, m.pid, m.k);
  else if (m.a === 'guess') {
    const text = String(m.text).trim().slice(0, 30), r = m.turn === turn() && text ? E.guess(G, m.pid, text) : { k: 'late' }; ans = { ...ans, ...r, text };
    if (r.k === 'right') sfx.right(r.place); else if (r.k === 'wrong') sfx.wrong(); else if (r.k === 'close') sfx.close();
  } else return;
  done.set(m.id, ans); if (done.size > 200) done.delete(done.keys().next().value); link.send(m.pid, ans); changed();
}
const newReceiver = () => { receiver = new Receiver(c => { const ok = c.filter(clean); st.ink.push(ok); stage.feed(ok); }, st.ink.length); };
setInterval(() => { const now = people().map(p => p.name + on(p.pid)).join() + linked; if (now !== was) { was = now; panel(); cards(); } tellAll(); if (g()) save(); }, 4000);

// ---- The car sketches: real doodles that people drew for Quick, Draw! ----
function scribe(strokes, { x, y, w, h: tall, ink = 1, size = 1, secs }) {   // turns one doodle into timed ink
  const all = strokes.flat(), xs = all.filter((_, i) => i % 2 === 0), ys = all.filter((_, i) => i % 2), ax = Math.min(...xs), ay = Math.min(...ys), bw = Math.max(...xs) - ax || 1, bh = Math.max(...ys) - ay || 1, k = Math.min(w / bw, tall / bh);
  const X = v => Math.round(x + (w - bw * k) / 2 + (v - ax) * k), Y = v => Math.round(y + (tall - bh * k) / 2 + (v - ay) * k), out = []; let t = 0;
  for (const s of strokes) {
    out.push([t, ['d', ink, size, X(s[0]), Y(s[1])]]);
    for (let i = 2; i < s.length; i += 2) { const ax = X(s[i - 2]), ay = Y(s[i - 1]), dx = X(s[i]) - ax, dy = Y(s[i + 1]) - ay, d = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(d / 14)); for (let j = 1; j <= n; j++) { t += d / n; out.push([t, ['m', Math.round(ax + dx * j / n), Math.round(ay + dy * j / n)]]); } }
    out.push([t, ['u']]); t += 130;
  }
  const f = secs / (t || 1); return out.map(([a, e]) => [a * f, e]);
}
function carPick(G) {
  const all = Object.keys(doodles), fresh = all.filter(w => !st.used.includes(split(w).word)), from = fresh.length ? fresh : all, key = from[Math.floor(Math.random() * from.length)];
  st.doodle = { key, k: Math.floor(Math.random() * doodles[key].length) }; G.choices = [{ ...split(key), level: 'easy' }]; E.choose(G, CAR, 0);
}
const carScript = () => { const d = doodles[st.doodle.key][st.doodle.k]; script = { at: 0, list: scribe(d, { x: 398, y: 100, w: 800, h: 700, secs: 30 }) }; };
let show = null;                                  // the pad doodles to itself while people join
function attract(dt) {
  const keys = Object.keys(doodles); if (!keys.length) return;
  if (!show) { const one = (x, w, t) => { const v = doodles[keys[Math.floor(Math.random() * keys.length)]]; return scribe(v[Math.floor(Math.random() * v.length)], { x, y: 140, w, h: 620, ink: [1, 4, 5, 8, 10, 11, 12, 9][Math.floor(Math.random() * 8)], size: 1 + (Math.random() < .5), secs: 4.5 }).map(([a, e]) => [a + t, e]); }; show = { t: -1.2, at: 0, list: [...one(120, 600, 0), ...one(870, 600, 5.3)] }; }
  show.t += dt; while (show.at < show.list.length && show.list[show.at][0] <= show.t) stage.feed([show.list[show.at++][1]]);
  if (show.t > 13) { show = null; if (stage.turn()) sfx.page(); }
}

// ---- One frame ----
let last = 0, ticked = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; const G = g();
  if (!G) attract(dt);
  else if (!paused && G.phase !== 'over') {
    for (const e of E.step(G, dt, on)) happened(e);
    if (G.phase === 'draw' && G.drawer === CAR) { script ?? carScript(); while (script.at < script.list.length && script.list[script.at][0] <= E.TIMES.draw - G.t) stage.feed([script.list[script.at++][1]]); }
    clock(G);
  }
  stage.draw(dt); sfx.scratch(paused ? 0 : g() ? stage.pen.speed : stage.pen.speed * .5);
}
function happened(e) {
  const G = g();
  if (e === 'hint') { sfx.hint(); changed(); }
  if (e === 'go') { sfx.start(); script = null; changed(); }
  if (e === 'show' || (e === 'gone' && G.phase === 'show')) {
    stage.flush(); if (!stage.sheet.empty) st.gallery.push({ word: G.word, by: E.nameOf(G, G.drawer), img: stage.sheet.picture() });
    sfx.reveal(Object.keys(G.solved).length); changed();
  } else if (e === 'next' || e === 'gone') fresh();
  if (e === 'over') { over(); }
}
function fresh() {                                // a clean page and somebody new to sketch
  const G = g(); if (G.phase === 'over') return over();
  st.ink = []; script = null; ticked = 0; newReceiver(); if (stage.turn()) sfx.page();
  if (G.drawer === CAR) carPick(G); else G.choices = choices(st.used);
  changed();
}
function over() { stage.turn(); sfx.fanfare(); changed(); layout(); }
let noted = '';
function changed() {
  const G = g(); if (G && G.word && noted !== turn() + G.word) { noted = turn() + G.word; st.used.push(G.word); st.used = st.used.slice(-150); }
  save(); panel(); word(); cards(); banner(); wall(); tellAll();
}

// ---- What the car screen says ----
const slots = (mask, old = '') => { const d = h('div', 'slots'); d.style.setProperty('--n', [...mask].reduce((n, c) => n + (c === ' ' ? .44 : .88), .3)); [...mask].forEach((c, i) => { const e = h('i', c === ' ' ? 'gap' : c !== '_' && old && old[i] === '_' ? 'new' : '', c === '_' || c === ' ' ? '' : c); d.append(e); }); const n = mask.split(/[^A-Z0-9_']+/i).filter(Boolean).map(w => w.length).join(' and '); d.setAttribute('aria-label', `${n} letters`); return d; };
let worded = '', masked = '';
function word() {
  const G = g(), top = $('#top'); top.hidden = !G || !['draw', 'show'].includes(G.phase); if (top.hidden) { worded = ''; masked = ''; return; }
  const m = E.mask(G), key = G.phase + turn() + m; if (key === worded) return; worded = key; const by = E.nameOf(G, G.drawer), n = Object.keys(G.solved).length;
  if (G.phase === 'draw') $('#word').replaceChildren(h('p', '', `${by} is sketching. Guess on your phone.`), slots(m, masked));
  else $('#word').replaceChildren(h('p', '', G.why === 'left' ? `${by} has dropped out. It was` : n ? 'It was' : 'Nobody got it. It was'), h('h2', '', G.word));
  masked = m; $('#num').style.visibility = $('#pencil').style.visibility = G.phase === 'draw' ? '' : 'hidden';
}
function clock(G) {
  if (G.phase === 'ready') { const n = Math.ceil(G.t); if (n !== ticked && n > 0 && n <= 3) { ticked = n; sfx.tick(false); } return; }
  if (G.phase !== 'draw') return; const n = Math.max(0, Math.ceil(G.t)), e = $('#num'); $('#pencil').style.setProperty('--k', Math.max(0, G.t / E.TIMES.draw).toFixed(4));
  if (e.textContent !== String(n)) { e.textContent = n; e.classList.toggle('hot', n <= 10); if (n <= 10 && n && n !== ticked) { ticked = n; sfx.tick(n <= 3); } }
}
let said = '';
function banner() {
  const G = g(), e = $('#say'); let a = '', b = '';
  if (G?.phase === 'pick') { a = `${E.nameOf(G, G.drawer)} is choosing`; b = G.turn === 1 ? 'They pick a word on their phone, then sketch it here. Type your guesses, and don’t say them out loud.' : `Round ${G.round} of ${G.rounds}`; }
  if (G?.phase === 'ready') { a = 'Get ready'; b = G.drawer === CAR ? 'The car is about to sketch. First to guess wins the most.' : `${E.nameOf(G, G.drawer)} is about to sketch. First to guess wins the most.`; }
  if (a + b === said) return; said = a + b; e.hidden = !a; e.replaceChildren(h('h2', '', a), h('p', '', b));
}
const shown = new Map();
function cards() {
  const G = g(), box = $('#people'); box.hidden = !G || G.phase === 'over'; if (box.hidden) { shown.clear(); return; }
  box.replaceChildren(...G.players.map(p => {
    const l = G.last[p.pid], pen = G.drawer === p.pid, d = h('div', 'who' + (G.solved[p.pid] ? ' yes' : pen ? ' pen' : '') + (on(p.pid) ? '' : ' off')); d.style.setProperty('--c', COLORS[p.c]);
    const t = !on(p.pid) ? 'Phone offline' : pen ? G.phase === 'pick' ? 'Choosing a word' : G.phase === 'show' ? `Sketched it, +${G.earned}` : 'Sketching' : l?.k === 'right' ? `Got it! +${l.pts}` : G.phase === 'show' ? '+0' : l?.k === 'close' ? 'So close!' : l?.text ? `“${l.text}”` : '';
    const s = h('p', '', t), key = t + (l?.n ?? ''); if (l && shown.get(p.pid) !== key) s.className = 'say'; shown.set(p.pid, key); d.append(h('i', 'dot'), h('b', '', p.name), h('span', 'pts', p.score), s); return d;
  }), button('Menu', '', menu));
}
let hung = '';
function wall() {                                 // every sketch from the game, dealt out over the desk
  const G = g(), e = $('#wall'); e.hidden = G?.phase !== 'over' || !st.gallery.length; if (e.hidden) { hung = ''; return; }
  const n = st.gallery.length, w = e.clientWidth || innerWidth * .6, tall = e.clientHeight || innerHeight, key = [n, w, tall].join(); if (key === hung) return; const first = !hung; hung = key;
  let best = { s: 0 }; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), s = Math.min((w - 40) / c, (tall - 40) / r / .73); if (s > best.s) best = { s, c, r }; }
  const s = Math.min(best.s, w * .62), gap = s * .07; e.style.setProperty('--g', gap + 'px'); e.style.gridTemplateColumns = `repeat(${best.c}, ${s - gap}px)`;
  e.replaceChildren(...st.gallery.map((p, i) => {
    const b = h('button'), im = h('img'); im.src = p.img; im.alt = `Sketch of ${p.word}`; const t = h('span', '', p.word); t.append(h('small', '', p.by)); b.append(im, t);
    b.style.cssText = `--r:${((i * 47) % 7 - 3) * .8}deg;--f:${s * .085}px;height:${(s - gap) * .71}px;animation-delay:${first ? i * .09 : 0}s`; if (!first) b.style.animation = 'none';
    b.onclick = () => { const big = b.classList.contains('big'); e.querySelectorAll('.big').forEach(x => x.classList.remove('big')); if (big) return; b.style.setProperty('--dx', w / 2 - b.offsetLeft - b.offsetWidth / 2 + 'px'); b.style.setProperty('--dy', tall / 2 - b.offsetTop - b.offsetHeight / 2 + 'px'); b.style.setProperty('--z', Math.min(w * .94 / b.offsetWidth, tall * .94 / b.offsetHeight)); b.style.animation = 'none'; b.classList.add('big'); }; return b;
  }));
}

// ---- Where everything goes ----
const mid = (a, v, b) => Math.max(a, Math.min(b, v));
function layout(now) {
  const w = innerWidth, t = innerHeight, tall = t > w * 1.05, side = mid(320, w * .33, 560), col = mid(230, w * .23, 430), head = mid(84, t * .135, 150), G = g(), play = G && G.phase !== 'over';
  Object.assign($('#panel').style, tall ? { width: '100%', top: 'auto', height: '56%' } : { width: side + 'px', top: 0, height: '' });
  Object.assign($('#wall').style, tall ? { width: w + 'px', height: t * .44 + 'px' } : { width: w - side + 'px', height: t + 'px' });
  stage?.place(() => !play ? tall ? { x: 16, y: 16, w: w - 32, h: t * .44 - 90 } : { x: 24, y: 24, w: w - side - 48, h: t - 24 - 100, see: w - side } : tall ? { x: 12, y: head + 22, w: w - 24, h: w * .82 } : { x: 14, y: head + 24, w: w - col - 40, h: t - head - 38 }, now);
  const p = stage?.paper() ?? { x: 0, y: 0, w, h: t }, px = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v + 'px']));
  Object.assign($('#say').style, px({ left: p.x, top: p.y, width: p.w, height: p.h })); Object.assign($('#top').style, px({ left: p.x, width: p.w, height: head }));
  Object.assign($('#people').style, tall ? px({ left: 12, right: 12, top: p.y + p.h + 24, bottom: 12, width: w - 24 }) : { left: p.x + p.w + 22 + 'px', top: 'clamp(8px,1.4vh,18px)', bottom: '14px', right: '', width: Math.min(col, w - p.x - p.w - 36) + 'px' });
  Object.assign($('#names').style, tall ? { width: w - 40 + 'px', bottom: '57%' } : { width: w - side - 40 + 'px', bottom: '20px' });
}
let sized; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { layout(true); wall(); }, 80); });

// ---- The side panel: joining, and the end of a game ----
const side = $('#panel'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
const fitQr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return d; };
const joinBits = () => { const u = joinUrl(), p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); return [fitQr(u.href + '#' + st.code), p]; };
const option = (label, list, now, pick) => { const o = h('div', 'opt'), d = h('div'); for (const [k, t] of list) { const b = button(t, '', () => { pick(k); save(); panel(); }); b.setAttribute('aria-pressed', k === now); d.append(b); } o.append(h('span', '', label), d); return o; };
const list = names => names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
function panel() {
  if (pressing) { waiting = true; return; }
  const G = g(), out = [], names = $('#names'); side.hidden = !!G && G.phase !== 'over'; names.hidden = !!G; if (side.hidden) return;
  if (!G) {
    const n = st.people.length;
    names.replaceChildren(...st.people.map((p, i) => { const d = h('div'); d.style.setProperty('--c', COLORS[p.c]); const x = button('✕', '', () => { st.people.splice(i, 1); blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); save(); panel(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(h('i'), p.name, ...(on(p.pid) ? [] : [h('small', '', 'offline')]), x); return d; }));
    out.push(h('h1', '', 'Sketch and guess'), h('p', '', linked ? 'Scan with your phone’s camera to join. Up to six can play, but not the driver while driving.' : 'Connecting to the phone link.'), ...joinBits(), h('div', 'grow'),
      option('Sketches each', [[1, '1'], [2, '2'], [3, '3']], st.rounds, k => { st.rounds = k; }), ...(n > 1 ? [option('Car sketches too', [[true, 'Yes'], [false, 'No']], carToo(), k => { st.car = k; })] : []),
      button(n > 1 ? `Start with ${n} players` : n ? 'Start, and guess the car’s sketches' : 'Waiting for players', 'go', start, !n));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else {
    const r = E.ranking(G), top = r.filter(p => p.score === r[0]?.score), box = h('div', 'rank');
    r.forEach(p => { const d = h('div'); d.style.setProperty('--c', COLORS[p.c]); d.append(h('i'), h('span', '', p.name), h('b', '', p.score)); box.append(d); });
    out.push(h('h2', '', !r.length ? 'Everyone has left' : r.length === 1 ? `${r[0].score} points!` : top.length > 1 ? `${list(top.map(p => p.name))} draw!` : `${top[0].name} wins!`), box, ...(st.gallery.length ? [h('p', '', 'Tap a sketch to see it bigger.')] : []), h('div', 'grow'), button('Play again', 'go', start, !r.length), button('Change players or rounds', '', lobby), button('Arcade', '', leave));
  }
  side.replaceChildren(...out);
}
const back = () => { if (st.g) st.people = st.g.players.map(({ pid, name, c }) => ({ pid, name, c })); };
function start() { back(); if (!st.people.length) return; st.gallery = []; paused = false; show = null; st.g = E.newGame(st.people, { rounds: st.rounds, car: carToo() }, random(6)); played('sketch'); fresh(); layout(); }
function lobby() { back(); st.g = null; st.ink = []; st.gallery = []; script = null; show = null; stage.turn(); changed(); layout(); }
const leave = () => { location.href = '../'; };
const pop = $('#pop'), open = (title, fill) => { const p = !!g() && g().phase !== 'over'; if (p !== paused) { paused = p; tellAll(); } const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; if (paused) { paused = false; tellAll(); } };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => open('How to play', c => ['One person gets a secret word and sketches it on their phone. It appears on the pad here as they go. No letters or numbers!', 'Everyone else types guesses on their own phone. Wrong ones show up here, so don’t say the right one out loud.', 'The faster you guess, the more points you win. Medium words are worth one and a half times as much, and hard ones double.', 'Whoever is sketching earns half of what the others average, so make it easy to guess.', 'When the car sketches, everyone guesses.'].forEach(t => c.append(h('p', '', t))));
const menu = () => open('Paused', c => {
  c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Skip this sketch', '', () => { close(); E.finish(g(), 'time'); happened(g().phase === 'show' ? 'show' : 'next'); }), button('Join or reconnect a phone', '', () => open('Scan to join', d => d.append(...joinBits()))),
    button('Remove a player', '', () => open('Who’s leaving?', d => g().players.forEach(p => d.append(button(p.name, '', () => { close(); const G = g(), t = turn(), ph = G.phase; blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); E.remove(G, p.pid); if (G.phase === 'over') over(); else if (turn() !== t) fresh(); else if (G.phase !== ph) happened('show'); else changed(); }))))), button('End this game', '', () => { close(); g().phase = 'over'; over(); }), button('Back to Arcade', '', leave));
});

// ---- Keeping up to date. A page left open, or kept by the browser, would otherwise go on running an old version ----
const VERSION = 3;                                // change this and version.json together
async function update() {
  if (g() || document.visibilityState !== 'visible') return;
  try {
    const { v } = await (await fetch(new URL('version.json', import.meta.url), { cache: 'no-store' })).json(), key = 'sketch-updated-' + v;
    if (!(v > VERSION) || sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1');       // once only, so it can never loop
    await Promise.all(['index.html', 'look.css', 'host.js', 'stage.js', 'ink.js', 'engine.js', 'words.js', 'link.js', 'sound.js', '../run.js', '../tv/sketch.js'].map(f => fetch(new URL(f, location.href.split(/[?#]/)[0]), { cache: 'reload' }).then(r => r.blob())));
    await fetch(location.href, { cache: 'reload' }); if (!g()) location.reload();
  } catch {}
}
update(); setInterval(update, 6e5); document.addEventListener('visibilitychange', update);

// ---- Go ----
layout(true); panel();
try { [stage, doodles] = await Promise.all([makeStage($('#c')), fetch(new URL('doodles.json', import.meta.url)).then(r => r.json())]); }
catch (e) { console.error(e); open('The game didn’t load', c => c.append(h('p', '', 'Check the car’s connection, then reload the page.'))); throw e; }
newReceiver(); layout(true);
if (g()) { g().players.forEach(p => seen.set(p.pid, Date.now())); stage.restore(st.ink.flat()); changed(); }
if (dev) window.sketch = { E, WORDS, get st() { return st; }, stage, changed, get receiver() { return receiver; }, happened, W, H };     // for the tests
requestAnimationFrame(frame);
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('sketch' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); });
