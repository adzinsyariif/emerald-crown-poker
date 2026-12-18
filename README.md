# Emerald Crown Poker — Championship Table

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/adzinsyariif/emerald-crown-poker/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/adzinsyariif/emerald-crown-poker/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete Texas Hold'em championship around one big emerald oval table,
in a single static page with no build step and no network. Six seats,
climbing blinds, five regulars with faces and temperaments of their own —
and only fictional chips at stake.

## The championship

You and five AI rivals start with 1,500 chips each. Blinds climb every six
hands (10/20 up to 400/800), seats empty one by one, and the last player
standing takes the crown. Bust out and the felt keeps it.

- **Marlowe, "The Surgeon"** — tight and aggressive; a raise means business.
- **Bibi, "The Tourist"** — a cheerful calling station who hates folding.
- **Caspian, "The Comet"** — sunglasses on, bluffing early and often.
- **Odessa, "The Lighthouse"** — patient, quiet, traps with monsters.
- **Rex, "The Firework"** — loose, loud, all voltage.

## How it plays

- Real Hold'em: 52-card deck, hole cards, flop/turn/river, fold / check /
  call / raise with a slider and ½-pot, pot and max presets, all-ins, and
  side pots when stacks differ.
- An exact seven-card hand evaluator — wheel straights, kickers, split
  pots and the odd chip all handled — plus a Monte Carlo **win %** and
  made-hand readout (flush, gutshot and royal draws named) beside the
  pot-odds price of every call.
- Rivals decide from simulated equity bent by personality: looseness,
  aggression, bluff frequency, slow-play traps, push-or-fold when short.
- The room is drawn entirely in HTML/CSS/SVG: emerald felt with a wooden
  rail and gold rim, hanging lamps, gold dust, cartoon portraits, chip
  stacks, action badges, a dealer button, glossy cards that slide and
  flip, and a confetti-chip shower for the champion. Sound is synthesized
  WebAudio — chip clicks, card flips, a win jingle — with a mute button.
- Keyboard: **F** fold, **C** check/call, **R** raise, **A** all-in,
  **↑/↓** size the raise, **Enter** start.

## Run it

```sh
node serve.ts                  # then open http://localhost:8080
node tests/engine.test.mjs     # evaluator, side-pot, equity, AI tournaments
```

Staged moments for screenshots: `?scene=cover`, `?scene=win`,
`?scene=loss` (real renders of the game's own painter; no parameter is
the title screen).

## Layout

- `game/src/cards.js` — deck, seeded shuffle, card shorthand
- `game/src/evaluate.js` — exact 5/6/7-card ranking with kickers
- `game/src/pots.js` — main/side pot layering and payout
- `game/src/equity.js` — Monte Carlo win probability
- `game/src/rivals.js` — the five regulars: faces, styles, decisions
- `game/src/table.js` — tournament state machine and betting streets
- `game/src/paint.js` — the room: table, seats, cards, chips, overlays
- `game/src/sound.js` — synthesized table sounds
- `game/src/app.js` — input, screen flow, staged scenes
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes the dossier)

MIT licensed. An original venue, cast and artwork; poker itself belongs
to everyone.
