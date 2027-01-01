import { SCENES } from './scenes.js';
import * as sfx from './sound.js';
import { played } from '../plays.js';

const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
if (location.protocol === 'http:' && !dev) location.protocol = 'https:';
const $ = s => document.querySelector(s), SAVE = 'elon-game', h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (text, cls, fn) => { const b = h('button', cls, text); b.type = 'button'; b.onclick = () => { sfx.tap(); fn(); }; return b; };
const picture = (id, alt = '') => { const i = h('img'); i.src = `art/${id}.webp`; i.alt = alt; i.draggable = false; return i; };

const THINGS = { elon: ['Elon', 'him'], robot: ['The robot', 'it'], hedgehog: ['The hedgehog', 'it'], sink: ['The kitchen sink', 'it'], dog: ['The space dog', 'it'] };
const TEAMS = [['Red', '#e02a1d', '#fff'], ['Blue', '#2460c8', '#fff'], ['Green', '#2f9e58', '#fff'], ['Purple', '#7a3fb8', '#fff']];
const LEVELS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];
const QUIPS = ['Not me.', 'Sorry, no.', 'I get that a lot.', 'He owes me a fiver.', 'Try over there.', 'Wrong human.', 'I’m Alan.', 'I’m Eileen.', 'Close. Not very.', 'Do I look like a billionaire?', 'I’m just here for the snacks.', 'He went that way. Probably.', 'You’ve found Colin!', 'Keep looking.', 'Mind the hair.', 'Nope.', 'I’m on my break.', 'Have you tried up a bit?', 'Flattered, though.', 'Can’t help you.', 'Who’s asking?', 'I thought it was you.'];
const TWINS = ['Everyone says that.', 'I’m his stunt double.', 'It’s just a jacket.', 'Same barber.', 'So close!'];

// st.g is the round in play. The seed rebuilds exactly the same crowd after a reload.
let st = { players: 1, level: 'medium', best: {}, g: null }, stage, fill, playing = false, since = 0, wrongs = [], calm = 0, light = null, lastQuip = '';
try { const o = JSON.parse(localStorage.getItem(SAVE)); if (o) { st = { ...st, ...o }; if (st.g && (Date.now() - o.at > 12 * 36e5 || !SCENES[st.g.scene])) st.g = null; } } catch {}
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ...st, at: Date.now() })); } catch {} };
const spent = () => st.g.ms + (playing ? performance.now() - since : 0), time = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const run = () => { if (!playing) { playing = true; since = performance.now(); } stage.locked = false; }, halt = () => { if (playing) { st.g.ms = spent(); playing = false; } if (stage) stage.locked = true; save(); };
const race = () => st.g.players > 1, here = () => stage.made.targets.map(t => t.id), left = () => here().filter(id => !(id in st.g.found));

