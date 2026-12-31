// The rules, with no drawing. The table moves one small step at a time: next() does one thing and says what it was,
// so whatever is on screen always matches the state. It returns null when the table is waiting for somebody.
import { rank } from './cards.js';
export const SEATS = 5, START = 1000, LOAN = 500, MIN = 5, DECKS = 6, HANDS = 3;

const dice = n => { const a = new Uint32Array(1), top = 2 ** 32 - 2 ** 32 % n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
export const freshShoe = () => { const s = Array.from({ length: DECKS * 52 }, (_, i) => i % 52); for (let i = s.length - 1; i > 0; i--) { const j = dice(i + 1); [s[i], s[j]] = [s[j], s[i]]; } return s; };
export const worth = c => Math.min(10, rank(c) + 1);
export function total(cards) { let n = 0, ace = false; for (const c of cards) { n += worth(c); ace ||= rank(c) === 0; } return ace && n <= 11 ? { n: n + 10, soft: true } : { n, soft: false }; }
export const natural = h => h.c.length === 2 && !h.split && total(h.c).n === 21;
const up5 = n => Math.ceil(n / 5) * 5, down5 = n => Math.floor(n / 5) * 5;       // odd halves go the player's way

export const newPlayer = (pid, name, local = false) => ({ pid, name, local, chips: START, loan: 0, bet: 0, last: 0, ready: false, hands: [], ins: null, won: 0, best: 0, naturals: 0 });
export const newGame = (people, rounds) => ({ players: people.map(p => newPlayer(p.pid, p.name, p.local)), waiting: [], dealer: { c: [], open: false }, shoe: freshShoe(), phase: 'bet', turn: null, round: 1, rounds });
export const worthOf = p => p.chips - p.loan;
export const inPlay = p => p.hands.length > 0;

// ---- What people can do ----
export function bet(G, i, n, ready) {            // bets change freely until everybody is ready
  const p = G.players[i]; if (G.phase !== 'bet' || !p || !Number.isInteger(n) || n < 0 || n % 5 || n > p.chips) return false;
  p.bet = n; p.ready = !!ready; return true;
}
export const allReady = G => G.phase === 'bet' && G.players.length > 0 && G.players.every(p => p.ready) && G.players.some(p => p.bet);
export function start(G) {                       // anyone who hasn't placed a bet sits this one out
  if (G.phase !== 'bet' || !G.players.some(p => p.ready && p.bet)) return false;
  for (const p of G.players) { if (!p.ready) p.bet = 0; p.won = 0; p.ins = null; if (p.bet) { p.chips -= p.bet; p.last = p.bet; p.hands = [{ c: [], bet: p.bet }]; } else p.hands = []; }
  G.dealer = { c: [], open: false }; G.phase = G.shoe.length < DECKS * 13 ? 'shuffle' : 'deal'; return true;
}
export const insurance = p => down5(p.bet / 2);
export function insure(G, i, yes) {
  const p = G.players[i]; if (G.phase !== 'insure' || !p || p.ins !== null) return false;
  if (yes && (insurance(p) < MIN || p.chips < insurance(p))) return false;
  p.ins = yes ? insurance(p) : 0; p.chips -= p.ins; return true;
}
export const hand = G => G.phase === 'play' && G.turn ? G.players[G.turn.i].hands[G.turn.h] : null;
export function moves(G) {
  const h = hand(G); if (!h || h.c.length < 2 || h.done || total(h.c).n >= 21) return null; const p = G.players[G.turn.i], two = h.c.length === 2, rich = p.chips >= h.bet;
  return { hit: true, stand: true, double: two && rich, split: two && rich && worth(h.c[0]) === worth(h.c[1]) && p.hands.length < HANDS };
}
export function act(G, i, what) {                // hit, stand, double or split. Returns an event for the screen.
  const can = moves(G); if (!can?.[what] || G.turn.i !== i) return null; const p = G.players[i], k = G.turn.h, h = p.hands[k];
  if (what === 'stand') h.done = true;
  if (what === 'hit') h.owed = 1;
  if (what === 'double') { p.chips -= h.bet; h.bet *= 2; h.owed = 1; h.doubled = true; }
  if (what === 'split') { p.chips -= h.bet; const aces = rank(h.c[0]) === 0; p.hands.splice(k + 1, 0, { c: [h.c.pop()], bet: h.bet, split: true, aces }); Object.assign(h, { split: true, aces }); }
  return { e: what, i, h: k };
}
export function leave(G, i) {                    // out now if they can be, or else when this hand is over
  const p = G.players[i]; if (G.phase === 'bet' || G.phase === 'over' || (!inPlay(p) && !G.turn)) { G.players.splice(i, 1); return; }
  p.gone = true; for (const h of p.hands) if (!h.owed) h.done = true; if (G.phase === 'insure' && p.ins === null) p.ins = 0;
}
export function join(G, pid, name, local) { const p = newPlayer(pid, name, local); if (G.phase === 'bet') G.players.push(p); else G.waiting.push(p); }

// ---- The dealer's side ----
const draw = (G, to) => { const c = G.shoe.pop(); to.push(c); return c; };
const seats = G => G.players.flatMap((p, i) => inPlay(p) ? [i] : []);
const ten = G => worth(G.dealer.c[0]);
export function next(G) {
  const D = G.dealer;
  switch (G.phase) {
    case 'shuffle': G.shoe = freshShoe(); G.phase = 'deal'; return { e: 'shuffle' };
    case 'deal': {
      const s = seats(G); for (let k = 0; k < 2; k++) { for (const i of s) { const h = G.players[i].hands[0]; if (h.c.length <= k) return { e: 'card', i, h: 0, k, c: draw(G, h.c) }; } if (D.c.length <= k) return { e: 'dealer', k, c: draw(G, D.c), down: k === 1 }; }
      if (ten(G) === 1) { G.phase = 'insure'; for (const i of s) { const p = G.players[i]; if (p.gone || insurance(p) < MIN || p.chips < insurance(p)) p.ins = 0; } return { e: 'offer' }; }
      G.phase = ten(G) === 10 ? 'peek' : 'play'; G.turn = { i: s[0], h: 0 }; return { e: 'dealt' };
    }
    case 'insure': if (seats(G).some(i => G.players[i].ins === null)) return null; G.phase = 'peek'; G.turn = { i: seats(G)[0], h: 0 }; return { e: 'closed' };
    case 'peek': {
      const yes = natural({ c: D.c }), paid = []; for (const i of seats(G)) { const p = G.players[i]; if (p.ins) { paid.push({ i, n: p.ins }); if (yes) { p.chips += p.ins * 3; p.won += p.ins * 2; } else p.won -= p.ins; } }
      G.phase = yes ? 'reveal' : 'play'; if (yes) G.turn = null; return { e: 'peek', yes, paid };
    }
    case 'play': {
      const t = G.turn, p = G.players[t.i], h = p?.hands[t.h];
      if (h) {
        if (h.owed || h.c.length < 2) { h.owed = 0; const c = draw(G, h.c), n = total(h.c).n; if (h.doubled || h.aces || p.gone) h.done = true; if (n > 21) { h.done = true; h.res = 'bust'; p.won -= h.bet; } return { e: 'card', i: t.i, h: t.h, k: h.c.length - 1, c, bust: n > 21, made: n === 21 }; }
        if (!h.done && total(h.c).n < 21) return null;
        const first = !h.done && natural(h); h.done = true; if (first) { p.naturals++; return { e: 'natural', i: t.i }; }
        if (t.h + 1 < p.hands.length) t.h++; else { const on = seats(G).find(i => i > t.i); if (on === undefined) { G.turn = null; G.phase = 'reveal'; } else G.turn = { i: on, h: 0 }; }
        return { e: 'turn' };
      }
      G.turn = null; G.phase = 'reveal'; return { e: 'turn' };
    }
    case 'reveal': D.open = true; G.phase = 'draw'; return { e: 'reveal', bj: natural({ c: D.c }) };
    case 'draw': {
      const live = G.players.some(p => p.hands.some(h => h.res !== 'bust' && !natural(h))), n = total(D.c).n;
      if (live && n < 17) { const c = draw(G, D.c); return { e: 'dealer', k: D.c.length - 1, c, bust: total(D.c).n > 21 }; }
      G.phase = 'pay'; return { e: 'stands', n, bust: n > 21, live };
    }
    case 'pay': {
      const i = seats(G).find(i => !G.players[i].paid); if (i === undefined) { G.phase = 'end'; return { e: 'end' }; }
      const p = G.players[i], d = total(D.c).n, dbj = natural({ c: D.c }), out = []; p.paid = true;
      p.hands.forEach((h, k) => {
        if (h.res === 'bust') return; const n = total(h.c).n, bj = natural(h);
        h.res = bj && !dbj ? 'natural' : dbj && !bj ? 'lose' : d > 21 || n > d ? 'win' : n === d ? 'push' : 'lose';
        h.pay = h.res === 'natural' ? h.bet + up5(h.bet * 1.5) : h.res === 'win' ? h.bet * 2 : h.res === 'push' ? h.bet : 0;
        p.chips += h.pay; p.won += h.pay - h.bet; out.push({ h: k, res: h.res, bet: h.bet, pay: h.pay });
      });
      p.best = Math.max(p.best, p.won); return { e: 'settle', i, out, won: p.won };
    }
  }
  return null;
}
export function nextRound(G) {                   // clears the table. Returns who had to borrow.
  if (G.phase !== 'end') return []; G.players = G.players.filter(p => !p.gone); const lent = [];
  if (G.rounds && G.round >= G.rounds) { G.phase = 'over'; G.players.forEach(clear); G.dealer = { c: [], open: false }; return lent; }
  while (G.players.length < SEATS && G.waiting.length) G.players.push(G.waiting.shift());
  G.round++; G.phase = 'bet'; G.turn = null; G.dealer = { c: [], open: false };
  G.players.forEach((p, i) => { clear(p); if (p.chips < MIN) { p.chips += LOAN; p.loan += LOAN; lent.push(i); } }); return lent;
}
const clear = p => Object.assign(p, { bet: 0, ready: false, hands: [], ins: null, paid: false });
export const ranking = G => G.players.map((p, i) => ({ i, n: worthOf(p) })).sort((a, b) => b.n - a.n);

// What the textbook says to do here: six decks, dealer stands on 17, doubling after a split allowed.
export function advice(G) {
  const can = moves(G); if (!can) return null; const { c } = hand(G), d = ten(G), t = total(c), a = worth(c[0]), between = (lo, hi) => d >= lo && d <= hi;       // d is 1 for an ace
  if (can.split) { if (a === 1 || a === 8) return 'split'; if ((a === 9 && between(2, 9) && d !== 7) || ((a === 2 || a === 3 || a === 7) && between(2, 7)) || (a === 6 && between(2, 6)) || (a === 4 && between(5, 6))) return 'split'; }
  const dbl = other => can.double ? 'double' : other;
  if (t.soft) { if (t.n >= 19) return 'stand'; if (t.n === 18) return between(3, 6) ? dbl('stand') : between(2, 8) ? 'stand' : 'hit'; return between(t.n === 17 ? 3 : t.n >= 15 ? 4 : 5, 6) ? dbl('hit') : 'hit'; }
  if (t.n >= 17) return 'stand'; if (t.n >= 13) return between(2, 6) ? 'stand' : 'hit'; if (t.n === 12) return between(4, 6) ? 'stand' : 'hit';
  if (t.n === 11) return d !== 1 ? dbl('hit') : 'hit'; if (t.n === 10) return between(2, 9) ? dbl('hit') : 'hit'; if (t.n === 9) return between(3, 6) ? dbl('hit') : 'hit'; return 'hit';
}
