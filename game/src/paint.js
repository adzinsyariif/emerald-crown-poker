// paint.js — renders the whole championship room as HTML/CSS/SVG.
// One oval emerald table fills the stage; five rival seats ring it, the
// hero sits bottom-centre with big glossy cards, and every chip, badge
// and button is drawn large enough to read at thumbnail size.

import { GLYPH, rankText, isRedSuit } from './cards.js';
import { chipsFor } from './pots.js';

export const SEAT_POS = [
  { x: 50, y: 85 },   // hero, bottom centre
  { x: 9.5, y: 57 },  // left
  { x: 23, y: 22 },   // top-left
  { x: 50, y: 18 },   // top centre
  { x: 77, y: 22 },   // top-right
  { x: 90.5, y: 57 }, // right
];
// Where each seat's bet chips land, pulled toward the middle of the felt.
const BET_POS = [
  { x: 50, y: 70 }, { x: 23, y: 49 }, { x: 32, y: 36 },
  { x: 50, y: 33 }, { x: 68, y: 36 }, { x: 77, y: 49 },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmt = (n) => n.toLocaleString('en-US');

/* ---------- original cartoon portraits ---------- */
export function faceSVG(face) {
  const { skin, hair, hairStyle, outfit, extra, mood } = face;
  const hairShape = {
    crop: `<path d="M22 38 Q24 14 50 13 Q76 14 78 38 Q66 26 50 26 Q34 26 22 38Z" fill="${hair}"/>`,
    bun: `<circle cx="50" cy="12" r="10" fill="${hair}"/><path d="M21 40 Q22 15 50 14 Q78 15 79 40 Q70 24 50 24 Q30 24 21 40Z" fill="${hair}"/>`,
    mohawk: `<path d="M42 30 Q44 2 52 4 Q60 6 58 30 Q50 22 42 30Z" fill="${hair}"/><path d="M24 36 Q30 20 50 20 Q70 20 76 36 Q64 27 50 27 Q36 27 24 36Z" fill="#1f2937"/>`,
    wave: `<path d="M18 52 Q14 16 50 13 Q86 16 82 52 Q80 30 66 24 Q50 34 34 24 Q20 30 18 52Z" fill="${hair}"/>`,
    spike: `<path d="M24 34 L32 12 L42 26 L50 8 L58 26 L68 12 L76 34 Q62 24 50 24 Q38 24 24 34Z" fill="${hair}"/>`,
    sweep: `<path d="M21 40 Q20 13 52 12 Q80 14 79 38 Q72 22 48 24 Q30 26 21 40Z" fill="${hair}"/>`,
  }[hairStyle] ?? '';
  const mouth = {
    grin: `<path d="M38 66 Q50 78 62 66 Q50 72 38 66Z" fill="#fff" stroke="#7c2d12" stroke-width="1.6"/>`,
    smirk: `<path d="M40 68 Q52 74 62 65" fill="none" stroke="#7c2d12" stroke-width="2.6" stroke-linecap="round"/>`,
    stern: `<path d="M41 69 L59 69" stroke="#7c2d12" stroke-width="2.6" stroke-linecap="round"/>`,
    calm: `<path d="M42 68 Q50 72 58 68" fill="none" stroke="#7c2d12" stroke-width="2.4" stroke-linecap="round"/>`,
  }[mood] ?? '';
  const brows = mood === 'stern'
    ? `<path d="M32 44 L44 47 M68 44 L56 47" stroke="#1f2937" stroke-width="2.6" stroke-linecap="round"/>`
    : `<path d="M33 43 Q38 40 44 43 M56 43 Q62 40 67 43" fill="none" stroke="#1f2937" stroke-width="2.2" stroke-linecap="round"/>`;
  const extras = {
    glasses: `<g fill="none" stroke="#111827" stroke-width="2.4"><circle cx="39" cy="51" r="8"/><circle cx="61" cy="51" r="8"/><path d="M47 51 L53 51"/></g>`,
    shades: `<g fill="#0b0f19"><rect x="29" y="44" width="19" height="11" rx="4"/><rect x="52" y="44" width="19" height="11" rx="4"/><rect x="46" y="47" width="8" height="3"/></g><path d="M33 47 L42 47" stroke="#67e8f9" stroke-width="2" stroke-linecap="round"/>`,
    earring: `<circle cx="22" cy="60" r="3.4" fill="#fbbf24"/><circle cx="78" cy="60" r="3.4" fill="#fbbf24"/>`,
    scarf: `<path d="M30 84 Q50 94 70 84 L72 96 Q50 104 28 96Z" fill="#f59e0b"/>`,
    cap: `<path d="M24 30 Q50 8 76 30 L84 34 Q50 24 16 34Z" fill="#b91c1c"/><circle cx="50" cy="17" r="4" fill="#fbbf24"/>`,
    none: '',
  }[extra] ?? '';
  return `<svg viewBox="0 0 100 100" class="face" aria-hidden="true">
    <rect width="100" height="100" fill="#123524"/>
    <circle cx="50" cy="42" r="46" fill="#1d5c3a"/>
    <path d="M14 100 Q20 78 50 78 Q80 78 86 100Z" fill="${outfit}"/>
    <path d="M42 80 L50 92 L58 80 L54 78 L50 84 L46 78Z" fill="#f8fafc"/>
    <ellipse cx="50" cy="50" rx="27" ry="30" fill="${skin}"/>
    <circle cx="23" cy="54" r="5" fill="${skin}"/><circle cx="77" cy="54" r="5" fill="${skin}"/>
    ${hairShape}${brows}
    <circle cx="39" cy="51" r="3.2" fill="#111827"/><circle cx="61" cy="51" r="3.2" fill="#111827"/>
    <path d="M50 54 Q47 61 51 62" fill="none" stroke="#9a3412" stroke-width="1.8" stroke-linecap="round"/>
    <ellipse cx="33" cy="62" rx="5" ry="3" fill="#fda4af" opacity=".55"/>
    <ellipse cx="67" cy="62" rx="5" ry="3" fill="#fda4af" opacity=".55"/>
    ${mouth}${extras}
  </svg>`;
}

/* ---------- cards & chips ---------- */
export function cardHTML(card, cls = '', delay = 0) {
  if (!card) return `<div class="card slot ${cls}"></div>`;
  const red = isRedSuit(card) ? ' red' : '';
  const rank = rankText(card.r);
  const faceCard = card.r >= 11;
  return `<div class="card${red} ${cls}" style="animation-delay:${delay}ms">
    <span class="corner tl"><b>${rank}</b><i>${GLYPH[card.s]}</i></span>
    <span class="pip">${faceCard ? `<em>${rank}</em>` : ''}${GLYPH[card.s]}</span>
    <span class="corner br"><b>${rank}</b><i>${GLYPH[card.s]}</i></span>
    <span class="gloss"></span>
  </div>`;
}

export const cardBackHTML = (cls = '', delay = 0) =>
  `<div class="card back ${cls}" style="animation-delay:${delay}ms"><span class="back-crown">♛</span><span class="gloss"></span></div>`;

export function chipStackHTML(amount, cls = '') {
  if (!amount || amount <= 0) return '';
  const chips = chipsFor(amount, 12);
  // Split into up to three columns so big stacks read as piles, not towers.
  const cols = [[], [], []];
  chips.forEach((c, i) => cols[i % 3].push(c));
  const colHTML = cols.filter((c) => c.length).map((col) =>
    `<span class="chip-col">${col.map((c) =>
      `<i class="chip" style="--body:${c.body};--rim:${c.rim}"></i>`).join('')}</span>`).join('');
  return `<div class="chip-stack ${cls}">${colHTML}</div>`;
}

function betHTML(seat, idx) {
  if (!seat.bet) return '';
  const pos = BET_POS[idx];
  return `<div class="bet" style="left:${pos.x}%;top:${pos.y}%">
    ${chipStackHTML(seat.bet, 'bet-chips')}
    <span class="bet-amt">${fmt(seat.bet)}</span>
  </div>`;
}

/* ---------- seats ---------- */
function seatHTML(seat, idx, view) {
  const pos = SEAT_POS[idx];
  const isTurn = view.actingId === seat.id;
  const isWinner = view.showdown?.winners?.includes(seat.id);
  const busted = seat.stack <= 0 && !seat.hole;
  const reveal = seat.isHero || (view.showdown && !view.showdown.uncontested && seat.hole && !seat.folded);
  const winFive = isWinner && view.showdown?.evals?.get?.(seat.id)?.five;
  const cards = seat.hole
    ? seat.hole.map((c, i) => {
        const glow = winFive && winFive.some((w) => w.r === c.r && w.s === c.s) ? ' win-glow' : '';
        return reveal
          ? cardHTML(c, `${seat.isHero ? 'hero-card' : 'mini-card'}${glow}`, idx * 90 + i * 110)
          : cardBackHTML('mini-card', idx * 90 + i * 110);
      }).join('')
    : '';
  const badgeCls = seat.badge?.startsWith('FOLD') ? ' fold'
    : seat.badge?.startsWith('ALL-IN') ? ' allin'
    : seat.badge?.startsWith('RAISE') ? ' raise'
    : seat.badge?.startsWith('CALL') ? ' call' : '';
  return `
  <div class="seat seat-${idx}${seat.isHero ? ' hero-seat' : ''}${seat.folded && seat.hole ? ' folded' : ''}${isTurn ? ' turn' : ''}${isWinner ? ' winner' : ''}${busted ? ' busted' : ''}"
       style="left:${pos.x}%;top:${pos.y}%">
    ${seat.isHero ? '' : `<div class="seat-cards">${cards}</div>`}
    <div class="avatar-wrap">
      <div class="avatar">${faceSVG(seat.face)}</div>
      ${view.button === idx ? '<span class="dealer">D</span>' : ''}
      ${isWinner ? '<span class="crown">♛</span>' : ''}
    </div>
    <div class="nameplate">
      <span class="pname">${esc(seat.name)}${seat.isHero ? '' : ` <small>${esc(seat.tag)}</small>`}</span>
      <span class="pstack"><i class="mini-chip"></i>${busted ? 'OUT' : fmt(seat.stack)}</span>
    </div>
    ${seat.badge ? `<div class="badge${badgeCls}">${esc(seat.badge)}</div>` : ''}
    ${chipStackHTML(seat.stack, 'seat-chips')}
    ${seat.isHero ? `<div class="hero-cards">${cards}</div>` : ''}
  </div>
  ${betHTML(seat, idx)}`;
}

/* ---------- overlays & panels ---------- */
function dustHTML() {
  let dots = '';
  for (let i = 0; i < 42; i++) {
    const x = (i * 37.7) % 100, y = (i * 53.3) % 92, s = 2 + (i % 4);
    dots += `<i style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:${(i % 9) * 0.7}s"></i>`;
  }
  return `<div class="dust">${dots}</div>`;
}

function confettiHTML() {
  const colors = ['#fbbf24', '#22c55e', '#ef4444', '#3b82f6', '#a855f7', '#f8fafc'];
  let bits = '';
  for (let i = 0; i < 70; i++) {
    const x = (i * 29.3) % 100, d = (i % 14) * 0.16, r = (i * 47) % 360;
    bits += `<i style="left:${x}%;background:${colors[i % colors.length]};animation-delay:${d}s;transform:rotate(${r}deg)"></i>`;
  }
  return `<div class="confetti">${bits}</div>`;
}

function actionPanel(view) {
  const legal = view.legal;
  if (!legal || view.screen !== 'play') return '';
  const callLabel = legal.canCheck ? 'CHECK' : `CALL ${fmt(legal.toCall)}`;
  const raiseTo = view.raiseTo ?? legal.minRaiseTo;
  const halfPot = Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, legal.pot / 2 + (view.currentBet ?? 0)));
  const potBet = Math.min(legal.maxRaiseTo, Math.max(legal.minRaiseTo, legal.pot + (view.currentBet ?? 0)));
  return `<div class="actions">
    <div class="raise-row">
      <button class="preset" data-preset="${Math.round(halfPot)}">½ POT</button>
      <button class="preset" data-preset="${Math.round(potBet)}">POT</button>
      <button class="preset" data-preset="${legal.maxRaiseTo}">MAX</button>
      <input id="raiseRange" type="range" min="${legal.minRaiseTo}" max="${legal.maxRaiseTo}"
             step="5" value="${raiseTo}" ${legal.canRaise ? '' : 'disabled'}>
      <span class="raise-amt" id="raiseAmt">${fmt(raiseTo)}</span>
    </div>
    <div class="action-btns">
      <button class="act fold-btn" data-act="fold" ${legal.canCheck ? 'disabled' : ''}>FOLD</button>
      <button class="act call-btn" data-act="call">${callLabel}</button>
      <button class="act raise-btn" data-act="raise" ${legal.canRaise ? '' : 'disabled'}>RAISE TO <span id="raiseBtnAmt">${fmt(raiseTo)}</span></button>
    </div>
  </div>`;
}

