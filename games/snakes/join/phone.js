// A player's phone: choose a piece, shake to roll, then drag or tap to move. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { shaker } from './shake.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const LOOK = { monkey: ['Monkey', '#ff9a1f'], dog: ['Dog', '#3b9dff'], robot: ['Optimus', '#ff4b5c'], hog: ['Hedgehog', '#35c56a'] };   // the same as pieces.js
const $ = s => document.querySelector(s), app = $('#app');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn }), pic = p => el('img', { src: `../art/${p}.webp`, alt: LOOK[p][0], draggable: false });
const store = (s, k, v) => { try { return v === undefined ? s().getItem(k) : v === null ? s().removeItem(k) : s().setItem(k, v); } catch { return null; } };
const kept = () => localStorage, tab = () => sessionStorage, clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8);
let code = clean(location.hash.slice(1)), pid, name = store(kept, 'amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock;
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; app.className = ''; app.replaceChildren(...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' }), form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); }; say('code', 'Join Snakes and Ladders', err, form);
}
function askName(err) {
  screen_ = ''; const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true }), form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  // iPhones offer "Undo Typing" when shaken after typing. Reloading here leaves nothing to undo.
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; store(kept, 'amp-name', name); store(tab, 'snakes-in', code); location.reload(); }; say('name', 'What should we call you?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, ...extra });
async function start() {
  pid = store(kept, 'snakes-pid-' + code); if (!pid) store(kept, 'snakes-pid-' + code, pid = random(20)); joining = true; say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.');
  link = await connect('snakes' + code, pid, hear, up => up && hi());
}
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } else { shakes.calm(); let_(); } });
function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; store(tab, 'snakes-in', null); link.close(); return askName('You were taken off the list. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'This game is full', 'Four people are already playing. You’ll get in if someone drops out before the start.');
    screen_ = ''; return say('late', 'The game has started', m.seats.length ? 'Were you playing on another phone? Pick your name to carry on.' : 'You can join the next one. Leave this page open.', el('div', { id: 'seats' }, ...m.seats.map(s => btn(`I’m ${s.name}`, '', () => hi({ claim: s.i })))));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; awake();
  if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (old?.phase !== S.phase || old?.n !== S.n) { if (mine() && S.phase === 'roll') { buzz([60, 60, 120]); k = 0; } if (S.phase === 'move' && S.die) { land(S.die); if (mine()) buzz(90); } if (S.phase !== 'roll') sent = false; }
  if (S.phase === 'lobby' && old && old.phase !== 'lobby') k = 0;
  render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer); const me = pending = { id: random(8), tries: 0, a: a.a }, go = () => { if (me.tries++ > 9) { clearInterval(me.timer); if (pending === me) pending = null; return render(); } link.send('car', { ...a, pid, k: S?.n, id: me.id }); }; me.timer = setInterval(go, 1500); go();
}
const mine = () => !!S && S.phase !== 'lobby' && S.phase !== 'over' && S.turn === S.you.i;

