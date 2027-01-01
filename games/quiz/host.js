// The car screen. It runs the quiz; phones send answers and get back only what they may see.
import * as E from './engine.js';
import './questions.js';
import './current.js';
import { NEAREST } from './nearest.js';
import { PICTURES, SOUNDS } from './rounds.js';
import { makeStage, COLORS, INK } from './stage.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k.filter(x => x != null)); return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const bank = { text: [...QUIZ_QUESTIONS, ...QUIZ_CURRENT.questions], picture: PICTURES, sound: SOUNDS, nearest: NEAREST };
const SAVE = 'quiz-game', AWAY = 17000, MAX = 6, ALL = Object.keys(E.TOPICS);
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let st, link, linked = false, stage, seq = Date.now(), paused = false;
const seen = new Map(), acks = new Map(), blocked = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); if (st.g) localStorage.setItem('quiz-used', JSON.stringify(st.g.used)); } catch {} };
{ const old = read(SAVE); if (old && Date.now() - old.at < 6 * 36e5) st = old; }
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], set: { length: 'usual', level: 'mixed', topics: ALL }, g: null };
if (st.g?.phase === 'buzzed') st.g.wait = undefined;
history.replaceState(null, '', location.search + '#' + st.code);

const G = () => st.g, people = () => st.g ? st.g.players : st.people, name = i => people()[i]?.name ?? '';
const on = p => Date.now() - (seen.get(p.pid) || 0) < AWAY;
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);
const paint = (e, c) => { e.style.setProperty('--c', COLORS[c]); e.style.setProperty('--ink2', INK[c]); return e; };
const num = n => n.toLocaleString('en-GB'), value = (q, v) => q.unit === 'year' ? String(v) : `${num(v)}${q.unit[0] === '°' ? '' : ' '}${q.unit}`;

// ---- Talking to phones ----
const snapshot = i => {
  const g = G(), p = people()[i], base = { t: 's', seq: ++seq, phase: g ? g.phase : 'lobby', you: { i, name: p.name, c: p.c }, ack: acks.get(p.pid) };
  if (!g) return base;
  const k = E.kind(g), q = g.q, m = { ...base, kind: k, round: E.KINDS[k].name, left: Math.max(0, Math.round(g.t * 1000)), qid: g.qid, you: { ...base.you, score: p.score, place: 1 + g.players.filter(o => o.score > p.score).length, of: g.players.length } };
  if (g.phase === 'pick') return { ...m, chooser: name(g.chooser), choices: i === g.chooser ? g.choices.map(t => [t, E.TOPICS[t]]) : null };
  if (g.phase === 'intro') return { ...m, how: E.KINDS[k].how, topic: E.TOPICS[g.topic] };
  if (g.phase === 'stake') return { ...m, topic: E.TOPICS[g.topic], stake: g.stakes[i] ?? null };
  if (g.phase === 'ask' || g.phase === 'buzzed') {
    if (k === 'buzzer') return { ...m, out: g.out.includes(i), who: g.who === null ? null : name(g.who), mine: g.who === i, gone: g.gone, options: g.who === i ? q.options : null, pressed: g.buzz.some(b => b.i === i) };
    return { ...m, q: q.q, options: q.options, near: k === 'nearest' ? { min: q.min, max: q.max, unit: q.unit } : null, got: g.ans[i]?.v ?? null };
  }
  if (g.phase === 'reveal') return { ...m, right: k === 'nearest' ? value(q, q.answer) : q.options[q.answer], ok: k === 'nearest' ? (g.gain[i] ?? 0) > 0 : g.ans[i]?.v === q.answer, got: g.ans[i]?.v ?? null, near: k === 'nearest', gain: g.gain[i] ?? 0 };
  if (g.phase === 'over') return { ...m, winners: E.winners(g).map(name), won: E.winners(g).includes(i), correct: p.right, asked: p.asked };
  return m;
};
const tell = i => { const p = people()[i]; if (p) link?.send(p.pid, snapshot(i)); };
const tellAll = () => people().forEach((_, i) => tell(i));
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  const list = people(); let i = list.findIndex(p => p.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 14) || 'Player';
    if (i < 0) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      const seat = Number.isInteger(m.claim) && list[m.claim], lost = list.flatMap((p, k) => on(p) ? [] : [{ i: k, name: p.name }]);
      if (G() && seat && !on(seat)) { seat.pid = m.pid; i = m.claim; }
      else if (G() && lost.length && !m.fresh) return link.send(m.pid, { t: 'no', why: 'started', seats: lost, room: list.length < MAX });
      else if (list.length >= MAX) return link.send(m.pid, { t: 'no', why: 'full' });
      else { const c = COLORS.findIndex((_, c) => !list.some(p => p.c === c)); list.push({ pid: m.pid, name: who, c, score: 0, right: 0, asked: 0 }); i = list.length - 1; sfx.joined(i); }
      seats();
    } else if (!G()) list[i].name = who;
    seen.set(m.pid, Date.now()); save(); check(); return tell(i);
  }
  if (i < 0 || !G()) return;
  seen.set(m.pid, Date.now()); if (acks.get(m.pid)?.id === m.id) return tell(i);     // a repeat of something already done
  const g = G(), was = g.phase + g.who; let ok = false;
  if (m.a === 'ans') { ok = E.answer(g, i, m.q, m.v); if (ok && g.phase === 'ask' && was === 'asknull') { sfx.locked(); stage.wobble(i); } }
  else if (m.a === 'buzz') ok = E.buzz(g, i, m.q, m.ms);
  else if (m.a === 'pick') ok = E.pick(g, bank, i, m.v);
  else if (m.a === 'stake') { ok = E.stake(g, i, m.v); if (ok) { sfx.locked(); stage.wobble(i); } }
  acks.set(m.pid, { id: m.id, ok }); if (was !== g.phase + g.who) changed(); else { tags(); tell(i); }
}
setInterval(() => { check(); tellAll(); }, 4000);
let was = '';
const check = () => { people().forEach(p => { p.away = !on(p); }); const now = people().map(p => p.name + p.away).join() + linked + st.set.length; if (now !== was) { was = now; seats(); if (!G()) draw(); } };

