// The car screen. It runs the real game; phones send their answers and votes, and get back only what they may see.
import * as E from './engine.js';
import { DECK } from './deck.js';
import { COLORS } from './stage.js';
import { connect, random } from '../verba/link.js';
import qrcode from '../verba/vendor/qrcode.mjs';
import * as sfx from './sound.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), h = (t, c, x, ...kids) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined && x !== null) e.textContent = x; e.append(...kids); return e; };
const button = (text, cls, fn, off) => { const b = h('button', cls, text); b.type = 'button'; b.disabled = !!off; if (fn) b.onclick = fn; return b; };
const SAVE = 'porkies-game', AWAY = 17000, NAMES = ['Hamlet', 'Crackling', 'Trotsky', 'Sir Oinks', 'Gammon', 'Truffles'], people = () => st.g ? st.g.players : st.people;
let st, link, linked = false, stage, seq = Date.now(), minds = [], was = '', paused = false;
const seen = new Map(), acks = new Map(), blocked = new Set();
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
try { const old = JSON.parse(localStorage.getItem(SAVE)); if (old && Date.now() - old.at < 6 * 36e5) st = old; } catch {}
const asked = location.hash.slice(1);             // "Go full screen" carries the code across
if (!st || (/^\w{8}$/.test(asked) && asked !== st.code)) st = { code: /^\w{8}$/.test(asked) ? asked : random(8), people: [], length: 'medium', g: null, recent: [] };
try { if (!st.recent.length) st.recent = JSON.parse(localStorage.getItem('porkies-seen')) || []; } catch {}
history.replaceState(null, '', location.search + '#' + st.code);

const g = () => st.g, name = i => people()[i]?.name ?? '', on = p => p.bot || Date.now() - (seen.get(p.pid) || 0) < AWAY;
const away = () => people().flatMap((p, i) => on(p) ? [] : [i]);
const names = l => l.length < 2 ? l.map(name).join('') : l.slice(0, -1).map(name).join(', ') + ' and ' + name(l.at(-1));
const pies = n => `${n} ${n === 1 ? 'pie' : 'pies'}`;
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
const joinUrl = () => new URL('join/' + (dev ? location.search : ''), location.href.split('#')[0]);

