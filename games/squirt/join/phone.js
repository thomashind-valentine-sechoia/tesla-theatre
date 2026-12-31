// A player's phone: the trunk, their secret letters, and their guess. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const COLORS = ['#f0483e', '#ffb81f', '#37b34a', '#8d5cf0'], DRAIN = 1 / 3, REFILL = 1 / 1.5;      // the same rates as engine.js
const $ = s => document.querySelector(s), door = $('#door'), game = $('#game'), stage = $('#stage');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn });
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8);
let code = clean(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, until = 0, pending = null, lock;

// ---- Joining ----
const drop = () => el('div', { className: 'drop', innerHTML: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 2c13 18 22 28 22 40a22 22 0 0 1-44 0C10 30 19 20 32 2z" fill="#5cc8f2"/><path d="M21 43a12 12 0 0 0 12 12" fill="none" stroke="#fff4dc" stroke-width="5" stroke-linecap="round"/></svg>' });
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; game.hidden = true; door.hidden = false; door.replaceChildren(drop(), ...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' });
  const form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); };
  say('code', 'Join Word Squirt', err, form);
}
function askName(err) {
  screen_ = ''; pid = read('squirt-pid-' + code); if (!pid) write('squirt-pid-' + code, pid = random(20));
  const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true });
  const form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true;
    if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().catch(() => {}); say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); start(); };
  say('name', 'What should we call you?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, ...extra });
async function start() { link?.close(); link = await connect('squirt' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } else letGo(); });

function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the list. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'This game is full', 'Four people are already playing. You’ll get in if someone drops out before the start.');
    screen_ = ''; return say('late', 'The game has started', m.seats.length ? 'Were you playing on another phone? Pick your name to carry on.' : 'You can join the next one. Leave this page open.', el('div', { id: 'seats' }, ...m.seats.map(s => btn(`I’m ${s.name}`, '', () => hi({ claim: s.i })))));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; until = performance.now() + (m.left ?? 0); awake();
  document.body.style.setProperty('--me', COLORS[m.you.i]);
  if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (m.phase === 'lobby') return say('in', `You’re in, ${m.you.name}`, 'Your elephant is on the car screen. The game begins when someone taps Start there.');
  if (screen_ !== 'game') { screen_ = 'game'; door.hidden = true; game.hidden = false; }
  if (!old || old.phase !== m.phase || old.round !== m.round) { moved(old); }
  render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer);
  const mine = pending = { id: random(8), tries: 0 }, go = () => { if (mine.tries++ > 12) { clearInterval(mine.timer); if (pending === mine) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: mine.id }); };
  mine.timer = setInterval(go, 1500); go();
}
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
function moved(old) {
  const p = S.phase; if (p === 'ready') { tank = 1; aim.x = 0; aim.y = 3; letGo(); }
  if ((p === 'bucket' || p === 'mice') && old?.phase === 'ready') buzz(80);
  if (p === 'won' && S.news.i === S.you.i) buzz([60, 60, 160]); if (p === 'steal' && S.thief === S.you.i) buzz([60, 60, 160]); if (S.you.out && old && !old.you.out) buzz(400);
  if (p !== 'guess' && p !== 'mice' && !(p === 'stole' || p === 'steal')) guessing = false; if (S.phase === 'over' || S.you.out) guessing = false;
  if (p === 'steal' && S.thief === S.you.i) guessing = false;
}

