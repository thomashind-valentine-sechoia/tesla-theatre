// A player's phone: their chips, their cards and their choices. The car runs the game.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { BACK, cardStyle, chipCanvas, breakUp } from '../cards.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const $ = s => document.querySelector(s), door = $('#door'), game = $('#game');
const el = (tag, props = {}, ...kids) => { const { style, ...rest } = props, e = Object.assign(document.createElement(tag), rest); if (style) e.style.cssText = style; e.append(...kids); return e; };
const btn = (text, cls, fn, off, small) => el('button', { type: 'button', className: cls, onclick: fn, disabled: !!off }, text, ...(small ? [el('small', { textContent: small })] : []));
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const num = n => n.toLocaleString('en-GB'), clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8);
let code = clean(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock, fresh = false;

// ---- Joining ----
const card = c => cardStyle(el('div'), c), show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; game.hidden = true; door.hidden = false; door.replaceChildren(el('div', { className: 'pair', ariaHidden: 'true' }, card(0), card(25)), ...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' }), form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); }; say('code', 'Join Blackjack', err, form);
}
function askName(err) {
  screen_ = ''; pid = read('blackjack-pid-' + code); if (!pid) write('blackjack-pid-' + code, pid = random(20)); const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true }), form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true; fresh = false; say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); start(); }; say('name', 'What should we call you?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, fresh, ...extra });
async function start() { link?.close(); link = await connect('blackjack' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 14000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } });
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the table. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'The table is full', 'Five people are already playing. You’ll get a seat if someone leaves.'); if (m.why === 'over') return say('over', 'That game has just finished', 'You’ll join when the car screen goes back to the start.');
    return say('who' + m.seats.map(s => s.i), 'Were you already playing?', 'Pick your name to carry on, or take a new seat.', el('div', { id: 'seats' }, ...m.seats.map(s => btn(`I’m ${s.name}`, '', () => hi({ claim: s.i }))), btn('I’m new here', 'go', () => { fresh = true; hi(); })));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; awake(); if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (m.phase === 'lobby') return say('in', `You’re in, ${m.you.name}`, 'The game begins when someone taps Start on the car screen. Everyone gets 1,000 play chips.'); if (m.phase === 'wait') return say('soon', `Nearly there, ${m.you.name}`, 'You’ll be dealt in when this hand is over.');
  if (screen_ !== 'game') { screen_ = 'game'; door.hidden = true; game.hidden = false; }
  if (m.phase === 'bet' && (!old || old.phase !== 'bet' || old.round !== m.round)) { stake = m.you.ready ? m.you.bet : 0; if (old) buzz(60); } if (m.phase !== 'play' || old?.turn?.h !== m.turn?.h || old?.turn?.i !== m.turn?.i || old?.you.hands[m.turn?.h]?.c.length !== m.you.hands[m.turn?.h]?.c.length) tip = false;
  if (m.can && !old?.can && old?.turn?.i !== m.you.i) buzz([70, 60, 70]); if (m.phase === 'insure' && m.you.ins === null && old?.phase !== 'insure') buzz([70, 60, 70]); render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer); const mine = pending = { id: random(8), tries: 0, a }, go = () => { if (mine.tries++ > 14) { clearInterval(mine.timer); if (pending === mine) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: mine.id }); }; mine.timer = setInterval(go, 1200); go(); render();
}

