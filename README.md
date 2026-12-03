# Serpent Circuit GP

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/alpha-working/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/alpha-working/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

![Serpent Circuit GP cover](screenshots/1-cover.jpg)

Serpent Circuit GP is an original top-down browser racing game built for the
[make.fun racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Race a six-car field around a serpent circuit over three laps: brake early for
the tight bends, drift to charge boost, and read the lap counter and speed
readout as you chase the chequered flag.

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