function heroReadPanel(view) {
  if (view.screen !== 'play' || !view.read) return '';
  const pct = Math.round(view.read.equity * 100);
  const odds = view.legal && view.legal.toCall > 0
    ? `<div class="odds">Call ${fmt(view.legal.toCall)} to win ${fmt(view.pot + view.legal.toCall)} · need ${Math.round((view.legal.toCall / (view.pot + view.legal.toCall)) * 100)}%</div>`
    : '';
  return `<div class="read-panel">
    <div class="read-hand">${esc(view.read.made)}</div>
    <div class="winbar"><i style="width:${pct}%"></i><span>WIN ${pct}%</span></div>
    ${odds}
  </div>`;
}

function overlay(view) {
  if (view.screen === 'title') {
    return `<div class="overlay title-overlay">
      <div class="title-kicker">♛ CHAMPIONSHIP TABLE ♛</div>
      <h1 class="game-title">EMERALD<br>CROWN</h1>
      <div class="title-sub">P O K E R</div>
      <p class="title-line">Six seats. One crown. Outlast five regulars as the blinds climb.</p>
      <button class="play-btn" data-act="play">▶ &nbsp;PLAY</button>
      <div class="title-keys">F fold · C check/call · R raise · A all-in · ↑↓ size</div>
    </div>`;
  }
  if (view.screen === 'win' || view.screen === 'loss') {
    const win = view.screen === 'win';
    const s = view.stats ?? {};
    return `${win ? confettiHTML() : ''}
    <div class="overlay end-overlay">
      <div class="end-crown">${win ? '♛' : '♟'}</div>
      <h1 class="end-title ${win ? 'gold' : ''}">${win ? 'CHAMPION!' : 'BUSTED OUT'}</h1>
      <p class="end-line">${win
        ? 'The emerald crown is yours — every rival seat is empty.'
        : 'The felt wins this time. Shuffle up and take the crown back.'}</p>
      <div class="end-stats">
        <span>Hands won <b>${s.handsWon ?? 0}</b></span>
        <span>Biggest pot <b>${fmt(s.biggestPot ?? 0)}</b></span>
        <span>Knockouts <b>${s.knockouts ?? 0}</b></span>
        ${s.bestHand ? `<span>Best hand <b>${esc(s.bestHand)}</b></span>` : ''}
      </div>
      <button class="play-btn" data-act="play">↻ &nbsp;PLAY AGAIN</button>
    </div>`;
  }
  return '';
}

