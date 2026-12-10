// Neon Night Market — Game state machine, scoring rules, combos, multiball, tilt, effects, and bot controls.

import {
  COLORS,
  createPrng,
  FLIPPER,
  LAUNCHER,
  PHYSICS,
  RULES,
  SCORES,
  TABLE,
} from './config.js';
import { stepPhysics } from './physics.js';
import { createTableGeometry } from './table.js';

function loadHighScore(isShotMode) {
  if (isShotMode) return 0;
  try {
    const raw = window.localStorage.getItem(RULES.storageKey);
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score, isShotMode) {
  if (isShotMode) return;
  try {
    window.localStorage.setItem(RULES.storageKey, String(Math.floor(score)));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

/**
 * Create a new pinball instance at the shooter plunger or at an explicit launch position.
 */
function makeBall(id, opts = {}) {
  const inShooter = opts.inShooter ?? true;
  const x = opts.x ?? TABLE.shooterCenterX;
  const y = opts.y ?? (LAUNCHER.restY - PHYSICS.ballRadius);
  return {
    id,
    x,
    y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    r: PHYSICS.ballRadius,
    inShooter,
    restingOnPlunger: inShooter && (opts.restingOnPlunger ?? true),
    skillShotArmed: opts.skillShotArmed ?? false,
    onRamp: null,
    rampCooldown: 0,
    hitFlipperCooldown: 0,
    activeRolloverId: -1,
    drained: null,
    trail: [],
    stuckTimer: 0,
    lastAnchorX: x,
    lastAnchorY: y,
  };
}

/**
 * Build a fresh Neon Night Market world state initialized with a deterministic PRNG seed.
 */
export function createWorld(seed = RULES.defaultSeed, options = {}) {
  const table = createTableGeometry();
  const isShotMode = Boolean(options.shotMode);
  const initialHigh = loadHighScore(isShotMode);

  const world = {
    seed: (Number(seed) >>> 0) || RULES.defaultSeed,
    shotMode: isShotMode,
    rng: createPrng(seed),
    table,
    mode: 'start', // 'start' | 'playing' | 'paused' | 'gameover'
    time: 0,
    score: 0,
    highScore: initialHigh,
    ballsRemaining: RULES.startingBalls,
    ballNumber: 1,
    nextBallId: 1,
    balls: [],
    flippers: {
      left: { ...table.flippers.left, angle: table.flippers.left.restAngle, omega: 0 },
      right: { ...table.flippers.right, angle: table.flippers.right.restAngle, omega: 0 },
    },
    plungerPull: 0,
    plungerCharging: false,
    multiplier: 1,
    comboCount: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    maxComboReached: 0,
    rolloverLit: [false, false, false, false],
    rolloverResetTimer: 0,
    bumperFlash: [0, 0, 0],
    slingshotFlash: { left: 0, right: 0 },
    rampLit: { left: false, right: false },
    rampFlash: { left: 0, right: 0 },
    lastRampId: null,
    rampComboTimer: 0,
    rampsCompleted: 0,
    lanternLit: [false, false, false, false, false],
    lanternFlash: [0, 0, 0, 0, 0],
    lanternSetsCleared: 0,
    multiballActive: false,
    jackpotLit: false,
    jackpotCooldown: 0,
    jackpotFlash: 0,
    jackpotsScored: 0,
    nudgeTimes: [],
    lastNudgeTime: -99,
    tiltLevel: 0,
    tilted: false,
    tiltTimer: 0,
    shakeX: 0,
    shakeY: 0,
    bannerText: '',
    bannerSub: '',
    bannerColor: COLORS.neonGold,
    bannerTimer: 0,
    outlaneFlash: { left: 0, right: 0 },
    particles: [],
    rings: [],
    popups: [],
    stats: {
      bumperHits: 0,
      lanternHits: 0,
      skillShots: 0,
    },
    prevLeftPressed: false,
    prevRightPressed: false,
    audioQueue: [],
  };

  resetBallsForStart(world);
  return world;
}

function resetBallsForStart(world) {
  world.balls = [makeBall(world.nextBallId++, { inShooter: true, restingOnPlunger: true })];
  world.plungerPull = 0;
  world.plungerCharging = false;
}

/**
 * Reset the entire game for a fresh 3-ball run while preserving high score and deterministic seed.
 */
export function restartGame(world, newSeed = null) {
  if (newSeed !== null) {
    world.seed = (Number(newSeed) >>> 0) || RULES.defaultSeed;
  }
  world.rng = createPrng(world.seed);
  world.mode = 'playing';
  world.time = 0;
  world.score = 0;
  world.ballsRemaining = RULES.startingBalls;
  world.ballNumber = 1;
  world.nextBallId = 1;
  world.multiplier = 1;
  world.comboCount = 0;
  world.comboMultiplier = 1;
  world.comboTimer = 0;
  world.maxComboReached = 0;
  world.rolloverLit = [false, false, false, false];
  world.rolloverResetTimer = 0;
  world.bumperFlash = [0, 0, 0];
  world.slingshotFlash = { left: 0, right: 0 };
  world.rampLit = { left: false, right: false };
  world.rampFlash = { left: 0, right: 0 };
  world.lastRampId = null;
  world.rampComboTimer = 0;
  world.rampsCompleted = 0;
  world.lanternLit = [false, false, false, false, false];
  world.lanternFlash = [0, 0, 0, 0, 0];
  world.lanternSetsCleared = 0;
  world.multiballActive = false;
  world.jackpotLit = false;
  world.jackpotCooldown = 0;
  world.jackpotFlash = 0;
  world.jackpotsScored = 0;
  world.nudgeTimes = [];
  world.lastNudgeTime = -99;
  world.tiltLevel = 0;
  world.tilted = false;
  world.tiltTimer = 0;
  world.shakeX = 0;
  world.shakeY = 0;
  world.bannerText = 'BALL 1 READY';
  world.bannerSub = 'HOLD SPACE FOR SKILL SHOT';
  world.bannerColor = COLORS.neonCyan;
  world.bannerTimer = 2.0;
  world.outlaneFlash = { left: 0, right: 0 };
  world.particles = [];
  world.rings = [];
  world.popups = [];
  world.stats = { bumperHits: 0, lanternHits: 0, skillShots: 0 };
  world.flippers.left.angle = world.flippers.left.restAngle;
  world.flippers.left.omega = 0;
  world.flippers.right.angle = world.flippers.right.restAngle;
  world.flippers.right.omega = 0;
  world.audioQueue = [];
  resetBallsForStart(world);
}

export function startGame(world) {
  if (world.mode === 'start') {
    world.mode = 'playing';
    world.bannerText = 'NEON NIGHT MARKET';
    world.bannerSub = 'PULL PLUNGER TO LAUNCH';
    world.bannerColor = COLORS.neonGold;
    world.bannerTimer = 1.8;
  } else if (world.mode === 'gameover') {
    restartGame(world);
  } else if (world.mode === 'paused') {
    world.mode = 'playing';
  }
}

export function togglePause(world) {
  if (world.mode === 'playing') world.mode = 'paused';
  else if (world.mode === 'paused') world.mode = 'playing';
}

function showBanner(world, text, sub, color, duration = 2.0) {
  world.bannerText = text;
  world.bannerSub = sub;
  world.bannerColor = color;
  world.bannerTimer = duration;
}

function spawnParticles(world, x, y, color, count = 12, speedMin = 80, speedMax = 280) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng() * Math.PI * 2;
    const spd = speedMin + world.rng() * (speedMax - speedMin);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.28 + world.rng() * 0.34,
      maxLife: 0.62,
      size: 2 + world.rng() * 3.2,
      color,
    });
  }
  if (world.particles.length > 180) {
    world.particles.splice(0, world.particles.length - 180);
  }
}

