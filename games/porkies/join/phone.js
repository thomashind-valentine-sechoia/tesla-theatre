// A player's phone: their made-up answers, their vote and their laughs. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const COLORS = ['#e8393b', '#ffc02e', '#2f86ea', '#9a5be6', '#1fc2c9', '#f6ecd9'];     // the same as stage.js
const $ = s => document.querySelector(s), body = $('#body'), bar = $('#who');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn, off) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn, disabled: !!off }), T = (tag, textContent, className = '') => el(tag, { textContent, className });
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), pies = n => `${n} ${n === 1 ? 'pie' : 'pies'}`, list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
let code = clean(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, drawn = '', joining = false, seq = 0, S = null, until = 0, pending = null, lock, draft = '', gripe = '';

// ---- Joining ----
const pig = () => el('img', { className: 'pig', src: '../icon.svg', alt: '' });
const show = (id, mid, ...kids) => { if (drawn === id) return; drawn = id; body.className = mid ? 'mid' : ''; body.replaceChildren(...kids); scrollTo(0, 0); };
const say = (id, title, text, ...kids) => { bar.hidden = true; show(id, true, pig(), T('h1', title), ...(text ? [T('p', text)] : []), ...kids); };
function askCode(err) {
  drawn = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' });
  const form = el('form', { className: 'wide' }, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); };
  say('code', 'Join Porkies', err, form);
}
function askName(err) {
  drawn = ''; pid = read('porkies-pid-' + code); if (!pid) write('porkies-pid-' + code, pid = random(20));
  const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true });
  const form = el('form', { className: 'wide' }, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true; say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); start(); };
  say('name', 'What should we call you?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, ...extra });
async function start() { link?.close(); link = await connect('porkies' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } });

