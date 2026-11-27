# Aurora Flight: Ring Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/bright-sparrow-21-7895/aurora-flight-rings/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/bright-sparrow-21-7895/aurora-flight-rings/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A complete, original 3D flight game for the make.fun `best-flight-game-20261126-0057`
bounty. You fly a low-poly prop plane over Aurora Valley — a procedural landscape of
patchwork fields, pine forest, a lake and snow-capped ridges — and thread a course of
twelve glowing rings against a 60-second clock. Every ring is worth 150 points and
buys back 3 seconds. The game runs entirely from static files in a desktop browser:
no build step, no network requests, keyboard controls, chase and cockpit views.

## How to play

- **Enter** or click — take off from the runway
- **↑ / ↓** — pitch up / down
- **← / →** — bank and turn
- **W / S** — throttle up / down
- **C** — switch between chase view and the cockpit (lit attitude, speed, altitude,
  heading and throttle instruments, warning lamps, score and clock on the dashboard)
- **R** — restart

The HUD always shows altitude, speed and heading; a three-gauge instrument strip
(speedometer, attitude indicator, altimeter) rides under the chase view. Fly through
the amber ring — it is the live one — while the cyan rings wait their turn and passed
rings turn green. Mind the terrain: the valley floor is friendly, the ridges are not.

## Run it locally

Node 22.18 or later, nothing to install:

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` there with the vendored `buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page, HUD and screens
- `game/src/random.js` — seeded PRNG, value noise and the terrain height field
- `game/src/world.js` — sky, terrain, runway, ring course, trees, clouds, the aeroplane
- `game/src/instruments.js` — the Canvas 2D gauges and the cockpit overlay
- `game/src/game.js` — flight model, cameras, scoring, game states, screenshot poses
- `game/three.min.js` — Three.js r160, vendored so the game never touches the network
- `screenshots/` — four real renders of the game (start, chase, cockpit, finish),
  reproducible with `game/index.html?shot=start|play|cockpit|end&seed=1`

## License

MIT — see `LICENSE`. Copyright (c) 2026 Lin Jiayong (林家永).