function spawnRing(world, x, y, color, maxRadius = 56, duration = 0.36) {
  world.rings.push({
    x,
    y,
    color,
    radius: 12,
    maxRadius,
    elapsed: 0,
    duration,
  });
}

function spawnPopup(world, x, y, text, color = COLORS.neonGold, size = 16) {
  let py = y;
  // Nudge vertically if another recent popup occupies the same area to prevent overlapping numbers.
  for (let pass = 0; pass < 3; pass++) {
    let collided = false;
    for (const existing of world.popups) {
      if (Math.abs(existing.x - x) < 46 && Math.abs(existing.y - py) < 20) {
        py -= 22;
        collided = true;
      }
    }
    if (!collided) break;
  }
  world.popups.push({
    x,
    y: Math.max(42, py),
    vy: -42,
    text,
    color,
    size,
    life: 0.95,
    maxLife: 0.95,
  });
  if (world.popups.length > 24) {
    world.popups.shift();
  }
}

function addScore(world, basePoints, x, y, color, countsForCombo = true) {
  if (world.tilted) return 0;

  if (countsForCombo) {
    if (world.comboTimer > 0) {
      world.comboCount += 1;
    } else {
      world.comboCount = 1;
    }
    world.comboTimer = RULES.comboWindowSec;
    world.comboMultiplier = Math.min(RULES.maxComboMultiplier, Math.max(1, world.comboCount));
    if (world.comboCount > world.maxComboReached) {
      world.maxComboReached = world.comboCount;
    }
  }

  const effectiveMult = world.multiplier * world.comboMultiplier;
  const gained = Math.round(basePoints * effectiveMult);
  world.score += gained;
  if (world.score > world.highScore) {
    world.highScore = world.score;
    saveHighScore(world.highScore, world.shotMode);
  }
  if (x !== null && y !== null) {
    spawnPopup(world, x, y - 10, `+${gained}`, color, gained >= 1000 ? 22 : 15);
  }
  return gained;
}

