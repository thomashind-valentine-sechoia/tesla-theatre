// The car screen. It runs the real game; phones send what they want to do and get back what they may see.
import * as E from './engine.js';
import { BACK, chipCanvas } from './cards.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const num = n => n.toLocaleString('en-GB'), wait = ms => new Promise(r => setTimeout(r, ms));
const SAVE = 'blackjack-game', AWAY = 17000; let st, link, linked = false, stage, seq = Date.now(), running = false, held = false, run = 0, was = '', hint = '', timer = 0;
const seen = new Map(), acks = new Map(), blocked = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 12 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], rounds: 10, g: null };
history.replaceState(null, '', location.search + '#' + st.code);
const g = () => st.g, people = () => st.g ? st.g.players : st.people, name = i => people()[i]?.name ?? '';
const on = p => p.local || Date.now() - (seen.get(p.pid) || 0) < AWAY, here = p => p.local || !on(p);       // here: played on this screen
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Talking to phones ----
const sum = c => { const t = E.total(c); return t.soft && t.n < 21 ? `${t.n - 10} or ${t.n}` : String(t.n); };
const dealerSees = () => { const d = g().dealer; return d.open || d.c.length < 2 ? d.c : [d.c[0]]; };
const snapshot = p => {
  const G = g(), base = { t: 's', seq: ++seq, ack: acks.get(p.pid), you: { name: p.name } }; if (!G) return { ...base, phase: 'lobby' };
  const i = G.players.indexOf(p); if (i < 0) return { ...base, phase: 'wait' }; const mine = G.phase === 'play' && G.turn?.i === i;
  return { ...base, phase: G.phase, busy: running, round: G.round, rounds: G.rounds, turn: G.turn, can: mine && !running ? E.moves(G) : null, tip: mine && !running ? E.advice(G) : null, cost: E.insurance(p),
    you: { i, name: p.name, chips: p.chips, loan: p.loan, bet: p.bet, last: p.last, ready: p.ready, ins: p.ins, won: p.won, paid: !!p.paid, hands: p.hands.map(x => ({ c: x.c, bet: x.bet, sum: sum(x.c), res: x.res, nat: E.natural(x) })) },
    dealer: { c: G.dealer.c.map((c, k) => k === 1 && !G.dealer.open ? BACK : c), sum: G.dealer.c.length ? sum(dealerSees()) : '' }, players: G.players.map(q => ({ name: q.name, n: E.worthOf(q), ready: q.ready })), rank: G.phase === 'over' ? E.ranking(G) : null };
};
const tell = p => { if (p && !p.local) link?.send(p.pid, snapshot(p)); }, everyone = () => g() ? [...g().players, ...g().waiting] : st.people, tellAll = () => everyone().forEach(tell);
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return; const G = g(); let p = everyone().find(p => p.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player';
    if (!p) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (G && Number.isInteger(m.claim)) { const q = G.players[m.claim]; if (q && !q.local && !on(q)) { q.pid = m.pid; p = q; } }
      const away = G ? G.players.flatMap((q, k) => on(q) ? [] : [{ i: k, name: q.name }]) : [];
      if (!p && away.length && !m.fresh) return link.send(m.pid, { t: 'no', why: 'who', seats: away });
      if (!p && (everyone().length >= E.SEATS || G?.phase === 'over')) return link.send(m.pid, { t: 'no', why: G?.phase === 'over' ? 'over' : 'full' });
      if (!p) { seen.set(m.pid, Date.now()); if (G) { E.join(G, m.pid, who); if (G.phase === 'bet') stage?.sync(G); } else { st.people.push({ pid: m.pid, name: who }); stage?.seats(st.people.length); } p = everyone().find(p => p.pid === m.pid); sfx.joined(); }
    } else if (!G) p.name = who;
    seen.set(m.pid, Date.now()); save(); draw(); return tell(p);
  }
  if (!p || !G) return; seen.set(m.pid, Date.now()); if (acks.get(m.pid)?.id === m.id) return tell(p);      // a repeat of something already done
  if (running) return;                            // the phone will ask again in a moment
  const i = G.players.indexOf(p); if (i < 0) return; acks.set(m.pid, { id: m.id });
  if (m.a === 'bet') bet(i, m.n, m.go); else if (m.a === 'ins') insure(i, !!m.yes); else if (['hit', 'stand', 'double', 'split'].includes(m.a)) act(i, m.a); tell(p);
}
setInterval(() => { check(); if (!running) tellAll(); }, 4000);
const check = () => { const now = everyone().map(p => p.name + on(p)).join() + linked; if (now !== was) { was = now; draw(); } };