// ---- What to show ----
let guessing = false, typed = {}, sure = false, view = '';
const live = () => S && !S.you.out && (S.phase === 'bucket' || S.phase === 'mice' || S.phase === 'ready');
const free = () => S.slots.map((_, k) => k).filter(k => !(k in S.mine));
function render() {
  const me = S.you.i, n = S.slots.length, thief = S.phase === 'steal' && S.thief === me, out = S.you.out; const key = JSON.stringify([S.phase, S.round, S.slots, S.mine, S.news, S.passed, S.can, out, S.over, guessing, typed, sure, !!pending]); if (key === view) return; view = key;
  $('#who').replaceChildren(el('i'), el('b', { textContent: S.you.name }), ...(S.can && !guessing && (S.phase === 'mice') ? [btn('Guess', 'go', openGuess)] : []), ...(guessing && S.phase === 'mice' ? [btn('Back to squirting', '', () => { guessing = false; render(); })] : []));
  const mine = $('#mine'); mine.style.setProperty('--n', n); const next = free().find(k => !typed[k]);
  mine.replaceChildren(...S.slots.map((o, k) => {
    if (S.over) return el('div', { textContent: S.over.word[k] });
    if (k in S.mine) return el('div', { className: 'mine', textContent: S.mine[k] });
    if (guessing) { const d = el('div', { className: (typed[k] ? 'typed' : o === null ? 'none' : 'own') + (k === next ? ' at' : ''), textContent: typed[k] ?? '' }); if (o !== null) d.style.setProperty('--c', COLORS[o]); return d; }
    if (o === null) return el('div', { className: 'none', textContent: '?' });
    const d = thief && !pending ? btn('', 'own take', () => { send({ a: 'steal', slot: k }); render(); }) : el('div', { className: 'own' }); d.style.setProperty('--c', COLORS[o]); d.setAttribute('aria-label', `Letter ${k + 1}, held by ${S.players[o].name}`); return d;
  }));
  const kind = guessing ? 'keys' : live() ? 'play' : 'msg';
  if (kind === 'play') { if (!$('#play')) stage.replaceChildren(play); size(); return; }
  letGo(); stage.replaceChildren(kind === 'keys' ? keys() : message());
}
const who = i => i === S.you.i ? 'You' : S.players[i].name;
function message() {
  const m = el('div', { id: 'msg' }), add = (t, p, ...k) => { m.append(...k.filter(x => x.className === 'big'), el('h2', { textContent: t }), ...(p ? [el('p', { textContent: p })] : []), ...k.filter(x => x.className !== 'big')); return m; }, N = S.news, me = S.you.i, big = k => el('div', { className: 'big', textContent: S.mine[k] });
  if (S.over) return S.over.i === me ? add('You win!', S.over.how === 'guess' ? 'You guessed the word.' : 'You’re the last elephant standing.') : add(S.over.i === null ? 'Game over' : `${who(S.over.i)} wins`, 'The word is above. Tap Play again on the car screen for another game.');
  if (S.you.out) return add('You’re out', S.you.out === 'guess' ? 'That wasn’t the word. Watch the car screen to see who gets it.' : S.you.out === 'none' ? 'You have no letters left. Watch the car screen to see who gets it.' : 'You were taken out of the game.');
  if (S.phase === 'won') return N.i === me ? add(`Letter ${N.slot + 1} is yours`, 'Keep it hidden from the others.', big(N.slot)) : add(`${who(N.i)} won that one`, 'Get ready for the next bucket.');
  if (S.phase === 'steal') return S.thief === me ? add('Take a letter', pending ? 'Taking it.' : 'Tap one of the coloured letters above. Each colour is the player who holds it.') : add(`${who(S.thief)} won the hunt`, 'They’re choosing a letter to take.');
  if (S.phase === 'stole') return N.k === 'nobody' ? add('Not one mouse', 'Nobody takes a letter this time.') : N.i === me ? add(`Letter ${N.slot + 1} is yours`, `You took it from ${who(N.from)}.`, big(N.slot)) : N.from === me ? add('You lost a letter', `${who(N.i)} took letter ${N.slot + 1}. Remember what it was.`) : add(`${who(N.i)} took a letter`, `It came from ${who(N.from)}.`);
  if (S.passed) return add('Mouse hunt next', 'Waiting for the others.');
  return add('Know the word?', 'Get it right and you win. Get it wrong and you’re out.', el('div', { className: 'acts' }, btn('Keep playing', 'go', () => { send({ a: 'pass' }); S.passed = true; render(); }), btn('Guess the word', '', openGuess)));
}
function openGuess() { guessing = true; sure = false; for (const k of Object.keys(typed)) if (k in S.mine) delete typed[k]; if (S.phase === 'guess') send({ a: 'typing' }); render(); }
function keys() {
  const k = el('div', { id: 'keys' }), blanks = free(), full = blanks.every(i => typed[i]), text = S.slots.map((_, i) => S.mine[i] ?? typed[i] ?? '').join('');
  if (sure && full) { k.style.alignContent = 'center'; const m = el('div', { id: 'msg' }); m.append(el('h2', { textContent: `Is it ${text}?` }), el('p', { textContent: 'If it’s wrong, you’re out of the game.' }), el('div', { className: 'acts' }, btn(pending ? 'Sending' : 'Yes, guess it', 'go', () => { if (pending) return; send({ a: 'guess', word: text }); render(); }), btn('Go back', '', () => { sure = false; render(); }))); return m; }
  const put = l => { const i = blanks.find(i => !typed[i]); if (i !== undefined) typed[i] = l; render(); }, back = () => { const i = blanks.filter(i => typed[i]).at(-1); if (i !== undefined) delete typed[i]; render(); };
  k.append(el('p', { textContent: 'Your letters are already in place. Fill in the rest.' }));
  ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].forEach((r, i) => { const row = el('div', { className: 'kr' }, ...[...r].map(l => btn(l, '', () => put(l)))); if (i === 2) { const b = btn('⌫', 'wide', back); b.setAttribute('aria-label', 'Delete'); row.append(b); } k.append(row); });
  const done = btn(full ? `Guess ${text}` : 'Fill every gap', 'go', () => { sure = true; render(); }); done.disabled = !full;
  k.append(el('div', { className: 'row' }, btn('Cancel', '', () => { guessing = false; render(); }), done)); return k;
}

