// What a poker hand is worth. A card is 0 to 51: rank * 4 + suit, with rank 0 = two up to 12 = ace, and suits clubs, diamonds, hearts, spades.
export const rank = c => c >> 2, suit = c => c & 3;
export const RANKS = '23456789TJQKA', SUITS = 'cdhs';
export const text = c => RANKS[rank(c)] + SUITS[suit(c)], card = s => RANKS.indexOf(s[0]) * 4 + SUITS.indexOf(s[1]);
const ONE = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], MANY = ONE.map(w => w === 'six' ? 'sixes' : w + 's');

// Every score is a number and bigger always wins, for low hands too. Works on one to five cards, so it can also rank the cards showing in stud.
const count = new Uint8Array(13);
function groups(cards, aceLow) {                  // [category, tie-break number], from pairs and high cards alone
  count.fill(0); for (const c of cards) count[aceLow ? (rank(c) + 1) % 13 : rank(c)]++;
  let key = 0, a = 0, b = 0;
  for (let n = 4; n; n--) for (let r = 12; r >= 0; r--) if (count[r] === n) { key = key * 14 + r + 1; if (!a) a = n; else if (!b) b = n; }
  for (let n = cards.length; n < 5; n++) key *= 14;
  return [a === 4 ? 7 : a === 3 ? b === 2 ? 6 : 3 : a === 2 ? b === 2 ? 2 : 1 : 0, key];
}
const BIG = 14 ** 5;
function straight(cards, short, wheel = true) {   // the top rank of a straight, or -1
  let bits = 0; for (const c of cards) bits |= 1 << rank(c);
  if (wheel && bits === 0b1000000001111) return 3; if (short && bits === 0b1000011110000) return 7;       // with six the lowest card, ace to nine is a straight
  for (let r = 4; r < 13; r++) if (bits === 0b11111 << r - 4) return r;
  return -1;
}
const flushed = cards => cards.length === 5 && cards.every(c => suit(c) === suit(cards[0]));
export function high(cards, short, wheel = true) {
  let [cat, key] = groups(cards);
  if (cards.length === 5 && !cat) {
    const s = straight(cards, short, wheel), f = flushed(cards);
    if (s >= 0) { cat = f ? 8 : 4; key = s; } else if (f) cat = 5;
  }
  const order = short && (cat === 5 || cat === 6) ? 11 - cat : cat;     // short deck: a flush beats a full house
  return order * BIG * 14 + key;
}
export const lowA5 = cards => { const [cat, key] = groups(cards, true); return -(cat * BIG * 14 + key); };   // ace is low, straights and flushes don't count
export const eight = cards => { let bits = 0; for (const c of cards) { const r = (rank(c) + 1) % 13; if (r > 7 || bits & 1 << r) return null; bits |= 1 << r; } return lowA5(cards); };
export const low27 = cards => -high(cards, false, false);                // ace is high, straights and flushes count against you
export function badugi(cards) {                   // up to four cards, all different ranks and suits: { score, cards }
  let best = null;
  for (let m = 1; m < 1 << cards.length; m++) {
    const pick = cards.filter((_, i) => m >> i & 1); if (pick.length > 4) continue;
    if (new Set(pick.map(rank)).size < pick.length || new Set(pick.map(suit)).size < pick.length) continue;
    const lows = pick.map(c => (rank(c) + 1) % 13).sort((a, b) => b - a), score = pick.length * 1e6 - lows.reduce((a, r) => a * 14 + r + 1, 0);
    if (!best || score > best.score) best = { score, cards: pick };
  }
  return best;
}

const picks = {};                                 // all ways to choose k of n, worked out once
export const choose = (n, k) => picks[n + ',' + k] ??= (() => { const out = []; const go = (from, got) => { if (got.length === k) return void out.push(got); for (let i = from; i < n; i++) go(i + 1, [...got, i]); }; go(0, []); return out; })();
const VALUE = { high: c => high(c), short: c => high(c, true), a5: lowA5, eight, 27: low27 };

// The best five cards for a player. exact: how many must come from their own hand (Omaha is 2), or 0 for any mix.
export function best(kind, own, board = [], exact = 0) {
  if (kind === 'badugi') return badugi(own);
  const f = VALUE[kind]; let top = null; const five = new Array(5);
  const look = () => { const s = f(five); if (s !== null && (top === null || s > top.score)) top = { score: s, cards: [...five] }; };
  if (exact) {
    if (board.length < 5 - exact) return null;
    for (const a of choose(own.length, exact)) for (const b of choose(board.length, 5 - exact)) { a.forEach((i, k) => { five[k] = own[i]; }); b.forEach((i, k) => { five[exact + k] = board[i]; }); look(); }
  } else {
    const all = board.length ? [...own, ...board] : own;
    if (all.length < 5) { if (kind === 'eight') return null; const s = f(all); return { score: s, cards: [...all] }; }
    for (const a of choose(all.length, 5)) { for (let k = 0; k < 5; k++) five[k] = all[a[k]]; look(); }
  }
  return top;
}

export function say(kind, hand) {                 // plain words for a hand
  if (!hand) return '';
  const cards = hand.cards, n = {}; for (const c of cards) n[rank(c)] = (n[rank(c)] || 0) + 1;
  const by = k => Object.keys(n).filter(r => n[r] === k).map(Number).sort((a, b) => b - a), low = kind !== 'high' && kind !== 'short';
  const name = r => r === 8 ? '10' : RANKS[r];
  const run = (aceLow) => cards.map(rank).sort((a, b) => (aceLow ? (b + 1) % 13 - (a + 1) % 13 : b - a)).map(name).join('-');
  if (kind === 'badugi') return cards.length === 4 ? `Badugi, ${run(true)}` : `${['', 'One', 'Two', 'Three'][cards.length]}-card hand, ${run(true)}`;
  if (low && Object.keys(n).length === cards.length) {
    if (kind === '27') { if (cards.length === 5) { const s = straight(cards, false, false), f = flushed(cards); if (s >= 0 || f) return `${s >= 0 && f ? 'A straight flush' : f ? 'A flush' : 'A straight'}, ${run()}`; } return `${run()} low`; }
    return `${run(true)} low`;
  }
  const f = cards.length === 5 && flushed(cards), s = cards.length === 5 && !low ? straight(cards, kind === 'short') : -1;
  if (s >= 0 && f) return s === 12 ? 'A royal flush' : `A straight flush, ${ONE[s]} high`;
  if (by(4).length) return `Four ${MANY[by(4)[0]]}`;
  if (by(3).length && by(2).length) return `Full house, ${MANY[by(3)[0]]} over ${MANY[by(2)[0]]}`;
  if (f && !low) return `A flush, ${ONE[Math.max(...cards.map(rank))]} high`;
  if (s >= 0) return `A straight, ${ONE[s]} high`;
  if (by(3).length) return `Three ${MANY[by(3)[0]]}`;
  if (by(2).length > 1) return `Two pair, ${MANY[by(2)[0]]} and ${MANY[by(2)[1]]}`;
  if (by(2).length) return `A pair of ${MANY[by(2)[0]]}`;
  const top = ONE[Math.max(...cards.map(rank))]; return `${top[0].toUpperCase() + top.slice(1)} high`;
}