// ---- The die on this phone ----
const FACE = { 1: [0, 0], 6: [180, 0], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }, SPOTS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const PLACE = { 1: 'rotateY(0deg)', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' };
const cube = el('button', { id: 'cube', type: 'button', ariaLabel: 'Hold to shake the die, let go to roll' }), box = el('span'); cube.append(box);
for (const n of [1, 2, 3, 4, 5, 6]) { const f = el('i', { className: n === 1 ? 'one' : '' }); f.style.transform = `${PLACE[n]} translateZ(calc(var(--s)*.5))`; for (const s of SPOTS[n]) { const e = el('em'); e.style.gridArea = `${Math.floor(s / 3) + 1}/${s % 3 + 1}`; f.append(e); } const under = el('i', { className: 'fill' }); under.style.transform = `${PLACE[n]} translateZ(calc(var(--s)*.485))`; box.append(under, f); }
let rx = -22, ry = 28, rz = 0, tx = null, ty = 0, vx = 0, vy = 0, power = 0, tumbling = false, then = 0;
const near = (from, to) => from + ((to - from) % 360 + 540) % 360 - 180;
const land = n => { tumbling = false; const [a, b] = FACE[n]; const nx = a, ny = b; tx = near(rx, nx) + Math.sign(vx || 1) * 360; ty = near(ry, ny) + Math.sign(vy || 1) * 360; };
const spinning = () => tumbling || (S?.phase === 'settle' && screen_ === 'play') || (mine() && S.rolling && S.phase === 'roll');
requestAnimationFrame(function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (now - then) / 1000); then = now; if (!cube.isConnected) return;
  if (spinning()) { const w = tumbling ? .5 + power : .9; vx = 720 * w; vy = 910 * w; rx += vx * dt; ry += vy * dt; rz = Math.sin(now / 90) * 14 * w; tx = null; box.style.translate = tumbling ? `${Math.sin(now / 41) * 16 * w}px ${Math.cos(now / 33) * 20 * w}px` : ''; }
  else { box.style.translate = ''; const q = 1 - Math.exp(-dt * 7); if (tx !== null) { rx += (tx - rx) * q; ry += (ty - ry) * q; rz += (0 - rz) * q; } }
  // tilted a little so it always looks solid
  box.style.transform = `rotateX(${tx === null ? 0 : -11}deg) rotateY(${tx === null ? 0 : 13}deg) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`;
});

// ---- Shaking ----
let motion = typeof DeviceMotionEvent === 'undefined' ? 'none' : typeof DeviceMotionEvent.requestPermission === 'function' ? 'ask' : 'listen', sent = false, streamed = 0, tried = false, holding = null;
const myRoll = () => mine() && S.phase === 'roll' && !sent;
const begin = () => { if (S?.phase === 'lobby') { tumbling = true; render(); return; } if (!myRoll()) return; tumbling = true; streamed = 0; buzz(30); render(); };
const keep = p => { power = p; if (!tumbling || S?.phase === 'lobby') return; if (!myRoll()) { tumbling = false; return; } const now = performance.now(); if (now - streamed > 150) { streamed = now; link.send('car', { a: 'shake', pid, k: S.n, w: +p.toFixed(2) }); if (Math.random() < p + .2) buzz(18); } };
const finish = () => { if (!tumbling) return; if (S?.phase === 'lobby') { tumbling = false; tried = true; land(1 + Math.floor(Math.random() * 6)); buzz(60); return render(); } if (myRoll()) { sent = true; send({ a: 'stop' }); } tumbling = false; render(); };
const shakes = shaker({ start: () => { if (!holding) begin(); }, power: p => { if (!holding) keep(p); }, stop: () => { if (!holding) finish(); } });
const feel = e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; if (motion !== 'on') { motion = 'on'; view = ''; render(); } shakes.feed(a.x, a.y, a.z, e.timeStamp || performance.now()); };
const listen = () => { addEventListener('devicemotion', feel); setTimeout(() => { if (motion === 'listen') { motion = 'none'; render(); } }, 2500); };
if (motion === 'listen') listen();
async function allow() {                          // iPhones only ask after a tap
  if (motion !== 'ask') return; try { const r = await DeviceMotionEvent.requestPermission(); if (r === 'granted') { motion = 'listen'; listen(); } else motion = 'no'; } catch { motion = 'ask'; } render();
}
const let_ = () => { if (!holding) return; clearInterval(holding); holding = null; finish(); };
cube.addEventListener('pointerdown', e => { if (holding || tumbling || !(S?.phase === 'lobby' || myRoll())) return; e.preventDefault(); try { cube.setPointerCapture(e.pointerId); } catch {} holding = setInterval(() => keep(.45 + Math.random() * .45), 60); begin(); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cube.addEventListener(t, let_);
cube.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !holding && (S?.phase === 'lobby' || myRoll())) { e.preventDefault(); holding = setInterval(() => keep(.6), 60); begin(); } }); cube.addEventListener('keyup', let_);
for (const t of ['touchmove', 'contextmenu', 'gesturestart']) document.addEventListener(t, e => { if (t !== 'touchmove' || e.target.closest?.('#cube,#path')) e.preventDefault(); }, { passive: false });

