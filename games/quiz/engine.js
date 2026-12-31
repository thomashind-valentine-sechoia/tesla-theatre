// The rules of Quiz Night, with no screen or phone code, so they can be tested on their own.
export const TOPICS = {
  science: 'Science', nature: 'Nature & Animals', screen: 'Music, Film & TV', food: 'Food & Drink', general: 'General Knowledge',
  history: 'History & Decades', geography: 'Geography', sport: 'Sport', arts: 'Literature & Arts', current: 'Current Events',
};
export const LENGTHS = {
  short: { name: 'Short', about: '5 minutes', plan: ['topic', 'picture', 'buzzer'] },
  usual: { name: 'Usual', about: '10 minutes', plan: ['topic', 'picture', 'nearest', 'sound', 'topic', 'buzzer'] },
  long: { name: 'Long', about: '20 minutes', plan: ['topic', 'picture', 'topic', 'sound', 'nearest', 'buzzer', 'topic', 'picture', 'sound', 'buzzer'] },
};
export const LEVELS = { easy: { name: 'Easy', mix: [1, 1, 1, 2, 2] }, mixed: { name: 'Mixed', mix: [1, 2, 1, 2, 3] }, hard: { name: 'Hard', mix: [2, 3, 2, 3, 3] } };
export const KINDS = {
  topic: { name: 'Topic round', how: 'Everyone answers on their phone. Faster answers score more.' },
  picture: { name: 'Picture round', how: 'Each picture starts blurred and gets clearer. Answer early to score more.' },
  sound: { name: 'Sound round', how: 'Listen to the car, then answer on your phone.' },
  nearest: { name: 'Nearest wins', how: 'The answer is always a number. The closest guess takes the points.' },
  buzzer: { name: 'Fingers on buzzers', how: 'The first to buzz gets to answer. Get it right for 150 points, get it wrong and lose 50.' },
  final: { name: 'Last orders', how: 'One question. Choose how many of your points to risk on it.' },
};
const EACH = 5, ASK = { topic: 20, picture: 22, sound: 26, nearest: 26, buzzer: 24, final: 30 }, WINDOW = .35;
export const WORD = .17;                                           // seconds a word takes to appear in the buzzer round
const any = l => l[Math.floor(Math.random() * l.length)];
export const mixUp = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// bank: { text, picture, sound, nearest }. used: ids already seen on this car, oldest first.
export function newGame(people, set, bank, used = []) {
  const plan = LENGTHS[set.length].plan.filter(k => k !== 'picture' && k !== 'sound' || bank[k].length);
  const g = { players: people.map(p => ({ pid: p.pid, name: p.name, c: p.c, score: 0, right: 0, asked: 0 })), set: { ...set, topics: [...set.topics] }, plan: [...plan, 'final'], r: -1, n: 0, q: null, ans: {}, topics: [], used: [...used], phase: '', t: 0, qid: 0, gain: {} };
  nextRound(g, bank); return g;
}
export const kind = g => g.plan[g.r];
const fresh = (g, list, n = 1) => {                                // unseen ones first, then those seen longest ago
  const at = new Map(g.used.map((id, i) => [id, i + 1]));
  const out = mixUp(list).sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0)).slice(0, n);
  for (const q of out) { g.used = g.used.filter(id => id !== q.id); g.used.push(q.id); }
  return out;
};
const draw = (g, bank, topics, level) => {
  const at = new Set(g.used), all = bank.text.filter(q => topics.includes(q.topic));
  for (const l of [level, 2, 1, 3]) { const p = all.filter(q => q.level === l && !at.has(q.id)); if (p.length) return fresh(g, p)[0]; }
  return fresh(g, all)[0];
};
const enter = (g, phase, t) => { g.phase = phase; g.t = t; g.of = t; };
const order = g => g.players.map((_, i) => i).sort((a, b) => g.players[b].score - g.players[a].score);
export const table = order;

