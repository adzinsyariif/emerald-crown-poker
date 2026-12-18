// app.js — screen flow, input, and the staged screenshot scenes.
// ?scene=cover|win|loss renders a real table state through the same
// painter the live game uses; no parameter means the title screen.

import { Championship, BLINDS } from './table.js';
import { renderStage, fmt } from './paint.js';
import { parseCards } from './cards.js';
import { bestHand } from './evaluate.js';
import { sfx, setMuted, isMuted } from './sound.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const scene = params.get('scene');

let game = null;
let screen = 'title';
let legal = null;
let raiseTo = 0;
let resolveChoice = null;
let readCache = { key: '', read: null };

function heroRead() {
  if (!game || screen !== 'play') return null;
  const key = [game.handNo, game.board.length, game.live.length,
    game.hero.hole?.map((c) => `${c.r}${c.s}`).join(), game.hero.folded].join('|');
  if (readCache.key !== key) readCache = { key, read: game.heroRead() };
  return readCache.read;
}

function view() {
  return {
    seats: game.seats, board: game.board, pot: game.pot, banner: game.banner,
    actingId: game.actingId, button: game.button, blinds: game.blinds,
    handNo: Math.max(1, game.handNo), showdown: game.showdown,
    screen, legal: screen === 'play' ? legal : null, raiseTo,
    currentBet: game.currentBet, read: heroRead(), stats: game.stats,
    muted: isMuted(),
  };
}

function paint() {
  stage.innerHTML = renderStage(view());
  const range = document.getElementById('raiseRange');
  if (range) {
    range.addEventListener('input', () => {
      raiseTo = Number(range.value);
      const amt = document.getElementById('raiseAmt');
      const btn = document.getElementById('raiseBtnAmt');
      if (amt) amt.textContent = fmt(raiseTo);
      if (btn) btn.textContent = fmt(raiseTo);
    });
  }
}

function onUpdate(g, kind) {
  if (kind === 'deal') sfx.deal();
  else if (kind === 'street') sfx.flip();
  else if (kind === 'blinds') sfx.chips();
  else if (kind === 'action') sfx.chips();
  else if (kind === 'showdown') {
    if (g.showdown?.winners?.includes('hero')) sfx.win(); else sfx.lose();
  }
  paint();
}

function heroChoice(g, legalNow) {
  legal = legalNow;
  raiseTo = legalNow.minRaiseTo;
  paint();
  return new Promise((resolve) => { resolveChoice = resolve; });
}

function choose(action) {
  if (!resolveChoice) return;
  const done = resolveChoice;
  resolveChoice = null;
  legal = null;
  if (action.type === 'fold') sfx.fold();
  else if (action.type === 'raise') sfx.raise();
  else if (action.type === 'call') sfx.chips();
  done(action);
  paint();
}

async function runTournament() {
  screen = 'play';
  game = new Championship({ onUpdate, heroChoice });
  paint();
  while (!game.over) {
    await game.playHand();
    readCache = { key: '', read: null };
  }
  screen = game.champion ? 'win' : 'loss';
  legal = null;
  paint();
}

/* ---------- staged scenes (real renders, hand-set table states) ---------- */
function stagedGame() {
  const g = new Championship({ seed: 20261219, onUpdate: () => {}, heroChoice: () => {} });
  g.handNo = 14;
  g.button = 3;
  return g;
}

function setSeat(g, idx, { hole, stack, bet = 0, put, badge = '', folded = false }) {
  const seat = g.seats[idx];
  seat.hole = hole ? parseCards(hole) : null;
  seat.stack = stack;
  seat.bet = bet;
  seat.put = put ?? bet;
  seat.badge = badge;
  seat.folded = folded;
  seat.allin = stack === 0 && !!hole;
}

function coverScene() {
  game = stagedGame();
  game.street = 'flop';
  game.board = parseCards('Qs Js 4d');
  game.currentBet = 240;
  game.banner = 'THE FLOP · RAISE TO YOU';
  game.actingId = 'hero';
  setSeat(game, 0, { hole: 'As Ks', stack: 1180, bet: 60, put: 180, badge: '' });
  setSeat(game, 1, { hole: '9c 9d', stack: 860, bet: 240, put: 360, badge: 'RAISE 240' });
  setSeat(game, 2, { hole: 'Th 8h', stack: 1240, bet: 60, put: 180, badge: 'CALL 60' });
  setSeat(game, 3, { hole: 'Qd 7c', stack: 640, bet: 0, put: 120, badge: 'FOLD', folded: true });
  setSeat(game, 4, { hole: 'Jd Tc', stack: 1510, bet: 240, put: 360, badge: 'CALL 240' });
  setSeat(game, 5, { hole: '5s 5h', stack: 980, bet: 60, put: 180, badge: 'CALL 60' });
  screen = 'play';
  legal = { toCall: 180, canCheck: false, canRaise: true, minRaiseTo: 420, maxRaiseTo: 1240, pot: game.pot };
  raiseTo = 600;
  readCache = { key: 'cover', read: { equity: 0.68, made: 'Ace High + ROYAL draw' } };
  // heroRead() would overwrite the cache key; pin it by matching the key.
  readCache.key = [game.handNo, game.board.length, game.live.length,
    game.hero.hole.map((c) => `${c.r}${c.s}`).join(), game.hero.folded].join('|');
  paint();
}

