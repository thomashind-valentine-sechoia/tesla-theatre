// A player's phone: answers, the buzzer, the dial and the final stake. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const COLORS = ['#e8402f', '#ff7a1a', '#f6bf26', '#58b62c', '#2f8df0', '#9b4fe0'], INK = ['#fff', '#1a1206', '#1a1206', '#0b1c06', '#fff', '#fff'];      // as in stage.js
const $ = s => document.querySelector(s), door = $('#door'), game = $('#game'), body = $('#body');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn });
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8);
let code = clean(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, until = 0, span = 1, pending = null, lock, opened = 0, openId = -1, sent = {};

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; game.hidden = true; door.hidden = false; door.replaceChildren(el('img', { src: '../icon.svg', alt: '' }), ...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { type: 'text', id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' });
  const form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); };
  say('code', 'Join Quiz Night', err, form);
}
function askName(err) {
  screen_ = ''; pid = read('quiz-pid-' + code); if (!pid) write('quiz-pid-' + code, pid = random(20));
  const input = el('input', { type: 'text', id: 'name', autocomplete: 'given-name', maxLength: 14, value: name.slice(0, 14), required: true });
  const form = el('form', {}, el('label', {}, 'Your name, or your team’s', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true;
    if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().catch(() => {}); say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the quiz open on the car screen.'); start(); };
  say('name', 'Who’s playing?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, ...extra });
async function start() { link?.close(); link = await connect('quiz' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } });
const hum = p => { try { navigator.vibrate?.(p); } catch {} };

function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the list. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'The bar is full', 'Six people are already playing. You’ll get in if someone drops out.');
    screen_ = ''; return say('late', 'The quiz has started', 'Were you playing on another phone? Pick your name to carry on.', el('div', { id: 'seats' }, ...m.seats.map(s => btn(`I’m ${s.name}`, '', () => hi({ claim: s.i }))), ...(m.room ? [btn('I’m new, let me join', 'go', () => hi({ fresh: 1 }))] : [])));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; awake();
  if (!old || old.phase !== m.phase || old.qid !== m.qid || Math.abs(until - performance.now() - m.left) > 700) { until = performance.now() + (m.left ?? 0); if (!old || old.phase !== m.phase || old.qid !== m.qid || span < m.left) span = m.left || 1; }
  document.body.style.setProperty('--me', COLORS[m.you.c]); document.body.style.setProperty('--on', INK[m.you.c]);
  if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (m.phase === 'lobby') { sent = {}; return say('in', `You’re in, ${m.you.name}`, 'Your glass is on the bar. The quiz begins when someone taps Start on the car screen.'); }
  if (screen_ !== 'game') { screen_ = 'game'; door.hidden = true; game.hidden = false; }
  if (m.phase === 'ask' && openId !== m.qid) { openId = m.qid; opened = performance.now(); sent = {}; dial = null; if (m.kind === 'buzzer') hum(30); }
  if (m.phase === 'buzzed' && m.mine && !old?.mine) hum([60, 50, 160]);
  if (m.phase === 'pick' && m.choices && old?.phase !== 'pick') hum([60, 50, 60]);
  if (m.phase === 'reveal' && old?.phase !== 'reveal') hum(m.ok ? [40, 40, 90] : 220);
  render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer);
  const mine = pending = { id: random(8), tries: 0 }, go = () => { if (mine.tries++ > 10) { clearInterval(mine.timer); if (pending === mine) pending = null; sent = {}; view = ''; return render(); } link.send('car', { ...a, pid, id: mine.id }); };
  mine.timer = setInterval(go, 900); go();
}