function nextRound(g, bank) {
  g.r++; g.n = 0; g.q = null; g.ans = {}; g.topic = null; g.gain = {};
  const k = kind(g);
  if (k === 'topic') {
    const left = g.set.topics.filter(t => !g.topics.includes(t)), from = left.length >= 3 ? left : g.set.topics;
    const low = Math.min(...g.players.map(p => p.score));
    g.chooser = any(g.players.flatMap((p, i) => p.score === low && !p.away ? [i] : []).concat(g.players.every(p => p.away) ? [0] : []).concat([])) ?? 0;
    g.choices = mixUp(from).slice(0, 4); enter(g, 'pick', 20); return;
  }
  if (k === 'final') { g.topic = any(g.set.topics); g.stakes = {}; }
  deal(g, bank); enter(g, 'intro', k === 'final' ? 6 : 6.5);
}
function deal(g, bank) {
  const k = kind(g), mix = LEVELS[g.set.level].mix;
  if (k === 'topic') g.list = mix.map(l => draw(g, bank, [g.topic], l));
  else if (k === 'buzzer') { const ts = mixUp(g.set.topics); g.list = mix.map((l, i) => draw(g, bank, [ts[i % ts.length]], l)); }
  else if (k === 'final') g.list = [draw(g, bank, [g.topic], g.set.level === 'easy' ? 2 : 3)];
  else if (k === 'nearest') g.list = fresh(g, bank.nearest, EACH);
  else g.list = fresh(g, bank[k].filter(q => g.set.level !== 'easy' || q.level < 3), EACH);
}
export function pick(g, bank, i, topic) {
  if (g.phase !== 'pick' || i !== g.chooser || !g.choices.includes(topic)) return false;
  g.topic = topic; g.topics.push(topic); deal(g, bank); enter(g, 'intro', 5); return true;
}
function ask(g) {
  g.q = g.list[g.n]; g.qid++; g.ans = {}; g.gain = {}; g.buzz = []; g.out = []; g.gone = []; g.who = null; g.shown = 0;
  enter(g, 'ask', ASK[kind(g)] + (kind(g) === 'buzzer' ? g.q.q.split(' ').length * WORD : 0));
}
const present = g => g.players.flatMap((p, i) => p.away ? [] : [i]);
export function answer(g, i, qid, v) {
  if (qid !== g.qid || !g.players[i]) return false;
  const k = kind(g);
  if (g.phase === 'buzzed') {
    if (i !== g.who || !(v in g.q.options) || g.gone.includes(v)) return false;
    g.ans[i] = { v, at: g.t };
    if (v === g.q.answer) { give(g, i, 150); g.players[i].right++; return reveal(g); }
    give(g, i, -50); return missed(g, v);
  }
  if (g.phase !== 'ask' || k === 'buzzer' || g.ans[i]) return false;
  if (k === 'nearest') { if (!Number.isFinite(v)) return false; v = Math.round(Math.max(g.q.min, Math.min(g.q.max, v))); }
  else if (!(Number.isInteger(v) && v >= 0 && v < 4)) return false;
  g.ans[i] = { v, at: g.t }; return true;
}
export function buzz(g, i, qid, ms) {                              // ms: how long this phone took, so a slow connection costs nothing
  if (g.phase !== 'ask' || kind(g) !== 'buzzer' || qid !== g.qid || g.out.includes(i) || g.buzz.some(b => b.i === i)) return false;
  g.buzz.push({ i, ms: Number.isFinite(ms) && ms > 0 ? ms : 1e9 }); g.wait ??= WINDOW; return true;
}
export function stake(g, i, v) { if (g.phase !== 'stake' || ![0, .5, 1].includes(v) || i in g.stakes) return false; g.stakes[i] = v; return true; }
const give = (g, i, n) => { const p = g.players[i], was = p.score; p.score = Math.max(0, p.score + n); g.gain[i] = (g.gain[i] ?? 0) + p.score - was; };
function missed(g, v) {
  g.out.push(g.who); if (v !== undefined) g.gone.push(v); g.last = { i: g.who, v }; g.who = null; g.buzz = []; g.wait = undefined;
  if (present(g).every(i => g.out.includes(i)) || g.gone.length >= 3) return reveal(g);
  enter(g, 'ask', Math.max(g.held, 7)); return true;
}
function reveal(g) {
  const k = kind(g), q = g.q;
  if (k === 'nearest') {
    const l = Object.entries(g.ans).map(([i, a]) => ({ i: +i, d: Math.abs(a.v - q.answer) })).sort((a, b) => a.d - b.d), ds = [...new Set(l.map(x => x.d))], solo = g.players.length === 1;
    for (const { i, d } of l) {
      let n = solo ? (d <= (q.max - q.min) * .04 ? 150 : d <= (q.max - q.min) * .12 ? 75 : 0) : d === ds[0] ? 150 : d === ds[1] && g.players.length > 2 ? 75 : 0;
      if (d === 0) n += 50; give(g, i, n); if (n) g.players[i].right++;
    }
  } else if (k !== 'buzzer') for (const [i, a] of Object.entries(g.ans)) {
    const ok = a.v === q.answer; if (ok) g.players[i].right++;
    if (k === 'final') { const n = Math.round(g.players[i].score * (g.stakes[i] ?? 0)); give(g, i, ok ? n || 50 : -n); }
    else give(g, i, ok ? 100 + Math.round(a.at / g.of * (k === 'picture' ? 10 : 5)) * 10 : 0);
  }
  if (k === 'final') for (const i of present(g)) if (!g.ans[i]) give(g, i, -Math.round(g.players[i].score * (g.stakes[i] ?? 0)));
  g.players.forEach(p => { p.asked++; });
  enter(g, 'reveal', k === 'final' ? 8 : k === 'nearest' ? 7.5 : 6); return true;
}