// ---- What to show ----
let stake = 0, tip = false, view = '', dealt = new Set();
const row = (list, w, key, lap) => { const d = el('div', { className: 'cards', style: `--w:${w};--lap:${lap ?? -.56}` }); list.forEach((c, k) => { const e = card(c), id = `${S.round}.${key}.${k}.${c}`; if (!dealt.has(id)) { dealt.add(id); e.className = 'new'; } d.append(e); }); return d; };
const RES = { natural: 'Blackjack!', win: 'Wins', push: 'Tie', lose: 'Loses', bust: 'Bust' }, SAY = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split' };
function render() {
  const Y = S.you, me = S.phase === 'play' && S.turn?.i === Y.i, sent = pending && pending.a.a !== 'bet' || pending?.a.go; const key = JSON.stringify([S.phase, S.busy, S.round, S.turn, S.can, Y, S.dealer, S.players, S.rank, stake, tip, !!sent]); if (key === view) return; view = key; if (dealt.size > 200) dealt.clear();
  const bank = Y.chips - (S.phase === 'bet' && !Y.ready ? stake : S.phase === 'bet' ? Y.bet : 0), acts = [], mid = [];
  $('#who').replaceChildren(el('b', { textContent: Y.name }), el('span', {}, num(bank) + ' ', el('small', { textContent: 'chips' })));
  const D = $('#dealer'); D.hidden = !S.dealer.c.length; if (S.dealer.c.length) D.replaceChildren(row(S.dealer.c, '', 'd', -.4), el('p', {}, 'Dealer', el('b', { textContent: S.dealer.sum + (S.dealer.sum > 21 ? ', bust' : '') }))); D.firstChild?.style?.removeProperty('--w');
  if (S.phase === 'over') {
    const r = S.rank, at = r.findIndex(x => x.i === Y.i), top = r[0].n === r[at].n; mid.push(el('h2', { textContent: r.length === 1 ? 'Game over' : top ? 'You win!' : `${S.players[r[0].i].name} wins` }), el('p', { textContent: `You finished with ${num(r[at].n)}${Y.loan ? ' after paying back the house' : ''}. Tap Play again on the car screen for another game.` }));
  } else if (S.phase === 'bet') {
    if (Y.ready || (sent && pending.a.a === 'bet')) mid.push(el('h2', { textContent: (Y.ready ? Y.bet : stake) ? `${num(Y.ready ? Y.bet : stake)} on this hand` : 'Sitting this one out' }), el('p', { textContent: wait_() }), ...(Y.ready ? [btn('Change', '', () => { stake = Y.bet; Y.ready = false; send({ a: 'bet', n: stake, go: false }); })] : []));
    else {
      const add = v => { stake += v; buzz(12); send({ a: 'bet', n: stake, go: false }); }, spot = btn('', '', () => { if (stake) { stake -= breakUp(stake).at(-1); send({ a: 'bet', n: stake, go: false }); } }); spot.id = 'spot'; spot.setAttribute('aria-label', stake ? 'Take back the last chip' : 'Your bet');
      if (stake) breakUp(stake).slice(-9).forEach((v, k, a) => { const c = chipCanvas(v, 180); c.style.top = `${24 + (a.length / 2 - k) * 4.2}%`; if (k < a.length - 1) c.style.animation = 'none'; spot.append(c); }); else spot.append('Tap your chips');
      mid.push(spot, el('div', { id: 'total', textContent: stake ? num(stake) : 'Place your bet', ...(stake ? {} : { style: 'font-size:28px' }) })); if (Y.loan) mid.push(el('p', { textContent: `You owe the house ${num(Y.loan)}` }));
      const left = Y.chips - stake; acts.push(el('div', { className: 'chips' }, ...[5, 25, 100, 500].map(v => { const b = btn('', 'chip', () => add(v), left < v); b.setAttribute('aria-label', `Add ${v}`); b.append(chipCanvas(v)); return b; })));
      const same = Y.last && Y.last <= Y.chips ? Y.last : 0; acts.push(btn('Clear', 'third', () => { stake = 0; send({ a: 'bet', n: 0, go: false }); }, !stake), btn(same ? `Same: ${num(same)}` : 'Same again', 'third', () => { stake = same; send({ a: 'bet', n: stake, go: false }); }, !same), btn('All in', 'third', () => { stake = Y.chips; send({ a: 'bet', n: stake, go: false }); }, !left));
      acts.push(btn(stake ? `Bet ${num(stake)}` : S.players.length > 1 ? 'Sit this one out' : 'Tap some chips', 'full' + (stake ? ' go' : ''), () => send({ a: 'bet', n: stake, go: true }), !stake && S.players.length < 2));
    }
  } else if (!Y.hands.length) mid.push(el('h2', { textContent: 'Sitting out' }), el('p', { textContent: 'You’ll be back for the next hand.' }));
  else {
    const n = Y.hands.length, many = Math.max(...Y.hands.map(h => h.c.length)), wide = n === 1 ? `min(${Math.min(38, 84 / (1 + (many - 1) * .44))}vw,24vh)` : `min(${(n === 2 ? 40 : 26) / (1 + (many - 1) * .4)}vw,20vh)`, hs = el('div', { className: 'hands' + (n === 1 ? ' solo' : '') });
    Y.hands.forEach((h, k) => { const on = me && S.turn.h === k, r = h.res, won = r === 'win' || r === 'natural'; hs.append(el('div', { className: 'hand' + (on || S.phase !== 'play' ? ' on' : '') }, row(h.c, wide, k), el('div', { className: 'n', textContent: h.nat ? '21' : h.sum }), el('small', { className: won ? 'up' : r === 'lose' || r === 'bust' ? 'down' : '', textContent: r ? RES[r] : h.nat ? 'Blackjack!' : `Bet ${num(h.bet)}` }))); });
    let line = ''; if (Y.paid) line = Y.won > 0 ? `You won ${num(Y.won)}` : Y.won < 0 ? `You lost ${num(-Y.won)}` : 'Your bet comes back'; else if (S.phase === 'insure') line = Y.ins === null ? 'Insurance?' : 'Waiting for the others'; else if (S.phase === 'play') line = me ? S.can ? tip ? `The book says ${SAY[S.tip].toLowerCase()}` : 'Your turn' : '' : S.turn ? S.turn.i < Y.i ? `${S.players[S.turn.i].name}’s turn` : 'Good luck' : ''; else if (S.phase !== 'deal' && S.phase !== 'shuffle') line = 'Dealer’s turn'; if (n < 3 || line) mid.push(el('h2', { textContent: line || '\u00a0' })); mid.push(hs);
    if (S.phase === 'insure' && Y.ins === null && !S.busy) { mid.splice(1, 0, el('p', { textContent: `Put down ${num(S.cost)}, and get ${num(S.cost * 3)} back if the dealer has blackjack.` })); acts.push(btn('Yes', 'big', () => send({ a: 'ins', yes: true }), sent), btn('No thanks', 'big go', () => send({ a: 'ins', yes: false }), sent)); }
    if (S.can) {
      const h = Y.hands[S.turn.h], go = a => () => { buzz(20); send({ a }); }; 
      acts.push(btn('Hit', 'big go', go('hit'), sent), btn('Stand', 'big go', go('stand'), sent), btn('Double', 'third', go('double'), sent || !S.can.double, h.c.length === 2 ? `${num(h.bet)} more` : ''), btn('Split', 'third', go('split'), sent || !S.can.split, S.can.split ? `${num(h.bet)} more` : ''), btn('Hint', 'third', () => { tip = true; render(); }));
    }
  }
  $('#mid').replaceChildren(...mid); $('#acts').replaceChildren(...acts);
}
const wait_ = () => { const w = S.players.filter((p, i) => !p.ready && i !== S.you.i).map(p => p.name); return w.length ? `Waiting for ${w.join(' and ')}` : 'Dealing now'; };
code.length === 8 ? askName() : askCode();
