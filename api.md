# SLUICEHOUSE - Architectural Contract & API Specification

This document defines the strict technical contract, module structure, physics constants, data schemas, and rendering layouts for **SLUICEHOUSE**, a browser curling game on a frozen canal. All future implementation files must adhere to this specification without exception.

---

## 1. Architecture & Script Load Order

- **No ES Modules / No Bundlers / No External Dependencies**: Pure vanilla JavaScript using classic scripts attached to a single global namespace `window.SLUICE`.
- **File Structure**:
  - `game/index.html` - Entry point containing the canvas and script load order.
  - `game/src/config.js` - Constants, rinks, skips, and seeded RNG factory (`window.SLUICE.config`).
  - `game/src/physics.js` - Fixed-timestep simulation and step functions (`window.SLUICE.physics`).
  - `game/src/sluice-gates.js` - Sluice gate bands, current vectors, and spill rotation (`window.SLUICE.sluiceGates`).
  - `game/src/forecast.js` - YOUR CALL simulation planning and 11x11 reliability grid (`window.SLUICE.forecast`).
  - `game/src/rules.js` - Curling rules, scoring, free-guard zone, and match progression (`window.SLUICE.rules`).
  - `game/src/ai-skip.js` - Rival skip AI and decision making (`window.SLUICE.aiSkip`).
  - `game/src/render-sheet.js` - Canal, ice sheet, house, gates, chevrons, stones, preview paths, and measure caliper overlay (`window.SLUICE.renderSheet`).
  - `game/src/render-hud.js` - Scoreboard, menu, map, YOUR CALL cards, SPILL clock, banners, and overlays (`window.SLUICE.renderHud`).
  - `game/src/audio.js` - Procedural WebAudio sound effects and synthesis (`window.SLUICE.audio`).
  - `game/src/shots.js` - Deterministic screenshot staging (`?shot=...`) (`window.SLUICE.shots`).
  - `game/src/main.js` - Main loop, input handling, state machine, and test hooks (`window.SLUICE.main`).

### Script Load Order in `game/index.html`:
```html
<script src="src/config.js"></script>
<script src="src/physics.js"></script>
<script src="src/sluice-gates.js"></script>
<script src="src/forecast.js"></script>
<script src="src/rules.js"></script>
<script src="src/ai-skip.js"></script>
<script src="src/render-sheet.js"></script>
<script src="src/render-hud.js"></script>
<script src="src/audio.js"></script>
<script src="src/shots.js"></script>
<script src="src/main.js"></script>
```

---

## 2. Global Namespace & State Object Shape

Every module attaches its exported object to `window.SLUICE.<moduleName>`.

### Full Game State Object (`window.SLUICE.state`):
```javascript
{
  mode: "MENU" | "PLAY" | "YOUR_CALL" | "SWEEPING" | "END_SUMMARY" | "MATCH_OVER" | "MAP",
  rinkIndex: 0, // 0 to 11
  skipIndex: 0, // 0 to 17
  end: 1, // 1 to 8
  hammer: 0, // 0 (RED / Player) or 1 (YELLOW / AI)
  turn: 0, // 0 (RED) or 1 (YELLOW)
  stonesThrown: [0, 0], // [redCount, yellowCount] per end (0 to 8)
  stones: [
    {
      id: 0,
      team: 0, // 0 (RED) or 1 (YELLOW)
      x: 1.0,
      y: 0.0,
      vx: 0.0,
      vy: 0.0,
      spin: 1, // +1 (in-turn) or -1 (out-turn) or 0 (none)
      status: "STAGED" | "MOVING" | "REST" | "OUT"
    }
  ],
  movingStoneId: null, // number | null
  gateState: {
    activeGate: 1, // 0: North, 1: Mid, 2: South, -1: all gates shut
    spillCountdown: 3, // stones remaining until rotation
    overridesLeft: [1, 2], // [redOverrides, yellowOverrides] remaining per end
    rotation: 1 // 0 -> 1 -> 2 -> 0
  },
  scores: [], // Array of [redScore, yellowScore] per COMPLETED end
  matchWins: [0, 0], // [redWins, yellowWins]
  menuIndex: 0,
  keeperPhase: 0.0, // animation phase for lock keeper
  aim: {
    angle: 0.0, // radians (0 = straight east, positive toward south)
    weight: 3.5, // initial throw velocity (m/s)
    turn: 1, // +1 or -1
    calledShot: "DRAW" // "DRAW" | "GUARD" | "TAKEOUT" | "FREEZE"
  },
  forecastPlans: [
    { type: "DRAW", cmFromButton: 0.0, weLie: 1, reliable: 121, throwSpec: {}, gateSetting: 1, path: [] },
    { type: "TAKEOUT", cmFromButton: 0.0, weLie: 0, reliable: 121, throwSpec: {}, gateSetting: -1, path: [] }
  ],
  selectedPlan: 0, // 0 or 1
  previewPaths: {
    open: [{ x: 0, y: 0 }],
    shut: [{ x: 0, y: 0 }]
  }, // or null
  banner: null, // { title: string, sub: string } | null
  particles: [], // Array of { x, y, vx, vy, life } for ice spray
  measure: null, // { redCm: number, yellowCm: number } | null for measure shot
  brushTrail: [], // Array of {x, y, alpha}
  sweeping: false, // boolean (active sweep holding space)
  camera: { cx: 20.4, cy: 0.0, scale: 100.0 }, // meters / px-per-meter
  seed: 1337,
  audioMuted: false
}
```

