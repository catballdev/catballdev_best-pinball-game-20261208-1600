// Neon Night Market — Canvas 2D renderer, neon playfield visuals, and true-centered text helpers.

import { CANVAS, COLORS, FLIPPER, LAUNCHER, TABLE } from './config.js';

/**
 * Build a rounded-rectangle canvas path.
 */
export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draw text mathematically centered inside a box using actual ink bounding-box metrics.
 */
export function drawCenteredText(ctx, text, cx, cy, options = {}) {
  if (options.font) ctx.font = options.font;
  if (options.fillStyle) ctx.fillStyle = options.fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const metrics = ctx.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent;
  const descent = metrics.actualBoundingBoxDescent;
  let drawY = cy;
  if (Number.isFinite(ascent) && Number.isFinite(descent) && (ascent > 0 || descent > 0)) {
    drawY = cy + (ascent - descent) * 0.5;
  } else {
    ctx.textBaseline = 'middle';
  }

  if (options.strokeStyle) {
    ctx.strokeStyle = options.strokeStyle;
    ctx.lineWidth = options.lineWidth ?? 2;
    ctx.strokeText(text, cx, drawY);
  }
  ctx.fillText(text, cx, drawY);
}

/**
 * Draw a vertical stack of centered text lines centered as a whole around (cx, cy).
 */
export function drawCenteredStack(ctx, lines, cx, cy, gap = 6) {
  const measured = lines.map((line) => {
    ctx.font = line.font;
    const m = ctx.measureText(line.text);
    const ascent = Number.isFinite(m.actualBoundingBoxAscent) && m.actualBoundingBoxAscent > 0
      ? m.actualBoundingBoxAscent
      : (line.fallbackHeight ?? 14) * 0.8;
    const descent = Number.isFinite(m.actualBoundingBoxDescent)
      ? m.actualBoundingBoxDescent
      : (line.fallbackHeight ?? 14) * 0.2;
    return { ...line, ascent, descent, height: ascent + descent };
  });

  const totalHeight = measured.reduce((sum, item) => sum + item.height, 0) + gap * Math.max(0, measured.length - 1);
  let cursorY = cy - totalHeight * 0.5;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  for (const item of measured) {
    const baselineY = cursorY + item.ascent;
    ctx.font = item.font;
    if (item.glowColor) {
      ctx.save();
      ctx.shadowColor = item.glowColor;
      ctx.shadowBlur = item.glowBlur ?? 12;
      ctx.fillStyle = item.fillStyle;
      ctx.fillText(item.text, cx, baselineY);
      ctx.restore();
    } else {
      ctx.fillStyle = item.fillStyle;
      ctx.fillText(item.text, cx, baselineY);
    }
    cursorY += item.height + gap;
  }
}

/**
 * Return interactive canvas button bounds for overlays (play / restart buttons inside playfield).
 */
export function getOverlayButtons(world) {
  const buttons = [];
  if (world.mode === 'start') {
    const w = 354;
    const h = 68;
    buttons.push({
      id: 'startPlay',
      x: TABLE.x + TABLE.centerX - w * 0.5,
      y: TABLE.y + 434,
      w,
      h,
    });
  } else if (world.mode === 'gameover') {
    const w = 220;
    const h = 48;
    buttons.push({
      id: 'playAgain',
      x: TABLE.x + TABLE.centerX - w * 0.5,
      y: TABLE.y + 444,
      w,
      h,
    });
  } else if (world.mode === 'paused') {
    const w = 200;
    const h = 46;
    buttons.push({
      id: 'resumePlay',
      x: TABLE.x + TABLE.centerX - w * 0.5,
      y: TABLE.y + 408,
      w,
      h,
    });
  }
  return buttons;
}

/**
 * Draw the deep indigo night-market backdrop across the full 1280x800 canvas.
 */