// ---- Title page ----
function title() {
  playing = false; st.g = null; save(); if (stage) { stage.paused = true; stage.locked = true; } sfx.ambience(null); $('#hud').hidden = true; card(); $('#title').hidden = false;
  const who = h('div'), set = h('div'), cards = h('div'), name = h('h1', '', 'Where’s'); who.id = 'who'; set.id = 'set'; cards.id = 'cards'; name.append(h('span', '', 'Elon?'));
  const choose = (label, list, now, fn) => { const box = h('div'), row = h('div', 'pick'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', label); list.forEach(([v, t]) => { const b = button(t, '', () => { fn(v); save(); title(); }); b.setAttribute('aria-pressed', v === now); row.append(b); }); box.append(h('span', 'lab', label), row); return box; };
  const foot = h('div', 'foot'), full = h('a', 'b', 'Go full screen'), back = h('a', 'b', 'Arcade'); full.href = 'https://www.youtube.com/redirect?q=' + encodeURIComponent(location.origin + location.pathname); back.href = '../'; foot.append(full, back);
  set.append(choose('How many are looking?', [1, 2, 3, 4].map(n => [n, n]), st.players, v => { st.players = v; }), choose('How crowded?', LEVELS, st.level, v => { st.level = v; }), button(st.players > 1 ? 'Start the race' : 'Start looking', 'go', () => begin(0)), foot);
  const hero = picture('elon-big'); hero.id = 'hero'; who.append(name, hero, set);
  SCENES.forEach((s, i) => { const b = button('', 'card', () => begin(i)), best = st.best[s.id + st.level]; b.append(picture('card-' + s.id), h('span', '', s.name)); if (best && st.players === 1) { const e = h('em', '', time(best)); e.setAttribute('aria-label', `Best time ${time(best)}`); b.append(e); } cards.append(b); });
  $('#title').replaceChildren(who, cards);
}

// ---- A round ----
const begin = i => { played('elon'); st.g = { scene: i, seed: 0, level: st.level, players: st.players, found: {}, ms: 0, hints: 0, points: Array(st.players).fill(0), played: [], total: 0 }; open(i); };
async function open(i, again) {
  const g = st.g, s = SCENES[i]; if (!again) { Object.assign(g, { scene: i, seed: Math.floor(Math.random() * 1e9), found: {}, ms: 0, hints: 0 }); g.played.push(i); } save(); sfx.whoosh();
  if (again && race()) for (const id in g.found) if (g.found[id] < 0) delete g.found[id];   // found, but nobody had claimed it yet
  $('#title').hidden = true; $('#hud').hidden = true; playing = false; wrongs = []; light = null; $('#ring').replaceChildren(); $('#say').hidden = true;
  card('mid', h('h2', '', s.name), h('p', '', s.line)); await new Promise(r => setTimeout(r, 60));   // let the card appear before the hard work
  try {
    if (!stage) { const m = await import('./stage.js'); await Promise.all(['40px "Bagel Fat One"', '700 20px Figtree'].map(f => document.fonts.load(f))).catch(() => {}); fill = m.fill; stage = m.makeStage($('#c')); stage.onTap = tapped; stage.onFrame = follow; $('#c').addEventListener('webglcontextlost', e => { e.preventDefault(); save(); location.reload(); }); }
  } catch (e) { console.error(e); return card('mid', h('h2', '', 'This browser can’t draw the crowd'), h('p', '', 'The game needs 3D graphics. Reload the page, or restart the car’s screen, and try again.'), row(button('Back', 'go', title))); }
  const made = fill(s, g.seed, g.level); if (st.g !== g) return; stage.made = made; stage.show(made); stage.paused = false; stage.pad = { top: 90, bottom: 150 }; stage.locked = true; stage.go({ x: 0, v: 0, zoom: 1 }, 1);
  $('#place').textContent = s.name; tray(); score(); $('#hud').hidden = false; sfx.ambience(s.id);
  if (again) return left().includes('elon') ? (card(), run()) : after();
  const faces = h('div', 'faces'); here().forEach(id => { const d = h('div', id === 'elon' ? 'big' : ''); d.append(picture(id === 'elon' ? 'elon-big' : id), h('span', '', id === 'elon' ? '' : THINGS[id][0])); faces.append(d); });
  const first = g.played.length === 1;
  card('mid', h('h2', '', s.name), faces, h('p', '', !first ? 'Same man, new crowd. The other four are here too.' : race() ? 'First to spot Elon taps him, for 3 points. The others are worth 1 each.' : 'Find Elon as fast as you can. Four other things are hiding too.'), row(button(first ? 'Start' : 'Go', 'go', () => { card(); run(); if (first) say('Pinch to zoom, drag to move, tap to pick', innerWidth / 2, innerHeight * .42, 3600); })));
}
function tapped(x, y) {
  if (!playing) return; const now = performance.now(); if (now < calm) return; const hit = stage.pick(x, y); if (!hit) return;
  if (hit.target) return hit.target.id in st.g.found ? null : found(hit.target);
  const o = hit.person; wrongs = wrongs.filter(t => now - t < 5000); wrongs.push(now);
  if (wrongs.length > 5) { calm = now + 3000; wrongs = []; sfx.slow(); return say('Slow down. Have a proper look.', innerWidth / 2, innerHeight * .4, 2800); }
  const list = o.twin ? TWINS : QUIPS; let q; do q = list[Math.floor(Math.random() * list.length)]; while (q === lastQuip); lastQuip = q;
  stage.poke(o.at, .28); setTimeout(() => stage.poke(o.at, 0), 260); sfx.wrong(); say(q, { x: o.x, y: o.at[1] + 1.75 * o.size, z: o.z }, null, 1500);
}
async function found(t) {
  const g = st.g; halt(); g.found[t.id] = -1; save(); light = null; $('#spot').classList.remove('on'); $('#say').hidden = true;
  t.id === 'elon' ? sfx.elon() : sfx.spotted(); $('#ring').replaceChildren(h('i')); ringAt = { x: t.x, y: t.y + t.tall * .5, z: t.z }; stage.poke(t.base, .5); tray();
  await stage.to(t, Math.max(stage.zoom, Math.min(stage.maxZoom, 4.4)), 850); if (st.g !== g) return; party(innerWidth / 2, innerHeight / 2, t.id === 'elon' ? 190 : 60); await new Promise(r => setTimeout(r, t.id === 'elon' ? 900 : 450)); if (st.g !== g) return;
  if (race()) await new Promise(done => { const r = row(); for (let i = 0; i < g.players; i++) { const b = button(TEAMS[i][0], 'p', () => { g.found[t.id] = i; g.points[i] += t.id === 'elon' ? 3 : 1; score(i); tray(); save(); done(); }); b.style.setProperty('--p', TEAMS[i][1]); b.style.setProperty('--t', TEAMS[i][2]); r.append(b); } card('low', h('h2', '', `${THINGS[t.id][0]}! Who spotted ${THINGS[t.id][1]}?`), r); });
  if (st.g !== g) return; stage.poke(t.base, 0); $('#ring').replaceChildren(); ringAt = null;
  if (t.id === 'elon') { if (!race()) { const k = SCENES[g.scene].id + g.level; g.record = !st.best[k] || g.ms < st.best[k]; if (g.record) st.best[k] = g.ms; } g.total += g.ms; g.elonAt = g.ms; save(); return after(); }
  if (!left().length) return after(); card(); if (!race()) say(`${THINGS[t.id][0]}!`, innerWidth / 2, innerHeight * .3, 1200); if ('elon' in g.found) { run(); } else { stage.go({ zoom: Math.min(stage.zoom, 2.2) }, 600); run(); }
}
function after() {                                 // Elon has been found, or everything has
  halt(); const g = st.g, more = left().length, r = row(), last = g.played.length >= SCENES.length; const next = () => { const todo = SCENES.map((_, i) => (SCENES.length + g.scene + 1 + i) % SCENES.length).find(i => !g.played.includes(i)); open(todo); };
  if (more) r.append(button(more === 1 ? 'Find the last one' : `Find the other ${more}`, '', () => { card(); stage.go({ zoom: 1 }, 700); run(); })); r.append(last ? button('See the result', 'go', finish) : button('Next scene', 'go', next));
  const lead = Math.max(...g.points), ahead = g.points.map((p, i) => p === lead ? TEAMS[i][0] : 0).filter(Boolean);
  card('low', h('h2', '', !more ? 'You found the lot!' : race() ? (ahead.length > 1 ? 'It’s neck and neck' : `${ahead[0]} is in the lead`) : `Found him in ${time(g.elonAt)}`), ...(race() || !more ? [] : [h('p', '', g.record ? 'That’s your best time for this one.' : `Your best here is ${time(st.best[SCENES[g.scene].id + g.level])}.`)]), r);
}
function finish() {
  const g = st.g, n = g.points.length; stage.go({ zoom: 1 }, 900); sfx.elon(); party(innerWidth / 2, innerHeight * .4, 220); const again = row(button('Home', '', title), button('Play again', 'go', () => begin(0)));
  if (!race()) return card('mid', picture('elon-big'), h('h2', '', `All ${SCENES.length} scenes in ${time(g.total)}`), h('p', '', 'He’ll be somewhere else next time.'), again), $('#card img').style.height = '34vh';
  const top = Math.max(...g.points), win = g.points.map((p, i) => p === top ? TEAMS[i][0] : 0).filter(Boolean), ends = h('div', 'ends');
  for (let i = 0; i < n; i++) { const d = h('div'), bar = h('i', '', g.points[i]); bar.style.cssText = `--p:${TEAMS[i][1]};--t:${TEAMS[i][2]};height:${64 + 190 * g.points[i] / Math.max(1, top)}px`; d.append(h('span', '', TEAMS[i][0]), bar); ends.append(d); }
  card('mid', h('h2', '', win.length > 1 ? `${win.slice(0, -1).join(', ')} and ${win.at(-1)} draw` : `${win[0]} wins!`), ends, again);
}

// ---- Things on top of the picture ----
const row = (...kids) => { const r = h('div', 'row'); r.append(...kids); return r; };
function card(kind, ...kids) { const c = $('#card'); c.hidden = !kind; c.className = kind || ''; $('#tray').style.visibility = $('#zoom').style.visibility = kind ? 'hidden' : ''; if (!kind) return c.replaceChildren(); const d = h('div'); d.append(...kids); c.replaceChildren(d); }
function tray() { $('#tray').replaceChildren(...here().map(id => { const g = st.g.found[id], b = button('', id in st.g.found ? 'got' : '', () => say(id in st.g.found ? `Found ${THINGS[id][1]}!` : id === 'elon' ? 'Big hair, black jacket, red rocket on his T-shirt' : `${THINGS[id][0]} is still out there`, innerWidth / 2, innerHeight - 190, 1800)); b.append(picture(id)); b.setAttribute('aria-label', THINGS[id][0]); if (g >= 0) b.style.setProperty('--g', TEAMS[g][1]); return b; })); }
function score() { $('#score').replaceChildren(...(race() ? st.g.points.map((p, i) => { const d = h('div', '', p); d.style.cssText = `--p:${TEAMS[i][1]};--t:${TEAMS[i][2]}`; d.setAttribute('aria-label', `${TEAMS[i][0]}: ${p}`); return d; }) : [])); }
let sayAt = null, sayTimer, ringAt = null;
function say(text, x, y, ms) { const e = $('#say'); e.textContent = text; e.hidden = false; sayAt = typeof x === 'object' ? x : { px: x, py: y }; e.classList.toggle('free', typeof x !== 'object'); clearTimeout(sayTimer); sayTimer = setTimeout(() => { e.hidden = true; sayAt = null; }, ms); follow(); }
let shown = '';
function follow() {                                // keeps bubbles, rings and the hint light stuck to the scene
  if (!stage || !st.g) return; const t = time(spent()); if (t !== shown) $('#clock').textContent = shown = t;
  if (sayAt) { const e = $('#say'), [x, y] = 'px' in sayAt ? [sayAt.px, sayAt.py] : stage.flat(sayAt.x, sayAt.y, sayAt.z), w = e.offsetWidth / 2; e.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w * 2 - 8, x - w))}px,${Math.max(90, y - e.offsetHeight - 14)}px)`; }
  if (ringAt) { const [x, y] = stage.flat(ringAt.x, ringAt.y, ringAt.z); $('#ring').style.transform = `translate(${x}px,${y}px)`; }
  if (light) { const [x, y] = stage.flat(light.x, 0, light.z), r = light.r * stage.unit; $('#spot').style.background = `radial-gradient(circle at ${x}px ${y}px,transparent ${r}px,#0b0c10b8 ${r + 26}px)`; if (performance.now() > light.end) { light = null; $('#spot').classList.remove('on'); } else stage.stir(120); }
}
$('#hint').onclick = () => {
  if (!playing || light) return; const id = left().includes('elon') ? 'elon' : left()[0], t = stage.made.targets.find(t => t.id === id), r = Math.max(3.4, 9 - st.g.hints * 1.8), a = Math.random() * 6.28, d = Math.random() * r * .7;
  st.g.hints++; if (!race()) { st.g.ms += 15000; say(`${THINGS[id][0]} is in the light. 15 seconds added.`, innerWidth / 2, 160, 2600); } sfx.hint(); light = { x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d * 1.3, r, end: performance.now() + 7000 }; stage.go({ x: 0, v: 0, zoom: 1 }, 600); $('#spot').classList.add('on'); save();
};
$('#in').onclick = () => { if (stage && !$('#hud').hidden) stage.zoomBy(1.7); }; $('#out').onclick = () => stage?.zoomBy(1 / 1.7);
$('#menu').onclick = () => {
  if (!playing) return; sfx.tap(); halt(); const list = h('div', 'list'), back = () => { card(); run(); };
  list.append(button(sfx.soundOn() ? 'Sound off' : 'Sound on', '', () => { sfx.setSound(!sfx.soundOn()); back(); }), button('New crowd', '', () => { st.g.played.pop(); open(st.g.scene); }), button('Change scene', '', title), button('Arcade', '', () => { location.href = '../'; }));
  card('mid', h('h2', '', 'Paused'), list, row(button('Keep looking', 'go', back)));
};
addEventListener('keydown', e => { if (!playing) return; if (e.key === '+' || e.key === '=') stage.zoomBy(1.5); if (e.key === '-') stage.zoomBy(1 / 1.5); if (e.key === 'h') $('#hint').click(); });