/**
 * Launch any ball resting on the shooter plunger using the given charge fraction [0, 1].
 */
export function launchPlunger(world, charge) {
  const clamped = Math.max(0.05, Math.min(1, charge));
  const waiting = world.balls.find((b) => b.inShooter && b.restingOnPlunger);
  if (!waiting) {
    world.plungerPull = 0;
    return false;
  }
  const speed = LAUNCHER.minSpeed + clamped * (LAUNCHER.maxSpeed - LAUNCHER.minSpeed);
  waiting.restingOnPlunger = false;
  waiting.vy = -speed;
  // Tiny seeded horizontal jitter keeps repeated shots natural while 100% deterministic.
  waiting.vx = (world.rng() - 0.5) * 14;
  waiting.skillShotArmed = clamped >= LAUNCHER.skillShotMinCharge;
  world.plungerPull = 0;
  world.plungerCharging = false;
  world.audioQueue.push({ type: 'launch', strength: clamped });
  spawnParticles(world, waiting.x, LAUNCHER.restY, COLORS.neonOrange, 10, 60, 180);
  return true;
}

/**
 * Apply a table nudge in direction (dx, dy) with shake feedback and 3-in-2.5s TILT rule.
 */
export function applyNudge(world, dx, dy) {
  if (world.mode !== 'playing') return;
  const mag = Math.hypot(dx, dy);
  if (mag < 1e-4) return;
  const nx = dx / mag;
  const ny = dy / mag;

  world.shakeX = nx * RULES.nudgeShakePx;
  world.shakeY = ny * RULES.nudgeShakePx;
  world.lastNudgeTime = world.time;

  // Prune old nudge timestamps outside tilt window.
  world.nudgeTimes = world.nudgeTimes.filter((t) => world.time - t <= RULES.tiltWindowSec);
  world.nudgeTimes.push(world.time);
  world.tiltLevel = Math.min(RULES.tiltMaxNudges, world.nudgeTimes.length);

  if (world.nudgeTimes.length >= RULES.tiltMaxNudges) {
    world.tilted = true;
    world.tiltTimer = RULES.tiltLockoutSec;
    world.comboCount = 0;
    world.comboMultiplier = 1;
    world.comboTimer = 0;
    showBanner(world, 'TILT!', 'FLIPPERS DISABLED · NO SCORING', COLORS.neonRed, RULES.tiltLockoutSec);
    world.audioQueue.push({ type: 'tilt' });
    return;
  }

  for (const ball of world.balls) {
    if (!ball.onRamp && !(ball.inShooter && ball.restingOnPlunger)) {
      ball.vx += nx * RULES.nudgeImpulse;
      ball.vy += ny * RULES.nudgeImpulse;
    }
  }
  world.audioQueue.push({ type: 'nudge' });
  if (world.tiltLevel === 2) {
    showBanner(world, 'DANGER — TILT WARNING', 'EASY ON THE CABINET!', COLORS.neonOrange, 1.3);
  }
}

/**
 * Trigger multiball when all 5 lantern targets light up.
 */
