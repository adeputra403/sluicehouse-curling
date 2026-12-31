window.SLUICE = window.SLUICE || {};

(function() {
  'use strict';

  function getConfig() {
    return window.SLUICE.config || {};
  }

  function parseFont(defaultFont, fallbackSize) {
    const sizeMatch = defaultFont.match(/(\d+)px/);
    const fontSize = sizeMatch ? parseInt(sizeMatch[1], 10) : fallbackSize;
    const isBold = defaultFont.includes("bold");
    const family = defaultFont.replace(/bold/g, '').replace(/[\d]+px/g, '').trim();
    return { fontSize, isBold, family };
  }

  // Helper to draw text fitted within maxWidth by shrinking font if needed
  function drawFittedText(ctx, text, x, y, maxWidth, defaultFont, minFontSize = 18) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let { fontSize, isBold, family } = parseFont(defaultFont, 22);

    while (fontSize > minFontSize) {
      ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) {
        break;
      }
      fontSize--;
    }
    ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Helper to draw left-aligned text fitted within maxWidth by shrinking font if needed
  function drawFittedLeftText(ctx, text, x, y, maxWidth, defaultFont, minFontSize = 18) {
    ctx.save();
    ctx.textAlign = "left";
    let { fontSize, isBold, family } = parseFont(defaultFont, 40);

    while (fontSize > minFontSize) {
      ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) {
        break;
      }
      fontSize--;
    }
    ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Helper to draw right-aligned text fitted within maxWidth by shrinking font if needed
  function drawFittedRightText(ctx, text, rightX, y, maxWidth, defaultFont, minFontSize = 14) {
    ctx.save();
    ctx.textAlign = "right";
    let { fontSize, isBold, family } = parseFont(defaultFont, 20);

    while (fontSize > minFontSize) {
      ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) {
        break;
      }
      fontSize--;
    }
    ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
    ctx.fillText(text, rightX, y);
    ctx.restore();
  }

  // Helper to draw center-aligned text fitted within maxWidth by shrinking font if needed
  function drawFittedCenterText(ctx, text, centerX, y, maxWidth, defaultFont, minFontSize = 16) {
    ctx.save();
    ctx.textAlign = "center";
    let { fontSize, isBold, family } = parseFont(defaultFont, 20);

    while (fontSize > minFontSize) {
      ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) {
        break;
      }
      fontSize--;
    }
    ctx.font = `${isBold ? 'bold ' : ''}${fontSize}px ${family}`;
    ctx.fillText(text, centerX, y);
    ctx.restore();
  }

  // Draw Top Scoreboard Bar y[0, 96]
  function drawScoreboard(ctx, state) {
    const config = getConfig();
    const RINKS = config.RINKS || [];
    const rIndex = state && state.rinkIndex !== undefined ? state.rinkIndex : 0;
    const rink = RINKS[rIndex] || { name: "Lock 12 Basin" };

    ctx.save();
    // Background bar
    ctx.fillStyle = "#112226";
    ctx.fillRect(0, 0, 1280, 96);
    ctx.strokeStyle = "#2d4a52";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(1280, 96);
    ctx.stroke();

    // 1. Left block: Title & Rink Name
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("SLUICEHOUSE", 24, 16);

    ctx.fillStyle = "#80cbc4";
    ctx.font = "22px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText(rink.name.toUpperCase(), 24, 56);

    // 2. Center block: Per-end scoreboard table
    const tableX = 330;
    const tableY = 16;
    const colWidth = 38;

    // Header ends 1..8
    ctx.fillStyle = "#80cbc4";
    ctx.font = "bold 16px \"Arial Narrow\", Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    for (let i = 0; i < 8; i++) {
      const cx = tableX + i * colWidth + colWidth / 2;
      ctx.fillText((i + 1).toString(), cx, tableY);
    }
    // TOT header
    const totStartX = tableX + 8 * colWidth + 15;
    ctx.fillText("TOT", totStartX + 50, tableY);

    const scores = state && state.scores ? state.scores : [];
    const currentEnd = state && state.end ? state.end : 1;

    // Highlight current end column background
    const activeCol = currentEnd - 1;
    if (activeCol >= 0 && activeCol < 8) {
      ctx.fillStyle = "rgba(0, 188, 212, 0.15)";
      ctx.fillRect(tableX + activeCol * colWidth, tableY + 18, colWidth, 58);
    }

    // Row labels (RED / YELLOW)
    ctx.textAlign = "right";
    ctx.font = "bold 20px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillStyle = "#e53935"; // RED team
    ctx.fillText("RED", tableX - 10, tableY + 22);
    ctx.fillStyle = "#ffb300"; // YELLOW team
    ctx.fillText("YEL", tableX - 10, tableY + 50);

    // Scores per end
    ctx.textAlign = "center";
    ctx.font = "20px \"Arial Narrow\", Arial, sans-serif";
    let redTotal = 0;
    let yellowTotal = 0;

    for (let i = 0; i < 8; i++) {
      const cx = tableX + i * colWidth + colWidth / 2;
      if (scores[i]) {
        const rScore = scores[i][0];
        const yScore = scores[i][1];
        redTotal += rScore;
        yellowTotal += yScore;

        ctx.fillStyle = "#e53935";
        ctx.fillText(rScore.toString(), cx, tableY + 22);
        ctx.fillStyle = "#ffb300";
        ctx.fillText(yScore.toString(), cx, tableY + 50);
      } else if (i + 1 === currentEnd) {
        ctx.fillStyle = "#ffffff";
        ctx.fillText("•", cx, tableY + 35);
      } else {
        ctx.fillStyle = "#4f6f75";
        ctx.fillText("-", cx, tableY + 35);
      }
    }

    // Totals big (44px) placed side-by-side or cleanly under TOT without overlapping end columns
    ctx.font = "bold 44px \"Arial Narrow\", Arial, sans-serif";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#e53935";
    ctx.textAlign = "center";
    ctx.fillText(redTotal.toString(), totStartX + 25, tableY + 54);
    ctx.fillStyle = "#ffb300";
    ctx.fillText(yellowTotal.toString(), totStartX + 85, tableY + 54);

    // 3. Right block: END N/8, HAMMER, stone dots
    const rightX = 770;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText(`END ${currentEnd}/8`, rightX, 16);

    const hammer = state && state.hammer !== undefined ? state.hammer : 0;
    const hammerColor = hammer === 0 ? "#e53935" : "#ffb300";
    const hammerText = hammer === 0 ? "HAMMER: RED" : "HAMMER: YELLOW";
    ctx.fillStyle = hammerColor;
    ctx.font = "bold 24px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText(hammerText, rightX, 56);

    // Stones left this end (small stone dots)
    const stonesThrown = state && state.stonesThrown ? state.stonesThrown : [0, 0];
    const redLeft = Math.max(0, 8 - stonesThrown[0]);
    const yellowLeft = Math.max(0, 8 - stonesThrown[1]);

    const stoneAreaX = rightX + 230;
    ctx.fillStyle = "#b0bec5";
    ctx.font = "18px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText("STONES:", stoneAreaX, 20);

    // Draw red remaining dots
    ctx.fillStyle = "#e53935";
    for (let s = 0; s < redLeft; s++) {
      ctx.beginPath();
      ctx.arc(stoneAreaX + s * 10, 52, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Draw yellow remaining dots
    ctx.fillStyle = "#ffb300";
    for (let s = 0; s < yellowLeft; s++) {
      ctx.beginPath();
      ctx.arc(stoneAreaX + s * 10, 68, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Draw Forecast Card
  function drawForecastCard(ctx, plan, index, selected, x, y, width, height) {
    ctx.save();
    ctx.translate(x, y);

    // Background card panel
    ctx.fillStyle = selected ? "#1e3a40" : "#14282c";
    ctx.fillRect(0, 0, width, height);

    // Border highlight if selected
    ctx.strokeStyle = selected ? "#00bcd4" : "#2d4a52";
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(0, 0, width, height);

    // Card Title (30px bold at top of card)
    const titleText = plan && plan.type ? `${index + 1} ${plan.type}` : `${index + 1} PLAN`;
    ctx.fillStyle = selected ? "#ffffff" : "#b2ebf2";
    drawFittedText(ctx, titleText, 20, 12, width - 25, "bold 30px \"Arial Narrow\", Arial, sans-serif", 16);

    // Defensive values & formatting
    const rawCm = plan && plan.cmFromButton !== undefined ? plan.cmFromButton : 0;
    const cmStr = Number.isFinite(rawCm) ? `${Math.round(rawCm)} cm` : ">300 cm";

    const rawWeLie = plan && plan.weLie !== undefined ? plan.weLie : 1;
    const weLieInt = Number.isFinite(rawWeLie) ? Math.round(rawWeLie) : 1;
    const weLieStr = `WE LIE ${weLieInt}`;

    const rawReliable = plan && plan.reliable !== undefined ? plan.reliable : 121;
    const reliableInt = Number.isFinite(rawReliable) ? Math.round(rawReliable) : 121;
    const reliableStr = `${reliableInt}/121`;

    const rows = [
      { num: cmStr, label: "TO BUTTON", color: "#00bcd4" },
      { num: weLieStr, label: "IN HOUSE", color: "#ffeb3b" },
      { num: reliableStr, label: "RELIABLE", color: "#4caf50" }
    ];

    for (let r = 0; r < 3; r++) {
      const ry = 82 + r * 44;
      // Big number left (40px bold) at x=982 abs -> 20 rel. Max width 138 (ends before 1120 abs).
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = rows[r].color;
      drawFittedLeftText(ctx, rows[r].num, 20, ry, 138, "bold 40px \"Arial Narrow\", Arial, sans-serif", 20);

      // Label right ending at x=1238 abs -> 276 rel (20px, same baseline).
      ctx.fillStyle = "#80cbc4";
      drawFittedRightText(ctx, rows[r].label, 276, ry, 110, "20px \"Arial Narrow\", Arial, sans-serif", 14);
    }

    ctx.restore();
  }

  // Draw Right Panel x[940, 1280] y[96, 744]
  function drawYourCallPanel(ctx, state) {
    const config = getConfig();
    const SKIPS = config.SKIPS || [];
    const skipIndex = state && state.skipIndex !== undefined ? state.skipIndex : 0;
    const rivalSkip = SKIPS[skipIndex] || { name: "Barnaby Finch", title: "Apprentice Lock-Keeper", skill: 0.35 };

    ctx.save();
    ctx.fillStyle = "#152b30";
    ctx.fillRect(940, 96, 340, 648);
    ctx.strokeStyle = "#2d4a52";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(940, 96);
    ctx.lineTo(940, 744);
    ctx.stroke();

    const turn = state && state.turn !== undefined ? state.turn : 0;
    const isPlayerTurn = (turn === 0);

    // 1. Header: "YOUR CALL" or Rival Skip name + "TO PLAY"
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (isPlayerTurn) {
      ctx.fillStyle = "#ffffff";
      drawFittedText(ctx, "YOUR CALL", 970, 114, 288, "bold 38px \"Arial Narrow\", Arial, sans-serif", 18);
    } else {
      ctx.fillStyle = "#ffb300";
      drawFittedText(ctx, `${rivalSkip.name.toUpperCase()} TO PLAY`, 970, 114, 288, "bold 30px \"Arial Narrow\", Arial, sans-serif", 16);
    }

    // 2. SPILL clock & Gate status
    const gateState = state && state.gateState ? state.gateState : { activeGate: 1, spillCountdown: 3, overridesLeft: [1, 2] };
    const countdown = gateState.spillCountdown !== undefined ? gateState.spillCountdown : 3;
    const activeGate = gateState.activeGate !== undefined ? gateState.activeGate : 1;
    let gateName = "GATES SHUT";
    if (activeGate === 0) gateName = "NORTH GATE OPEN";
    else if (activeGate === 1) gateName = "MID GATE OPEN";
    else if (activeGate === 2) gateName = "SOUTH GATE OPEN";

    ctx.fillStyle = "#ffab91";
    drawFittedText(ctx, `SPILL IN ${countdown} STONES`, 970, 168, 288, "bold 28px \"Arial Narrow\", Arial, sans-serif", 16);

    ctx.fillStyle = "#80cbc4";
    drawFittedText(ctx, gateName, 970, 204, 288, "bold 24px \"Arial Narrow\", Arial, sans-serif", 16);

    const overrides = gateState.overridesLeft || [1, 2];
    const overridesText = `OVERRIDES R${overrides[0]} - Y${overrides[1]}`;
    ctx.fillStyle = "#80cbc4";
    drawFittedText(ctx, overridesText, 970, 238, 288, "bold 22px \"Arial Narrow\", Arial, sans-serif", 16);

    // Separator line
    ctx.strokeStyle = "#2d4a52";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(970, 266);
    ctx.lineTo(1258, 266);
    ctx.stroke();

    // 3. Forecast Cards or Rival Skip card
    const forecastPlans = state && state.forecastPlans ? state.forecastPlans : [];
    const selectedPlan = state && state.selectedPlan !== undefined ? state.selectedPlan : 0;

    if (isPlayerTurn && forecastPlans.length > 0) {
      const cardW = 296; // 1258 - 962
      const cardH1 = 206; // 478 - 272
      const cardH2 = 206; // 698 - 492

      for (let i = 0; i < Math.min(2, forecastPlans.length); i++) {
        const cardY = i === 0 ? 272 : 492;
        const cardH = i === 0 ? cardH1 : cardH2;
        drawForecastCard(ctx, forecastPlans[i], i, selectedPlan === i, 962, cardY, cardW, cardH);
      }
    } else {
      // Rival skip card spanning y[272, 698]
      const cardX = 962;
      const cardY = 272;
      const cardW = 296;
      const cardH = 426; // 698 - 272

      ctx.fillStyle = "#203a40";
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.strokeStyle = "#2d4a52";
      ctx.lineWidth = 2;
      ctx.strokeRect(cardX, cardY, cardW, cardH);

      const padX = cardX + 18;
      const maxTextW = cardW - 36;
      drawFittedText(ctx, "RIVAL SKIP", padX, cardY + 20, maxTextW, "bold 28px \"Arial Narrow\", Arial, sans-serif", 18);
      drawFittedText(ctx, rivalSkip.name.toUpperCase(), padX, cardY + 65, maxTextW, "bold 26px \"Arial Narrow\", Arial, sans-serif", 18);
      drawFittedText(ctx, rivalSkip.title, padX, cardY + 105, maxTextW, "22px \"Arial Narrow\", Arial, sans-serif", 18);

      // Skill gauge
      ctx.fillStyle = "#b0bec5";
      ctx.font = "22px \"Arial Narrow\", Arial, sans-serif";
      ctx.textBaseline = "top";
      drawFittedText(ctx, "SKILL RATING", padX, cardY + 160, maxTextW, "22px \"Arial Narrow\", Arial, sans-serif", 18);

      const gaugeX = padX;
      const gaugeY = cardY + 195;
      const gaugeW = cardW - 36;
      const gaugeH = 24;

      ctx.fillStyle = "#0d1b1e";
      ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);
      ctx.fillStyle = "#00bcd4";
      ctx.fillRect(gaugeX, gaugeY, gaugeW * (rivalSkip.skill || 0.5), gaugeH);
      ctx.strokeStyle = "#2d4a52";
      ctx.strokeRect(gaugeX, gaugeY, gaugeW, gaugeH);

      const masteryText = `${Math.round((rivalSkip.skill || 0.5) * 100)}% MASTERY`;
      drawFittedCenterText(ctx, masteryText, cardX + cardW / 2, gaugeY + 35, maxTextW, "bold 20px \"Arial Narrow\", Arial, sans-serif", 16);
    }

    ctx.restore();
  }

  // Draw Footer y[744, 800]
  function drawFooter(ctx, state) {
    ctx.save();
    ctx.fillStyle = "#0d1b1e";
    ctx.fillRect(0, 744, 1280, 56);
    ctx.strokeStyle = "#2d4a52";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 744);
    ctx.lineTo(1280, 744);
    ctx.stroke();

    // Centered volume line
    ctx.fillStyle = "#80cbc4";
    ctx.font = "bold 34px \"Arial Narrow\", Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("12 RINKS   -   18 SKIPS   -   8 ENDS", 640, 772);

    // Right corner sound status
    const muted = state && state.audioMuted ? state.audioMuted : false;
    ctx.fillStyle = "#b0bec5";
    ctx.font = "22px \"Arial Narrow\", Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(muted ? "M SOUND: OFF" : "M SOUND ON/OFF", 1250, 772);

    ctx.restore();
  }

  // Draw Banner overlay across sheet area
  function drawBanner(ctx, state) {
    const banner = state && state.banner ? state.banner : null;
    if (!banner) return;

    ctx.save();
    // Translucent dark backing across sheet area [0, 940], [96, 744]
    ctx.fillStyle = "rgba(11, 28, 32, 0.85)";
    ctx.fillRect(0, 180, 940, 380);

    ctx.strokeStyle = "#00bcd4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 180);
    ctx.lineTo(940, 180);
    ctx.moveTo(0, 560);
    ctx.lineTo(940, 560);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Title at least 72px bold
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 76px Georgia, serif";
    ctx.fillText(banner.title || "", 470, 330);

    // Subtitle 30px under it
    if (banner.sub) {
      ctx.fillStyle = "#80cbc4";
      ctx.font = "30px \"Arial Narrow\", Arial, sans-serif";
      ctx.fillText(banner.sub, 470, 420);
    }

    ctx.restore();
  }

  // Draw Full-Canvas Menu
  function drawMenu(ctx, state) {
    const config = getConfig();
    const RINKS = config.RINKS || [];
    const SKIPS = config.SKIPS || [];
    const rIndex = state && state.rinkIndex !== undefined ? state.rinkIndex : 0;
    const sIndex = state && state.skipIndex !== undefined ? state.skipIndex : 0;
    const rink = RINKS[rIndex] || { name: "Lock 12 Basin" };
    const skip = SKIPS[sIndex] || { name: "Barnaby Finch", title: "Apprentice Lock-Keeper" };

    ctx.save();
    ctx.fillStyle = "#0f1f23";
    ctx.fillRect(0, 0, 1280, 800);

    // Subtle canal background pattern / gradient
    ctx.fillStyle = "#152b30";
    ctx.fillRect(100, 100, 1080, 600);
    ctx.strokeStyle = "#2d4a52";
    ctx.lineWidth = 4;
    ctx.strokeRect(100, 100, 1080, 600);

    // Title huge (96px serif)
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 96px Georgia, serif";
    ctx.fillText("SLUICEHOUSE", 640, 150);

    // Subtitle
    ctx.fillStyle = "#80cbc4";
    ctx.font = "italic 30px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText("open the lock gates, ride the current home", 640, 260);

    // Current rink + rival skip names
    ctx.fillStyle = "#ffb300";
    ctx.font = "bold 32px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText(`CURRENT RINK: ${rink.name.toUpperCase()}`, 640, 340);

    ctx.fillStyle = "#e53935";
    ctx.font = "bold 28px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText(`RIVAL SKIP: ${skip.name.toUpperCase()} (${skip.title})`, 640, 390);

    // Controls readout
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText("ENTER - PLAY MATCH", 640, 480);

    ctx.fillStyle = "#b2ebf2";
    ctx.font = "24px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText("TAB - CALLED SHOT   |   1 / 2 - CHOOSE PLAN   |   G - GATE   |   SPACE - THROW & SWEEP", 640, 540);

    // Footer volume line at bottom
    ctx.fillStyle = "#80cbc4";
    ctx.font = "bold 34px \"Arial Narrow\", Arial, sans-serif";
    ctx.fillText("12 RINKS   -   18 SKIPS   -   8 ENDS", 640, 720);

    ctx.restore();
  }

  // Draw Full-Canvas Progression Map Screen
  function drawMap(ctx, state) {
    const config = getConfig();
    const RINKS = config.RINKS || [];
    const SKIPS = config.SKIPS || [];
    const currentRink = state && state.rinkIndex !== undefined ? state.rinkIndex : 0;
    const currentSkip = state && state.skipIndex !== undefined ? state.skipIndex : 0;

    ctx.save();
    ctx.fillStyle = "#0f1f23";
    ctx.fillRect(0, 0, 1280, 800);

    // Headers
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("THE CANAL - 12 RINKS", 40, 40);
    ctx.fillText("RIVAL SKIPS - 18", 640, 40);

    // Separator line between columns (at x = 620)
    ctx.strokeStyle = "#2d4a52";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(620, 30);
    ctx.lineTo(620, 730);
    ctx.stroke();

    // 1. Left column x[40,600]: 12 rinks clean numbered list
    const rinkStartY = 100;
    const rinkRowH = 44;
    const maxRinkTextW = 600 - 95; // x[40, 600], text starts at 95

    for (let i = 0; i < RINKS.length; i++) {
      const ry = rinkStartY + i * rinkRowH;
      const isCompleted = i < currentRink;
      const isCurrent = i === currentRink;

      if (isCurrent) {
        ctx.fillStyle = "rgba(0, 188, 212, 0.2)";
        ctx.fillRect(40, ry - 2, 560, rinkRowH - 4);
      }

      // Dot indicator
      ctx.fillStyle = isCompleted ? "#00bcd4" : (isCurrent ? "#ffeb3b" : "#1f3a40");
      ctx.beginPath();
      ctx.arc(65, ry + rinkRowH / 2, isCurrent ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isCurrent ? "#ffffff" : "#2d4a52";
      ctx.lineWidth = isCurrent ? 2 : 1;
      ctx.stroke();

      // Fitted text for rink name
      let fontSize = isCurrent ? 28 : 26;
      const minFontSize = 18;
      const textStr = `${i + 1}. ${RINKS[i].name}`;

      while (fontSize > minFontSize) {
        ctx.font = `${isCurrent ? 'bold ' : ''}${fontSize}px "Arial Narrow", Arial, sans-serif`;
        if (ctx.measureText(textStr).width <= maxRinkTextW) {
          break;
        }
        fontSize--;
      }
      ctx.font = `${isCurrent ? 'bold ' : ''}${fontSize}px "Arial Narrow", Arial, sans-serif`;
      ctx.fillStyle = isCurrent ? "#ffffff" : (isCompleted ? "#b2ebf2" : "#90a4ae");
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(textStr, 95, ry + rinkRowH / 2);
    }

    // 2. Right column x[640,1240]: 18 rival skips list
    const skipStartY = 100;
    const skipRowH = 34;
    const maxSkipTextW = 1235 - 685; // x[640, 1240], leaving margin before 1240 and 40px margin to 1280

    for (let i = 0; i < SKIPS.length; i++) {
      const sy = skipStartY + i * skipRowH;
      const isBeaten = i < currentSkip;
      const isCurrent = i === currentSkip;

      if (isCurrent) {
        ctx.fillStyle = "rgba(0, 188, 212, 0.2)";
        ctx.fillRect(640, sy - 2, 600, skipRowH - 2);
      }

      ctx.fillStyle = isBeaten ? "#4caf50" : (isCurrent ? "#ffeb3b" : "#4f6f75");
      ctx.font = "bold 20px \"Arial Narrow\", Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(isBeaten ? "[✓]" : (isCurrent ? "[▶]" : "[ ]"), 645, sy);

      // Fitted text for skip name & title
      let skipFontSize = isCurrent ? 24 : 22;
      const minSkipFontSize = 14;
      const skipTextStr = `${SKIPS[i].name} — ${SKIPS[i].title}`;

      while (skipFontSize > minSkipFontSize) {
        ctx.font = `${isCurrent ? 'bold ' : ''}${skipFontSize}px "Arial Narrow", Arial, sans-serif`;
        if (ctx.measureText(skipTextStr).width <= maxSkipTextW) {
          break;
        }
        skipFontSize--;
      }
      ctx.font = `${isCurrent ? 'bold ' : ''}${skipFontSize}px "Arial Narrow", Arial, sans-serif`;
      ctx.fillStyle = isCurrent ? "#ffffff" : (isBeaten ? "#80cbc4" : "#b0bec5");
      ctx.fillText(skipTextStr, 685, sy);
    }

    // Footer volume line at bottom
    ctx.fillStyle = "#80cbc4";
    ctx.font = "bold 34px \"Arial Narrow\", Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("12 RINKS   -   18 SKIPS   -   8 ENDS", 640, 770);

    ctx.restore();
  }

  // Main drawHud function required by API contract
  function drawHud(ctx, state) {
    if (!ctx) return;
    drawScoreboard(ctx, state);
    drawYourCallPanel(ctx, state);
    drawFooter(ctx, state);
    if (state && state.banner) {
      drawBanner(ctx, state);
    }
  }

  window.SLUICE.renderHud = {
    drawHud: drawHud,
    drawMenu: drawMenu,
    drawMap: drawMap,
    drawScoreboard: drawScoreboard,
    drawYourCallPanel: drawYourCallPanel,
    drawForecastCard: drawForecastCard,
    drawFooter: drawFooter,
    drawBanner: drawBanner
  };
})();
