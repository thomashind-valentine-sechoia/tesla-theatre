// How the car plays its own hands, and the chances shown when everyone is all in. It only ever looks at its own cards and the ones face up.
import { GAMES } from './games.js';
import { best, badugi, rank, suit } from './hands.js';
import * as E from './engine.js';

const pickOff = pool => { const i = Math.floor(Math.random() * pool.length), c = pool[i]; pool[i] = pool.at(-1); pool.pop(); return c; };
const low = c => (rank(c) + 1) % 13;               // ace is 0, king is 12

// Which cards a sensible player keeps, as places in the hand to swap.
export function toSwap(key, cards, left = 1) {
  const kind = GAMES[key].kinds[0], all = cards.map((_, i) => i);
  if (kind === 'badugi') { const cap = left > 1 ? 7 : 9, b = badugi(cards.filter(c => low(c) <= cap)); return all.filter(i => !b?.cards.includes(cards[i])); }
  if (kind === 'a5' || kind === '27') {
    const worth = kind === 'a5' ? low : c => rank(c) + 1, cap = left > 1 ? 7 : 8, seen = new Set();
    const keep = all.filter(i => { const w = worth(cards[i]); if (w > cap || seen.has(w)) return false; seen.add(w); return true; });
    if (kind === '27' && keep.length === 5 && best('27', cards).score < -(14 ** 6)) return [keep.sort((a, b) => rank(cards[b]) - rank(cards[a]))[0]];
    return all.filter(i => !keep.includes(i));
  }
  const n = {}; for (const c of cards) n[rank(c)] = (n[rank(c)] || 0) + 1; const most = Math.max(...Object.values(n));
  const made = best('high', cards), cat = Math.floor(made.score / 14 ** 6); if (cat >= 4 && cat !== 7) return [];
  if (most > 1) return all.filter(i => n[rank(cards[i])] === 1);
  for (let s = 0; s < 4; s++) { const f = all.filter(i => suit(cards[i]) === s); if (f.length === 4) return all.filter(i => !f.includes(i)); }
  for (let r = 0; r < 9; r++) { const run = all.filter(i => rank(cards[i]) >= r && rank(cards[i]) < r + 4); if (run.length === 4) return all.filter(i => !run.includes(i)); }
  const tall = all.filter(i => rank(cards[i]) >= 11); return all.filter(i => !tall.includes(i));
}

// Plays the rest of the hand out many times. hands: what is known of each player's cards. Returns each player's share of the pot.
export function chances(key, hands, board, at, rounds = 200, dead = []) {
  const R = GAMES[key], used = new Set([...board, ...dead, ...hands.flatMap(h => h.cards)]), plan = R.plan.slice(at), win = hands.map(() => 0);
  const deck = []; for (let c = R.short ? 16 : 0; c < 52; c++) if (!used.has(c)) deck.push(c);
  const more = plan.reduce((a, s) => a + (s.deal?.length ?? 0), 0), table = plan.reduce((a, s) => a + (s.board ?? 0), 0), draws = plan.filter(s => s.draw);
  for (let r = 0; r < rounds; r++) {
    const pool = [...deck], b = [...board], own = hands.map(h => { const c = [...h.cards]; while (c.length < h.size) c.push(pickOff(pool)); return c; });
    for (let k = 0; k < table; k++) b.push(pickOff(pool));
    for (const c of own) for (let k = 0; k < more && pool.length; k++) c.push(pickOff(pool));
    for (const s of draws) for (const c of own) for (const i of toSwap(key, c, s.of)) if (pool.length) c[i] = pickOff(pool);
    const sides = R.kinds.map(k => { let top = -Infinity, who = []; own.forEach((c, i) => { const h = best(k, c, b, R.exact); if (!h) return; if (h.score > top) { top = h.score; who = [i]; } else if (h.score === top) who.push(i); }); return who; }).filter(w => w.length);
    for (const w of sides) for (const i of w) win[i] += 1 / sides.length / w.length;
  }
  return win.map(w => w / rounds);
}
const known = (G, i) => E.inHand(G).map(j => { const c = G.players[j].cards; return { cards: c.filter(x => j === i || x.up).map(x => x.c), size: c.length }; });
const strength = (G, i, rounds) => { const live = E.inHand(G); return chances(G.now, known(G, i), G.board, G.at, rounds, G.players.filter(p => p.folded).flatMap(p => p.cards.filter(c => c.up).map(c => c.c)))[live.indexOf(i)]; };

const MOOD = [{ tight: .02, push: .5, bluff: .06 }, { tight: -.03, push: .4, bluff: .1 }, { tight: .05, push: .35, bluff: .03 }, { tight: -.01, push: .65, bluff: .14 }];
export function decide(G, i) {                    // [action, amount]
  const L = E.legal(G, i), p = G.players[i], mood = MOOD[(p.mood ?? i) % 4], n = E.inHand(G).length, heavy = GAMES[G.now].exact ? 70 : 130;
  let e = strength(G, i, heavy); const bb = E.blinds(G)[1], heat = Math.max(0, G.raises - 1), pain = L.call / (p.chips + p.bet);
  if (!L.check) e *= 1 - Math.min(.32, .06 * heat + .22 * Math.min(1, L.call / Math.max(bb, L.pot)) * (pain > .3 ? 1.35 : 1));     // a big bet usually means a real hand
  const fair = e * n, odds = L.call / (L.pot + L.call), dice = Math.random();
  const size = f => Math.min(L.max, Math.max(L.min, Math.round((G.high + f * (L.pot + L.call)) / 5) * 5));
  if (L.raise) {
    const bluff = heat < 2 && n < 4 && dice < mood.bluff, strong = fair > 1.45 + heat * .22 && (e > .5 || n > 2) && dice < mood.push + (fair - 1.45);
    if (strong || bluff) { const f = L.fixed ? 0 : bluff ? .5 : .45 + Math.random() * .4; let to = size(f); if (to > p.bet + p.chips * .6 && e > .55 && !bluff) to = L.max; if (to - p.bet < p.chips * .6 || e > .5) return ['raise', to]; }
  }
  if (L.check) return ['check'];
  return e > odds + mood.tight + (pain > .4 ? .05 : 0) ? ['call'] : ['fold'];
}
export function dropWhich(G, i, n) {              // the cards to throw away in pineapple and Irish
  const mine = G.players[i].cards.map(c => c.c), at = mine.map((_, k) => k), out = [];
  const all = n === 1 ? at.map(k => [k]) : at.flatMap(a => at.filter(b => b > a).map(b => [a, b])); let top = -1, pick = all[0];
  for (const gone of all) { const keep = mine.filter((_, k) => !gone.includes(k)), e = chances('holdem', [{ cards: keep, size: 2 }, { cards: [], size: 2 }], G.board, G.board.length ? 4 : 1, 90, gone.map(k => mine[k]))[0]; if (e > top) { top = e; pick = gone; } }
  return pick ?? out;
}
export const winning = G => { const live = E.inHand(G), c = chances(G.now, live.map(i => ({ cards: G.players[i].cards.map(x => x.c), size: G.players[i].cards.length })), G.board, G.at, GAMES[G.now].exact ? 250 : 600, G.muck); return Object.fromEntries(live.map((i, k) => [i, c[k]])); };
