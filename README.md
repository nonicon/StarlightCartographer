# Starlight Cartographer

[![Starlight Cartographer — best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/nonicon/StarlightCartographer/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/nonicon/StarlightCartographer/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

A complete 2D top-down space exploration game, entered in the
[best-space-exploration-game-20261204-1200](https://make.fun/c/best-space-exploration-game-20261204-1200)
competition on make.fun. Plain static files under `game/` — no build step, no
network requests, all sound synthesised live with the Web Audio API.

## The mission

You are the survey pilot of the Helios sector. Chart all **11 sites** — 8
orbiting planets and 3 anomalies — before the 6-minute mission clock runs out:

- **Planets:** Cinder, Verdant, Brumal, Thale, Ferrum, Glaciem, Aurel and
  Noctis, each orbiting the star Helios Prime.
- **Anomalies:** the derelict SS Vagabond, the First Light Beacon, and Comet
  Ilya on its long ellipse. Charting the beacon reveals the anomalies on the
  sector chart.
- **Wayfarer Station** is the sector's safe harbour: dock there to refuel and
  repair. Charting the gas giant **Brumal** also scoops hydrogen for +30 fuel.

## How to play

| Control | Action |
| --- | --- |
| W / Up | Thrust (burns fuel) |
| A / D or Left / Right | Steer |
| S / Down | Brake |
| E, or click a nearby world | Scan it (hold still in range for ~1 second) |
| Click empty space | Set a nav marker |
| P / Esc | Pause |
| M | Mute |
| Space / Enter | Launch, or fly again after the mission ends |

Watch your fuel and hull: the asteroid belt hits hard, and the heat of Helios
Prime scorches a ship that flies too close. The discovery log (bottom-left)
records everything you find, and the sector chart minimap (bottom-right) tracks
the sites you have charted.

## Play it

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — the page, a full-window canvas.
- `game/src/config.js` — tuning numbers, colours and the sector's sites.
- `game/src/random.js` — the seeded random generator.
- `game/src/world.js` — the rules: flight, orbits, scanning, docking, fuel,
  hull and the mission clock.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/audio.js` — synthesised sound effects (Web Audio API).
- `game/src/render.js` — the sector, the ship, the HUD, the log and the minimap.
- `game/src/shots.js` — the deterministic `?shot=` scenes and the autopilot.
- `game/src/main.js` — boot and the game loop.
- `screenshots/` — four renders of the game's own code (`shots.json` lists them).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `main.ts` — the hand-in program. `serve.ts` — the local dev server.

## License

MIT — see [LICENSE](LICENSE).
