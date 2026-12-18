// evaluate.js — exact poker hand ranking for 5, 6 or 7 cards.
// A hand scores as (category, tiebreak...) compared lexicographically, so
// kickers, wheels and split pots all fall out of one comparison.

import { rankText } from './cards.js';

export const CAT = {
  HIGH: 0, PAIR: 1, TWO_PAIR: 2, TRIPS: 3, STRAIGHT: 4,
  FLUSH: 5, FULL: 6, QUADS: 7, STRAIGHT_FLUSH: 8,
};

function scoreFive(five) {
  const ranks = five.map((c) => c.r).sort((a, b) => b - a);
  const flush = five.every((c) => c.s === five[0].s);

  const distinct = [...new Set(ranks)];
  let straightTop = 0;
  if (distinct.length === 5) {
    if (distinct[0] - distinct[4] === 4) straightTop = distinct[0];
    else if (distinct.join() === '14,5,4,3,2') straightTop = 5; // the wheel
  }

  // Groups sorted by size then rank: made-hand ranks first, kickers after —
  // that sequence is exactly the tiebreak order poker uses.
  const tally = new Map();
  for (const r of ranks) tally.set(r, (tally.get(r) ?? 0) + 1);
  const groups = [...tally].map(([r, n]) => ({ r, n }))
    .sort((a, b) => b.n - a.n || b.r - a.r);
  const shape = groups.map((g) => g.n).join('');
  const order = groups.map((g) => g.r);

  let cat, tie;
  if (straightTop && flush) { cat = CAT.STRAIGHT_FLUSH; tie = [straightTop]; }
  else if (shape === '41') { cat = CAT.QUADS; tie = order; }
  else if (shape === '32') { cat = CAT.FULL; tie = order; }
  else if (flush) { cat = CAT.FLUSH; tie = ranks; }
  else if (straightTop) { cat = CAT.STRAIGHT; tie = [straightTop]; }
  else if (shape === '311') { cat = CAT.TRIPS; tie = order; }
  else if (shape === '221') { cat = CAT.TWO_PAIR; tie = order; }
  else if (shape === '2111') { cat = CAT.PAIR; tie = order; }
  else { cat = CAT.HIGH; tie = ranks; }
  return { cat, tie, five };
}

export function compareHands(a, b) {
  if (a.cat !== b.cat) return a.cat - b.cat;
  for (let i = 0; i < Math.max(a.tie.length, b.tie.length); i++) {
    const d = (a.tie[i] ?? 0) - (b.tie[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

function* choose(cards, k, start = 0, picked = []) {
  if (picked.length === k) { yield picked; return; }
  for (let i = start; i <= cards.length - (k - picked.length); i++) {
    yield* choose(cards, k, i + 1, [...picked, cards[i]]);
  }
}

/** Best five-card hand inside 5–7 cards, with a display name. */
export function bestHand(cards) {
  let best = null;
  for (const five of choose(cards, 5)) {
    const scored = scoreFive(five);
    if (!best || compareHands(scored, best) > 0) best = scored;
  }
  return { ...best, name: describe(best) };
}

const WORD = { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const word = (r) => WORD[r] ?? rankText(r);
const plural = (r) => (WORD[r] ? `${WORD[r]}s` : `${r}${r === 6 ? 'es' : 's'}`);

export function describe(ev) {
  const [a, b] = ev.tie;
  switch (ev.cat) {
    case CAT.STRAIGHT_FLUSH: return a === 14 ? 'Royal Flush' : `Straight Flush · ${word(a)} high`;
    case CAT.QUADS: return `Four of a Kind · ${plural(a)}`;
    case CAT.FULL: return `Full House · ${plural(a)} over ${plural(b)}`;
    case CAT.FLUSH: return `Flush · ${word(a)} high`;
    case CAT.STRAIGHT: return `Straight · ${word(a)} high`;
    case CAT.TRIPS: return `Three of a Kind · ${plural(a)}`;
    case CAT.TWO_PAIR: return `Two Pair · ${plural(a)} & ${plural(b)}`;
    case CAT.PAIR: return `Pair of ${plural(a)}`;
    default: return `${word(a)} High`;
  }
}