// Paper confetti
let bits = [];
function party(x, y, n) { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; const cols = ['#ffcf33', '#e02a1d', '#2460c8', '#2f9e58', '#ffffff', '#ff8fb8'], busy = bits.length; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 17; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 9, r: Math.random() * 6, s: 7 + Math.random() * 9, c: cols[i % 6], life: 1.6 + Math.random() }); } if (!busy) { const c = $('#fx'); c.width = innerWidth; c.height = innerHeight; at = performance.now(); requestAnimationFrame(flutter); } }
let at = 0;
function flutter(t) { const c = $('#fx'), x = c.getContext('2d'), d = Math.min(3, (t - at) / 16.7); at = t; x.clearRect(0, 0, c.width, c.height); bits = bits.filter(b => (b.life -= d / 60) > 0); for (const b of bits) { b.vx *= .96 ** d; b.vy = b.vy * .97 ** d + .42 * d; b.x += b.vx * d; b.y += b.vy * d; b.r += .14 * d; x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.scale(1, Math.cos(b.r * 2.3)); x.globalAlpha = Math.min(1, b.life * 2); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); x.restore(); } if (bits.length) requestAnimationFrame(flutter); else x.clearRect(0, 0, c.width, c.height); }

document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { st.g.ms = spent(); since = performance.now(); save(); } else if (playing) since = performance.now(); });
if (dev) window.game = { get st() { return st; }, get stage() { return stage; }, get playing() { return playing; } };
if (st.g) open(st.g.scene, true); else title();
const awake = () => { try { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); } catch {} }; awake(); document.addEventListener('visibilitychange', awake);
