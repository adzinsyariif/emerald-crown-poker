// pots.js — main/side pot layering and showdown payout.
// Folded chips stay in the pot; a short all-in only contests the layers
// their stack could match.

import { compareHands } from './evaluate.js';

/**
 * entries: [{ id, put, folded }] (put = total committed this hand)
 * returns [{ amount, eligible: [id...] }] from main pot outward.
 */
export function layerPots(entries) {
  const left = entries.map((e) => ({ ...e }));
  const layers = [];
  while (left.some((e) => e.put > 0)) {
    const level = Math.min(...left.filter((e) => e.put > 0).map((e) => e.put));
    let amount = 0;
    const eligible = [];
    for (const e of left) {
      const take = Math.min(e.put, level);
      amount += take;
      e.put -= take;
      if (take > 0 && !e.folded) eligible.push(e.id);
    }
    if (amount > 0) layers.push({ amount, eligible });
  }
  // Fold together neighbouring layers contested by the same players.
  const merged = [];
  for (const layer of layers) {
    const prev = merged[merged.length - 1];
    if (prev && prev.eligible.join() === layer.eligible.join()) prev.amount += layer.amount;
    else merged.push({ ...layer });
  }
  return merged;
}

/**
 * Pay each layer to its strongest eligible hand(s).
 * evals: Map id -> bestHand() result. Split layers share equally; the odd
 * chip goes to the earliest seat among the winners.
 */
export function payPots(layers, evals, seatOrder) {
  const won = new Map();
  for (const layer of layers) {
    const live = layer.eligible.filter((id) => evals.has(id));
    if (!live.length) continue;
    let top = null;
    for (const id of live) {
      const ev = evals.get(id);
      if (!top || compareHands(ev, top) > 0) top = ev;
    }
    const winners = live
      .filter((id) => compareHands(evals.get(id), top) === 0)
      .sort((x, y) => seatOrder.indexOf(x) - seatOrder.indexOf(y));
    const share = Math.floor(layer.amount / winners.length);
    let odd = layer.amount - share * winners.length;
    for (const id of winners) {
      won.set(id, (won.get(id) ?? 0) + share + (odd > 0 ? 1 : 0));
      if (odd > 0) odd--;
    }
  }
  return won;
}

/** Chip denominations for drawing stacks, largest first. */
export const DENOMS = [
  { v: 500, body: '#6d28d9', rim: '#ede9fe', label: '500' },
  { v: 100, body: '#17171c', rim: '#fafaf9', label: '100' },
  { v: 25, body: '#15803d', rim: '#dcfce7', label: '25' },
  { v: 5, body: '#c81e1e', rim: '#fee2e2', label: '5' },
  { v: 1, body: '#f5f5f4', rim: '#78716c', label: '1' },
];

/** Break an amount into drawable chips (capped so stacks stay tidy). */
export function chipsFor(amount, cap = 16) {
  const chips = [];
  let rest = amount;
  for (const d of DENOMS) {
    while (rest >= d.v && chips.length < cap) { chips.push(d); rest -= d.v; }
  }
  if (!chips.length && amount > 0) chips.push(DENOMS[DENOMS.length - 1]);
  return chips;
}