// ---- The trunk: hold to squirt, drag to aim, hold Refill to suck up water ----
let tank = 1, firing = null, sucking = null, last = { x: 0, y: 0 }, count = Date.now() % 1e9, sentAt = 0, sentKey = '', dry = false; const aim = { x: 0, y: 3 };
const pad = el('div', { id: 'pad', role: 'application', ariaLabel: 'Hold to squirt, drag to aim' }), cv = el('canvas'), hint = el('p'), refill = btn('Hold to refill', '', null); refill.id = 'refill'; pad.append(cv, hint);
const play = el('div', { id: 'play' }, pad, refill), k2 = cv.getContext('2d'); let cw = 0, ch = 0;
const size = () => { const r = pad.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); if (r.width) { cw = r.width; ch = r.height; cv.width = cw * d; cv.height = ch * d; k2.setTransform(d, 0, 0, d, 0, 0); } }; addEventListener('resize', () => setTimeout(size, 60));
const letGo = () => { firing = sucking = null; refill.classList.remove('on'); };
const can = () => S && !S.you.out && !guessing && (S.phase === 'bucket' || S.phase === 'mice');
const grab = (e, t) => { try { t.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); };
pad.addEventListener('pointerdown', e => { if (firing !== null) return; grab(e, pad); firing = e.pointerId; last = { x: e.clientX, y: e.clientY }; dry = false; });
pad.addEventListener('pointermove', e => { if (e.pointerId !== firing) return; aim.x = Math.max(-8, Math.min(8, aim.x + (e.clientX - last.x) / Math.min(cw, 460) * 19)); aim.y = Math.max(0, Math.min(6, aim.y - (e.clientY - last.y) / Math.min(ch, 460) * 10)); last = { x: e.clientX, y: e.clientY }; });
for (const t of ['pointerup', 'pointercancel']) { pad.addEventListener(t, e => { if (e.pointerId === firing) firing = null; }); refill.addEventListener(t, e => { if (e.pointerId === sucking) { sucking = null; refill.classList.remove('on'); } }); }
refill.addEventListener('pointerdown', e => { if (sucking !== null) return; grab(e, refill); sucking = e.pointerId; refill.classList.add('on'); buzz(20); });
for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) play.addEventListener(t, e => e.preventDefault(), { passive: false });

let then = 0;
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.1, (now - then) / 1000); then = now; if (!S || screen_ !== 'game' || S.you.out) return;
  const on = can(), r = on && sucking !== null, f = on && !r && firing !== null && tank > 0;
  if (r) tank = Math.min(1, tank + dt * REFILL); if (f) { tank = Math.max(0, tank - dt * DRAIN); if (!tank) { dry = true; buzz([30, 40, 30]); } }
  if (on) {                                       // about 12 messages a second while something is happening
    const m = { x: +aim.x.toFixed(2), y: +aim.y.toFixed(2), f: f ? 1 : 0, r: r ? 1 : 0, w: +tank.toFixed(2) }, state = `${m.f}${m.r}`, key = state + m.x + m.y, gap = now - sentAt;
    if (state !== sentKey.slice(0, 2) || (key !== sentKey && gap > 80) || (f || r ? gap > 240 : gap > 2500)) { sentKey = key; sentAt = now; link?.send('car', { a: 'j', pid, n: ++count, ...m }); }
  }
  if (!play.isConnected) return; if (!cw) size();
  refill.classList.toggle('need', on && tank < .25 && !r); const t = S.phase === 'ready' ? S.next === 'mice' ? 'Mouse hunt! Get ready' : `Letter ${S.round + 1}. Get ready` : on && !tank ? 'Empty! Hold refill' : r ? '' : on && firing === null ? 'Hold here to squirt, drag to aim' : ''; if (hint.textContent !== t) hint.textContent = t;
  paint(now / 1000, f, r);
}
function paint(t, f, r) {
  k2.clearRect(0, 0, cw, ch); const top = ch * (1 - tank * .94), choppy = f || r ? 9 : 4;
  for (const [c, o, s] of [['#2a86b4', 0, 1], ['#3fb0e2', 2, 1.4]]) { k2.fillStyle = c; k2.beginPath(); k2.moveTo(0, ch); for (let x = 0; x <= cw + 8; x += 8) k2.lineTo(x, top + (o ? 10 : 0) + Math.sin(x / 46 * s + t * 3.4 * s + o) * choppy * Math.min(1, tank * 6)); k2.lineTo(cw, ch); k2.fill(); }
  if (r) { k2.fillStyle = '#ffffff80'; for (let i = 0; i < 16; i++) { const y = ch - ((t * 260 + i * 97) % Math.max(1, ch - top)); k2.beginPath(); k2.arc((i * 71 + Math.sin(t * 4 + i) * 12) % cw, y, 3 + i % 5, 0, 7); k2.fill(); } }
  if (firing !== null) { const b = pad.getBoundingClientRect(), x = last.x - b.left, y = last.y - b.top; k2.lineWidth = 5; for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; k2.strokeStyle = `rgba(255,255,255,${(f ? .75 : .2) * (1 - q)})`; k2.beginPath(); k2.arc(x, y, 34 + q * 60, 0, 7); k2.stroke(); } k2.fillStyle = f ? '#fff' : '#ffffff55'; k2.beginPath(); k2.arc(x, y, 30, 0, 7); k2.fill(); }
}
requestAnimationFrame(tick);
code.length === 8 ? askName() : askCode();
if (location.hostname === 'localhost') window.__me = () => ({ ...aim, tank });      // for the tests
