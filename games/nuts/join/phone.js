// A player's phone: a joystick, three buttons, and a map of their own nuts that nobody else sees. The car screen decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { caller } from '../../race/direct.js';
import { TYPES, SKILLS, SAFETY, SEATS as COLORS } from '../engine.js';
import { stick, hold, fresh } from '../pad.js';
import { drawMap } from '../map.js';
import { icon } from '../icons.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), app = $('#app'), play = $('#play');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn });
const store = (s, k, v) => { try { return v === undefined ? s().getItem(k) : v === null ? s().removeItem(k) : s().setItem(k, v); } catch { return null; } }, kept = () => localStorage, tab = () => sessionStorage, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let code = clean(location.hash.slice(1)), pid, name = store(kept, 'amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock, count = 0;

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; play.hidden = true; app.hidden = false; app.replaceChildren(...kids); }, say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' }), form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); }; say('code', 'Join Nut Hunt', err, form);
}
function askName(err) {
  screen_ = ''; const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true }), form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; input.blur(); store(kept, 'amp-name', name); store(tab, 'nuts-in', code); start(); }; say('name', 'What should we call you?', err, form);
}
const hi = () => link?.send('car', { a: 'hi', pid, name }), line = caller(m => link?.send('car', { a: 'rtc', pid, ...m }));
async function start() {
  pid = store(kept, 'nuts-pid-' + code); if (!pid) store(kept, 'nuts-pid-' + code, pid = random(20)); joining = true; say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); link = await connect('nuts' + code, pid, hear, up => up && hi());
}
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) { hi(); if (S && !line.open) line.dial(); } awake(); } else lift(); });
let said = 0;
function hear(m) {
  if (m.t === 'rtc') return line.answer(m);
  if (m.t === 'no') { S = null; line.close(); if (m.why === 'removed') { joining = false; store(tab, 'nuts-in', null); link.close(); return askName('You were taken off the list. Join again if that was a mistake.'); } return say('full', 'This game is full', 'Four people are already playing. You’ll get in if someone drops out.'); }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; if (!old) line.dial(); awake(); if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (old && old.phase !== S.phase) { if (S.phase === 'count') { said = 0; buzz([60, 60, 60]); } if (S.phase === 'play') buzz(200); if (S.phase === 'over') { lift(); buzz([80, 60, 200]); } }
  const g = S.g, o = old?.g; if (g && o && S.phase === 'play') { if (g.mouth.length > o.mouth.length) buzz(25); if (g.say && g.say.id > said) { said = g.say.id; line_ = { text: g.say.text, until: Date.now() + 3200 }; buzz(g.say.buzz); } else if (g.whiff > o.whiff && g.whiff > .1) buzz(15); }
  document.body.style.setProperty('--c', COLORS[S.you.seat]); render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer); const me = pending = { id: random(8), tries: 0, a: a.a }, go = () => { if (me.tries++ > 9) { clearInterval(me.timer); if (pending === me) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: me.id }); }; me.timer = setInterval(go, 1500); go();
}

