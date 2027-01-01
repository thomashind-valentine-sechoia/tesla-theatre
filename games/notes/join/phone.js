// A player's phone. It listens to one singer, works out the note, and sends just that. The car screen decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { caller } from '../../race/direct.js';
import { SEATS as COLORS, MODES, LEVELS, comfy } from '../engine.js';
import { NAMES } from '../songs.js';
import { listen, steady, midi } from '../voice.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), app = $('#app'), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn });
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } }, clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), buzz = p => { try { navigator.vibrate?.(p); } catch {} }, middle = a => [...a].sort((x, y) => x - y)[a.length >> 1];
let code = clean(location.hash.slice(1)), pid, name = store('amp-name') || '', link, heard = 0, at = '', joining = false, seq = 0, S = null, pending = null, lock, view = '', mine = null, mic = null, cal = null, silent = 0;
try { const v = JSON.parse(store('notes-voice')); if (v && [v.low, v.high, v.loud].every(Number.isFinite)) mine = v; } catch {}
const ear = steady(), EASE = { 'Only close up': 2, Normal: 1, 'Quiet voice': .45 }; let ease = store('notes-ease'); if (!EASE[ease]) ease = 'Normal';
const tuned = () => { if (mine) ear.voice = mine.loud; ear.ease = EASE[ease]; }; tuned();

// ---- Joining ----
const screen_ = (id, ...kids) => { at = id; view = ''; app.className = ''; app.replaceChildren(...kids); app.scrollTop = 0; }, h1 = t => el('h1', { textContent: t }), p = t => el('p', { textContent: t });
function askCode(err) {
  const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' }), form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); }; screen_('code', h1('Join Hole Notes'), ...(err ? [p(err)] : []), form);
}
function askName(err) {
  const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true }), form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; store('amp-name', name); input.blur(); start(); }; screen_('name', h1('What should we call you?'), ...(err ? [p(err)] : []), form);
}
const hi = () => link?.send('car', { a: 'hi', pid, name, ...(mine && mic ? { key: comfy(mine.low, mine.high) } : {}) }), line = caller(m => link?.send('car', { a: 'rtc', pid, ...m }));
async function start() {
  pid = store('notes-pid-' + code); if (!pid) store('notes-pid-' + code, pid = random(20)); joining = true; screen_('wait', h1('Looking for the car'), p('This usually takes a few seconds. Keep the game open on the car screen.'));
  link?.close(); link = await connect('notes' + code, pid, hear, up => up && hi());
}
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; mic?.wake(); if (joining) { hi(); if (S && !line.open) line.dial(); awake(); } });
addEventListener('pointerdown', () => mic?.wake());
function hear(m) {
  if (m.t === 'rtc') return line.answer(m);
  if (m.t === 'no') { S = null; line.close(); if (m.why === 'removed') { joining = false; link.close(); link = null; return askName('You were taken off the list. Join again if that was a mistake.'); } return screen_('full', h1('This game is full'), p('Four people are already playing. You’ll get in if someone drops out.')); }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; if (!old) line.dial(); awake(); if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  const a = S.run, b = old?.run; if (a && b) { if (a.hits > b.hits) buzz(25); else if (a.total > b.total) buzz([90, 40, 90]); } document.body.style.setProperty('--c', COLORS[S.you.seat]); render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer); const me = pending = { id: random(8), tries: 0, ...a }, go = () => { if (me.tries++ > 9) { clearInterval(me.timer); if (pending === me) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: me.id }); }; me.timer = setInterval(go, 1500); go();
}

// ---- The microphone ----
const NO = { NotAllowedError: ['The microphone is blocked', 'Allow the microphone for this page in your browser’s settings, then try again. On an iPhone, tap the button beside the address, then Website Settings. If you opened this inside another app, open it in Safari or Chrome instead.'], NotFoundError: ['No microphone found', 'This device doesn’t seem to have a microphone.'], NoMic: ['This browser can’t use the microphone', 'Open this page in Safari or Chrome instead.'] };
async function open() {
  screen_('asking', h1('Say yes to the microphone'), p('Your phone is asking if this page can listen.')); mic?.stop(); mic = null; silent = 0;
  try { mic = await listen(reading); } catch (e) { const [t, x] = NO[e.name] ?? ['The microphone didn’t start', 'Close anything else that’s using it, such as a call, then try again.']; return screen_('nomic', h1(t), p(x), btn('Try again', 'go', open)); }
  if (mine) { at = ''; hi(); render(); } else calibrate();
}
const askMic = () => screen_('mic', h1(`Hi ${S.you.name}, this one needs your voice`), p('Your phone is your microphone. It works out the note and sends only that, so your voice never leaves the phone.'), btn('Turn on the microphone', 'go', open));