/** Full stage HTML for one view state. */
export function renderStage(view) {
  const boardCards = [0, 1, 2, 3, 4].map((i) =>
    view.board[i] ? cardHTML(view.board[i], 'board-card flip-in', i * 130) : cardHTML(null, 'board-card')).join('');
  const [small, big] = view.blinds;
  return `
  <div class="room">
    <div class="lamps"><i></i><i></i><i></i></div>
    ${dustHTML()}
    <header class="topbar">
      <div class="logo"><span class="logo-crown">♛</span> EMERALD CROWN <small>POKER</small></div>
      <div class="banner">${esc(view.banner ?? '')}</div>
      <div class="top-right">
        <span class="top-stat">BLINDS <b>${small}/${big}</b></span>
        <span class="top-stat">HAND <b>#${view.handNo}</b></span>
        <span class="top-stat gold-stat">STACK <b>${fmt(view.seats[0].stack)}</b></span>
        <button class="mute-btn" data-act="mute" title="Sound on/off">${view.muted ? '🔇' : '🔊'}</button>
      </div>
    </header>
    <div class="table-rail">
      <div class="table-felt">
        <div class="felt-logo">♛ EMERALD CROWN ♛</div>
        <div class="pot-zone">
          ${chipStackHTML(view.pot, 'pot-chips')}
          <div class="pot-label">POT <b>${fmt(view.pot)}</b></div>
        </div>
        <div class="board">${boardCards}</div>
      </div>
    </div>
    ${view.seats.map((seat, i) => seatHTML(seat, i, view)).join('')}
    ${heroReadPanel(view)}
    ${actionPanel(view)}
    ${overlay(view)}
  </div>`;
}