// Moves the clock on. Returns true when the phase changed.
export function step(g, dt, bank) {
  if (g.phase === 'over') return false;
  const was = g.phase + g.qid + g.r + g.who;
  if (g.wait !== undefined && g.phase === 'ask' && (g.wait -= dt) <= 0) {
    const b = g.buzz.sort((a, b) => a.ms - b.ms)[0]; g.wait = undefined; g.held = g.t; g.who = b.i; g.buzz = []; enter(g, 'buzzed', 10); return true;
  }
  if (g.wait === undefined) { g.t -= dt; if (g.phase === 'ask') g.shown += dt; }
  const here = present(g), all = f => here.length && here.every(f);
  if (g.phase === 'ask' && kind(g) !== 'buzzer' && g.t > .6 && all(i => g.ans[i])) g.t = .6;     // a beat, then the answer
  if (g.phase === 'stake' && g.t > .6 && all(i => i in g.stakes)) g.t = .6;
  if (g.phase === 'pick' && g.players[g.chooser]?.away) g.t = Math.min(g.t, 1);
  if (g.t > 0) return false;
  if (g.phase === 'pick') pick(g, bank, g.chooser, any(g.choices));
  else if (g.phase === 'intro') kind(g) === 'final' ? enter(g, 'stake', 20) : ask(g);
  else if (g.phase === 'stake') ask(g);
  else if (g.phase === 'ask') reveal(g);
  else if (g.phase === 'buzzed') { give(g, g.who, -50); missed(g); }
  else if (g.phase === 'reveal') { if (++g.n < g.list.length) ask(g); else if (kind(g) === 'final') enter(g, 'over', 1e9); else enter(g, 'table', 7); }
  else if (g.phase === 'table') nextRound(g, bank);
  return was !== g.phase + g.qid + g.r + g.who;
}
export const skip = g => { if (['intro', 'reveal', 'table'].includes(g.phase)) g.t = 0; };
export const winners = g => { const top = Math.max(...g.players.map(p => p.score)); return g.players.flatMap((p, i) => p.score === top ? [i] : []); };
