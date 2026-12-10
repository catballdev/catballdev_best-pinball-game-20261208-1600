// Neon Night Market — Central configuration, physics constants, scoring rules, and seeded PRNG.

export const CANVAS = {
  width: 1280,
  height: 800,
};

export const TABLE = {
  x: 340,
  y: 20,
  width: 600,
  height: 760,
  centerX: 300,
  leftWallX: 12,
  symLeftX: 44,
  shooterWallX: 556,
  rightWallX: 596,
  shooterLaneWidth: 40,
  shooterCenterX: 576,
  archCenterY: 195,
  archRx: 292,
  archRy: 185,
  drainY: 752,
  outlaneDrainY: 690,
};

export const PHYSICS = {
  fixedDt: 1 / 60,
  maxStepMove: 3.5,
  minSubsteps: 4,
  maxSubsteps: 14,
  gravity: 1000,
  ballRadius: 9,
  maxSpeed: 1850,
  wallRestitution: 0.45,
  guideRestitution: 0.52,
  rubberRestitution: 0.72,
  rollingDamp: 0.9994,
  bumperRadius: 26,
  bumperMinExitSpeed: 520,
  bumperBoostFactor: 1.12,
  slingshotKickSpeed: 420,
  lanternRadius: 15,
  lanternMinExitSpeed: 240,
  rampEntryMinUpSpeed: 480,
  rampTravelDuration: 0.55,
  rampExitDownSpeed: 380,
};

export const FLIPPER = {
  leftPivotX: 215,
  rightPivotX: 385,
  pivotY: 690,
  length: 78,
  pivotRadius: 9.5,
  tipRadius: 5.5,
  restAngleDeg: 32,
  activeAngleDeg: 28,
  upOmega: 24,
  downOmega: 12,
  restitution: 0.48,
};

export const LAUNCHER = {
  restY: 712,
  maxPullOffset: 34,
  chargeRate: 1.15,
  minSpeed: 500,
  maxSpeed: 1500,
  skillShotMinCharge: 0.82,
};

export const RULES = {
  startingBalls: 3,
  maxMultiplier: 5,
  comboWindowSec: 4.0,
  maxComboMultiplier: 4,
  rampComboWindowSec: 6.0,
  nudgeImpulse: 140,
  nudgeShakePx: 6,
  nudgeShakeDecay: 14,
  tiltWindowSec: 2.5,
  tiltMaxNudges: 3,
  tiltLockoutSec: 3.0,
  tiltCooldownSec: 5.0,
  rolloverResetDelaySec: 0.45,
  jackpotCooldownSec: 1.5,
  defaultSeed: 20261210,
  storageKey: 'neon_night_market_high_score_v1',
};

export const SCORES = {
  bumper: 100,
  slingshot: 10,
  ramp: 250,
  rampComboBonus: 500,
  lanternNew: 50,
  lanternLit: 25,
  rollover: 25,
  rolloverCompleteBonus: 200,
  skillShot: 500,
  multiballStartBonus: 500,
  jackpot: 5000,
};

export const COLORS = {
  bgDeep: '#08071a',
  bgMid: '#120f31',
  bgAccent: '#1c1545',
  boardBase: '#0d0e25',
  boardInner: '#151538',
  panelBg: 'rgba(13, 13, 36, 0.90)',
  panelBorder: 'rgba(66, 214, 255, 0.36)',
  neonCyan: '#22e5ff',
  neonMagenta: '#ff2e93',
  neonOrange: '#ff8a2b',
  neonGold: '#ffd34e',
  neonRed: '#ff3b4d',
  neonGreen: '#3cf2a6',
  lanternUnlit: '#d92638',
  lanternUnlitCore: '#ff5d6c',
  lanternLit: '#ffd447',
  lanternLitCore: '#fff6b8',
  textPrimary: '#f6f7ff',
  textMuted: '#9aa4cc',
  railSteel: '#7a87b8',
  flipperBody: '#ff7b2e',
  flipperCore: '#fff0cf',
  ballCore: '#ffffff',
  ballRim: '#9beeff',
};

export const LAYOUT = {
  leftPanel: { x: 18, y: 20, w: 304, h: 760 },
  rightPanel: { x: 958, y: 20, w: 304, h: 760 },
};

/**
 * Deterministic 32-bit seeded PRNG (mulberry32) for reproducible simulation.
 */
export function createPrng(seed) {
  let state = (Number(seed) >>> 0) || RULES.defaultSeed;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