// ---- What to show ----
let view = '', line_ = null;
function render() {
  if (!S || !joining) return; if (S.phase === 'count' || S.phase === 'play') return dash(); const key = JSON.stringify([S.phase, S.you, S.players, S.top, S.level, S.minutes, S.of, pending?.a]); if (key === view) return; view = key; screen_ = S.phase; play.hidden = true; app.hidden = false;
  if (S.phase === 'wait') return app.replaceChildren(el('h1', { textContent: 'You’re in the next game' }), el('p', { textContent: `You’ve got a seat, ${S.you.name}. ${S.of === 'over' ? 'Wait for the next game to start on the car screen.' : 'This game has already started, so watch the car screen until it ends.'}` }));
  const goBtn = t => btn(pending?.a === 'go' ? 'Starting' : t, 'go', () => { if (pending?.a !== 'go') { send({ a: 'go' }); render(); } });
  if (S.phase === 'over') { const i = S.top.findIndex(t => t.pid), me = S.top[i], alone = S.top.length === 1; return app.replaceChildren(el('h1', { textContent: alone ? `${many(me.score, 'point')}!` : S.tied && me.score === S.top[0].score ? 'It’s a draw!' : i === 0 ? 'You win!' : `${S.top[0].name} wins` }), el('p', { textContent: `You ended with ${many(me.count, 'nut')} safely buried.` }), ...(alone ? [] : [el('ol', {}, ...S.top.map(t => el('li', { className: t.pid ? 'me' : '' }, el('span', { textContent: t.name }), el('b', { textContent: many(t.score, 'point') }))))]), goBtn('Play again'), el('p', { textContent: 'To change level or players, use the car screen.' })); }
  const T = TYPES[S.you.type], cheeks = el('div', { className: 'cheeks' }, el('span', { textContent: `Cheeks hold ${T.mouth}` }), ...Array.from({ length: T.mouth }, () => icon('acorn')));
  const big = el('div', { className: 'mine' }, el('img', { src: `../art/${S.you.type}.webp`, alt: '', draggable: false }), el('div', {}, el('h1', { textContent: T.name }), el('p', { textContent: T.line })), el('dl', {}, ...Object.entries(SKILLS).flatMap(([k, label]) => { const d = el('dd', { ariaLabel: `${T[k]} out of 5` }); for (let n = 0; n < 5; n++) d.append(el('i', { className: n < T[k] ? 'on' : '' })); return [el('dt', { textContent: label }), d]; }), cheeks));
  const picks = el('div', { className: 'pick' }, ...Object.entries(TYPES).map(([k, t]) => { const b = btn('', '', () => { if (S.you.type !== k) { S.you.type = k; send({ a: 'type', type: k }); render(); } }); b.append(el('img', { src: `../art/${k}.webp`, alt: '', draggable: false }), t.name); b.setAttribute('aria-pressed', S.you.type === k); return b; }));
  app.replaceChildren(big, picks, goBtn('Start the game'), el('p', { textContent: `${S.level}, ${S.minutes} minutes. Wait until everyone’s in.` }));
}
const hands = fresh(), changed = now => { if (now) sentAt = sentFar = 0; }; let parts = null, sent = '', sentAt = 0, sentFar = 0;
const lift = () => { if (parts) for (const k of ['s', 'h', 'b', 'd']) parts[k].lift(); };
function dash() {
  if (screen_ !== 'play') { screen_ = 'play'; view = ''; app.hidden = true; play.hidden = false; const q = parts = { s: stick(hands, changed), h: hold(hands, 'h', 'Jump', '', changed), b: hold(hands, 'b', 'Bury', 'Hold', changed), d: hold(hands, 'd', 'Dig', 'Hold', changed), pts: el('b'), left: el('b'), bag: el('div', { id: 'bag' }), map: el('canvas', { ariaLabel: 'Your private map' }), say: el('div', { id: 'say' }) }; if (TYPES[S.you.type].glide) q.h.note.textContent = 'Hold to glide'; q.slots = Array.from({ length: TYPES[S.you.type].mouth }, () => { const i = el('i'); q.bag.append(i); return i; }); play.replaceChildren(el('div', { id: 'top' }, q.pts, q.left), q.bag, el('div', { id: 'map' }, q.map, q.say), q.s, el('div', { id: 'keys' }, q.b, q.d, q.h)); }
  const g = S.g, q = parts, n = g.near; if (!g) return; q.pts.replaceChildren(String(g.score), el('small', { textContent: g.score === 1 ? 'point' : 'points' })); q.left.textContent = S.paused ? 'Paused' : `${Math.floor(g.left / 60)}:${String(g.left % 60).padStart(2, '0')}`; q.left.classList.toggle('late', g.left <= 30);
  q.slots.forEach((i, k) => { const t = g.mouth[k] ?? ''; if (i.dataset.k === t) return; i.dataset.k = t; i.className = t ? 'has' : ''; i.replaceChildren(...(t ? [icon(t)] : [])); });
  q.b.classList.toggle('off', !(n?.label && g.mouth.length)); q.d.classList.toggle('off', !n || (n.pile && !n.full)); q.b.note.textContent = n?.label ? SAFETY[n.safe] : 'Hold'; q.d.note.textContent = n?.pile ? 'Leaves' : n?.own ? 'Your nuts' : n ? 'Search' : 'Hold';
  const smell = g.whiff > .05, msg = line_ && Date.now() < line_.until ? line_.text : n?.label ? n.label : smell ? 'You can smell buried nuts' : ''; q.say.hidden = !msg; q.say.textContent = msg; q.say.classList.toggle('smell', smell && msg.startsWith('You can smell')); drawMap(q.map, { stashes: g.stash, me: { x: g.x, z: g.z, yaw: g.yaw, color: COLORS[S.you.seat] } });
}
addEventListener('resize', () => { if (screen_ === 'play') requestAnimationFrame(render); });
for (const t of ['touchstart', 'touchmove', 'gesturestart']) play.addEventListener(t, e => e.preventDefault(), { passive: false }); document.addEventListener('contextmenu', e => e.preventDefault());
function tick() {
  requestAnimationFrame(tick); if (screen_ !== 'play' || !link) return; const now = performance.now(), m = { a: 'i', x: +hands.x.toFixed(2), y: +hands.y.toFixed(2), j: hands.j, h: hands.h, b: hands.b, d: hands.d }, key = JSON.stringify(m), isNew = key !== sent, direct = line.open;
  if (direct && now - sentAt > (isNew ? 30 : 120)) { sentAt = now; line.send({ ...m, n: count = Math.max(count + 1, Date.now()) }); if (now - sentFar <= 500) sent = key; } if (now - sentFar > (direct ? 500 : isNew ? 70 : 260)) { sentFar = now; sent = key; link.send('car', { ...m, pid, n: count = Math.max(count + 1, Date.now()) }); }   // about 14 a second at most
}
requestAnimationFrame(tick); code.length === 8 ? name && store(tab, 'nuts-in') === code ? start() : askName() : askCode();
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__me = { get S() { return S; }, hands, line };      // for the tests