// ---- Talking to phones ----
const snapshot = i => {
  const G = g(), p = people()[i], base = { t: 's', seq: ++seq, phase: G ? G.phase : 'lobby', you: { i, name: p.name }, ack: acks.get(p.pid) };
  if (!G) return base;
  const s = { ...base, round: G.round, last: E.last(G), left: Math.max(0, Math.round(G.t * 1000)), topic: G.topic, you: { ...base.you, score: p.score, ideas: p.ideas } };
  if (G.phase === 'pick') Object.assign(s, { picker: G.picker, who: name(G.picker), topics: G.picker === i ? G.topics : [] });
  if (G.phase === 'write') Object.assign(s, { q: G.q.q, lie: G.lies[i] ?? null, idea: G.ideas[i] ?? null });
  if (G.phase === 'vote') Object.assign(s, { q: G.q.q, opts: G.opts.map((o, k) => ({ text: o.text, mine: E.mine(G, i, k) })), vote: G.votes[i] ?? null, likes: G.likes[i] ?? [] });
  if (G.phase === 'show') { const o = G.opts[E.showing(G)], v = E.voters(G, E.showing(G)); Object.assign(s, { text: o.text, picked: v.includes(i), open: G.open, n: G.shown }); if (G.open) Object.assign(s, { real: !!o.true, by: o.by.map(name), mine: o.by.includes(i), fooled: v.map(name) }); }
  if (G.phase === 'result') Object.assign(s, { q: G.q.q, a: G.q.a, fact: G.q.fact, gain: G.gains[i] || 0, ready: G.ready.includes(i) });
  if (G.phase === 'over') s.over = { won: G.over.win.includes(i), win: names(G.over.win), score: p.score };
  return s;
};
const tell = i => { const p = people()[i]; if (p && !p.bot && !p.gone) link?.send(p.pid, snapshot(i)); };
const tellAll = () => people().forEach((_, i) => tell(i));
function hear(m) {
  if (typeof m.pid !== 'string' || !/^\w{20}$/.test(m.pid)) return;
  let i = people().findIndex(p => p.pid === m.pid && !p.gone); const G = g();
  if (m.a === 'hi') {
    const who = E.tidy(m.name).slice(0, 12).trim() || 'Player';
    if (i < 0 && G) {
      const seat = Number.isInteger(m.claim) && people()[m.claim];
      if (seat && !seat.bot && !seat.gone && !on(seat)) { seat.pid = m.pid; i = m.claim; save(); }
      else if (m.fresh && G.phase !== 'over' && G.players.length < E.MAX) { G.players.push(E.player({ pid: m.pid, name: who })); i = G.players.length - 1; stage?.seats(G.players.length); sfx.oink(i); seen.set(m.pid, Date.now()); changed(); }
      else { if (blocked.delete(m.pid)) return; return link.send(m.pid, { t: 'no', why: 'started', room: G.phase !== 'over' && G.players.length < E.MAX, seats: people().flatMap((p, k) => on(p) || p.gone ? [] : [{ i: k, name: p.name }]) }); }
    }
    if (i < 0) {
      if (blocked.delete(m.pid)) return;          // a removed phone's last hello
      if (people().length >= E.MAX) { const b = people().findIndex(p => p.bot); if (b < 0) return link.send(m.pid, { t: 'no', why: 'full' }); st.people.splice(b, 1); }
      st.people.push({ pid: m.pid, name: who }); i = st.people.length - 1; sfx.oink(i); stage?.seats(st.people.length);
    } else if (!G) people()[i].name = who;
    seen.set(m.pid, Date.now()); save(); panel(); return tell(i);
  }
  if (i < 0 || !G) return;
  seen.set(m.pid, Date.now());
  if (acks.get(m.pid)?.id === m.id) return tell(i);   // a repeat of something already done
  let ok = false, why; const k = m.k;
  if (m.a === 'topic') ok = E.choose(G, i, m.topic, DECK);
  else if (m.a === 'lie') { why = m.round === G.round ? E.write(G, i, m.text) : 'late'; ok = why === 'ok'; if (ok) sfx.serve(); }
  else if (m.a === 'undo') ok = E.unwrite(G, i);
  else if (m.a === 'idea') ok = E.idea(G, i);
  else if (m.a === 'vote') { ok = E.vote(G, i, k); if (ok) sfx.oink(i); }
  else if (m.a === 'like') ok = E.like(G, i, k);
  else if (m.a === 'ready') ok = E.ready(G, i);
  acks.set(m.pid, { id: m.id, ok, why }); ok ? changed() : tell(i);
}
setInterval(() => { check(); tellAll(); }, 4000);
const check = () => { const now = people().map(p => p.name + on(p)).join() + linked; if (now !== was) { was = now; panel(); } };

