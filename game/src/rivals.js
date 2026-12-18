// rivals.js — the five championship regulars. Each seat has a face (drawn
// as original SVG in paint.js), a temperament, and an equity-driven brain
// bent by that temperament: looseness, aggression, bluffing, trapping.

import { winChance } from './equity.js';

export const RIVALS = [
  {
    id: 'marlowe', name: 'Marlowe', tag: 'The Surgeon', style: 'Tight · Aggressive',
    loose: 0.82, aggro: 1.25, bluff: 0.04, trap: 0.10,
    face: { skin: '#8d5524', hair: '#14100c', hairStyle: 'crop', outfit: '#1e3a5f', extra: 'glasses', mood: 'stern' },
  },
  {
    id: 'bibi', name: 'Bibi', tag: 'The Tourist', style: 'Loose · Caller',
    loose: 1.45, aggro: 0.55, bluff: 0.02, trap: 0.05,
    face: { skin: '#f2c9a4', hair: '#b45309', hairStyle: 'bun', outfit: '#9d174d', extra: 'earring', mood: 'grin' },
  },
  {
    id: 'caspian', name: 'Caspian', tag: 'The Comet', style: 'Bluffer',
    loose: 1.15, aggro: 1.35, bluff: 0.22, trap: 0.08,
    face: { skin: '#e8b08a', hair: '#0f766e', hairStyle: 'mohawk', outfit: '#111827', extra: 'shades', mood: 'smirk' },
  },
  {
    id: 'odessa', name: 'Odessa', tag: 'The Lighthouse', style: 'Tight · Trapper',
    loose: 0.78, aggro: 0.7, bluff: 0.03, trap: 0.35,
    face: { skin: '#c68642', hair: '#e5e7eb', hairStyle: 'wave', outfit: '#4c1d95', extra: 'scarf', mood: 'calm' },
  },
  {
    id: 'rex', name: 'Rex', tag: 'The Firework', style: 'Loose · Aggressive',
    loose: 1.3, aggro: 1.5, bluff: 0.14, trap: 0.04,
    face: { skin: '#ffdbac', hair: '#dc2626', hairStyle: 'spike', outfit: '#065f46', extra: 'cap', mood: 'grin' },
  },
];

/**
 * Decide one rival action. ctx: { hole, board, pot, toCall, currentBet,
 * minRaiseTo, stack, bet, rivalsIn, bigBlind, street }
 * Returns { type: 'fold'|'call'|'raise', raiseTo?, equity, bluffing }
 */
export function decide(rival, ctx, rng) {
  const equity = winChance(ctx.hole, ctx.board, Math.max(1, ctx.rivalsIn), rng, 260);
  const price = ctx.toCall > 0 ? ctx.toCall / (ctx.pot + ctx.toCall) : 0;
  const shortStack = ctx.stack <= ctx.bigBlind * 9;
  const bluffing = rng() < rival.bluff && ctx.toCall <= ctx.pot * 0.6;

  // Push-or-fold when short: shove anything with a pulse.
  if (shortStack && (equity > 0.42 / rival.loose || bluffing)) {
    return { type: 'raise', raiseTo: ctx.bet + ctx.stack, equity, bluffing };
  }

  const strength = equity * rival.loose + (bluffing ? 0.45 : 0);
  const wantsRaise = strength > 0.62 && rng() < 0.45 + rival.aggro * 0.35;
  const trapping = equity > 0.85 && rng() < rival.trap;

  if (wantsRaise && !trapping && ctx.stack > ctx.toCall) {
    const potSized = ctx.currentBet + Math.max(ctx.pot, ctx.bigBlind * 2);
    const sized = Math.round((potSized * (0.55 + rng() * 0.6 * rival.aggro)) / 5) * 5;
    const raiseTo = Math.max(ctx.minRaiseTo, Math.min(ctx.bet + ctx.stack, sized));
    if (raiseTo > ctx.currentBet) return { type: 'raise', raiseTo, equity, bluffing };
  }
  if (ctx.toCall === 0) return { type: 'call', equity, bluffing }; // a check
  if (strength >= price * 0.92 || ctx.toCall <= ctx.bigBlind) {
    return { type: 'call', equity, bluffing };
  }
  return { type: 'fold', equity, bluffing };
}
