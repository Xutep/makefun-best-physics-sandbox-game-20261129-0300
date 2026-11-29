[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Xutep/makefun-best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Xutep/makefun-best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Gravitas Sandbox

An entry for the [best physics sandbox game bounty on make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

A 2D physics sandbox game that runs entirely offline in a desktop browser.
Build with parts, then watch physics do the rest: stack crates, span gaps
with planks, hang ropes, link springs, pin things down — or blow it all up
and start again.

## How to play

Open `game/index.html` from any static HTTP server (or run `node serve.ts`
and open http://localhost:8080). No network request is made; every file the
game loads lives under `game/`.

**Tools** (toolbar, or keys `1`–`0`): Grab, Ball, Crate, Plank, Wheel, Rope,
Spring, Pin, Bomb, Erase. Drag bodies to fling them. `Space` pauses,
`R` resets, `C` clears, `V` spawns a car, `G` flips gravity.

**Challenges** (buttons under the toolbar, or the footer goal line):

- **Reach the Star** — hold any part against the star for 3 seconds.
- **Bridge the Gap** — build a bridge over the gap and roll a ball across it
  to the green pad.
- **Tower High** — build the tallest tower that stands still for 3 seconds.

Gravity and wind sliders change the simulation live. Sounds are synthesized
with WebAudio (no audio files); the `Sound` button mutes them.

## How it works

- `game/src/physics.js` — a small verlet-integration engine written for this
  entry: circles, boxes and planks, distance/rope/spring/pin constraints,
  circle-vs-box collision, explosions, substeps and iterations.
- `game/src/world.js` — spawning, the arena, the demo scene and the three
  challenge scenes.
- `game/src/main.js` — boot, frame loop, challenge rules and scoring.
- `game/src/render.js` — canvas drawing: sky, clouds, sun, grass, textured
  wood/stone/glass/metal parts, ropes, springs, particles.
- `game/src/input.js` — mouse + keyboard tools (grab, place, erase, fling).
- `game/src/ui.js` — toolbar, challenge buttons, HUD (goal, stats, status).
- `game/src/audio.js` — WebAudio bleeps, thuds, booms and chimes.
- `game/src/config.js` — world size, physics constants, tools, challenges.
- `game/src/rng.js` — a tiny seeded RNG (mulberry32) so scenes are
  reproducible.
- `game/src/shots.js` — deterministic screenshot scenes: each shot builds a
  fixed scene from a seed, steps the simulation a fixed number of times and
  renders one frame. `?shot=<name>&seed=<n>` in the URL reproduces any shot.

## Screenshots

Four real renders of the game's own code, taken in a browser with
`?shot=<name>&seed=<n>` (see `shots.json` for the exact query of each):

1. `1-cover.jpg` — free-play sandbox: crate towers, balls, a wrecking ball
   on a rope, a car on a plank ramp.
2. `2-collapse.jpg` — a crate tower mid-collapse after a bomb goes off.
3. `3-bridge.jpg` — the Bridge the Gap challenge: a plank deck pinned at
   both ends spans the gap while a ball rolls across to the green pad.
4. `4-vehicle.jpg` — a car launched off a plank ramp, mid-flight.

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored
`vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