export function drawBackdrop(ctx, time) {
  const grad = ctx.createRadialGradient(
    CANVAS.width * 0.5,
    CANVAS.height * 0.35,
    60,
    CANVAS.width * 0.5,
    CANVAS.height * 0.5,
    780
  );
  grad.addColorStop(0, '#1a1444');
  grad.addColorStop(0.45, '#100d2a');
  grad.addColorStop(1, '#070615');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  // Subtle decorative arcade grid lines in outer margins.
  ctx.save();
  ctx.strokeStyle = 'rgba(66, 214, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < CANVAS.width; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, CANVAS.height);
    ctx.stroke();
  }
  for (let gy = 40; gy < CANVAS.height; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(CANVAS.width, gy);
    ctx.stroke();
  }

  // Soft night-market bokeh lights along top horizon.
  const bokeh = [
    { x: 90, y: 58, r: 44, c: 'rgba(255, 46, 147, 0.09)' },
    { x: 260, y: 120, r: 36, c: 'rgba(255, 138, 43, 0.08)' },
    { x: 1020, y: 90, r: 42, c: 'rgba(34, 229, 255, 0.09)' },
    { x: 1190, y: 150, r: 38, c: 'rgba(255, 211, 78, 0.08)' },
    { x: 150, y: 710, r: 52, c: 'rgba(34, 229, 255, 0.07)' },
    { x: 1130, y: 690, r: 52, c: 'rgba(255, 46, 147, 0.07)' },
  ];
  const pulse = 0.9 + 0.1 * Math.sin(time * 1.4);
  for (const b of bokeh) {
    const rg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r * pulse);
    rg.addColorStop(0, b.c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw a glowing neon line stroke (soft outer bloom + bright inner core).
 */
function drawNeonStroke(ctx, drawPathFn, color, width = 3, glowWidth = 10, alpha = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.24 * alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = glowWidth;
  drawPathFn();
  ctx.stroke();

  ctx.globalAlpha = 0.65 * alpha;
  ctx.lineWidth = width + 2;
  drawPathFn();
  ctx.stroke();

  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, width * 0.45);
  drawPathFn();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the playfield cabinet, interior art, route arrows, and outer neon tubes.
 */
function drawCabinetAndArt(ctx, world) {
  const { table } = world;
  const tiltFlash = world.tilted ? (Math.sin(world.time * 24) > 0 ? 1 : 0.25) : 0;

  // Cabinet exterior bevel frame.
  roundRectPath(ctx, -6, -6, TABLE.width + 12, TABLE.height + 12, 22);
  ctx.fillStyle = '#09091e';
  ctx.fill();
  ctx.strokeStyle = world.tilted ? COLORS.neonRed : 'rgba(130, 146, 215, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Playfield base gradient.
  roundRectPath(ctx, 0, 0, TABLE.width, TABLE.height, 16);
  const bg = ctx.createLinearGradient(0, 0, 0, TABLE.height);
  bg.addColorStop(0, '#131136');
  bg.addColorStop(0.42, '#10102b');
  bg.addColorStop(0.82, '#141133');
  bg.addColorStop(1, '#0a091b');
  ctx.fillStyle = bg;
  ctx.fill();

  // Clip interior playfield decoration to the cabinet interior.
  ctx.save();
  roundRectPath(ctx, 2, 2, TABLE.width - 4, TABLE.height - 4, 14);
  ctx.clip();

  // Ambient center night-market medallion glow.
  const centerGlow = ctx.createRadialGradient(300, 320, 18, 300, 320, 250);
  centerGlow.addColorStop(0, world.multiballActive ? 'rgba(255, 211, 78, 0.16)' : 'rgba(255, 46, 147, 0.11)');
  centerGlow.addColorStop(0.55, 'rgba(34, 229, 255, 0.05)');
  centerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, TABLE.width, TABLE.height);

  // Subtle decorative night-market temple roof arcs & concentric target rings painted on playfield.
  ctx.strokeStyle = 'rgba(255, 138, 43, 0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(300, 380, 145, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(300, 380, 175, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Route guide chevrons pointing to the 3 scoring routes: Left Ramp, Right Ramp, Center Lanterns.
  const pulse = 0.55 + 0.45 * Math.sin(world.time * 4.2);
  drawGuideChevrons(ctx, 166, 336, -0.46, COLORS.neonMagenta, world.rampLit.left ? 1 : 0.48 + 0.35 * pulse);
  drawGuideChevrons(ctx, 434, 336, 0.46, COLORS.neonCyan, world.rampLit.right ? 1 : 0.48 + 0.35 * pulse);
  drawGuideChevrons(ctx, 300, 534, 0, COLORS.neonGold, world.multiballActive ? 1 : 0.45 + 0.35 * pulse);

  // Painted playfield decals (subtle and clear).
  ctx.save();
  drawCenteredText(ctx, '5 LANTERNS  ->  MULTIBALL', 300, 417, {
    font: 'bold 11px "Trebuchet MS", sans-serif',
    fillStyle: world.multiballActive ? COLORS.neonGold : 'rgba(255, 211, 78, 0.72)',
  });
  drawCenteredText(ctx, 'NIGHT MARKET', 300, 594, {
    font: 'bold 13px "Trebuchet MS", sans-serif',
    fillStyle: 'rgba(154, 164, 204, 0.36)',
  });
  ctx.restore();

  // Shooter lane tint and calibration markings.
  ctx.fillStyle = 'rgba(8, 12, 34, 0.58)';
  ctx.fillRect(TABLE.shooterWallX, 172, TABLE.rightWallX - TABLE.shooterWallX, TABLE.drainY - 172);
  for (let ty = 600; ty <= 736; ty += 16) {
    ctx.strokeStyle = ty >= 720 ? 'rgba(255, 211, 78, 0.55)' : 'rgba(122, 135, 184, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(TABLE.shooterWallX + 5, ty);
    ctx.lineTo(TABLE.shooterWallX + 13, ty);
    ctx.moveTo(TABLE.rightWallX - 13, ty);
    ctx.lineTo(TABLE.rightWallX - 5, ty);
    ctx.stroke();
  }

  // Outlane warning decals and inlane arrows.
  drawLaneDecor(ctx, world);

  // Center Drain funnel graphics at bottom so drain is unmistakable in thumbnails.
  ctx.save();
  ctx.fillStyle = '#05040d';
  ctx.beginPath();
  ctx.moveTo(234, 728);
  ctx.lineTo(366, 728);
  ctx.lineTo(352, 760);
  ctx.lineTo(248, 760);
  ctx.closePath();
  ctx.fill();

  const drainGlow = ctx.createLinearGradient(0, 726, 0, 760);
  drainGlow.addColorStop(0, 'rgba(255, 59, 77, 0.0)');
  drainGlow.addColorStop(1, 'rgba(255, 59, 77, 0.35)');
  ctx.fillStyle = drainGlow;
  ctx.fillRect(236, 726, 128, 34);

  drawCenteredText(ctx, 'DRAIN', 300, 747, {
    font: 'bold 11px "Trebuchet MS", sans-serif',
    fillStyle: 'rgba(255, 110, 125, 0.85)',
  });
  ctx.restore();

  // Tilt red strobe overlay when tilted.
  if (world.tilted) {
    ctx.fillStyle = `rgba(255, 40, 60, ${0.14 * tiltFlash})`;
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);
  }
  ctx.restore();

  // Draw glowing outer neon tube following the arch and side walls.
  const archColor = world.tilted ? COLORS.neonRed : COLORS.neonOrange;
  drawNeonStroke(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(TABLE.rightWallX, TABLE.drainY);
      ctx.lineTo(TABLE.rightWallX, TABLE.archCenterY);
      for (let i = 0; i < table.archPoints.length; i++) {
        ctx.lineTo(table.archPoints[i].x, table.archPoints[i].y);
      }
      ctx.lineTo(TABLE.leftWallX, 336);
      ctx.lineTo(TABLE.symLeftX, 424);
      ctx.lineTo(TABLE.symLeftX, 650);
      ctx.lineTo(118, 742);
      ctx.lineTo(236, 756);
    },
    archColor,
    3.2,
    11,
    0.92
  );

  // Right apron bottom neon border.
  drawNeonStroke(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(TABLE.shooterWallX, 650);
      ctx.lineTo(482, 742);
      ctx.lineTo(364, 756);
    },
    COLORS.neonCyan,
    3.0,
    10,
    0.9
  );

  // Shooter lane inner divider wall + one-way wire gate.
  drawNeonStroke(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(TABLE.shooterWallX, 172);
      ctx.lineTo(TABLE.shooterWallX, TABLE.drainY);
      ctx.lineTo(TABLE.rightWallX, TABLE.drainY);
    },
    COLORS.neonCyan,
    2.8,
    9,
    0.85
  );

  // One-way gate wire indicator at top of shooter lane.
  ctx.save();
  ctx.strokeStyle = 'rgba(155, 238, 255, 0.75)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(TABLE.shooterWallX, table.archAtShooterY + 4);
  ctx.lineTo(TABLE.shooterWallX, 170);
  ctx.stroke();
  ctx.restore();
}