// ---- The glasses and the names under them ----
const target = () => { const g = G(); if (!g) return 1; const n = g.plan.length - 1; return Math.max(1, n * 5 * 95, ...g.players.map(p => p.score)); };
function seats() { stage?.set(people().map(p => ({ id: p.pid, c: p.c, away: p.away }))); pourTo(); tagKey = ''; tags(); }
function pourTo() { people().forEach((p, i) => stage?.level(i, G() ? p.score / target() * .97 : .1)); }
let tagKey = '', shown = [];
function tags() {
  const list = people(), g = G(), key = list.map(p => p.pid + p.name + p.c).join() + !!g + innerWidth + innerHeight;
  if (key !== tagKey) {
    tagKey = key;
    $('#tags').replaceChildren(...list.map((p, i) => { const d = paint(h('div', 'tag', h('b', '', p.name)), p.c); if (g) d.append(h('span', '')); else { const x = button('✕', '', () => { st.people.splice(i, 1); blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); save(); seats(); draw(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(x); } d.style.left = (stage?.seat(i, list.length).x ?? 0) + 'px'; return d; }));
  }
  list.forEach((p, i) => {
    const d = $('#tags').children[i], s = d.querySelector('span'); d.classList.toggle('gone', !!p.away); if (!g) return;
    const t = num(p.score); if (s.textContent !== t) s.textContent = t;
    const lab = g.phase === 'ask' && g.out?.includes(i) ? 'Out' : g.phase === 'ask' && g.ans[i] ? 'Locked in' : g.phase === 'stake' && i in g.stakes ? 'Ready' : g.phase === 'buzzed' && g.who === i ? 'Buzzed!' : p.away ? 'Offline' : '';
    let e = d.querySelector('.in'); if (!lab) e?.remove(); else { if (!e) d.append(e = h('div', 'in')); if (e.textContent !== lab) e.textContent = lab; }
  });
}
addEventListener('resize', () => { tags(); draw(); });
const plus = () => { const g = G(); for (const [i, n] of Object.entries(g.gain)) if (n) { const e = h('div', 'plus' + (n < 0 ? ' less' : ''), (n > 0 ? '+' : '−') + num(Math.abs(n))); $('#tags').children[i]?.append(e); setTimeout(() => e.remove(), 2600); if (n > 0) setTimeout(() => stage.fizz(+i, 14), 300); } };

// ---- The board ----
const view = $('#view'), LET = 'ABCD'; let live = {};
const bar = (left, right) => { const n = h('div', 'n'), menu = button('Menu', '', openMenu); live.n = n; return h('div', 'bar', h('b', '', left), right ? h('div', '', right) : null, h('div', 'sp'), n, menu); };
const fuse = () => { const i = h('i'), f = h('div', 'fuse', i); live.fuse = i; return f; };
const fit = (e, px) => { let n = 0; while (n++ < 24 && px > 18 && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) e.style.fontSize = (px *= .94) + 'px'; };
const fitQ = () => { const q = view.querySelector('.q'); if (q) fit(q, parseFloat(getComputedStyle(q).fontSize)); view.querySelectorAll('.opt').forEach(o => { const s = o.children[1]; let px = parseFloat(getComputedStyle(o).fontSize), n = 0; while (n++ < 14 && (o.scrollWidth > o.clientWidth + 1 || s.offsetHeight > px * 2.3)) o.style.fontSize = (px *= .93) + 'px'; }); };
const chip = i => paint(h('i', '', name(i)), people()[i].c);
function options(g, showing) {
  const q = g.q; return h('div', 'opts', ...q.options.map((o, k) => {
    const d = h('div', 'opt', h('span', 'key', LET[k]), h('span', '', o));
    if (g.gone?.includes(k)) d.classList.add('cut');
    if (showing) { d.classList.add(k === q.answer ? 'yes' : 'no'); d.append(h('div', 'who', ...Object.entries(g.ans).filter(([, a]) => a.v === k).map(([i]) => chip(+i)))); }
    return d;
  }));
}
function draw() {
  const g = G(); live = {}; document.body.className = g ? '' : 'lob';
  if (!g) { view.replaceChildren(lobby()); return; }
  const k = E.kind(g), title = E.KINDS[k].name, q = g.q, real = g.plan.length - 1;
  const place = k === 'final' ? 'The final question' : `Question ${g.n + 1} of ${g.list?.length ?? 5}`, sub = (k === 'topic' || k === 'final') && g.topic ? E.TOPICS[g.topic] : k === 'buzzer' && q ? E.TOPICS[q.topic] : title;
  if (g.phase === 'pick') view.replaceChildren(bar(`Round ${g.r + 1} of ${real}`), h('div', 'big', h('p', '', `${name(g.chooser)}, choose a topic on your phone`), h('div', 'picks', ...g.choices.map(t => h('div', '', E.TOPICS[t])))));
  else if (g.phase === 'intro') view.replaceChildren(bar(k === 'final' ? 'The final question' : `Round ${g.r + 1} of ${real}`), h('div', 'big', h('h2', '', k === 'topic' ? E.TOPICS[g.topic] : title), h('p', '', E.KINDS[k].how), k === 'topic' && g.topic === 'current' ? h('small', '', `Questions checked ${when()}`) : null));
  else if (g.phase === 'stake') view.replaceChildren(bar(title), fuse(), h('div', 'big', h('p', '', 'The topic is'), h('h2', '', E.TOPICS[g.topic]), h('p', '', 'Choose how much to risk on your phone. Get it right to win that many points, get it wrong to lose them.')));
  else if (g.phase === 'ask' || g.phase === 'buzzed' || g.phase === 'reveal') {
    const done = g.phase === 'reveal', top = bar(sub, place);
    if (k === 'nearest') view.replaceChildren(top, done ? h('div', 'fuse') : fuse(), h('div', 'q', q.q), done ? line(g) : h('div', 'big', h('p', '', 'Closest guess wins. Set your number on your phone.')));
    else if (k === 'picture') { const cv = h('canvas'); live.pic = { cv, img: picture(q), done }; view.replaceChildren(top, done ? h('div', 'fuse') : fuse(), h('div', 'pic', h('div', 'frame', cv), h('div', 'side', h('div', 'q', q.q), options(g, done)))); }
    else if (k === 'sound') { const cv = h('canvas', 'wave'); live.wave = cv; const again = done ? null : button('Play it again', '', () => sfx.playClip('clips/' + q.file)); view.replaceChildren(top, done ? h('div', 'fuse') : fuse(), cv, h('div', 'q', q.q), options(g, done)); if (again) top.insertBefore(again, live.n); }
    else {
      const words = q.q.split(' ').map((w, n) => h('span', k === 'buzzer' && !done ? 'hid' : '', (n ? ' ' : '') + w)), text = h('div', 'q', h('div', '', ...words)); if (k === 'buzzer' && !done) live.words = words;
      view.replaceChildren(top, done ? h('div', 'fuse') : fuse(), text, k === 'buzzer' && g.phase === 'ask' && !g.gone.length ? h('div', 'big', h('p', '', 'Know it? Hit your buzzer!')) : options(g, done));
      const b = view.querySelector('.big'); if (b) { b.style.flex = 'none'; b.style.height = '33cqh'; }
      if (g.phase === 'buzzed') { const p = h('div', 'big', h('p', '', '')); p.style.flex = 'none'; p.firstChild.append(paint(h('i', '', name(g.who)), people()[g.who].c), ' buzzed first. Answer on your phone!'); p.firstChild.className = 'who'; p.firstChild.style.cssText = 'display:block;font-size:clamp(22px,5.4cqh,44px)'; view.insertBefore(p, view.lastChild); }
    }
    fitQ();
  }
  else if (g.phase === 'table') view.replaceChildren(bar(`After round ${g.r + 1} of ${real}`), rows(g));
  else if (g.phase === 'over') {
    const w = E.winners(g), r = h('div', 'row end', button('Play again', 'go', start), button('Change the quiz', '', toLobby), button('Arcade', '', leave)); r.style.flex = 'none';
    const t = h('div', 'big', h('h2', '', w.length === 1 ? `${name(w[0])} wins!` : 'It’s a tie!')); t.style.flex = 'none'; t.firstChild.style.fontSize = 'clamp(44px,13cqh,120px)'; view.replaceChildren(t, rows(g, true), r);
    const e = t.firstChild; e.style.whiteSpace = 'nowrap'; for (let px = parseFloat(getComputedStyle(e).fontSize); e.offsetWidth > view.clientWidth * .92 && px > 24;) e.style.fontSize = (px *= .94) + 'px';
  }
}
const when = () => new Date(QUIZ_CURRENT.checked + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function rows(g, end) {
  const top = Math.max(1, ...g.players.map(p => p.score));
  return h('div', 'rows' + (g.players.length > 4 ? ' many' : ''), ...E.table(g).map((i, n) => { const p = g.players[i], d = paint(h('div', '', h('b', 'cap', String(1 + g.players.filter(o => o.score > p.score).length)), h('span', '', p.name), end ? h('small', '', `${p.right} right`) : null, h('b', '', num(p.score))), p.c); d.style.setProperty('--p', 8 + p.score / top * 74); d.style.animationDelay = n * .09 + 's'; return d; }));
}
function line(g) {
  const q = g.q, at = v => (v - q.min) / (q.max - q.min) * 100, l = h('div', 'line'), used = [];
  const pin = (v, text, cls) => { const d = h('div', 'pin ' + cls, h('b', '', text)); d.style.left = Math.max(5, Math.min(95, at(v))) + '%'; l.append(d); return d; };
  Object.entries(g.ans).sort((a, b) => a[1].v - b[1].v).forEach(([i, a], n) => { const d = paint(pin(a.v, `${name(i)} ${q.unit === 'year' ? a.v : num(a.v)}`, ''), people()[i].c); let row = 0; while (used.some(u => u.row === row && Math.abs(u.x - at(a.v)) < 17)) row++; used.push({ x: at(a.v), row }); d.style.setProperty('--h', `${2 + row * 7}cqh`); d.style.zIndex = 9 - row; d.style.animationDelay = n * .18 + 's'; });
  const t = pin(q.answer, value(q, q.answer), 'true'); t.style.setProperty('--h', '3cqh'); t.style.setProperty('--c', 'var(--good)'); t.style.left = Math.max(14, Math.min(86, at(q.answer))) + '%'; t.style.animationDelay = '.9s'; return l;
}
const pics = new Map(), picture = q => { if (!pics.has(q.file)) { const i = new Image(); i.src = 'pics/' + q.file; pics.set(q.file, i); } return pics.get(q.file); };
const STEPS = [7, 11, 17, 26, 40, 64, 110]; let small;
function mosaic({ cv, img, done }, g) {             // big squares first, then finer until it is clear
  const r = cv.getBoundingClientRect(); if (!r.width || !img.naturalWidth) return; const p = done ? 1 : Math.min(1, g.shown / 15), s = p >= 1 ? 0 : STEPS[Math.floor(p * STEPS.length)], key = s + '|' + r.width + '|' + r.height; if (cv.key === key) return; cv.key = key;
  cv.width = r.width; cv.height = r.height; const c = cv.getContext('2d'), W = cv.width, H = cv.height, f = Math.min(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * f, t = img.naturalHeight * f, x = (W - w) / 2, y = (H - t) / 2;
  small ??= document.createElement('canvas'); small.width = 4; small.height = 3; small.getContext('2d').drawImage(img, 0, 0, 4, 3); c.globalAlpha = .4; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(small, -W * .1, -H * .1, W * 1.2, H * 1.2); c.globalAlpha = 1;
  if (!s) { c.drawImage(img, x, y, w, t); return; }
  small.width = s; small.height = Math.max(2, Math.round(s * t / w)); const k = small.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(img, 0, 0, small.width, small.height); c.imageSmoothingEnabled = false; c.drawImage(small, x, y, w, t);
}
function wave(cv) {
  const r = cv.getBoundingClientRect(); if (cv.width !== Math.round(r.width)) { cv.width = r.width; cv.height = r.height; } const c = cv.getContext('2d'), W = cv.width, H = cv.height, l = sfx.levels(), N = 45; c.clearRect(0, 0, W, H);
  cv.b ??= new Float32Array(N); for (let i = 0; i < N; i++) { const v = l ? l[Math.floor(Math.abs(i - 22) * 1.7)] / 255 : 0; cv.b[i] += (v - cv.b[i]) * .35; const b = Math.max(H * .035, cv.b[i] * H * .95), w = W / N; c.fillStyle = i % 2 ? '#efb440' : '#fbefd2'; c.beginPath(); c.roundRect(i * w + w * .2, (H - b) / 2, w * .6, b, w * .3); c.fill(); }
}

// ---- Before the start ----
const joinBits = () => { const u = joinUrl(), q = qrcode(0, 'M'); q.addData(u.href + '#' + st.code); q.make(); const d = h('div'); d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return [d.firstChild, h('div', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `, h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4)))]; };
const seg = (all, key, sub) => h('div', 'seg', ...Object.entries(all).map(([k, l]) => { const b = button('', '', () => { st.set[key] = k; save(); draw(); }); b.append(h('span', '', l.name), ...(sub ? [h('small', '', l[sub])] : [])); b.setAttribute('aria-pressed', st.set[key] === k); return b; }));
function lobby() {
  const n = st.people.length, t = st.set.topics.length, fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href);
  return h('div', 'lobby', h('div', 'mat', ...joinBits()), h('div', 'set', h('h1', '', 'Quiz Night'),
    h('p', '', linked ? 'Scan with your phone’s camera to join. Up to six can play, but not the driver while driving.' : 'Connecting to the phone link.'),
    seg(E.LENGTHS, 'length', 'about'), seg(E.LEVELS, 'level'),
    h('div', 'row', button(t === ALL.length ? 'All topics' : `${t} topics`, '', topics), button('How to play', '', help), fs, button('Arcade', '', leave)),
    button(n ? `Start with ${n} ${n > 1 ? 'players' : 'player'}` : 'Waiting for players', 'go', start, !n)));
}
const start = () => {
  if (st.g) st.people = st.g.players.map(({ pid, name, c, away }) => ({ pid, name, c, away })).filter(p => !p.away || st.g.players.every(q => q.away));
  st.g = E.newGame(st.people, st.set, bank, read('quiz-used') ?? []); played('quiz'); paused = false; seats(); changed();
};
const toLobby = () => { st.people = st.g.players.map(({ pid, name, c, away }) => ({ pid, name, c, away })); st.g = null; sfx.stopClip(); save(); seats(); draw(); tellAll(); };
const leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (title, fill) => { paused = !!G(); const c = h('div', '', h('h2', '', title)); c.setAttribute('role', 'dialog'); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; paused = false; tellAll(); };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const topics = () => show('Topics', c => { const g = h('div', 'ticks'); for (const [k, l] of Object.entries(E.TOPICS)) { const b = button(l, '', () => { const s = new Set(st.set.topics); s.has(k) ? s.size > 3 && s.delete(k) : s.add(k); st.set.topics = ALL.filter(t => s.has(t)); b.setAttribute('aria-pressed', s.has(k)); save(); draw(); }); b.setAttribute('aria-pressed', st.set.topics.includes(k)); g.append(b); } c.append(h('p', '', 'Keep at least three. Current Events was last checked on ' + when() + '.'), g); });
const help = () => show('How to play', c => ['Questions appear on this screen. Everyone answers on their own phone, and your glass fills as you score.', 'In topic, picture and sound rounds, a right answer is worth 100 points plus a bonus for speed.', 'In the buzzer round, the first to buzz answers alone. Right wins 150 points, wrong loses 50 and passes it to the others.', 'When the answer is a number, the closest guess takes 150 points.', 'Whoever is last chooses the next topic. At the end, you decide how many points to risk on one final question.'].forEach(t => c.append(h('p', '', t))));
const openMenu = () => show('Paused', c => {
  const label = () => sfx.soundOn() ? 'Turn sound off' : 'Turn sound on';
  c.append(button(label(), '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = label(); }), button('How to play', '', help), button('Add or reconnect a phone', '', () => show('Scan to join', d => { const m = h('div', 'mat', ...joinBits()); m.style.cssText = 'width:min(100%,380px);margin:auto'; d.append(m); })), button('End this quiz', '', () => { close(); toLobby(); }), button('Back to Arcade', '', leave), h('p', '', 'The quiz waits while this is open, and stays saved on this screen for six hours.'));
});

// ---- One frame ----
let last = 0, beeped = 0, fizzAt = 0, told = 0;
function changed() {
  const g = G(); beeped = 99; save(); draw(); tags(); tellAll(); told = performance.now(); if (!g) return; const k = E.kind(g);
  if (k !== 'sound' || g.phase !== 'ask') sfx.stopClip();
  if (g.phase === 'intro' || g.phase === 'pick') { if (k === 'final') sfx.last(); else if (g.phase === 'intro') sfx.round(); if (g.list) for (const q of g.list) { if (k === 'picture') picture(q); if (k === 'sound') sfx.load('clips/' + q.file).catch(() => {}); } }
  if (g.phase === 'ask' && k === 'sound') sfx.playClip('clips/' + g.q.file).catch(() => {});
  if (g.phase === 'buzzed') { sfx.buzz(people()[g.who].c); stage.wobble(g.who); }
  if (g.phase === 'ask' && g.last && k === 'buzzer') { sfx.wrong(); plus(); g.last = null; pourTo(); }
  if (g.phase === 'reveal') { g.last = null; const won = Object.values(g.gain).some(n => n > 0); won ? sfx.right() : sfx.wrong(); plus(); setTimeout(() => { pourTo(); if (won) sfx.pour(); }, 350); }
  if (g.phase === 'over') { sfx.done(); pourTo(); }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.12, last ? (now - last) / 1000 : 0); last = now; const g = G();
  if (g && !paused) {
    if (E.step(g, dt, bank)) changed();
    const left = Math.max(0, Math.ceil(g.t)), timed = ['ask', 'buzzed', 'stake', 'pick'].includes(g.phase), hot = timed && left <= 5;
    if (live.n) { const t = timed ? String(left) : ''; if (live.n.textContent !== t) live.n.textContent = t; live.n.classList.toggle('hot', hot); }
    if (live.fuse) { live.fuse.style.transform = `scaleX(${Math.max(0, g.t / g.of).toFixed(4)})`; live.fuse.parentNode.classList.toggle('hot', hot); }
    if (live.words) { const n = Math.floor(g.shown / E.WORD); live.words.forEach((w, i) => { if (i <= n || g.gone.length) w.classList.remove('hid'); }); }
    if (hot && left < beeped && g.t < 5) { beeped = left; sfx.tick(left); }
    sfx.groove(((g.phase === 'ask' && E.kind(g) !== 'sound') || g.phase === 'stake') && !paused, hot);
    if (g.phase === 'over' && now - fizzAt > 420) { fizzAt = now; for (const i of E.winners(g)) stage.fizz(i, 16); }
    if (live.wave && !sfx.ready() && !live.note) { live.note = h('div', 'note', 'Tap the screen to turn on the sound'); view.append(live.note); } else if (live.note && sfx.ready()) { live.note.remove(); live.note = null; if (g.phase === 'ask') sfx.playClip('clips/' + g.q.file).catch(() => {}); }
  } else sfx.groove(false);
  if (live.pic && g) mosaic(live.pic, g); if (live.wave) wave(live.wave);
  stage.draw(dt);
}

// ---- Go ----
people().forEach(p => { p.away = true; }); draw();
stage = await makeStage($('#c')); seats(); await document.fonts.ready; draw();
if (dev) window.quiz = { E, bank, get st() { return st; }, changed, stage, sfx };      // for the tests
requestAnimationFrame(frame);
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('quiz' + st.code, 'car', hear, up => { linked = up; if (!G()) draw(); if (up) tellAll(); });