// ---- Playing ----
const say = $('#say'); let hush = 0; const speak = (text, ms = 0) => { clearTimeout(hush); if (say.textContent !== text || say.hidden) { say.hidden = true; say.textContent = text; void say.offsetWidth; say.hidden = !text; } if (ms) hush = setTimeout(() => { say.hidden = true; }, ms); };
const shout = (text, at, bad) => { const f = h('div', 'fly' + (bad ? ' bad' : ''), text); f.style.left = Math.max(170, Math.min(innerWidth - 170, at.x)) + 'px'; f.style.top = Math.max(120, at.y) + 'px'; $('#hud').append(f); setTimeout(() => f.remove(), 1700); };
const over = (i, k) => { const p = g().players[i]; return stage.point(i, k, p.hands.length, p.hands[k].c.length); };
const pace = ms => wait(stage.calm ? Math.max(ms, 500) : ms);
async function show(e) {                          // act out one step of the game
  const G = g(), p = G.players[e.i];
  switch (e.e) {
    case 'shuffle': speak('Fresh cards. Shuffling.'); await stage.shuffle(); break;
    case 'card': if (G.phase === 'play') { stage.look(e.i); } await stage.card(e.i, e.h, e.k, e.c, G); if (G.phase !== 'play') break; await stage.settled(); marks();
      if (e.bust) { sfx.lose(); stage.face('sorry'); shout('Bust', over(e.i, e.h), true); await pace(650); await stage.lose(e.i, e.h); } else if (e.made) { sfx.win(); stage.face('happy'); shout('21', over(e.i, e.h)); await pace(700); } break;
    case 'dealer': await stage.dealer(e.k, e.c, e.down, G.dealer.c.length); if (G.phase === 'draw' || G.dealer.open) { await stage.settled(); marks(); speak(e.bust ? `Dealer busts with ${E.total(G.dealer.c).n}!` : `Dealer has ${sum(G.dealer.c)}`); if (e.bust) stage.face('ouch', 2600); await pace(e.bust ? 900 : 650); } break;
    case 'dealt': await stage.settled(); await pace(250); break;
    case 'offer': await stage.settled(); speak('Insurance, anyone?'); if (G.players.some(p => E.inPlay(p) && p.ins === null)) sfx.turn(); break;
    case 'peek': speak('Checking for blackjack'); await stage.peek(); if (!e.yes) { speak('No blackjack', 1600); await Promise.all(e.paid.map(x => stage.insured(x.i, false))); } else await pace(300); break;
    case 'turn': hint = ''; if (G.phase === 'play' && G.turn) { const q = G.players[G.turn.i], x = q.hands[G.turn.h]; await stage.focus(G.turn.i, G.turn.h, q.hands.length, Math.max(2, x.c.length)); } break;
    case 'natural': stage.face('happy', 2600); sfx.natural(); shout('Blackjack!', over(e.i, 0)); stage.burst(e.i); await pace(1500); break;
    case 'reveal': await stage.wide(750); await stage.reveal(); marks(); speak(e.bj ? 'Dealer has blackjack' : `Dealer has ${sum(G.dealer.c)}`); if (e.bj) stage.face('wow'); await pace(800); if (e.bj) await Promise.all(G.players.map((q, i) => q.ins ? (shout('Insured', over(i, 0)), stage.insured(i, true)) : 0)); break;
    case 'stands': if (e.live && !e.bust) { speak(`Dealer stands on ${e.n}`); await pace(500); } break;
    case 'settle': {
      const n = p.hands.length; if (!e.out.length) { marks(); break; } stage.look(e.i, .5); marks();
      if (e.won > 0) sfx.win(); else if (e.out.some(o => o.res === 'push')) sfx.push(); else if (e.out.length) sfx.lose();
      await Promise.all(e.out.map(async (o, k) => { await wait(k * 160); if (o.pay > o.bet) await stage.pay(e.i, o.h, n, o.pay - o.bet); else if (o.pay) await stage.push(e.i, o.h); else await stage.lose(e.i, o.h); })); if (e.won > 0) shout('+' + num(e.won), over(e.i, 0)); await pace(180); break;
    }
    case 'end': { const up = G.players.filter(q => q.won > 0).length, all = G.players.filter(E.inPlay).length; stage.look(null); if (up === all) stage.face('wow'); else if (up) stage.face('happy'); speak(up === all ? all > 1 ? 'Everybody wins!' : 'Well played!' : up ? 'Nicely done.' : 'Better luck next hand.'); break; }
  }
}
async function go() {                             // carry on until somebody has to decide something
  if (running || !g()) return; running = true; const me = run; draw();
  for (;;) {
    if (g().phase === 'play' && g().turn && stage.at !== spot()) { stage.at = spot(); const t = g().turn, q = g().players[t.i]; if (q?.hands[t.h]) { hint = ''; await stage.focus(t.i, t.h, q.hands.length, Math.max(2, q.hands[t.h].c.length)); } }
    if (me !== run) return; const e = E.next(g()); if (!e) break; save(); if (e.e === 'turn') stage.at = spot(); if (e.e === 'reveal') stage.at = '';
    draw(); await show(e); if (me !== run) return; draw(); tellAll();
  }
  running = false; draw(); tellAll();
  if (g().phase === 'play' && g().turn) { say.hidden = true; if (!called || called !== spot()) { called = spot(); sfx.turn(); } }
  if (g().phase === 'end') { clearTimeout(timer); timer = setTimeout(() => { if (me === run) onward(); }, 4200); }
}
let called = ''; const spot = () => { const t = g()?.turn; return t ? `${g().round}.${t.i}.${t.h}.${g().players[t.i]?.hands.length}` : ''; };
async function onward() {                         // clear up and take bets again
  if (running || g()?.phase !== 'end') return; clearTimeout(timer); if (held) { timer = setTimeout(onward, 1000); return; } running = true; const me = run; say.hidden = true; draw(); await stage.clear(); if (me !== run) return;
  const n = g().players.length, lent = E.nextRound(g()); running = false; called = ''; save(); if (g().players.length !== n) await stage.sync(g());
  if (!g().players.length) return lobby(); if (g().phase === 'over') return finish(); open(lent); draw(); tellAll();
}
const open = (lent = []) => { stage.at = ''; speak(lent.length ? `${lent.map(name).join(' and ')}, the house lends you ${E.LOAN}.` : g().rounds && g().round === g().rounds ? 'Last hand. Place your bets!' : 'Place your bets', lent.length ? 5000 : 0); stage.look(null, .2); };
function bet(i, n, ready) {
  const G = g(), old = G.players[i]?.bet; if (running || !E.bet(G, i, n, ready)) return; if (n !== old) stage.bet(i, n); if (ready) sfx.tap(); save(); draw(); if (E.allReady(G)) deal(); else tellAll();
}
async function deal() { if (running || !E.start(g())) return; speak('No more bets', 1500); save(); g().players.forEach((p, i) => { if (!E.inPlay(p)) stage.bet(i, 0); }); go(); }          // chips of anyone sitting out go back
function insure(i, yes) { if (running || !E.insure(g(), i, yes)) return; if (yes) stage.insure(i, g().players[i].ins); save(); draw(); tellAll(); go(); }
async function act(i, what) {
  if (running) return; const e = E.act(g(), i, what); if (!e) return; const me = run; running = true; hint = ''; save(); draw(); const p = g().players[i];
  if (what === 'double') { speak('Doubling down', 1500); await stage.pile(i, e.h, p.hands[e.h].bet, p.hands.length); } if (what === 'split') { speak('Splitting', 1500); await stage.split(i, e.h, g()); } if (what === 'stand') sfx.tap(); if (me !== run) return; running = false; go();
}
function begin() {
  const list = (st.g ? st.g.players : st.people).map(({ pid, name, local }) => ({ pid, name, local })); if (!list.length) return; run++; running = false; clearTimeout(timer); st.g = E.newGame(list, st.rounds); played('blackjack'); called = ''; save(); stage.sync(g()); draw(); stage.wide(1500); open(); tellAll();
}
function lobby() { run++; running = false; clearTimeout(timer); if (st.g) st.people = everyone().map(({ pid, name, local }) => ({ pid, name, local })); st.g = null; say.hidden = true; stage.sync(E.newGame(st.people, 0)); stage.unfocus(); stage.lobby(); save(); draw(); tellAll(); }
async function finish() { draw(); tellAll(); stage.unfocus(); stage.lobby(); stage.face('happy', 6000); sfx.fanfare(); const r = E.ranking(g()); speak(r.length > 1 && r[0].n === r[1].n ? 'It’s a tie!' : `Congratulations, ${name(r[0].i)}!`, 9000); stage.burst(null, 200); await wait(700); stage.burst(null, 140); }

