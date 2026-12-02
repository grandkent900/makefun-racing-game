# Amber Ridge Rush

A top-down 2D circuit racer: 3 laps, 4 racers, one ridge road. Drive the amber #7 car, hit all four checkpoints each lap, stay on the asphalt — grass kills your speed.

[![Amber Ridge Rush](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/grandkent900/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/grandkent900/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

## How to play

Open `game/index.html` in a desktop browser — no build step, no dependencies, just Canvas + vanilla JS.

- **Arrow keys / WASD** — accelerate, brake/reverse, steer
- **Enter / click** — start the race
- **P / Esc** — pause
- **R** — race again after the finish

## Features

- Closed-loop circuit with red/white curbs, dashed centre line, skid marks, trees and a chequered start/finish line
- 3 AI rivals on the racing line with per-driver pace differences
- Speed-sensitive steering, off-track slowdown, edge bounce
- 3 laps with 4 checkpoints per lap, live lap / best lap / total time, speedometer, live position and a minimap
- Title screen, 3-2-1-GO countdown, pause, and a results screen
- Fully deterministic: seeded PRNG, fixed 1/60s timestep
