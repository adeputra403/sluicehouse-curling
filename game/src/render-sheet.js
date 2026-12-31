window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  // Convert world coordinates (meters) to screen coordinates (pixels) using sheet-area center (470, 420)
  function worldToScreen(wx, wy, camera) {
    const sheetCenterX = 470;
    const sheetCenterY = 420;
    const cx = camera && camera.cx !== undefined ? camera.cx : 20.4;
    const cy = camera && camera.cy !== undefined ? camera.cy : 0.0;
    const scale = camera && camera.scale !== undefined ? camera.scale : 100.0;
    return {
      x: sheetCenterX + (wx - cx) * scale,
      y: sheetCenterY + (wy - cy) * scale
    };
  }

  // Draw canal setting and ice sheet surface with pebble speckle and markings
  function drawIceSheet(ctx, state, camera, palette) {
    const p = palette || {
      ice: "#e4f0f2",
      iceShade: "#cfe4e8",
      canal: "#1f3a40",
      bank: "#3d2f24",
      ringOuter: "#d32f2f",
      ringInner: "#1976d2",
      accent: "#ffc107",
      sky: "#87ceeb"
    };

    ctx.save();
    // Canal water background across sheet area
    ctx.fillStyle = p.canal || "#1f3a40";
    ctx.fillRect(0, 96, 940, 648);

    const topLeft = worldToScreen(0, -2.375, camera);
    const bottomLeft = worldToScreen(0, 2.375, camera);
    const topRight = worldToScreen(26.0, -2.375, camera);
    const bottomRight = worldToScreen(26.0, 2.375, camera);

    // Canal banks fill brown areas
    ctx.fillStyle = p.bank || "#3d2f24";
    ctx.fillRect(0, 96, 940, Math.max(0, topLeft.y - 96));
    ctx.fillRect(0, bottomLeft.y, 940, 744 - bottomLeft.y);

    // Brick courses on wall face (horizontal and vertical dash/line pattern)
    ctx.strokeStyle = "#4e3b2c";
    ctx.lineWidth = 3;
    for (let by = 104; by < topLeft.y; by += 12) {
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(940, by);
      ctx.stroke();
    }
    for (let by = bottomLeft.y + 12; by < 736; by += 12) {
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(940, by);
      ctx.stroke();
    }

    // Water strip with subtle reflections along each wall
    ctx.fillStyle = "rgba(100, 180, 200, 0.25)";
    ctx.fillRect(0, topLeft.y - 6, 940, 6);
    ctx.fillRect(0, bottomLeft.y, 940, 6);

    // Canal walls main edge line
    ctx.strokeStyle = "#2b1d12";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(topLeft.x, topLeft.y);
    ctx.lineTo(topRight.x, topRight.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bottomLeft.x, bottomLeft.y);
    ctx.lineTo(bottomRight.x, bottomRight.y);
    ctx.stroke();

    // Wooden towpath planks along south bank
    ctx.fillStyle = "#5c4033";
    const plankWidth = 28;
    for (let px = 0; px < 940; px += plankWidth) {
      ctx.fillRect(px, bottomLeft.y, plankWidth - 2, 16);
      ctx.strokeStyle = "#382417";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, bottomLeft.y, plankWidth - 2, 16);
    }

    // Low building/roof silhouettes behind the north bank
    ctx.fillStyle = "#2c221e";
    const bldgStart = worldToScreen(14.0, -2.375, camera);
    ctx.fillRect(bldgStart.x, bldgStart.y - 70, 110, 70);
    ctx.beginPath();
    ctx.moveTo(bldgStart.x - 10, bldgStart.y - 70);
    ctx.lineTo(bldgStart.x + 55, bldgStart.y - 110);
    ctx.lineTo(bldgStart.x + 120, bldgStart.y - 70);
    ctx.fill();

    const bldg2 = worldToScreen(20.0, -2.375, camera);
    ctx.fillRect(bldg2.x, bldg2.y - 90, 140, 90);
    ctx.beginPath();
    ctx.moveTo(bldg2.x - 10, bldg2.y - 90);
    ctx.lineTo(bldg2.x + 70, bldg2.y - 135);
    ctx.lineTo(bldg2.x + 150, bldg2.y - 90);
    ctx.fill();

    // Warm glow lanterns (at least two visible in hero framing, e.g. at x=10.0 and x=20.0)
    const lanternPositions = [10.0, 20.0];
    for (let lx of lanternPositions) {
      const lPos = worldToScreen(lx, -2.375, camera);
      ctx.fillStyle = "#333";
      ctx.fillRect(lPos.x - 3, lPos.y - 15, 6, 15);
      ctx.fillStyle = "#ffb703";
      ctx.beginPath();
      ctx.arc(lPos.x, lPos.y - 16, 6, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(lPos.x, lPos.y - 16, 2, lPos.x, lPos.y - 16, 35);
      grad.addColorStop(0, "rgba(255, 183, 3, 0.7)");
      grad.addColorStop(1, "rgba(255, 183, 3, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lPos.x, lPos.y - 16, 35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ice sheet surface rectangle
    const iceTopLeft = worldToScreen(0.0, -2.375, camera);
    const iceBottomRight = worldToScreen(26.0, 2.375, camera);
    const iceW = iceBottomRight.x - iceTopLeft.x;
    const iceH = iceBottomRight.y - iceTopLeft.y;

    ctx.fillStyle = p.ice || "#e4f0f2";
    ctx.fillRect(iceTopLeft.x, iceTopLeft.y, iceW, iceH);

    // Subtle pebble speckle (deterministic seeded pattern)
    const seed = state && state.seed ? state.seed : 1337;
    const rng = window.SLUICE.config && window.SLUICE.config.createRng ? window.SLUICE.config.createRng(seed) : Math.random;
    ctx.fillStyle = p.iceShade || "#cfe4e8";
    for (let i = 0; i < 150; i++) {
      const rx = iceTopLeft.x + rng() * iceW;
      const ry = iceTopLeft.y + rng() * iceH;
      ctx.fillRect(rx, ry, 2, 2);
    }

    // Sheet markings: Center line, hog line, tee line, back line
    const startCenter = worldToScreen(1.0, 0.0, camera);
    const endCenter = worldToScreen(25.2, 0.0, camera);
    ctx.strokeStyle = "#c62828";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startCenter.x, startCenter.y);
    ctx.lineTo(endCenter.x, endCenter.y);
    ctx.stroke();

    // Hog line (x = 17.0)
    const hogTop = worldToScreen(17.0, -2.375, camera);
    const hogBot = worldToScreen(17.0, 2.375, camera);
    ctx.beginPath();
    ctx.moveTo(hogTop.x, hogTop.y);
    ctx.lineTo(hogBot.x, hogBot.y);
    ctx.stroke();

    // Tee line (x = 23.0)
    const teeTop = worldToScreen(23.0, -2.375, camera);
    const teeBot = worldToScreen(23.0, 2.375, camera);
    ctx.beginPath();
    ctx.moveTo(teeTop.x, teeTop.y);
    ctx.lineTo(teeBot.x, teeBot.y);
    ctx.stroke();

    // Back line (x = 25.2)
    const backTop = worldToScreen(25.2, -2.375, camera);
    const backBot = worldToScreen(25.2, 2.375, camera);
    ctx.beginPath();
    ctx.moveTo(backTop.x, backTop.y);
    ctx.lineTo(backBot.x, backBot.y);
    ctx.stroke();

    // Hack / release area at x = 1.0
    const hackTop = worldToScreen(1.0, -0.6, camera);
    const hackBot = worldToScreen(1.0, 0.6, camera);
    ctx.strokeStyle = "#546e7a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hackTop.x, hackTop.y);
    ctx.lineTo(hackBot.x, hackBot.y);
    ctx.stroke();

    ctx.restore();
  }

  // Draw house rings (outer ring, white ring, inner ring, white button with small center dot, crisp edges)
  function drawHouse(ctx, state, camera, palette) {
    const p = palette || { ringOuter: "#d32f2f", ringInner: "#1976d2" };
    const center = worldToScreen(23.0, 0.0, camera);
    const scale = camera && camera.scale ? camera.scale : 100.0;

    // Outer ring (1.83m radius)
    const outerR = 1.83 * scale;
    ctx.fillStyle = p.ringOuter || "#d32f2f";
    ctx.beginPath();
    ctx.arc(center.x, center.y, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Middle ring (1.22m radius) - White
    const midR = 1.22 * scale;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(center.x, center.y, midR, 0, Math.PI * 2);
    ctx.fill();

    // Inner ring (0.61m radius) - Inner ring color
    const innerR = 0.61 * scale;
    ctx.fillStyle = p.ringInner || "#1976d2";
    ctx.beginPath();
    ctx.arc(center.x, center.y, innerR, 0, Math.PI * 2);
    ctx.fill();

    // Button (0.15m radius) - White with small center dot
    const buttonR = 0.15 * scale;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(center.x, center.y, buttonR, 0, Math.PI * 2);
    ctx.fill();

    // Small center dot
    ctx.fillStyle = "#212121";
    ctx.beginPath();
    ctx.arc(center.x, center.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.ringOuter || "#d32f2f";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(center.x, center.y, outerR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw sluice gates (North, South, Mid) with wheels, raised paddles, and labels
  function drawSluiceGate(ctx, state, camera) {
    const gateState = state && state.gateState ? state.gateState : { activeGate: 1 };
    const activeGate = gateState.activeGate !== undefined ? gateState.activeGate : 1;

    // North gate structure on top wall
    const nPos = worldToScreen(19.0, -2.375, camera);
    drawWallGate(ctx, nPos.x, nPos.y, "NORTH", activeGate === 0);

    // South gate structure on bottom wall
    const sPos = worldToScreen(19.0, 2.375, camera);
    drawWallGate(ctx, sPos.x, sPos.y, "SOUTH", activeGate === 2);

    // Mid lock gates (double wooden doors) at east end (~25.6)
    const midPos = worldToScreen(25.6, 0.0, camera);
    drawMidLockGates(ctx, midPos.x, midPos.y, activeGate === 1, camera);
  }

  function drawWallGate(ctx, x, y, label, isOpen) {
    ctx.save();
    // Wooden frame base
    ctx.fillStyle = "#3e2723";
    ctx.fillRect(x - 45, y - 18, 90, 36);
    ctx.strokeStyle = "#1b120e";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 45, y - 18, 90, 36);

    if (isOpen) {
      // Raised paddle with water view beneath
      ctx.fillStyle = "rgba(100, 180, 200, 0.85)";
      ctx.fillRect(x - 30, y - 42, 60, 24);
      // Control wheel
      ctx.fillStyle = "#333";
      ctx.beginPath();
      ctx.arc(x, y - 48, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffc107";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Spokes
      for (let a = 0; a < Math.PI; a += Math.PI / 4) {
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 16, (y - 48) + Math.sin(a) * 16);
        ctx.lineTo(x - Math.cos(a) * 16, (y - 48) - Math.sin(a) * 16);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#2b1d12";
      ctx.fillRect(x - 30, y - 18, 60, 18);
      // Control wheel
      ctx.fillStyle = "#333";
      ctx.beginPath();
      ctx.arc(x, y - 28, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffc107";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 5;
    const textY = y > 0 ? y + 42 : y - 62;
    ctx.strokeText(label + " GATE", x, textY);
    ctx.fillText(label + " GATE", x, textY);
    ctx.restore();
  }

  function drawMidLockGates(ctx, x, y, isOpen, camera) {
    ctx.save();
    const topY = y - 140;
    const botY = y + 140;
    const doorHeight = 280;

    if (isOpen) {
      // Partly open with dark water gap between them, no giant X planks
      ctx.fillStyle = "#112228";
      ctx.fillRect(x - 18, topY, 36, doorHeight);

      // Left door angled open
      ctx.save();
      ctx.translate(x - 18, y);
      ctx.rotate(-0.4);
      ctx.fillStyle = "#5c4033";
      ctx.fillRect(-20, -doorHeight/2, 20, doorHeight);
      ctx.strokeStyle = "#2b1d12";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-20, -doorHeight/2, 20, doorHeight);
      ctx.restore();

      // Right door angled open
      ctx.save();
      ctx.translate(x + 18, y);
      ctx.rotate(0.4);
      ctx.fillStyle = "#5c4033";
      ctx.fillRect(0, -doorHeight/2, 20, doorHeight);
      ctx.strokeStyle = "#2b1d12";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(0, -doorHeight/2, 20, doorHeight);
      ctx.restore();
    } else {
      // Closed doors
      ctx.fillStyle = "#4e3b2c";
      ctx.fillRect(x - 18, topY, 18, doorHeight);
      ctx.fillRect(x, topY, 18, doorHeight);
      ctx.strokeStyle = "#2b1d12";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x - 18, topY, 36, doorHeight);

      ctx.strokeStyle = "#1b120e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, botY);
      ctx.stroke();
    }

    // Large gate wheel beside lock keeper (circle with spokes, radius about 34px at scale 100)
    const wheelScreen = worldToScreen(25.1, 2.5, camera);
    ctx.fillStyle = "#263238";
    ctx.beginPath();
    ctx.arc(wheelScreen.x, wheelScreen.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffc107";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = "#ffc107";
    ctx.lineWidth = 3;
    for (let a = 0; a < Math.PI; a += Math.PI / 4) {
      ctx.beginPath();
      ctx.moveTo(wheelScreen.x + Math.cos(a) * 34, wheelScreen.y + Math.sin(a) * 34);
      ctx.lineTo(wheelScreen.x - Math.cos(a) * 34, wheelScreen.y - Math.sin(a) * 34);
      ctx.stroke();
    }
    // Center hub
    ctx.fillStyle = "#212121";
    ctx.beginPath();
    ctx.arc(wheelScreen.x, wheelScreen.y, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 5;
    const labelX = 730;
    const labelY = 705;
    ctx.strokeText("MID GATE", labelX, labelY);
    ctx.fillText("MID GATE", labelX, labelY);

    ctx.restore();
  }

  // Draw translucent blue band with drifting chevrons across current zone when a gate is open
  function drawCurrentBand(ctx, state, camera, activeGate) {
    if (activeGate === undefined) {
      const gateState = state && state.gateState ? state.gateState : null;
      activeGate = gateState && gateState.activeGate !== undefined ? gateState.activeGate : 1;
    }
    if (activeGate < 0 || activeGate > 2) return;

    const constants = window.SLUICE.config && window.SLUICE.config.constants;
    const bands = constants && constants.GATE_BANDS ? constants.GATE_BANDS : [
      { minY: -2.375, maxY: -0.8 },
      { minY: -0.8, maxY: 0.8 },
      { minY: 0.8, maxY: 2.375 }
    ];
    const b = bands[activeGate];
    if (!b) return;

    const topLeft = worldToScreen(13.0, b.minY, camera);
    const botRight = worldToScreen(25.5, b.maxY, camera);
    const w = botRight.x - topLeft.x;
    const h = botRight.y - topLeft.y;

    ctx.save();
    ctx.fillStyle = "rgba(33, 150, 243, 0.22)";
    ctx.fillRect(topLeft.x, topLeft.y, w, h);

    const time = state && state.time !== undefined ? state.time : 0;
    const drift = (time * 45) % 60;

    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 4;
    const centerY = (topLeft.y + botRight.y) / 2;

    for (let cx = topLeft.x + drift; cx < botRight.x; cx += 60) {
      if (cx < topLeft.x) continue;
      ctx.beginPath();
      ctx.moveTo(cx - 15, centerY - 20);
      ctx.lineTo(cx + 5, centerY);
      ctx.lineTo(cx - 15, centerY + 20);
      ctx.stroke();
    }

    // CURRENT pill at center (255, 430)
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textCurrent = "CURRENT";
    const metricsCurrent = ctx.measureText(textCurrent);
    const padX = 12;
    const padY = 8;
    const boxWCurr = metricsCurrent.width + padX * 2;
    const boxHCurr = 26 + padY * 2;
    const currX = 255;
    const currY = 430;
    const boxXCurr = currX - boxWCurr / 2;
    const boxYCurr = currY - boxHCurr / 2;

    ctx.fillStyle = "#0f1f23";
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxXCurr, boxYCurr, boxWCurr, boxHCurr, boxHCurr / 2);
    } else {
      ctx.rect(boxXCurr, boxYCurr, boxWCurr, boxHCurr);
    }
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.fillText(textCurrent, currX, currY);

    ctx.restore();
  }

  // Draw brush trail as a bright swept streak on the ice (width ~26px, near-white with soft edge)
  function drawBrushTrail(ctx, state, camera) {
    const trail = state && state.brushTrail ? state.brushTrail : [];
    if (!trail || trail.length === 0) return;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 26;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const screen = worldToScreen(pt.x, pt.y, camera);
      if (i === 0) ctx.moveTo(screen.x, screen.y);
      else ctx.lineTo(screen.x, screen.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Draw preview paths (open path solid teal ~7px with ring marker; shut path dashed amber ~6px with X marker)
  // Labels "GATE OPEN" at 32% of path length offset above, "GATE SHUT" at 55% of path length offset below, >=28px bold with dark outline, clamped inside x[20,920] y[130,720]
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function drawPreviewPaths(ctx, state, camera) {
    const paths = state && state.previewPaths ? state.previewPaths : null;
    if (!paths) return;

    // Shut path: dashed amber, line width about 6px, dash pattern clearly visible, X marker at its end
    if (paths.shut && paths.shut.length > 0) {
      ctx.save();
      ctx.strokeStyle = "#ff8f00";
      ctx.lineWidth = 6;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      for (let i = 0; i < paths.shut.length; i++) {
        const pt = paths.shut[i];
        const screen = worldToScreen(pt.x, pt.y, camera);
        if (i === 0) ctx.moveTo(screen.x, screen.y);
        else ctx.lineTo(screen.x, screen.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const last = paths.shut[paths.shut.length - 1];
      const endScr = worldToScreen(last.x, last.y, camera);

      // X marker at end of shut path
      ctx.strokeStyle = "#ff8f00";
      ctx.lineWidth = 4;
      const xSize = 10;
      ctx.beginPath();
      ctx.moveTo(endScr.x - xSize, endScr.y - xSize);
      ctx.lineTo(endScr.x + xSize, endScr.y + xSize);
      ctx.moveTo(endScr.x + xSize, endScr.y - xSize);
      ctx.lineTo(endScr.x - xSize, endScr.y + xSize);
      ctx.stroke();

      // "GATE SHUT" pill: center at (345, 268)
      const labelX = 345;
      const labelY = 268;

      ctx.font = "bold 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const textShut = "GATE SHUT";
      const metricsShut = ctx.measureText(textShut);
      const padX = 12;
      const padY = 8;
      const boxWShut = metricsShut.width + padX * 2;
      const boxHShut = 32 + padY * 2;
      const boxXShut = labelX - boxWShut / 2;
      const boxYShut = labelY - boxHShut / 2;

      ctx.fillStyle = "#0f1f23";
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(boxXShut, boxYShut, boxWShut, boxHShut, boxHShut / 2);
      } else {
        ctx.rect(boxXShut, boxYShut, boxWShut, boxHShut);
      }
      ctx.fill();

      ctx.fillStyle = "#ffb300";
      ctx.fillText(textShut, labelX, labelY);
      ctx.restore();
    }

    // Open path: solid teal, line width about 7px, ring marker at its end
    if (paths.open && paths.open.length > 0) {
      ctx.save();
      ctx.strokeStyle = "#00bcd4";
      ctx.lineWidth = 7;
      ctx.beginPath();
      for (let i = 0; i < paths.open.length; i++) {
        const pt = paths.open[i];
        const screen = worldToScreen(pt.x, pt.y, camera);
        if (i === 0) ctx.moveTo(screen.x, screen.y);
        else ctx.lineTo(screen.x, screen.y);
      }
      ctx.stroke();

      const last = paths.open[paths.open.length - 1];
      const endScr = worldToScreen(last.x, last.y, camera);

      // Ring marker at end of open path
      ctx.strokeStyle = "#ffffff";
      ctx.fillStyle = "#00bcd4";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(endScr.x, endScr.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // "GATE OPEN" pill: center at (730, 285)
      const labelX = 730;
      const labelY = 285;

      ctx.font = "bold 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const textOpen = "GATE OPEN";
      const metricsOpen = ctx.measureText(textOpen);
      const padX = 12;
      const padY = 8;
      const boxWOpen = metricsOpen.width + padX * 2;
      const boxHOpen = 32 + padY * 2;
      const boxXOpen = labelX - boxWOpen / 2;
      const boxYOpen = labelY - boxHOpen / 2;

      ctx.fillStyle = "#0f1f23";
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(boxXOpen, boxYOpen, boxWOpen, boxHOpen, boxHOpen / 2);
      } else {
        ctx.rect(boxXOpen, boxYOpen, boxWOpen, boxHOpen);
      }
      ctx.fill();

      ctx.fillStyle = "#b2ebf2";
      ctx.fillText(textOpen, labelX, labelY);
      ctx.restore();
    }
  }

  // Draw individual stone as granite disc with team handle bar across top and shadow
  function drawStone(ctx, state, camera, stone) {
    if (!stone || stone.status === "OUT") return;

    const screen = worldToScreen(stone.x, stone.y, camera);
    const scale = camera && camera.scale ? camera.scale : 100.0;
    const stoneRadius = 0.145;
    const radius = stoneRadius * scale * 1.15; // Stone radius visual = stone radius * scale * 1.15 (keep)
    const diam = 2 * radius;

    ctx.save();

    const isMoving = (stone.status === "MOVING" || (state && state.movingStoneId === stone.id));
    const shadowR = isMoving ? radius * 1.35 : radius * 1.15;
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.ellipse(screen.x + 5, screen.y + 7, shadowR, shadowR * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Granite disc body (reads grey)
    ctx.fillStyle = "#b0bec5";
    ctx.strokeStyle = "#263238";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#78909c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    const team = stone.team;
    const handleColor = (team === 0) ? "#d92323" : "#f5b301";
    const handleDark = (team === 0) ? "#b71c1c" : "#f57f17";

    // Team handle: thick saturated bar across the stone top (width 70% of diameter, height 34% of diameter, white center dot)
    const handleW = diam * 0.70;
    const handleH = diam * 0.34;

    ctx.fillStyle = handleColor;
    ctx.strokeStyle = handleDark;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(screen.x - handleW / 2, screen.y - handleH / 2, handleW, handleH, 6);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(screen.x - handleW / 2, screen.y - handleH / 2, handleW, handleH);
      ctx.strokeRect(screen.x - handleW / 2, screen.y - handleH / 2, handleW, handleH);
    }

    // White center dot
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#333333";
    ctx.lineWidth = 1;
    ctx.stroke();

    const spin = stone.spin !== undefined ? stone.spin : 0;
    if (spin !== 0) {
      const angle = (state && state.time ? state.time * spin * 6 : 0);
      const markX = screen.x + Math.cos(angle) * (radius * 0.58);
      const markY = screen.y + Math.sin(angle) * (radius * 0.58);
      ctx.fillStyle = "#212121";
      ctx.beginPath();
      ctx.arc(markX, markY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawStones(ctx, state, camera) {
    const stones = state && state.stones ? state.stones : [];
    for (let i = 0; i < stones.length; i++) {
      const s = stones[i];
      if (s.status === "OUT") continue;
      const screen = worldToScreen(s.x, s.y, camera);
      if (screen.x < -100 || screen.x > 1380 || screen.y < -100 || screen.y > 900) continue;
      drawStone(ctx, state, camera, s);
    }
  }

  // Draw sweeper figure (~115px tall, leaning into sweep, head with cap, torso, legs in stride, broom shaft diagonal with wide brush head flat on ice)
  function drawSweeper(ctx, state, camera) {
    const sweeping = state && state.sweeping;
    const sweeperAt = state && state.sweeperAt;
    let targetX = null;
    let targetY = null;

    if (sweeperAt) {
      targetX = sweeperAt.x;
      targetY = sweeperAt.y;
    } else if (sweeping && state && state.stones) {
      const moving = state.stones.find(s => s.id === state.movingStoneId || s.status === 'MOVING');
      if (moving) {
        targetX = moving.x - 0.7;
        targetY = moving.y - 0.55;
      }
    }

    if (targetX === null || targetY === null) return;

    const screen = worldToScreen(targetX, targetY, camera);
    const figHeight = 115;

    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(screen.x, screen.y + figHeight * 0.45, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs in stride
    ctx.strokeStyle = "#37474f";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(screen.x - 6, screen.y + figHeight * 0.15);
    ctx.lineTo(screen.x - 18, screen.y + figHeight * 0.42);
    ctx.moveTo(screen.x + 4, screen.y + figHeight * 0.15);
    ctx.lineTo(screen.x + 16, screen.y + figHeight * 0.42);
    ctx.stroke();

    // Leaning torso
    ctx.fillStyle = "#263238";
    ctx.beginPath();
    ctx.moveTo(screen.x - 14, screen.y - figHeight * 0.15);
    ctx.lineTo(screen.x + 16, screen.y - figHeight * 0.05);
    ctx.lineTo(screen.x + 10, screen.y + figHeight * 0.25);
    ctx.lineTo(screen.x - 12, screen.y + figHeight * 0.25);
    ctx.closePath();
    ctx.fill();

    // Head with cap
    ctx.fillStyle = "#ff5722";
    ctx.beginPath();
    ctx.arc(screen.x + 8, screen.y - figHeight * 0.35, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d84315";
    ctx.fillRect(screen.x + 3, screen.y - figHeight * 0.41, 16, 5);

    // Broom shaft diagonal with wide brush head flat on ice just ahead of stone
    ctx.strokeStyle = "#795548";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(screen.x + 6, screen.y - figHeight * 0.1);
    ctx.lineTo(screen.x + 48, screen.y + figHeight * 0.38);
    ctx.stroke();

    // Wide brush head flat on ice
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(screen.x + 24, screen.y + figHeight * 0.32, 45, 13);
    ctx.strokeStyle = "#90a4ae";
    ctx.lineWidth = 2;
    ctx.strokeRect(screen.x + 24, screen.y + figHeight * 0.32, 45, 13);

    ctx.restore();
  }

  // Draw lock keeper (standing on south bank at world x=24.00, feet y=2.55, height 1.35 m, dark silhouette body, contrasting hat and scarf, both arms reaching to spoked gate wheel r=0.34 m at world 24.40, 2.05)
  function drawLockKeeper(ctx, state, camera) {
    const scale = camera && camera.scale !== undefined ? camera.scale : 100.0;
    const wheelPos = worldToScreen(24.40, 2.05, camera);
    const wheelR = 0.34 * scale;

    ctx.save();
    // Spoked gate wheel at world (24.40, 2.05)
    ctx.fillStyle = "#263238";
    ctx.beginPath();
    ctx.arc(wheelPos.x, wheelPos.y, wheelR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffc107";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = "#ffc107";
    ctx.lineWidth = 3;
    for (let a = 0; a < Math.PI; a += Math.PI / 4) {
      ctx.beginPath();
      ctx.moveTo(wheelPos.x + Math.cos(a) * wheelR, wheelPos.y + Math.sin(a) * wheelR);
      ctx.lineTo(wheelPos.x - Math.cos(a) * wheelR, wheelPos.y - Math.sin(a) * wheelR);
      ctx.stroke();
    }
    // Center hub
    ctx.fillStyle = "#212121";
    ctx.beginPath();
    ctx.arc(wheelPos.x, wheelPos.y, wheelR * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Keeper standing at world x=24.00, y=2.55 (feet)
    const kpPos = worldToScreen(24.00, 2.55, camera);
    const figHeight = 1.35 * scale;
    const figX = kpPos.x;
    const figY = kpPos.y - figHeight; // top of figure

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.ellipse(figX, kpPos.y, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark silhouette body
    ctx.fillStyle = "#263238";
    ctx.fillRect(figX - 16, figY + figHeight * 0.25, 32, figHeight * 0.75);

    // Head
    ctx.fillStyle = "#ffccbc";
    ctx.beginPath();
    ctx.arc(figX, figY + figHeight * 0.12, 14, 0, Math.PI * 2);
    ctx.fill();

    // Contrasting hat
    ctx.fillStyle = "#3e2723";
    ctx.fillRect(figX - 18, figY + figHeight * 0.02, 36, 10);
    ctx.fillRect(figX - 9, figY - 4, 18, 7);

    // Contrasting scarf
    ctx.fillStyle = "#e53935";
    ctx.fillRect(figX - 14, figY + figHeight * 0.25, 28, 12);
    ctx.fillRect(figX + 2, figY + figHeight * 0.25 + 10, 10, 22);

    // Both arms reaching to the gate wheel
    ctx.strokeStyle = "#263238";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(figX - 14, figY + figHeight * 0.35);
    ctx.lineTo(wheelPos.x, wheelPos.y - wheelR * 0.5);
    ctx.moveTo(figX - 14, figY + figHeight * 0.45);
    ctx.lineTo(wheelPos.x, wheelPos.y + wheelR * 0.5);
    ctx.stroke();

    ctx.restore();
  }

  // Draw ice spray particles
  function drawParticles(ctx, state, camera) {
    const particles = state && state.particles ? state.particles : [];
    if (!particles || particles.length === 0) return;

    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const screen = worldToScreen(pt.x, pt.y, camera);
      const alpha = pt.life !== undefined ? Math.max(0, Math.min(1, pt.life)) : 1;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(screen.x - 2, screen.y - 2, 4, 4);
    }
    ctx.restore();
  }

  // Draw measure caliper lines and difference text when state.measure is set
  function drawMeasureCaliper(ctx, state, camera) {
    const measure = state && state.measure ? state.measure : null;
    if (!measure) return;

    const center = worldToScreen(23.0, 0.0, camera);
    const stones = state && state.stones ? state.stones : [];

    let closestRed = null;
    let closestYellow = null;
    let minDistRed = Infinity;
    let minDistYellow = Infinity;

    for (let i = 0; i < stones.length; i++) {
      const s = stones[i];
      if (s.status === "OUT") continue;
      const dx = s.x - 23.0;
      const dy = s.y - 0.0;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (s.team === 0) {
        if (dist < minDistRed) {
          minDistRed = dist;
          closestRed = s;
        }
      } else {
        if (dist < minDistYellow) {
          minDistYellow = dist;
          closestYellow = s;
        }
      }
    }

    ctx.save();

    if (closestRed) {
      const rScr = worldToScreen(closestRed.x, closestRed.y, camera);
      ctx.strokeStyle = "#d32f2f";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(rScr.x, rScr.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(rScr.x, rScr.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (closestYellow) {
      const yScr = worldToScreen(closestYellow.x, closestYellow.y, camera);
      ctx.strokeStyle = "#fbc02d";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(yScr.x, yScr.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(yScr.x, yScr.y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    const label = measure.label || "4 cm";
    ctx.font = "bold 64px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 8;
    const textX = center.x;
    const textY = center.y - 120;
    ctx.strokeText(label, textX, textY);
    ctx.fillText(label, textX, textY);

    ctx.restore();
  }

  // Main drawSheet function clipping to sheet area and rendering ordered layers
  function drawSheet(ctx, state, camera) {
    if (!ctx) return;
    const cam = camera || (state && state.camera) || { cx: 20.4, cy: 0.0, scale: 100.0 };
    const rinks = window.SLUICE.config && window.SLUICE.config.RINKS;
    const rinkIndex = state && state.rinkIndex !== undefined ? state.rinkIndex : 0;
    const rink = rinks && rinks[rinkIndex] ? rinks[rinkIndex] : (rinks ? rinks[0] : null);
    const palette = rink ? rink.palette : null;

    ctx.save();
    // Clip to sheet area x: [0, 940], y: [96, 744]
    ctx.beginPath();
    ctx.rect(0, 96, 940, 648);
    ctx.clip();

    // 1. Canal setting
    drawIceSheet(ctx, state, cam, palette);

    // 2. The ice sheet & house rings
    drawHouse(ctx, state, cam, palette);

    // 3. Sluice gates
    drawSluiceGate(ctx, state, cam);

    // 4. Current band
    const gateState = state && state.gateState ? state.gateState : { activeGate: 1 };
    const activeGate = gateState.activeGate !== undefined ? gateState.activeGate : 1;
    drawCurrentBand(ctx, state, cam, activeGate);

    // 5. Brush trail
    drawBrushTrail(ctx, state, cam);

    // 6. Preview paths (above current band and below stones)
    drawPreviewPaths(ctx, state, cam);

    // 7. Stones
    drawStones(ctx, state, cam);

    // 8. Sweepers
    drawSweeper(ctx, state, cam);

    // 9. Lock keeper
    drawLockKeeper(ctx, state, cam);

    // 10. Particles
    drawParticles(ctx, state, cam);

    // 11. Measure caliper
    drawMeasureCaliper(ctx, state, cam);

    ctx.restore();
  }

  window.SLUICE.renderSheet = {
    worldToScreen: worldToScreen,
    drawSheet: drawSheet,
    drawIceSheet: drawIceSheet,
    drawHouse: drawHouse,
    drawSluiceGate: drawSluiceGate,
    drawCurrentBand: drawCurrentBand,
    drawStone: drawStone,
    drawSweeper: drawSweeper,
    drawLockKeeper: drawLockKeeper,
    drawPreviewPaths: drawPreviewPaths,
    drawBrushTrail: drawBrushTrail,
    drawMeasureCaliper: drawMeasureCaliper
  };
})();