function activateMultiball(world) {
  world.lanternSetsCleared += 1;
  world.multiballActive = true;
  world.jackpotLit = true;
  world.jackpotFlash = 1.0;

  if (!world.tilted) {
    addScore(world, SCORES.multiballStartBonus, 300, 350, COLORS.neonGold, true);
  }

  // Release a second ball into active play (up to 2 simultaneous balls).
  if (world.balls.length < 2) {
    const dir = world.rng() < 0.5 ? -1 : 1;
    const secondBall = makeBall(world.nextBallId++, {
      inShooter: false,
      restingOnPlunger: false,
      x: 300 + dir * 24,
      y: 74,
      vx: dir * (130 + world.rng() * 60),
      vy: 140,
    });
    world.balls.push(secondBall);
    spawnRing(world, secondBall.x, secondBall.y, COLORS.neonGold, 68, 0.5);
    spawnParticles(world, secondBall.x, secondBall.y, COLORS.neonGold, 20, 90, 260);
  }

  showBanner(world, 'MULTIBALL · JACKPOT LIT!', 'HIT CENTER JACKPOT STAR +5000', COLORS.neonGold, 3.2);
  world.audioQueue.push({ type: 'multiball' });
}

/**
 * Handle discrete physics events returned from stepPhysics.
 */
