// Neon Night Market — Physics-driven screenshot scenarios simulated strictly through real game rules.

import { PHYSICS } from './config.js';
import {
  computeAutoBotControls,
  createAutoBot,
  createWorld,
  restartGame,
  startGame,
  stepWorld,
} from './world.js';

/**
 * Evaluate how strong a mid-play frame is for the "play" screenshot:
 * single active ball right inside the upper bumper cluster, lit lamps, active combo, score > 0.
 */
function scorePlayFrame(world) {
  if (world.mode !== 'playing' || world.score <= 0 || world.balls.length !== 1) return -1;
  if (world.multiballActive) return -1;

  const b = world.balls[0];
  if (b.inShooter || b.restingOnPlunger || b.onRamp) return -1;

  const inBumperZone = b.x >= 175 && b.x <= 425 && b.y >= 148 && b.y <= 298;
  if (!inBumperZone) return -1;

  const litRollovers = world.rolloverLit.filter(Boolean).length;
  const litLanterns = world.lanternLit.filter(Boolean).length;
  const bumperFlashSum = world.bumperFlash[0] + world.bumperFlash[1] + world.bumperFlash[2];
  const hasLitLamp = litRollovers > 0 || litLanterns > 0 || world.rampLit.left || world.rampLit.right;
  if (!hasLitLamp) return -1;

  const distCenter = Math.hypot(b.x - 300, b.y - 215);
  let total = 140 - distCenter * 0.45 + Math.min(24, b.trail.length * 1.8);
  total += Math.min(110, world.comboCount * 32);
  total += Math.min(70, litRollovers * 16 + litLanterns * 24);
  total += bumperFlashSum * 190;
  total += Math.min(45, world.particles.length * 1.8);
  total += Math.min(55, world.rings.length * 24);
  if (world.ballNumber === 1 && world.lanternSetsCleared === 0) total += 120;
  if (litLanterns >= 1 && litLanterns <= 4) total += 85;
  if (bumperFlashSum >= 0.9) total += 110;
  if (world.score >= 400) total += 30;
  if (world.comboCount >= 3) total += 80;
  return total;
}

/**
 * Evaluate how visually clear and exciting a real multiball moment is:
 * 2 balls separated cleanly inside the central playfield + JACKPOT / MULTIBALL banner visible.
 */
function scoreMultiballFrame(world) {
  if (world.mode !== 'playing' || !world.multiballActive || world.balls.length < 2) return -1;
  const [b0, b1] = world.balls;
  if (b0.inShooter || b1.inShooter) return -1;

  const sep = Math.hypot(b0.x - b1.x, b0.y - b1.y);
  if (sep < 95) return -1;

  const inCenter0 = b0.x >= 105 && b0.x <= 495 && b0.y >= 110 && b0.y <= 560;
  const inCenter1 = b1.x >= 105 && b1.x <= 495 && b1.y >= 110 && b1.y <= 560;
  if (!inCenter0 || !inCenter1) return -1;

  let score = Math.min(120, sep * 0.45) + 120;
  if (world.jackpotLit) score += 85;
  if (world.bannerTimer > 0.6 && (world.bannerText.includes('JACKPOT') || world.bannerText.includes('MULTIBALL'))) {
    score += 110;
  }
  if (world.jackpotsScored > 0 && world.bannerText.includes('JACKPOT +5000')) {
    score += 220;
  } else if (world.jackpotsScored > 0) {
    score += 80;
  }
  const bf = world.bumperFlash[0] + world.bumperFlash[1] + world.bumperFlash[2];
  score += bf * 70;
  score += Math.min(40, world.particles.length * 1.4);
  score += Math.min(40, world.rings.length * 20);
  return score;
}

/**
 * Advance a world forward to a real, physics-simulated screenshot moment for `?shot=`.
 */
