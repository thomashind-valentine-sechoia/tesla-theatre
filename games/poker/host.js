// The car screen. It deals and keeps the real game; each phone is sent only its own cards.
import * as E from './engine.js';
import { GAMES, MIXES, LIMITS, PACES, SEATS, STACK } from './games.js';
import { decide, toSwap, dropWhich, winning } from './bot.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'poker-game', AWAY = 17000, PATIENCE = 45000, BOTS = ['Ada', 'Dex', 'Nell', 'Otis', 'Vera'], fmt = n => n.toLocaleString('en-GB');
let st, link, linked = false, stage, seq = Date.now(), paused = false, was = '', busy = false, odds = null, sent = [], inbox = [], kick = null, loop = 0, skip = false;
const seen = new Map(), acks = new Map(), blocked = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], opts: { game: 'holdem', limit: 'own', pace: 'steady' }, g: null };
history.replaceState(null, '', location.search + '#' + st.code);
const people = () => st.g ? st.g.players : st.people, name = i => people()[i]?.name ?? '', titleOf = k => (GAMES[k] ?? MIXES[k]).name;
const on = p => p.bot || Date.now() - (seen.get(p.pid) || 0) < AWAY;
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Talking to phones ----
const didText = p => { const d = p.did; if (p.out) return p.out === 'left' ? 'Left' : 'Out of chips'; if (p.folded) return 'Folded'; if (p.swapped !== null && p.swapped !== undefined && st.g.phase === 'draw') return p.swapped ? `Swapped ${p.swapped}` : 'Kept all'; if (!d) return ''; return { check: 'Checks', call: 'Calls', bet: `Bets ${fmt(d.n)}`, raise: `Raises to ${fmt(d.n)}`, allin: 'All in', small: 'Small blind', big: 'Big blind', bring: 'Has to open' }[d.k] ?? ''; };
function snapshot(i) {
  const G = st.g, p = people()[i], base = { t: 's', phase: G ? G.phase : 'lobby', you: { i, name: p.name } }; if (!G) return base;
  const waiting = G.phase === 'draw' ? G.turn === i : G.phase === 'discard' && G.need.includes(i), s = waiting ? E.swaps(G) : null;
  return { ...base, hand: G.hand, game: G.now && titleOf(G.now), key: G.now, limit: LIMITS[G.betting], tip: GAMES[G.now]?.tip, blinds: E.blinds(G), stakes: stakes(G, ...E.blinds(G)), stud: !!GAMES[G.now]?.stud, board: G.board, pot: E.potNow(G), turn: G.turn,
    you: { ...base.you, chips: p.chips, bet: p.bet, folded: p.folded, out: p.out ?? null, cards: p.cards, shown: p.shown, refills: p.refills }, made: p.folded || G.phase === 'choose' ? '' : E.madeSoFar(G, i),
    legal: E.legal(G, i), swap: s && { n: s.discard ?? s.draw, exact: !!s.discard, left: s.of ?? 0 },
    players: G.players.map(q => ({ name: q.name, chips: q.chips, folded: q.folded, out: q.out ?? null, did: didText(q) })),
    win: G.phase === 'next' && G.shown ? { shares: G.shown.shares.map(({ i, n, text, side }) => ({ i, n, text, side })) } : null, can: G.phase === 'next' && !p.shown && !!p.cards.length && !(G.open && !p.folded),
    over: G.phase === 'over' ? E.standings(G).map(({ i, worth }) => ({ i, worth })) : null };
}
const tell = i => { const p = people()[i]; if (!p || p.bot) return; if (!busy || !sent[i]) sent[i] = snapshot(i); link?.send(p.pid, { ...sent[i], seq: ++seq, ack: acks.get(p.pid) }); };   // while cards are moving, phones don't hear the result early
const tellAll = () => people().forEach((_, i) => tell(i));
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  let i = people().findIndex(p => p.pid === m.pid);
  if (m.a === 'hi') {
    const who = String(m.name || '').trim().slice(0, 12) || 'Player';
    if (i < 0 && st.g) {
      const seat = Number.isInteger(m.claim) && people()[m.claim];
      if (seat && !seat.bot && !seat.out && !on(seat)) { seat.pid = m.pid; i = m.claim; save(); }
      else return link.send(m.pid, { t: 'no', why: 'started', seats: people().flatMap((p, k) => on(p) || p.out ? [] : [{ i: k, name: p.name }]) });
    }
    if (i < 0) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (people().length >= SEATS) { const b = people().findIndex(p => p.bot); if (b < 0) return link.send(m.pid, { t: 'no', why: 'full' }); st.people.splice(b, 1); }
      st.people.push({ pid: m.pid, name: who }); i = st.people.length - 1; sfx.joined();
    } else if (!st.g) people()[i].name = who;
    seen.set(m.pid, Date.now()); save(); panel(); return tell(i);
  }
  if (i < 0 || !st.g) return;
  seen.set(m.pid, Date.now());
  if (acks.get(m.pid)?.id === m.id) return tell(i);   // a repeat of something already done
  if (m.hand !== st.g.hand || busy) { if (m.hand !== st.g.hand) { acks.set(m.pid, { id: m.id, ok: false }); tell(i); } return; }     // mid-animation: the phone asks again shortly
  const G = st.g; let ev = null;
  if (m.a === 'act') ev = E.act(G, i, m.k, m.to); else if (m.a === 'swap') ev = E.swap(G, i, m.at); else if (m.a === 'toss') ev = E.toss(G, i, m.at);
  else if (m.a === 'choose') ev = E.chooseGame(G, i, m.key) && { e: 'chosen' }; else if (m.a === 'show') ev = E.show(G, i); else if (m.a === 'next' && G.phase === 'next') { skip = true; ev = { e: 'skip' }; }
  acks.set(m.pid, { id: m.id, ok: !!ev }); if (ev) push(ev); else tell(i);
}
setInterval(() => { check(); tellAll(); }, 4000);
const check = () => { const now = people().map(p => p.name + on(p)).join() + linked; if (now !== was) { was = now; panel(); if (st.g) tags(); } };