---

## 3. Geometry & Physics Constants & Definitions

- **Coordinate System**: Meters and seconds everywhere. `+x` is east (throw direction toward house/lock gates), `+y` is south (down-screen).
- **Sheet Dimensions & Markings**:
  - Release point: `x = 1.0`
  - Hog line: `x = 17.0`
  - House center (button): `x = 23.0`
  - Back line: `x = 25.2`
  - Sheet half-width: `2.375` (`y` in `[-2.375, 2.375]`)
  - House rings radii: Outer `1.83`, Middle `1.22`, Inner `0.61`, Button radius `0.15`
  - Stone radius: `0.145` (diameter ~29px at scale 100)
- **Sluice Gate Bands (y range)**:
  - North gate: `y` in `[-2.375, -0.8]`
  - Mid gate: `y` in `[-0.8, 0.8]`
  - South gate: `y` in `[0.8, 2.375]`
  - Current zone: `x` in `[13.0, 25.5]`
- **Physics Parameters**:
  - Ice friction deceleration: `0.30 m/s^2` (multiplied by `0.88` when sweeping)
  - Current acceleration: `+0.04 m/s^2` in `+x` inside open gate band (when `activeGate !== -1`), plus gentle pull toward band centerline, and curl damping (`x` in `[13.0, 25.5]`). Multiplied by `0.60` while sweeping.
  - Curl: Lateral acceleration from stone rotation, proportional to speed, tuned so draw curls ~`0.8 - 1.2` m over its run. Multiplied by `0.60` while sweeping.
  - Collisions: Equal mass elastic collision with slight energy loss restitution (`e = 0.95`). Collisions with resting stones are simulated; struck stones can move and collide in turn.
  - Out of bounds: Stones with `|y| > 2.375` or `x > 25.2` or `x < 0.0` are marked `"OUT"`. Stones stopping before hog line `x < 17.0` without touching another stone are removed.

- **ThrowSpec Exact Definition**:
  ```javascript
  {
    team: number, // 0 (RED) or 1 (YELLOW)
    angle: number, // radians, 0 = straight east, positive toward south
    weight: number, // release speed m/s
    spin: number, // +1 in-turn, -1 out-turn
    gateSetting: number // gate index (0, 1, 2) or -1 (shut)
  }
  ```

- **StepStone Environment Exact Definition**:
  ```javascript
  {
    activeGate: number, // gate index (0, 1, 2) or -1
    sweeping: boolean
  }
  ```

---

## 4. Module Public API Contracts

### `config.js`
- `constants`: Frozen object containing all geometry and physics values.
- `RINKS`: Array of 12 objects `{ id, name, palette: { ice, canal, rings, stone0, stone1 } }`.
- `SKIPS`: Array of 18 objects `{ id, name, title, skill: 0.0 to 1.0, rinkIndex }`.
- `createRng(seed)`: Returns a stateful seeded PRNG function (mulberry32-style) returning `[0, 1)`.

### `physics.js`
- `stepStone(stone, dt, env)`: Advances single stone position/velocity given dt and environment (`{ activeGate, sweeping }`). Used by live play and simulator.
- `simulateThrow(state, throwSpec)`: Uses `throwSpec.gateSetting` as the active gate, no sweeping, fixed dt `1/60`, and returns `{ path, finalStones, thrownStone }` where `path` is the thrown stone's positions sampled every step, `finalStones` is every stone's resulting `{id, team, x, y, status}`, and `state` is never mutated. Collisions with resting stones are simulated; struck stones can move and collide in turn.
- `resolveCollisions(stones)`: Resolves elastic stone-stone collisions.
- `checkStonesStatus(stones)`: Updates stone statuses (`"REST"`, `"OUT"`, etc.).

