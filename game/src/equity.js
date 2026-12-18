// equity.js — Monte Carlo win probability: deal the unknown cards out
// many times and count how often the hero's hand comes first (ties split).

import { stubMinus } from './cards.js';
import { bestHand, compareHands } from './evaluate.js';

/**
 * hole: hero's 2 cards; board: 0/3/4/5 community cards; rivals: how many
 * opponents are still in. Returns 0..1.
 */
export function winChance(hole, board, rivals, rng, trials = 420) {
  const stub = stubMinus([...hole, ...board]);
  const needBoard = 5 - board.length;
  const drawCount = needBoard + rivals * 2;
  let score = 0;
  for (let t = 0; t < trials; t++) {
    // Partial Fisher–Yates: only shuffle as far as we draw.
    const pool = stub.slice();
    for (let i = 0; i < drawCount; i++) {
      const j = i + ((rng() * (pool.length - i)) | 0);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const fullBoard = [...board, ...pool.slice(0, needBoard)];
    const mine = bestHand([...hole, ...fullBoard]);
    let beaten = false, tied = 0;
    for (let k = 0; k < rivals; k++) {
      const theirs = bestHand([...pool.slice(needBoard + k * 2, needBoard + k * 2 + 2), ...fullBoard]);
      const cmp = compareHands(mine, theirs);
      if (cmp < 0) { beaten = true; break; }
      if (cmp === 0) tied++;
    }
    if (!beaten) score += 1 / (tied + 1);
  }
  return score / trials;
}