// ---- Playing the hand: one thing at a time, each shown before the next begins ----
const push = ev => { inbox.push(ev); if (st.g) { save(); tellAll(); } kick?.(); };
const pause = ms => new Promise(done => { const t = setTimeout(() => { kick = null; done(); }, ms); kick = () => { clearTimeout(t); kick = null; done(); }; });
const sync = () => { const G = st.g, P = G.players; stage.chips(P.map(p => p.chips)); stage.bets(P.map(p => p.bet)); stage.pot(G.pot); tags(); };
async function run() {
  const me = ++loop, G = st.g, live = () => me === loop && st.g === G; let since = 0;
  while (live()) {
    if (paused) { await pause(1000); continue; }
    if (inbox.length) { since = 0; busy = true; const ev = inbox.shift(); await animate(G, ev); if (!live()) return; busy = false; if (!inbox.length) tellAll(); continue; }
    const quick = !G.players.some(p => !p.bot && !p.out); stage.pace(quick ? .55 : 1);
    if (G.phase === 'go') { busy = true; const ev = E.step(G); save(); await animate(G, ev); if (!live()) return; busy = false; if (G.phase !== 'go') { tags(); tellAll(); } since = 0; continue; }
    if (G.phase === 'next') {
      if (G.hand && !skip && !since) { since = Date.now(); tellAll(); $('#next').hidden = false; await pause(G.results ? quick ? 4000 : 8500 : 3600); if (inbox.length && !skip) { since = 0; } continue; }
      skip = false; since = 0; $('#next').hidden = true; busy = true; put(); odds = null; stage.turn(-1); stage.pot(0); await stage.tidy(); if (!live()) return; E.nextHand(G); save(); title(); busy = false;
      if (G.phase !== 'over') { sync(); await stage.button(G.button); if (stage.closed) { stage.closed = false; stage.close(false); } } continue;
    }
    if (G.phase === 'over') { finish(); return; }
    if (!since) { since = Date.now(); tags(); title(); stage.turn(G.phase === 'discard' ? -1 : G.turn); tellAll(); }
    const who = G.phase === 'discard' ? G.need.find(i => G.players[i].bot || !on(G.players[i])) ?? G.need[0] : G.turn, p = G.players[who], lost = !p.bot && !on(p) && Date.now() - since > PATIENCE;
    if (p.bot || lost) {
      if (p.bot) { await pause(quick ? 350 : 750 + Math.random() * 1100); if (!live() || paused || inbox.length) continue; }
      let ev; if (G.phase === 'choose') { const k = Object.keys(GAMES); ev = E.chooseGame(G, who, p.bot ? k[Math.floor(Math.random() * k.length)] : 'holdem') && { e: 'chosen' }; }
      else if (G.phase === 'bet') { const d = p.bot ? decide(G, who) : [E.legal(G, who).check ? 'check' : 'fold']; ev = E.act(G, who, ...d); }
      else if (G.phase === 'draw') ev = E.swap(G, who, p.bot ? toSwap(G.now, p.cards.map(c => c.c), E.swaps(G).of) : []);
      else ev = E.toss(G, who, dropWhich(G, who, E.swaps(G).discard));
      if (ev) push(ev); continue;
    }
    await pause(1500);
  }
}
async function animate(G, ev) {
  if (!ev) return; stage.turn(-1); const P = G.players;
  switch (ev.e) {
    case 'post': title(); stage.slots(GAMES[G.now].plan.some(s => s.board)); stage.chips(P.map(p => p.chips)); await Promise.all(ev.paid.map(x => stage.bet(x.i, x.n))); sync(); break;
    case 'deal': tags(); await stage.deal(ev.cards.map(x => ({ i: x.i, c: x.c, up: x.up }))); if (G.open) { await flip(G); odds = winning(G); } tags(); break;
    case 'bring': case 'act': if (ev.e === 'act' && ev.k === 'fold') { tags(); await stage.fold(ev.i); break; } if (!ev.n) { sfx.knock(); tags(); await stage.wait(320); break; }
      stage.chips(P.map(p => p.chips)); tags(); if (ev.allin) sfx.allin(); await stage.bet(ev.i, ev.n); sync(); if (ev.allin) await stage.wait(500); break;
    case 'collect': tags(); await stage.wait(250); if (ev.back) { stage.bets(ev.from.map((n) => n)); await stage.back(ev.back.i, ev.back.n); } stage.bets(P.map(() => 0)); await stage.toPot(ev.from); sync(); await stage.wait(200); break;
    case 'board': await stage.board(ev.cards, G.open && P.length); if (G.open) odds = winning(G); tags(); await stage.wait(G.open ? 900 : 150); break;
    case 'open': tags(); stage.closed = true; stage.close(true); await flip(G); odds = winning(G); tags(); await stage.wait(1400); break;
    case 'swap': tags(); await stage.swap(ev.i, ev.at); await stage.wait(200); break;
    case 'toss': await stage.toss(ev.i, ev.at); tags(); break;
    case 'show': odds = null; texts = Object.fromEntries(ev.results.map(r => [r.i, r.text])); for (const i of ev.order) { await stage.reveal(i, P[i].cards.map(c => c.c)); shownTo.add(i); tags(); await stage.wait(420); } await stage.wait(500); break;
    case 'win': await won(G, ev); break;
    case 'reveal': await stage.reveal(ev.i, P[ev.i].cards.map(c => c.c)); break;
  }
}
const flip = G => Promise.all(E.inHand(G).map((i, k) => stage.reveal(i, G.players[i].cards.map(c => c.c), k * 160)));
let texts = {}; const shownTo = new Set(), winners = new Set();
async function won(G, w) {
  const by = new Map(); for (const s of w.shares) by.set(s.i, (by.get(s.i) || 0) + s.n); const ids = [...by.keys()], names = ids.map(name), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  winners.clear(); ids.forEach(i => winners.add(i)); tags(); stage.plain();
  if (w.shares[0].cards && !w.only) stage.best(w.shares.map(s => [s.i, G.players[s.i].cards.flatMap((c, k) => s.cards.includes(c.c) ? [k] : [])]), G.board.flatMap((c, k) => w.shares.some(s => s.cards.includes(c)) ? [k] : []));
  const what = w.name ? ` the ${w.name}` : ` ${fmt(w.n)}`, low = w.shares.filter(s => s.side === 'low'), top = w.shares.filter(s => s.side !== 'low');
  if (w.only) put(`${list} takes back ${fmt(w.n)}`, 'Nobody else could match it');
  else if (low.length) put(ids.length > 1 ? `${list} split ${fmt(w.n)}` : `${list} wins both halves`, `High: ${[...new Set(top.map(s => name(s.i)))].join(' and ')}, ${lower(top[0].text)}. Low: ${[...new Set(low.map(s => name(s.i)))].join(' and ')}, ${low[0].text}`);
  else put(`${list} ${ids.length > 1 ? 'split' : w.name ? 'wins' : 'wins'}${what}`, (w.name ? `${fmt(w.n)} with ` : '') + (w.shares[0].text ? w.name ? lower(w.shares[0].text) : w.shares[0].text : 'Everyone else folded'));
  sfx.win(w.n > G.players.length * STACK * .3); stage.pot(G.pot); await stage.win(ids.map(i => ({ i, n: by.get(i) }))); stage.chips(G.players.map(p => p.chips)); tags(); if (!w.last) await stage.wait(2600);
}
const lower = t => t[0] === 'A' && t[1] === ' ' ? 'a' + t.slice(1) : /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;