// ---- Learning someone's range, once ----
function calibrate() { cal = { step: 'hush', got: [], room: [], since: Date.now() }; draw(); }
const ASK = { hush: ['Shh…', 'Listening to the room for a second.'], low: ['Sing a low “aah”', 'As low as is comfortable. Hold it until the ring fills.'], high: ['Now a high “aah”', 'As high as is comfortable. Hold it until the ring fills.'] };
function draw(hint) { const [t, x] = ASK[cal.step], dial = el('div', { className: 'dial' }, el('div', {}, el('i'))); cal.dial = dial; cal.hint = p(hint || x); screen_('cal', h1(t), cal.hint, dial, ...(cal.step === 'high' ? [btn('That’s as high as I go', 'plain', () => done(Math.max(cal.top ?? 0, cal.low + 7)))] : []), p('Hold your phone near your mouth, like a microphone.')); }
function learn({ loud, hz, clear }) {
  if (cal.step === 'hush') { cal.room.push(loud); cal.dial.style.setProperty('--k', cal.room.length / 30); if (cal.room.length < 30) return; ear.room = Math.min(.03, middle(cal.room)); cal.step = 'low'; cal.got = []; return draw(); }
  const ok = hz && clear > .85 && loud > Math.max(.004, ear.room * 2.5), m = ok ? midi(hz) : null; cal.dial.style.setProperty('--l', ok ? Math.min(1, loud * 8) : 0);
  if (!ok) { cal.miss = (cal.miss || 0) + 1; if (cal.miss > 8) cal.got = []; if (cal.miss > 200 && cal.hint) { cal.hint.textContent = 'I can’t hear you yet. Get closer to your phone and sing out.'; cal.miss = 9; } }
  else {
    cal.miss = 0; if (cal.step === 'high' && m < cal.low + 5) { cal.hint.textContent = 'A bit higher than that!'; cal.got = []; cal.top = Math.max(cal.top ?? 0, m); } else { if (cal.got.length && Math.abs(m - middle(cal.got.map(g => g[0]))) > 1.5) cal.got = []; cal.got.push([m, loud]); }
  }
  const need = 28; cal.dial.style.setProperty('--k', Math.min(1, cal.got.length / need)); if (cal.got.length < need) return; const note = middle(cal.got.map(g => g[0])), vol = middle(cal.got.map(g => g[1])); buzz(40);
  if (cal.step === 'low') { cal.low = note; cal.loud = vol; cal.step = 'high'; cal.got = []; return draw(); } cal.loud = Math.min(cal.loud, vol); done(note);
}
function done(high) { mine = { low: cal.low, high, loud: cal.loud }; cal = null; store('notes-voice', JSON.stringify(mine)); tuned(); at = ''; hi(); render(); }

// ---- Singing: about 30 readings a second by the quick road, fewer by the slow one ----
const me = random(6); let n = 0, sentAt = 0, live = null, height = 0, wasNote = null;
function reading(r) {
  if (!r) { if (++silent > 60 && S && !cal && at !== 'muted') { screen_('muted', h1('The microphone has stopped'), p('A call, or locking your phone, can do that.'), btn('Turn it back on', 'go', open)); } return; } silent = 0;
  if (cal) return at === 'cal' && learn(r); if (!S || !mine) return;
  if (r.clear < .5) ear.room += (Math.min(r.loud, mine.loud * .25) - ear.room) * .015;      // keeps up with road noise and the fan
  const m = ear.take(r), l = m === null ? 0 : Math.max(.15, Math.min(1, r.loud / mine.loud / 1.4)), now = performance.now(), quick = line.open; if (S.phase !== 'over' && S.phase !== 'wait' && !S.paused && now - sentAt > (quick ? 28 : (m === null) !== (wasNote === null) ? 60 : 130)) {
    sentAt = now; wasNote = m; const x = { a: 'v', e: me, q: ++n, m: m === null ? null : Math.round(m * 100) / 100, l: Math.round(l * 100) / 100 }; if (quick) line.send(x); else link?.send('car', { ...x, pid }); }
  const low = comfy(mine.low, mine.high) - 7, want = m === null ? 0 : Math.max(0, Math.min(1, (m - low) / 14)); height += (want - height) * (m === null ? .12 : .4); if (live?.isConnected) { const b = live.firstElementChild, t = live.clientHeight - b.offsetHeight; b.style.transform = `translateY(${(-height * t).toFixed(1)}px)`; b.style.setProperty('--l', l); }
}
setInterval(() => { if (mic?.dead && S && !cal && at !== 'muted' && at !== 'asking') reading(null), silent += 30; }, 1000);
const track = text => live = el('div', { className: 'track', ariaHidden: 'true' }, el('i', {}, el('b')), el('span', { textContent: text }));