// ---- One frame ----
const LOOK = { pick: '', write: 'write', vote: 'up', show: 'pie', result: 'up', over: '' };
const scene = G => {
  if (!G) return { pigs: st.people.map((p, i) => ({ look: '', hand: p.hi > performance.now() })) };
  const k = E.showing(G), o = G.opts?.[k], open = G.phase === 'show' && G.open, v = open ? E.voters(G, k) : [], big = o && { key: G.round + '.' + G.shown, open, true: open && !!o.true, heads: open ? o.by.length ? o.by : ['baker'] : [] };
  return { big, win: G.over?.win, pigs: G.players.map((p, i) => ({ gone: p.gone, score: p.score, serve: (G.phase === 'write' && i in G.lies) || (G.phase === 'vote' && !!G.opts.find(o => o.by.includes(i))), look: G.phase === 'write' && i in G.lies ? 'sly' : G.phase === 'vote' && i in G.votes ? 'sly' : LOOK[G.phase], hand: G.phase === 'pick' && G.picker === i, joy: (open && (o.true ? v.includes(i) : o.by.includes(i))) || (G.phase === 'result' && G.gains[i] > 0 && G.t > E.WAIT.result - 4), sad: open && (o.true ? !v.includes(i) : v.includes(i)) })) };
};
let last = 0, phase = '', beeped = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, last ? (now - last) / 1000 : 0); last = now; const G = g(); let moved = false;
  if (G && !paused && G.phase !== 'over') {
    const nobody = !G.players.some(p => !p.gone && (p.bot || on(p)));       // everybody's phone is off: wait for them
    if (!nobody) { G.players.forEach((p, i) => { if (p.bot && !p.gone && E.bot(G, i, minds[i] ??= {}, dt, DECK)) { moved = true; if (G.phase === 'write' && i in G.lies) sfx.serve(); if (G.phase === 'vote') sfx.oink(i); } }); if (E.step(G, dt, away(), DECK)) moved = true; }
    const left = Math.ceil(G.t); if (['write', 'vote', 'pick'].includes(G.phase) && left <= 5 && left > 0 && left !== beeped && !E.settled(G, away())) { beeped = left; sfx.beep(left === 1); }
  }
  if (moved) changed(); const r = stage.draw(scene(G), paused ? 0 : dt); if (r.landed) sfx.plop(Math.random() * 6); hud(G);
}
const stageKey = G => G ? [G.phase, G.round, G.phase === 'show' ? G.shown + (G.open ? 'o' : '') : ''].join() : '';
function changed() {
  const G = g(); if (!G) return tellAll(); const now = stageKey(G);
  if (now !== phase) { const old = phase; phase = now; beeped = 0; entered(G, old); }
  const p = G.phase; p === 'over' ? stage.view('over', .33) : stage.view(p === 'show' ? 'reveal' : 'play');
  save(); panel(); sign(); tellAll();
}
function entered(G) {
  const p = G.phase; sfx.music(p === 'write' || p === 'pick' || p === 'vote'); if (p === 'write') sfx.choose();
  if (p === 'show') { if (!G.open) sfx.drum(G.t); else { sfx.crack(); const o = G.opts[E.showing(G)]; o.true ? sfx.truth() : sfx.lie(o.by[0] ?? 6); } }
  if (p === 'over') { sfx.fanfare(); st.recent = G.used.slice(-90); try { localStorage.setItem('porkies-seen', JSON.stringify(st.recent)); } catch {} }
}