function processPhysicsEvents(world, events) {
  for (const ev of events) {
    if (ev.type === 'bumper') {
      world.bumperFlash[ev.id] = 1.0;
      world.stats.bumperHits += 1;
      const bumper = world.table.bumpers[ev.id];
      addScore(world, SCORES.bumper, bumper.x, bumper.y, bumper.color, true);
      spawnRing(world, bumper.x, bumper.y, bumper.color, 64, 0.32);
      spawnParticles(world, ev.x, ev.y, bumper.color, 14, 90, 290);
      world.audioQueue.push({ type: 'bumper', id: ev.id });
    } else if (ev.type === 'slingshot') {
      world.slingshotFlash[ev.id] = 1.0;
      addScore(world, SCORES.slingshot, ev.x, ev.y, COLORS.neonOrange, false);
      spawnParticles(world, ev.x, ev.y, COLORS.neonOrange, 8, 70, 210);
      world.audioQueue.push({ type: 'slingshot' });
    } else if (ev.type === 'lantern') {
      const idx = ev.id;
      world.lanternFlash[idx] = 1.0;
      world.stats.lanternHits += 1;
      const wasLit = world.lanternLit[idx];
      if (!wasLit) {
        world.lanternLit[idx] = true;
        addScore(world, SCORES.lanternNew, ev.x, ev.y, COLORS.neonGold, true);
        spawnRing(world, world.table.lanterns[idx].x, world.table.lanterns[idx].y, COLORS.neonGold, 46, 0.34);
        spawnParticles(world, ev.x, ev.y, COLORS.neonGold, 16, 80, 250);
      } else {
        addScore(world, SCORES.lanternLit, ev.x, ev.y, COLORS.neonOrange, false);
        spawnParticles(world, ev.x, ev.y, COLORS.neonOrange, 8, 60, 170);
      }
      world.audioQueue.push({ type: 'target', litCount: world.lanternLit.filter(Boolean).length });

      if (!wasLit && world.lanternLit.every(Boolean)) {
        activateMultiball(world);
      }
    } else if (ev.type === 'rollover') {
      const idx = ev.id;
      const ball = world.balls.find((b) => b.id === ev.ballId);
      const ro = world.table.rollovers[idx];
      world.rolloverLit[idx] = true;
      addScore(world, SCORES.rollover, ro.x, ro.y, COLORS.neonCyan, true);
      spawnParticles(world, ro.x, ro.y, COLORS.neonCyan, 10, 50, 170);
      world.audioQueue.push({ type: 'rollover', id: idx });

      if (ball && ball.skillShotArmed) {
        ball.skillShotArmed = false;
        world.stats.skillShots += 1;
        addScore(world, SCORES.skillShot, ro.x, ro.y + 24, COLORS.neonGold, true);
        showBanner(world, 'SKILL SHOT +500!', 'TOP N·E·O·N LANE PRECISION', COLORS.neonGold, 2.2);
        spawnRing(world, ro.x, ro.y, COLORS.neonGold, 72, 0.45);
        world.audioQueue.push({ type: 'skillshot' });
      }

      if (world.rolloverLit.every(Boolean) && world.rolloverResetTimer <= 0) {
        world.multiplier = Math.min(RULES.maxMultiplier, world.multiplier + 1);
        world.rolloverResetTimer = RULES.rolloverResetDelaySec;
        addScore(world, SCORES.rolloverCompleteBonus, 300, 110, COLORS.neonCyan, true);
        showBanner(world, `N·E·O·N COMPLETE · ×${world.multiplier}`, 'TABLE MULTIPLIER UPGRADED', COLORS.neonCyan, 2.0);
        spawnRing(world, 300, 109, COLORS.neonCyan, 96, 0.48);
      }
    } else if (ev.type === 'rampEnter') {
      const id = ev.id;
      const ramp = world.table.ramps.find((r) => r.id === id);
      world.rampLit[id] = true;
      world.rampFlash[id] = 1.0;
      world.rampsCompleted += 1;
      addScore(world, SCORES.ramp, ramp.entry.x, ramp.entry.y, ramp.color, true);
      spawnRing(world, ramp.entry.x, ramp.entry.y, ramp.color, 64, 0.4);
      spawnParticles(world, ramp.entry.x, ramp.entry.y, ramp.color, 18, 90, 270);
      world.audioQueue.push({ type: 'ramp', side: id });

      if (world.rampComboTimer > 0 && world.lastRampId && world.lastRampId !== id) {
        // Cross-ramp combo within 6 seconds!
        world.comboCount = Math.max(world.comboCount + 1, 2);
        world.comboMultiplier = Math.min(RULES.maxComboMultiplier, world.comboCount);
        world.comboTimer = RULES.comboWindowSec;
        addScore(world, SCORES.rampComboBonus, 300, 80, COLORS.neonGold, true);
        showBanner(world, `RAMP COMBO · ×${world.comboMultiplier}!`, `${ramp.label} CROSS-SHOT`, COLORS.neonGold, 2.2);
      } else {
        showBanner(world, ramp.label, 'SHOOT OPPOSITE RAMP WITHIN 6s FOR COMBO', ramp.color, 1.8);
      }
      world.lastRampId = id;
      world.rampComboTimer = RULES.rampComboWindowSec;
    } else if (ev.type === 'jackpot') {
      if (world.jackpotLit && world.jackpotCooldown <= 0 && !world.tilted) {
        world.jackpotCooldown = RULES.jackpotCooldownSec;
        world.jackpotFlash = 1.2;
        world.jackpotsScored += 1;
        addScore(world, SCORES.jackpot, ev.x, ev.y, COLORS.neonGold, true);
        showBanner(world, 'JACKPOT +5000!', 'NEON NIGHT MARKET GRAND PRIZE', COLORS.neonGold, 2.8);
        spawnRing(world, ev.x, ev.y, COLORS.neonGold, 110, 0.55);
        spawnRing(world, ev.x, ev.y, COLORS.neonMagenta, 82, 0.42);
        spawnParticles(world, ev.x, ev.y, COLORS.neonGold, 30, 120, 360);
        world.audioQueue.push({ type: 'jackpot' });
      }
    } else if (ev.type === 'flipperHit') {
      spawnParticles(world, ev.x, ev.y, COLORS.flipperCore, 5, 50, 140);
    } else if (ev.type === 'drain') {
      if (ev.reason === 'outlane' && ev.side) {
        world.outlaneFlash[ev.side] = 1.0;
      }
      world.audioQueue.push({ type: 'drain' });
    }
  }
}

/**
 * Handle ball drains and round / game-over transitions.
 */