// ---- What to show ----
let view = '', k = 0;
const who = i => S.players[i].name, square = n => n ? String(n) : 'Start';
const hint = () => motion === 'on' ? 'Stop when you want it to settle.' : motion === 'no' ? 'Shaking is blocked on this phone, so hold the die and let go to roll.' : motion === 'none' ? 'This phone can’t sense shaking, so hold the die and let go to roll.' : motion === 'ask' ? 'Turn on shaking, or hold the die and let go to roll.' : 'Or hold the die and let go to roll.';
const can = () => motion === 'on' || motion === 'listen';
const askBtn = () => motion === 'ask' ? [btn('Turn on shaking', 'go', allow)] : [];
function render() {
  if (!S || !joining) return; const key = JSON.stringify([S.phase, S.turn, S.n, S.die, S.rolling, S.players, S.you, S.over, motion, tumbling, sent, tried, pending?.a]); if (key === view && (screen_ === 'play' || screen_ === 'lobby')) return; if (dragging && S.phase === 'move') return; view = key;
  if (S.phase === 'lobby') {
    screen_ = 'lobby'; app.className = ''; document.body.classList.remove('mine'); cube.className = 'small'; cube.disabled = false; const picks = el('div', { className: 'pick' }, ...Object.entries(LOOK).map(([p, [label, c]]) => { const o = S.players.findIndex(q => q.piece === p), me = o === S.you.i, b = btn('', '', () => { full(); allow(); if (!me) send({ a: 'pick', piece: p }); }); b.style.setProperty('--c', c); b.disabled = o >= 0 && !me; b.setAttribute('aria-pressed', me); b.append(pic(p), el('span', { textContent: label }), el('small', { textContent: me ? 'You' : o >= 0 ? who(o) : 'Free' })); return b; }));
    const test = tumbling ? 'Now stop.' : tried && motion === 'on' ? 'That works. You’re ready to play.' : can() ? 'Try a shake now, to test it.' : hint();
    return app.replaceChildren(el('h1', { textContent: 'Choose your piece' }), picks, el('div', { className: 'me' }, cube, el('p', { textContent: test })), ...askBtn(), el('p', { textContent: 'When everyone’s in, tap Start on the car screen.' }));
  }
  screen_ = 'play'; app.className = 'play'; cube.className = ''; const me = S.you, c = LOOK[me.piece][1], moving = S.phase === 'moving', at = moving && mine() ? S.steps[0] - 1 : me.at; app.style.setProperty('--c', c); document.body.style.setProperty('--c', c); document.body.classList.toggle('mine', mine() || S.over?.i === me.i);
  const top = el('div', { className: 'me' }, pic(me.piece), el('b', { textContent: me.name }), el('strong', { textContent: S.over ? square(me.at) : square(at) })), mid = el('div', { id: 'mid' }), foot = el('div', { className: 'stack' }), put = (t, p, ...x) => mid.append(el('h1', { textContent: t }), ...x, ...(p ? [el('p', { textContent: p })] : []));
  const down = () => S.ride === 'ladder' ? `Up the ladder to ${S.end}!` : S.ride === 'snake' ? `Snake! Down to ${S.end}` : `Down the slide to ${S.end}`; cube.disabled = !myRoll();
  if (S.over) put(S.over.i === me.i ? 'You win!' : S.over.i === null ? 'Game over' : `${who(S.over.i)} wins`, S.over.i === me.i ? 'First to the summit. Watch your rocket go.' : 'Tap Play again on the car screen for another game.', ...(S.over.i === null ? [] : [hero(S.over.i)]));
  else if (me.out) put('You’ve left this game', 'You can join the next one. Leave this page open.');
  else if (!mine()) put(moving && S.ride ? `${who(S.turn)} is going ${S.ride === 'ladder' ? 'up' : 'down'}` : `${who(S.turn)}’s turn`, nextUp(), hero(S.turn));
  else if (S.phase === 'roll' && !sent) { put(tumbling ? 'Keep shaking' : can() ? 'Shake your phone' : 'Your turn', tumbling ? holding ? 'Let go to roll.' : 'Stop when you want it to settle.' : hint(), cube); foot.append(...askBtn()); }
  else if (S.phase === 'roll' || S.phase === 'settle') put('Rolling', 'Watch the car screen.', cube);
  else if (S.phase === 'move') { cube.className = 'small'; put(`You rolled a ${S.die}`, 'Drag your piece to the end, or tap Go.', cube, path()); const b = btn(pending?.a === 'go' ? 'Going' : `Go to ${S.to}`, 'go', () => { if (pending?.a !== 'go') { send({ a: 'go' }); render(); } }); foot.append(b); }
  else put(S.ride ? down() : S.end === 100 ? 'The summit!' : `On to ${S.end}`, S.again ? 'You rolled a six, so you go again.' : 'Watch the car screen.');
  app.replaceChildren(top, mid, foot); if ($('#path')) place(k);
}
const hero = i => Object.assign(pic(S.players[i].piece), { className: 'hero' });
const nextUp = () => { const n = S.players.length; for (let d = 1; d <= n; d++) { const i = (S.turn + d) % n; if (!S.players[i].out) return i === S.you.i ? 'You’re next.' : `${who(i)} is next.`; } return ''; };
const full = () => { if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('portrait')).catch(() => {}); };