// ---- What floats over the table ----
const box = $('#marks'); let made = '', tags = [], sums = [];
function marks() {                                // totals and names, rebuilt when they change and moved every frame
  const G = g(); if (!G || G.phase === 'over') { box.replaceChildren(); made = ''; tags = []; sums = []; return; }
  const D = G.dealer, wantS = [], wantT = G.players.map((p, i) => {
    const mine = G.turn?.i === i && G.phase === 'play'; p.hands.forEach((x, k) => { if (x.c.length < 2 && !(G.phase === 'play' && x.split)) return; const nat = E.natural(x), r = x.res; wantS.push({ i, k, n: p.hands.length, c: x.c.length, cls: 'sum ' + (r ?? (mine && G.turn.h === k ? 'on' : '')), text: nat ? '21' : x.done || r ? String(E.total(x.c).n) : sum(x.c), small: r === 'bust' ? 'bust' : r === 'push' ? 'push' : p.hands.length > 1 ? '' : r === 'win' || r === 'natural' ? 'wins' : r === 'lose' ? 'loses' : '' }); });
    const staked = p.hands.reduce((a, x) => a + x.bet, 0), state = G.phase === 'bet' ? p.ready ? p.bet ? `Bets ${num(p.bet)}` : 'Sits out' : p.bet ? `${num(p.bet)} so far` : on(p) ? 'Betting' : 'Offline' : p.paid ? p.won > 0 ? `+${num(p.won)}` : p.won < 0 ? `−${num(-p.won)}` : 'Even' : E.inPlay(p) ? `Bet ${num(staked)}` : 'Sitting out';
    return { cls: 'tag' + (mine || (G.phase === 'bet' && !p.ready) ? ' on' : '') + (G.phase === 'play' && !mine ? ' dim' : ''), name: p.name, chips: num(p.chips - (G.phase === 'bet' ? p.bet : 0)), state, sc: p.paid ? p.won > 0 ? 'up' : p.won < 0 ? 'down' : '' : '' };
  });
  if (D.c.length) wantS.push({ d: true, c: D.c.length, cls: 'sum' + (E.total(D.c).n > 21 && D.open ? ' bust' : ''), text: sum(dealerSees()), small: D.open && E.total(D.c).n > 21 ? 'bust' : '' });
  const key = JSON.stringify([wantS, wantT]); if (key !== made) {
    made = key; tags = wantT.map(t => { const e = h('div', t.cls); const r = h('div'); r.append(h('b', '', t.name), h('span', '', t.chips)); e.append(r, h('small', t.sc, t.state)); return e; }); sums = wantS.map(s => { const e = h('div', s.cls, s.text); if (s.small) e.append(h('small', '', s.small)); e.at = s; return e; }); box.replaceChildren(...tags, ...sums);
  }
  follow();
}
function follow() { if (!stage || !g()) return; const base = innerHeight - 106; tags.forEach((e, i) => { const p = stage.tag(i); e.style.left = p.x + 'px'; e.style.top = Math.min(p.y, base - e.offsetHeight) + 'px'; }); for (const e of sums) { const s = e.at, p = s.d ? stage.dealerPoint(s.c) : stage.point(s.i, s.k, s.n, s.c); e.style.left = p.x + (s.d ? e.offsetWidth / 2 : 0) + 'px'; e.style.top = p.y + 'px'; } }

