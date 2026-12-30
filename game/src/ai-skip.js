window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  // Return clamped skip object for state
  function skipForState(state) {
    const skips = window.SLUICE.config && window.SLUICE.config.SKIPS;
    if (!skips || skips.length === 0) {
      return { id: "skip-0", name: "Barnaby Finch", title: "Apprentice Lock-Keeper", skill: 0.35, rinkIndex: 0 };
    }
    const idx = state && state.skipIndex !== undefined ? state.skipIndex : 0;
    const clamped = Math.max(0, Math.min(skips.length - 1, idx));
    return skips[clamped];
  }

  // Search simple guard shot
  function planGuard(state, team, rng) {
    const activeGate = (state && state.gateState && state.gateState.activeGate !== undefined && state.gateState.activeGate !== -1) ? state.gateState.activeGate : 1;
    const simulateThrow = window.SLUICE.physics && window.SLUICE.physics.simulateThrow;
    const defaultSpec = { team: team, angle: 0.0, weight: 3.42, spin: 1, gateSetting: activeGate };

    if (!simulateThrow) {
      return { type: "GUARD", throwSpec: defaultSpec, gateSetting: activeGate };
    }

    const targetX = 19.5;
    const targetY = (rng() - 0.5) * 0.8;
    const baseAngle = Math.atan2(targetY, targetX - 1.0);
    const baseWeight = 3.42;

    const weights = [3.35, 3.42, 3.50];
    const angles = [baseAngle - 0.02, baseAngle, baseAngle + 0.02];

    let bestScore = Infinity;
    let bestAngle = baseAngle;
    let bestWeight = baseWeight;

    for (const weight of weights) {
      for (const angle of angles) {
        const spec = { team: team, angle: angle, weight: weight, spin: 1, gateSetting: activeGate };
        const res = simulateThrow(state, spec);
        const thrown = res.thrownStone;
        if (thrown.status === 'OUT' || thrown.x < 17.0 || thrown.x >= 21.15) continue;
        if (window.SLUICE.rules.isInHouse && window.SLUICE.rules.isInHouse(thrown)) continue;

        const distToGuardTarget = Math.sqrt(Math.pow(thrown.x - targetX, 2) + Math.pow(thrown.y - targetY, 2));
        const score = distToGuardTarget;

        if (score < bestScore) {
          bestScore = score;
          bestAngle = angle;
          bestWeight = weight;
        }
      }
    }

    if (bestScore === Infinity) {
      const drawPlan = window.SLUICE.forecast.planDraw(state, team);
      return { type: "GUARD", throwSpec: drawPlan.throwSpec, gateSetting: activeGate };
    }

    return {
      type: "GUARD",
      throwSpec: { team: team, angle: bestAngle, weight: bestWeight, spin: 1, gateSetting: activeGate },
      gateSetting: activeGate
    };
  }

  // Rival skip AI decision logic
  function choosePlan(state, skip) {
    const team = 1; // Rival is team 1 (YELLOW)
    const skill = skip && skip.skill !== undefined ? skip.skill : 0.5;

    // Seeded RNG
    const redThrown = state && state.stonesThrown && state.stonesThrown[0] !== undefined ? state.stonesThrown[0] : 0;
    const yellowThrown = state && state.stonesThrown && state.stonesThrown[1] !== undefined ? state.stonesThrown[1] : 0;
    const totalThrown = redThrown + yellowThrown;
    const seedVal = (state && state.seed !== undefined ? state.seed : 1337) ^ ((state && state.end !== undefined ? state.end : 1) * 73856093) ^ (totalThrown * 19349663);
    const rng = window.SLUICE.config.createRng(seedVal);

    // Read board
    const playerLies = window.SLUICE.forecast && window.SLUICE.forecast.countWeLie ? window.SLUICE.forecast.countWeLie(state.stones, 0) : 0;
    const rivalLies = window.SLUICE.forecast && window.SLUICE.forecast.countWeLie ? window.SLUICE.forecast.countWeLie(state.stones, 1) : 0;
    const oppClosest = window.SLUICE.rules && window.SLUICE.rules.closestStone ? window.SLUICE.rules.closestStone(state.stones, 0) : null;
    const oppClosestDist = oppClosest ? window.SLUICE.rules.distanceToButton(oppClosest) : Infinity;
    const stonesLeft = window.SLUICE.rules && window.SLUICE.rules.stonesLeftThisEnd ? window.SLUICE.rules.stonesLeftThisEnd(state, 1) : 8;
    const isLateInEnd = stonesLeft <= 2;
    const isEarlyInEnd = stonesLeft >= 5;

    const endNum = state && state.end !== undefined ? state.end : 1;
    const hasHammer = state && state.hammer === 1;

    let redMatchScore = 0;
    let yellowMatchScore = 0;
    if (state && Array.isArray(state.scores)) {
      for (const s of state.scores) {
        if (Array.isArray(s)) {
          redMatchScore += (s[0] || 0);
          yellowMatchScore += (s[1] || 0);
        }
      }
    }
    const isBehindLate = endNum >= 7 && !hasHammer && yellowMatchScore < redMatchScore;

    let plan;
    let calledShot = "DRAW";
    let planType = "DRAW";

    if (isBehindLate) {
      plan = window.SLUICE.forecast.planDraw(state, team);
      calledShot = "DRAW";
      planType = "DRAW";
    } else if (playerLies >= 2 || (playerLies === 1 && oppClosestDist <= 0.5 && isLateInEnd)) {
      plan = window.SLUICE.forecast.planTakeout(state, team);
      calledShot = "TAKEOUT";
      planType = "TAKEOUT";
    } else if (hasHammer && stonesLeft === 1) {
      if (playerLies >= 2) {
        plan = window.SLUICE.forecast.planTakeout(state, team);
        calledShot = "TAKEOUT";
        planType = "TAKEOUT";
      } else {
        plan = window.SLUICE.forecast.planDraw(state, team);
        calledShot = "DRAW";
        planType = "DRAW";
      }
    } else if (rivalLies === 1 && isEarlyInEnd && rng() < 0.65) {
      plan = planGuard(state, team, rng);
      calledShot = "GUARD";
      planType = "GUARD";
    } else {
      if (oppClosestDist < 1.2 && rng() < 0.5) {
        plan = window.SLUICE.forecast.planTakeout(state, team);
        calledShot = "TAKEOUT";
        planType = "TAKEOUT";
      } else {
        plan = window.SLUICE.forecast.planDraw(state, team);
        calledShot = "DRAW";
        planType = "DRAW";
      }
    }

    // Add execution error scaled by (1 - skill)
    const errorScale = 1.0 - skill;
    const maxAngleError = 1.2 * (Math.PI / 180); // +/- 1.2 degrees
    const angleError = (rng() - 0.5) * 2 * errorScale * maxAngleError;
    const maxWeightError = 0.025; // +/- 2.5%
    const weightErrorMult = 1.0 + (rng() - 0.5) * 2 * errorScale * maxWeightError;

    const activeGate = state && state.gateState && state.gateState.activeGate !== undefined ? state.gateState.activeGate : 1;
    const planGate = plan.gateSetting !== undefined ? plan.gateSetting : activeGate;

    // Gate decision & overrides (weaker skips sometimes forget)
    const overridesLeft = state && state.gateState && state.gateState.overridesLeft && state.gateState.overridesLeft[1] > 0;
    const wantOverride = planGate !== activeGate && overridesLeft;
    const rememberOverride = rng() < (0.2 + 0.8 * skill);
    const useOverride = wantOverride && rememberOverride;

    const chosenGate = useOverride ? planGate : activeGate;
    const gateDecision = {
      useOverride: useOverride,
      gate: chosenGate
    };

    const throwSpec = {
      team: team,
      angle: plan.throwSpec.angle + angleError,
      weight: plan.throwSpec.weight * weightErrorMult,
      spin: plan.throwSpec.spin !== undefined ? plan.throwSpec.spin : 1,
      gateSetting: chosenGate
    };

    return {
      throwSpec: throwSpec,
      gateDecision: gateDecision,
      calledShot: calledShot,
      planType: planType
    };
  }

  window.SLUICE.aiSkip = {
    skipForState: skipForState,
    choosePlan: choosePlan
  };
})();