// ---- Dragging the piece along its path ----
let dragging = false;
const place = v => { const p = $('#path'); if (!p) return; k = v; const w = p.clientWidth / (S.die + 1), im = p.querySelector('img'); im.style.transform = `translate(${w * (v + .5) - im.clientWidth / 2}px,${dragging ? -10 : 0}px)`; };
// The same colours as the squares on the car screen: top, rock, number.
const TINT = [['#fcd07e', '#b97c43', '#6b3a0a'], ['#fcd07e', '#b97c43', '#6b3a0a'], ['#93cb33', '#7d4e29', '#133d12'], ['#74b72c', '#7d4e29', '#133d12'], ['#45a043', '#5f462c', '#0d330f'], ['#f7934a', '#a33f25', '#5a1c0a'], ['#ea7a3d', '#953723', '#4f1707'], ['#a68fe8', '#5d5085', '#2b1d61'], ['#8bc5f5', '#4675a8', '#1d3a6e'], ['#f3f8ff', '#6399cb', '#1d3a6e']];
const block = (n, end) => { const e = el('span', { textContent: n || '', className: end ? 'end' : '' }); const t = n === 100 ? ['#ffc531', '#c07a10', '#6b3a0a'] : TINT[Math.max(0, Math.floor((n - 1) / 10))]; ['--cap', '--rock', '--num'].forEach((k, i) => e.style.setProperty(k, t[i])); return e; };
function path() {
  const p = el('div', { id: 'path', className: 'free' }), from = S.players[S.you.i].at; p.style.setProperty('--n', S.die + 1); p.append(...[from, ...S.steps].map((n, i) => block(n, i === S.die)), pic(S.you.piece)); let x0 = 0, k0 = 0, at = 0;
  p.addEventListener('pointerdown', e => { if (pending?.a === 'go') return; e.preventDefault(); p.setPointerCapture(e.pointerId); dragging = true; p.classList.remove('free'); x0 = e.clientX; k0 = k; buzz(15); place(k); });
  p.addEventListener('pointermove', e => { if (!dragging) return; const old = Math.round(k); place(Math.max(0, Math.min(S.die, k0 + (e.clientX - x0) / (p.clientWidth / (S.die + 1))))); if (Math.round(k) !== old) buzz(12); const now = performance.now(); if (now - at > 100) { at = now; link.send('car', { a: 'drag', pid, k: S.n, d: +k.toFixed(2) }); } });
  for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, () => { if (!dragging) return; dragging = false; p.classList.add('free'); if (k > S.die - .45) { place(S.die); buzz(40); send({ a: 'go', carried: true }); } else { place(0); send({ a: 'back' }); } render(); }); return p;
}
addEventListener('resize', () => setTimeout(() => place(k), 60));
code.length === 8 ? name && store(tab, 'snakes-in') === code ? start() : askName() : askCode();
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__me = { get S() { return S; }, get motion() { return motion; } };      // for the tests
