// A player's phone: four arrows, or swipes. The car screen decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { caller } from '../../race/direct.js';
import { ANIMALS, SEATS as COLORS } from '../engine.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), app = $('#app'), play = $('#play');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn }), pic = a => el('img', { src: `../art/${a}.webp`, alt: '', draggable: false });
const store = (s, k, v) => { try { return v === undefined ? s().getItem(k) : v === null ? s().removeItem(k) : s().setItem(k, v); } catch { return null; } }, kept = () => localStorage;
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let code = clean(location.hash.slice(1)), pid, name = store(kept, 'amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock, swipe = store(kept, 'dodge-swipe') === '1', view = '';

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; view = ''; play.hidden = true; app.hidden = false; app.replaceChildren(...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' }), form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); }; say('code', 'Join Traffic Dodgers', err, form);
}
function askName(err) {
  screen_ = ''; const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true }), form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; store(kept, 'amp-name', name); input.blur(); if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().catch(() => {}); start(); }; say('name', 'What should we call you?', err, form);
}
const hi = () => link?.send('car', { a: 'hi', pid, name }), line = caller(m => link?.send('car', { a: 'rtc', pid, ...m }));
async function start() {
  pid = store(kept, 'dodge-pid-' + code); if (!pid) store(kept, 'dodge-pid-' + code, pid = random(20)); joining = true; say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.');
  link?.close(); link = await connect('dodge' + code, pid, hear, up => up && hi());
}
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && joining) { hi(); if (S && !line.open) line.dial(); awake(); } });
function hear(m) {
  if (m.t === 'rtc') return line.answer(m);
  if (m.t === 'no') { S = null; line.close(); if (m.why === 'removed') { joining = false; link.close(); link = null; return askName('You were taken off the list. Join again if that was a mistake.'); } return say('full', 'This game is full', 'Four people are already playing. You’ll get in if someone drops out.'); }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; if (!old) line.dial(); awake(); if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (S.run && old?.run) { if (S.run.out && !old.run.out) buzz([120, 60, 200]); if (S.run.last && !old.run.last) buzz([60, 60, 60, 60, 60]); if (S.run.fame && !old.run.fame && S.run.won) buzz([80, 60, 80, 60, 400]); } if (S.phase === 'run' && old?.phase === 'ready') buzz(200);
  document.body.style.setProperty('--c', COLORS[S.you.seat]); render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer); const me = pending = { id: random(8), tries: 0, a: a.a }, go = () => { if (me.tries++ > 9) { clearInterval(me.timer); if (pending === me) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: me.id }); }; me.timer = setInterval(go, 1500); go();
}

