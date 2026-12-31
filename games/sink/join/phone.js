// A player's phone: their hidden fleet, their aim, and the questions. The car decides everything else.
import { connect, random, ALPHABET } from '../../verba/link.js';
import { SHIPS, WEAPONS, TIMES, STREAK, area, cellsOf, fits, shuffle } from '../engine.js';
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';
const COLORS = ['#f0483e', '#ffb81f', '#37b34a', '#8d5cf0'], TOPICS = { science: 'Science', nature: 'Nature and animals', screen: 'Music, film and TV', food: 'Food and drink', general: 'General knowledge', history: 'History', geography: 'Geography', sport: 'Sport', arts: 'Literature and arts' };
const $ = s => document.querySelector(s), door = $('#door'), game = $('#game'), body = $('#body');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, cls, fn, off) => el('button', { type: 'button', className: cls, textContent: text, onclick: fn, disabled: !!off });
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const clean = c => [...c.toUpperCase()].filter(l => ALPHABET.includes(l)).join('').slice(0, 8);
let code = clean(location.hash.slice(1)), pid, name = read('amp-name') || '', link, heard = 0, screen_ = '', joining = false, seq = 0, S = null, pending = null, lock;

// ---- Joining ----
const show = (id, ...kids) => { if (screen_ === id) return; screen_ = id; game.hidden = true; door.hidden = false; door.replaceChildren(el('img', { src: '../icon.svg', alt: '' }), ...kids); };
const say = (id, title, text, ...kids) => show(id, el('h1', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...kids);
function askCode(err) {
  screen_ = ''; const input = el('input', { id: 'code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 9, placeholder: 'ACDE-FGHJ' });
  const form = el('form', {}, el('label', {}, 'Code on the car screen', input), el('button', { textContent: 'Next', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); const c = clean(input.value); if (c.length !== 8) return askCode('That code is 8 letters and numbers. Check it against the car screen.'); code = c; history.replaceState(null, '', location.search + '#' + c); askName(); };
  say('code', 'Join Sink or Think', err, form);
}
function askName(err) {
  screen_ = ''; pid = read('sink-pid-' + code); if (!pid) write('sink-pid-' + code, pid = random(20));
  const input = el('input', { id: 'name', autocomplete: 'given-name', maxLength: 12, value: name.slice(0, 12), required: true });
  const form = el('form', {}, el('label', {}, 'Your name', input), el('button', { textContent: 'Join', className: 'go' }));
  form.onsubmit = e => { e.preventDefault(); name = input.value.trim(); if (!name) return; write('amp-name', name); input.blur(); joining = true;
    if (/Android/.test(navigator.userAgent)) document.documentElement.requestFullscreen?.().catch(() => {}); say('wait', 'Looking for the car', 'This usually takes a few seconds. Keep the game open on the car screen.'); start(); };
  say('name', 'What should we call you?', err, form);
}
const hi = (extra = {}) => link?.send('car', { a: 'hi', pid, name, ...extra });
async function start() { link?.close(); link = await connect('sink' + code, pid, hear, up => up && hi()); }
setInterval(() => { if (!joining) return; if (document.visibilityState === 'visible') hi(); $('#lost').hidden = !S || Date.now() - heard < 13000; }, 5000);
const awake = async () => { if (S && !(lock && !lock.released)) try { lock = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (joining) hi(); awake(); } });
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };

let sliding = false, aim = null, aimGo = -1, fleet = null, fleetOf = '', tab = 'quiz', view = '', qEnd = 0, goEnd = 0, qSeen = -1, shotSeen = '';
function hear(m) {
  if (m.t === 'no') {
    S = null; if (m.why === 'removed') { joining = false; return askName('You were taken off the list. Join again if that was a mistake.'); }
    if (m.why === 'full') return say('full', 'This game is full', 'Four people are already playing. You’ll get in if someone drops out before the start.');
    screen_ = ''; return say('late', 'The game has started', m.seats.length ? 'Were you playing on another phone? Pick your name to carry on.' : 'You can join the next one. Leave this page open.', el('div', { id: 'seats' }, ...m.seats.map(s => btn(`I’m ${s.name}`, '', () => hi({ claim: s.i })))));
  }
  if (m.t !== 's' || m.seq <= seq) return;        // relays can deliver out of order
  seq = m.seq; heard = Date.now(); $('#lost').hidden = true; const old = S; S = m; awake(); document.body.style.setProperty('--me', COLORS[m.you.i]);
  if (pending && m.ack?.id === pending.id) { clearInterval(pending.timer); pending = null; }
  if (m.phase === 'lobby') { view = ''; fleet = null; return say('in', `You’re in, ${m.you.name}`, 'Your island is on the car screen. The game begins when someone taps Start there.'); }
  if (screen_ !== 'game') { screen_ = 'game'; door.hidden = true; game.hidden = false; }
  if (fleetOf !== m.id) { fleetOf = m.id; fleet = m.you.fleet.map(s => ({ ...s })); tab = 'quiz'; aimGo = -1; shotSeen = ''; }
  goEnd = performance.now() + m.left; if (m.q) qEnd = performance.now() + m.q.left;
  if (myGo() && aimGo !== m.go) { aimGo = m.go; const foes = targets(); aim = { to: foes.includes(m.at) ? m.at : foes[0], w: m.you.out ? firstBuy() : 'cannon', x: -1, y: -1, d: 0 }; buzz([70, 60, 160]); }
  if (aim && myGo() && !targets().includes(aim.to)) aim = { ...aim, to: targets()[0], x: -1, y: -1 };
  const hit = m.shot?.landed && m.shot.to === m.you.i && m.shot.hits ? `${m.go}` : ''; if (hit && hit !== shotSeen) { shotSeen = hit; buzz(m.shot.sunk.length ? [200, 80, 300] : 220); }
  render();
}
function send(a) {                                // keep asking until the car answers; it ignores repeats
  if (pending) clearInterval(pending.timer);
  const mine = pending = { id: random(8), tries: 0, a: a.a, k: a.k }, go = () => { if (mine.tries++ > 12) { clearInterval(mine.timer); if (pending === mine) pending = null; view = ''; return render(); } link.send('car', { ...a, pid, id: mine.id }); };
  mine.timer = setInterval(go, 1500); go(); render();
}
let aimN = Date.now(), aimTimer = null;
const tellAim = () => { if (aimTimer) return; aimTimer = setTimeout(() => { aimTimer = null; if (myGo() && aim) link.send('car', { a: 'aim', pid, n: ++aimN, ...aim }); }, 110); };

// ---- What to show ----
const me = () => S.you.i, myGo = () => S.phase === 'aim' && S.turn === me(), targets = () => S.players.flatMap((p, i) => i === me() || p.out ? [] : [i]);
const firstBuy = () => Object.keys(WEAPONS).filter(k => k !== 'sonar' && WEAPONS[k].cost && WEAPONS[k].cost <= S.you.pts).at(-1) ?? 'triple';
const s_ = n => /s$/i.test(n) ? n + '’' : n + '’s', who = i => i === me() ? 'You' : S.players[i].name, lower = k => SHIPS[k].name.toLowerCase();
function news() {
  const s = S.shot, m = me(); if (S.phase === 'place') return [S.you.ready ? 'Fleet hidden. Waiting for the others.' : 'Drag ships to move them. Tap one to turn it.', ''];
  if (S.phase === 'over') return ['Game over', '']; if (myGo()) return ['Your go!', 'mine'];
  if (S.phase === 'fire') { if (!s.landed) return [s.to === m ? `${who(s.from)} ${s.from === m ? 'fire' : 'fires'} at you!` : s.from === m ? `You fire at ${who(s.to)}` : `${who(s.from)} fires at ${who(s.to)}`, s.to === m ? 'hot' : ''];
    const t = s.to === m ? 'you' : who(s.to), by = who(s.from); if (s.sunk.length) return [`${by} sank ${s.to === m ? 'your' : s_(t)} ${s.sunk.map(lower).join(' and ')}!`, s.to === m ? 'hot' : '']; return [s.hits ? `${by} hit ${t}${s.hits > 1 ? ` ${s.hits} times` : ''}!` : `${by} missed ${t}`, s.to === m && s.hits ? 'hot' : '']; }
  return [S.at === m ? `${who(S.turn)} is aiming at you` : `${who(S.turn)} is aiming${S.players.length > 2 ? ` at ${who(S.at)}` : ''}`, ''];
}
let pressing = false, late = false;               // never swap a button away while a finger is on it
addEventListener('pointerdown', () => { pressing = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { pressing = false; if (late) { late = false; render(); } }), true);
function render() {
  if (!S || S.phase === 'lobby') return; const [text, cls] = news(), n = $('#news'); if (n.textContent !== text) n.textContent = text; n.className = cls; n.dataset.pts = `${S.you.pts} pts`;
  const head = S.you.name + S.you.pts + S.phase; if (head !== $('#who').dataset.k) { $('#who').dataset.k = head; $('#who').replaceChildren(el('i'), el('b', { textContent: S.you.name }), ...(S.phase === 'place' ? [] : [el('span', { textContent: `${S.you.pts} pts` })])); }
  const kind = S.phase === 'place' ? 'place' : S.phase === 'over' ? 'over' : myGo() || (S.phase === 'fire' && S.shot.from === me()) ? 'aim' : tab === 'quiz' && S.quiz ? 'quiz' : 'fleet';
  const key = JSON.stringify([kind, S.id, kind === 'place' ? [S.you.ready, !!pending] : kind === 'aim' ? [S.go, S.phase, S.shot, aim, S.you.pts, S.you.scans, S.players.map(p => [p.sea, p.sunk, p.out]), !!pending] : kind === 'quiz' ? [S.q && [S.q.n, S.q.res], S.idle, S.you.streak, S.you.out, pending?.a, pending?.k] : [S.players[me()].sea, S.over]]);
  if (key === view) return; if (pressing && !sliding) { late = true; return; } view = key; body.className = kind === 'aim' || kind === 'place' ? 'wide' : ''; game.className = myGo() ? 'go-now' : ''; ({ place, over, aim: aiming, quiz, fleet: mine })[kind]();
}
function board(n, { sea = '', ships = [], color, lit = new Set(), scans = [], tap, free }) {
  const b = el('div', { className: 'board' }); b.style.setProperty('--n', n); if (color) b.style.setProperty('--c', color); const dead = new Set(ships.filter(s => cellsOf(s).every(c => sea[c.y * n + c.x] === '2')).flatMap(s => cellsOf(s).map(c => c.y * n + c.x)));
  for (const s of ships) { const i = el('div', { className: 'ship' + (s.v ? ' v' : '') + (dead.has(s.y * n + s.x) ? ' dead' : '') + (free ? ' free' : ''), ariaLabel: SHIPS[s.k].name }); i.style.cssText = `--l:${SHIPS[s.k].len};--x:${s.x};--y:${s.y};background-image:url(../art/${s.k}.webp)`; if (free) free(i, s, b); b.append(i); }
  const cells = el('div', { className: 'cells' }); for (let c = 0; c < n * n; c++) { const v = sea[c], x = c % n, y = Math.floor(c / n), k = (v === '1' ? 'miss' : v === '2' ? dead.has(c) ? 'lost' : 'hit' : '') + (lit.has(c) ? ' aim' : ''); cells.append(tap ? el('button', { type: 'button', className: k, ariaLabel: `${'ABCDEFGHIJ'[x]}${y + 1}${v === '1' ? ', miss' : v === '2' ? ', hit' : ''}`, onclick: () => tap(x, y) }) : el('div', { className: k })); }
  if (free) b.prepend(cells); else b.append(cells); for (const s of scans) { const d = el('div', { className: 'scan', textContent: s.c }); d.style.cssText = `--x:${s.x - 1};--y:${s.y - 1}`; b.append(d); } return el('div', { className: 'hold' }, b);
}

// ---- Hiding the fleet ----
function place() {
  const n = S.n; if (S.you.ready) fleet = S.you.fleet.map(s => ({ ...s }));
  const drag = (i, s, b) => { let from = null; const pos = (x, y) => { i.style.setProperty('--x', x); i.style.setProperty('--y', y); }, others = () => fleet.filter(f => f !== s), clampTo = (x, y, v) => { const L = SHIPS[s.k].len; return { x: Math.max(0, Math.min(n - (v ? 1 : L), x)), y: Math.max(0, Math.min(n - (v ? L : 1), y)) }; };
    i.onpointerdown = e => { e.preventDefault(); try { i.setPointerCapture(e.pointerId); } catch {} from = { px: e.clientX, py: e.clientY, x: s.x, y: s.y, moved: false, u: b.clientWidth / n }; i.classList.add('lift'); };
    i.onpointermove = e => { if (!from) return; const dx = (e.clientX - from.px) / from.u, dy = (e.clientY - from.py) / from.u; if (Math.hypot(dx, dy) > .25) from.moved = true; if (!from.moved) return; const c = clampTo(from.x + dx, from.y + dy, s.v), t = { ...s, x: Math.round(c.x), y: Math.round(c.y) }; pos(c.x, c.y); i.classList.toggle('bad', !fits(n, [...others(), t])); };
    const drop = e => { if (!from) return; const f = from; from = null; i.classList.remove('lift', 'bad'); if (f.moved && e.type === 'pointerup') { const c = clampTo(f.x + (e.clientX - f.px) / f.u, f.y + (e.clientY - f.py) / f.u, s.v), t = { ...s, x: Math.round(c.x), y: Math.round(c.y) }; if (fits(n, [...others(), t])) Object.assign(s, t); else buzz(60); }
      else if (!f.moved && e.type === 'pointerup') { const v = s.v ? 0 : 1, spots = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) spots.push({ ...s, v, x, y }); const t = spots.sort((a, c) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(c.x - s.x, c.y - s.y)).find(t => fits(n, [...others(), t])); if (t) Object.assign(s, t); }
      i.classList.toggle('v', !!s.v); pos(s.x, s.y); }; i.onpointerup = drop; i.onpointercancel = drop; };
  body.replaceChildren(board(n, { ships: fleet, color: COLORS[me()], free: S.you.ready ? null : drag }), ...(S.you.ready ? [] : [el('div', { className: 'acts' }, btn('Shuffle', '', () => { fleet = shuffle(S.mode); view = ''; render(); }), btn(pending ? 'Sending' : 'Ready', 'go', () => { if (!pending) send({ a: 'ready', fleet: fleet.map(({ k, x, y, v }) => ({ k, x, y, v })) }); }))]));
}

// ---- Your go ----
const slide = e => { const b = $('.board')?.getBoundingClientRect(); if (!b || !myGo() || pending) return; const x = Math.floor((e.clientX - b.left) / b.width * S.n), y = Math.floor((e.clientY - b.top) / b.height * S.n); if (x < 0 || y < 0 || x >= S.n || y >= S.n || (aim.x === x && aim.y === y)) return; aim = { ...aim, x, y }; tellAim(); render(); };
body.addEventListener('pointerdown', e => { if (!e.target.closest('.cells') || !myGo()) return; sliding = true; try { body.setPointerCapture(e.pointerId); } catch {} slide(e); });
body.addEventListener('pointermove', e => { if (sliding) slide(e); }); for (const t of ['pointerup', 'pointercancel']) body.addEventListener(t, () => { sliding = false; });
const icon = w => { const G = { n: 3 }, on = area(G, { w, x: 1, y: 1, d: 0 }); return `<svg viewBox="0 0 30 30" aria-hidden="true">${w === 'torpedo' ? '<path d="M2 12h16V6l11 9-11 9v-6H2z"/>' : w === 'sonar' ? '<path d="M15 12a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/><path d="M15 7a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm0-6a14 14 0 1 1 0 28 14 14 0 0 1 0-28z" fill="none" stroke="currentColor" stroke-width="2.500"/>' : on.map(c => `<rect x="${c.x * 10 + 1}" y="${c.y * 10 + 1}" width="8" height="8" rx="2"/>`).join('')}</svg>`; };
function aiming() {
  const going = !myGo(), to = going ? S.shot.to : aim.to, foe = S.players[to], n = S.n, w = WEAPONS[aim?.w ?? 'cannon'], cells = !going && aim.x >= 0 ? area({ n }, aim) : [], lit = new Set(cells.map(c => c.y * n + c.x)), fresh = cells.some(c => foe.sea[c.y * n + c.x] === '0'), set = a => { if (pending) return; aim = { ...aim, ...a }; tellAim(); render(); };
  const out = []; if (!going && targets().length > 1) out.push(el('div', { className: 'pick' }, ...targets().map(i => { const p = S.players[i], b = btn('', '', () => set({ to: i, x: -1, y: -1 })), l = S.you.fleet.length - p.sunk.length; b.append(el('span', { textContent: p.name }), el('small', { textContent: `${l} ${l === 1 ? 'ship' : 'ships'} left` })); b.style.setProperty('--c', COLORS[i]); b.setAttribute('aria-pressed', i === to); return b; })));
  out.push(board(n, { sea: foe.sea, ships: foe.wrecks, color: COLORS[to], lit, scans: S.you.scans.filter(s => s.to === to), tap: going ? null : (x, y) => set({ x, y }) }));
  if (!going) {
    out.push(el('div', { className: 'arms' }, ...Object.entries(WEAPONS).map(([k, v]) => { const no = S.you.pts < v.cost || (S.you.out && (!v.cost || k === 'sonar')) || (k === 'sonar' && S.you.scanned), b = btn('', '', () => set({ w: k, d: 0 }), no); b.innerHTML = icon(k); b.append(el('small', { textContent: v.cost || 'Free' })); b.setAttribute('aria-pressed', aim.w === k); b.setAttribute('aria-label', `${v.name}, ${v.cost ? v.cost + ' points' : 'free'}. ${v.about}`); return b; })));
    const poor = S.you.pts < w.cost || (aim.w === 'sonar' && S.you.scanned), label = pending ? 'Sending' : poor ? 'Pick a weapon' : aim.x < 0 ? 'Tap a square' : !fresh ? 'Already tried there' : aim.w === 'sonar' ? 'Scan · 30 pts' : w.cost ? `Fire · ${w.cost} pts` : 'Fire';
    out.push(el('p', { className: 'note', textContent: `${w.name}: ${w.about[0].toLowerCase() + w.about.slice(1)}` }));
    out.push(el('div', { className: 'acts' }, ...(S.you.out ? [btn('Save', '', () => { if (!pending) send({ a: 'save', go: S.go }); })] : []), ...(w.dirs > 1 ? [btn('Turn', '', () => set({ d: (aim.d + 1) % w.dirs }))] : []), btn(label, 'go', () => { if (!pending) { send({ a: 'fire', go: S.go, ...aim }); if (aim.w === 'sonar') aim = { ...aim, w: 'cannon' }; } }, pending || poor || aim.x < 0 || !fresh)));
  }
  body.replaceChildren(...out);
}

// ---- Waiting: questions, or a look at your own fleet ----
const tabs = () => { const t = el('div', { className: 'pick' }); if (S.quiz) for (const [k, l] of [['quiz', 'Questions'], ['fleet', 'My fleet']]) { const b = btn(l, '', () => { tab = k; view = ''; render(); }); b.setAttribute('aria-pressed', tab === k); t.append(b); } return t; };
function mine() { body.replaceChildren(tabs(), board(S.n, { sea: S.players[me()].sea, ships: S.you.fleet, color: COLORS[me()] })); }
function quiz() {
  const q = S.q, box = el('div', { id: 'quiz' }), ghost = S.you.out && S.you.out !== 'left';
  if (!q) { box.append(el('div', { id: 'msg' }, ...(S.idle ? [el('h2', { textContent: 'Time’s up' }), el('p', { textContent: 'Carry on whenever you like. Points buy bigger weapons.' }), btn(pending ? 'Sending' : 'Next question', 'go', () => { if (!pending) send({ a: 'wake' }); })] : [el('p', { textContent: 'Next question coming up.' })]))); return body.replaceChildren(tabs(), box); }
  const r = q.res, sent = pending?.a === 'answer' ? pending.k : -1;
  const right = S.you.streak % STREAK, tail = r ? r.ok ? `+${r.got}${r.bonus ? ` and ${r.bonus} bonus` : ''}` : 'Not this time' : `${q.pts} pts`;
  box.append(el('div', { className: 'top' }, el('span', { textContent: TOPICS[q.topic] ?? 'Question' }), el('b', { textContent: tail })), el('div', { id: 'bar' }, el('i')), el('h2', { textContent: q.text }),
    el('div', { className: 'o' }, ...q.o.map((o, k) => btn(o, r ? k === r.a ? 'yes' : k === r.k ? 'no' : 'fade' : k === sent ? 'sent' : '', () => { if (!pending && !r) { buzz(15); send({ a: 'answer', n: q.n, k }); } }, r || sent >= 0))),
    el('p', { className: 'note', textContent: ghost ? 'Your fleet is sunk, but on your go you can still fire any weapon you can afford.' : right ? `${STREAK - right} more in a row for a 20 point bonus.` : 'Three in a row earns a 20 point bonus.' }));
  if (r && qSeen !== q.n) { qSeen = q.n; buzz(r.ok ? [30, 40, 30] : 120); } body.replaceChildren(tabs(), box); tickBar();
}
function over() { const w = S.over.i; body.replaceChildren(el('div', { id: 'msg' }, el('h2', { textContent: w === me() ? 'You win!' : w === null ? 'Nobody wins' : `${who(w)} wins` }), el('p', { textContent: w === me() ? 'Yours is the last fleet afloat.' : 'Tap Play again on the car screen for another game.' }))); }
const tickBar = () => { const i = $('#bar i'); if (i && S?.q) i.style.transform = `scaleX(${S.q.res ? 0 : Math.max(0, Math.min(1, (qEnd - performance.now()) / (TIMES.question * 1000)))})`; };
setInterval(() => { tickBar(); if (S && myGo()) { const n = $('#news'), left = Math.max(0, Math.ceil((goEnd - performance.now()) / 1000)), t = left <= 15 ? `Your go! ${left} seconds left` : 'Your go!'; if (n.textContent !== t) n.textContent = t; } }, 200);
code.length === 8 ? askName() : askCode();
if (location.hostname === 'localhost') window.__s = () => ({ S, aim, fleet, pending });      // for the tests
