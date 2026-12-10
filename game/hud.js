// Neon Night Market — Left and right sidebar HUD with true-centered text containers.

import { COLORS, LAYOUT, RULES } from './config.js';
import { drawCenteredStack, drawCenteredText, roundRectPath } from './render.js';

/**
 * Draw a styled translucent neon HUD panel card.
 */
function drawPanel(ctx, x, y, w, h, borderColor = COLORS.panelBorder) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.fillStyle = COLORS.panelBg;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

/**
 * Return clickable HUD button rectangles on the right sidebar.
 */
export function getHudButtons() {
  const rp = LAYOUT.rightPanel;
  const y = 704;
  const h = 76;
  const pad = 12;
  const gap = 8;
  const innerW = rp.w - pad * 2;
  const btnW = (innerW - gap * 2) / 3;
  const btnH = 44;
  const btnY = y + (h - btnH) * 0.5;
  return [
    { id: 'pause', x: rp.x + pad, y: btnY, w: btnW, h: btnH },
    { id: 'mute', x: rp.x + pad + btnW + gap, y: btnY, w: btnW, h: btnH },
    { id: 'restart', x: rp.x + pad + (btnW + gap) * 2, y: btnY, w: btnW, h: btnH },
  ];
}

/**
 * Draw a tiny decorative red/gold night-market lantern icon inside the HUD.
 */
