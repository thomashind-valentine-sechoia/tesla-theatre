// A driver's phone: tilt to steer, right to accelerate, left to brake, or a joystick for the Cybercab. The car screen decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { caller } from '../direct.js';
import { tilt } from './tilt.js';
import { CARS, SKILLS, ITEMS, PAINTS, ONLY, SEATS as COLORS, paintOf } from '../engine.js';
import { icon } from '../icons.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), app = $('#app'), drive = $('#drive'), nth = n => ['th', 'st', 'nd', 'rd'][n] ?? 'th', clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn });
const store = (s, k, v) => { try { return v === undefined ? s().getItem(k) : v === null ? s().removeItem(k) : s().setItem(k, v); } catch { return null; } }, kept = () => localStorage, tab = () => sessionStorage;
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let code = clean(location.hash.slice(1)), pid, name = store(kept, 'amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock, count = 0, touch = store(kept, 'race-touch') === '1';
const T = tilt(() => { view = ''; fit(); render(); });
const WHEEL = '<svg class="wheel" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="50" cy="50" r="42" stroke-width="9"/><path d="M10 48h80M50 50v40" stroke-width="11"/></g><circle cx="50" cy="50" r="14" fill="currentColor"/><circle cx="50" cy="8" r="5" fill="var(--c)"/></svg>', wheel = () => { const d = el('div'); d.innerHTML = WHEEL; return d.firstChild; };

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; drive.hidden = true; app.hidden = false; app.replaceChildren(...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' }), form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); }; say('code', 'Join Ludicrous Racers', err, form);
}
function askName(err) {
  screen_ = ''; const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true }), form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  // iPhones offer "Undo Typing" when shaken after typing. Reloading here leaves nothing to undo.
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; store(kept, 'amp-name', name); store(tab, 'race-in', code); location.reload(); }; say('name', 'What should we call you?', err, form);
}
const hi = () => link?.send('car', { a: 'hi', pid, name }), line = caller(m => link?.send('car', { a: 'rtc', pid, ...m }));
async function start() {
  pid = store(kept, 'race-pid-' + code); if (!pid) store(kept, 'race-pid-' + code, pid = random(20)); joining = true; say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.');
  link = await connect('racer' + code, pid, hear, up => up && hi());
}
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) { hi(); if (S && !line.open) line.dial(); } awake(); } else lift(); });
function hear(m) {
  if (m.t === 'rtc') return line.answer(m);
  if (m.t === 'no') { S = null; line.close(); if (m.why === 'removed') { joining = false; store(tab, 'race-in', null); link.close(); return askName('You were taken off the list. Join again if that was a mistake.'); } return say('full', 'This race is full', 'Four people are already playing. You’ll get in if someone drops out.'); }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; if (!old) line.dial(); awake(); if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (old && old.phase !== S.phase) { if (S.phase === 'grid') buzz([60, 60, 60]); if (S.phase === 'race') buzz(200); if (S.phase === 'over') { lift(); buzz([80, 60, 200]); } }
  document.body.style.setProperty('--c', COLORS[S.you.seat]); render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer); const me = pending = { id: random(8), tries: 0, a: a.a }, go = () => { if (me.tries++ > 9) { clearInterval(me.timer); if (pending === me) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: me.id }); }; me.timer = setInterval(go, 1500); go();
}
const full = () => { if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); };

