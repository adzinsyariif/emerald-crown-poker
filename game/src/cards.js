// cards.js — the 52-card deck and small helpers shared by every module.
// A card is a plain object { r: 2..14, s: 's'|'h'|'d'|'c' } (14 = Ace).

export const SUITS = ['s', 'h', 'd', 'c'];
export const GLYPH = { s: '♠', h: '♥', d: '♦', c: '♣' };
const FACES = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

export const rankText = (r) => FACES[r] ?? String(r);
export const cardText = (c) => rankText(c.r) + GLYPH[c.s];
export const isRedSuit = (c) => c.s === 'h' || c.s === 'd';
export const cardId = (c) => `${c.r}${c.s}`;

/** Deterministic PRNG (mulberry32): staged scenes and tests repeat exactly. */
export function rngFrom(seed = (Math.random() * 2 ** 31) | 0) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDeck() {
  const deck = [];
  for (const s of SUITS) for (let r = 2; r <= 14; r++) deck.push({ r, s });
  return deck;
}

export function shuffled(rng) {
  const deck = buildDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = (rng() * (i + 1)) | 0;
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Every card not in `known` — the stub a Monte Carlo run draws from. */
export function stubMinus(known) {
  const seen = new Set(known.map(cardId));
  return buildDeck().filter((c) => !seen.has(cardId(c)));
}

/** Parse "As Kd Tc" style shorthand (tests and staged scenes). */
export function parseCards(text) {
  const rankOf = { T: 10, J: 11, Q: 12, K: 13, A: 14 };
  return text.trim().split(/\s+/).map((tok) => ({
    r: rankOf[tok[0]] ?? Number(tok[0]),
    s: tok[1],
  }));
}