function drawMiniLantern(ctx, cx, cy, r, lit) {
  ctx.save();
  if (lit) {
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2);
    glow.addColorStop(0, 'rgba(255, 212, 71, 0.7)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? COLORS.lanternLit : COLORS.lanternUnlit;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lit ? '#fff5b8' : '#ff7b89';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = lit ? '#ffe680' : '#c98830';
  ctx.fillRect(cx - r * 0.45, cy - r - 1.5, r * 0.9, 2.2);
  ctx.fillRect(cx - r * 0.4, cy + r - 0.5, r * 0.8, 2.2);
  ctx.restore();
}

/**
 * Render the left sidebar: Neon Night Market sign, 3 Reward Routes, N-E-O-N lamps, and controls.
 */
function drawLeftSidebar(ctx, world) {
  const lp = LAYOUT.leftPanel;
  const cx = lp.x + lp.w * 0.5;

  // 1. Title Sign Panel (y: 20..146, h: 126)
  drawPanel(ctx, lp.x, 20, lp.w, 126, 'rgba(255, 138, 43, 0.58)');
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 211, 78, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(lp.x + 28, 22);
  ctx.lineTo(lp.x + 28, 46);
  ctx.moveTo(lp.x + lp.w - 28, 22);
  ctx.lineTo(lp.x + lp.w - 28, 46);
  ctx.stroke();
  ctx.restore();
  drawMiniLantern(ctx, lp.x + 28, 56, 9, true);
  drawMiniLantern(ctx, lp.x + lp.w - 28, 56, 9, true);
  drawCenteredStack(
    ctx,
    [
      {
        text: 'NEON',
        font: 'bold 31px "Trebuchet MS", sans-serif',
        fillStyle: COLORS.neonMagenta,
        glowColor: 'rgba(255, 46, 147, 0.8)',
        glowBlur: 14,
      },
      {
        text: 'NIGHT MARKET',
        font: 'bold 24px "Trebuchet MS", sans-serif',
        fillStyle: COLORS.neonGold,
        glowColor: 'rgba(255, 138, 43, 0.75)',
        glowBlur: 12,
      },
      {
        text: 'PINBALL ARCADE',
        font: 'bold 11.5px "Trebuchet MS", sans-serif',
        fillStyle: COLORS.neonCyan,
      },
    ],
    cx,
    20 + 63,
    8
  );

  // 2. Three Reward Routes Panel (y: 162..462, h: 300)
  drawPanel(ctx, lp.x, 162, lp.w, 300, 'rgba(255, 46, 147, 0.42)');
  roundRectPath(ctx, lp.x + 22, 174, lp.w - 44, 28, 8);
  ctx.fillStyle = 'rgba(255, 46, 147, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 46, 147, 0.52)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  drawCenteredText(ctx, '3 REWARD ROUTES', cx, 188, {
    font: 'bold 12px "Trebuchet MS", sans-serif',
    fillStyle: '#ffd4ec',
  });

  // Route 1: Left Ramp
  drawRouteCard(ctx, {
    x: lp.x + 14,
    y: 214,
    w: lp.w - 28,
    h: 66,
    color: COLORS.neonMagenta,
    lit: world.rampLit.left,
    title: 'LEFT RAMP · NOODLE',
    sub: world.lastRampId === 'left' && world.rampComboTimer > 0
      ? `SHOOT RIGHT IN ${world.rampComboTimer.toFixed(1)}s`
      : '+250 PTS · 6s CROSS COMBO',
  });

  // Route 2: Right Ramp
  drawRouteCard(ctx, {
    x: lp.x + 14,
    y: 290,
    w: lp.w - 28,
    h: 66,
    color: COLORS.neonCyan,
    lit: world.rampLit.right,
    title: 'RIGHT RAMP · BAO',
    sub: world.lastRampId === 'right' && world.rampComboTimer > 0
      ? `SHOOT LEFT IN ${world.rampComboTimer.toFixed(1)}s`
      : '+250 PTS · 6s CROSS COMBO',
  });

  // Route 3: 5-Lantern Bank -> Multiball + Jackpot
  const rx = lp.x + 14;
  const ry = 366;
  const rw = lp.w - 28;
  const rh = 84;
  roundRectPath(ctx, rx, ry, rw, rh, 10);
  ctx.fillStyle = world.multiballActive ? 'rgba(255, 211, 78, 0.16)' : 'rgba(20, 18, 48, 0.85)';
  ctx.fill();
  ctx.strokeStyle = world.multiballActive ? COLORS.neonGold : 'rgba(255, 138, 43, 0.45)';
  ctx.lineWidth = world.multiballActive ? 2 : 1.4;
  ctx.stroke();

  drawCenteredText(ctx, 'LANTERN BANK · MULTIBALL', cx, ry + 18, {
    font: 'bold 12px "Trebuchet MS", sans-serif',
    fillStyle: world.multiballActive ? COLORS.neonGold : '#ffd5a8',
  });

  // 5 live mini-lantern indicators
  for (let i = 0; i < 5; i++) {
    const lx = cx + (i - 2) * 38;
    drawMiniLantern(ctx, lx, ry + 45, 8.5, world.lanternLit[i]);
  }

  drawCenteredText(
    ctx,
    world.jackpotLit ? 'JACKPOT LIT · +5000!' : 'LIGHT ALL 5 → 2 BALLS + JACKPOT',
    cx,
    ry + 71,
    {
      font: 'bold 10.5px "Trebuchet MS", sans-serif',
      fillStyle: world.jackpotLit ? COLORS.neonGold : COLORS.textMuted,
    }
  );

  // 3. Top N-E-O-N Rollovers Panel (y: 478..576, h: 98)
  drawPanel(ctx, lp.x, 478, lp.w, 98, 'rgba(34, 229, 255, 0.42)');
  drawCenteredText(ctx, 'TOP ROLLOVERS · +1× MULT', cx, 498, {
    font: 'bold 11.5px "Trebuchet MS", sans-serif',
    fillStyle: COLORS.neonCyan,
  });
  const letters = ['N', 'E', 'O', 'N'];
  for (let i = 0; i < 4; i++) {
    const boxW = 46;
    const boxH = 42;
    const gap = 14;
    const startX = cx - (boxW * 4 + gap * 3) * 0.5;
    const bx = startX + i * (boxW + gap);
    const by = 518;
    const lit = world.rolloverLit[i];
    roundRectPath(ctx, bx, by, boxW, boxH, 9);
    ctx.fillStyle = lit ? 'rgba(34, 229, 255, 0.30)' : 'rgba(18, 22, 52, 0.9)';
    ctx.fill();
    ctx.strokeStyle = lit ? COLORS.neonCyan : 'rgba(122, 135, 184, 0.4)';
    ctx.lineWidth = lit ? 2.2 : 1.4;
    ctx.stroke();
    drawCenteredText(ctx, letters[i], bx + boxW * 0.5, by + boxH * 0.5, {
      font: 'bold 20px "Trebuchet MS", sans-serif',
      fillStyle: lit ? '#ffffff' : 'rgba(154, 164, 204, 0.65)',
    });
  }

  // 4. Controls Reference Panel (y: 592..780, h: 188)
  drawPanel(ctx, lp.x, 592, lp.w, 188, 'rgba(122, 135, 184, 0.36)');
  drawCenteredText(ctx, 'CONTROLS', cx, 614, {
    font: 'bold 12px "Trebuchet MS", sans-serif',
    fillStyle: COLORS.textPrimary,
  });

  const rows = [
    { key: 'Z / ←', desc: 'Left Flipper' },
    { key: '/ / →', desc: 'Right Flipper' },
    { key: 'SPACE', desc: 'Hold & Release Plunger' },
    { key: 'A W D', desc: 'Nudge Left / Up / Right' },
    { key: 'P · M · R', desc: 'Pause · Mute · Restart' },
  ];
  let rowY = 635;
  for (const row of rows) {
    const keyW = 86;
    const keyH = 22;
    const keyX = lp.x + 18;
    roundRectPath(ctx, keyX, rowY, keyW, keyH, 6);
    ctx.fillStyle = 'rgba(34, 229, 255, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 229, 255, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawCenteredText(ctx, row.key, keyX + keyW * 0.5, rowY + keyH * 0.5, {
      font: 'bold 11px "Trebuchet MS", monospace',
      fillStyle: '#d6f7ff',
    });

    const descCx = keyX + keyW + (lp.w - 36 - keyW) * 0.5;
    drawCenteredText(ctx, row.desc, descCx, rowY + keyH * 0.5, {
      font: '12px "Trebuchet MS", sans-serif',
      fillStyle: COLORS.textMuted,
    });
    rowY += 27;
  }
}