// ---- The bar along the bottom: controls for whoever is playing on this screen ----
const bar = $('#bar'), side = $('#panel'); let pressing = false, late = false, barKey = '';       // never swap a button away while a finger is on it
for (const e of [bar, side]) e.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (late) { late = false; draw(); } }));
const ADVICE = { hit: 'The book says hit.', stand: 'The book says stand.', double: 'The book says double.', split: 'The book says split.' };
const chipButton = (v, fn, off) => { const b = button('', 'chip', fn, off); b.setAttribute('aria-label', `Add ${v}`); b.append(chipCanvas(v)); return b; };
const title = (big, small) => { const d = h('div', 'who'); d.append(h('h2', '', big)); if (small) d.append(h('p', '', small)); return d; };
function controls() {
  const G = g(), out = [];
  if (G.phase === 'bet') {
    const i = G.players.findIndex(p => here(p) && !p.ready), p = G.players[i], some = G.players.some(q => q.ready && q.bet);
    if (p) { const left = p.chips - p.bet, add = v => () => { sfx.tap(); bet(i, p.bet + v, false); };
      out.push(title(p.name, p.bet ? `Betting ${num(p.bet)}` : p.local ? 'Tap chips to bet' : 'Phone offline, so bet here'), ...[5, 25, 100, 500].map(v => chipButton(v, add(v), left < v)));
      if (p.bet) out.push(button('Clear', '', () => bet(i, 0, false)), button(`Bet ${num(p.bet)}`, 'go', () => bet(i, p.bet, true))); else { if (p.last && p.last <= p.chips) out.push(button(`Same again: ${num(p.last)}`, 'go', () => bet(i, p.last, true))); if (G.players.length > 1) out.push(button('Sit out', '', () => bet(i, 0, true))); } }
    else { const w = G.players.filter(q => !q.ready).map(q => q.name); out.push(title(w.length ? `Waiting for ${w.length > 2 ? w.length + ' players' : w.join(' and ')}` : 'Nobody has bet', 'Place your bets on your phones')); if (some) out.push(button('Deal now', 'go', deal)); else if (!w.length) out.push(button('Bet again', 'go', () => { G.players.forEach(q => { q.ready = false; }); draw(); tellAll(); })); }
  } else if (G.phase === 'insure' && !running) {
    const i = G.players.findIndex(p => here(p) && E.inPlay(p) && p.ins === null), p = G.players[i];
    if (p) out.push(title(`${p.name}, insurance?`, `Pays 2 to 1 if the dealer has blackjack`), button(`Yes, for ${num(E.insurance(p))}`, '', () => insure(i, true)), button('No thanks', 'go', () => insure(i, false))); else out.push(title('Insurance?', 'Waiting for ' + G.players.filter(p => E.inPlay(p) && p.ins === null).map(p => p.name).join(' and ')));
  } else if (G.phase === 'play' && G.turn && !running) {
    const { i } = G.turn, p = G.players[i], can = E.moves(G), x = E.hand(G); if (!can || !p) return out; const many = p.hands.length > 1 ? `Hand ${G.turn.h + 1} of ${p.hands.length}` : '';
    if (here(p)) { out.push(title(p.name, hint || many || (p.local ? 'Your turn' : 'Phone offline, so play here')), button('Hit', 'go', () => act(i, 'hit')), button('Stand', 'go', () => act(i, 'stand'))); for (const [k, t] of [['double', 'Double'], ['split', 'Split']]) if (x.c.length === 2 && (k === 'double' || E.worth(x.c[0]) === E.worth(x.c[1]))) { const b = button(t, '', () => act(i, k), !can[k]); b.append(h('small', '', `${num(x.bet)} more`)); out.push(b); } out.push(button('Hint', '', () => { hint = ADVICE[E.advice(G)]; draw(); })); }
    else out.push(title(`${p.name}’s turn`, many || 'Playing on their phone'));
  } else if (G.phase === 'end' && !running) out.push(button(G.rounds && G.round >= G.rounds ? 'See who won' : 'Next hand', 'go', onward));
  return out;
}
const fitQr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return d; };
const joinBits = () => { const u = joinUrl(), p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); return [fitQr(u.href + '#' + st.code), p]; };
function draw() {
  if (pressing) { late = true; return; } const G = g(), playing = G && G.phase !== 'over'; side.hidden = !!playing; bar.hidden = !playing; $('#top').hidden = !playing;
  if (playing) { $('#round').textContent = G.rounds ? `Hand ${G.round} of ${G.rounds}` : `Hand ${G.round}`; bar.replaceChildren(...controls()); if (stage) marks(); return; }
  if (stage) marks(); const out = [];
  if (!G) {
    const n = st.people.length, list = h('div', 'people'), pick = h('div', 'pick'); st.people.forEach((p, i) => { const d = h('div'), x = button('✕', '', () => { st.people.splice(i, 1); if (!p.local) { blocked.add(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); } stage?.seats(st.people.length); save(); draw(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(h('span', '', p.name), x); list.append(d); });
    for (const [v, t] of [[10, '10 hands'], [20, '20 hands'], [0, 'No limit']]) { const b = button(t, '', () => { st.rounds = v; save(); draw(); }); b.setAttribute('aria-pressed', st.rounds === v); pick.append(b); }
    const join = h('div', 'join'), [qr, how] = joinBits(); join.append(qr, how); out.push(h('h1', '', 'Blackjack'), h('p', '', linked ? 'Scan with your phone’s camera to join. Up to five can play, but not the driver while driving.' : 'Connecting to the phone link. You can already play on this screen.'), join, list);
    if (n && n < E.SEATS) list.append(button('Add on this screen', 'add', addLocal)); if (!n) out.push(button('Play on this screen', '', addLocal));
    out.push(h('div', 'grow'), pick, button(n ? 'Start' : 'Waiting for players', 'go', begin, !n || !stage)); const fs = h('a', 'b', 'Go full screen'), r = h('div', 'row'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else {
    const r = E.ranking(G), ul = h('ol', 'rank'), top = r[0].n; r.forEach(x => { const p = G.players[x.i], li = h('li'), who = h('div', '', p.name); if (p.loan || p.best) who.append(h('small', '', p.loan ? `after paying back ${num(p.loan)}` : `best hand +${num(p.best)}`)); li.append(who, h('span', '', num(x.n))); ul.append(li); });
    const tie = r.filter(x => x.n === top).length > 1; out.push(h('h2', '', r.length === 1 ? top > E.START ? 'You beat the house!' : top === E.START ? 'All square' : 'The house wins' : tie ? 'It’s a tie!' : `${name(r[0].i)} wins!`), h('p', '', `After ${G.rounds} hands, starting with ${num(E.START)} chips each:`), ul, h('div', 'grow'), button('Play again', 'go', begin), button('Change players or length', '', lobby), button('Arcade', '', leave));
  }
  side.replaceChildren(...out);
}
const leave = () => { location.href = '../'; };

// ---- Pop-ups ----
let popped = null; const close = () => { popped?.remove(); popped = null; held = false; }, show_ = (head, fill, shut = 'Close') => { close(); held = true; popped = h('div', 'pop'); const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', head)); fill(c); c.append(button(shut, '', close)); popped.append(c); popped.onclick = e => { if (e.target === popped) close(); }; document.body.append(popped); };
function addLocal() {
  let n = 1; while (st.people.some(p => p.name === `Player ${n}`)) n++; const f = h('input'); f.maxLength = 12; f.value = `Player ${n}`; f.setAttribute('aria-label', 'Name'); f.onfocus = () => f.select();
  const add = () => { if (st.people.length < E.SEATS) st.people.push({ pid: random(20), name: f.value.trim() || `Player ${n}`, local: true }); stage?.seats(st.people.length); sfx.joined(); save(); close(); draw(); }; f.onkeydown = e => { if (e.key === 'Enter') add(); };
  show_('Who’s playing here?', c => c.append(h('p', '', 'They’ll use the buttons on this screen. Tap the name to change it.'), f, button('Add', 'go', add)), 'Cancel');
}
const help = () => show_('How to play', c => ['Get closer to 21 than the dealer without going over. Picture cards count as 10, and an ace is 1 or 11.', 'Hit takes another card. Stand keeps what you have.', 'Double puts down the same bet again for exactly one more card. Split turns a pair into two hands, each with its own bet.', 'An ace and a ten-value card straight away is blackjack, and pays 3 to 2, rounded up to the next 5. Other wins pay 1 to 1. A tie gives your bet back.', 'The dealer takes cards up to 16 and stands on 17 or more.', 'Everyone starts with 1,000 play chips. If you run out, the house lends you 500, which comes off your score at the end.'].forEach(t => c.append(h('p', '', t))));
$('#menu').onclick = () => show_('Menu', c => { c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Join or reconnect a phone', '', () => show_('Scan to join', d => d.append(...joinBits()))),
  button('Remove a player', '', () => show_('Who’s leaving?', d => g().players.forEach((p, i) => { if (!p.gone) d.append(button(p.name, '', () => { close(); remove(p); })); }))), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave), h('p', '', 'Your game is saved on this screen for 12 hours.')); });
async function remove(p) { const G = g(), i = G.players.indexOf(p); if (i < 0) return; if (!p.local) { blocked.add(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); } E.leave(G, i); save(); if (!G.players.length) return lobby(); if (G.phase === 'bet') { await stage.sync(G); draw(); tellAll(); if (E.allReady(G)) deal(); } else go(); }

// ---- Go ----
draw();
try { stage = await (await import('./stage.js')).makeStage($('#c'), () => ({ left: 0, top: 0, right: side.hidden || innerHeight > innerWidth ? 0 : side.offsetWidth, bottom: bar.hidden ? innerHeight > innerWidth ? side.offsetHeight : 0 : 100 + 58 })); }
catch (e) { console.error(e); show_('This screen can’t draw the game', c => c.append(h('p', '', 'Blackjack needs 3D graphics. Close other tabs, then reload the page.'))); throw e; }
stage.after = follow; if (dev) window.bj = { E, get st() { return st; }, stage, go, draw, get running() { return running; } };       // for the tests
if (g() && g().phase !== 'over') { await stage.sync(g()); await stage.wide(1); if (g().phase === 'bet') open(); go(); } else { stage.seats((g()?.players ?? st.people).length); stage.lobby(); }
$('#c').classList.add('ready'); draw();
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('blackjack' + st.code, 'car', hear, up => { linked = up; draw(); if (up) tellAll(); });