function drawGuideChevrons(ctx, x, y, angle, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let i = 0; i < 3; i++) {
    const cy = i * 16 - 16;
    ctx.globalAlpha = alpha * (0.45 + (2 - i) * 0.25);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, cy - 8);
    ctx.lineTo(9, cy + 4);
    ctx.lineTo(0, cy + 1);
    ctx.lineTo(-9, cy + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLaneDecor(ctx, world) {
  // Left & Right outlane hazard highlight.
  const leftOutAlpha = 0.22 + world.outlaneFlash.left * 0.55;
  const rightOutAlpha = 0.22 + world.outlaneFlash.right * 0.55;

  ctx.save();
  ctx.fillStyle = `rgba(255, 59, 77, ${leftOutAlpha * 0.45})`;
  ctx.fillRect(TABLE.symLeftX + 2, 570, 92 - TABLE.symLeftX - 4, 86);
  ctx.fillStyle = `rgba(255, 59, 77, ${rightOutAlpha * 0.45})`;
  ctx.fillRect(508 + 2, 570, TABLE.shooterWallX - 508 - 4, 86);

  drawCenteredText(ctx, 'OUT', 68, 636, {
    font: 'bold 10px "Trebuchet MS", sans-serif',
    fillStyle: `rgba(255, 115, 130, ${0.68 + world.outlaneFlash.left * 0.32})`,
  });
  drawCenteredText(ctx, 'OUT', 532, 636, {
    font: 'bold 10px "Trebuchet MS", sans-serif',
    fillStyle: `rgba(255, 115, 130, ${0.68 + world.outlaneFlash.right * 0.32})`,
  });

  // Inlane safe badges.
  drawCenteredText(ctx, 'IN', 112, 634, {
    font: 'bold 10px "Trebuchet MS", sans-serif',
    fillStyle: 'rgba(60, 242, 166, 0.78)',
  });
  drawCenteredText(ctx, 'IN', 488, 634, {
    font: 'bold 10px "Trebuchet MS", sans-serif',
    fillStyle: 'rgba(60, 242, 166, 0.78)',
  });

  // Inlane / Outlane metal divider rails.
  drawNeonStroke(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(92, 548);
      ctx.lineTo(92, 634);
      ctx.lineTo(211, 686);
    },
    COLORS.neonCyan,
    3,
    8,
    0.86
  );
  drawNeonStroke(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(508, 548);
      ctx.lineTo(508, 634);
      ctx.lineTo(389, 686);
    },
    COLORS.neonCyan,
    3,
    8,
    0.86
  );
  ctx.restore();
}

