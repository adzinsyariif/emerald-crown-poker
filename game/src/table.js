// table.js — tournament state machine: climbing blinds, dealing, betting
// streets, side pots, showdown, eliminations. The painter only reads
// state; the hero's choice arrives through a callback so mouse, keyboard
// and headless tests all drive the same path.

import { shuffled, rngFrom, cardText } from './cards.js';
import { bestHand } from './evaluate.js';
import { layerPots, payPots } from './pots.js';
import { RIVALS, decide } from './rivals.js';
import { winChance } from './equity.js';

export const BLINDS = [
  [10, 20], [15, 30], [25, 50], [40, 80], [60, 120],
  [100, 200], [150, 300], [250, 500], [400, 800],
];
export const START_STACK = 1500;
const HANDS_PER_LEVEL = 6;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Championship {
  constructor({ seed, onUpdate, heroChoice, pace = 1 } = {}) {
    this.rng = rngFrom(seed);
    this.onUpdate = onUpdate ?? (() => {});
    this.heroChoice = heroChoice;
    this.pace = pace; // 0 = instant (tests), 1 = table pace
    this.handNo = 0;
    this.button = 5; // rotates onto seat 0 for hand one
    this.seats = [
      {
        id: 'hero', name: 'You', tag: 'The Challenger', style: 'Your call',
        isHero: true, stack: START_STACK,
        face: { skin: '#f2c9a4', hair: '#1f2937', hairStyle: 'sweep', outfit: '#065f46', extra: 'none', mood: 'smirk' },
      },
      ...RIVALS.map((r) => ({ ...r, isHero: false, stack: START_STACK })),
    ];
    this.stats = { handsWon: 0, biggestPot: 0, knockouts: 0, bestHand: '' };
    this.clearHand();
  }

  clearHand() {
    this.board = [];
    this.street = 'preflop';
    this.currentBet = 0;
    this.minRaise = 0;
    this.actingId = null;
    this.banner = '';
    this.showdown = null;
    this.dealtAt = 0;
    for (const p of this.seats) {
      p.hole = null; p.bet = 0; p.put = 0;
      p.folded = p.stack <= 0; p.allin = false;
      p.badge = ''; p.acted = false;
    }
  }

  get hero() { return this.seats[0]; }
  get seated() { return this.seats.filter((p) => p.stack > 0 || p.put > 0); }
  get level() { return Math.min(BLINDS.length - 1, Math.floor(Math.max(0, this.handNo - 1) / HANDS_PER_LEVEL)); }
  get blinds() { return BLINDS[this.level]; }
  get pot() { return this.seats.reduce((sum, p) => sum + p.put, 0); }
  get live() { return this.seats.filter((p) => p.hole && !p.folded); }
  get over() { return this.hero.stack <= 0 || this.seats.slice(1).every((p) => p.stack <= 0); }
  get champion() { return this.hero.stack > 0 && this.seats.slice(1).every((p) => p.stack <= 0); }

  emit(kind = 'update') { this.onUpdate(this, kind); }
  async pause(ms) { if (this.pace > 0) await wait(ms * this.pace); }

  nextSeated(from) {
    for (let step = 1; step <= this.seats.length; step++) {
      const idx = (from + step) % this.seats.length;
      if (this.seats[idx].stack > 0) return idx;
    }
    return from;
  }

  postBlind(seat, amount, label) {
    const paid = Math.min(amount, seat.stack);
    seat.stack -= paid; seat.bet += paid; seat.put += paid;
    if (seat.stack === 0) seat.allin = true;
    seat.badge = `${label} ${paid}`;
    this.currentBet = Math.max(this.currentBet, seat.bet);
  }

  async playHand() {
    this.handNo++;
    this.clearHand();
    const [small, big] = this.blinds;
    this.minRaise = big;
    this.button = this.nextSeated(this.button);
    const headsUp = this.seated.length === 2;
    const sb = headsUp ? this.button : this.nextSeated(this.button);
    const bb = this.nextSeated(sb);

    const deck = shuffled(this.rng);
    let cursor = 0;
    for (let round = 0; round < 2; round++) {
      let idx = this.button;
      for (let n = 0; n < this.seated.length; n++) {
        idx = this.nextSeated(idx);
        const seat = this.seats[idx];
        seat.hole = seat.hole ?? [];
        seat.hole.push(deck[cursor++]);
      }
    }
    this.stub = deck.slice(cursor);
    this.dealtAt = Date.now();
    this.banner = `Hand ${this.handNo} · Blinds ${small} / ${big}`;
    this.emit('deal');
    await this.pause(700);

    this.postBlind(this.seats[sb], small, 'SB');
    this.postBlind(this.seats[bb], big, 'BB');
    this.emit('blinds');
    await this.pause(450);

    const opener = headsUp ? this.button : this.nextSeated(bb);
    if (!await this.betting(opener)) return this.settle();

    for (const [street, count, label] of [['flop', 3, 'THE FLOP'], ['turn', 1, 'THE TURN'], ['river', 1, 'THE RIVER']]) {
      this.street = street;
      for (const p of this.seats) { p.bet = 0; p.acted = false; if (!p.folded) p.badge = ''; }
      this.currentBet = 0;
      this.minRaise = big;
      this.board.push(...this.stub.splice(0, count));
      this.banner = label;
      this.emit('street');
      await this.pause(800);
      if (this.canBet() && !await this.betting(this.nextSeated(this.button))) return this.settle();
    }
    return this.settle();
  }

  canBet() {
    const able = this.live.filter((p) => !p.allin).length;
    return able >= 2 || (able === 1 && this.currentBet > 0);
  }

  /** Legal moves for a seat — hero buttons and rival brains share this. */
  legalFor(seat) {
    const toCall = Math.min(seat.stack, this.currentBet - seat.bet);
    const maxRaiseTo = seat.bet + seat.stack;
    return {
      toCall,
      canCheck: toCall === 0,
      canRaise: maxRaiseTo > this.currentBet && this.live.some((p) => p !== seat && !p.allin),
      minRaiseTo: Math.min(maxRaiseTo, this.currentBet + this.minRaise),
      maxRaiseTo,
      pot: this.pot,
    };
  }

  async betting(firstIdx) {
    let idx = firstIdx;
    for (let guard = 0; guard < 300; guard++) {
      if (this.live.length <= 1) return false;
      const pending = this.live.filter((p) => !p.allin && (!p.acted || p.bet < this.currentBet));
      if (!pending.length) return true;
      const seat = this.seats[idx];
      if (seat.hole && !seat.folded && !seat.allin && (!seat.acted || seat.bet < this.currentBet)) {
        await this.takeTurn(seat);
        if (this.live.length <= 1) return false;
      }
      idx = (idx + 1) % this.seats.length;
    }
    return true;
  }

  async takeTurn(seat) {
    this.actingId = seat.id;
    const legal = this.legalFor(seat);
    let action;
    if (seat.isHero) {
      this.emit('hero-turn');
      action = await this.heroChoice(this, legal);
    } else {
      this.emit('rival-turn');
      await this.pause(600 + this.rng() * 550);
      action = decide(seat, {
        hole: seat.hole, board: this.board, pot: this.pot,
        toCall: legal.toCall, currentBet: this.currentBet,
        minRaiseTo: legal.minRaiseTo, stack: seat.stack, bet: seat.bet,
        rivalsIn: this.live.length - 1, bigBlind: this.blinds[1], street: this.street,
      }, this.rng);
    }
    this.apply(seat, action, legal);
    this.actingId = null;
    this.emit('action');
    await this.pause(seat.isHero ? 280 : 460);
  }

  apply(seat, action, legal) {
    seat.acted = true;
    const pay = (amount) => {
      const paid = Math.min(amount, seat.stack);
      seat.stack -= paid; seat.bet += paid; seat.put += paid;
      if (seat.stack === 0) seat.allin = true;
    };
    if (action.type === 'fold' && legal.toCall > 0) {
      seat.folded = true;
      seat.badge = 'FOLD';
      return;
    }
    if (action.type === 'raise' && legal.canRaise) {
      const raiseTo = Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, action.raiseTo ?? legal.minRaiseTo));
      const raiseSize = raiseTo - this.currentBet;
      pay(raiseTo - seat.bet);
      if (raiseSize >= this.minRaise) {
        this.minRaise = raiseSize;
        for (const p of this.live) if (p !== seat && !p.allin) p.acted = false;
        seat.acted = true;
      }
      this.currentBet = Math.max(this.currentBet, seat.bet);
      seat.badge = seat.allin ? `ALL-IN ${seat.bet}` : `RAISE ${seat.bet}`;
      return;
    }
    if (legal.toCall > 0) {
      pay(legal.toCall);
      seat.badge = seat.allin ? `ALL-IN ${seat.bet}` : `CALL ${legal.toCall}`;
    } else {
      seat.badge = 'CHECK';
    }
  }

  async settle() {
    this.actingId = null;
    const contenders = this.live;
    const layers = layerPots(this.seats.map((p) => ({
      id: p.id, put: p.put, folded: p.folded || !p.hole,
    })));
    const evals = new Map();
    let winners = [];
    if (contenders.length === 1) {
      const winner = contenders[0];
      winner.stack += this.pot;
      winners = [winner.id];
      this.banner = `${winner.name} takes ${this.pot.toLocaleString()} — everyone else folded`;
      this.showdown = { winners, evals, uncontested: true, pot: this.pot };
    } else {
      while (this.board.length < 5) this.board.push(this.stub.shift());
      this.street = 'showdown';
      for (const p of contenders) evals.set(p.id, bestHand([...p.hole, ...this.board]));
      const winnings = payPots(layers, evals, this.seats.map((p) => p.id));
      for (const [id, amount] of winnings) this.seats.find((p) => p.id === id).stack += amount;
      winners = [...winnings.keys()];
      const heroEv = evals.get('hero');
      if (heroEv && !this.hero.folded) this.stats.bestHand = heroEv.name;
      const top = contenders.filter((p) => winners.includes(p.id))
        .sort((a, b) => (winnings.get(b.id) ?? 0) - (winnings.get(a.id) ?? 0))[0];
      this.banner = `${top.name} wins ${(winnings.get(top.id) ?? 0).toLocaleString()} · ${evals.get(top.id).name}`;
      this.showdown = { winners, evals, winnings, layers, pot: this.pot };
    }
    if (winners.includes('hero')) {
      this.stats.handsWon++;
      this.stats.biggestPot = Math.max(this.stats.biggestPot, this.pot);
    }
    for (const p of this.seats.slice(1)) if (p.stack <= 0 && p.hole) this.stats.knockouts++;
    this.emit('showdown');
    await this.pause(2800);
    return this.showdown;
  }

  /** Hero's live read: made hand (plus draws) and Monte Carlo win %. */
  heroRead() {
    if (!this.hero.hole || this.hero.folded) return null;
    const rivals = Math.max(1, this.live.length - 1);
    const equity = winChance(this.hero.hole, this.board, rivals, this.rng);
    let made;
    if (this.board.length >= 3) {
      made = bestHand([...this.hero.hole, ...this.board]).name;
      const draw = this.drawLabel();
      if (draw && this.board.length < 5) made += ` + ${draw}`;
    } else {
      const [a, b] = this.hero.hole;
      made = a.r === b.r ? `Pocket ${cardText(a)[0]}s` : `${cardText(a)} ${cardText(b)}`;
    }
    return { equity, made };
  }

  drawLabel() {
    const cards = [...this.hero.hole, ...this.board];
    const suits = {};
    for (const c of cards) suits[c.s] = (suits[c.s] ?? 0) + 1;
    const flushDraw = Object.values(suits).some((n) => n === 4);
    const royalDraw = ['s', 'h', 'd', 'c'].some((s) => {
      const ranks = new Set(cards.filter((c) => c.s === s).map((c) => c.r));
      return [14, 13, 12, 11, 10].filter((r) => ranks.has(r)).length === 4;
    });
    if (royalDraw) return 'ROYAL draw';
    const ranks = new Set(cards.map((c) => c.r));
    if (ranks.has(14)) ranks.add(1);
    let straight = null;
    for (let low = 1; low <= 10; low++) {
      const have = [0, 1, 2, 3, 4].filter((k) => ranks.has(low + k)).length;
      if (have === 4) {
        const open = ranks.has(low) && ranks.has(low + 4);
        straight = open ? 'open-ended draw' : 'gutshot draw';
        if (open) break;
      }
    }
    if (flushDraw && straight) return `flush + ${straight}`;
    if (flushDraw) return 'flush draw';
    return straight;
  }
}