// ---- The sign ----
const box = $('#sign'), stamp = $('#stamp'); let signed = '';
const asks = (q, cls = '', tag = 'h2') => { const e = h(tag, cls), [a, b] = q.split('____'); const gap = h('span', 'gap'); gap.setAttribute('role', 'img'); gap.setAttribute('aria-label', 'blank'); e.append(a, gap, b); return e; };
const filled = q => { const e = h('p', 'small'), [a, b] = q.q.split('____'); e.append(a, h('b', '', q.a), b); return e; };
const answers = (list, fn, small) => { const d = h('div', 'ans'); d.append(...list.map(fn));  const long = Math.max(...list.map(o => (o.text ?? o).length)), w = innerWidth, cols = small ? Math.min(4, list.length) : list.length === 3 || list.length > 4 ? 3 : 2; d.style.setProperty('--cols', cols); d.style.setProperty('--a', Math.max(18, Math.min(w * (small ? .017 : .031), w * .84 / cols / Math.max(9, long * (small ? .42 : .38)))) + 'px'); return d; };
function sign() {
  const G = g(), p = G?.phase; box.hidden = !G || p === 'over'; const o = p === 'show' ? G.opts[E.showing(G)] : null; stamp.hidden = !(o && G.open); if (box.hidden) { signed = ''; return; }
  const key = phase + '|' + (p === 'pick' ? G.picker : p === 'result' ? G.ready.length : ''), fresh = signed.split('|')[0].replace('o', '') !== phase.replace('o', ''); if (key === signed) return; signed = key; const w = innerWidth, H = innerHeight, out = [];
  const size = (n, max, min) => box.style.setProperty('--q', Math.max(min, Math.min(max * w, max * 1.5 * H, w * 3.3 / n)) + 'px');
  if (p === 'pick') { size(30, .04, 30); out.push(h('h2', '', `${name(G.picker)}, choose a topic`), answers(G.topics, t => button(t, '', () => { if (E.choose(G, G.picker, t, DECK)) changed(); }))); }
  if (p === 'write') { size(G.q.q.length, .048, 28); out.push(asks(G.q.q), h('p', '', G.round ? 'Make up an answer on your phone.' : 'Make up an answer on your phone. Make it sound real, because everyone will be guessing which one is true.')); }
  if (p === 'vote') { size(G.q.q.length, .034, 24); out.push(asks(G.q.q), answers(G.opts, o => h('div', '', o.text))); }
  if (p === 'show') {
    const v = E.voters(G, E.showing(G)), c = h('div', 'chips'); v.forEach((i, j) => { const e = h('span', 'chip', name(i)); e.style.setProperty('--c', COLORS[i]); e.style.animationDelay = fresh ? .5 + j * .22 + 's' : '-1s'; c.append(e); });
    size(Math.max(8, o.text.length) * 1.5, .07, 32); out.push(asks(G.q.q, 'small', 'p'), h('div', 'big', o.text), v.length ? c : h('p', '', 'Nobody picked this one'));
    if (G.open) { const n = v.length * E.worth(G); stamp.className = o.true ? 'true' : ''; stamp.replaceChildren(o.true ? 'It’s the truth!' : o.by.length ? `${names(o.by)} told a porkie!` : 'The shop made that up!', h('small', '', o.true ? v.length ? `${pies(2 * E.worth(G))}${v.length > 1 ? ' each' : ''} for ${names(v)}` : 'Nobody spotted it' : o.by.length ? o.by.length > 1 ? `${pies(n)} each` : `${pies(n)} for ${names(o.by)}` : 'No pies for anyone')); stamp.style.animation = 'none'; void stamp.offsetWidth; stamp.style.animation = ''; }
  }
  if (p === 'result') {
    size(G.q.a.length + 14, .04, 28); const lies = G.opts.filter(o => !o.true);
    out.push(filled(G.q), h('p', '', G.q.fact), answers(lies, o => { const e = h('div', 'none', o.text); e.append(h('small', '', o.by.length ? `Made up by ${names(o.by)}` : 'Made up by the shop')); return e; }, true));
  }
  box.replaceChildren(...out); if (fresh) { box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); }
  for (let i = 0; i < 8 && box.scrollHeight > box.clientHeight + 2; i++) { box.style.setProperty('--q', parseFloat(box.style.getPropertyValue('--q')) * .9 + 'px'); const a = box.querySelector('.ans'); a?.style.setProperty('--a', parseFloat(a.style.getPropertyValue('--a')) * .92 + 'px'); }
}
addEventListener('resize', () => { signed = ''; sign(); });

// ---- Names along the counter ----
const tags = $('#tags'); let tagged = '';
function hud(G) {
  const list = people(), key = list.map(p => p.pid + p.name + !!p.gone).join() + !!G;
  if (key !== tagged) { tagged = key; tags.replaceChildren(...list.map((p, i) => { const d = h('div', 'tag', null, h('b', '', p.name), h('small')); d.style.setProperty('--c', COLORS[i]);
    if (!G) { const x = button('✕', '', () => { st.people.splice(i, 1); if (!p.bot) { blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); } stage.seats(st.people.length); save(); panel(); }); x.setAttribute('aria-label', `Remove ${p.name}`); d.append(x); } return d; })); }
  tags.className = G?.phase === 'show' ? 'show' : ''; const room = G ? innerWidth : innerWidth * .67, w = room / Math.max(4.4, list.length + .5) - 6; tags.style.setProperty('--w', w + 'px');
  list.forEach((p, i) => { const d = tags.children[i]; if (!d) return; d.style.left = stage.foot(i).x + 'px'; d.hidden = G?.phase === 'over' || !!p.gone; const done = G && ((G.phase === 'write' && i in G.lies) || (G.phase === 'vote' && i in G.votes) || (G.phase === 'result' && G.ready.includes(i))); d.classList.toggle('done', !!done); const s = d.querySelector('small'), t = !on(p) ? 'offline' : !G ? '' : done ? 'Ready ✓' : pies(p.score); if (s.textContent !== t) s.textContent = t; });
  $('#top').hidden = !G || G.phase === 'over'; if ($('#top').hidden) return;
  const r = E.last(G) ? 'Last question, double pies' : `Question ${G.round + 1} of ${G.rounds}`; if ($('#round').textContent !== r) $('#round').textContent = r; $('#round').classList.toggle('last', E.last(G)); const t = $('#topic'); t.hidden = !G.topic; if (G.topic && t.textContent !== G.topic) t.textContent = G.topic;
  const nx = $('#next'), nt = G.round + 1 < G.rounds ? 'Next question' : 'See who won'; nx.hidden = G.phase !== 'result'; if (nx.textContent !== nt) nx.textContent = nt;
  const c = $('#clock'), left = Math.max(0, Math.ceil(G.t)); c.style.display = ['pick', 'write', 'vote'].includes(G.phase) ? '' : 'none'; if (c.textContent !== String(left)) c.textContent = left; c.classList.toggle('hot', left <= 5);
}