function resolveDrainedBalls(world) {
  let anyDrained = false;
  let lastReason = 'center';
  const remaining = [];
  for (const ball of world.balls) {
    if (ball.drained) {
      anyDrained = true;
      lastReason = ball.drained;
    } else {
      remaining.push(ball);
    }
  }
  if (!anyDrained) return;

  world.balls = remaining;

  // If multiball still has another ball on table, continue play seamlessly.
  if (world.balls.length > 0) {
    if (world.balls.length === 1 && world.multiballActive) {
      world.multiballActive = false;
      world.jackpotLit = false;
      world.lanternLit = [false, false, false, false, false];
      showBanner(world, 'SINGLE BALL PLAY', 'RELIGHT 5 LANTERNS FOR MULTIBALL', COLORS.neonOrange, 1.8);
    }
    return;
  }

  // Last active ball drained: decrement ball count.
  world.ballsRemaining -= 1;
  world.multiballActive = false;
  world.jackpotLit = false;
  world.comboCount = 0;
  world.comboMultiplier = 1;
  world.comboTimer = 0;
  world.rampComboTimer = 0;
  world.lastRampId = null;

  if (world.ballsRemaining <= 0) {
    world.mode = 'gameover';
    world.ballsRemaining = 0;
    if (world.score > world.highScore) {
      world.highScore = world.score;
      saveHighScore(world.highScore, world.shotMode);
    }
    showBanner(world, 'GAME OVER', `FINAL SCORE ${world.score.toLocaleString('en-US')}`, COLORS.neonMagenta, 99);
    return;
  }

  // Prepare next ball in shooter lane.
  world.ballNumber = RULES.startingBalls - world.ballsRemaining + 1;
  world.multiplier = 1;
  world.rolloverLit = [false, false, false, false];
  world.lanternLit = [false, false, false, false, false];
  world.rampLit = { left: false, right: false };
  world.tilted = false;
  world.tiltTimer = 0;
  world.nudgeTimes = [];
  world.tiltLevel = 0;
  resetBallsForStart(world);
  const label = lastReason === 'outlane' ? 'OUTLANE DRAIN' : 'BALL DRAINED';
  showBanner(world, `${label} · BALL ${world.ballNumber}`, 'LAUNCH NEXT BALL', COLORS.neonOrange, 2.0);
}

/**
 * Step the full game simulation forward by one fixed frame (dt = 1/60).
 */
