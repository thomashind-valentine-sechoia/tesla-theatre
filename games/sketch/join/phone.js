// A player's phone: the pad they sketch on, or the box they guess in. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { Sheet, INKS, SIZES, W, H } from '../ink.js';
import { Sender } from '../link.js';
import { LEVELS } from '../words.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), door = $('#door'), game = $('#game');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn });
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const letters = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let wide = W;                                     // how wide the main screen's pad is. An older page left open there has a narrower one.
let code = letters(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, until = 0, lock;

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; view = ''; game.hidden = true; door.hidden = false; door.replaceChildren(el('img', { src: '../icon.svg', alt: '' }), ...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' });
  const form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = letters(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); };
  say('code', 'Join Sketch and guess', err, form);
}
function askName(err) {
  screen_ = ''; pid = read('sketch-pid-' + code); if (!pid) write('sketch-pid-' + code, pid = random(20));
  const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true });
  const form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true;
    if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().catch(() => {}); say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); start(); };
  say('name', 'What should we call you?', err, form);
}
const hi = () => link?.send('car', { a: 'hi', pid, name });
async function start() { link?.close(); link = await connect('sketch' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } else lift(); });

function hear(m) {
  if (m.t === 'no') { S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the list. Join again if that was a mistake.'); } return say('full', 'This game is full', 'Six people are already playing. You’ll get in if someone leaves.'); }
  heard = Date.now(); $('#lost').hidden = true;
  if (m.t === 'got') { if (sender && m.turn === inkTurn) sender.heard(m.n, m.gap, performance.now()); return; }
  if (m.t === 'ans') { const a = asks.get(m.id); if (a) { clearInterval(a); asks.delete(m.id); answered(m); } return; }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; const old = S; S = m; wide = m.pad > 0 ? m.pad : 1200; until = performance.now() + (m.left ?? 0); awake(); document.body.style.setProperty('--me', m.you.c);
  if (old?.turn !== m.turn) { feedback = null; tried = []; asks.forEach(clearInterval); asks.clear(); }
  if (m.mine && old?.phase !== m.phase && (m.phase === 'pick' || m.phase === 'draw')) buzz(m.phase === 'pick' ? [80, 60, 80] : 60);
  if (m.phase === 'lobby') return say('in', `You’re in, ${m.you.name}`, `Watch the car screen. The game begins when someone taps Start there.${wide < W ? ' Refresh that screen first to get a wider pad.' : ''}`);
  if (screen_ !== 'game') { screen_ = 'game'; door.hidden = true; game.hidden = false; }
  if (m.mine && m.phase === 'draw') { if (inkTurn !== m.turn) openInk(m); if (sender.got > m.ink) sender.heard(m.ink, true, performance.now()); } else if (m.phase !== 'draw' && drawing) lift();
  render();
}
const asks = new Map();                           // things we've asked the car and are still waiting to hear about
function ask(a) { const id = random(10); let n = 0; const go = () => { if (n++ > 15) { clearInterval(asks.get(id)); asks.delete(id); return; } link.send('car', { ...a, id, pid, turn: S.turn }); }; asks.set(id, setInterval(go, 1300)); go(); }
let feedback = null, tried = [];
function answered(m) {
  if (m.k === 'right') { buzz([60, 50, 160]); return; }                 // the next message from the car changes the screen
  if (m.k === 'wrong') { tried.unshift(m.text); feedback = { k: 'wrong', text: 'Not that' }; buzz(40); }
  if (m.k === 'close') { feedback = { k: 'close', text: `So close! Check “${m.text}”` }; buzz([30, 40, 30]); }
  const f = $('#fb'); if (f && feedback) { f.textContent = feedback.text; f.className = feedback.k; void f.offsetWidth; f.classList.add('shake'); $('#tried').replaceChildren(...tried.slice(0, 12).map(t => el('span', { textContent: t }))); }
}

// ---- What to show ----
let view = '';
const who = () => el('div', { id: 'who' }, el('i'), el('b', { textContent: S.you.name }), el('span', { className: 't', textContent: S.you.score }));
const msg = (title, text, ...kids) => { game.replaceChildren(el('div', { id: 'msg' }, el('h2', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids)); };
const slots = mask => { const d = el('div', { className: 'slots' }); d.style.setProperty('--n', [...mask].reduce((n, c) => n + (c === ' ' ? .44 : .88), .3)); [...mask].forEach(c => d.append(el('i', { className: c === ' ' ? 'gap' : '', textContent: c === '_' || c === ' ' ? '' : c }))); return d; };
function render() {
  const m = S, kind = m.phase === 'draw' ? m.mine ? 'draw' : m.got ? 'got' : 'guess' : m.phase, key = JSON.stringify([kind, m.turn, m.mine, m.choices, m.paused, kind === 'guess' ? 0 : [m.solved, m.you.score, m.rank]]);
  if (kind === 'guess' && $('#guess') && view === key) { if ($('#guess').mask !== m.mask) { $('#guess').mask = m.mask; $('#guess .slots').replaceWith(slots(m.mask)); } return; }   // leave the keyboard alone
  if (view === key) return; if (kind === 'draw' && $('#draw') && !m.paused) { view = key; tip(); return; } view = key;
  if (m.paused) return msg('Paused', 'The game is waiting on the car screen.');
  if (kind === 'draw') return drawView();
  if (kind === 'guess') return guessView();
  if (kind === 'pick') return m.mine ? pickView() : msg(m.car ? 'The car is thinking' : `${m.by} is choosing`, 'Watch the car screen, and get ready to guess.');
  if (kind === 'ready') return m.mine ? msg('Get ready to sketch', `Turn your phone sideways and sketch “${m.word}”. No letters or numbers!`) : msg('Get ready to guess', 'First to get it wins the most points.');
  if (kind === 'got') return msg(`You got it! +${m.got}`, `It’s ${m.word}. Keep it to yourself.`);
  if (kind === 'show') return msg(m.mine ? m.solved ? `+${m.earned} for your sketch` : 'Nobody got it' : m.got ? `+${m.got}` : 'So near', m.mine ? m.solved ? `${m.solved} of ${m.of} guessed it.` : 'You get to try again with a new word next time.' : `It was ${m.word}.`);
  if (kind === 'over') { const place = m.rank.findIndex(r => r.score === m.you.score); return msg(m.rank.length < 2 ? `${m.you.score} points!` : m.rank.filter(r => r.score === m.you.score).length > 1 && !place ? 'It’s a draw!' : place ? `You came ${['', 'second', 'third', 'fourth', 'fifth', 'sixth'][place]}` : 'You win!', 'See all the sketches on the car screen.', ...(m.rank.length > 1 ? [el('div', { className: 'rank' }, ...m.rank.map(r => el('div', { className: r.me ? 'me' : '' }, el('span', { textContent: r.name }), String(r.score))))] : [])); }
}
function pickView() {
  let sent = false;
  msg('Pick a word to sketch', 'Harder words are worth more.', el('div', { className: 'acts' }, ...(S.choices ?? []).map((c, k) => { const l = LEVELS[c.level], b = btn('', '', () => { if (sent) return; sent = true; b.style.background = '#ffd95c'; ask({ a: 'pick', k }); }); b.append(el('span', { textContent: c.word }), el('small', { textContent: l.times === 1 ? l.name : `${l.name}, ${l.times === 2 ? 'double' : '1½ times'} points` })); return b; })));
}
function guessView() {
  const input = el('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: false, maxLength: 30, placeholder: 'Your guess', enterKeyHint: 'send', ariaLabel: 'Your guess' }); input.setAttribute('autocorrect', 'off');
  const go = el('button', { className: 'go', textContent: 'Guess' }); go.addEventListener('pointerdown', e => e.preventDefault());       // keeps the keyboard open
  const form = el('form', {}, input, go); form.onsubmit = e => { e.preventDefault(); const text = input.value.trim(); if (!text) return; ask({ a: 'guess', text }); input.value = ''; const f = $('#fb'); f.className = ''; f.textContent = ''; input.focus(); };
  const g = el('div', { id: 'guess' }, who(), el('div', { className: 'card' }, el('p', { textContent: S.car ? 'What’s the car sketching?' : `What’s ${S.by} sketching?` }), slots(S.mask)), form, el('div', { id: 'fb', role: 'status', className: feedback?.k ?? '', textContent: feedback?.text ?? '' }), el('div', { id: 'tried' }, ...tried.slice(0, 12).map(t => el('span', { textContent: t }))));
  g.mask = S.mask; game.replaceChildren(g); input.focus();
}

// ---- Sketching ----
let sheet = null, sender = null, inkTurn = '', drawing = null, ink = 1, size = 1, filling = false;
const canvas = el('canvas'), pad = el('div', { id: 'sheet', role: 'application', ariaLabel: 'Sketch here' }, canvas);
function openInk(m) {
  inkTurn = m.turn; sheet = new Sheet(Math.min(1.4, Math.max(.7, Math.max(innerWidth, innerHeight) * Math.min(3, devicePixelRatio) / wide)), canvas, wide); document.body.style.setProperty('--wide', wide / H); let chunks = []; ink = 1; size = 1; filling = false;
  try { const s = JSON.parse(read('sketch-ink')); if (s?.turn === m.turn) chunks = s.chunks; } catch {}         // the page was reloaded part way through
  chunks.flat().forEach(e => sheet.apply(e)); if (chunks.length) sheet.apply(['u']);
  const turn = m.turn; sender = new Sender(b => link.send('car', { a: 'ink', pid, turn, ...b }), chunks); sender.got = Math.min(m.ink, chunks.length); if (chunks.length) add(['u']);
}
const keep = () => write('sketch-ink', JSON.stringify({ turn: inkTurn, chunks: [...sender.chunks, ...(sender.wait.length ? [sender.wait] : [])] }));
const add = ev => { sheet.apply(ev); sender.add(ev); };
const can = () => S?.mine && S.phase === 'draw' && !S.paused;
const turned = () => innerHeight > innerWidth;      // the phone is upright, so the pad is drawn on its side for them
const fit = () => $('#draw')?.classList.toggle('sideways', turned()); addEventListener('resize', fit);
const at = e => {
  const r = pad.getBoundingClientRect(), side = $('#draw').classList.contains('sideways'), x = side ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width, y = side ? (r.right - e.clientX) / r.width : (e.clientY - r.top) / r.height;
  return [Math.round(Math.max(-150, Math.min(wide + 150, x * wide))), Math.round(Math.max(-150, Math.min(H + 150, y * H)))];
};
let spot = [0, 0];
function lift() { if (drawing === null) return; drawing = null; $('#draw')?.classList.remove('busy'); if (sender) { add(['u']); keep(); } }
pad.addEventListener('pointerdown', e => {
  e.preventDefault(); if (drawing !== null || !can()) return; const p = at(e); menu(false);
  if (filling) { if (p[0] >= 0 && p[1] >= 0 && p[0] < wide && p[1] < H) { add(['f', ink || 1, ...p]); keep(); tip(); } return; }
  try { pad.setPointerCapture(e.pointerId); } catch {} drawing = e.pointerId; spot = p; $('#draw').classList.add('busy'); add(['d', ink, size, ...p]); tip();
});
pad.addEventListener('pointermove', e => {
  if (e.pointerId !== drawing) return; if (!can()) return lift();
  const all = e.getCoalescedEvents?.() ?? [], ev = ['m']; for (const c of all.length ? all : [e]) { const p = at(c); if (Math.hypot(p[0] - spot[0], p[1] - spot[1]) >= 4) { ev.push(...p); spot = p; } } if (ev.length > 1) add(ev);
});
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (e.pointerId === drawing) lift(); });
for (const t of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart']) pad.addEventListener(t, e => e.preventDefault(), { passive: false });
const tip = () => { const t = $('#job small'); if (t) t.textContent = S.solved ? `${S.solved} of ${S.of} got it` : ''; };
let menu = () => {};                              // opens or closes the colours and pens
const ICONS = { undo: '<path d="M10 7L4 13l6 6"/><path d="M4 13h14a8 8 0 0 1 0 16h-4"/>' };
const icon = (name, label, fn) => { const b = btn('', '', fn); b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[name]}</svg>`; b.setAttribute('aria-label', label); return b; };
function drawView() {
  const box = el('div', { id: 'menu', hidden: true }), now = el('i', { id: 'now' }), open = btn('', '', () => menu(box.hidden)), inks = [], sizes = []; open.append(now); open.setAttribute('aria-label', 'Colours and pens');
  const quick = el('div', { id: 'quick' }, icon('undo', 'Undo', () => { if (sheet.ops.length) act(['z']); }), open);
  const mark = () => { inks.forEach((b, i) => b.setAttribute('aria-pressed', ink === i + 1)); sizes.forEach((b, i) => b.setAttribute('aria-pressed', !filling && size === i)); rub.setAttribute('aria-pressed', ink === 0); fill.setAttribute('aria-pressed', filling); now.style.setProperty('--c', INKS[ink]); now.style.borderRadius = filling ? '8px' : ''; };
  const names = ['Black', 'Grey', 'Brown', 'Red', 'Orange', 'Yellow', 'Light green', 'Green', 'Light blue', 'Blue', 'Purple', 'Pink'];
  INKS.slice(1).forEach((c, i) => { const b = btn('', 'ink', () => { ink = i + 1; mark(); }); b.style.setProperty('--c', c); b.setAttribute('aria-label', names[i]); inks.push(b); });
  SIZES.forEach((s, i) => { const b = btn('', 'size', () => { size = i; filling = false; mark(); }); b.style.setProperty('--d', [6, 11, 19, 31][i] + 'px'); b.setAttribute('aria-label', ['Thin', 'Medium', 'Thick', 'Very thick'][i] + ' pen'); sizes.push(b); });
  let before = 1; const act = ev => { if (!can()) return; lift(); add(ev); keep(); };
  const rub = btn('Rubber', '', () => { if (ink) { before = ink; ink = 0; filling = false; } else ink = before; mark(); }), fill = btn('Fill', '', () => { filling = !filling; if (filling && !ink) ink = before; mark(); });
  const clear = btn('Clear', '', () => { if (!sheet.empty) act(['c']); menu(false); });
  box.append(el('div', {}, ...inks.slice(0, 4)), el('div', {}, ...inks.slice(4, 8)), el('div', {}, ...inks.slice(8)), el('div', {}, ...sizes), el('div', {}, rub, fill, clear, btn('Done', '', () => menu(false))));
  menu = show => { box.hidden = !show; quick.hidden = show; };
  game.replaceChildren(el('div', { id: 'draw' }, el('div', { id: 'area' }, pad, el('div', { id: 'job' }, el('b', { textContent: S.word }), el('span'), el('small')), quick, box))); mark(); tip(); fit();
}
function tick(now) {
  requestAnimationFrame(tick); if (sender && S?.mine && S.phase === 'draw') sender.tick(now);
  const t = $('#job span'); if (t && !S.paused) { const n = String(Math.max(0, Math.ceil((until - now) / 1000))); if (t.textContent !== n) { t.textContent = n; t.className = n <= 10 ? 'hot' : ''; if (n <= 5 && n > 0) buzz(30); } }
}
requestAnimationFrame(tick);
code.length === 8 ? askName() : askCode();
if (location.hostname === 'localhost') window.__me = () => ({ S, sheet, sender });      // for the tests