// ---- What to show ----
let view = '';
function render() {
  if (!S || !joining) return; const racing = S.phase === 'grid' || S.phase === 'race'; if (racing) return dash();
  const key = JSON.stringify([S.phase, S.you, S.players, S.race, S.top, S.track, T.mode, touch, pending?.a]); if (key === view) return; view = key; screen_ = S.phase; drive.hidden = true; app.hidden = false;
  if (S.phase === 'wait') return app.replaceChildren(el('h1', { textContent: 'You’re in the next race' }), el('p', { textContent: `You’ve got a seat, ${S.you.name}. This race has already started, so watch the car screen until it ends.` }));
  const goBtn = t => btn(pending?.a === 'go' ? 'Starting' : t, 'go', () => { T.allow(); full(); if (pending?.a !== 'go') { send({ a: 'go' }); render(); } });
  if (S.phase === 'over') { const r = S.race, p = r.time === null ? 0 : r.place; return app.replaceChildren(el('h1', { textContent: p === 1 ? 'You win!' : p ? `You finished ${p}${nth(p)}` : 'Out of time' }), el('p', { textContent: [p === 1 ? '' : `${S.top[0]} won.`, r.time !== null ? `Your time was ${clock(r.time)}.` : '', r.best ? `Your best lap was ${clock(r.best)}.` : ''].filter(Boolean).join(' ') }), goBtn('Race again'), el('p', { textContent: 'To change track or players, use the car screen.' })); }
  const mine = CARS[S.you.car], cab = S.you.car === 'cybercab', big = el('div', { className: 'mine' }, el('img', { src: `../art/${S.you.car}-${paintOf(S.you)}.webp`, alt: '', draggable: false }), el('div', {}, el('h1', { textContent: mine.name }), el('p', { textContent: `${mine.good}. ${mine.bad}.` })), el('dl', {}, ...Object.entries(SKILLS).flatMap(([k, label]) => { const d = el('dd', { ariaLabel: `${mine[k]} out of 5` }); for (let n = 0; n < 5; n++) d.append(el('i', { className: n < mine[k] ? 'on' : '' })); return [el('dt', { textContent: label }), d]; })));
  const picks = el('div', { className: 'pick' }, ...Object.entries(CARS).map(([c, m]) => { const b = btn('', '', () => { T.allow(); if (S.you.car !== c) { S.you.car = c; send({ a: 'car', car: c, color: S.you.color }); render(); } }); b.append(el('img', { src: `../art/${c}-${ONLY[c] ?? S.you.color}.webp`, alt: '', draggable: false }), m.name); b.setAttribute('aria-pressed', S.you.car === c); return b; }));
  const sense = cab ? 'You’ll drive this one with a joystick on your phone.' : touch ? 'You’ll steer by touch.' : T.mode === 'on' ? 'Tilt your phone to test the steering.' : T.mode === 'ask' ? 'Your phone will ask to use motion. Tap Allow, so you can steer by tilting.' : T.mode === 'listen' ? 'Checking tilt steering.' : T.mode === 'no' ? 'Tilt is blocked on this phone, so you’ll steer by touch. To use tilt, close this page and scan the code again.' : 'This phone can’t sense tilt, so you’ll steer by touch.';
  const only = ONLY[S.you.car], paints = el('div', { className: 'paint' }, el('p', { textContent: only === 'steel' ? 'Stainless steel only' : only ? 'Gold only' : PAINTS[S.you.color][0] }), ...(only ? [] : Object.entries(PAINTS).map(([k, [label, tint]]) => { const b = btn('', '', () => { T.allow(); if (S.you.color !== k) { S.you.color = k; send({ a: 'car', car: S.you.car, color: k }); render(); } }); b.ariaLabel = label; b.style.background = tint; b.setAttribute('aria-pressed', S.you.color === k); return b; })));
  app.replaceChildren(big, paints, picks, el('div', { className: 'test' }, cab ? stickIcon() : wheel(), el('p', { textContent: sense })), ...(T.mode === 'ask' && !touch && !cab ? [btn('Turn on tilt steering', '', T.allow)] : []), goBtn('Start the race'), el('p', { textContent: `Next track: ${S.track}. Wait until everyone’s in.` }));
}
const stickIcon = () => { const d = el('div', { className: 'mini' }); d.append(el('i')); return d; };
const byTouch = () => touch || T.mode === 'no' || T.mode === 'none';
let parts = null;
const isCab = () => S?.you.car === 'cybercab';
// Buttons that do something once per tap. The totals go out with the steering, so a lost message can't lose a tap.
let fired = 0, engaged = 0; const tap = (id, fn) => { const b = el('button', { type: 'button', id }); b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); push(); }); b.addEventListener('click', e => { if (e.detail === 0) { fn(); push(); } }); return b; };
const fireBtn = () => tap('fire', () => { if (S?.race?.items.length) { fired++; buzz(25); } }), pilotBtn = () => tap('auto', () => { if (S?.race?.power >= 1 || (S?.race?.fly && S.race.pilot)) { engaged++; buzz([20, 30, 20]); } });
function dash() {
  const kind = isCab() ? 'cab' : byTouch() ? 'touch' : 'tilt';
  if (screen_ !== 'drive' || parts?.kind !== kind) {
    screen_ = 'drive'; view = ''; lift(); app.hidden = true; drive.hidden = false; drive.className = kind; const q = parts = { kind, pl: el('div', { className: 'pl' }), lp: el('div', { className: 'lp' }), fire: fireBtn(), auto: pilotBtn() };
    if (kind === 'cab') {
      q.stick = joystick(); q.auto.setAttribute('aria-label', 'End, and let Autopilot drive for five seconds');
      const back = btn('Back on road', '', () => send({ a: 'reset' })), info = el('div', { id: 'info' }, el('div', {}, q.pl, q.lp), el('img', { src: '../art/cybercab-gold.webp', alt: '', draggable: false }), back);
      drive.replaceChildren(info, el('div', { id: 'panel' }, el('div', { id: 'warn' }, el('b', { textContent: 'Press and hold joystick' }), el('span', { textContent: '⚠ Not intended for use on public roads' })), el('div', { id: 'keys' }, q.auto, q.fire), q.stick));
    } else {
      q.brake = pedal('Brake', 'brake'); q.gas = pedal('Accelerate', 'gas'); q.wheel = wheel(); q.swap = btn(kind === 'touch' ? 'Use tilt' : 'Use touch', '', () => { touch = !touch; store(kept, 'race-touch', touch ? '1' : '0'); if (!touch) T.allow(); render(); }); q.swap.disabled = kind === 'touch' && !touch;
      const row = el('div', { className: 'row' }, kind === 'tilt' ? btn('Set straight', '', () => { T.centre(); buzz(30); }) : btn('Back on road', '', () => send({ a: 'reset' })), q.swap), mid = el('div', { id: 'mid' }, q.pl, q.lp, q.wheel, row);
      if (kind === 'touch') drive.replaceChildren(el('div', { className: 'side' }, el('div', { className: 'two' }, q.fire, q.auto), pad()), mid, el('div', { className: 'two' }, q.brake, q.gas)); else drive.replaceChildren(el('div', { className: 'side' }, q.fire, q.brake), mid, el('div', { className: 'side' }, q.auto, q.gas));
    }
  }
  const r = S.race, ask = $('#ask'), f = parts.fire, a = parts.auto; parts.pl.replaceChildren(String(r.place), el('small', { textContent: nth(r.place) })); parts.lp.textContent = S.paused ? 'Paused' : r.time !== null ? 'Finished' : r.wrong ? 'Wrong way' : S.phase === 'grid' ? 'Get ready' : `Lap ${r.lap} of ${r.laps}`;
  const items = r.items.join(); if (f.dataset.has !== items + r.room) { const more = r.items.length > (f.n ?? 0); f.n = r.items.length; f.dataset.has = items + r.room; if (more) buzz(35); f.classList.toggle('on', !!f.n); f.replaceChildren(icon(r.items[0] ?? 'horn'), el('span', { textContent: r.items[0] ? ITEMS[r.items[0]] : 'No weapon' }), ...(f.n > 1 ? [el('small', { textContent: `+${f.n - 1}` })] : [])); }
  const state = r.fly ? r.pilot > 0 ? `Flip! ${r.pilot}` : r.power >= 1 ? 'Fly' : `Fly in ${Math.ceil((1 - r.power) * r.wait)}` : r.pilot > 0 ? `Autopilot ${r.pilot}` : r.power >= 1 ? 'Autopilot' : `Autopilot in ${Math.ceil((1 - r.power) * r.wait)}`; a.style.setProperty('--p', r.pilot > 0 ? r.pilot / 5 : r.power); a.classList.toggle('on', r.pilot > 0); a.classList.toggle('full', r.power >= 1); if (a.dataset.t !== state) { a.dataset.t = state; a.replaceChildren(...(parts.kind === 'cab' ? [el('b', { textContent: 'End' })] : [icon(r.fly ? 'fly' : 'auto')]), el('span', { textContent: state })); }
  if (r.hit && !parts.hit) buzz([120, 40, 120]); parts.hit = r.hit;
  if (T.mode === 'ask' && !touch && !isCab()) { if (!ask) drive.append(el('div', { id: 'ask' }, el('h1', { textContent: 'Turn on tilt steering' }), el('p', { textContent: 'Tap Allow when your phone asks.' }), btn('Turn on tilt', 'go', T.allow), btn('Steer by touch instead', '', () => { touch = true; store(kept, 'race-touch', '1'); render(); }))); } else ask?.remove(); fit();
}
// Phones locked upright still get a sideways screen, turned to suit whichever way they're held.
function fit() { T.forced = innerHeight > innerWidth && !isCab(); drive.classList.toggle('cw', T.forced && T.side > 0); drive.classList.toggle('ccw', T.forced && T.side < 0); } addEventListener('resize', fit); fit();

