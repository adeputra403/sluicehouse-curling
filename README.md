[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/adeputra403/sluicehouse-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/adeputra403/sluicehouse-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# SLUICEHOUSE

SLUICEHOUSE is a browser curling game set on a frozen canal where operational lock gates flood bands of the ice sheet and canal currents carry your granite stone toward the house; ride the current to curve around obstacles or shut the gate to block drift across 12 canal rinks, 18 rival skips, and 8 ends.

## Sluice, SPILL, and Override System
The ice sheet is divided into three longitudinal current bands: North (`[-2.375, -0.8]`), Mid (`[-0.8, 0.8]`), and South (`[[0.8, 2.375]`). An active sluice gate opens one band to channel current (`+0.04 m/s²` acceleration in `+x` plus centering drift), while setting gates to `-1` shuts all currents. A SPILL clock rotates active gates automatically every 3 stones (`3 -> 2 -> 1 stones remaining`), requiring tactical adaptation mid-end. Each team holds per-end overrides (1 for Red, 2 for Yellow) to manually switch or shut gate bands during strategy decisions.

## YOUR CALL Forecast Panel
Before every throw, the YOUR CALL sidebar calculates two strategic plan paths (Draw and Takeout) using exact live simulation physics. Each plan displays three computed numbers: final distance from the button in centimeters (`cmFromButton`), net scoring differential (`weLie`), and an 11x11 reliability grid score (`reliable` out of 121 perturbed angle/weight simulations). Selecting a plan updates your aiming guide, and any manual aim adjustments instantly recompute both forecasts.

## Curling Depth
- **Hammer & Scoring**: Last-stone advantage (hammer) decides scoring at the end of each round. Blank ends preserve hammer; scoring without hammer is a steal.
- **5-Rock Free-Guard Zone**: Guard stones resting between the hog line and house before the 6th stone of the end cannot be removed from play by opponents.
- **Shot Execution**: Execute takeouts (`4.80 m/s`), guards (`3.42 m/s`), freezes (`3.85 m/s`), and draws (`3.65 m/s`).
- **Rotation & Sweeping**: Apply in-turn (`+1`) or out-turn (`-1`) spin to curve the stone. Holding space or mouse while sweeping reduces ice friction and current drag by 12-40% to straighten and extend travel lines.

## Controls
- **Aim**: Mouse movement or Arrow Keys (`Left` / `Right` adjust angle, `Up` / `Down` adjust weight).
- **Called Shot**: `Tab` cycles shot types (Draw, Guard, Takeout, Freeze).
- **Spin**: `I` (In-turn) / `O` (Out-turn).
- **Gate Override**: `G` (Toggle open gate or switch band using remaining overrides).
- **Throw**: Left Click or `Spacebar`.
- **Sweeping**: Hold Mouse or `Spacebar` after release.
- **Audio & Fast Forward**: `M` to toggle mute, `F` for fast-forward AI turns, `Enter` to confirm/start.

## Running the Game
Open `game/index.html` directly in any modern desktop web browser. No build steps, bundlers, or network connections are required.

## Source Layout (`game/src/`)
- `game/src/ai-skip.js` — Rival skip AI decision making and stochastic shot selection.
- `game/src/audio.js` — Procedural WebAudio sound synthesis for slide, sweep, and water effects.
- `game/src/config.js` — Geometry constants, rink definitions, rival skips, and PRNG.
- `game/src/forecast.js` — YOUR CALL simulation planner and 11x11 reliability grid evaluator.
- `game/src/main.js` — Core game loop, input handlers, state machine, and test hooks.
- `game/src/physics.js` — Fixed-timestep stone physics, curl mechanics, and elastic collisions.
- `game/src/render-hud.js` — Scoreboards, panels, map overlay, and HUD elements.
- `game/src/render-sheet.js` — Canvas renderer for ice, canal banks, house rings, and lock keeper.
- `game/src/rules.js` — Curling scoring logic, free-guard zone validation, and match flow.
- `game/src/shots.js` — Deterministic screenshot staging (`?shot=...`).
- `game/src/sluice-gates.js` — Sluice gate bands, current vectors, and SPILL rotation logic.

## License
MIT License. See `LICENSE` file for details.