// ---- The side panel: joining, and the end of a game ----
const side = $('#panel'); let pressing = false, waiting = false;    // never swap a button away while a finger is on it
side.addEventListener('pointerdown', () => { pressing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { pressing = false; if (waiting) { waiting = false; panel(); } }));
const drawQr = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const d = h('div'); d.id = 'qr'; d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); d.firstChild.setAttribute('aria-label', 'QR code to join'); return d; };
const joinBits = () => { const u = joinUrl(), p = h('p', '', `Or go to ${u.host + u.pathname.replace(/\/$/, '')} and type `); p.append(h('span', 'code', st.code.slice(0, 4) + '-' + st.code.slice(4))); return [drawQr(u.href + '#' + st.code), p]; };
function panel() {
  if (pressing) { waiting = true; return; }
  const G = g(), out = []; side.hidden = !!G && G.phase !== 'over'; if (side.hidden) return;
  if (!G) {
    const n = st.people.length, L = h('div', 'levels');
    for (const [k, l] of [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']]) { const b = button('', '', () => { st.length = k; save(); panel(); }); b.append(h('span', '', l), h('small', '', `${E.LENGTHS[k]} questions`)); b.setAttribute('aria-pressed', st.length === k); L.append(b); }
    out.push(h('h1', '', 'Porkies'), h('p', '', linked ? 'Scan with your phone’s camera to join. Two to six can play, but not the driver while driving.' : 'Connecting to the phone link.'), ...joinBits(), L, h('div', 'grow'));
    if (n < E.MAX) out.push(button('Add a pig played by the car', '', () => { st.people.push({ pid: random(20), name: NAMES.find(x => !st.people.some(p => p.name === x)), bot: true }); sfx.oink(n); stage.seats(st.people.length); save(); panel(); }));
    out.push(button(n > 1 ? st.people.some(p => !p.bot) || dev ? `Start with ${n} players` : 'Waiting for a phone to join' : n ? 'Waiting for one more player' : 'Waiting for players', 'go', start, n < 2 || !st.people.some(p => !p.bot) && !dev));
    const fs = h('a', 'b', 'Go full screen'); fs.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.href); out.push(h('div', 'row', null, fs, button('How to play', '', help), button('Arcade', '', leave)));
  } else {
    const o = G.over, list = h('div', 'score'); E.here(G).sort((a, b) => G.players[b].score - G.players[a].score).forEach(i => { const d = h('div', '', null, h('b', '', name(i)), pies(G.players[i].score)); d.style.setProperty('--c', COLORS[i]); list.append(d); });
    out.push(h('h2', '', !o.win.length ? 'Nobody wins' : o.win.length > 1 ? `${names(o.win)} share it!` : `${name(o.win[0])} wins!`), list);
    for (const [k, t, f] of [['fooled', 'Biggest fibber', n => `fooled people ${times(n)}`], ['found', 'Best nose for the truth', n => `found it ${times(n)}`], ['laughs', 'Funniest', n => `got ${n} ${n === 1 ? 'laugh' : 'laughs'}`]]) if (o[k].length) { const p = h('p'); p.append(h('b', '', `${t}: `), `${names(o[k])}, who ${f(G.players[o[k][0]][k])}.`); p.style.color = 'var(--white)'; out.push(p); }
    out.push(h('div', 'grow'), button('Play again', 'go', start), button('Change players or length', '', lobby), button('Arcade', '', leave));
  }
  side.replaceChildren(...out);
}
const keep = () => st.g.players.filter(p => !p.gone).map(({ pid, name, bot }) => ({ pid, name, bot }));
const start = () => { if (st.g) st.people = keep(); st.g = E.newGame(st.people, st.length, DECK, st.recent ??= []); minds = []; phase = signed = ''; paused = false; stage.seats(st.g.players.length); stage.reset(); changed(); };
const lobby = () => { st.recent = st.g.used.slice(-90); st.people = keep(); st.g = null; phase = signed = ''; sfx.music(false); stage.seats(st.people.length); stage.view('lobby', .33); save(); panel(); sign(); tellAll(); };
const leave = () => { location.href = '../'; };
const pop = $('#pop'), show = (title, fill) => { paused = !!g(); sfx.music(false); const c = h('div'); c.setAttribute('role', 'dialog'); c.append(h('h2', '', title)); fill(c); c.append(button('Close', '', close)); pop.replaceChildren(c); pop.hidden = false; }, close = () => { pop.hidden = true; paused = false; sfx.music(['pick', 'write', 'vote'].includes(g()?.phase)); };
pop.addEventListener('click', e => { if (e.target === pop) close(); });
const help = () => show('How to play', c => ['A porkie is a lie. Pork pies, lies.', 'Each question is strange but true, with the answer missing. Make up a false answer on your phone, and make it believable.', 'All the answers go up on the car screen with the real one hidden among them. Pick the one you think is true.', 'Finding the truth wins 2 pies. You also win a pie for everyone who falls for your porkie. The last question counts double.', 'Stuck? You can ask for an idea twice a game. And if an answer makes you laugh, tap the smile next to it.', 'Whoever has the fewest pies chooses the next topic.'].forEach(t => c.append(h('p', '', t))));
$('#next').onclick = () => { if (g()?.phase === 'result') { E.next(g(), DECK); changed(); } };
$('#menu').onclick = () => show('Paused', c => {
  const G = g(); c.append(button(sfx.soundOn() ? 'Turn sound off' : 'Turn sound on', '', e => { sfx.setSound(!sfx.soundOn()); e.target.textContent = sfx.soundOn() ? 'Turn sound off' : 'Turn sound on'; }), button('How to play', '', help), button('Add or reconnect a phone', '', () => show('Scan to join in', d => d.append(...joinBits()))),
    button('Remove a player', '', () => show('Who’s leaving?', d => E.here(G).forEach(i => d.append(button(name(i), '', () => { const p = G.players[i]; if (!p.bot) { blocked.add(p.pid); link.send(p.pid, { t: 'no', why: 'removed' }); } E.leave(G, i); close(); E.here(G).length < 2 ? lobby() : (signed = '', changed()); }))))), button('End this game', '', () => { close(); lobby(); }), button('Back to Arcade', '', leave));
  c.append(h('p', '', 'The game waits while this is open, and stays saved on this screen for six hours.'));
});

// ---- Go ----
panel();
try { stage = await (await import('./stage.js')).makeStage($('#c')); }
catch (e) { console.error(e); show('This screen can’t draw the game', c => c.append(h('p', '', 'Porkies needs 3D graphics. Close other tabs, then reload the page. If it still doesn’t work, Verba and Draughts should.'))); throw e; }
stage.seats(people().length); if (g()) changed(); else stage.view('lobby', .33);
if (dev) window.porkies = { E, DECK, get st() { return st; }, stage, changed };     // for the tests
requestAnimationFrame(frame);
try { const awake = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {}); awake(); document.addEventListener('visibilitychange', awake); } catch {}
link = await connect('porkies' + st.code, 'car', hear, up => { linked = up; panel(); if (up) tellAll(); });