// ---- What to show ----
function chooser(k, label, all) { const s = el('select', { onchange: () => { S.set[k] = s.value; send({ a: 'set', k, v: s.value }); } }, ...Object.entries(all).map(([v, t]) => el('option', { value: v, textContent: t, selected: S.set[k] === v }))); return el('label', {}, label, s); }
function render() {
  if (!S || !joining || cal || ['asking', 'nomic', 'muted'].includes(at)) return; if (!mic) { if (at !== 'mic') askMic(); return; } if (!mine) return calibrate();
  const r = S.run, key = JSON.stringify([S.phase, S.you, S.phase === 'lobby' || S.phase === 'over' ? [S.set, S.count] : 0, S.phase === 'over' ? r : 0, r?.out, pending?.a === 'go', ease]), going = S.phase === 'ready' || S.phase === 'run'; if (key !== view && !(at === 'menu' && document.activeElement?.tagName === 'SELECT' && !going)) build(r, going, key); if (going && !r.out) live_(r);
}
let bits = null;
function live_(r) { const turn = r.mode === 'turns' && !r.word; bits.word.textContent = S.phase === 'ready' ? 'Get ready' : r.word ? r.word.replace(/-$/, '') : turn ? 'Rest' : ''; bits.hint.textContent = S.paused ? 'Paused' : r.streak >= 8 ? 'Triple points!' : r.streak >= 4 ? 'Double points!' : 'Watch the car screen'; bits.score.textContent = r.score; }
function build(r, going, key) {
  const go = t => btn(pending?.a === 'go' ? 'Starting' : t, 'go', () => { if (pending?.a !== 'go') { send({ a: 'go' }); render(); } });
  const options = () => [...(S.count > 1 ? [chooser('mode', 'Kind of game', MODES)] : []), chooser('song', 'Song', NAMES), chooser('level', 'Difficulty', LEVELS)];
  const voice = () => { const s = el('select', { onchange: () => { ease = s.value; store('notes-ease', ease); tuned(); } }, ...Object.keys(EASE).map(t => el('option', { textContent: t, selected: t === ease }))); return [el('label', {}, 'Listen for', s), btn('Set my range again', 'plain', calibrate)]; };
  if (S.phase === 'wait') { screen_('menu', h1('You’re in the next game'), p(`You’ve got a seat, ${S.you.name}. Watch the car screen until this one ends.`)); view = key; return; }
  if (going && !r.out) { bits = { word: el('b'), hint: el('span'), score: el('b') }; screen_('play', el('div', { className: 'say' }, bits.word, bits.hint), track(''), el('div', { className: 'sum' }, S.you.name, bits.score)); app.className = 'play'; view = key; return; }
  if (going) { screen_('menu', h1('You’re out of lives'), p(`You got ${r.score} points. Cheer on the others.`)); view = key; return; }
  if (S.phase === 'over' && r) {
    const team = r.mode === 'harmony', t = r.endless && (r.solo || team) ? `${r.all} ${r.all === 1 ? 'note' : 'notes'}` : r.solo || team ? `${r.share}% of the notes` : r.tie && r.won ? 'It’s a draw!' : r.won ? 'You win!' : `${r.winner} wins`;
    screen_('menu', h1(t), p(`You got ${r.hits} of ${r.total} notes, and ${r.score} points.`), go('Play again'), ...options(), ...voice()); view = key; return;
  }
  screen_('menu', h1(`Try it out, ${S.you.name}`), track('Sing, and your ball goes up'), ...options(), go(S.count > 1 ? `Start with ${S.count} players` : 'Start on my own'), p('Wait until everyone’s in.'), ...voice()); view = key;
}
document.addEventListener('contextmenu', e => e.preventDefault());
code.length === 8 ? askName() : askCode();
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__me = { get S() { return S; }, line, ear, get mine() { return mine; } };      // for the tests