function drawRouteCard(ctx, cfg) {
  ctx.save();
  roundRectPath(ctx, cfg.x, cfg.y, cfg.w, cfg.h, 10);
  ctx.fillStyle = cfg.lit ? `${cfg.color}24` : 'rgba(18, 17, 46, 0.85)';
  ctx.fill();
  ctx.strokeStyle = cfg.lit ? cfg.color : `${cfg.color}55`;
  ctx.lineWidth = cfg.lit ? 2 : 1.3;
  ctx.stroke();

  // Status indicator orb on left side.
  const dotX = cfg.x + 18;
  const dotY = cfg.y + cfg.h * 0.5;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = cfg.lit ? cfg.color : 'rgba(90, 100, 140, 0.45)';
  ctx.fill();
  ctx.strokeStyle = cfg.lit ? '#ffffff' : 'rgba(180, 195, 230, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const textCx = cfg.x + 30 + (cfg.w - 36) * 0.5;
  drawCenteredStack(
    ctx,
    [
      { text: cfg.title, font: 'bold 12.5px "Trebuchet MS", sans-serif', fillStyle: cfg.lit ? '#ffffff' : '#e0e6ff' },
      { text: cfg.sub, font: 'bold 10.5px "Trebuchet MS", sans-serif', fillStyle: cfg.lit ? cfg.color : COLORS.textMuted },
    ],
    textCx,
    cfg.y + cfg.h * 0.5,
    7
  );
  ctx.restore();
}

/**
 * Render the right sidebar: Scoreboard, Balls, Multiplier & Combo, Tilt Meter, Plunger Gauge & Buttons.
 */