/**
 * Draw the top 4 N-E-O-N rollover lanes and divider guides.
 */
function drawRollovers(ctx, world) {
  const { table } = world;
  const dividers = [200, 250, 300, 350, 400];
  for (const dx of dividers) {
    drawNeonStroke(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(dx, 92);
        ctx.lineTo(dx, 126);
      },
      COLORS.neonCyan,
      4.5,
      10,
      0.88
    );
  }

  for (const ro of table.rollovers) {
    const lit = world.rolloverLit[ro.id];
    ctx.save();
    roundRectPath(ctx, ro.x - 14, ro.y - 16, 28, 32, 11);
    if (lit) {
      ctx.fillStyle = 'rgba(34, 229, 255, 0.34)';
      ctx.fill();
      ctx.strokeStyle = COLORS.neonCyan;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = COLORS.neonCyan;
      ctx.shadowBlur = 12;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(18, 24, 56, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 145, 200, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    drawCenteredText(ctx, ro.letter, ro.x, ro.y, {
      font: 'bold 16px "Trebuchet MS", sans-serif',
      fillStyle: lit ? '#ffffff' : 'rgba(155, 195, 235, 0.72)',
    });
    ctx.restore();
  }
}

/**
 * Draw the 3 circular neon bumpers with hit flash & concentric drum detailing.
 */
function drawBumpers(ctx, world) {
  for (const bumper of world.table.bumpers) {
    const flash = world.bumperFlash[bumper.id] ?? 0;
    const scale = 1 + flash * 0.16;
    const r = bumper.radius * scale;

    ctx.save();
    // Outer radial glow.
    const glow = ctx.createRadialGradient(bumper.x, bumper.y, r * 0.4, bumper.x, bumper.y, r * 1.9);
    glow.addColorStop(0, flash > 0.1 ? 'rgba(255, 255, 255, 0.55)' : `${bumper.color}44`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Main bumper drum body.
    const bodyGrad = ctx.createRadialGradient(bumper.x - 5, bumper.y - 6, 3, bumper.x, bumper.y, r);
    bodyGrad.addColorStop(0, flash > 0.2 ? '#ffffff' : '#2d265c');
    bodyGrad.addColorStop(0.65, flash > 0.2 ? bumper.color : '#1b1640');
    bodyGrad.addColorStop(1, bumper.color);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Rim & inner neon ring.
    ctx.strokeStyle = flash > 0.2 ? '#ffffff' : bumper.color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, r * 0.66, 0, Math.PI * 2);
    ctx.stroke();

    drawCenteredText(ctx, bumper.label, bumper.x, bumper.y, {
      font: 'bold 13px "Trebuchet MS", sans-serif',
      fillStyle: '#ffffff',
    });
    ctx.restore();
  }
}

/**
 * Draw the central Jackpot star sensor between the lower bumper and the lantern row.
 */
function drawJackpotZone(ctx, world) {
  const jz = world.table.jackpotZone;
  const active = world.jackpotLit;
  const pulse = 0.5 + 0.5 * Math.sin(world.time * 7);
  const flash = world.jackpotFlash;

  ctx.save();
  ctx.translate(jz.x, jz.y);

  if (active || flash > 0) {
    const rg = ctx.createRadialGradient(0, 0, 6, 0, 0, 44 + pulse * 10);
    rg.addColorStop(0, 'rgba(255, 211, 78, 0.55)');
    rg.addColorStop(0.6, 'rgba(255, 46, 147, 0.22)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 44 + pulse * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Star emblem
  ctx.save();
  ctx.rotate(active ? world.time * 1.1 : 0);
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? jz.radius + (active ? 3 : 0) : jz.radius * 0.58;
    const a = (i * Math.PI) / spikes;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = active ? 'rgba(255, 211, 78, 0.28)' : 'rgba(26, 22, 58, 0.65)';
  ctx.fill();
  ctx.strokeStyle = active ? COLORS.neonGold : 'rgba(255, 211, 78, 0.34)';
  ctx.lineWidth = active ? 2.4 : 1.4;
  ctx.stroke();
  ctx.restore();

  drawCenteredText(ctx, active ? 'JACKPOT' : '5000', 0, 0, {
    font: active ? 'bold 9.5px "Trebuchet MS", sans-serif' : 'bold 10px "Trebuchet MS", sans-serif',
    fillStyle: active ? '#fff8cc' : 'rgba(255, 211, 78, 0.55)',
  });
  ctx.restore();
}

/**
 * Draw the 5 horizontal red lantern targets (turning bright gold when lit).
 */
function drawLanternTargets(ctx, world) {
  for (const lantern of world.table.lanterns) {
    const lit = world.lanternLit[lantern.id];
    const flash = world.lanternFlash[lantern.id] ?? 0;
    const r = lantern.radius * (1 + flash * 0.14);

    ctx.save();
    // Ambient lantern aura.
    const aura = ctx.createRadialGradient(lantern.x, lantern.y, 4, lantern.x, lantern.y, r * (lit ? 2.3 : 1.55));
    aura.addColorStop(0, lit ? 'rgba(255, 216, 77, 0.62)' : 'rgba(255, 65, 85, 0.34)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(lantern.x, lantern.y, r * (lit ? 2.3 : 1.55), 0, Math.PI * 2);
    ctx.fill();

    // Small gold tassel underneath.
    ctx.strokeStyle = lit ? '#fff0a0' : '#ff9f43';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lantern.x, lantern.y + r + 1);
    ctx.lineTo(lantern.x, lantern.y + r + 7);
    ctx.stroke();

    // Lantern orb body.
    const orb = ctx.createRadialGradient(lantern.x - 4, lantern.y - 4, 2, lantern.x, lantern.y, r);
    if (lit) {
      orb.addColorStop(0, '#ffffff');
      orb.addColorStop(0.45, COLORS.lanternLitCore);
      orb.addColorStop(1, '#f39c12');
    } else {
      orb.addColorStop(0, COLORS.lanternUnlitCore);
      orb.addColorStop(0.6, COLORS.lanternUnlit);
      orb.addColorStop(1, '#7a0e1d');
    }
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(lantern.x, lantern.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Lantern vertical ribs.
    ctx.strokeStyle = lit ? 'rgba(180, 95, 0, 0.45)' : 'rgba(255, 195, 130, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(lantern.x, lantern.y, r * 0.48, r * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Outer outline.
    ctx.strokeStyle = lit ? '#fff5b5' : '#ff6b7a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lantern.x, lantern.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Top & bottom metallic gold lantern caps.
    ctx.fillStyle = lit ? '#ffe680' : '#d49538';
    ctx.fillRect(lantern.x - 6, lantern.y - r - 2.5, 12, 3.5);
    ctx.fillRect(lantern.x - 5, lantern.y + r - 1, 10, 3.5);
    ctx.restore();
  }
}

/**
 * Draw the elevated left and right neon wireform ramps & glowing entrance gates.
 */
function drawRamps(ctx, world) {
  for (const ramp of world.table.ramps) {
    const lit = world.rampLit[ramp.id];
    const flash = world.rampFlash[ramp.id] ?? 0;
    const pts = ramp.arcPath.points;

    // 1. Subtle drop shadow onto playfield.
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x + 5, p.y + 7);
      else ctx.lineTo(p.x + 5, p.y + 7);
    });
    ctx.stroke();

    // 2. Translucent tinted acrylic ramp deck.
    ctx.strokeStyle = ramp.color;
    ctx.globalAlpha = lit || flash > 0 ? 0.28 + flash * 0.25 : 0.14;
    ctx.lineWidth = 17;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    // 3. Twin metallic wireform rails offset left/right of centerline.
    const leftRail = [];
    const rightRail = [];
    const halfW = 8.5;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const nx = -ty / len;
      const ny = tx / len;
      leftRail.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW });
      rightRail.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW });
    }

    // Periodic wireform rungs for unmistakable elevated ramp read.
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = ramp.color;
    ctx.lineWidth = 1.4;
    for (let i = 4; i < pts.length - 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(leftRail[i].x, leftRail[i].y);
      ctx.lineTo(rightRail[i].x, rightRail[i].y);
      ctx.stroke();
    }

    ctx.globalAlpha = lit || flash > 0 ? 0.95 : 0.65;
    ctx.strokeStyle = flash > 0.15 ? '#ffffff' : ramp.color;
    ctx.lineWidth = 2.1;
    for (const rail of [leftRail, rightRail]) {
      ctx.beginPath();
      rail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }

    // 4. Ramp entrance neon gate badge.
    const gateX = ramp.entry.x;
    const gateY = ramp.entry.y;
    const badgeW = 68;
    const badgeH = 22;
    ctx.globalAlpha = 1;
    roundRectPath(ctx, gateX - badgeW * 0.5, gateY - badgeH * 0.5, badgeW, badgeH, 8);
    ctx.fillStyle = lit || flash > 0 ? `${ramp.color}55` : 'rgba(12, 12, 34, 0.9)';
    ctx.fill();
    ctx.strokeStyle = ramp.color;
    ctx.lineWidth = lit ? 2.4 : 1.7;
    ctx.stroke();
    drawCenteredText(ctx, ramp.id === 'left' ? 'NOODLE' : 'BAO', gateX, gateY, {
      font: 'bold 10.5px "Trebuchet MS", sans-serif',
      fillStyle: '#ffffff',
    });
    ctx.restore();
  }
}

