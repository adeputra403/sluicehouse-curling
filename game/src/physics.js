window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  function stoneSpeed(stone) {
    const vx = stone.vx || 0;
    const vy = stone.vy || 0;
    return Math.sqrt(vx * vx + vy * vy);
  }

  function allStonesSettled(stones) {
    if (!stones || stones.length === 0) return true;
    return stones.every(s => s.status === 'REST' || s.status === 'OUT' || s.status === 'STAGED' || stoneSpeed(s) < 0.02);
  }

  function stepStone(stone, dt, env) {
    if (stone.status === 'REST' || stone.status === 'OUT' || stone.status === 'STAGED') {
      return;
    }

    const v = stoneSpeed(stone);
    if (v < 0.02) {
      stone.vx = 0;
      stone.vy = 0;
      stone.status = 'REST';
      return;
    }

    const dirX = stone.vx / v;
    const dirY = stone.vy / v;

    const constants = (window.SLUICE.config && window.SLUICE.config.constants) || {
      FRICTION_DECEL: 0.30,
      SWEEP_FRICTION_MULTIPLIER: 0.88,
      SWEEP_CURRENT_MULTIPLIER: 0.60,
      CURL_FACTOR: 0.02
    };

    // 1. Ice friction deceleration
    let frictionDecel = constants.FRICTION_DECEL !== undefined ? constants.FRICTION_DECEL : 0.30;
    if (env && env.sweeping) {
      frictionDecel *= (constants.SWEEP_FRICTION_MULTIPLIER !== undefined ? constants.SWEEP_FRICTION_MULTIPLIER : 0.88);
    }
    const fax = -dirX * frictionDecel;
    const fay = -dirY * frictionDecel;

    // 2. Current acceleration
    let currentAccel = { ax: 0, ay: 0 };
    if (window.SLUICE.sluiceGates && typeof window.SLUICE.sluiceGates.getCurrentAccel === 'function') {
      const activeGate = env && env.activeGate !== undefined ? env.activeGate : 1;
      currentAccel = window.SLUICE.sluiceGates.getCurrentAccel(stone.x, stone.y, activeGate);
    }
    const currentMult = env && env.sweeping ? (constants.SWEEP_CURRENT_MULTIPLIER !== undefined ? constants.SWEEP_CURRENT_MULTIPLIER : 0.60) : 1.0;
    const cax = currentAccel.ax * currentMult;
    const cay = currentAccel.ay * currentMult;

    // 3. Curl lateral acceleration
    let curlAx = 0;
    let curlAy = 0;
    if (stone.spin && stone.spin !== 0) {
      const curlFactor = constants.CURL_FACTOR !== undefined ? constants.CURL_FACTOR : 0.02;
      const curlMult = env && env.sweeping ? 0.60 : 1.0;
      // Magnitude growing as stone slows (tuned for draw to curl ~0.8-1.2m total)
      const curlMag = curlFactor * (3.5 / Math.max(v, 0.2)) * curlMult;
      // Perpendicular to velocity (clockwise 90 deg for right/south relative to motion)
      const perpX = -dirY;
      const perpY = dirX;
      curlAx = perpX * stone.spin * curlMag;
      curlAy = perpY * stone.spin * curlMag;
    }

    const ax = fax + cax + curlAx;
    const ay = fay + cay + curlAy;

    stone.vx += ax * dt;
    stone.vy += ay * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;

    if (stoneSpeed(stone) < 0.02) {
      stone.vx = 0;
      stone.vy = 0;
      stone.status = 'REST';
    }
  }

  function resolveCollisions(stones) {
    if (!stones || stones.length < 2) return [];
    const events = [];
    const radius = (window.SLUICE.config && window.SLUICE.config.constants && window.SLUICE.config.constants.STONE_RADIUS) || 0.145;
    const restitution = (window.SLUICE.config && window.SLUICE.config.constants && window.SLUICE.config.constants.RESTITUTION) !== undefined ? window.SLUICE.config.constants.RESTITUTION : 0.95;
    const minDist = radius * 2;

    for (let i = 0; i < stones.length; i++) {
      const s1 = stones[i];
      if (s1.status === 'OUT' || s1.status === 'STAGED') continue;

      for (let j = i + 1; j < stones.length; j++) {
        const s2 = stones[j];
        if (s2.status === 'OUT' || s2.status === 'STAGED') continue;

        if (s1.status !== 'MOVING' && s2.status !== 'MOVING') continue;

        const dx = s2.x - s1.x;
        if (Math.abs(dx) > minDist) continue;
        const dy = s2.y - s1.y;
        if (Math.abs(dy) > minDist) continue;

        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < minDist && dist > 0) {
          const overlap = minDist - dist;
          const nx = dx / dist;
          const ny = dy / dist;

          // Positional separation (equal mass -> split overlap)
          const sep1 = overlap / 2;
          const sep2 = overlap / 2;
          s1.x -= nx * sep1;
          s1.y -= ny * sep1;
          s2.x += nx * sep2;
          s2.y += ny * sep2;

          // Relative velocity
          const rvx = s2.vx - s1.vx;
          const rvy = s2.vy - s1.vy;
          const vn = rvx * nx + rvy * ny;

          if (vn < 0) {
            const impact = -vn;
            const impulse = -(1 + restitution) * vn / 2;

            s1.vx -= impulse * nx;
            s1.vy -= impulse * ny;
            s2.vx += impulse * nx;
            s2.vy += impulse * ny;

            if (s1.status === 'REST') s1.status = 'MOVING';
            if (s2.status === 'REST') s2.status = 'MOVING';

            // Spin transfer
            if (s1.spin !== s2.spin) {
              const avgSpin = Math.round((s1.spin + s2.spin) / 2);
              s1.spin = avgSpin;
              s2.spin = avgSpin;
            }

            if (s1.touchedStone !== undefined) s1.touchedStone = true;
            if (s2.touchedStone !== undefined) s2.touchedStone = true;

            events.push({
              x: (s1.x + s2.x) / 2,
              y: (s1.y + s2.y) / 2,
              impact: impact
            });
          }
        } else if (dist === 0) {
          s1.x -= 0.001;
          events.push({ x: s1.x, y: s1.y, impact: 1.0 });
        }
      }
    }
    return events;
  }

  function checkStonesStatus(stones) {
    if (!stones) return;
    const halfWidth = 2.375;
    const stoneRadius = 0.145;
    const backX = 25.2;

    for (let stone of stones) {
      if (stone.status === 'OUT') continue;
      if (Math.abs(stone.y) > halfWidth + stoneRadius || stone.x > backX + stoneRadius || stone.x < -0.5) {
        stone.status = 'OUT';
        stone.vx = 0;
        stone.vy = 0;
      } else if (stone.status === 'MOVING') {
        if (stoneSpeed(stone) < 0.02) {
          stone.vx = 0;
          stone.vy = 0;
          stone.status = 'REST';
        }
      }
    }
  }

  function simulateThrow(state, throwSpec) {
    const stones = [];
    if (state && state.stones) {
      for (let s of state.stones) {
        if (s.status !== 'OUT') {
          stones.push({
            id: s.id,
            team: s.team,
            x: s.x,
            y: s.y,
            vx: s.vx || 0,
            vy: s.vy || 0,
            spin: s.spin || 0,
            status: s.status
          });
        }
      }
    }

    const nextId = stones.length > 0 ? Math.max(...stones.map(s => s.id)) + 1 : 0;
    const vx = throwSpec.weight * Math.cos(throwSpec.angle);
    const vy = throwSpec.weight * Math.sin(throwSpec.angle);

    const thrown = {
      id: nextId,
      team: throwSpec.team,
      x: 1.0,
      y: 0.0,
      vx: vx,
      vy: vy,
      spin: throwSpec.spin !== undefined ? throwSpec.spin : 1,
      status: 'MOVING',
      touchedStone: false
    };

    stones.push(thrown);

    const env = {
      activeGate: throwSpec.gateSetting !== undefined ? throwSpec.gateSetting : 1,
      sweeping: false
    };

    const path = [];
    const dt = 1 / 60;
    const maxSteps = 40 * 60;
    let stepCount = 0;

    while (stepCount < maxSteps) {
      if (stepCount % 2 === 0) {
        path.push({ x: thrown.x, y: thrown.y });
      }

      for (let s of stones) {
        if (s.status === 'MOVING') {
          stepStone(s, dt, env);
        }
      }

      resolveCollisions(stones);
      checkStonesStatus(stones);

      if (allStonesSettled(stones)) {
        break;
      }

      stepCount++;
    }

    const hogX = 17.0;
    if (thrown.status === 'REST' && thrown.x < hogX && !thrown.touchedStone) {
      thrown.status = 'OUT';
    }

    const finalStones = stones.map(s => ({
      id: s.id,
      team: s.team,
      x: s.x,
      y: s.y,
      vx: s.vx,
      vy: s.vy,
      spin: s.spin,
      status: s.status === 'REST' && s.id === thrown.id && s.x < hogX && !thrown.touchedStone ? 'OUT' : s.status
    }));

    const finalThrownStone = {
      id: thrown.id,
      team: thrown.team,
      x: thrown.x,
      y: thrown.y,
      status: thrown.status === 'REST' && thrown.x < hogX && !thrown.touchedStone ? 'OUT' : thrown.status,
      touchedStone: thrown.touchedStone
    };

    return {
      path: path,
      finalStones: finalStones,
      thrownStone: finalThrownStone
    };
  }

  window.SLUICE.physics = {
    stoneSpeed: stoneSpeed,
    allStonesSettled: allStonesSettled,
    stepStone: stepStone,
    resolveCollisions: resolveCollisions,
    checkStonesStatus: checkStonesStatus,
    simulateThrow: simulateThrow
  };
})();