function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the list. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'This game is full', 'Six people are already playing. You’ll get in if someone drops out before the start.');
    const id = 'late' + JSON.stringify(m.seats) + m.room; return say(id, 'The game has started', m.seats.length ? 'Were you playing on another phone? Pick your name to carry on.' : m.room ? 'You can still join in.' : 'You can join the next one. Leave this page open.', ...m.seats.map(s => btn(`I’m ${s.name}`, 'wide', () => hi({ claim: s.i }))), ...(m.room ? [btn('Join as a new player', 'go wide', () => hi({ fresh: 1 }))] : []));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; until = performance.now() + (m.left ?? 0); awake();
  document.body.style.setProperty('--me', COLORS[m.you.i]);
  if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); const was = pending; pending = null; if (was.a === 'lie' && !m.ack.ok) { gripe = m.ack.why === 'true' ? 'That’s too close to the real answer. Make up something false.' : m.ack.why === 'empty' ? 'Type an answer first.' : ''; drawn = ''; if (gripe) buzz([60, 60, 60]); } else if (was.a === 'lie') gripe = ''; }
  if (old && (old.phase !== m.phase || old.round !== m.round)) { if (m.phase === 'write') { draft = ''; gripe = ''; } if (['write', 'vote'].includes(m.phase) || (m.phase === 'pick' && m.topics.length)) buzz(90); }
  if (m.phase === 'show' && m.open && !(old?.phase === 'show' && old.open && old.n === m.n) && (m.mine || (m.real && m.picked))) buzz([60, 50, 60, 50, 160]);
  render(old);
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer);
  const mine = pending = { id: random(8), tries: 0, a: a.a }, go = () => { if (mine.tries++ > 12) { clearInterval(mine.timer); if (pending === mine) pending = null; drawn = ''; return render(); } link.send('car', { ...a, pid, id: mine.id }); };
  mine.timer = setInterval(go, 1500); go(); render();
}
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const ask = (q, tag = 'h2') => { const [a, b] = q.split('____'); return el(tag, {}, a, el('span', { className: 'gap', role: 'img', ariaLabel: 'blank' }), b); };
const smile = () => { const s = el('span', { innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M6.5 13.5a5.6 5.6 0 0 0 11 0zM7 9.5l2-1 1.5 1M13.5 9.5l1.5-1 2 1"/></svg>' }); return s.firstChild; };

function render(old) {
  if (!S) return; const p = S.phase, me = S.you; if (p === 'lobby') return say('in' + me.name, `You’re in, ${me.name}`, 'Your pig is on the car screen. The game begins when someone taps Start there.');
  bar.hidden = false; const top = JSON.stringify([me, p === 'over']); if (bar.dataset.k !== top) { bar.dataset.k = top; bar.replaceChildren(el('i'), T('b', me.name), T('span', pies(me.score ?? 0)), el('span', { id: 'left', role: 'timer' })); } tick();
  const busy = !!pending, key = JSON.stringify([p, S.round, S.lie, S.idea, S.vote, S.likes, S.topics, S.who, S.n, S.open, S.ready, busy && pending.a !== 'like', me.ideas]); if (drawn === key) return;
  if (p === 'write' && S.idea && old && old.idea !== S.idea) draft = S.idea;
  if (p === 'pick') return S.topics.length ? show(key, false, T('h1', 'Choose a topic'), ...S.topics.map(t => btn(t, 'go', () => send({ a: 'topic', topic: t }), busy))) : show(key, true, T('h1', `${S.who} is choosing a topic`), T('p', S.last ? 'This is the last question, so every pie counts double.' : 'Get ready to make something up.'));
  if (p === 'write') {
    if (S.lie !== null) return show(key, false, ask(S.q), T('div', S.lie, 'said'), T('p', 'That’s your porkie. Keep it hidden until everyone’s done.'), btn('Change it', '', () => { draft = S.lie; send({ a: 'undo' }); }, busy));
    const input = el('input', { id: 'lie', maxLength: 40, autocomplete: 'off', enterKeyHint: 'send', value: draft, placeholder: 'Make up an answer', ariaLabel: 'Your made-up answer', oninput: () => { draft = input.value; } });
    const form = el('form', { onsubmit: e => { e.preventDefault(); if (busy) return; draft = input.value; if (!draft.trim()) return input.focus(); input.blur(); send({ a: 'lie', text: draft, round: S.round }); } }, input, ...(gripe ? [T('p', gripe, 'err')] : []), el('button', { className: 'go', textContent: busy ? 'Sending' : 'Send', disabled: busy }));
    const again = document.activeElement?.id === 'lie', at = again && document.activeElement.selectionStart; show(key, false, ask(S.q), form, btn(me.ideas ? `Give me an idea (${me.ideas} left)` : 'No ideas left', '', () => { gripe = ''; send({ a: 'idea' }); }, busy || !me.ideas)); if (again && !busy) { input.focus(); try { input.setSelectionRange(at, at); } catch {} } return;
  }
  if (p === 'vote') {
    const done = S.vote !== null; return show(key, false, ask(S.q), T('p', done ? 'Your pick is in. Tap the smile on any that made you laugh.' : 'Which one is true?'), ...S.opts.map((o, k) => { const b = btn(o.text, S.vote === k ? 'on' : '', () => { buzz(30); send({ a: 'vote', k }); }, o.mine || done || busy), row = el('div', { className: 'opt' }, b); if (o.mine) b.append(el('span', { textContent: 'Yours', style: 'font:600 16px Figtree,sans-serif;text-transform:none' })); else { const l = btn('', 'ha', () => { buzz(20); send({ a: 'like', k }); }); l.append(smile()); l.setAttribute('aria-label', `${o.text} made me laugh`); l.setAttribute('aria-pressed', S.likes.includes(k)); row.append(l); } return row; }));
  }
  if (p === 'show') {
    if (!S.open) return show(key, true, T('p', S.picked ? 'You picked' : 'Is this the truth?'), T('div', S.text, 'said'), T('p', 'Watch the car screen.'));
    if (S.real) return show(key, true, T('h1', S.picked ? 'You found the truth!' : 'This was the truth'), T('div', S.text, 'said'), T('p', S.picked ? `That’s ${pies(S.last ? 4 : 2)}.` : 'You were fooled this time.'));
    if (S.mine) return show(key, true, T('h1', `You fooled ${list(S.fooled)}!`), T('div', S.text, 'said'), T('p', `That’s ${pies(S.fooled.length * (S.last ? 2 : 1))}.`));
    return show(key, true, T('h1', S.picked ? 'You’ve been fooled!' : 'It was a porkie'), T('div', S.text, 'said'), T('p', S.by.length ? `${list(S.by)} made that up.` : 'The pie shop made that up.'));
  }
  if (p === 'result') return show(key, true, T('div', '+' + S.gain, 'num'), T('h1', S.gain === 1 ? 'pie this time' : 'pies this time'), T('p', S.fact), S.ready ? T('p', 'Waiting for the others.') : btn('Ready for the next one', 'go wide', () => send({ a: 'ready' }), busy));
  if (p === 'over') return show(key, true, pig(), T('h1', S.over.won ? S.over.win === me.name ? 'You win!' : 'You share the win!' : S.over.win ? `${S.over.win} wins` : 'Nobody wins'), T('p', `You finished with ${pies(S.over.score)}. Tap Play again on the car screen for another game.`));
}
function tick() { const c = $('#left'); if (!c || !S) return; const on = ['pick', 'write', 'vote'].includes(S.phase), n = Math.max(0, Math.ceil((until - performance.now()) / 1000)); c.hidden = !on; if (c.textContent !== String(n)) c.textContent = n; c.classList.toggle('hot', n <= 5); }
setInterval(tick, 250);
code.length === 8 ? askName() : askCode();
