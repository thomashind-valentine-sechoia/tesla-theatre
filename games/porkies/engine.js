// The rules. The car runs this; it knows nothing about screens or phones.
export const MAX = 6, WAIT = { pick: 20, write: 75, vote: 40, result: 25 }, LENGTHS = { short: 5, medium: 8, long: 12 }, LIMIT = 40, SHOW = { hold: 2.6, lie: 4.2, truth: 5.5 };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const tidy = s => String(s ?? '').replace(/(^|[\s(])['‘’](?=\S)/g, '$1‘').replace(/'/g, '’').replace(/[“”]/g, '"').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.,;:]+$/, '').trim().slice(0, LIMIT).trim();
const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f‘’']/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}?!#]+/gu, ' ').trim().split(' ').filter(w => w && !['a', 'an', 'the', 'some', 'his', 'her', 'their', 'its', 'of'].includes(w)).map(w => w.length > 3 ? w.replace(/(?<!s)s$/, '') : w);
export const key = s => words(s).join(' ');
const apart = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(p[j] + 1, n[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = n; } return p[b.length]; };
export const same = (a, b) => { const x = key(a), y = key(b); if (!x || !y) return x === y && a.trim() === b.trim(); if (x.replace(/ /g, '') === y.replace(/ /g, '')) return true; return /\d/.test(x + y) ? false : apart(x, y) <= (Math.min(x.length, y.length) > 9 ? 2 : Math.min(x.length, y.length) > 4 ? 1 : 0); };
// A lie is too close when it is the true answer, or the true answer with a word or two around it.
export const tooClose = (lie, q) => [q.a, ...(q.also ?? [])].some(t => { if (same(lie, t)) return true; const l = words(lie), w = words(t); return w.length && l.length <= w.length + 2 && w.every(x => l.some(y => same(x, y))); });
// "a ____" already has its article, so drop one that somebody typed again.
export const fit = (lie, q) => /\b(a|an|the)\s+_/i.test(q.q) ? lie.replace(/^(a|an|the)\s+(?=\S)/i, '') : lie;

