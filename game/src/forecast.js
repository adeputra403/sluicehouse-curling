window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  function distanceToButton(stone, path) {
    if (!stone) return 0.0;
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const buttonX = constants ? constants.BUTTON_X : 23.0;
    const buttonY = 0.0;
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
    const dx = x - buttonX;
    const dy = y - buttonY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    return isFinite(dist) ? dist : 0.0;
  }

  function isInHouse(stone) {
    if (!stone || stone.status === 'OUT') return false;
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const outerRadius = constants ? constants.HOUSE_OUTER_RADIUS : 1.83;
    const stoneRadius = constants ? constants.STONE_RADIUS : 0.145;
    const maxDist = outerRadius + stoneRadius;
    return distanceToButton(stone) <= maxDist;
  }

  function closestStone(stones, team) {
    if (!stones || !Array.isArray(stones)) return null;
    let closest = null;
    let minDist = Infinity;
    for (const stone of stones) {
      if (!stone || stone.status === 'OUT') continue;
      if (!isInHouse(stone)) continue;
      if (team !== undefined && team !== null && stone.team !== team) continue;
      const dist = distanceToButton(stone);
      if (dist < minDist) {
        minDist = dist;
        closest = stone;
      }
    }
    return closest;
  }

  function countWeLie(finalStones, team) {
    if (!finalStones || !Array.isArray(finalStones)) return 0;
    const oppTeam = 1 - team;
    const oppClosest = closestStone(finalStones, oppTeam);
    const oppDist = oppClosest ? distanceToButton(oppClosest) : Infinity;

    let count = 0;
    for (const stone of finalStones) {
      if (!stone || stone.status === 'OUT') continue;
      if (stone.team === team && isInHouse(stone)) {
        const dist = distanceToButton(stone);
        if (dist < oppDist) {
          count++;
        }
      }
    }
    return isFinite(count) ? count : 0;
  }

  function planDraw(state, team) {
    const activeGate = (state && state.gateState && state.gateState.activeGate !== undefined && state.gateState.activeGate !== -1) ? state.gateState.activeGate : 1;
    const defaultThrowSpec = { team: team, angle: 0.0, weight: 3.65, spin: 1, gateSetting: activeGate };

    const simulateThrow = window.SLUICE.physics && window.SLUICE.physics.simulateThrow;
    if (!simulateThrow) {
      return {
        type: "DRAW",
        throwSpec: defaultThrowSpec,
        gateSetting: activeGate
      };
    }

    const spins = [1, -1];
    const candidates = [];

    function testCandidate(angle, weight, spin) {
      const spec = { team: team, angle: angle, weight: weight, spin: spin, gateSetting: activeGate };
      const res = simulateThrow(state, spec);
      const thrown = res.thrownStone;
      if (!thrown || thrown.x < 17.0) return;

      const dist = distanceToButton(thrown, res.path);
      const wl = countWeLie(res.finalStones, team);
      const touched = !!thrown.touchedStone;
      const score = 1.6 * dist + (wl === 0 ? 1.2 : 0) - 0.08 * wl + (touched ? 0.2 : 0);

      if (isFinite(score)) {
        candidates.push({
          spec: spec,
          dist: dist,
          wl: wl,
          touched: touched,
          score: score,
          angle: angle,
          weight: weight,
          spin: spin
        });
      }
    }

    // Coarse search: angles -0.09 to +0.09 in steps of 0.018 (11 values), weights 3.2 to 4.2 in steps of 0.125 (9 values), both spins
    for (const spin of spins) {
      for (let j = 0; j < 9; j++) {
        const weight = 3.2 + j * 0.125;
        for (let i = 0; i < 11; i++) {
          const angle = -0.09 + i * 0.018;
          testCandidate(angle, weight, spin);
        }
      }
    }

    const coarseCandidates = [...candidates];
    coarseCandidates.sort((a, b) => a.score - b.score);

    const bestCoarseCandidates = [];
    for (const c of coarseCandidates) {
      let distinct = true;
      for (const sel of bestCoarseCandidates) {
        const sameSpin = (c.spin === sel.spin);
        const angleDiff = Math.abs(c.angle - sel.angle);
        if (sameSpin && angleDiff < 0.03) {
          distinct = false;
          break;
        }
      }
      if (distinct) {
        bestCoarseCandidates.push(c);
        if (bestCoarseCandidates.length >= 3) break;
      }
    }

    // Refinement pass around each of the best 3 coarse candidates: angles +/-0.012 rad in 5 steps, weights +/-0.06 in 5 steps, same spin as that candidate
    for (const cand of bestCoarseCandidates) {
      for (let j = 0; j < 5; j++) {
        const weight = cand.weight + (j - 2) * 0.03;
        for (let i = 0; i < 5; i++) {
          const angle = cand.angle + (i - 2) * 0.006;
          testCandidate(angle, weight, cand.spin);
        }
      }
    }

    if (candidates.length === 0) {
      return {
        type: "DRAW",
        throwSpec: defaultThrowSpec,
        gateSetting: activeGate
      };
    }

    // Final pick by the same objective over all candidates
    let bestScore = Infinity;
    let bestCand = candidates[0];

    for (const c of candidates) {
      if (c.score < bestScore) {
        bestScore = c.score;
        bestCand = c;
      }
    }

    return {
      type: "DRAW",
      throwSpec: {
        team: team,
        angle: bestCand.angle,
        weight: bestCand.weight,
        spin: bestCand.spin,
        gateSetting: activeGate
      },
      gateSetting: activeGate
    };
  }

  function planTakeout(state, team) {
    const simulateThrow = window.SLUICE.physics && window.SLUICE.physics.simulateThrow;
    const defaultThrowSpec = { team: team, angle: 0.0, weight: 4.8, spin: 1, gateSetting: -1 };

    if (!simulateThrow) {
      return { type: "TAKEOUT", throwSpec: defaultThrowSpec, gateSetting: -1 };
    }

    const oppTeam = 1 - team;
    let target = closestStone(state && state.stones ? state.stones : [], oppTeam);
    if (!target && state && state.stones) {
      let minDist = Infinity;
      for (const s of state.stones) {
        if (s.status !== 'OUT' && s.team === oppTeam) {
          const d = distanceToButton(s);
          if (d < minDist) {
            minDist = d;
            target = s;
          }
        }
      }
    }

    let baseAngle = 0.0;
    if (target) {
      baseAngle = Math.atan2(target.y - 0.0, target.x - 1.0);
    }

    const spins = [1, -1];
    const weights = [4.4, 4.8, 5.2];
    const angles = [baseAngle - 0.03, baseAngle - 0.015, baseAngle, baseAngle + 0.015, baseAngle + 0.03];

    let bestScore = Infinity;
    let bestAngle = baseAngle;
    let bestWeight = 4.8;
    let bestSpin = 1;

    for (const spin of spins) {
      for (const weight of weights) {
        for (const angle of angles) {
          const spec = { team: team, angle: angle, weight: weight, spin: spin, gateSetting: -1 };
          const res = simulateThrow(state, spec);
          const thrown = res.thrownStone;
          if (!thrown || (thrown.status === 'OUT' && thrown.x < 1.0)) continue;

          let targetAfter = target ? res.finalStones.find(s => s.id === target.id) : null;
          let targetDist = targetAfter && targetAfter.status !== 'OUT' ? distanceToButton(targetAfter, res.path) : 0.0;
          let targetOut = !targetAfter || targetAfter.status === 'OUT' ? 1 : 0;

          const wl = countWeLie(res.finalStones, team);
          const score = targetDist - (targetOut ? 3.0 : 0.0) - 2.0 * wl + (thrown.status === 'OUT' ? 1.0 : 0.0);

          if (isFinite(score) && score < bestScore) {
            bestScore = score;
            bestAngle = angle;
            bestWeight = weight;
            bestSpin = spin;
          }
        }
      }
    }

    // Refinement pass
    const refWeights = [bestWeight - 0.2, bestWeight, bestWeight + 0.2];
    const refAngles = [bestAngle - 0.01, bestAngle, bestAngle + 0.01];

    for (const weight of refWeights) {
      for (const angle of refAngles) {
        const spec = { team: team, angle: angle, weight: weight, spin: bestSpin, gateSetting: -1 };
        const res = simulateThrow(state, spec);
        const thrown = res.thrownStone;
        if (!thrown || (thrown.status === 'OUT' && thrown.x < 1.0)) continue;

        let targetAfter = target ? res.finalStones.find(s => s.id === target.id) : null;
        let targetDist = targetAfter && targetAfter.status !== 'OUT' ? distanceToButton(targetAfter, res.path) : 0.0;
        let targetOut = !targetAfter || targetAfter.status === 'OUT' ? 1 : 0;
        const wl = countWeLie(res.finalStones, team);
        const score = targetDist - (targetOut ? 3.0 : 0.0) - 2.0 * wl;

        if (isFinite(score) && score < bestScore) {
          bestScore = score;
          bestAngle = angle;
          bestWeight = weight;
        }
      }
    }

    return {
      type: "TAKEOUT",
      throwSpec: {
        team: team,
        angle: bestAngle,
        weight: bestWeight,
        spin: bestSpin,
        gateSetting: -1
      },
      gateSetting: -1
    };
  }

  function evaluatePlan(state, plan) {
    const simulateThrow = window.SLUICE.physics && window.SLUICE.physics.simulateThrow;
    const defaultRes = { path: [], finalStones: [], thrownStone: { status: 'OUT', x: 0, y: 0 } };
    const res = simulateThrow ? simulateThrow(state, plan.throwSpec) : defaultRes;

    const thrown = res.thrownStone || defaultRes.thrownStone;
    const path = res.path || [];
    
    const distM = distanceToButton(thrown, path);
    const cmFromButton = Math.round(isFinite(distM) ? distM * 100 : 0);
    const weLie = countWeLie(res.finalStones, plan.throwSpec.team);

    const safeCm = isFinite(cmFromButton) ? cmFromButton : 0;
    const safeWeLie = isFinite(weLie) ? weLie : 0;

    // 11x11 reliability grid
    let reliable = 0;
    const centerAngle = plan.throwSpec.angle;
    const centerWeight = plan.throwSpec.weight;
    const angleDeltaRange = 0.0104719; // 0.6 degrees in radians

    if (simulateThrow) {
      for (let i = 0; i < 11; i++) {
        const gridAngle = centerAngle + (i - 5) * (angleDeltaRange / 5);
        for (let j = 0; j < 11; j++) {
          const gridWeight = centerWeight * (0.97 + (j / 10) * 0.06);
          const gridSpec = {
            ...plan.throwSpec,
            angle: gridAngle,
            weight: gridWeight
          };
          const gridRes = simulateThrow(state, gridSpec);
          const gridWl = countWeLie(gridRes.finalStones, plan.throwSpec.team);
          if (gridWl >= 1) {
            reliable++;
          }
        }
      }
    } else {
      reliable = 121;
    }

    const safeReliable = isFinite(reliable) ? reliable : 0;

    return {
      ...plan,
      cmFromButton: safeCm,
      weLie: safeWeLie,
      reliable: safeReliable,
      path: path
    };
  }

  function forecastForAim(state, team, aim) {
    const activeGate = (state && state.gateState && state.gateState.activeGate !== undefined && state.gateState.activeGate !== -1) ? state.gateState.activeGate : 1;
    const spin = aim.turn !== undefined ? aim.turn : 1;

    const plan1 = {
      type: "DRAW",
      throwSpec: {
        team: team,
        angle: aim.angle,
        weight: aim.weight,
        spin: spin,
        gateSetting: activeGate
      },
      gateSetting: activeGate
    };

    const plan2 = {
      type: "TAKEOUT",
      throwSpec: {
        team: team,
        angle: aim.angle,
        weight: aim.weight,
        spin: spin,
        gateSetting: -1
      },
      gateSetting: -1
    };

    return [
      evaluatePlan(state, plan1),
      evaluatePlan(state, plan2)
    ];
  }

  function computeYourCall(state, team) {
    const pDraw = planDraw(state, team);
    const pTakeout = planTakeout(state, team);
    return [
      evaluatePlan(state, pDraw),
      evaluatePlan(state, pTakeout)
    ];
  }

  window.SLUICE.forecast = {
    countWeLie: countWeLie,
    planDraw: planDraw,
    planTakeout: planTakeout,
    evaluatePlan: evaluatePlan,
    forecastForAim: forecastForAim,
    computeYourCall: computeYourCall
  };
})();