// ---- What the car screen says ----
const say = $('#say'); function put(t, p) { say.hidden = !t; if (!t) { winners.clear(); texts = {}; shownTo.clear(); return; } const a = h('h2', '', t), out = [a]; if (p) out.push(h('p', '', p)); say.replaceChildren(...out); say.style.animation = 'none'; void say.offsetWidth; say.style.animation = ''; }
function title() {
  const G = st.g, play = G && G.phase !== 'over'; $('#title').hidden = $('#right').hidden = !play; if (!play) return; const [a, b] = E.blinds(G);
  $('#title h2').textContent = G.phase === 'choose' ? MIXES.choice.name : G.now ? titleOf(G.now) : titleOf(G.game); const every = PACES[G.pace].every, more = every ? every - (G.hand - 1) % every : 0;
  $('#title p').textContent = `${G.game === 'horse' ? 'HORSE. ' : ''}${G.betting ? LIMITS[G.betting] + '. ' : ''}${stakes(G, a, b)}${every ? more === 1 ? ', rising next hand' : `, rising in ${more} hands` : ''}`;
}
const stakes = (G, a, b) => G.betting === 'fixed' ? `Bets of ${b} and ${b * 2}` : G.now && GAMES[G.now].stud ? `Bets from ${b}` : `Blinds ${a} and ${b}`;
const box = $('#tags'); let built = '';
function tags() {
  const G = st.g, P = G && G.phase !== 'over' ? G.players : [], key = P.map(p => p.pid).join(); if (key !== built) { built = key; box.replaceChildren(...P.flatMap(() => [h('div', 'tag'), h('div', 'amt num')])); }
  P.forEach((p, i) => {
    const t = box.children[i * 2], a = box.children[i * 2 + 1], turn = ['bet', 'draw', 'choose'].includes(G.phase) ? G.turn === i && !busy : G.phase === 'discard' && G.need.includes(i), o = odds && !p.folded && odds[i] !== undefined;
    t.className = `tag${turn ? ' turn' : ''}${winners.has(i) ? ' won' : ''}${p.folded || p.out ? ' gone' : ''}`;
    const line = !p.bot && !p.out && !on(p) ? 'Phone offline' : shownTo.has(i) && texts[i] ? texts[i] : turn ? { choose: 'Choosing the game', draw: 'Swapping cards', discard: 'Throwing away' }[G.phase] ?? (p.bot ? 'Thinking' : 'To play') : G.phase === 'next' && !p.folded ? '' : p.did?.k === 'allin' && !p.folded && !p.out ? '' : didText(p), k = [p.name, p.chips, line, o && odds[i], winners.size > 0].join('|');
    if (t.dataset.k !== k) { t.dataset.k = k; t.replaceChildren(h('b', '', p.name), h('i', 'num', p.out ? '' : p.chips ? fmt(p.chips) : p.folded || winners.size ? '0' : 'All in'), ...(o ? [h('div', 'odds num', Math.round(odds[i] * 100) + '%')] : []), h('span', '', line)); }
    a.textContent = p.bet ? fmt(p.bet) : '';
  });
  $('#pot').textContent = P.length && G.pot && say.hidden ? `Pot ${fmt(E.potNow(G))}` : ''; place();
}
function place() {                                // names sit on the rail, whatever the shape of the screen
  const G = st.g; if (!stage || !G || G.phase === 'over') return; const W = innerWidth, H = innerHeight;
  G.players.forEach((p, i) => { const t = box.children[i * 2], a = box.children[i * 2 + 1]; if (!t) return; const at = stage.at('tag', i), up = at.y < H / 2 + 60, w = t.offsetWidth, hh = t.offsetHeight; const x = Math.max(8, Math.min(W - w - 8, at.x - w / 2)), y = Math.max(8, Math.min(H - hh - 8, up ? at.y - hh : at.y)); t.style.transform = `translate(${x}px,${y}px)`; const b = stage.at('bet', i); a.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,0)`; });
  const c = stage.at('pot'); $('#pot').style.transform = `translate(${c.x}px,${c.y}px) translate(-50%,-30%)`; say.style.top = Math.min(H - say.offsetHeight - 10, G.board.length ? c.y - H * .085 : H * .43) + 'px';
}

// ---- The side panel: joining, and the end of a game ----
const side = $('#panel'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
const fitQr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return d; };
const joinBits = () => { const u = joinUrl(), p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); return [fitQr(u.href + '#' + st.code), p]; };
function panel() {
  if (pressing) { waiting = true; return; }
  const G = st.g, out = []; side.hidden = !!G && G.phase !== 'over'; if (side.hidden) return;
  if (!G) {
    const n = st.people.length, o = st.opts, who = h('div'); who.id = 'people';
    st.people.forEach((p, i) => { const d = h('div'), x = button('✕', '', () => { st.people.splice(i, 1); if (!p.bot) { blocked.add(p.pid); link?.send(p.pid, { t: 'no', why: 'removed' }); } save(); panel(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(h('span', '', p.name + (on(p) ? '' : ' (offline)')), x); who.append(d); });
    const pick = button('', '', chooser); pick.id = 'pick'; pick.append(h('span', '', titleOf(o.game)), h('small', '', `${o.limit === 'own' ? (GAMES[o.game] ? LIMITS[GAMES[o.game].limit] : o.game === 'horse' ? LIMITS.fixed : 'Usual betting') : LIMITS[o.limit]}, ${PACES[o.pace].note[0].toLowerCase() + PACES[o.pace].note.slice(1)}`), h('em', '', 'Change'));
    out.push(h('h1', '', 'Poker'), h('p', '', linked ? 'Scan with your phone’s camera to join. Your cards stay on your phone. Two to six can play, but not the driver while driving.' : 'Connecting to the phone link.'), ...joinBits(), pick, h('div', 'grow')); if (n) out.push(who);
    if (n < SEATS) out.push(button('Add a player run by the car', '', () => { const free = BOTS.find(x => !st.people.some(p => p.name === x)) ?? 'Player'; st.people.push({ pid: random(20), name: free, bot: true }); save(); panel(); }));
    out.push(button(n > 1 && st.people.some(p => !p.bot) || n > 1 && dev ? `Deal in ${n} players` : n ? n > 1 ? 'Waiting for a phone' : 'Waiting for one more player' : 'Waiting for players', 'go', start, n < 2 || !st.people.some(p => !p.bot) && !dev));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); const r = h('div', 'row'); r.append(fs, button('How to play', '', help), button('Arcade', '', leave)); out.push(r);
  } else {
    const s = E.standings(G), t = h('table', 'num'); s.forEach(x => { const r = h('tr'); r.append(h('td', '', x.name), h('td', '', PACES[G.pace].every ? x.worth ? fmt(x.worth) : x.out === 'left' ? 'Left' : 'Out' : x.worth === STACK ? 'Even' : (x.worth > STACK ? 'Up ' : 'Down ') + fmt(Math.abs(x.worth - STACK)))); t.append(r); });
    out.push(h('h2', '', s[0].worth === s[1]?.worth ? 'All square' : `${s[0].name} wins!`), h('p', '', `${titleOf(G.game)}, after ${G.hand - (G.cut ? 1 : 0)} full ${G.hand - (G.cut ? 1 : 0) === 1 ? 'hand' : 'hands'}`), t, h('div', 'grow'), button('Play again', 'go', start), button('Change players or game', '', lobby), button('Arcade', '', leave));
  }
  side.replaceChildren(...out);
}
function chooser() {
  const o = st.opts, draw = c => {
    const cols = h('div', 'cols'), tile = k => { const b = button(titleOf(k), '', () => { o.game = k; save(); draw(c); }); b.setAttribute('aria-pressed', o.game === k); return b; };
    for (const g of ['Shared cards', 'Stud', 'Draw']) { const d = h('div'); d.append(h('h3', '', g), ...Object.keys(GAMES).filter(k => GAMES[k].group === g).map(tile)); cols.append(d); }
    const d = h('div'); d.append(h('h3', '', 'A mix'), ...Object.keys(MIXES).map(tile)); cols.append(d); const tip = h('p', '', (GAMES[o.game] ?? MIXES[o.game]).tip); tip.id = 'tip';
    const seg = (list, now, set) => { const s = h('div', 'seg'); for (const [k, t, small] of list) { const b = button('', '', () => { set(k); save(); draw(c); }); b.append(h('span', '', t)); if (small) b.append(h('small', '', small)); b.setAttribute('aria-pressed', now === k); s.append(b); } return s; };
    const two = h('div', 'two'), a = h('div'), b = h('div'); a.append(h('h3', '', 'Betting'), seg([['own', 'Usual', 'By game'], ['none', 'No limit', 'Bet it all'], ['pot', 'Pot limit', 'Up to the pot'], ['fixed', 'Fixed', 'Set amounts']], o.limit, k => { o.limit = k; })); b.append(h('h3', '', 'Pace'), seg(Object.entries(PACES).map(([k, p]) => [k, p.name, p.note]), o.pace, k => { o.pace = k; })); two.append(a, b);
    c.replaceChildren(h('h2', '', 'Choose your poker'), cols, tip, two, button('Done', 'go', close));
  };
  show('', c => { c.className = 'wide'; draw(c); }, true);
}
async function begin(quick) { busy = false; inbox = []; skip = false; odds = null; sent = []; put(); built = ''; stage.seats(st.g.players.length); panel(); title(); await stage.play(quick); run(); }
const start = () => { if (st.g) st.people = back(); st.g = E.newGame(st.people, st.opts); played('poker'); save(); begin(); };
const back = () => st.g.players.map(({ pid, name, bot }) => ({ pid, name, bot }));
const lobby = () => { loop++; kick?.(); st.people = back(); st.g = null; put(); busy = false; odds = null; sent = []; title(); tags(); stage.lobby(); save(); panel(); tellAll(); };
const finish = () => { busy = false; put(); odds = null; sent = []; save(); title(); tags(); stage.turn(-1); stage.clear(true); stage.lobby(); panel(); tellAll(); sfx.fanfare(); stage.burst(0, 0, 120); };
const leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (t, fill, bare) => { paused = !!st.g; const c = h('div'); c.setAttribute('role', 'dialog'); if (t) c.append(h('h2', '', t)); fill(c); if (!bare) c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; paused = false; kick?.(); panel(); };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => ['Your cards appear only on your phone. The shared cards, chips and pot are on this screen.', 'When it’s your turn, your phone buzzes. Check or call to stay in, raise to put the pressure on, or fold.', `Everyone starts with ${fmt(STACK)} play chips. ${PACES[st.opts.pace].every ? 'Run out and you’re out. The last player with chips wins.' : 'Run out and you get a refill, which counts against you at the end.'}`, `${titleOf((st.g ?? st.opts).game)}: ${(GAMES[(st.g ?? st.opts).game] ?? MIXES[(st.g ?? st.opts).game]).tip}`, 'From best to worst: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, a pair, high card.'].forEach(t => c.append(h('p', '', t))));
$('#next').onclick = () => { if (st.g?.phase === 'next') { skip = true; kick?.(); } };
$('#menu').onclick = () => show('Paused', c => {
  c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Reconnect a phone', '', () => show('Scan to get back in', d => d.append(...joinBits()))),
    button('Remove a player', '', () => show('Who’s leaving?', d => { d.append(h('p', '', 'They fold, and their chips leave the table.')); E.alive(st.g).forEach(i => d.append(button(name(i), '', () => { if (busy) { setTimeout(() => out(i), 1500); } else out(i); close(); }))); })), button('Finish and see who’s ahead', '', () => { close(); loop++; kick?.(); st.g.cut = st.g.phase !== 'next'; for (const p of st.g.players) { p.chips += p.total && st.g.phase !== 'next' ? p.total : 0; p.total = p.bet = 0; } st.g.phase = 'over'; finish(); }), button('Back to Arcade', '', leave));
  c.append(h('p', '', 'The game waits while this is open, and stays saved on this screen for six hours.'));
});
const out = i => { const G = st.g, had = !G.players[i].folded; E.remove(G, i); if (had && G.players[i].folded) stage.fold(i); push({ e: 'left' }); tags(); };

// ---- Go ----
panel();
try { stage = await (await import('./stage.js')).makeStage($('#c'), () => ({ left: 0, right: side.hidden ? 0 : side.offsetWidth, top: side.hidden ? innerHeight * .075 : 0, bottom: side.hidden ? innerHeight * .05 : 0 })); }
catch (e) { console.error(e); show('This screen can’t draw the game', c => c.append(h('p', '', 'Poker needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, the other Arcade games should.'))); throw e; }
stage.onmove = place;
if (dev) window.poker = { E, get st() { return st; }, stage, push, begin, get busy() { return busy; } };     // for the tests
if (st.g && st.g.phase !== 'over') { const G = st.g; stage.seats(G.players.length); stage.slots(!!GAMES[G.now]?.plan.some(s => s.board)); stage.restore({ hands: G.players.map(p => p.folded ? [] : p.cards.map(c => c.up || G.open || p.shown ? c.c : null)), board: G.board }); begin(true); stage.button(G.button); sync(); if (G.open && G.phase === 'go' && !G.wins) odds = winning(G); } else { stage.lobby(); panel(); }
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('poker' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); });
