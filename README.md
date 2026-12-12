# tidechart-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mzyttkx/tidechart-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mzyttkx/tidechart-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Tidechart — The Drowned Maze.** A brass-helmeted cartographer swims three
seeded reef mazes through fog of war, collecting brass keys to open the coral
gate while jellyfish patrol the channels. The keeper's chart fills in as you
swim; every run is timed against par and every step is counted. A hint trail
costs 3 seconds, a jellyfish sting costs 5 and pushes you back — a wrong turn
is never free.

- Three depths (21×15, 25×17, 29×19), each foggier and better guarded
- Procedural mazes with loops, keys hidden in far pockets, gate in the deep corner
- WASD/arrows, click-to-swim pathfinding, touch D-pad, pause/restart, WebAudio sfx
- Star rating against a par computed from the cheapest key-to-gate route

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / verify the entry bundle:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
