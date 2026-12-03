# Solaris GP — Neon Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/alpha-working/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/alpha-working/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

![Solaris GP cover](screenshots/1-cover.png)

Solaris GP is an original chase-camera browser racing game built for the
[make.fun racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Race an eight-car field around the Neon Coast circuit over three laps at
sunset: out-brake named rivals into the bends, drift to charge nitro, and read
the position, lap, speed, and timer HUD as you chase the finish gantry.

## Play

Serve the `game/` directory with any static file server and open
`game/index.html` in a desktop browser. Controls: arrow keys or WASD to
drive, Space to drift, Enter to start the race.

## Entry layout

- `main.ts` — the entry program; it copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun game
  library.
- `game/` — the playable game as static files.
- `screenshots/` — four real renders of the game.
- `vendor/makefun-game.ts` — the kit library, unchanged.