// ---- What to show ----
const NAMES = { model3: 'a Model 3', modely: 'a Model Y', models: 'a Model S', modelx: 'a Model X', roadster: 'a Roadster', cybercab: 'a Cybercab', cybertruck: 'a Cybertruck', robovan: 'a Robovan', semi: 'a Tesla Semi' };
const ended = r => r.out === 'car' ? `Flattened by ${NAMES[r.car] ?? 'a Tesla'}` : { train: 'Hit by the train', water: 'You fell in', slow: 'A drone took you away' }[r.out], hops = n => `${n} ${n === 1 ? 'hop' : 'hops'}`;
function render() {
  if (!S || !joining) return; const r = S.run, going = S.phase === 'ready' || S.phase === 'run'; if (going && !r.out) return pad(r);
  const key = JSON.stringify([S.phase, S.you, r, pending?.a, swipe]); if (key === view) return; view = key; screen_ = S.phase; play.hidden = true; app.hidden = false; const h1 = t => el('h1', { textContent: t }), p = t => el('p', { textContent: t }), mine = el('div', { className: 'mine' }, pic(S.you.animal));
  const goBtn = t => btn(pending?.a === 'go' ? 'Starting' : t, 'go', () => { if (pending?.a !== 'go') { send({ a: 'go' }); render(); } });
  if (S.phase === 'wait') return app.replaceChildren(h1('You’re in the next game'), p(`You’ve got a seat, ${S.you.name}. Watch the car screen until this one ends.`));
  const picks = () => el('div', { className: 'pick' }, ...Object.entries(ANIMALS).map(([a, label]) => { const b = btn('', '', () => { if (S.you.animal !== a) { S.you.animal = a; send({ a: 'animal', animal: a }); render(); } }); b.append(pic(a), label); b.setAttribute('aria-pressed', S.you.animal === a); return b; }));
  const modes = () => el('div', { className: 'modes', role: 'group', ariaLabel: 'How to move' }, ...[[false, 'Tap arrows'], [true, 'Swipe']].map(([v, t]) => { const b = btn(t, '', () => { setSwipe(v); render(); }); b.setAttribute('aria-pressed', swipe === v); return b; }));
  if (S.phase === 'lobby') return app.replaceChildren(h1(`Who are you, ${S.you.name}?`), mine, picks(), p('How do you want to move?'), modes(), goBtn('Start the game'), p('Wait until everyone’s in.'));
  if (S.phase === 'over') return app.replaceChildren(h1(r.starship ? `${r.winner} is Terafabulous` : r.solo ? hops(r.rows) : r.tie ? 'It’s a draw!' : r.won ? 'You win!' : `${r.winner} wins`), ...(r.starship ? [] : [p(r.solo ? `${ended(r)}.` : `${ended(r)} after ${hops(r.rows)}.`)]), goBtn('Play again'), p('Change your player:'), picks(), p('How do you want to move?'), modes());
  if (S.phase === 'walk' || S.phase === 'launch') return app.replaceChildren(mine, h1(r.fame ? `${r.winner} is Terafabulous` : r.won ? 'You made it!' : `${r.winner} made it`), p(r.fame ? '' : r.won ? 'Put your phone down and watch the car screen. You’re going to space.' : 'Watch the car screen for the launch.'));
  app.replaceChildren(mine, h1(ended(r)), p(`You got ${hops(r.rows)}. ${r.alive > 1 ? `${r.alive} players are still going.` : `${r.left ?? 30} seconds until Starship for the last one.`}`));
}
const setSwipe = v => { swipe = v; store(kept, 'dodge-swipe', v ? '1' : '0'); };
const ARROW = { u: 0, r: 90, d: 180, l: 270 }, SAY = { u: 'Hop forwards', d: 'Hop back', l: 'Hop left', r: 'Hop right' }; let bits = null;
function pad(r) {
  if (screen_ !== 'pad') {
    screen_ = 'pad'; view = ''; app.hidden = true; play.hidden = false; const big = el('b'), small = el('span'), swap = btn('', '', () => { setSwipe(!swipe); dress(); }), dress = () => { swap.textContent = swipe ? 'Use arrows' : 'Use swipes'; play.classList.toggle('swipe', swipe); }; bits = { big, small };
    play.replaceChildren(el('div', { id: 'top' }, pic(S.you.animal), el('div', {}, big, small), swap), ...Object.keys(ARROW).map(key), swiper()); dress();
  }
  bits.big.textContent = r.left !== null ? `${r.left} seconds` : hops(r.rows); bits.small.textContent = S.paused ? 'Paused' : S.phase === 'ready' ? 'Get ready' : r.left !== null ? 'until Starship. Keep going!' : S.you.name;
}
function key(d) {
  const b = el('button', { type: 'button', className: 'key', ariaLabel: SAY[d] }); b.dataset.d = d; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${ARROW[d]} 12 12)" d="M12 2 22 12h-5v10H7V12H2z"/></svg>`;
  const off = () => b.classList.remove('on'); b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); hop(d); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, off); b.addEventListener('click', e => { if (e.detail === 0) hop(d); }); return b;
}
function swiper() {                               // a swipe counts as soon as it has gone far enough; a tap hops forwards
  const s = el('div', { id: 'swipe' }, 'Swipe to hop', el('small', { textContent: 'Up, down, left or right. A tap hops forwards.' })); let from = null;
  s.addEventListener('pointerdown', e => { e.preventDefault(); from = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { s.setPointerCapture(e.pointerId); } catch {} s.classList.add('on'); });
  s.addEventListener('pointermove', e => { if (from?.id !== e.pointerId || from.done) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.hypot(x, y) < 26) return; from.done = true; hop(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u'); });
  for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, e => { if (from?.id !== e.pointerId) return; if (!from.done && t === 'pointerup') hop('u'); from = null; s.classList.remove('on'); }); return s;
}
for (const t of ['touchstart', 'touchmove', 'gesturestart']) play.addEventListener(t, e => { if (!e.target.closest('#top button')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());

// ---- Hops: sent at once by both roads, then repeated, so one lost message can't lose a hop ----
const me = random(6); let total = 0, trail = '', due = [];
const push = far => { const m = { a: 'i', e: me, q: total, d: trail, f: total ? 1 : 0 }; if (line.open) line.send(m); if (far || !line.open) link?.send('car', { ...m, pid }); };
function hop(d) { if (S?.phase !== 'run' || S.paused) return; total++; trail = (trail + d).slice(-6); buzz(10); push(true); const now = performance.now(); due = [now + 45, now + 130]; }
setInterval(() => { if (due.length && performance.now() > due[0]) { due.shift(); push(!due.length); } }, 20);
code.length === 8 ? askName() : askCode();
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__me = { get S() { return S; }, hop, line };      // for the tests