### `sluiceGates.js`
- `getBandForY(y)`: Returns `0` (North), `1` (Mid), or `2` (South).
- `getCurrentAccel(x, y, activeGate)`: Returns `{ ax, ay }` current vector at position (`activeGate` can be `-1` where current is zero).
- `advanceSpillClock(gateState)`: Rotates active gate (`0 -> 1 -> 2 -> 0`) every 3 stones and resets countdown.
- `applyOverride(gateState, team, newGate)`: Validates and executes team gate override (`<= 1` for RED, `<= 2` for YELLOW per end).

### `forecast.js`
- `planDraw(state, team)`: Returns a plan object `{ type: "DRAW", throwSpec, gateSetting }` searched so the thrown stone rests as close to the button as possible with the currently open gate (or MID if shut).
- `planTakeout(state, team)`: Returns `{ type: "TAKEOUT", throwSpec, gateSetting: -1 }` searched to remove the opponent's shot rock (closest opponent stone to the button) with gates shut.
- `evaluatePlan(state, plan)`: Evaluates the plan and returns the plan plus `{ cmFromButton, weLie, reliable, path }` where `cmFromButton` is the thrown stone's final distance from the button in cm (or, if the thrown stone ends OUT, the distance where it left play), `weLie` is how many of the throwing team's stones lie closer to the button than the opponent's closest stone after the throw, and `reliable` counts, over the 11x11 grid of angle perturbations (`+/-0.6` degrees in 11 steps) and weight perturbations (`+/-3%` in 11 steps), how many throws still leave the throwing team lying at least 1. The unperturbed throw is the grid center, so reliable is at least 1 when the plan itself lies 1.
- *Contract note*: Forecast plans always describe the current aim (with plan types DRAW/TAKEOUT as default searched plans before manual adjustment). Any manual aim adjustment recomputes the two forecast plans' numbers for the adjusted throw (plan 1 gate open as set, plan 2 same throw gates shut).

### `rules.js`
- `calculateScore(stones, hammer)`: Returns `{ scoringTeam (-1 for blank), points, blankEnd, steal }` where steal means the non-hammer team scored.
- `nextHammer(scoringTeam, hammer)`: Blank keeps hammer, otherwise the team that did not score gets hammer.
- `checkFreeGuardZone(beforeStones, afterStones, thrownStoneId, totalThrownBefore)`: Validates 5-rock free guard zone rule (before the 6th stone of the end is thrown i.e. while `totalThrownBefore < 5`, an opponent stone resting in the free guard zone in front of the house, between hog line and house, not in the house, may not be removed from play; if a throw removes one, the removed stone is restored to its pre-throw position and the thrown stone is removed). Returns `{ violated, restoredStones }`.
- `determineMatchWinner(scores)`: Checks if 8 ends are complete and returns winner based on `matchWins` or aggregate score.

### `aiSkip.js`
- `choosePlan(state, skip)`: Returns `{ throwSpec, gateDecision }` based on skip skill level and stochastic evaluation.

### `renderSheet.js`
- `drawSheet(ctx, state, camera)`: Renders canal banks, ice texture, house rings, button, hog line, sluice gates, current chevrons, brush trail, sweepers, lock keeper silhouette (at least 120px tall at the right edge, hands on the gate wheel), preview paths, and measure caliper overlay when `state.measure` is set.

### `renderHud.js`
- `drawHud(ctx, state)`: Renders top scoreboard (showing completed ends plus the current end number), YOUR CALL panel, SPILL clock, banners, and overlays.
- `drawMenu(ctx, state)`: Renders main menu.
- `drawMap(ctx, state)`: Renders 12 rinks along a winding canal + 18-skip ladder.
- *Note*: Footer shows exactly the volume line `"12 RINKS - 18 SKIPS - 8 ENDS"` large, plus small mute hint. No tagline, no legend anywhere. All HUD text uses RED/YELLOW.

### `audio.js`
- `initAudio()`: Initializes WebAudio context on first user gesture; every play function is a no-op before init or when muted.
- `playSlide(speed)`: Starts/updates a looping slide noise whose volume follows stone speed.
- `stopSlide()`: Ends looping slide sound.
- `playSweep()`, `playCollision()`, `playGateWater()`, `playScore()`: One-shot procedural sound effects.
- `toggleMute()`: Toggles audio mute state.

