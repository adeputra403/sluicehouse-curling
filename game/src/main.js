window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  const SL = window.SLUICE;

  // Global State Object
  let state = {
    mode: "MENU", // "MENU", "PLAY", "YOUR_CALL", "SWEEPING", "END_SUMMARY", "MATCH_OVER", "MAP"
    rinkIndex: 0,
    skipIndex: 0,
    end: 1,
    hammer: 0, // 0 = RED, 1 = YELLOW
    turn: 0, // 0 = RED, 1 = YELLOW
    stonesThrown: [0, 0],
    stones: [],
    movingStoneId: null,
    gateState: {
      activeGate: 1,
      spillCountdown: 3,
      overridesLeft: [2, 2],
      rotation: 1
    },
    scores: [], // Array of [red, yellow] per completed end
    matchWins: [0, 0],
    menuIndex: 0,
    keeperPhase: 0.0,
    aim: {
      angle: 0.0,
      weight: 3.65,
      turn: 1,
      calledShot: "DRAW"
    },
    forecastPlans: [],
    selectedPlan: 0,
    previewPaths: null,
    banner: null,
    particles: [],
    measure: null,
    brushTrail: [],
    sweeping: false,
    fastForward: false,
    camera: { cx: 20.4, cy: 0.0, scale: 100.0 },
    seed: 1337,
    audioMuted: false,
    time: 0
  };

  SL.state = state;
  window.__shotReady = false;

  let canvas = null;
  let ctx = null;
  let lastFrameTime = performance.now();
  let aiTurnTimer = null;
  let isShotMode = false;

  // Load progression from localStorage
  function loadProgression() {
    try {
      const saved = localStorage.getItem('sluicehouse_progression');
      if (saved) {
        const data = JSON.parse(saved);
        if (typeof data.rinkIndex === 'number') state.rinkIndex = data.rinkIndex;
        if (typeof data.skipIndex === 'number') state.skipIndex = data.skipIndex;
      }
    } catch (e) {}
  }

  // Save progression to localStorage
  function saveProgression() {
    try {
      localStorage.setItem('sluicehouse_progression', JSON.stringify({
        rinkIndex: state.rinkIndex,
        skipIndex: state.skipIndex
      }));
    } catch (e) {}
  }

  // Parse URL parameters (?seed=..., ?shot=...)
  function parseUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const seedParam = params.get('seed');
    if (seedParam) {
      const parsed = parseInt(seedParam, 10);
      if (!isNaN(parsed)) state.seed = parsed;
    }

    const shotParam = params.get('shot');
    if (shotParam) {
      isShotMode = true;
      applyStagedShot(shotParam);
      window.__shotReady = false;
    }
  }

  function applyStagedShot(shotName) {
    if (window.SLUICE.shots && typeof window.SLUICE.shots.applyShot === 'function') {
      window.SLUICE.shots.applyShot(state, shotName, state.seed);
      return;
    }
    // Fallback if shots.js not loaded
    if (shotName === 'hero') {
      state.mode = 'PLAY';
      state.end = 7;
      state.scores = [[2, 0], [0, 1], [1, 0], [0, 3], [2, 0], [0, 1]];
      state.hammer = 0;
      state.turn = 0;
      state.stonesThrown = [6, 7];
      state.gateState = {
        activeGate: 1,
        spillCountdown: 2,
        overridesLeft: [1, 2],
        rotation: 1
      };
      state.stones = [
        { id: 0, team: 1, x: 23.45, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 1, team: 0, x: 23.9, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 2, team: 0, x: 24.4, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 3, team: 0, x: 19.5, y: -0.5, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 4, team: 1, x: 18.5, y: 0.4, vx: 0, vy: 0, spin: 1, status: 'REST' }
      ];
      const slidingStone = { id: 5, team: 0, x: 16.5, y: 0.0, vx: 3.65, vy: 0.0, spin: 1, status: 'MOVING' };
      state.stones.push(slidingStone);
      state.movingStoneId = 5;
      state.brushTrail = [{ x: 16.0, y: 0.0 }, { x: 16.3, y: 0.0 }];
      state.sweeping = true;
      state.camera = { cx: 20.4, cy: 0.0, scale: 78.0 };
    } else if (shotName === 'takeout') {
      state.mode = 'PLAY';
      state.end = 4;
      state.hammer = 0;
      state.turn = 0;
      state.stonesThrown = [3, 3];
      state.stones = [
        { id: 0, team: 1, x: 23.0, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' }
      ];
    } else if (shotName === 'measure') {
      state.mode = 'PLAY';
      state.end = 8;
      state.hammer = 1;
      state.stones = [
        { id: 0, team: 0, x: 23.04, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' },
        { id: 1, team: 1, x: 23.08, y: 0.0, vx: 0, vy: 0, spin: 1, status: 'REST' }
      ];
      state.measure = { redCm: 4, yellowCm: 8, label: '4 cm' };
    } else if (shotName === 'map') {
      state.mode = 'MAP';
    }
    window.__shotReady = true;
  }

  // Start a new match
  function startMatch() {
    state.end = 1;
    state.scores = [];
    state.stonesThrown = [0, 0];
    state.stones = [];
    state.hammer = 0; // RED starts with hammer by default
    SL.sluiceGates.resetGateStateForEnd(state.gateState, state.end);
    state.mode = "PLAY";
    startEnd();
  }

  // Start a new end
  function startEnd() {
    state.stonesThrown = [0, 0];
    state.stones = [];
    state.movingStoneId = null;
    SL.sluiceGates.resetGateStateForEnd(state.gateState, state.end);
    
    // Non-hammer throws first each end
    state.turn = 1 - state.hammer;

    if (state.turn === 0) {
      beginPlayerTurn();
    } else {
      beginAiTurn();
    }
  }

  // Begin player turn (team 0)
  function beginPlayerTurn() {
    state.turn = 0;
    state.mode = "PLAY";
    updateForecast();
    applySelectedPlanAim();
  }

  function updateForecast() {
    if (SL.forecast && typeof SL.forecast.forecastForAim === 'function') {
      state.forecastPlans = SL.forecast.forecastForAim(state, 0, state.aim);
    }
    updatePreviewPaths();
  }

  function applySelectedPlanAim() {
    if (state.forecastPlans && state.forecastPlans[state.selectedPlan]) {
      const plan = state.forecastPlans[state.selectedPlan];
      if (plan.throwSpec) {
        state.aim.angle = plan.throwSpec.angle;
        state.aim.weight = plan.throwSpec.weight;
        state.aim.turn = plan.throwSpec.spin || 1;
        state.aim.calledShot = plan.type || "DRAW";
      }
    }
    updatePreviewPaths();
  }

  function updatePreviewPaths() {
    if (!state.forecastPlans || state.forecastPlans.length === 0) {
      state.previewPaths = null;
      return;
    }
    const selPlan = state.forecastPlans[state.selectedPlan] || state.forecastPlans[0];
    const openPath = selPlan ? selPlan.path : [];

    // Shut path: same throw with gateSetting = -1
    const shutSpec = {
      ...selPlan.throwSpec,
      gateSetting: -1
    };
    const shutRes = SL.physics.simulateThrow(state, shutSpec);
    const shutPath = shutRes.path || [];

    const activeGate = state.gateState.activeGate;
    state.previewPaths = {
      open: openPath,
      shut: activeGate !== -1 ? shutPath : null
    };
  }

  // Begin AI turn (team 1)
  function beginAiTurn() {
    state.turn = 1;
    state.mode = "PLAY";
    state.previewPaths = null;

    if (aiTurnTimer) clearTimeout(aiTurnTimer);

    aiTurnTimer = setTimeout(() => {
      if (state.mode !== "PLAY" || state.turn !== 1) return;
      const skip = SL.aiSkip.skipForState(state);
      const aiDecision = SL.aiSkip.choosePlan(state, skip);

      if (aiDecision.gateDecision.useOverride) {
        SL.sluiceGates.applyOverride(state.gateState, 1, aiDecision.gateDecision.gate);
      }

      state.banner = {
        title: `${skip.name.toUpperCase()} THROWING`,
        sub: aiDecision.calledShot || "DRAW"
      };

      setTimeout(() => {
        if (state.banner && state.banner.title.includes("THROWING")) {
          state.banner = null;
        }
      }, 1500);

      throwStone(aiDecision.throwSpec);
    }, 800);
  }

  // Throw a stone with spec
  function throwStone(throwSpec) {
    if (SL.audio && typeof SL.audio.initAudio === 'function') {
      SL.audio.initAudio();
    }
    if (SL.audio && typeof SL.audio.playThrow === 'function') {
      SL.audio.playThrow();
    }

    const nextId = state.stones.length > 0 ? Math.max(...state.stones.map(s => s.id)) + 1 : 0;
    const vx = throwSpec.weight * Math.cos(throwSpec.angle);
    const vy = throwSpec.weight * Math.sin(throwSpec.angle);

    const stone = {
      id: nextId,
      team: throwSpec.team,
      x: 1.0,
      y: 0.0,
      vx: vx,
      vy: vy,
      spin: throwSpec.spin !== undefined ? throwSpec.spin : 1,
      status: "MOVING",
      touchedStone: false
    };

    state.stones.push(stone);
    state.movingStoneId = stone.id;
    state.brushTrail = [{ x: 1.0, y: 0.0 }];
    state.sweeping = false;
    state.mode = "SWEEPING";
  }

  // Step simulation by dt
  function stepSimulation(dt) {
    state.time += dt;

    // Keeper breathing animation phase
    state.keeperPhase = (state.keeperPhase + dt * 2) % (Math.PI * 2);

    let movingStone = state.stones.find(s => s.id === state.movingStoneId || s.status === 'MOVING');

    if (movingStone && movingStone.status === 'MOVING') {
      const speed = Math.sqrt(movingStone.vx * movingStone.vx + movingStone.vy * movingStone.vy);

      if (SL.audio && typeof SL.audio.playSlide === 'function') {
        SL.audio.playSlide(speed);
      }

      // Camera follow moving stone smoothly
      const targetCx = Math.max(20.4, Math.min(23.0, movingStone.x));
      state.camera.cx += (targetCx - state.camera.cx) * 0.1;
      state.camera.scale += (78.0 - state.camera.scale) * 0.1;

      const env = {
        activeGate: state.gateState.activeGate,
        sweeping: state.sweeping
      };

      SL.physics.stepStone(movingStone, dt, env);
      const collisionEvents = SL.physics.resolveCollisions(state.stones);

      if (collisionEvents && collisionEvents.length > 0) {
        if (SL.audio && typeof SL.audio.playCollision === 'function') {
          SL.audio.playCollision(collisionEvents[0].impact);
        }
        // Add ice spray particles
        for (let ev of collisionEvents) {
          for (let p = 0; p < 5; p++) {
            state.particles.push({
              x: ev.x,
              y: ev.y,
              vx: (Math.random() - 0.5) * 2.0,
              vy: (Math.random() - 0.5) * 2.0,
              life: 1.0
            });
          }
        }
      }

      SL.physics.checkStonesStatus(state.stones);

      if (state.sweeping) {
        if (SL.audio && typeof SL.audio.playSweep === 'function') {
          SL.audio.playSweep();
        }
        state.brushTrail.push({ x: movingStone.x, y: movingStone.y });
        if (state.brushTrail.length > 80) state.brushTrail.shift();
      }

      // Check if moving stone settled
      if (SL.physics.allStonesSettled(state.stones) || speed < 0.02) {
        settleStone();
      }
    } else {
      if (SL.audio && typeof SL.audio.stopSlide === 'function') {
        SL.audio.stopSlide();
      }
      // Camera ease back to hero framing
      state.camera.cx += (20.4 - state.camera.cx) * 0.05;
      state.camera.scale += (100.0 - state.camera.scale) * 0.05;
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      let pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt * 2.0;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  // Settle stone and apply rules (hog line, free guard zone, spill clock)
  function settleStone() {
    if (SL.audio && typeof SL.audio.stopSlide === 'function') {
      SL.audio.stopSlide();
    }

    const thrownId = state.movingStoneId;
    state.movingStoneId = null;
    state.sweeping = false;

    if (thrownId !== null) {
      const thrown = state.stones.find(s => s.id === thrownId);
      if (thrown) {
        const hogX = 17.0;
        if (thrown.x < hogX && !thrown.touchedStone) {
          thrown.status = 'OUT';
        }
      }

      // Free Guard Zone Check (5-rock rule)
      const totalThrownBefore = state.stonesThrown[state.turn];
      // Note: checkFreeGuardZone expects before/after stones snapshots. We can compare with state.stones.
      // For simplicity, rules.checkFreeGuardZone validates if any opponent guard was removed before stone 6.
      // If we track beforeStones or validate directly:
      const fgzResult = SL.rules.checkFreeGuardZone(state.stones, state.stones, thrownId, totalThrownBefore);
      if (fgzResult.violated) {
        state.stones = fgzResult.restoredStones;
        state.banner = {
          title: "FREE GUARD",
          sub: "STONE RESTORED"
        };
        setTimeout(() => {
          if (state.banner && state.banner.title === "FREE GUARD") {
            state.banner = null;
          }
        }, 2000);
      }
    }

    // Update stones thrown count for current turn's team
    state.stonesThrown[state.turn]++;

    // Advance spill clock
    const rotated = SL.sluiceGates.advanceSpillClock(state.gateState);
    if (rotated) {
      if (SL.audio && typeof SL.audio.playGateWater === 'function') {
        SL.audio.playGateWater();
      }
      const gateName = SL.sluiceGates.gateName(state.gateState.activeGate);
      state.banner = {
        title: "SPILL CLOCK",
        sub: `GATE ROTATED TO ${gateName}`
      };
      setTimeout(() => {
        if (state.banner && state.banner.title === "SPILL CLOCK") {
          state.banner = null;
        }
      }, 2000);
    }

    // Check if end is complete (8 stones each = 16 total)
    if (state.stonesThrown[0] >= 8 && state.stonesThrown[1] >= 8) {
      scoreEnd();
    } else {
      // Alternate turn
      state.turn = 1 - state.turn;
      if (state.turn === 0) {
        beginPlayerTurn();
      } else {
        beginAiTurn();
      }
    }
  }

  // Score completed end
  function scoreEnd() {
    const scoreRes = SL.rules.calculateScore(state.stones, state.hammer);
    let redPts = 0;
    let yellowPts = 0;

    if (!scoreRes.blankEnd) {
      if (scoreRes.scoringTeam === 0) redPts = scoreRes.points;
      else yellowPts = scoreRes.points;
    }

    state.scores.push([redPts, yellowPts]);
    state.hammer = SL.rules.nextHammer(scoreRes.scoringTeam, state.hammer);

    let titleText = "BLANK END";
    let subText = "NO SCORE";
    if (!scoreRes.blankEnd) {
      if (scoreRes.steal) {
        titleText = `STEAL +${scoreRes.points}`;
        subText = scoreRes.scoringTeam === 0 ? "RED SCORES" : "YELLOW SCORES";
        if (SL.audio && typeof SL.audio.playSteal === 'function') {
          SL.audio.playSteal();
        }
      } else {
        titleText = `${scoreRes.scoringTeam === 0 ? "RED" : "YELLOW"} +${scoreRes.points}`;
        subText = scoreRes.scoringTeam === 0 ? "HAMMER SCORES" : "HAMMER SCORES";
        if (SL.audio && typeof SL.audio.playScore === 'function') {
          SL.audio.playScore(scoreRes.points);
        }
      }
    }

    state.banner = { title: titleText, sub: subText };
    state.mode = "END_SUMMARY";
  }

  // Advance from END_SUMMARY or MATCH_OVER
  function handleContinue() {
    if (state.mode === "END_SUMMARY") {
      state.banner = null;
      if (state.end < 8) {
        state.end++;
        state.mode = "PLAY";
        startEnd();
      } else {
        // Match over
        const matchRes = SL.rules.determineMatchWinner(state.scores);
        const playerWon = matchRes.winner === 0 || (matchRes.winner === -1 && matchRes.totals[0] >= matchRes.totals[1]);

        if (playerWon) {
          state.skipIndex = Math.min(17, state.skipIndex + 1);
          const currentSkip = SL.aiSkip.skipForState(state);
          state.rinkIndex = currentSkip.rinkIndex !== undefined ? currentSkip.rinkIndex : (state.rinkIndex + 1) % 12;
        } else {
          // Loss: keep same skip
        }
        saveProgression();

        state.mode = "MATCH_OVER";
        state.banner = {
          title: playerWon ? "MATCH WON!" : "MATCH LOST",
          sub: `FINAL SCORE: RED ${matchRes.totals[0]} - YELLOW ${matchRes.totals[1]}. PRESS ENTER`
        };
      }
    } else if (state.mode === "MATCH_OVER") {
      state.banner = null;
      state.mode = "MENU";
    }
  }

  // Input Handling: Keyboard
  function handleKey(e) {
    if (e.key === 'm' || e.key === 'M') {
      const muted = SL.audio.toggleMute();
      state.audioMuted = muted;
      return;
    }

    if (e.key === 'f' || e.key === 'F') {
      state.fastForward = !state.fastForward;
      return;
    }

    if (state.mode === "MENU") {
      if (e.key === 'Enter') {
        startMatch();
      } else if (e.key === 'm' || e.key === 'M' || e.key === 'Map') {
        state.mode = "MAP";
      }
      return;
    }

    if (state.mode === "MAP") {
      if (e.key === 'Enter' || e.key === 'Escape') {
        state.mode = "MENU";
      }
      return;
    }

    if (state.mode === "END_SUMMARY" || state.mode === "MATCH_OVER") {
      if (e.key === 'Enter' || e.key === ' ') {
        handleContinue();
      }
      return;
    }

    if (state.mode === "PLAY" && state.turn === 0) {
      if (e.key === '1') {
        state.selectedPlan = 0;
        applySelectedPlanAim();
      } else if (e.key === '2') {
        state.selectedPlan = 1;
        applySelectedPlanAim();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const shots = ["DRAW", "GUARD", "TAKEOUT", "FREEZE"];
        const speeds = [3.65, 3.42, 4.80, 3.85];
        const idx = shots.indexOf(state.aim.calledShot);
        const nextIdx = (idx + 1) % shots.length;
        state.aim.calledShot = shots[nextIdx];
        state.aim.weight = speeds[nextIdx];
        updateForecast();
      } else if (e.key === 'i' || e.key === 'I') {
        state.aim.turn = 1;
        updateForecast();
      } else if (e.key === 'o' || e.key === 'O') {
        state.aim.turn = -1;
        updateForecast();
      } else if (e.key === 'g' || e.key === 'G') {
        // Cycle gate override for team 0
        const currentActive = state.gateState.activeGate;
        const nextGate = (currentActive + 1) % 3;
        const applied = SL.sluiceGates.applyOverride(state.gateState, 0, nextGate);
        if (!applied) {
          state.banner = { title: "GATE OVERRIDE", sub: "NO OVERRIDES LEFT OR INVALID" };
          setTimeout(() => { if (state.banner) state.banner = null; }, 1500);
        } else {
          updateForecast();
        }
      } else if (e.key === 'ArrowLeft') {
        state.aim.angle -= 0.005;
        updateForecast();
      } else if (e.key === 'ArrowRight') {
        state.aim.angle += 0.005;
        updateForecast();
      } else if (e.key === 'ArrowUp') {
        state.aim.weight = Math.min(5.5, state.aim.weight + 0.05);
        updateForecast();
      } else if (e.key === 'ArrowDown') {
        state.aim.weight = Math.max(2.5, state.aim.weight - 0.05);
        updateForecast();
      } else if (e.key === ' ') {
        e.preventDefault();
        throwStone({
          team: 0,
          angle: state.aim.angle,
          weight: state.aim.weight,
          spin: state.aim.turn,
          gateSetting: state.gateState.activeGate
        });
      }
    }

    if (state.mode === "SWEEPING") {
      if (e.key === ' ') {
        state.sweeping = true;
      }
    }
  }

  function handleKeyUp(e) {
    if (e.key === ' ') {
      state.sweeping = false;
    }
  }

  // Input Handling: Mouse
  function handleMouseDown(e) {
    if (SL.audio && typeof SL.audio.initAudio === 'function') {
      SL.audio.initAudio();
    }

    if (state.mode === "MENU") {
      startMatch();
      return;
    }

    if (state.mode === "MAP") {
      state.mode = "MENU";
      return;
    }

    if (state.mode === "END_SUMMARY" || state.mode === "MATCH_OVER") {
      handleContinue();
      return;
    }

    if (state.mode === "PLAY" && state.turn === 0) {
      // Check if clicked forecast cards [970, 1270], [316, 600]
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (mx >= 970 && mx <= 1270) {
        if (my >= 316 && my <= 446) {
          state.selectedPlan = 0;
          applySelectedPlanAim();
          return;
        } else if (my >= 461 && my <= 591) {
          state.selectedPlan = 1;
          applySelectedPlanAim();
          return;
        }
      }

      // Otherwise click throws stone
      throwStone({
        team: 0,
        angle: state.aim.angle,
        weight: state.aim.weight,
        spin: state.aim.turn,
        gateSetting: state.gateState.activeGate
      });
    }

    if (state.mode === "SWEEPING") {
      state.sweeping = true;
    }
  }

  function handleMouseUp(e) {
    state.sweeping = false;
  }

  function handleMouseMove(e) {
    if (state.mode === "PLAY" && state.turn === 0) {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // Sheet area x: [0, 940], y: [96, 744], center (470, 420)
      const sheetCenterX = 470;
      const sheetCenterY = 420;
      const dx = mx - sheetCenterX;
      const dy = my - sheetCenterY;

      if (dx > 20) {
        const angle = Math.atan2(dy, dx);
        state.aim.angle = Math.max(-0.35, Math.min(0.35, angle));
        updateForecast();
      }
    }
  }

  // Render Frame
  function renderFrame() {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.mode === "MENU") {
      if (SL.renderHud && typeof SL.renderHud.drawMenu === 'function') {
        SL.renderHud.drawMenu(ctx, state);
      }
    } else if (state.mode === "MAP") {
      if (SL.renderHud && typeof SL.renderHud.drawMap === 'function') {
        SL.renderHud.drawMap(ctx, state);
      }
    } else {
      if (SL.renderSheet && typeof SL.renderSheet.drawSheet === 'function') {
        SL.renderSheet.drawSheet(ctx, state, state.camera);
      }
      if (SL.renderHud && typeof SL.renderHud.drawHud === 'function') {
        SL.renderHud.drawHud(ctx, state);
      }
    }
  }

  // Main animation tick loop
  function mainLoop(timestamp) {
    const dt = Math.min(0.1, (timestamp - lastFrameTime) / 1000);
    lastFrameTime = timestamp;

    const effectiveDt = state.fastForward ? dt * 3.0 : dt;

    if (isShotMode) {
      renderFrame();
      window.__shotReady = true;
      return;
    }

    if (state.mode === "PLAY" || state.mode === "SWEEPING" || state.mode === "END_SUMMARY") {
      stepSimulation(effectiveDt);
    }

    renderFrame();

    requestAnimationFrame(mainLoop);
  }

  // Boot function
  function boot() {
    loadProgression();
    parseUrlParams();

    canvas = document.getElementById('game');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'game';
      canvas.width = 1280;
      canvas.height = 800;
      document.body.appendChild(canvas);
    }

    ctx = canvas.getContext('2d');

    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKeyUp);
    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mousemove', handleMouseMove);

    // Initial forecast if needed
    if (state.mode === "PLAY" && !isShotMode) {
      updateForecast();
    }

    lastFrameTime = performance.now();
    requestAnimationFrame(mainLoop);
  }

  // Test Hooks required by API contract
  function advanceTime(ms) {
    const steps = Math.ceil(ms / (1000 / 60));
    const dt = 1 / 60;
    for (let i = 0; i < steps; i++) {
      stepSimulation(dt);
    }
    renderFrame();
  }

  function render_game_to_text() {
    const summary = {
      mode: state.mode,
      end: state.end,
      scores: state.scores,
      hammer: state.hammer,
      turn: state.turn,
      activeGate: state.gateState ? state.gateState.activeGate : 0,
      spillCountdown: state.gateState ? state.gateState.spillCountdown : 0,
      stones: state.stones.map(s => ({
        team: s.team,
        x: Math.round(s.x * 100) / 100,
        y: Math.round(s.y * 100) / 100,
        status: s.status
      })),
      forecastPlans: state.forecastPlans.map(p => ({
        type: p.type,
        cmFromButton: p.cmFromButton,
        weLie: p.weLie,
        reliable: p.reliable
      }))
    };
    return JSON.stringify(summary, null, 2);
  }

  // Attach to window and window.SLUICE.main
  window.advanceTime = advanceTime;
  window.render_game_to_text = render_game_to_text;

  SL.main = {
    boot: boot,
    advanceTime: advanceTime,
    render_game_to_text: render_game_to_text
  };

  // Boot on DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    setTimeout(boot, 10);
  }

})();