function titleScene() {
  game = stagedGame();
  game.handNo = 1;
  game.button = 0;
  game.board = parseCards('Ah Kd Qs');
  game.banner = 'SIX SEATS · ONE CROWN';
  setSeat(game, 0, { hole: 'As Ks', stack: 1500, bet: 0, put: 0 });
  setSeat(game, 1, { hole: '9c 9d', stack: 1500, bet: 20, put: 20, badge: 'BB 20' });
  setSeat(game, 2, { hole: 'Th 8h', stack: 1500, bet: 10, put: 10, badge: 'SB 10' });
  setSeat(game, 3, { hole: 'Qd 7c', stack: 1500, bet: 0, put: 0 });
  setSeat(game, 4, { hole: 'Jd Tc', stack: 1500, bet: 0, put: 0 });
  setSeat(game, 5, { hole: '5s 5h', stack: 1500, bet: 0, put: 0 });
  screen = 'title';
  paint();
}

function endScene(win) {
  game = stagedGame();
  game.handNo = win ? 38 : 22;
  game.button = win ? 0 : 2;
  game.street = 'showdown';
  game.board = parseCards('Qs Js Ts 4d 2c');
  game.stats = win
    ? { handsWon: 11, biggestPot: 3840, knockouts: 5, bestHand: 'Royal Flush' }
    : { handsWon: 4, biggestPot: 1260, knockouts: 1, bestHand: 'Flush · Ace high' };
  if (win) {
    game.banner = 'You win 3,840 · Royal Flush';
    setSeat(game, 0, { hole: 'As Ks', stack: 9000, bet: 0, put: 1280, badge: 'ALL-IN' });
    setSeat(game, 1, { hole: null, stack: 0, bet: 0, put: 0, badge: '' });
    setSeat(game, 2, { hole: null, stack: 0, bet: 0, put: 0, badge: '' });
    setSeat(game, 3, { hole: 'Qd Qh', stack: 0, bet: 0, put: 1280, badge: 'ALL-IN' });
    setSeat(game, 4, { hole: 'Jd Jc', stack: 0, bet: 0, put: 1280, badge: 'ALL-IN' });
    setSeat(game, 5, { hole: null, stack: 0, bet: 0, put: 0, badge: '' });
    const evals = new Map([
      ['hero', bestHand([...game.seats[0].hole, ...game.board])],
      ['caspian', bestHand([...game.seats[3].hole, ...game.board])],
      ['odessa', bestHand([...game.seats[4].hole, ...game.board])],
    ]);
    game.showdown = { winners: ['hero'], evals, pot: 3840 };
  } else {
    game.banner = 'Marlowe wins 2,480 · Full House';
    setSeat(game, 0, { hole: 'As Kd', stack: 0, bet: 0, put: 1240, badge: 'ALL-IN' });
    setSeat(game, 1, { hole: 'Qd Qh', stack: 3120, bet: 0, put: 1240, badge: 'ALL-IN' });
    setSeat(game, 2, { hole: 'Th 8h', stack: 1180, bet: 0, put: 80, badge: 'FOLD', folded: true });
    setSeat(game, 3, { hole: '7c 6c', stack: 2040, bet: 0, put: 0 });
    setSeat(game, 4, { hole: 'Jd Tc', stack: 1660, bet: 0, put: 0 });
    setSeat(game, 5, { hole: null, stack: 0, bet: 0, put: 0, badge: '' });
    const evals = new Map([
      ['hero', bestHand([...game.seats[0].hole, ...game.board])],
      ['marlowe', bestHand([...game.seats[1].hole, ...game.board])],
    ]);
    game.showdown = { winners: ['marlowe'], evals, pot: 2560 };
  }
  screen = win ? 'win' : 'loss';
  paint();
}

/* ---------- input ---------- */
stage.addEventListener('click', (event) => {
  const preset = event.target.closest('[data-preset]');
  if (preset && legal) {
    raiseTo = Number(preset.dataset.preset);
    sfx.click();
    paint();
    return;
  }
  const btn = event.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.act;
  if (act === 'mute') { setMuted(!isMuted()); paint(); return; }
  if (act === 'play') { sfx.click(); runTournament(); return; }
  if (!resolveChoice) return;
  if (act === 'fold') choose({ type: 'fold' });
  else if (act === 'call') choose({ type: 'call' });
  else if (act === 'raise') choose({ type: 'raise', raiseTo });
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ((screen === 'title' || screen === 'win' || screen === 'loss') && (key === 'enter' || key === ' ')) {
    event.preventDefault();
    runTournament();
    return;
  }
  if (!resolveChoice || !legal) return;
  if (key === 'f' && !legal.canCheck) choose({ type: 'fold' });
  else if (key === 'c') choose({ type: 'call' });
  else if (key === 'r' && legal.canRaise) choose({ type: 'raise', raiseTo });
  else if (key === 'a' && legal.canRaise) choose({ type: 'raise', raiseTo: legal.maxRaiseTo });
  else if (key === 'arrowup' || key === 'arrowdown') {
    event.preventDefault();
    const step = (legal.maxRaiseTo - legal.minRaiseTo) / 20 || 5;
    raiseTo = Math.round(Math.max(legal.minRaiseTo,
      Math.min(legal.maxRaiseTo, raiseTo + (key === 'arrowup' ? step : -step))) / 5) * 5;
    paint();
  }
});

if (scene === 'cover') coverScene();
else if (scene === 'win') endScene(true);
else if (scene === 'loss') endScene(false);
else titleScene();
