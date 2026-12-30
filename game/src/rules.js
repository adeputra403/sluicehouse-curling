window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  // Compute distance from stone to house button (23.0, 0.0)
  function distanceToButton(stone) {
    if (!stone || stone.status === 'OUT') return Infinity;
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const buttonX = constants ? constants.BUTTON_X : 23.0;
    const buttonY = 0.0;
    const dx = stone.x - buttonX;
    const dy = stone.y - buttonY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Check if stone is in house (distance <= outer radius + stone radius, status not OUT)
  function isInHouse(stone) {
    if (!stone || stone.status === 'OUT') return false;
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const outerRadius = constants ? constants.HOUSE_OUTER_RADIUS : 1.83;
    const stoneRadius = constants ? constants.STONE_RADIUS : 0.145;
    const maxDist = outerRadius + stoneRadius;
    return distanceToButton(stone) <= maxDist;
  }

  // Find closest in-house stone to button for team (or either team if team omitted)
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

  // Calculate score for completed end
  function calculateScore(stones, hammer) {
    const closestAll = closestStone(stones);
    if (!closestAll) {
      return { scoringTeam: -1, points: 0, blankEnd: true, steal: false };
    }
    const scoringTeam = closestAll.team;
    const oppTeam = 1 - scoringTeam;
    const oppClosest = closestStone(stones, oppTeam);
    const oppDist = oppClosest ? distanceToButton(oppClosest) : Infinity;

    let points = 0;
    for (const stone of stones) {
      if (!stone || stone.status === 'OUT') continue;
      if (stone.team === scoringTeam && isInHouse(stone)) {
        if (distanceToButton(stone) < oppDist) {
          points++;
        }
      }
    }

    if (points === 0) {
      return { scoringTeam: -1, points: 0, blankEnd: true, steal: false };
    }

    const steal = (scoringTeam !== hammer);
    return { scoringTeam, points, blankEnd: false, steal };
  }

  // Determine hammer for next end
  function nextHammer(scoringTeam, hammer) {
    if (scoringTeam === -1) {
      return hammer; // blank end keeps hammer
    }
    return 1 - scoringTeam; // non-scoring team gets hammer
  }

  // Check if stone is a Free Guard Zone guard
  function isFreeGuardZoneStone(stone) {
    if (!stone || stone.status !== 'REST') return false;
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const hogX = constants ? constants.HOG_X : 17.0;
    const buttonX = constants ? constants.BUTTON_X : 23.0;
    const outerRadius = constants ? constants.HOUSE_OUTER_RADIUS : 1.83;
    const houseFront = buttonX - outerRadius;

    if (stone.x <= hogX || stone.x >= houseFront) return false;
    if (stone.x >= buttonX) return false;
    if (isInHouse(stone)) return false;
    return true;
  }

  // Check five-rock Free Guard Zone rule violation
  function checkFreeGuardZone(beforeStones, afterStones, thrownStoneId, totalThrownBefore) {
    if (totalThrownBefore >= 5) {
      return { violated: false, restoredStones: afterStones };
    }
    if (!beforeStones || !afterStones) {
      return { violated: false, restoredStones: afterStones };
    }

    const thrownStoneBefore = beforeStones.find(s => s.id === thrownStoneId);
    const thrownStoneAfter = afterStones.find(s => s.id === thrownStoneId);
    const thrownTeam = thrownStoneBefore ? thrownStoneBefore.team : (thrownStoneAfter ? thrownStoneAfter.team : -1);
    if (thrownTeam === -1) {
      return { violated: false, restoredStones: afterStones };
    }

    const oppTeam = 1 - thrownTeam;
    const opponentGuardsBefore = beforeStones.filter(s => s.team === oppTeam && isFreeGuardZoneStone(s));
    if (opponentGuardsBefore.length === 0) {
      return { violated: false, restoredStones: afterStones };
    }

    let violated = false;
    const restoredStones = JSON.parse(JSON.stringify(afterStones));

    for (const guardBefore of opponentGuardsBefore) {
      const guardAfter = restoredStones.find(s => s.id === guardBefore.id);
      if (!guardAfter || guardAfter.status === 'OUT') {
        violated = true;
        if (guardAfter) {
          Object.assign(guardAfter, JSON.parse(JSON.stringify(guardBefore)));
        } else {
          restoredStones.push(JSON.parse(JSON.stringify(guardBefore)));
        }
      }
    }

    if (violated) {
      const thrownAfter = restoredStones.find(s => s.id === thrownStoneId);
      if (thrownAfter) {
        thrownAfter.status = 'OUT';
        thrownAfter.vx = 0;
        thrownAfter.vy = 0;
      }
    }

    return { violated, restoredStones };
  }

  // Apply hog line rule if stone rests before hog line without touching another stone
  function applyHogLineRule(stones, thrownStoneId, touchedStone) {
    if (!stones || !Array.isArray(stones)) return stones;
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const hogX = constants ? constants.HOG_X : 17.0;

    const thrown = stones.find(s => s.id === thrownStoneId);
    if (thrown && thrown.status === 'REST' && thrown.x < hogX && !touchedStone) {
      thrown.status = 'OUT';
      thrown.vx = 0;
      thrown.vy = 0;
    }
    return stones;
  }

  // Determine match winner from end scores
  function determineMatchWinner(scores) {
    if (!scores || !Array.isArray(scores) || scores.length < 8) {
      return { finished: false, winner: -1, totals: [0, 0] };
    }
    let redTotal = 0;
    let yellowTotal = 0;
    for (const endScore of scores) {
      if (Array.isArray(endScore) && endScore.length >= 2) {
        redTotal += (endScore[0] || 0);
        yellowTotal += (endScore[1] || 0);
      }
    }
    const totals = [redTotal, yellowTotal];
    let winner = -1;
    if (redTotal > yellowTotal) winner = 0;
    else if (yellowTotal > redTotal) winner = 1;
    else winner = -1;

    return { finished: true, winner, totals };
  }

  // Calculate stones left for team this end
  function stonesLeftThisEnd(state, team) {
    if (!state || !state.stonesThrown || state.stonesThrown[team] === undefined) {
      return 8;
    }
    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const maxStones = constants ? constants.STONES_PER_TEAM : 8;
    return Math.max(0, maxStones - state.stonesThrown[team]);
  }

  window.SLUICE.rules = {
    distanceToButton: distanceToButton,
    isInHouse: isInHouse,
    closestStone: closestStone,
    calculateScore: calculateScore,
    nextHammer: nextHammer,
    isFreeGuardZoneStone: isFreeGuardZoneStone,
    checkFreeGuardZone: checkFreeGuardZone,
    applyHogLineRule: applyHogLineRule,
    determineMatchWinner: determineMatchWinner,
    stonesLeftThisEnd: stonesLeftThisEnd
  };
})();