export const player = p => ({ pid: p.pid, name: p.name, bot: p.bot, score: 0, fooled: 0, found: 0, laughs: 0, ideas: 2 });
export function newGame(people, length, deck, recent) {
  const G = { players: people.map(player), rounds: LENGTHS[length] ?? 8, round: -1, phase: '', t: 0, used: recent.slice(), over: null };
  next(G, deck); return G;
}
export const here = G => G.players.flatMap((p, i) => p.gone ? [] : [i]);
export const last = G => G.round === G.rounds - 1;
export const worth = G => last(G) ? 2 : 1;
export function next(G, deck) {
  if (++G.round >= G.rounds) return finish(G);
  let left = deck.filter(q => !G.used.includes(q.id)); const topics = () => [...new Set(left.map(q => q.topic))];
  if (topics().length < 3) { G.used = G.used.slice(-Math.floor(deck.length / 3)); left = deck.filter(q => !G.used.includes(q.id)); }
  const had = G.topics?.find(t => t === G.topic); let t = shuffle(topics()); if (t.length > 3) t = t.filter(x => x !== had);
  const all = here(G), who = all.filter(i => i !== G.picker), low = Math.min(...who.map(i => G.players[i].score));   // whoever is behind gets the choice
  Object.assign(G, { phase: 'pick', t: WAIT.pick, topics: t.slice(0, 3), topic: null, picker: G.round ? shuffle(who.filter(i => G.players[i].score === low))[0] ?? all[0] : shuffle(all.slice())[0], q: null, lies: {}, votes: {}, likes: {}, ideas: {}, opts: [], shown: null, gains: {}, ready: [] });
}
export function choose(G, i, topic, deck) {
  if (G.phase !== 'pick' || i !== G.picker || !G.topics.includes(topic)) return false;
  const left = deck.filter(q => q.topic === topic && !G.used.includes(q.id)), q = left[Math.floor(Math.random() * left.length)]; if (!q) return false;
  G.topic = topic; G.q = { ...q, fibs: shuffle(q.fibs.slice()) }; G.used.push(q.id); G.phase = 'write'; G.t = WAIT.write; return true;
}
export function idea(G, i) {
  const p = G.players[i]; if (G.phase !== 'write' || !p || p.ideas < 1 || i in G.lies) return false;
  const taken = Object.values(G.lies).concat(Object.values(G.ideas)), f = G.q.fibs.find(f => !taken.some(l => same(l, f))); if (!f) return false;
  p.ideas--; G.ideas[i] = f; return true;
}
export function write(G, i, text) {               // 'ok', or why not
  if (G.phase !== 'write' || !G.players[i] || G.players[i].gone) return 'late'; const lie = fit(tidy(text), G.q); if (!lie || (!key(lie) && !/[^\s]/.test(lie))) return 'empty'; if (tooClose(lie, G.q)) return 'true';
  G.lies[i] = lie; return 'ok';
}
export const unwrite = (G, i) => { if (G.phase !== 'write' || !(i in G.lies)) return false; delete G.lies[i]; return true; };
export function deal(G) {                         // writing is over: mix the lies with the truth
  const opts = []; for (const [i, lie] of Object.entries(G.lies)) { if (G.players[i].gone) continue; const o = opts.find(o => same(o.text, lie)); o ? o.by.push(+i) : opts.push({ text: lie, by: [+i] }); }
  for (const f of G.q.fibs) { if (opts.length >= Math.min(7, here(G).length + 1) && opts.length >= 3) break; if (!opts.some(o => same(o.text, f)) && !tooClose(f, G.q)) opts.push({ text: f, by: [] }); }
  opts.push({ text: G.q.a, by: [], true: true }); G.opts = shuffle(opts); G.phase = 'vote'; G.t = WAIT.vote;
}
export const mine = (G, i, k) => !!G.opts[k]?.by.includes(i);
export function vote(G, i, k) { if (G.phase !== 'vote' || i in G.votes || !G.opts[k] || !G.players[i] || G.players[i].gone || mine(G, i, k)) return false; G.votes[i] = k; return true; }
export function like(G, i, k) { if (!['vote', 'show'].includes(G.phase) || !G.opts[k] || mine(G, i, k)) return false; const l = G.likes[i] ??= []; const at = l.indexOf(k); at < 0 ? l.push(k) : l.splice(at, 1); return true; }
export const voters = (G, k) => Object.keys(G.votes).map(Number).filter(i => G.votes[i] === k && !G.players[i].gone);
export function count(G) {                        // votes are in: work out the points and the order of the reveal
  const w = worth(G), gains = {}; const add = (i, n) => { gains[i] = (gains[i] || 0) + n; };
  G.opts.forEach((o, k) => { const v = voters(G, k); if (o.true) v.forEach(i => { add(i, 2 * w); G.players[i].found++; }); else o.by.forEach(b => { if (v.length) add(b, v.length * w); G.players[b].fooled += v.length; }); });
  for (const l of Object.values(G.likes)) for (const k of l) for (const b of G.opts[k].by) G.players[b].laughs++;
  G.gains = gains; G.order = [...shuffle(G.opts.map((_, k) => k).filter(k => !G.opts[k].true && voters(G, k).length)).sort((a, b) => voters(G, a).length - voters(G, b).length), G.opts.findIndex(o => o.true)];
  G.phase = 'show'; G.shown = 0; G.open = false; G.t = SHOW.hold + .7;
}
export const showing = G => G.phase === 'show' ? G.order[G.shown] : -1;
export function reveal(G) {                       // the next beat: open this pie, or bring out another
  if (!G.open) { G.open = true; G.t = G.opts[showing(G)].true ? SHOW.truth : SHOW.lie; return; }
  if (G.shown < G.order.length - 1) { G.shown++; G.open = false; G.t = SHOW.hold; return; }
  for (const [i, n] of Object.entries(G.gains)) G.players[i].score += n; G.phase = 'result'; G.t = WAIT.result; G.ready = [];
}
export const ready = (G, i) => { if (G.phase !== 'result' || G.ready.includes(i)) return false; G.ready.push(i); return true; };
export function finish(G) {
  const all = here(G), top = Math.max(0, ...all.map(i => G.players[i].score)), best = k => { const m = Math.max(0, ...all.map(i => G.players[i][k])); return m ? all.filter(i => G.players[i][k] === m) : []; };
  G.phase = 'over'; G.over = { win: top ? all.filter(i => G.players[i].score === top) : [], fooled: best('fooled'), found: best('found'), laughs: best('laughs') };
}
// Whether everyone who can act has. `away` holds players whose phones have dropped off.
export const settled = (G, away = []) => { const a = here(G).filter(i => !away.includes(i)); if (!a.length) return false; return G.phase === 'write' ? a.every(i => i in G.lies) : G.phase === 'vote' ? a.every(i => i in G.votes) : G.phase === 'result' ? a.every(i => G.players[i].bot || G.ready.includes(i)) && a.some(i => !G.players[i].bot) : false; };
export function step(G, dt, away, deck) {         // returns true when the phase moved on
  if (G.phase === 'over') return false; G.t -= dt; const done = settled(G, away);
  if (done && G.t > 1.2 && G.phase !== 'result') G.t = 1.2;    // a breath, so the last pie is seen landing
  if (G.phase === 'pick' && away.includes(G.picker) && G.t > 3) G.t = 3;
  if (G.t > 0 && !(done && G.phase === 'result')) return false;
  if (G.phase === 'pick') { if (!choose(G, G.picker, G.topics[Math.floor(Math.random() * G.topics.length)], deck)) next(G, deck); }
  else if (G.phase === 'write') deal(G); else if (G.phase === 'vote') count(G); else if (G.phase === 'show') reveal(G); else next(G, deck);
  return true;
}
export function leave(G, i) { G.players[i].gone = true; delete G.lies[i]; if (G.phase === 'pick' && G.picker === i) G.picker = here(G)[0] ?? i; }
// Players the car runs.
export function bot(G, i, m, dt, deck) {
  if (m.at !== G.phase + G.round) { m.at = G.phase + G.round; m.wait = G.phase === 'write' ? 6 + Math.random() * 12 : 3 + Math.random() * 6; } if ((m.wait -= dt) > 0) return false; m.wait = 1e9;
  if (G.phase === 'pick' && G.picker === i) return choose(G, i, G.topics[Math.floor(Math.random() * 3)], deck);
  if (G.phase === 'write' && !(i in G.lies)) { const said = Object.values(G.lies).concat(Object.values(G.ideas)), f = G.q.fibs.filter(f => !said.some(l => same(l, f))).pop(); return !!f && write(G, i, f) === 'ok'; }
  if (G.phase === 'vote' && !(i in G.votes)) { const can = G.opts.map((_, k) => k).filter(k => !mine(G, i, k)), t = can.find(k => G.opts[k].true); return vote(G, i, Math.random() < .35 ? t : can[Math.floor(Math.random() * can.length)]); }
  return false;
}