export function buildShotWorld(shotName, seed) {
  const key = String(shotName || '').toLowerCase();

  // 1. Cover / Start screen: full table visible, score 0, ball ready in shooter lane.
  if (key === 'start') {
    const world = createWorld(seed, { shotMode: true });
    for (let i = 0; i < 18; i++) {
      stepWorld(world, { leftFlipper: false, rightFlipper: false, plungerHeld: false }, PHYSICS.fixedDt);
    }
    return world;
  }

  // 2. Active play: real simulated single-ball play frozen right in the bumper cluster with combo & lit lamps.
  if (key === 'play') {
    const probe = createWorld(seed, { shotMode: true });
    startGame(probe);
    const bot = createAutoBot('standard');

    let bestFrame = -1;
    let bestScore = -1;
    const maxFrames = 3000;
    for (let f = 1; f <= maxFrames; f++) {
      const controls = computeAutoBotControls(probe, bot, PHYSICS.fixedDt);
      stepWorld(probe, controls, PHYSICS.fixedDt);
      if (probe.mode !== 'playing') break;
      if (f >= 60) {
        const quality = scorePlayFrame(probe);
        if (quality > bestScore) {
          bestScore = quality;
          bestFrame = f;
        }
        if (quality >= 850) break;
      }
    }

    const finalWorld = createWorld(seed, { shotMode: true });
    startGame(finalWorld);
    const replayBot = createAutoBot('standard');
    const stopAt = bestFrame > 0 ? bestFrame : 180;
    for (let f = 1; f <= stopAt; f++) {
      const controls = computeAutoBotControls(finalWorld, replayBot, PHYSICS.fixedDt);
      stepWorld(finalWorld, controls, PHYSICS.fixedDt);
    }
    return finalWorld;
  }

  // 3. Multiball + Jackpot moment: real bot gameplay lighting all 5 lanterns to trigger 2-ball multiball.
  if (key === 'multiball') {
    const maxAttempts = 6;
    const maxFramesPerAttempt = 7200;
    let chosenAttempt = 0;
    let chosenFrame = -1;
    let bestScore = -1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const attemptSeed = ((Number(seed) || 2) + attempt * 997) >>> 0;
      const probe = createWorld(attemptSeed, { shotMode: true });
      startGame(probe);
      const bot = createAutoBot('lanternHunter');
      let multiballFrames = 0;

      for (let f = 1; f <= maxFramesPerAttempt; f++) {
        const controls = computeAutoBotControls(probe, bot, PHYSICS.fixedDt);
        stepWorld(probe, controls, PHYSICS.fixedDt);
        if (probe.mode === 'gameover') break;

        if (probe.multiballActive && probe.balls.length >= 2) {
          multiballFrames += 1;
          const quality = scoreMultiballFrame(probe);
          if (quality > bestScore) {
            bestScore = quality;
            chosenAttempt = attempt;
            chosenFrame = f;
          }
          if (multiballFrames >= 240 && bestScore >= 560) break;
        }
      }
      if (chosenFrame > 0 && bestScore >= 480) break;
    }

    const replaySeed = ((Number(seed) || 2) + chosenAttempt * 997) >>> 0;
    const finalWorld = createWorld(replaySeed, { shotMode: true });
    startGame(finalWorld);
    const replayBot = createAutoBot('lanternHunter');
    const stopAt = chosenFrame > 0 ? chosenFrame : 1200;
    for (let f = 1; f <= stopAt; f++) {
      const controls = computeAutoBotControls(finalWorld, replayBot, PHYSICS.fixedDt);
      stepWorld(finalWorld, controls, PHYSICS.fixedDt);
    }
    return finalWorld;
  }

  // 4. End / Game-Over screen: weak bot plays Ball 1 for a genuine score, then lets all 3 balls drain.
  if (key === 'end') {
    const world = createWorld(seed, { shotMode: true });
    startGame(world);
    const bot = createAutoBot('weak');
    const maxFrames = 7200;
    for (let f = 1; f <= maxFrames; f++) {
      const controls = computeAutoBotControls(world, bot, PHYSICS.fixedDt);
      stepWorld(world, controls, PHYSICS.fixedDt);
      if (world.mode === 'gameover') break;
    }
    // Keep restartGame import referenced cleanly if ever extended
    if (world.mode !== 'gameover') {
      restartGame(world, seed);
    }
    return world;
  }

  return createWorld(seed, { shotMode: false });
}