export function stepWorld(world, controls, dt = PHYSICS.fixedDt) {
  world.audioQueue.length = 0;

  // Idle decorative pulse while on start screen.
  if (world.mode === 'start') {
    world.time += dt;
    return;
  }
  if (world.mode === 'paused' || world.mode === 'gameover') {
    // Let visual fade timers settle gently if desired, but freeze physics.
    return;
  }

  world.time += dt;

  // Flipper sound triggers on rising edge.
  if (!world.tilted) {
    if (controls.leftFlipper && !world.prevLeftPressed) {
      world.audioQueue.push({ type: 'flipper', side: 'left' });
    }
    if (controls.rightFlipper && !world.prevRightPressed) {
      world.audioQueue.push({ type: 'flipper', side: 'right' });
    }
  }
  world.prevLeftPressed = Boolean(controls.leftFlipper);
  world.prevRightPressed = Boolean(controls.rightFlipper);

  // Plunger charge / release.
  const waitingBall = world.balls.find((b) => b.inShooter && b.restingOnPlunger);
  if (waitingBall) {
    if (controls.plungerHeld) {
      world.plungerCharging = true;
      world.plungerPull = Math.min(1, world.plungerPull + LAUNCHER.chargeRate * dt);
    } else if (controls.manualPlungerPull !== null && controls.manualPlungerPull !== undefined) {
      world.plungerCharging = true;
      world.plungerPull = Math.max(0, Math.min(1, controls.manualPlungerPull));
    } else if (world.plungerCharging && world.plungerPull > 0.04) {
      launchPlunger(world, world.plungerPull);
    } else {
      world.plungerPull = Math.max(0, world.plungerPull - 4.0 * dt);
    }
  } else {
    world.plungerCharging = false;
    world.plungerPull = Math.max(0, world.plungerPull - 6.0 * dt);
  }

  // Handle pending nudge command from input or bot.
  if (controls.nudge) {
    applyNudge(world, controls.nudge.dx, controls.nudge.dy);
  }

  // Advance timers.
  if (world.comboTimer > 0) {
    world.comboTimer = Math.max(0, world.comboTimer - dt);
    if (world.comboTimer === 0) {
      world.comboCount = 0;
      world.comboMultiplier = 1;
    }
  }
  if (world.rampComboTimer > 0) {
    world.rampComboTimer = Math.max(0, world.rampComboTimer - dt);
    if (world.rampComboTimer === 0) {
      world.lastRampId = null;
    }
  }
  if (world.rolloverResetTimer > 0) {
    world.rolloverResetTimer = Math.max(0, world.rolloverResetTimer - dt);
    if (world.rolloverResetTimer === 0) {
      world.rolloverLit = [false, false, false, false];
    }
  }
  if (world.jackpotCooldown > 0) {
    world.jackpotCooldown = Math.max(0, world.jackpotCooldown - dt);
  }
  if (world.bannerTimer > 0) {
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  }

  // Tilt lockout & cooldown decay.
  if (world.tilted) {
    world.tiltTimer = Math.max(0, world.tiltTimer - dt);
    if (world.tiltTimer === 0) {
      world.tilted = false;
      world.nudgeTimes = [];
      world.tiltLevel = 0;
    }
  } else if (world.tiltLevel > 0 && world.time - world.lastNudgeTime >= RULES.tiltCooldownSec) {
    world.nudgeTimes = [];
    world.tiltLevel = 0;
  }

  // Decay screen shake & element flash timers.
  const shakeDecay = Math.exp(-RULES.nudgeShakeDecay * dt);
  world.shakeX *= shakeDecay;
  world.shakeY *= shakeDecay;
  if (Math.abs(world.shakeX) < 0.08) world.shakeX = 0;
  if (Math.abs(world.shakeY) < 0.08) world.shakeY = 0;

  for (let i = 0; i < world.bumperFlash.length; i++) {
    world.bumperFlash[i] = Math.max(0, world.bumperFlash[i] - 3.6 * dt);
  }
  for (let i = 0; i < world.lanternFlash.length; i++) {
    world.lanternFlash[i] = Math.max(0, world.lanternFlash[i] - 3.0 * dt);
  }
  world.slingshotFlash.left = Math.max(0, world.slingshotFlash.left - 4.5 * dt);
  world.slingshotFlash.right = Math.max(0, world.slingshotFlash.right - 4.5 * dt);
  world.rampFlash.left = Math.max(0, world.rampFlash.left - 2.4 * dt);
  world.rampFlash.right = Math.max(0, world.rampFlash.right - 2.4 * dt);
  world.jackpotFlash = Math.max(0, world.jackpotFlash - 1.4 * dt);
  world.outlaneFlash.left = Math.max(0, world.outlaneFlash.left - 2.5 * dt);
  world.outlaneFlash.right = Math.max(0, world.outlaneFlash.right - 2.5 * dt);

  // Step physics & resolve events.
  const events = stepPhysics(world, world.table, controls, dt);
  processPhysicsEvents(world, events);
  resolveDrainedBalls(world);

  // Record smooth trails and guard against any freak low-speed stall.
  for (const ball of world.balls) {
    if (!ball.restingOnPlunger) {
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 14) ball.trail.shift();
    } else {
      ball.trail.length = 0;
    }

    if (!ball.inShooter && !ball.onRamp) {
      const moved = Math.hypot(ball.x - ball.lastAnchorX, ball.y - ball.lastAnchorY);
      if (moved < 2.5 && !(controls.leftFlipper || controls.rightFlipper)) {
        ball.stuckTimer += dt;
        if (ball.stuckTimer > 2.4) {
          const kickDir = world.rng() < 0.5 ? -1 : 1;
          ball.vx += kickDir * 110;
          ball.vy -= 140;
          ball.stuckTimer = 0;
        }
      } else {
        ball.stuckTimer = 0;
        ball.lastAnchorX = ball.x;
        ball.lastAnchorY = ball.y;
      }
    }
  }

  // Update visual particles, shockwave rings, and score popups.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy = p.vy * 0.94 + 140 * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.rings.length - 1; i >= 0; i--) {
    const r = world.rings[i];
    r.elapsed += dt;
    r.radius = 14 + (r.maxRadius - 14) * Math.min(1, r.elapsed / r.duration);
    if (r.elapsed >= r.duration) world.rings.splice(i, 1);
  }
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (pop.life <= 0) world.popups.splice(i, 1);
  }
}

/**
 * Deterministic auto-player used for authentic physics-driven screenshot scenarios.
 * Fires the plunger and flips whenever a ball drops within 120px above a flipper.
 */
export function createAutoBot(profile = 'standard') {
  return {
    profile,
    leftHoldTimer: 0,
    rightHoldTimer: 0,
    leftCooldown: 0,
    rightCooldown: 0,
    nudgeCooldown: 0,
    shotIndex: 0,
    targetCharge: 0.96,
  };
}

