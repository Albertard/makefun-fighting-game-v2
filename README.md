[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Albertard/makefun-fighting-game-v2/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Albertard/makefun-fighting-game-v2/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Rooftop Rumble — a two-player fighting game

RAKA (the swift striker, red) vs BIMO (the heavy hammer, blue) on a rooftop at
sunset. Two players share one keyboard; a CPU opponent is available for solo
play. Best of 3 rounds, 60 seconds a round, first to 2 rounds takes the roof.

## How to play

| | Move | Jump | Block | Punch | Kick | Special (fireball) |
|---|---|---|---|---|---|---|
| **P1 — RAKA** | A / D | W | S | F | G | H |
| **P2 — BIMO** | ← / → | ↑ | ↓ | K | L | P |

- **1** — 2-player match, **2** — versus CPU (Normal), **3** — versus CPU
  (Easy), **4** — versus CPU (Hard), **Enter** — start / rematch
- **Esc** — pause, **R** — restart the match, click — start a 2-player match
- Block cuts damage by 70%. Landing hits and taking hits fill your special
  meter; at full meter, Special throws a fireball. Punch is fast with short
  reach, kick is slower with long reach and heavy damage, and hits freeze the
  action for a few frames with sparks and knockback.

## Combos

Chain hits within 1.5 seconds to build a combo: the counter shows under your
health bar, and a chain of 3 or more earns a "3-HIT COMBO!" banner, a callout
and a rising sound. Each hit after the first deals 10% less damage (never
below half), so long chains are for style and meter, not infinite damage.
Getting hit — or having a hit blocked — breaks your chain.

## CPU difficulties

- **Easy** — slow to react, rarely blocks, never throws a fireball: learn on it
- **Normal** — the standard opponent: blocks telegraphed attacks, punishes
  whiffs sometimes, throws a fireball when its meter is full
- **Hard** — thinks twice as fast, blocks most telegraphed attacks, punishes
  whiffed moves and spends its meter aggressively

## Moves with distinct reach

- **Punch** — fast, short reach, light damage (RAKA 5 / BIMO 7)
- **Kick** — slower, long reach, heavy damage (RAKA 9 / BIMO 13)
- **Fireball** — costs a full meter, travels across the roof, 14 damage
- **Block** — hold to cut damage 70%, small chip damage still gets through

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests, no libraries: plain HTML + canvas 2D +
ES modules under `game/`. Screenshots are staged with
`?shot=start|play|end&seed=N` (see `shots.json`).

## Layout

- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `config.js` (tuning + fighters + combo rules), `random.js` (seeded RNG),
  `input.js` (two-player keyboard), `ai.js` (VS CPU brain, 3 difficulties),
  `hitbox.js` (strike geometry), `combat.js` (hit resolution + combos),
  `fight.js` (match state machine + rounds), `render.js` (stage, fighters,
  HUD, screens), `audio.js` (synthesized WebAudio effects), `shots.js`
  (screenshot scenes), `main.js` (boot + fixed-step loop)
- `screenshots/` — 3 real renders of the game (title, mid-fight, KO)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
