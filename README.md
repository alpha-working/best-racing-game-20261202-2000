# Aurora Coast GP — Sunset Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/alpha-working/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/alpha-working/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

![Aurora Coast GP garage](screenshots/1-garage.jpg)

Aurora Coast GP is an original chase-camera browser racing game built for the
[make.fun racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Pick one of six garage skins, then race an eight-car field over three laps of
the sunset Aurora Coast circuit: drift through the bends to charge nitro,
watch the position, lap, speed, and timing HUD, and chase the finish gantry.

## Play

Serve the `game/` directory with any static file server and open
`game/index.html` in a desktop browser. In the garage, Left and Right choose
a skin and Enter starts the race. Drive with WASD or the arrow keys, hold
Space to drift, and press Escape or P to pause.

## Entry layout

- `main.ts` — the entry program; it copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun game
  library.
- `game/` — the playable game as static files.
- `screenshots/` — four real renders of the game: garage, gameplay, pause,
  and finish.
- `vendor/makefun-game.ts` — the kit library, unchanged.