// ---- What to show ----
let view = '', dial = null;
const num = n => n.toLocaleString('en-GB'), LET = 'ABCD', nth = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th');
const mid = (title, text, ...more) => el('div', { className: 'mid' }, ...more, el('h2', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []));
function render() {
  const key = JSON.stringify([S.phase, S.qid, S.got, S.stake, S.who, S.mine, S.out, S.gone, S.gain, S.choices, sent, S.you, S.pressed]); if (key === view) return; view = key;
  $('#who').replaceChildren(el('b', { textContent: S.you.name }), num(S.you.score)); $('#fuse').hidden = !['ask', 'buzzed', 'stake', 'pick'].includes(S.phase);
  const p = S.phase, out = [];
  if (p === 'pick') out.push(...(S.choices ? [el('p', { id: 'q', textContent: 'Choose the next topic' }), el('div', { className: 'opts plain' }, ...S.choices.map(([k, t]) => { const b = btn(t, sent.pick === k ? 'mine' : '', () => { sent.pick = k; send({ a: 'pick', v: k }); render(); }); b.disabled = !!sent.pick; return b; }))] : [mid(`${S.chooser} is choosing`, 'Whoever is behind picks the topic.')]));
  else if (p === 'intro') out.push(mid(S.topic && S.kind === 'topic' ? S.topic : S.round, S.how));
  else if (p === 'stake') {
    const s = S.stake ?? sent.stake, all = S.you.score; out.push(el('p', { id: 'q', textContent: `The topic is ${S.topic}. How much will you risk?` }), el('div', { className: 'opts plain' }, ...[[1, `All ${num(all)}`], [.5, `Half, ${num(Math.round(all / 2))}`], [0, 'Nothing']].map(([v, t]) => { const b = btn(t, s === v ? 'mine' : '', () => { sent.stake = v; hum(20); send({ a: 'stake', v }); render(); }); b.disabled = s != null; return b; })));
  } else if (p === 'ask' && S.kind === 'buzzer') {
    if (S.out) out.push(mid('You’re out of this one', 'Someone else can still get it.'));
    else { const b = btn('Buzz!', sent.buzz || S.pressed ? 'down' : '', null); b.id = 'buzz'; b.disabled = !!(sent.buzz || S.pressed); b.onpointerdown = e => { e.preventDefault(); if (sent.buzz) return; sent.buzz = 1; hum(60); send({ a: 'buzz', q: S.qid, ms: Math.round(performance.now() - opened) }); render(); }; b.onclick = e => { if (!e.detail) b.onpointerdown(e); }; out.push(b); }
  } else if (p === 'buzzed' && !S.mine) { delete sent.buzz; out.push(mid(`${S.who} got there first`, S.out ? '' : 'If they get it wrong, the buzzers open again.')); }
  else if ((p === 'ask' && S.near)) out.push(...number());
  else if (p === 'ask' || p === 'buzzed') {
    const got = S.got ?? sent.ans; out.push(el('p', { id: 'q', textContent: p === 'buzzed' ? 'You’re first! What’s the answer?' : S.q }), el('div', { className: 'opts' }, ...S.options.map((o, k) => { const b = el('button', { type: 'button', className: got === k ? 'mine' : '', disabled: got != null || !!S.gone?.includes(k), onclick: () => { sent.ans = k; hum(20); send({ a: 'ans', q: S.qid, v: k }); render(); } }, el('span', { className: 'key', textContent: LET[k] }), el('span', { textContent: o })); return b; })));
  } else if (p === 'reveal') {
    const g = S.gain, text = S.near ? `The answer is ${S.right}.` : S.ok ? S.right : `The answer is ${S.right}.`;
    out.push(mid(S.ok ? S.near ? 'Good guess!' : 'Correct!' : S.got === null ? S.kind === 'buzzer' ? 'Next one' : 'Out of time' : S.near ? 'Not close enough' : 'Not this time', text, ...(g ? [el('div', { className: 'gain ' + (g > 0 ? 'good' : 'bad'), textContent: (g > 0 ? '+' : '−') + num(Math.abs(g)) })] : [])));
  } else if (p === 'table') out.push(mid(S.you.of > 1 ? `You’re ${nth(S.you.place)}` : `${num(S.you.score)} points`, 'The next round starts in a moment.'));
  else if (p === 'over') out.push(mid(S.won ? S.winners.length > 1 ? 'You tied for first!' : 'You win!' : `${S.winners.join(' and ')} ${S.winners.length > 1 ? 'win' : 'wins'}`, `You got ${S.correct} of ${S.asked} right. Tap Play again on the car screen for another quiz.`));
  body.replaceChildren(...out);
}
function number() {
  const { min, max, unit } = S.near, got = S.got ?? sent.ans; dial ??= Math.round((min + max) / 2); const yr = unit === 'year', big = max - min > 2000 ? 10 : max - min > 400 ? 5 : 1;
  const n = el('div', { id: 'num' }), put = v => { dial = Math.max(min, Math.min(max, v)); n.textContent = yr ? dial : num(dial); r.value = dial; }, r = el('input', { type: 'range', min, max, step: 1, disabled: got != null, ariaLabel: 'Your guess', oninput: () => { dial = +r.value; n.textContent = yr ? dial : num(dial); } }); put(got ?? dial);
  const step = (t, d) => { const b = btn(t, '', () => put(dial + d)); b.disabled = got != null; return b; }, ok = btn(got != null ? 'Locked in' : 'Lock it in', 'go', () => { sent.ans = dial; hum(20); send({ a: 'ans', q: S.qid, v: dial }); render(); }); ok.disabled = got != null;
  return [el('p', { id: 'q', textContent: S.q }), el('div', { className: 'mid' }, n, el('div', { id: 'unit', textContent: yr ? '' : unit })), el('div', { className: 'dial' }, r, el('div', { className: 'steps' }, step('−' + big * 10, -big * 10), step('−' + big, -big), step('+' + big, big), step('+' + big * 10, big * 10))), ok];
}
const fuse = $('#fuse i'); (function tick() { requestAnimationFrame(tick); if (S && !$('#fuse').hidden) fuse.style.transform = `scaleX(${Math.max(0, Math.min(1, (until - performance.now()) / span))})`; })();
code.length === 8 ? askName() : askCode();
