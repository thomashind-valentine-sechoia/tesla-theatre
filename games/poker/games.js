// Every kind of poker on offer, written as the steps of one hand. Play chips only.
// deal: d is face down and u is face up. bet: 1 is a small-bet round and 2 a big-bet round, for fixed limit.
const bets = { d: { bet: 1 }, b: { bet: 2 } }, board = n => ({ board: n }), deal = s => ({ deal: s });
const flop = (down, extra = {}) => [deal('d'.repeat(down)), bets.d, ...(extra.before ? [{ discard: extra.before }] : []), board(3), bets.d, ...(extra.after ? [{ discard: extra.after }] : []), board(1), bets.b, board(1), bets.b];
const stud = [deal('ddu'), { bet: 1, first: 'bring' }, deal('u'), { bet: 1, first: 'show' }, deal('u'), { bet: 2, first: 'show' }, deal('u'), { bet: 2, first: 'show' }, deal('d'), { bet: 2, first: 'show' }];
const stud5 = [deal('du'), { bet: 1, first: 'bring' }, deal('u'), { bet: 1, first: 'show' }, deal('u'), { bet: 2, first: 'show' }, deal('u'), { bet: 2, first: 'show' }];
const triple = n => [deal('d'.repeat(n)), bets.d, { draw: n, of: 3 }, bets.d, { draw: n, of: 2 }, bets.b, { draw: n, of: 1 }, bets.b];
export const GAMES = {
  holdem: { name: 'Texas Hold’em', group: 'Shared cards', limit: 'none', kinds: ['high'], plan: flop(2), tip: 'Two cards each and five on the table. The best five of the seven win.' },
  short: { name: 'Short Deck Hold’em', group: 'Shared cards', limit: 'none', kinds: ['short'], short: true, plan: flop(2), tip: 'Hold’em without the twos to fives. A flush beats a full house, and ace to nine is a straight.' },
  pineapple: { name: 'Pineapple', group: 'Shared cards', limit: 'none', kinds: ['high'], plan: flop(3, { before: 1 }), tip: 'Hold’em with three cards each. Throw one away before the flop.' },
  crazy: { name: 'Crazy Pineapple', group: 'Shared cards', limit: 'none', kinds: ['high'], plan: flop(3, { after: 1 }), tip: 'Hold’em with three cards each. Throw one away after betting on the flop.' },
  irish: { name: 'Irish', group: 'Shared cards', limit: 'pot', kinds: ['high'], plan: flop(4, { after: 2 }), tip: 'Four cards each. Throw two away after betting on the flop, then it plays as hold’em.' },
  omaha: { name: 'Omaha', group: 'Shared cards', limit: 'pot', kinds: ['high'], exact: 2, plan: flop(4), tip: 'Four cards each. You must use exactly two of yours and three from the table.' },
  omaha8: { name: 'Omaha Hi-Lo', group: 'Shared cards', limit: 'pot', kinds: ['high', 'eight'], exact: 2, plan: flop(4), tip: 'Omaha, but half the pot goes to the best low hand of eight or under.' },
  omaha5: { name: 'Five Card Omaha', group: 'Shared cards', limit: 'pot', kinds: ['high'], exact: 2, plan: flop(5), tip: 'Omaha with five cards each. Use exactly two of yours.' },
  bigo: { name: 'Big O', group: 'Shared cards', limit: 'pot', kinds: ['high', 'eight'], exact: 2, plan: flop(5), tip: 'Five card Omaha where the best low hand of eight or under takes half.' },
  stud: { name: 'Seven Card Stud', group: 'Stud', limit: 'fixed', kinds: ['high'], stud: true, plan: stud, tip: 'Seven cards each, four of them face up for everyone to see. Your best five play.' },
  stud8: { name: 'Stud Hi-Lo', group: 'Stud', limit: 'fixed', kinds: ['high', 'eight'], stud: true, plan: stud, tip: 'Seven card stud where the best low hand of eight or under takes half the pot.' },
  razz: { name: 'Razz', group: 'Stud', limit: 'fixed', kinds: ['a5'], stud: true, plan: stud, tip: 'Seven card stud where the lowest hand wins. Aces are low, and straights and flushes don’t count.' },
  stud5: { name: 'Five Card Stud', group: 'Stud', limit: 'none', kinds: ['high'], stud: true, plan: stud5, tip: 'One card hidden and four face up. No changes, no second chances.' },
  draw: { name: 'Five Card Draw', group: 'Draw', limit: 'none', kinds: ['high'], plan: [deal('ddddd'), bets.d, { draw: 5, of: 1 }, bets.b], tip: 'Five hidden cards. Swap as many as you like, once.' },
  deuce: { name: '2-7 Triple Draw', group: 'Draw', limit: 'fixed', kinds: ['27'], plan: triple(5), tip: 'The lowest hand wins and you can swap three times. Aces are high, and straights and flushes count against you. 7-5-4-3-2 is the best.' },
  a5: { name: 'Ace-to-Five Triple Draw', group: 'Draw', limit: 'fixed', kinds: ['a5'], plan: triple(5), tip: 'The lowest hand wins and you can swap three times. Aces are low. A-2-3-4-5 is the best.' },
  badugi: { name: 'Badugi', group: 'Draw', limit: 'fixed', kinds: ['badugi'], plan: triple(4), tip: 'Four cards, three swaps. You want four low cards with no matching suit and no pairs.' },
};
export const MIXES = {
  horse: { name: 'HORSE', games: ['holdem', 'omaha8', 'razz', 'stud', 'stud8'], limit: 'fixed', tip: 'Hold’em, Omaha Hi-Lo, Razz, Stud and Stud Hi-Lo, changing each time the dealer button goes round.' },
  choice: { name: 'Dealer’s choice', limit: 'own', tip: 'Whoever has the dealer button picks the game for that hand, on their phone.' },
};
export const LIMITS = { none: 'No limit', pot: 'Pot limit', fixed: 'Fixed limit' };
export const PACES = { quick: { name: 'Quick', note: 'Blinds rise every 6 hands', every: 6 }, steady: { name: 'Classic', note: 'Blinds rise every 12 hands', every: 12 }, easy: { name: 'Relaxed', note: 'Blinds stay put, free refills', every: 0 } };
export const LEVELS = [[5, 10], [10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [500, 1000], [1000, 2000]];
export const STACK = 1000, UNIT = 5, SEATS = 6;
