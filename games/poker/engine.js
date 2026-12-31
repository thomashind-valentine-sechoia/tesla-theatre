// The rules. Nothing here draws or talks to phones. step() moves the hand on by one visible thing and says what it was, so the car can animate each one.
import { GAMES, MIXES, LEVELS, PACES, STACK, UNIT } from './games.js';
import { best, say, rank, suit, high, lowA5 } from './hands.js';

const roll = n => { const a = new Uint32Array(1), top = 2 ** 32 - 2 ** 32 % n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = roll(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const unit = n => Math.max(UNIT, Math.round(n / UNIT) * UNIT);

export function newGame(people, { game = 'holdem', limit = 'own', pace = 'steady' } = {}) {
  return {
    players: people.map(({ pid, name, bot }) => ({ pid, name, bot, chips: STACK, refills: 0, cards: [], bet: 0, total: 0, folded: true })),
    game, limit, pace, hand: 0, level: 0, button: roll(people.length), phase: 'next', board: [], pot: 0, mix: 0, orbit: 0,
  };
}
export const rules = G => GAMES[G.now];
export const inHand = G => G.players.flatMap((p, i) => p.folded ? [] : [i]);
export const alive = G => G.players.flatMap((p, i) => p.out ? [] : [i]);
export const blinds = G => LEVELS[G.level];
export const potNow = G => G.pot + G.players.reduce((a, p) => a + p.bet, 0);
const after = (G, i, ok) => { const n = G.players.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (ok(G.players[j], j)) return j; } return -1; };
const limitOf = G => G.limit !== 'own' ? G.limit : MIXES[G.game]?.limit === 'fixed' ? 'fixed' : rules(G).limit;

// ---- Starting a hand ----
export function nextHand(G) {
  if (G.phase !== 'next') return;
  for (const p of G.players) {
    if (p.leaving && !p.out) { p.out = 'left'; p.chips = 0; }
    if (!p.out && !p.chips) { if (PACES[G.pace].every) p.out = 'bust'; else { p.chips = STACK; p.refills++; } }
    Object.assign(p, { cards: [], bet: 0, total: 0, folded: !!p.out, did: null, shown: false, acted: false, swapped: null });
  }
  if (alive(G).length < 2) { G.phase = 'over'; return; }
  const every = PACES[G.pace].every; G.level = every ? Math.min(LEVELS.length - 1, Math.floor(G.hand / every)) : 0;
  G.hand++; const old = G.button; G.button = after(G, G.button, p => !p.out);
  Object.assign(G, { board: [], pot: 0, high: 0, at: 0, open: false, results: null, wins: null, closing: false, need: [], turn: -1, shown: null, muck: [], last: -1 });
  if (G.game === 'horse') { if (G.hand > 1 && G.button <= old) G.mix++; begin(G, MIXES.horse.games[G.mix % 5]); }
  else if (G.game === 'choice') { G.phase = 'choose'; G.turn = G.button; }
  else begin(G, G.game);
}
export function chooseGame(G, i, key) { if (G.phase !== 'choose' || i !== G.turn || !GAMES[key]) return false; begin(G, key); return true; }
function begin(G, key) {
  G.now = key; G.phase = 'go'; G.at = -1; G.turn = -1; G.betting = limitOf(G);
  G.deck = shuffle(Array.from({ length: 52 }, (_, c) => c).filter(c => !rules(G).short || rank(c) > 3));
}

// ---- Moving on by one thing ----
const pay = (G, i, n) => { const p = G.players[i]; n = Math.min(n, p.chips); p.chips -= n; p.bet += n; p.total += n; return n; };
const draw1 = (G, not = []) => {
  if (!G.deck.length) { const keep = G.muck.filter(c => !not.includes(c)), from = keep.length ? keep : G.muck; G.deck = shuffle([...from]); G.muck = G.muck.filter(c => !from.includes(c)); }
  return G.deck.pop();
};
const inOrder = (G, from = G.button) => { const out = [], n = G.players.length; for (let k = 1; k <= n; k++) { const j = (from + k) % n; if (!G.players[j].folded) out.push(j); } return out; };

export function step(G) {
  if (G.phase !== 'go') return null;
  if (G.at < 0) return post(G);
  if (G.closing) return collect(G);
  const live = inHand(G); if (G.wins) return award(G); if (live.length === 1) return alone(G, live[0]);
  const plan = rules(G).plan, s = plan[G.at];
  const owes = i => G.players[i].chips > 0 && G.players[i].bet < Math.max(...G.players.map((q, k) => k === i ? 0 : q.bet));
  const shut = live.filter(i => G.players[i].chips > 0).length < 2 && !live.some(owes);
  if (shut && !G.open && s && G.at > 0 && !plan.slice(G.at).some(x => x.draw || x.discard)) { G.open = true; return { e: 'open', players: live }; }
  if (!s) return showdown(G);
  if (s.deal) {
    const out = []; for (const ch of s.deal) for (const i of inOrder(G)) { const c = { c: draw1(G), up: ch === 'u' }; G.players[i].cards.push(c); out.push({ i, ...c, n: G.players[i].cards.length - 1 }); }
    G.at++; return { e: 'deal', cards: out };
  }
  if (s.board) { const cards = Array.from({ length: s.board }, () => draw1(G)); G.board.push(...cards); G.at++; return { e: 'board', cards }; }
  if (s.discard) { G.phase = 'discard'; G.need = [...live]; return { e: 'discard', n: s.discard }; }
  if (s.draw) { G.phase = 'draw'; G.need = inOrder(G); G.turn = G.need[0]; for (const i of live) G.players[i].swapped = null; return { e: 'draw', i: G.turn }; }
  return openBetting(G, s);
}
function post(G) {                                // blinds, or a small ante from everyone in stud
  const [sb, bb] = blinds(G), paid = []; G.at = 0;
  if (rules(G).stud) {
    const ante = unit(bb / 6); for (const i of inHand(G)) { const n = pay(G, i, ante); paid.push({ i, n }); }
    G.closing = 'ante';
  } else {
    const two = alive(G).length === 2, s = two ? G.button : after(G, G.button, p => !p.out), b = after(G, s, p => !p.out);
    paid.push({ i: s, n: pay(G, s, sb), what: 'small' }, { i: b, n: pay(G, b, bb), what: 'big' }); G.high = bb; G.bigBlind = b;
    for (const x of paid) G.players[x.i].did = { k: x.what, n: x.n };
  }
  return { e: 'post', paid };
}
const showing = (G, i) => G.players[i].cards.filter(c => c.up).map(c => c.c);
function openBetting(G, s) {
  const first = G.at === 1, blind = first && !rules(G).stud, bb = blinds(G)[1], size = G.betting === 'fixed' ? bb * s.bet : bb;
  Object.assign(G, { size, step: size, raises: blind ? 1 : 0 }); if (!blind) G.high = 0;
  for (const p of G.players) { p.acted = false; p.saw = 0; if (!blind) p.did = p.folded || !p.did || p.did.k === 'allin' ? p.did : null; }
  const order = inOrder(G); let from = order[0], ev = { e: 'turn' };
  if (blind) from = after(G, G.bigBlind, p => !p.folded);
  if (s.first === 'show') { const f = rules(G).kinds[0] === 'a5' ? lowA5 : high; let top = -Infinity; for (const i of order) { const v = f(showing(G, i)); if (v > top) { top = v; from = i; } } }
  const can = inHand(G).filter(i => G.players[i].chips > 0);
  if (s.first === 'bring' && can.length) {
    const razz = rules(G).kinds[0] === 'a5', v = i => { const c = showing(G, i)[0]; return (razz ? -((rank(c) + 1) % 13) : rank(c)) * 4 + (razz ? -suit(c) : suit(c)); };
    const low = can.reduce((a, i) => v(i) < v(a) ? i : a), n = pay(G, low, unit(bb / 3)); G.high = Math.max(n, unit(bb / 3)); G.players[low].did = { k: 'bring', n };
    ev = { e: 'bring', i: low, n }; from = after(G, low, p => !p.folded); G.brought = low;
  } else G.brought = -1;
  G.need = can.filter(i => i !== G.brought && G.players[i].chips > 0 && (can.length > 1 || G.players[i].bet < Math.max(0, ...G.players.map((q, k) => k === i ? 0 : q.bet))));
  if (!G.need.length) { G.at++; G.closing = G.players.some(p => p.bet) ? 'bets' : false; return ev.e === 'bring' ? ev : { e: 'quiet' }; }
  G.phase = 'bet'; G.turn = G.need.includes(from) ? from : after(G, from, (p, i) => G.need.includes(i)); return ev;
}
function collect(G) {
  let back = null; const bets = G.players.map((p, i) => ({ i, n: p.bet })).sort((a, b) => b.n - a.n);
  if (G.closing !== 'ante' && bets[0].n > (bets[1]?.n ?? 0)) { const n = bets[0].n - (bets[1]?.n ?? 0), p = G.players[bets[0].i]; p.chips += n; p.bet -= n; p.total -= n; back = { i: bets[0].i, n }; }
  const from = G.players.map(p => p.bet); for (const p of G.players) { G.pot += p.bet; p.bet = 0; }
  G.closing = false; return { e: 'collect', from, back };
}

// ---- Betting ----
export function legal(G, i) {
  if (G.phase !== 'bet' || G.turn !== i) return null;
  const p = G.players[i], due = Math.max(0, G.high - p.bet), call = Math.min(due, p.chips), all = p.bet + p.chips;
  const others = inHand(G).some(k => k !== i && G.players[k].chips > 0), again = !p.acted || G.high - p.saw >= G.step;
  let min, max;
  if (G.betting === 'fixed') { min = max = G.high < G.size ? G.size : G.high + G.size; }
  else { min = G.high < G.size ? G.size : G.high + G.step; max = G.betting === 'pot' ? Math.max(min, G.high + potNow(G) + due) : all; }
  max = Math.min(max, all); min = Math.min(min, max);
  const raise = all > G.high && others && again && !(G.betting === 'fixed' && G.raises >= 4);
  return { call, check: !due, raise, min, max, all, high: G.high, pot: potNow(G), fixed: G.betting === 'fixed' };
}
export function act(G, i, k, to) {
  const L = legal(G, i); if (!L) return null; const p = G.players[i];
  if (k === 'check' || k === 'call') k = L.check ? 'check' : 'call';
  let n = 0;
  if (k === 'fold') fold(G, i);
  else if (k === 'call') n = pay(G, i, L.call);
  else if (k === 'raise') {
    to = Math.round(Number(to) / UNIT) * UNIT; if (!L.raise || !Number.isFinite(to)) return null; to = Math.min(L.max, Math.max(L.min, to));
    const opened = G.high > 0, up = to - G.high; n = pay(G, i, to - p.bet);
    if (up >= G.step || (G.betting === 'fixed' && to >= G.size)) { G.step = G.betting === 'fixed' ? G.size : Math.max(G.size, up); G.raises++; }
    G.high = to; G.last = i; k = opened ? 'raise' : 'bet'; G.need = inHand(G).filter(j => j !== i && G.players[j].chips > 0);
  } else if (k !== 'check') return null;
  p.acted = true; p.saw = G.high; const allin = n > 0 && !p.chips; p.did = { k: allin ? 'allin' : k, n: p.bet };
  G.need = G.need.filter(j => j !== i); onward(G, i);
  return { e: 'act', i, k, n, to: p.bet, allin };
}
function fold(G, i) { const p = G.players[i]; p.folded = true; G.muck.push(...p.cards.map(c => c.c)); }
function onward(G, i) {
  const live = inHand(G).length;
  if (live > 1 && G.need.length) { G.turn = after(G, i, (p, j) => G.need.includes(j)); return; }
  G.phase = 'go'; G.turn = -1; G.at++; G.closing = G.players.some(p => p.bet) ? 'bets' : false;
}

// ---- Swapping and throwing away ----
export const swaps = G => G.phase === 'draw' || G.phase === 'discard' ? rules(G).plan[G.at] : null;
const clean = (p, list) => Array.isArray(list) ? [...new Set(list)].filter(k => Number.isInteger(k) && k >= 0 && k < p.cards.length) : [];
export function swap(G, i, list) {
  if (G.phase !== 'draw' || G.turn !== i) return null;
  const p = G.players[i], at = clean(p, list), gone = at.map(k => p.cards[k].c), fresh = [];
  for (const k of at) { p.cards[k] = { c: draw1(G, gone), up: false }; fresh.push({ n: k, c: p.cards[k].c }); }
  G.muck.push(...gone); p.swapped = at.length; p.fresh = at; G.need = G.need.filter(j => j !== i);
  if (G.need.length) G.turn = G.need[0]; else { G.phase = 'go'; G.turn = -1; G.at++; }
  return { e: 'swap', i, at, fresh };
}
export function toss(G, i, list) {
  if (G.phase !== 'discard' || !G.need.includes(i)) return null;
  const p = G.players[i], at = clean(p, list); if (at.length !== rules(G).plan[G.at].discard) return null;
  G.muck.push(...at.map(k => p.cards[k].c)); p.cards = p.cards.filter((_, k) => !at.includes(k)); G.need = G.need.filter(j => j !== i);
  if (!G.need.length) { G.phase = 'go'; G.at++; }
  return { e: 'toss', i, at };
}

// ---- The end of a hand ----
export const handOf = (G, i, kind = rules(G).kinds[0]) => { const p = G.players[i], own = p.cards.map(c => c.c), h = best(kind, own, G.board, rules(G).exact); return h && { ...h, text: say(kind, h) }; };
export function madeSoFar(G, i) {                 // plain words for what this player holds right now
  const R = rules(G), own = G.players[i].cards.map(c => c.c); if (!own.length) return '';
  if (R.exact && G.board.length < 3) { const h = best('high', own.filter((c, k) => own.findIndex(d => rank(d) === rank(c)) !== k || own.filter(d => rank(d) === rank(c)).length > 1).slice(0, 2)); return own.some((c, k) => own.findIndex(d => rank(d) === rank(c)) !== k) ? say('high', h) : ''; }
  return R.kinds.map(k => own.length + G.board.length < 5 && k === 'eight' ? '' : handOf(G, i, k)?.text ?? '').filter(Boolean).join(' and ');
}
function pots(G) {                                // the main pot, then a side pot for each all-in
  const live = inHand(G), steps = [...new Set(live.map(i => G.players[i].total))].sort((a, b) => a - b), out = []; let from = 0, left = G.pot;
  for (const to of steps) { const n = G.players.reduce((a, p) => a + Math.min(p.total, to) - Math.min(p.total, from), 0); if (n) out.push({ n, who: live.filter(i => G.players[i].total >= to) }); left -= n; from = to; }
  if (left && out.length) out.at(-1).n += left;
  return out.reduce((a, p) => { const o = a.at(-1); if (o && o.who.length === p.who.length) o.n += p.n; else a.push(p); return a; }, []);
}
const share = (G, n, who) => {                    // chips that won't divide go to the first winner left of the button
  const each = Math.floor(n / who.length / UNIT) * UNIT; let odd = n - each * who.length;
  return inOrder(G).filter(i => who.includes(i)).map(i => { const x = Math.min(UNIT, odd); odd -= x; return { i, n: each + x }; });
};
function alone(G, i) { G.wins = [{ n: G.pot, shares: [{ i, n: G.pot }], quiet: true }]; return award(G); }
function showdown(G) {
  const kinds = rules(G).kinds, live = inOrder(G, G.last >= 0 && !G.players[G.last].folded ? (G.last + G.players.length - 1) % G.players.length : G.button);
  G.results = live.map(i => ({ i, hands: kinds.map(k => handOf(G, i, k)) })); const res = i => G.results.find(r => r.i === i).hands;
  G.open = true; for (const i of live) G.players[i].shown = true;
  const all = pots(G); G.wins = all.map((pot, k) => {
    const sides = kinds.map((_, h) => { const ok = pot.who.filter(i => res(i)[h]); if (!ok.length) return null; const top = Math.max(...ok.map(i => res(i)[h].score)); return ok.filter(i => res(i)[h].score === top); });
    const low = sides[1], half = low ? Math.floor(pot.n / 2 / UNIT) * UNIT : 0;
    const shares = [...share(G, pot.n - half, sides[0]).map(s => ({ ...s, side: low ? 'high' : '', ...pickHand(res(s.i)[0]) })), ...(low ? share(G, half, low).map(s => ({ ...s, side: 'low', ...pickHand(res(s.i)[1]) })) : [])];
    return { n: pot.n, name: all.length > 1 ? k ? `side pot${all.length > 2 ? ' ' + k : ''}` : 'main pot' : '', shares, only: pot.who.length === 1 };
  }).reverse();
  return { e: 'show', order: live, results: G.results.map(r => ({ i: r.i, text: r.hands.filter(Boolean).map(h => h.text).join(' and ') })) };
}
const pickHand = h => ({ text: h.text, cards: h.cards });
function award(G) {
  const w = G.wins.shift(); for (const s of w.shares) G.players[s.i].chips += s.n; G.pot -= w.n; G.shown = w;
  if (!G.wins.length) { G.wins = null; G.phase = 'next'; }
  return { e: 'win', ...w, last: G.phase === 'next', bust: G.phase === 'next' ? G.players.flatMap((p, i) => !p.out && !p.chips ? [i] : []) : [] };
}
export function show(G, i) { const p = G.players[i]; if (G.phase !== 'next' || !p?.cards.length || p.shown || G.open && !p.folded) return null; p.shown = true; return { e: 'reveal', i }; }

export function remove(G, i) {                    // somebody has left: their chips go with them
  const p = G.players[i]; if (p.out) return; if (G.wins || (G.phase !== 'next' && G.phase !== 'choose' && inHand(G).length < 2 && !p.folded)) { p.leaving = true; return; }
  const was = G.phase, turn = G.turn; p.out = 'left'; p.chips = 0;
  if (was === 'next' || was === 'over') return;
  if (was === 'choose') { if (alive(G).length < 2) { G.phase = 'next'; } else if (turn === i) { p.folded = true; G.turn = G.button = after(G, i, q => !q.out); } p.folded = true; return; }
  if (p.folded) return; fold(G, i); G.need = G.need.filter(j => j !== i);
  if (was === 'bet') { if (turn === i || inHand(G).length === 1 || !G.need.length) onward(G, i); }
  else if (was === 'draw' || was === 'discard') { if (!G.need.length || inHand(G).length === 1) { G.phase = 'go'; G.turn = -1; G.at++; } else if (turn === i) G.turn = G.need[0]; }
}
export const standings = G => G.players.map((p, i) => ({ i, name: p.name, worth: p.chips - p.refills * STACK, out: p.out })).sort((a, b) => b.worth - a.worth);