/**
 * Draw rubber rebound posts and slingshot triangles.
 */
function drawSlingshotsAndPosts(ctx, world) {
  for (const sling of world.table.slingshots) {
    const flash = world.slingshotFlash[sling.id] ?? 0;
    const [p0, p1, p2] = sling.points;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.closePath();

    ctx.fillStyle = flash > 0.15 ? 'rgba(255, 211, 78, 0.52)' : 'rgba(255, 138, 43, 0.18)';
    ctx.fill();
    ctx.strokeStyle = flash > 0.15 ? '#ffffff' : COLORS.neonOrange;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Highlight active kicking face in bright magenta/gold.
    drawNeonStroke(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
      },
      flash > 0.15 ? COLORS.neonGold : COLORS.neonMagenta,
      3.5,
      10,
      0.95
    );

    // Corner rivets.
    for (const pt of sling.points) {
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const post of world.table.posts) {
    ctx.save();
    ctx.fillStyle = '#1c1d3d';
    ctx.beginPath();
    ctx.arc(post.x, post.y, post.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = post.color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(post.x - 1.5, post.y - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draw both tapered neon flippers with pivot caps.
 */
function drawFlippers(ctx, world) {
  const disabled = world.tilted;
  for (const side of ['left', 'right']) {
    const f = world.flippers[side];
    ctx.save();
    ctx.translate(f.pivotX, f.pivotY);
    ctx.rotate(f.angle);

    const r0 = f.pivotRadius;
    const r1 = f.tipRadius;
    const len = f.length;

    // Tapered capsule silhouette.
    ctx.beginPath();
    ctx.arc(0, 0, r0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(len, 0, r1, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, -r0, len, r0);
    if (disabled) {
      grad.addColorStop(0, '#4a3d52');
      grad.addColorStop(1, '#2b2434');
    } else {
      grad.addColorStop(0, '#ff8e3c');
      grad.addColorStop(0.55, '#ff5370');
      grad.addColorStop(1, '#ffd866');
    }
    ctx.fillStyle = grad;
    ctx.shadowColor = disabled ? 'transparent' : COLORS.neonOrange;
    ctx.shadowBlur = disabled ? 0 : 12;
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = disabled ? '#776885' : '#fff2d6';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner glowing spine.
    ctx.strokeStyle = disabled ? 'rgba(150, 140, 165, 0.35)' : 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(len - 5, 0);
    ctx.stroke();

    // Pivot bolt cap.
    ctx.fillStyle = '#dce4ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draw the manual spring plunger inside the shooter lane.
 */
function drawPlunger(ctx, world) {
  const pullPx = world.plungerPull * LAUNCHER.maxPullOffset;
  const headY = LAUNCHER.restY + pullPx;
  const bottomY = TABLE.drainY - 2;
  const cx = TABLE.shooterCenterX;

  ctx.save();
  // Coiled spring.
  const coils = 7;
  ctx.strokeStyle = world.plungerPull > 0.8 ? COLORS.neonGold : '#94a6d8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, headY + 8);
  const span = Math.max(8, bottomY - (headY + 8));
  for (let i = 1; i <= coils; i++) {
    const sy = headY + 8 + (span * i) / coils;
    const sx = cx + (i % 2 === 0 ? -9 : 9);
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(cx, bottomY);
  ctx.stroke();

  // Plunger strike head.
  roundRectPath(ctx, cx - 14, headY, 28, 10, 4);
  ctx.fillStyle = world.plungerPull > 0.8 ? COLORS.neonGold : COLORS.neonOrange;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw active balls with luminous trails and glossy metallic reflections.
 */
function drawBalls(ctx, world, onRampOnly) {
  for (const ball of world.balls) {
    const isElevated = Boolean(ball.onRamp);
    if (onRampOnly !== isElevated) continue;

    ctx.save();
    // Luminous motion trail.
    if (ball.trail.length > 1) {
      for (let i = 1; i < ball.trail.length; i++) {
        const frac = i / ball.trail.length;
        const prev = ball.trail[i - 1];
        const curr = ball.trail[i];
        ctx.strokeStyle = world.multiballActive ? COLORS.neonGold : COLORS.neonCyan;
        ctx.globalAlpha = frac * 0.45;
        ctx.lineWidth = ball.r * 1.45 * frac;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Subtle visibility halo (especially crisp when resting in shooter lane on cover screen).
    const haloR = ball.restingOnPlunger ? ball.r * 2.5 : ball.r * 1.95;
    const halo = ctx.createRadialGradient(ball.x, ball.y, ball.r * 0.4, ball.x, ball.y, haloR);
    halo.addColorStop(0, world.multiballActive ? 'rgba(255, 224, 112, 0.55)' : 'rgba(130, 238, 255, 0.50)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Metallic pinball sphere.
    const sphere = ctx.createRadialGradient(
      ball.x - ball.r * 0.35,
      ball.y - ball.r * 0.35,
      1.5,
      ball.x,
      ball.y,
      ball.r
    );
    sphere.addColorStop(0, '#ffffff');
    sphere.addColorStop(0.45, world.multiballActive ? '#ffe9a8' : '#d5f3ff');
    sphere.addColorStop(0.85, '#6d88b8');
    sphere.addColorStop(1, '#2d3b66');
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draw shockwave rings, impact sparks, and floating score popups.
 */
function drawEffects(ctx, world) {
  ctx.save();
  for (const r of world.rings) {
    const t = Math.min(1, r.elapsed / r.duration);
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3.2 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const p of world.particles) {
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  for (const pop of world.popups) {
    const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
    ctx.globalAlpha = alpha;
    drawCenteredText(ctx, pop.text, pop.x, pop.y, {
      font: `bold ${pop.size}px "Trebuchet MS", sans-serif`,
      fillStyle: pop.color,
      strokeStyle: '#09081b',
      lineWidth: 3.5,
    });
  }
  ctx.restore();
}

/**
 * Draw contextual banners (start prompt, active callout banner, pause overlay, or game-over card).
 */
function drawPlayfieldOverlays(ctx, world) {
  if (world.mode === 'start') {
    // Sleek compact prompt positioned cleanly in open mid-lower playfield so every table element stays visible.
    const bw = 354;
    const bh = 68;
    const bx = TABLE.centerX - bw * 0.5;
    const by = 434;
    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 14);
    ctx.fillStyle = 'rgba(11, 10, 32, 0.88)';
    ctx.fill();
    ctx.strokeStyle = COLORS.neonGold;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = COLORS.neonOrange;
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.shadowBlur = 0;

    drawCenteredStack(
      ctx,
      [
        {
          text: 'NEON NIGHT MARKET',
          font: 'bold 21px "Trebuchet MS", sans-serif',
          fillStyle: COLORS.neonGold,
          glowColor: 'rgba(255, 138, 43, 0.85)',
          glowBlur: 10,
        },
        {
          text: 'PRESS SPACE OR CLICK TO PLAY',
          font: 'bold 12px "Trebuchet MS", sans-serif',
          fillStyle: COLORS.neonCyan,
        },
      ],
      TABLE.centerX,
      by + bh * 0.5,
      8
    );

    // Clean badge inside the shooter lane right above the ready ball, touching no rails.
    const tagW = 34;
    const tagH = 26;
    const tagX = TABLE.shooterCenterX - tagW * 0.5;
    const tagY = 656;
    roundRectPath(ctx, tagX, tagY, tagW, tagH, 6);
    ctx.fillStyle = 'rgba(11, 16, 44, 0.92)';
    ctx.fill();
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawCenteredStack(
      ctx,
      [
        { text: 'BALL', font: 'bold 8.5px "Trebuchet MS", sans-serif', fillStyle: '#d6f7ff' },
        { text: '▼', font: 'bold 8.5px "Trebuchet MS", sans-serif', fillStyle: COLORS.neonGold },
      ],
      TABLE.shooterCenterX,
      tagY + tagH * 0.5,
      2
    );
    ctx.restore();
    return;
  }

  if (world.mode === 'playing' && world.bannerTimer > 0 && world.bannerText) {
    const alpha = Math.min(1, world.bannerTimer * 2.2);
    const bw = 358;
    const bh = 58;
    const bx = TABLE.centerX - bw * 0.5;
    const by = 438;
    ctx.save();
    ctx.globalAlpha = alpha;
    roundRectPath(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = 'rgba(10, 10, 30, 0.86)';
    ctx.fill();
    ctx.strokeStyle = world.bannerColor;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = world.bannerColor;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;

    drawCenteredStack(
      ctx,
      [
        {
          text: world.bannerText,
          font: 'bold 19px "Trebuchet MS", sans-serif',
          fillStyle: world.bannerColor,
        },
        {
          text: world.bannerSub || '',
          font: 'bold 11px "Trebuchet MS", sans-serif',
          fillStyle: '#e6ecff',
        },
      ].filter((item) => item.text.length > 0),
      TABLE.centerX,
      by + bh * 0.5,
      6
    );
    ctx.restore();
    return;
  }

  if (world.mode === 'paused') {
    const cw = 320;
    const ch = 180;
    const cx = TABLE.centerX - cw * 0.5;
    const cy = 290;
    ctx.save();
    roundRectPath(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = 'rgba(9, 9, 28, 0.92)';
    ctx.fill();
    ctx.strokeStyle = COLORS.neonCyan;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawCenteredStack(
      ctx,
      [
        { text: 'PAUSED', font: 'bold 30px "Trebuchet MS", sans-serif', fillStyle: COLORS.neonCyan },
        { text: 'PRESS P TO RESUME', font: 'bold 13px "Trebuchet MS", sans-serif', fillStyle: COLORS.textMuted },
      ],
      TABLE.centerX,
      cy + 62,
      10
    );

    const btnW = 200;
    const btnH = 46;
    const btnX = TABLE.centerX - btnW * 0.5;
    const btnY = 408;
    roundRectPath(ctx, btnX, btnY, btnW, btnH, 10);
    ctx.fillStyle = COLORS.neonCyan;
    ctx.fill();
    drawCenteredText(ctx, 'RESUME GAME', TABLE.centerX, btnY + btnH * 0.5, {
      font: 'bold 15px "Trebuchet MS", sans-serif',
      fillStyle: '#08081c',
    });
    ctx.restore();
    return;
  }

  if (world.mode === 'gameover') {
    const cw = 412;
    const ch = 310;
    const cx = TABLE.centerX - cw * 0.5;
    const cy = 212;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 5, 16, 0.52)';
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);

    roundRectPath(ctx, cx, cy, cw, ch, 18);
    ctx.fillStyle = 'rgba(12, 11, 34, 0.95)';
    ctx.fill();
    ctx.strokeStyle = COLORS.neonMagenta;
    ctx.lineWidth = 2.8;
    ctx.shadowColor = COLORS.neonMagenta;
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.shadowBlur = 0;

    drawCenteredText(ctx, 'GAME OVER', TABLE.centerX, cy + 44, {
      font: 'bold 34px "Trebuchet MS", sans-serif',
      fillStyle: COLORS.neonMagenta,
    });

    // Final score container.
    roundRectPath(ctx, cx + 28, cy + 74, cw - 56, 78, 12);
    ctx.fillStyle = 'rgba(22, 19, 54, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 211, 78, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawCenteredStack(
      ctx,
      [
        { text: 'FINAL SCORE', font: 'bold 11.5px "Trebuchet MS", sans-serif', fillStyle: COLORS.textMuted },
        {
          text: world.score.toLocaleString('en-US'),
          font: 'bold 34px "Trebuchet MS", monospace',
          fillStyle: COLORS.neonGold,
        },
      ],
      TABLE.centerX,
      cy + 113,
      6
    );

    // High score + run stats row.
    drawCenteredText(
      ctx,
      `HIGH SCORE  ${world.highScore.toLocaleString('en-US')}`,
      TABLE.centerX,
      cy + 178,
      {
        font: 'bold 15px "Trebuchet MS", sans-serif',
        fillStyle: COLORS.neonCyan,
      }
    );

    drawCenteredText(
      ctx,
      `MAX COMBO ×${Math.max(1, Math.min(4, world.maxComboReached))}   ·   RAMPS ${world.rampsCompleted}   ·   BUMPERS ${world.stats.bumperHits}`,
      TABLE.centerX,
      cy + 206,
      {
        font: 'bold 11.5px "Trebuchet MS", sans-serif',
        fillStyle: COLORS.textMuted,
      }
    );

    // PLAY AGAIN button (true centered).
    const btnW = 220;
    const btnH = 48;
    const btnX = TABLE.centerX - btnW * 0.5;
    const btnY = 444;
    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
    btnGrad.addColorStop(0, '#ff8a2b');
    btnGrad.addColorStop(1, '#ff2e93');
    roundRectPath(ctx, btnX, btnY, btnW, btnH, 12);
    ctx.fillStyle = btnGrad;
    ctx.shadowColor = 'rgba(255, 46, 147, 0.55)';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff0d4';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawCenteredText(ctx, 'PLAY AGAIN', TABLE.centerX, btnY + btnH * 0.5, {
      font: 'bold 17px "Trebuchet MS", sans-serif',
      fillStyle: '#ffffff',
    });
    ctx.restore();
  }
}

/**
 * Render the entire Neon Night Market playfield into its centered 600x760 frame.
 */
export function renderPlayfield(ctx, world) {
  ctx.save();
  ctx.translate(TABLE.x + world.shakeX, TABLE.y + world.shakeY);

  drawCabinetAndArt(ctx, world);
  drawRollovers(ctx, world);
  drawBumpers(ctx, world);
  drawJackpotZone(ctx, world);
  drawLanternTargets(ctx, world);
  drawSlingshotsAndPosts(ctx, world);
  drawPlunger(ctx, world);
  drawFlippers(ctx, world);

  // Surface-level balls render beneath overhead ramps; ramp-riding balls render on top.
  drawBalls(ctx, world, false);
  drawRamps(ctx, world);
  drawBalls(ctx, world, true);

  drawEffects(ctx, world);
  drawPlayfieldOverlays(ctx, world);

  ctx.restore();
}
