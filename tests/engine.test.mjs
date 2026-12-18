// engine.test.mjs — evaluator, side pots, equity and full AI-vs-AI
// tournament checks. Run: node tests/engine.test.mjs
import assert from 'node:assert/strict';
import { parseCards } from '../game/src/cards.js';
import { bestHand, compareHands, CAT } from '../game/src/evaluate.js';
import { layerPots, payPots } from '../game/src/pots.js';
import { winChance } from '../game/src/equity.js';
import { rngFrom } from '../game/src/cards.js';
import { Championship } from '../game/src/table.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok ${passed} - ${name}`); };
const hand = (s) => bestHand(parseCards(s));
const beats = (a, b) => compareHands(hand(a), hand(b)) > 0;

check('royal flush is the top straight flush', () => {
  const ev = hand('As Ks Qs Js Ts 2d 3c');
  assert.equal(ev.cat, CAT.STRAIGHT_FLUSH);
  assert.equal(ev.name, 'Royal Flush');
});
check('wheel straight loses to six-high straight', () => {
  assert.ok(beats('6c 5d 4h 3s 2c Kd Qh', 'Ac 5d 4h 3s 2c Kd Qh'));
  assert.equal(hand('Ac 5d 4h 3s 2c').name, 'Straight · 5 high');
});
check('flush beats straight, full house beats flush', () => {
  assert.ok(beats('Ah Jh 8h 5h 2h Kd Qc', '9c 8d 7h 6s 5c Kd Qh'));
  assert.ok(beats('Kc Kd Kh 4s 4d 2c 3h', 'Ah Jh 8h 5h 2h Kd Qc'));
});
check('pair kicker decides', () => {
  assert.ok(beats('Ac Ad Kh 7s 4c 2d 3h', 'As Ah Qd 7c 4s 2h 3d'));
});
check('two pair: second pair before kicker', () => {
  assert.ok(beats('Ac Ad 9h 9s 2c 3d 4h', 'As Ah 8d 8c Kc 3h 4d'));
});
check('full house: trips rank decides before pair', () => {
  assert.ok(beats('3c 3d 3h As Ad Kc Qh', '2c 2d 2h Ks Kd Ac Qh'));
});
check('exact split when the board plays', () => {
  const board = parseCards('As Kd Qh Jc Ts');
  const a = bestHand([...parseCards('2c 3d'), ...board]);
  const b = bestHand([...parseCards('4h 5s'), ...board]);
  assert.equal(compareHands(a, b), 0);
});
check('quads kicker decides', () => {
  assert.ok(beats('9c 9d 9h 9s Ac 2d 3h', '9c 9d 9h 9s Kc 2d 3h'));
});
check('best five chosen from seven', () => {
  const ev = hand('As Ad Ah Ks Kd 2c 3d');
  assert.equal(ev.cat, CAT.FULL);
  assert.equal(ev.five.length, 5);
});
check('side pots layer by contribution', () => {
  const layers = layerPots([
    { id: 'a', put: 100, folded: false },
    { id: 'b', put: 300, folded: false },
    { id: 'c', put: 300, folded: true },
  ]);
  assert.deepEqual(layers.map((l) => l.amount), [300, 400]);
  assert.deepEqual(layers[0].eligible, ['a', 'b']);
  assert.deepEqual(layers[1].eligible, ['b']);
});
check('short all-in cannot win the side pot; odd chip to earliest seat', () => {
  const layers = layerPots([
    { id: 'a', put: 101, folded: false },
    { id: 'b', put: 101, folded: false },
    { id: 'c', put: 50, folded: false },
  ]);
  const evals = new Map([
    ['a', hand('As Ad Kh Qc Js 4d 2c')],
    ['b', hand('Ah Ac Kd Qs Jh 4c 2d')],
    ['c', hand('Ks Kd Qh Jc Ts 4h 2s')],
  ]);
  const won = payPots(layers, evals, ['a', 'b', 'c']);
  // Main layer 150 split a/b (odd chip to a), side layer 102 split a/b.
  assert.equal(won.get('a'), 75 + 51);
  assert.equal(won.get('b'), 75 + 51);
  assert.equal(won.get('c') ?? 0, 0);
});
check('equity: pocket aces crush one rival preflop', () => {
  const eq = winChance(parseCards('As Ad'), [], 1, rngFrom(7), 300);
  assert.ok(eq > 0.75 && eq < 0.95, `aces equity ${eq}`);
});
check('equity: made royal on the river is 100%', () => {
  const eq = winChance(parseCards('As Ks'), parseCards('Qs Js Ts 4d 2c'), 3, rngFrom(7), 60);
  assert.equal(eq, 1);
});

async function aiTournament(seed) {
  const game = new Championship({
    seed, pace: 0,
    heroChoice: async (g, legal) => {
      // A simple bot in the hero seat: call cheap, raise strong, else fold.
      const read = g.heroRead();
      if (legal.canRaise && read && read.equity > 0.72) {
        return { type: 'raise', raiseTo: Math.min(legal.maxRaiseTo, legal.minRaiseTo * 2) };
      }
      if (legal.toCall === 0 || (read && read.equity > 0.3)) return { type: 'call' };
      return { type: 'fold' };
    },
  });
  let hands = 0;
  while (!game.over && hands < 400) {
    await game.playHand();
    hands++;
    const total = game.seats.reduce((s, p) => s + p.stack, 0);
    assert.equal(total, 1500 * 6, `chips conserved after hand ${hands} (seed ${seed})`);
    for (const p of game.seats) assert.ok(p.stack >= 0, 'no negative stacks');
  }
  assert.ok(game.over, `tournament finished in ${hands} hands (seed ${seed})`);
  return { hands, champion: game.champion };
}

for (const seed of [11, 42, 2026]) {
  const result = await aiTournament(seed);
  passed++;
  console.log(`ok ${passed} - AI tournament seed ${seed}: ${result.hands} hands, champion=${result.champion}`);
}

console.log(`\nAll ${passed} checks passed.`);
