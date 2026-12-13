# Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/naiputrisan/lantern-maze-1213/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/naiputrisan/lantern-maze-1213/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern-lit maze game for the browser. Every level is a freshly generated
stone maze: steal the **Sun Key** from its far dead end, pocket gems if you
dare, dodge the patrolling **wardens** and the thorn patches, and escape
through the glowing green exit gate. Your minimap starts blank and inks in
every corridor you walk, so getting lost is part of the game — and every run
is timed and move-counted against par.

## How to play

- **WASD / arrow keys** — walk the maze
- **Click a corridor** — pathfind there (any key takes over)
- **Shift** — hurry, but nearby wardens will hunt you
- **R** restart · **N** new seed · **M** sound on/off

Levels grow from 15×15 to 31×31 with more wardens, gems and thorns. A warden's
touch costs a heart and 5 seconds; thorns cost 3 seconds. Finish fast and
close to par for three stars.

## Run it

Static files, no build step, no network. Serve the `game/` folder with any
static server and open it in a desktop browser:

```sh
npx serve game
# or: python3 -m http.server -d game 8080
```

Then open the printed URL. (`#play`, `#map`, `#deep` and `#win` URL hashes
load mid-run showcase states.)

## Layout

- `game/index.html` + `game/style.css` — page, HUD, panels
- `game/src/maze-generator.js` — seeded generation, braiding, pathfinding, treasure placement
- `game/src/wardens.js` — patrolling / hunting wardens
- `game/src/render-maze.js` — lantern-lit board and ink-in minimap
- `game/src/sound.js` — synthesized WebAudio chimes
- `game/src/main.js` — game state, input, timer, levels
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

MIT licensed. Built for the make.fun best-maze-game bounty, December 2026.