### `shots.js`
- `applyShot(state, shotName, seed)`: Sets up deterministic state for staged screenshots (`?shot=hero|takeout|measure|map&seed=N`).

### `main.js`
- `boot()`: Initializes app, binds listeners, starts game loop.
- `advanceTime(ms)`: Test hook for step-by-step time advancement.
- `render_game_to_text()`: Inspection hook returning JSON summary of current state.
- `window.__shotReady`: Boolean flag set to `true` when staged screenshot scene is fully rendered.

---

## 5. Camera Model & Layout Regions

### Camera Model
- World-to-Screen Transform: Centers on the SHEET AREA center (`470, 420`), not the canvas center.
  ```javascript
  function worldToScreen(wx, wy, camera, canvasWidth, canvasHeight) {
    const sheetCenterX = 470;
    const sheetCenterY = 420;
    const screenX = sheetCenterX + (wx - camera.cx) * camera.scale;
    const screenY = sheetCenterY + (wy - camera.cy) * camera.scale;
    return { x: screenX, y: screenY };
  }
  ```
- **Hero Camera**: `cx = 20.4, cy = 0.0, scale = 100.0 px/m` (house diameter ~366px, stone ~29px, sliding stone enters from the left edge of the sheet area, house right-of-center, lock gates and keeper at the right edge).
- **Gameplay Camera**: Scale `78.0` following the moving stone; aim camera at the house end showing the preview path entering.

### Canvas Layout Regions (1280x800 Fixed Resolution)
1. **Top Scoreboard Bar**: `x: [0, 1280]`, `y: [0, 96]`
2. **Sheet Playing Area**: `x: [0, 940]`, `y: [96, 744]` (center `470, 420`)
3. **YOUR CALL Panel (Right Sidebar)**: `x: [940, 1280]`, `y: [96, 744]`
4. **Bottom Footer**: `x: [0, 1280]`, `y: [744, 800]`

---

## 6. Controls List & Interaction Contract

- **Aim**: Mouse movement or Arrow Keys (`Left` / `Right` adjust angle finely; `Up` / `Down` adjust weight finely).
- **Called Shot & Weight Class**: `Tab` cycles called shot (`DRAW` / `GUARD` / `TAKEOUT` / `FREEZE`) and sets a suggested weight class.
- **Spin**: `I` (In-turn) / `O` (Out-turn).
- **Gate Override**: `G` (Toggle open gate or switch band using remaining overrides).
- **Throw Stone**: `Left Click` or `Spacebar`.
- **Sweeping**: Holding mouse or `Spacebar` after release sweeps.
- **Manual Aim Adjustment**: Any manual aim adjustment recomputes the two forecast plans' numbers for the adjusted throw (plan 1 gate open as set, plan 2 same throw gates shut).
- **Fast-Forward (Tests/AI)**: `F`.
- **Mute Audio**: `M`.
- **Start / Restart / Confirm**: `Enter`.

---

## 7. Hero Staging Numbers & Initial State Requirements

When loaded in Hero Staging mode (`?shot=hero`), the state must exactly reflect:
- **Match / End**: END 7 of 8
- **Completed Ends Scores**: RED `2, 0, 1, 0, 2, 0 = 5` and YELLOW `0, 1, 0, 3, 0, 1 = 5` (scores holds one `[red, yellow]` pair per COMPLETED end; scoreboard shows completed ends plus current end number).
- **Hammer**: RED (`0`)
- **Stones Thrown This End**: RED `6`, YELLOW `7` (RED to throw, 2 red stones left including the sliding one, 1 yellow left).
- **Gate State**: MID open (`activeGate: 1`, rotation: `1`), SPILL IN 2 STONES (`spillCountdown: 2`), overrides left: RED `1`, YELLOW `2`.
- **Resting Stones**: Yellow shot rock `0.45 m` from button, red stones `0.9 m` and `1.4 m` from button, plus guards of both teams in front of the house.
- **Sliding Red Stone**: At about `x = 16.5` in the MID band with a brush trail and sweeper beside it; its searched throw ends on the button with the gate open, and the same throw with gates shut ends outside the house short and wide.
- **Lock Keeper Silhouette**: At least `120px` tall at the right edge, hands on the gate wheel.

---

## 8. Naming Conventions & Verification Hooks

- Function and variable names must clearly express intent (e.g., `simulateThrow`, `evaluatePlan`, `drawSheet`, `checkFreeGuardZone`).
- Test Hooks required on `window`:
  - `window.advanceTime(ms)`
  - `window.render_game_to_text()`
  - `window.__shotReady` (set to `true` when staged shot rendering is complete).