export function computeAutoBotControls(world, bot, dt = PHYSICS.fixedDt) {
  const controls = {
    leftFlipper: false,
    rightFlipper: false,
    plungerHeld: false,
    manualPlungerPull: null,
    nudge: null,
  };

  bot.leftHoldTimer = Math.max(0, bot.leftHoldTimer - dt);
  bot.rightHoldTimer = Math.max(0, bot.rightHoldTimer - dt);
  bot.leftCooldown = Math.max(0, bot.leftCooldown - dt);
  bot.rightCooldown = Math.max(0, bot.rightCooldown - dt);
  bot.nudgeCooldown = Math.max(0, bot.nudgeCooldown - dt);

  // Auto-plunge any waiting ball.
  const waiting = world.balls.find((b) => b.inShooter && b.restingOnPlunger);
  if (waiting) {
    if (world.plungerPull < bot.targetCharge) {
      controls.plungerHeld = true;
    } else {
      controls.plungerHeld = false;
      bot.shotIndex += 1;
      // Vary subsequent launch strengths slightly so different lanes get explored naturally.
      const cycle = [0.96, 0.88, 0.99, 0.84, 0.93];
      bot.targetCharge = cycle[bot.shotIndex % cycle.length];
    }
    return controls;
  }

  // Weak bot profile: plays Ball 1 long enough to post a genuine score and stats, then stops flipping so all 3 balls drain.
  if (bot.profile === 'weak') {
    const allowFlip = world.ballNumber === 1 && (world.time < 11.5 || world.score < 1200) && world.time < 18.0;
    if (!allowFlip) {
      return controls;
    }
  }

  // Check balls dropping within 120px above the flippers (y in [FLIPPER.pivotY - 120, FLIPPER.pivotY + 46]).
  const triggerTop = FLIPPER.pivotY - 120;
  const triggerBottom = FLIPPER.pivotY + 46;

  // Optional lantern-targeting tweak: slightly shift left/right flip trigger height to sweep across all 5 lanterns.
  let unlitTargetX = null;
  if (bot.profile === 'lanternHunter' && !world.multiballActive) {
    const idx = world.lanternLit.findIndex((lit) => !lit);
    if (idx !== -1) unlitTargetX = world.table.lanterns[idx].x;
  }

  for (const ball of world.balls) {
    if (ball.inShooter || ball.onRamp) continue;
    if (ball.y >= triggerTop && ball.y <= triggerBottom && ball.vy > -120) {
      // Determine desired contact depth to aim slightly earlier/later when hunting specific lanterns.
      const leftZone = ball.x >= 186 && ball.x <= 306;
      const rightZone = ball.x >= 294 && ball.x <= 414;

      let leftTriggerY = FLIPPER.pivotY - 46;
      let rightTriggerY = FLIPPER.pivotY - 46;
      if (unlitTargetX !== null) {
        if (unlitTargetX < 260) {
          leftTriggerY = FLIPPER.pivotY - 24;
          rightTriggerY = FLIPPER.pivotY - 38;
        } else if (unlitTargetX > 340) {
          leftTriggerY = FLIPPER.pivotY - 38;
          rightTriggerY = FLIPPER.pivotY - 24;
        } else {
          leftTriggerY = FLIPPER.pivotY - 30;
          rightTriggerY = FLIPPER.pivotY - 30;
        }
      }

      if (leftZone && ball.y >= leftTriggerY && bot.leftCooldown <= 0) {
        bot.leftHoldTimer = 0.12;
        bot.leftCooldown = 0.20;
      }
      if (rightZone && ball.y >= rightTriggerY && bot.rightCooldown <= 0) {
        bot.rightHoldTimer = 0.12;
        bot.rightCooldown = 0.20;
      }
    }

    // Gentle legal nudge (never triggers tilt) when hunting the last unlit lantern nearby.
    if (
      bot.profile === 'lanternHunter' &&
      unlitTargetX !== null &&
      bot.nudgeCooldown <= 0 &&
      world.tiltLevel === 0 &&
      ball.y > 320 &&
      ball.y < 430 &&
      Math.abs(ball.x - unlitTargetX) < 95 &&
      Math.abs(ball.x - unlitTargetX) > 22
    ) {
      const dx = unlitTargetX > ball.x ? 1 : -1;
      controls.nudge = { dx, dy: -0.25 };
      bot.nudgeCooldown = 2.8;
    }
  }

  controls.leftFlipper = bot.leftHoldTimer > 0;
  controls.rightFlipper = bot.rightHoldTimer > 0;
  return controls;
}
