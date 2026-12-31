// A player's phone: their hidden cards and what they do with them. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { cardStyle, cardName, BACK } from '../../blackjack/cards.js';
import { GAMES } from '../games.js';
import * as sfx from '../sound.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), door = $('#door'), game = $('#game'), fmt = n => n.toLocaleString('en-GB');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn, off) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn, disabled: !!off });
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8), face = c => [3, 2, 1, 0][c & 3] * 13 + ((c >> 2) + 1) % 13;
let code = clean(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock;

// ---- Joining ----
const pair = () => { const d = el('div', { className: 'pair', ariaHidden: 'true' }, el('i'), el('i')); cardStyle(d.children[0], face(50)); cardStyle(d.children[1], face(51)); return d; };
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; game.hidden = true; door.hidden = false; door.replaceChildren(pair(), ...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' });
  const form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); };
  say('code', 'Join the poker game', err, form);
}
function askName(err) {
  screen_ = ''; pid = read('poker-pid-' + code); if (!pid) write('poker-pid-' + code, pid = random(20));
  const input = el('input', { id: 'name', type: 'text', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true });
  const form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true; sfx.unlock();
    if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().catch(() => {}); say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); start(); };
  say('name', 'What should we call you?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, ...extra });
async function start() { link?.close(); link = await connect('poker' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } });

function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the list. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'This table is full', 'Six people are already playing. You’ll get in if someone drops out before the start.');
    screen_ = ''; return say('late', 'The game has started', m.seats.length ? 'Were you playing on another phone? Pick your name to carry on.' : 'You can join the next one. Leave this page open.', el('div', { id: 'seats' }, ...m.seats.map(s => btn(`I’m ${s.name}`, '', () => hi({ claim: s.i })))));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; awake();
  if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (m.phase === 'lobby') return say('in', `You’re in, ${m.you.name}`, 'Your cards will appear here. The game begins when someone taps Deal on the car screen.');
  if (screen_ !== 'game') { screen_ = 'game'; door.hidden = true; game.hidden = false; view = ''; }
  const mine = needed(m), before = old && old.phase !== 'lobby' && needed(old) && old.hand === m.hand && old.phase === m.phase;
  if (old?.hand !== m.hand || old?.phase !== m.phase) { chosen.clear(); raising = null; } if (!mine) raising = null;
  if (mine && !before) { sfx.yourTurn(); try { navigator.vibrate?.([70, 60, 70]); } catch {} }
  render();
}
const needed = s => !!(s.legal || s.swap || (s.phase === 'choose' && s.turn === s.you.i));
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer);
  const mine = pending = { id: random(8), tries: 0 }, hand = S.hand, go = () => { if (mine.tries++ > 20) { clearInterval(mine.timer); if (pending === mine) pending = null; view = ''; return render(); } link.send('car', { ...a, hand, pid, id: mine.id }); };
  mine.timer = setInterval(go, 900); go(); raising = null; chosen.clear(); view = ''; render();
}