// ---- Pedals and steering ----
const held = { gas: new Set(), brake: new Set() }; let slide = 0, throttle = 0, sent = '', sentAt = 0, sentFar = 0;
const lift = () => { held.gas.clear(); held.brake.clear(); slide = throttle = 0; document.querySelectorAll('.ped.on').forEach(e => e.classList.remove('on')); const k = $('#pad i,#stick i'); if (k) { k.style.transform = ''; k.parentNode.classList.remove('on'); } };
function pedal(text, id) {
  const p = el('div', { id, className: 'ped', textContent: text, role: 'button', ariaLabel: `Hold to ${text.toLowerCase()}` }), off = e => { if (held[id].delete(e.pointerId) && !held[id].size) { p.classList.remove('on'); push(); } };
  p.addEventListener('pointerdown', e => { e.preventDefault(); try { p.setPointerCapture(e.pointerId); } catch {} held[id].add(e.pointerId); p.classList.add('on'); buzz(12); push(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(t, off); return p;
}
function pad() {
  const k = el('i'), p = el('div', { id: 'pad', role: 'slider', ariaLabel: 'Drag left and right to steer' }, el('span', { textContent: 'Drag to steer' }), k); let who = null, from = 0, reach = 1;
  const along = e => (T.forced ? (T.side > 0 ? e.clientY : -e.clientY) : e.clientX), move = v => { slide = Math.max(-1, Math.min(1, v)); k.style.transform = `translateX(${slide * 135}%)`; };
  p.addEventListener('pointerdown', e => { if (who !== null) return; e.preventDefault(); try { p.setPointerCapture(e.pointerId); } catch {} who = e.pointerId; from = along(e); reach = p.clientWidth * .3; }); p.addEventListener('pointermove', e => { if (e.pointerId === who) move((along(e) - from) / reach); }); for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, e => { if (e.pointerId === who) { who = null; move(0); } }); return p;
}
// The Cybercab's joystick: forward and back sets the speed, left and right steers. Letting go puts it back in the middle.
function joystick() {
  const k = el('i', {}, el('span', { textContent: 'Hold' })), p = el('div', { id: 'stick', role: 'application', ariaLabel: 'Joystick. Push forward to go, back to reverse, left or right to steer' }, ...['Forward', 'Reverse', 'Left', 'Right'].map(t => el('b', { className: t.toLowerCase(), textContent: t })), ...[100, 50, 0, 50, 100].map((v, n) => { const e = el('u', { textContent: v + '%' }); e.style.top = `${14 + n * 18}%`; return e; }), k); let who = null;
  const move = e => { const b = p.getBoundingClientRect(), R = Math.min(b.width, b.height) * .36, x = (e.clientX - b.left - b.width / 2) / R, y = (b.top + b.height / 2 - e.clientY) / R, m = Math.max(1, Math.hypot(x, y)), X = x / m, Y = y / m, dead = v => Math.sign(v) * Math.max(0, Math.abs(v) - .08) / .92; slide = dead(X); throttle = dead(Y); k.style.transform = `translate(${X * R}px,${-Y * R}px)`; };
  p.addEventListener('pointerdown', e => { if (who !== null) return; e.preventDefault(); try { p.setPointerCapture(e.pointerId); } catch {} who = e.pointerId; p.classList.add('on'); buzz(12); move(e); push(); }); p.addEventListener('pointermove', e => { if (e.pointerId === who) move(e); });
  for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, e => { if (e.pointerId === who) { who = null; slide = throttle = 0; k.style.transform = ''; p.classList.remove('on'); push(); } }); return p;
}
for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) drive.addEventListener(t, e => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
const steer = () => (byTouch() || isCab() ? slide : T.steer);
function push() { sentAt = sentFar = 0; }
function tick() {
  requestAnimationFrame(tick); const s = steer(), w = $('.wheel'); if (w) w.style.transform = `rotate(${(s * 80).toFixed(1)}deg)`; if (screen_ !== 'drive' || !link) return;
  const now = performance.now(), m = { a: 'i', s: +s.toFixed(2), g: held.gas.size ? 1 : 0, b: held.brake.size ? 1 : 0, f: fired, a2: engaged }; if (isCab()) { m.g = throttle > .02 ? 1 : 0; m.b = throttle < -.02 ? 1 : 0; m.p = +Math.abs(throttle).toFixed(2); } const key = [m.s, m.g, m.b, m.p, m.f, m.a2].join(), fresh = key !== sent, direct = line.open;
  if (direct && now - sentAt > (fresh ? 30 : 120)) { sentAt = now; line.send({ ...m, n: count = Math.max(count + 1, Date.now()) }); if (now - sentFar <= 500) sent = key; }
  if (now - sentFar > (direct ? 500 : fresh ? 70 : 240)) { sentFar = now; sent = key; link.send('car', { ...m, pid, n: count = Math.max(count + 1, Date.now()) }); }   // about 14 a second at most
}
requestAnimationFrame(tick);
code.length === 8 ? name && store(tab, 'race-in') === code ? start() : askName() : askCode();
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__me = { get S() { return S; }, T, held, line };      // for the tests