function drawRightSidebar(ctx, world, audio) {
  const rp = LAYOUT.rightPanel;
  const cx = rp.x + rp.w * 0.5;

  // 1. Scoreboard Panel (y: 20..168, h: 148)
  drawPanel(ctx, rp.x, 20, rp.w, 148, 'rgba(255, 211, 78, 0.58)');
  drawCenteredText(ctx, 'SCORE', cx, 44, {
    font: 'bold 13px "Trebuchet MS", sans-serif',
    fillStyle: COLORS.neonCyan,
  });

  // Recessed LED score screen with auto-fit font so large scores never clip.
  const ledX = rp.x + 16;
  const ledY = 60;
  const ledW = rp.w - 32;
  const ledH = 64;
  roundRectPath(ctx, ledX, ledY, ledW, ledH, 10);
  ctx.fillStyle = '#070615';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 211, 78, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const scoreStr = world.score.toLocaleString('en-US');
  const scoreFontSize = scoreStr.length >= 9 ? 30 : scoreStr.length >= 7 ? 36 : 42;
  ctx.save();
  ctx.shadowColor = 'rgba(255, 211, 78, 0.65)';
  ctx.shadowBlur = 12;
  drawCenteredText(ctx, scoreStr, cx, ledY + ledH * 0.5, {
    font: `bold ${scoreFontSize}px "Trebuchet MS", monospace`,
    fillStyle: COLORS.neonGold,
  });
  ctx.restore();

  drawCenteredText(ctx, `HIGH SCORE  ${world.highScore.toLocaleString('en-US')}`, cx, 146, {
    font: 'bold 12px "Trebuchet MS", monospace',
    fillStyle: COLORS.textMuted,
  });

  // 2. Balls Remaining Panel (y: 184..290, h: 106)
  drawPanel(ctx, rp.x, 184, rp.w, 106, 'rgba(34, 229, 255, 0.44)');
  drawCenteredText(
    ctx,
    world.multiballActive ? 'MULTIBALL ACTIVE!' : 'BALLS REMAINING',
    cx,
    206,
    {
      font: 'bold 12px "Trebuchet MS", sans-serif',
      fillStyle: world.multiballActive ? COLORS.neonGold : COLORS.neonCyan,
    }
  );

  for (let i = 0; i < RULES.startingBalls; i++) {
    const bx = cx + (i - 1) * 52;
    const by = 242;
    const active = i < world.ballsRemaining;
    ctx.save();
    if (active) {
      const sp = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, 13);
      sp.addColorStop(0, '#ffffff');
      sp.addColorStop(0.5, world.multiballActive ? '#ffe28a' : '#a8efff');
      sp.addColorStop(1, '#4b6ca8');
      ctx.fillStyle = sp;
      ctx.shadowColor = world.multiballActive ? COLORS.neonGold : COLORS.neonCyan;
      ctx.shadowBlur = 10;
    } else {
      ctx.fillStyle = 'rgba(40, 44, 78, 0.7)';
    }
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(110, 120, 165, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  const ballCaption = world.mode === 'gameover'
    ? 'NO BALLS LEFT'
    : world.balls.length > 1
      ? `${world.balls.length} BALLS IN PLAY`
      : `BALL ${world.ballNumber} OF ${RULES.startingBalls}`;
  drawCenteredText(ctx, ballCaption, cx, 273, {
    font: 'bold 11.5px "Trebuchet MS", sans-serif',
    fillStyle: COLORS.textPrimary,
  });

  // 3. Multiplier & Combo Panel (y: 306..432, h: 126)
  drawPanel(ctx, rp.x, 306, rp.w, 126, 'rgba(255, 46, 147, 0.44)');
  const cardW = (rp.w - 42) * 0.5;
  const cardH = 68;
  const leftCardX = rp.x + 15;
  const rightCardX = leftCardX + cardW + 12;
  const cardY = 320;

  // Table Multiplier subcard
  roundRectPath(ctx, leftCardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = 'rgba(34, 229, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 229, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawCenteredStack(
    ctx,
    [
      { text: 'TABLE MULT', font: 'bold 10.5px "Trebuchet MS", sans-serif', fillStyle: COLORS.textMuted },
      { text: `×${world.multiplier}`, font: 'bold 28px "Trebuchet MS", monospace', fillStyle: COLORS.neonCyan },
    ],
    leftCardX + cardW * 0.5,
    cardY + cardH * 0.5,
    5
  );

  // Combo Multiplier subcard
  const comboActive = world.comboTimer > 0 && world.comboCount > 0;
  roundRectPath(ctx, rightCardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = comboActive ? 'rgba(255, 46, 147, 0.22)' : 'rgba(255, 46, 147, 0.08)';
  ctx.fill();
  ctx.strokeStyle = comboActive ? COLORS.neonMagenta : 'rgba(255, 46, 147, 0.36)';
  ctx.lineWidth = comboActive ? 1.8 : 1.3;
  ctx.stroke();
  drawCenteredStack(
    ctx,
    [
      {
        text: comboActive ? `COMBO ${world.comboCount} HIT` : 'COMBO',
        font: 'bold 10.5px "Trebuchet MS", sans-serif',
        fillStyle: comboActive ? '#ffd4ec' : COLORS.textMuted,
      },
      {
        text: `×${world.comboMultiplier}`,
        font: 'bold 28px "Trebuchet MS", monospace',
        fillStyle: comboActive ? COLORS.neonMagenta : 'rgba(255, 130, 190, 0.55)',
      },
    ],
    rightCardX + cardW * 0.5,
    cardY + cardH * 0.5,
    5
  );

  // Combo countdown bar
  const barX = rp.x + 16;
  const barY = 402;
  const barW = rp.w - 32;
  const barH = 14;
  roundRectPath(ctx, barX, barY, barW, barH, 7);
  ctx.fillStyle = '#090920';
  ctx.fill();
  const comboFrac = Math.max(0, Math.min(1, world.comboTimer / RULES.comboWindowSec));
  if (comboFrac > 0) {
    roundRectPath(ctx, barX, barY, Math.max(12, barW * comboFrac), barH, 7);
    ctx.fillStyle = COLORS.neonMagenta;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 46, 147, 0.38)';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, barX, barY, barW, barH, 7);
  ctx.stroke();

  // 4. Tilt Meter Panel (y: 448..560, h: 112)
  const tiltBorder = world.tilted
    ? COLORS.neonRed
    : world.tiltLevel >= 2
      ? COLORS.neonOrange
      : 'rgba(60, 242, 166, 0.42)';
  drawPanel(ctx, rp.x, 448, rp.w, 112, tiltBorder);
  drawCenteredText(ctx, 'NUDGE · TILT METER', cx, 470, {
    font: 'bold 12px "Trebuchet MS", sans-serif',
    fillStyle: COLORS.textPrimary,
  });

  const segW = 78;
  const segH = 26;
  const segGap = 12;
  const segStartX = cx - (segW * 3 + segGap * 2) * 0.5;
  const segColors = [COLORS.neonGreen, COLORS.neonOrange, COLORS.neonRed];
  const segLabels = ['1', '2', 'TILT'];
  for (let i = 0; i < 3; i++) {
    const sx = segStartX + i * (segW + segGap);
    const sy = 488;
    const lit = world.tilted || i < world.tiltLevel;
    roundRectPath(ctx, sx, sy, segW, segH, 7);
    ctx.fillStyle = lit ? segColors[i] : 'rgba(22, 24, 54, 0.9)';
    ctx.fill();
    ctx.strokeStyle = lit ? '#ffffff' : 'rgba(122, 135, 184, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawCenteredText(ctx, segLabels[i], sx + segW * 0.5, sy + segH * 0.5, {
      font: 'bold 11.5px "Trebuchet MS", sans-serif',
      fillStyle: lit ? '#08071a' : COLORS.textMuted,
    });
  }

  const tiltStatus = world.tilted
    ? `TILTED! LOCKED ${world.tiltTimer.toFixed(1)}s`
    : world.tiltLevel === 2
      ? 'DANGER — NEXT NUDGE TILTS'
      : world.tiltLevel === 1
        ? 'CAUTION — 1 NUDGE USED'
        : 'SAFE — A / W / D TO NUDGE';
  drawCenteredText(ctx, tiltStatus, cx, 538, {
    font: 'bold 11px "Trebuchet MS", sans-serif',
    fillStyle: world.tilted ? COLORS.neonRed : world.tiltLevel === 2 ? COLORS.neonOrange : COLORS.neonGreen,
  });

  // 5. Plunger Power & Live Status Panel (y: 576..688, h: 112)
  drawPanel(ctx, rp.x, 576, rp.w, 112, 'rgba(255, 138, 43, 0.45)');
  drawCenteredText(ctx, 'PLUNGER POWER · SKILL SHOT', cx, 598, {
    font: 'bold 11.5px "Trebuchet MS", sans-serif',
    fillStyle: COLORS.neonOrange,
  });

  const pBarX = rp.x + 18;
  const pBarY = 616;
  const pBarW = rp.w - 36;
  const pBarH = 22;
  roundRectPath(ctx, pBarX, pBarY, pBarW, pBarH, 8);
  ctx.fillStyle = '#090920';
  ctx.fill();

  // Golden skill-shot sweet spot zone (82%..100%).
  const sweetX = pBarX + pBarW * 0.82;
  ctx.fillStyle = 'rgba(255, 211, 78, 0.22)';
  ctx.fillRect(sweetX, pBarY + 2, pBarW * 0.18 - 2, pBarH - 4);

  if (world.plungerPull > 0.01) {
    const fillW = Math.max(10, pBarW * world.plungerPull);
    const pGrad = ctx.createLinearGradient(pBarX, pBarY, pBarX + pBarW, pBarY);
    pGrad.addColorStop(0, COLORS.neonCyan);
    pGrad.addColorStop(0.75, COLORS.neonOrange);
    pGrad.addColorStop(1, COLORS.neonGold);
    roundRectPath(ctx, pBarX, pBarY, fillW, pBarH, 8);
    ctx.fillStyle = pGrad;
    ctx.fill();
  }
  roundRectPath(ctx, pBarX, pBarY, pBarW, pBarH, 8);
  ctx.strokeStyle = 'rgba(255, 138, 43, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const statusMsg = world.bannerTimer > 0 && world.bannerText
    ? world.bannerText
    : world.jackpotLit
      ? 'JACKPOT ACTIVE · AIM CENTER'
      : world.balls.some((b) => b.restingOnPlunger)
        ? 'HOLD SPACE OR DRAG LANE'
        : 'AIM RAMPS & LANTERNS!';
  drawCenteredText(ctx, statusMsg, cx, 663, {
    font: 'bold 11.5px "Trebuchet MS", sans-serif',
    fillStyle: world.jackpotLit ? COLORS.neonGold : '#e3e8ff',
  });

  // 6. Bottom Interactive Control Buttons (y: 704..780, h: 76)
  drawPanel(ctx, rp.x, 704, rp.w, 76, 'rgba(122, 135, 184, 0.36)');
  const buttons = getHudButtons();
  const labels = [
    world.mode === 'paused' ? 'RESUME' : world.mode === 'start' ? 'PLAY' : 'PAUSE',
    audio && audio.muted ? 'UNMUTE' : 'SFX ON',
    'RESTART',
  ];
  const fills = ['rgba(34, 229, 255, 0.18)', 'rgba(255, 211, 78, 0.16)', 'rgba(255, 46, 147, 0.18)'];
  const strokes = [COLORS.neonCyan, COLORS.neonGold, COLORS.neonMagenta];

  buttons.forEach((btn, idx) => {
    roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 10);
    ctx.fillStyle = fills[idx];
    ctx.fill();
    ctx.strokeStyle = strokes[idx];
    ctx.lineWidth = 1.6;
    ctx.stroke();
    drawCenteredText(ctx, labels[idx], btn.x + btn.w * 0.5, btn.y + btn.h * 0.5, {
      font: 'bold 12px "Trebuchet MS", sans-serif',
      fillStyle: '#ffffff',
    });
  });
}

/**
 * Draw both HUD sidebars around the centered pinball table.
 */
export function renderHud(ctx, world, audio) {
  drawLeftSidebar(ctx, world);
  drawRightSidebar(ctx, world, audio);
}