// ---- What to show ----
let hidden = read('poker-hide') === '1', peek = false, raising = null, view = '', dealt = ''; const chosen = new Set();
const who = i => i === S.you.i ? 'You' : S.players[i].name;
function status() {
  const Y = S.you, w = S.win; if (S.over) return ''; if (S.phase === 'choose') return S.turn === Y.i ? 'You’re the dealer' : `${who(S.turn)} is choosing the game`;
  if (w) return w.shares.map(s => `${s.i === Y.i ? 'You win' : `${who(s.i)} wins`} ${fmt(s.n)}${s.text ? ` with ${s.text[1] === ' ' || /^[A-Z][a-z]/.test(s.text) ? s.text[0].toLowerCase() + s.text.slice(1) : s.text}` : ''}`).join('. ');
  if (S.legal) return S.legal.check ? 'Your turn' : `Your turn. ${fmt(S.legal.call)} to call`; if (S.swap) return S.swap.exact ? S.swap.n === 1 ? 'Throw one card away' : `Throw ${S.swap.n} cards away` : S.swap.left > 1 ? `Swap cards. ${S.swap.left} swaps left` : 'Swap cards. Last swap';
  if (S.turn >= 0) return `${who(S.turn)} to play`; if (S.phase === 'discard') return 'Waiting for the others'; return Y.folded ? 'You’re out of this hand' : 'Look at the car screen';
}
function render() {
  const key = JSON.stringify([S.phase, S.hand, S.you, S.board, S.pot, S.turn, S.legal, S.swap, S.win, S.over, S.can, S.made, S.players, hidden, peek, raising, [...chosen], !!pending]); if (key === view) return; view = key;
  if (S.over) S.you.cards = [], S.made = '';
  const Y = S.you, up = !hidden || peek; $('#list')?.remove();
  $('#head').replaceChildren(el('div', {}, el('b', { textContent: S.game ?? 'Poker' }), el('span', { className: 'num', textContent: Y.out ? 'Out' : `${fmt(Y.chips)} chips${Y.bet ? `, ${fmt(Y.bet)} in` : ''}` })), btn('Rules', '', rules, !S.game), btn(hidden ? 'Show' : 'Hide', '', () => { hidden = !hidden; write('poker-hide', hidden ? '1' : '0'); render(); }));
  const b = el('div', { id: 'board' }); if (S.key && GAMES[S.key].plan.some(s => s.board) && !S.over) for (let k = 0; k < 5; k++) { const i = el('i'); S.board[k] === undefined ? i.className = 'gap' : cardStyle(i, face(S.board[k])); b.append(i); }
  $('#table').replaceChildren(b, el('p', { role: 'status' }, status(), ...(S.pot && !S.win && !S.over ? [el('small', { className: 'num', textContent: `Pot ${fmt(S.pot)}` })] : [])));
  cards(Y, up); $('#made').textContent = !up ? 'Hold a card to peek' : Y.folded ? '' : S.made;
  if (!up && !Y.cards.length) $('#made').textContent = '';
  const a = $('#acts'), was = a.className; a.replaceChildren(...actions()); a.className = needed(S) ? 'mine' : ''; if (was === a.className) a.style.animation = 'none'; else a.style.animation = '';
  if (S.phase === 'choose' && S.turn === Y.i && !pending) choose();
}
function cards(Y, up) {
  const box = $('#cards'), n = Y.cards.length, room = $('#mine').getBoundingClientRect(), W = room.width || innerWidth - 32, H = Math.max(120, (room.height || 300) - 84), w = Math.min(190, H / 1.4, n <= 2 ? W * .47 : n <= 4 ? W * .4 : W * .34), step = n > 1 ? Math.min(w + 10, (W - w) / (n - 1)) : 0;
  box.style.setProperty('--w', w + 'px'); box.style.setProperty('--m', step - w + 'px'); box.className = Y.folded ? 'folded' : '';
  const now = S.hand + ':', old = dealt.startsWith(now) ? dealt.slice(now.length).split(',') : []; dealt = now + Y.cards.map(c => c.c).join(); let fresh = 0;
  box.replaceChildren(...Y.cards.map((c, k) => {
    const q = el('button', { type: 'button', className: [chosen.has(k) ? 'out' : S.stud && c.up ? 'up' : '', !old.includes(String(c.c)) ? 'new' : ''].join(' ') }); if (!old.includes(String(c.c))) q.style.setProperty('--k', fresh++);
    cardStyle(q, up || c.up ? face(c.c) : BACK); q.removeAttribute('role'); if (S.stud && c.up) q.setAttribute('aria-label', cardName(face(c.c)) + ', face up'); if (S.swap) q.setAttribute('aria-pressed', chosen.has(k));
    q.onclick = () => { if (!S.swap || pending || (hidden && held)) return; if (chosen.has(k)) chosen.delete(k); else { if (S.swap.exact && chosen.size >= S.swap.n) chosen.delete(chosen.values().next().value); if (chosen.size < S.swap.n) chosen.add(k); } render(); };
    return q;
  }));
}
let holding, held = false; const mineBox = $('#cards');                                        // with cards hidden, hold to look
mineBox.addEventListener('pointerdown', () => { held = false; if (hidden) holding = setTimeout(() => { held = peek = true; render(); }, 160); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { clearTimeout(holding); if (peek) { peek = false; render(); setTimeout(() => { held = false; }, 50); } }); mineBox.addEventListener('contextmenu', e => e.preventDefault());
const note = t => [el('p', { textContent: t })], row = (...k) => el('div', { className: 'r' }, ...k);
function actions() {
  const Y = S.you, L = S.legal;
  if (S.over) { const at = S.over.findIndex(x => x.i === Y.i); return note(S.over[0].worth === S.over[1]?.worth ? 'It’s a draw at the top. Tap Play again on the car screen for another.' : at === 0 ? 'You win the game!' : `${who(S.over[0].i)} wins. You came ${['', 'second', 'third', 'fourth', 'fifth', 'sixth'][at]}. Tap Play again on the car screen for another.`); }
  if (pending) return note('Sending'); if (Y.out) return note(Y.out === 'left' ? 'You’ve left the table.' : 'You’re out of chips. Watch the car screen to see who wins.');
  if (S.phase === 'next') return [...(S.can ? [row(btn(Y.folded ? 'Show what you folded' : 'Show my cards', '', () => send({ a: 'show' })))] : []), row(btn('Next hand', 'go', () => send({ a: 'next' })))];
  if (S.swap) { const n = chosen.size, s = S.swap; return s.exact ? [...note('Tap the cards you don’t want.'), btn(n < s.n ? `Choose ${s.n - n} ${n ? 'more' : 'to throw away'}` : 'Throw away', 'go', () => send({ a: 'toss', at: [...chosen] }), n < s.n)] : [...note('Tap the cards you want to swap.'), btn(n ? `Swap ${n} ${n === 1 ? 'card' : 'cards'}` : 'Keep them all', 'go', () => send({ a: 'swap', at: [...chosen] }))]; }
  if (!L) return note(Y.folded ? 'You’ll be in the next hand.' : '');
  const call = btn(L.check ? 'Check' : L.call >= Y.chips ? `All in for ${fmt(L.call)}` : `Call ${fmt(L.call)}`, L.check || raising === null ? 'go' : '', () => send({ a: 'act', k: 'call' })), fold = btn('Fold', '', () => send({ a: 'act', k: 'fold' })), word = L.high ? 'Raise' : 'Bet';
  if (raising !== null) {
    const range = el('input', { type: 'range', min: L.min, max: L.max, step: 5, value: raising, ariaLabel: `${word} amount` }), ok = btn('', 'go', () => send({ a: 'act', k: 'raise', to: raising })), paint = () => { ok.textContent = raising >= L.all ? `All in, ${fmt(raising)}` : `${word} ${L.high ? 'to ' : ''}${fmt(raising)}`; range.style.setProperty('--p', (L.max > L.min ? (raising - L.min) / (L.max - L.min) * 100 : 100) + '%'); };
    const set = v => { raising = Math.min(L.max, Math.max(L.min, Math.round(v / 5) * 5)); range.value = raising; paint(); }; range.oninput = () => { raising = +range.value >= L.max - 4 ? L.max : +range.value; paint(); }; paint();
    const jump = Math.max(5, S.blinds[1]), part = f => L.high + f * (L.pot + L.call), less = btn('−', '', () => set(raising - jump)), more = btn('+', '', () => set(raising + jump)); less.ariaLabel = 'Less'; more.ariaLabel = 'More';
    const quick = row(btn('Smallest', '', () => set(L.min)), btn('Half pot', '', () => set(part(.5))), btn('Pot', '', () => set(part(1))), ...(L.max === L.all ? [btn('All in', '', () => set(L.max))] : [])); quick.classList.add('quick');
    return [quick, el('div', { className: 'slide' }, less, range, more), row(btn('Back', '', () => { raising = null; render(); }), ok)];
  }
  const single = L.min === L.max, raise = L.raise ? btn(single ? L.max >= L.all ? `All in, ${fmt(L.max)}` : `${word} ${L.high ? 'to ' : ''}${fmt(L.max)}` : word, '', () => { if (single) return send({ a: 'act', k: 'raise', to: L.max }); raising = L.min; render(); }) : null;
  return L.check ? [row(...(raise ? [raise] : []), call)] : [row(fold, ...(raise ? [raise] : [])), call];
}
const list = (title, ...kids) => { $('#list')?.remove(); const d = el('div', { id: 'list' }, el('h2', { textContent: title }), ...kids); game.append(d); d.style.padding = getComputedStyle(game).padding; return d; };
const choose = () => list('Pick this hand’s game', ...Object.entries(GAMES).map(([k, g]) => { const b = btn('', '', () => send({ a: 'choose', key: k })); b.append(el('span', { textContent: g.name }), el('small', { textContent: g.tip })); return b; }));
const rules = () => { const d = list(S.game, el('p', { textContent: `${S.tip} ${S.limit}. ${S.stakes}.` }), el('p', { textContent: 'Best to worst: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, a pair, high card.' }), btn('Back to the game', 'go', () => d.remove())); };
addEventListener('resize', () => setTimeout(() => { if (S && screen_ === 'game') { view = ''; render(); } }, 80));
code.length === 8 ? askName() : askCode();
