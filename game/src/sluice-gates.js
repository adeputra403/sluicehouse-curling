window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  // Return gate name string or "SHUT" for -1
  function gateName(gateIndex) {
    if (gateIndex === -1) return "SHUT";
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const names = constants && constants.GATE_NAMES ? constants.GATE_NAMES : ["NORTH", "MID", "SOUTH"];
    return names[gateIndex] || "UNKNOWN";
  }

  // Get yMin, yMax, yCenter for a gate index from config constants
  function bandRange(gateIndex) {
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const bands = constants && constants.GATE_BANDS;
    if (bands && bands[gateIndex]) {
      const b = bands[gateIndex];
      const yCenter = (b.minY + b.maxY) / 2;
      return { yMin: b.minY, yMax: b.maxY, yCenter: yCenter };
    }
    const defaults = [
      { minY: -2.375, maxY: -0.8 },
      { minY: -0.8, maxY: 0.8 },
      { minY: 0.8, maxY: 2.375 }
    ];
    const b = defaults[gateIndex] || { minY: -2.375, maxY: 2.375 };
    const yCenter = (b.minY + b.maxY) / 2;
    return { yMin: b.minY, yMax: b.maxY, yCenter: yCenter };
  }

  // Determine which band index 0 (North), 1 (Mid), or 2 (South) a y coordinate falls into
  function getBandForY(y) {
    if (y < -0.8) return 0;
    if (y > 0.8) return 2;
    return 1;
  }

  // Check if position (x, y) is inside the active gate's current zone [13.0, 25.5] and band
  function isInCurrent(x, y, activeGate) {
    if (activeGate < 0 || activeGate > 2) return false;
    if (x < 13.0 || x > 25.5) return false;
    const band = bandRange(activeGate);
    return y >= band.yMin && y <= band.yMax;
  }

  // Calculate current acceleration vector.
  // Resting stones are never drifted — physics.js ensures this is only applied to moving stones.
  function getCurrentAccel(x, y, activeGate) {
    if (!isInCurrent(x, y, activeGate)) {
      return { ax: 0.0, ay: 0.0 };
    }
    const band = bandRange(activeGate);
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const ax = (constants && constants.CURRENT_ACCEL !== undefined) ? constants.CURRENT_ACCEL : 0.04;
    const ay = (band.yCenter - y) * 0.03;
    return { ax: ax, ay: ay };
  }

  // Decrement spill clock; rotate active gate when reaching 0. Works even if overridden to -1.
  function advanceSpillClock(gateState) {
    if (!gateState) return false;
    gateState.spillCountdown = (gateState.spillCountdown !== undefined ? gateState.spillCountdown : 3) - 1;
    if (gateState.spillCountdown <= 0) {
      gateState.rotation = ((gateState.rotation !== undefined ? gateState.rotation : 1) + 1) % 3;
      gateState.activeGate = gateState.rotation;
      gateState.spillCountdown = 3;
      return true;
    }
    return false;
  }

  // Apply team gate override if overrides remain and newGate differs from activeGate
  function applyOverride(gateState, team, newGate) {
    if (!gateState || !gateState.overridesLeft) return false;
    const left = gateState.overridesLeft[team];
    if (left > 0 && newGate !== gateState.activeGate) {
      gateState.activeGate = newGate;
      if (newGate >= 0 && newGate <= 2) {
        gateState.rotation = newGate;
      }
      gateState.overridesLeft[team]--;
      return true;
    }
    return false;
  }

  // Reset gate state for a new end (overrides [2,2], countdown 3, rotating start gate by end)
  function resetGateStateForEnd(gateState, endNumber) {
    if (!gateState) return;
    gateState.overridesLeft = [2, 2];
    gateState.spillCountdown = 3;
    const startGate = (endNumber !== undefined ? endNumber : 1) % 3;
    gateState.activeGate = startGate;
    gateState.rotation = startGate;
  }

  window.SLUICE.sluiceGates = {
    gateName: gateName,
    bandRange: bandRange,
    getBandForY: getBandForY,
    isInCurrent: isInCurrent,
    getCurrentAccel: getCurrentAccel,
    advanceSpillClock: advanceSpillClock,
    applyOverride: applyOverride,
    resetGateStateForEnd: resetGateStateForEnd
  };
})();
