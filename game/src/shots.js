window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  const shotNames = ["hero", "takeout", "measure", "map"];

  function applyShot(state, shotName, seed) {
    if (!state) return state;
    if (seed !== undefined && seed !== null) {
      state.seed = seed;
    }

    if (!shotNames.includes(shotName)) {
      return state;
    }

    // Set fixed time for deterministic animation phase
    state.time = 1000;
    window.__shotReady = false;

    if (shotName === "hero") {
      state.mode = "PLAY";
      state.end = 7;
      state.scores = [[2, 0], [0, 1], [1, 0], [0, 3], [2, 0], [0, 1]]; // RED 5, YELLOW 5
      state.hammer = 0;
      state.turn = 0;
      state.stonesThrown = [6, 7];
      state.gateState = {
        activeGate: 1, // MID open
        spillCountdown: 2,
        overridesLeft: [1, 2],
        rotation: 1
      };
      state.camera = { cx: 20.7, cy: 0.0, scale: 96.0 };
      state.banner = null;
      state.measure = null;

      // Resting stones
      state.stones = [
        { id: 0, team: 1, x: 23.5, y: 0.1, vx: 0, vy: 0, spin: 1, status: 'REST' },  // yellow shot rock
        { id: 1, team: 0, x: 23.55, y: 0.85, vx: 0, vy: 0, spin: 1, status: 'REST' }, // red
        { id: 2, team: 0, x: 22.2, y: 1.1, vx: 0, vy: 0, spin: 1, status: 'REST' },   // red
        { id: 3, team: 1, x: 24.2, y: -1.0, vx: 0, vy: 0, spin: 1, status: 'REST' },  // yellow
        { id: 4, team: 0, x: 20.8, y: 1.2, vx: 0, vy: 0, spin: 1, status: 'REST' },   // red guard
        { id: 5, team: 1, x: 19.9, y: -1.3, vx: 0, vy: 0, spin: 1, status: 'REST' }   // yellow guard
      ];

      function distToButton(stone, path) {
        if (!stone) return 0.0;
        let x = stone.x;
        let y = stone.y;
        if (stone.status === 'OUT') {
          if (path && Array.isArray(path) && path.length > 0) {
            const lastPt = path[path.length - 1];
            x = lastPt.x;
            y = lastPt.y;
          }
        }
        if (x === undefined || y === undefined || isNaN(x) || isNaN(y) || !isFinite(x) || !isFinite(y)) {
          return 0.0;
        }
        const dx = x - 23.0;
        const dy = y - 0.0;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return isFinite(dist) ? dist : 0.0;
      }

      function scoreThrowSpec(st, spec, team) {
        const sim = window.SLUICE.physics && window.SLUICE.physics.simulateThrow;
        if (!sim) return Infinity;
        const openSpec = { ...spec, gateSetting: 1 };
        const openRes = sim(st, openSpec);
        const openDist = distToButton(openRes.thrownStone, openRes.path);

        const shutSpec = { ...spec, gateSetting: -1 };
        const shutRes = sim(st, shutSpec);
        const shutDist = distToButton(shutRes.thrownStone, shutRes.path);

        let shutX = shutRes.thrownStone ? shutRes.thrownStone.x : 0;
        if (shutRes.thrownStone && shutRes.thrownStone.status === 'OUT' && shutRes.path && Array.isArray(shutRes.path) && shutRes.path.length > 0) {
          shutX = shutRes.path[shutRes.path.length - 1].x;
        }

        const weLie = window.SLUICE.forecast && window.SLUICE.forecast.countWeLie ? window.SLUICE.forecast.countWeLie(openRes.finalStones, team) : 0;

        const shutBad = !(shutDist > 1.98 && shutX < 22.0);
        return 2 * openDist + (shutBad ? 6.0 : 0) + (weLie >= 1 ? 0 : 1.5);
      }

      // Compute forecast
      if (window.SLUICE.forecast && typeof window.SLUICE.forecast.computeYourCall === 'function') {
        state.forecastPlans = window.SLUICE.forecast.computeYourCall(state, 0);
      } else {
        state.forecastPlans = [];
      }
      state.selectedPlan = 0;

      let plan = state.forecastPlans[0];

      if (window.SLUICE.physics && typeof window.SLUICE.physics.simulateThrow === 'function' && plan && plan.throwSpec) {
        let bestScore = scoreThrowSpec(state, plan.throwSpec, 0);
        let bestThrowSpec = plan.throwSpec;

        const baseAngle = plan.throwSpec.angle;
        const baseWeight = plan.throwSpec.weight;
        const spins = [1, -1];
        const angleOffsets = [-0.08, -0.07, -0.06, -0.05, -0.04, -0.03, -0.02, -0.01, 0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08];
        const weightOffsets = [-1.20, -1.15, -1.10, -1.05, -1.00, -0.95, -0.90, -0.85, -0.80, -0.75, -0.70, -0.65, -0.60, -0.55, -0.50, -0.45, -0.40, -0.35, -0.30, -0.25, -0.20, -0.15, -0.10, -0.05, 0, 0.05, 0.10, 0.15];

        for (const spin of spins) {
          for (const wOff of weightOffsets) {
            for (const aOff of angleOffsets) {
              const testSpec = {
                team: 0,
                angle: baseAngle + aOff,
                weight: baseWeight + wOff,
                spin: spin,
                gateSetting: 1
              };
              const testOpenRes = window.SLUICE.physics.simulateThrow(state, { ...testSpec, gateSetting: 1 });
              const testOpenDist = distToButton(testOpenRes.thrownStone, testOpenRes.path);

              if (testOpenDist < 0.45) {
                const testScore = scoreThrowSpec(state, testSpec, 0);
                if (testScore < bestScore) {
                  bestScore = testScore;
                  bestThrowSpec = testSpec;
                }
              }
            }
          }
        }

        if (bestThrowSpec !== plan.throwSpec) {
          const newPlan1 = {
            type: "DRAW",
            throwSpec: bestThrowSpec,
            gateSetting: 1
          };
          state.forecastPlans[0] = window.SLUICE.forecast.evaluatePlan(state, newPlan1);
          plan = state.forecastPlans[0];
        }
      }

      if (plan && plan.throwSpec) {
        state.aim = {
          angle: plan.throwSpec.angle,
          weight: plan.throwSpec.weight,
          turn: plan.throwSpec.spin || 1,
          calledShot: "DRAW"
        };
      } else {
        state.aim = { angle: 0.0, weight: 3.65, turn: 1, calledShot: "DRAW" };
      }

      // Simulate open path and shut path for preview and sliding stone
      let openRes = window.SLUICE.physics && window.SLUICE.physics.simulateThrow && plan && plan.throwSpec ? window.SLUICE.physics.simulateThrow(state, plan.throwSpec) : null;
      let shutRes = window.SLUICE.physics && window.SLUICE.physics.simulateThrow && plan && plan.throwSpec ? window.SLUICE.physics.simulateThrow(state, { ...plan.throwSpec, gateSetting: -1 }) : null;

      let slideX = 16.5;
      let slideY = 0.0;
      let slideVx = 3.65;
      let slideVy = 0.0;
      let trail = [];

      const openPathFull = openRes && openRes.path ? openRes.path : (plan && plan.path ? plan.path : []);
      if (openPathFull.length > 0) {
        let bestPt = openPathFull[0];
        let bestDist = Math.abs(bestPt.x - 16.5);
        for (const pt of openPathFull) {
          const d = Math.abs(pt.x - 16.5);
          if (d < bestDist) {
            bestDist = d;
            bestPt = pt;
          }
        }
        slideX = bestPt.x;
        slideY = bestPt.y;

        const ptIdx = openPathFull.indexOf(bestPt);
        if (ptIdx > 0 && ptIdx < openPathFull.length - 1) {
          const nextPt = openPathFull[ptIdx + 1];
          const dx = nextPt.x - bestPt.x;
          const dy = nextPt.y - bestPt.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          if (len > 0) {
            const speed = plan.throwSpec.weight * 0.9;
            slideVx = (dx / len) * speed;
            slideVy = (dy / len) * speed;
          }
        }

        for (const pt of openPathFull) {
          if (pt.x <= slideX && pt.x >= slideX - 3.0) {
            trail.push({ x: pt.x, y: pt.y });
          }
        }
        if (trail.length === 0 && ptIdx >= 0) {
          for (let i = Math.max(0, ptIdx - 30); i <= ptIdx; i++) {
            trail.push({ x: openPathFull[i].x, y: openPathFull[i].y });
          }
        }
      }

      const slidingStone = {
        id: 6,
        team: 0,
        x: slideX,
        y: slideY,
        vx: slideVx,
        vy: slideVy,
        spin: state.aim.turn,
        status: 'MOVING'
      };
      state.stones.push(slidingStone);
      state.movingStoneId = 6;
      state.brushTrail = trail;
      state.sweeping = true;
      state.sweeperAt = { x: slideX - 0.35, y: slideY + 0.62 };

      let openPath = [];
      let shutPath = [];
      if (openPathFull.length > 0) {
        const ptIdx = openPathFull.findIndex(pt => pt.x >= slideX);
        openPath = ptIdx >= 0 ? openPathFull.slice(ptIdx) : openPathFull;
      }
      if (shutRes && shutRes.path) {
        const ptIdx = shutRes.path.findIndex(pt => pt.x >= slideX);
        shutPath = ptIdx >= 0 ? shutRes.path.slice(ptIdx) : shutRes.path;
      }

      state.previewPaths = {
        open: openPath,
        shut: shutPath.length > 0 ? shutPath : null
      };

    } else if (shotName === "takeout") {
      state.mode = "PLAY";
      state.rinkIndex = 1; // dusk rink
      state.end = 3;
      state.scores = [[1, 0], [0, 2]];
      state.hammer = 1;
      state.turn = 0;
      state.stonesThrown = [4, 4];
      state.gateState = {
        activeGate: 0, // NORTH open
        spillCountdown: 1,
        overridesLeft: [2, 1],
        rotation: 0
      };
      state.camera = { cx: 21.2, cy: 0.0, scale: 92.0 };
      state.banner = { title: "TAKEOUT", sub: "YELLOW OUT OF THE HOUSE" };
      state.measure = null;

      state.stones = [
        { id: 0, team: 1, x: 23.5, y: 0.5, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 1, team: 0, x: 24.0, y: -0.5, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 2, team: 1, x: 19.0, y: -0.4, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 3, team: 1, x: 21.285, y: 0.52, vx: 1.5, vy: -0.2, spin: 1, status: 'MOVING' },
        { id: 4, team: 0, x: 21.0, y: 0.5, vx: 4.0, vy: -0.5, spin: 1, status: 'MOVING' }
      ];
      state.movingStoneId = 4;
      state.brushTrail = [{ x: 20.2, y: 0.4 }, { x: 20.6, y: 0.45 }];
      state.sweeping = true;
      state.sweeperAt = { x: 20.4, y: -0.1 };

      state.particles = [
        { x: 21.15, y: 0.51, vx: 1.2, vy: 0.8, life: 0.8 },
        { x: 21.18, y: 0.49, vx: -0.9, vy: 1.1, life: 0.7 },
        { x: 21.12, y: 0.53, vx: 0.5, vy: -1.2, life: 0.9 }
      ];

      if (window.SLUICE.forecast && typeof window.SLUICE.forecast.computeYourCall === 'function') {
        state.forecastPlans = window.SLUICE.forecast.computeYourCall(state, 0);
      } else {
        state.forecastPlans = [];
      }
      state.selectedPlan = 0;
      state.previewPaths = null;

    } else if (shotName === "measure") {
      state.mode = "END_SUMMARY";
      state.end = 8;
      state.scores = [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [0, 0]];
      state.hammer = 1; // YELLOW
      state.turn = 1;
      state.stonesThrown = [8, 8];
      state.gateState = {
        activeGate: -1, // gates shut
        spillCountdown: 3,
        overridesLeft: [0, 0],
        rotation: 0
      };
      state.camera = { cx: 23.0, cy: 0.0, scale: 128.0 };
      state.banner = { title: "STEAL +1", sub: "RED TAKES THE MATCH 7-6" };
      state.measure = { redCm: 12, yellowCm: 16, label: "4 cm" };

      state.stones = [
        { id: 0, team: 0, x: 23.12, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 1, team: 1, x: 23.16, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 2, team: 0, x: 23.5, y: 0.5, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 3, team: 1, x: 23.8, y: -0.5, vx: 0, vy: 0, spin: 1, status: 'REST' }
      ];
      state.forecastPlans = [];
      state.previewPaths = null;
      state.brushTrail = [];
      state.sweeping = false;

    } else if (shotName === "map") {
      state.mode = "MAP";
      state.rinkIndex = 2;
      state.skipIndex = 4;
      state.end = 1;
      state.scores = [];
      state.stonesThrown = [0, 0];
      state.hammer = 0;
      state.turn = 0;
      state.camera = { cx: 20.4, cy: 0.0, scale: 100.0 };
      state.banner = null;
      state.measure = null;
      state.forecastPlans = [];
      state.previewPaths = null;
      state.stones = [];
      state.brushTrail = [];
      state.sweeping = false;
    }

    window.__shotReady = true;
    return state;
  }

  window.SLUICE.shots = {
    shotNames: shotNames,
    applyShot: applyShot
  };
})();
