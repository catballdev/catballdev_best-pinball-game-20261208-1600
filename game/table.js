// Neon Night Market — Playfield geometry, walls, arches, ramps, targets, lanes, and flippers.

import { FLIPPER, PHYSICS, TABLE } from './config.js';

/**
 * Sample a smooth polyline path using Catmull-Rom interpolation so ramp balls glide cleanly.
 */
function sampleSmoothPath(controlPoints, samplesPerSegment = 8) {
  const result = [];
  const n = controlPoints.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = controlPoints[Math.max(0, i - 1)];
    const p1 = controlPoints[i];
    const p2 = controlPoints[i + 1];
    const p3 = controlPoints[Math.min(n - 1, i + 2)];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (
        (2 * p1.x) +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
      );
      const y = 0.5 * (
        (2 * p1.y) +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
      );
      result.push({ x, y });
    }
  }
  result.push({ ...controlPoints[n - 1] });
  return result;
}

/**
 * Compute cumulative arc-length table for uniform-speed ramp traversal.
 */
function buildArcPath(controlPoints) {
  const pts = sampleSmoothPath(controlPoints, 8);
  const lengths = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lengths.push(total);
  }
  return { points: pts, lengths, totalLength: total };
}

/**
 * Evaluate a position along an arc-length parameterized path for u in [0, 1].
 */
export function evaluateArcPath(arcPath, u) {
  const clamped = Math.max(0, Math.min(1, u));
  const target = clamped * arcPath.totalLength;
  const { points, lengths } = arcPath;
  let lo = 0;
  let hi = lengths.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] <= target) lo = mid;
    else hi = mid;
  }
  const segLen = lengths[hi] - lengths[lo];
  const frac = segLen > 1e-6 ? (target - lengths[lo]) / segLen : 0;
  return {
    x: points[lo].x + (points[hi].x - points[lo].x) * frac,
    y: points[lo].y + (points[hi].y - points[lo].y) * frac,
  };
}

/**
 * Build the complete static geometry and interactive descriptors for Neon Night Market.
 */
export function createTableGeometry() {
  const segments = [];
  const posts = [];

  const addWall = (x1, y1, x2, y2, opts = {}) => {
    segments.push({
      x1,
      y1,
      x2,
      y2,
      radius: opts.radius ?? 3.5,
      restitution: opts.restitution ?? PHYSICS.wallRestitution,
      kind: opts.kind ?? 'wall',
      id: opts.id ?? null,
      kickSpeed: opts.kickSpeed ?? 0,
      oneWayNormalX: opts.oneWayNormalX ?? 0,
    });
  };

  // 1. Top elliptical arch from right outer wall (596, 195) over top to left outer wall (12, 195).
  const archCx = (TABLE.leftWallX + TABLE.rightWallX) / 2; // 304
  const archRx = (TABLE.rightWallX - TABLE.leftWallX) / 2; // 292
  const archCy = TABLE.archCenterY; // 195
  const archRy = TABLE.archRy; // 185
  const archSteps = 36;
  const archPoints = [];
  for (let i = 0; i <= archSteps; i++) {
    const theta = -(Math.PI * i) / archSteps; // 0 (right) -> -PI (left)
    archPoints.push({
      x: archCx + Math.cos(theta) * archRx,
      y: archCy + Math.sin(theta) * archRy,
    });
  }
  for (let i = 0; i < archSteps; i++) {
    addWall(archPoints[i].x, archPoints[i].y, archPoints[i + 1].x, archPoints[i + 1].y, {
      kind: 'outer',
    });
  }

  // 2. Right outer wall and shooter lane walls.
  addWall(TABLE.rightWallX, archCy, TABLE.rightWallX, TABLE.drainY, { kind: 'outer' });
  addWall(TABLE.shooterWallX, TABLE.drainY, TABLE.rightWallX, TABLE.drainY, { kind: 'outer' });
  addWall(TABLE.shooterWallX, 172, TABLE.shooterWallX, TABLE.drainY, { kind: 'shooterWall' });

  // Shooter lane one-way gate at top of divider wall: blocks balls moving right (x -> shooter lane),
  // while letting balls launched upward/left from shooter lane pass freely.
  const archAtShooterY = archCy - archRy * Math.sqrt(
    Math.max(0, 1 - Math.pow((TABLE.shooterWallX - archCx) / archRx, 2))
  );
  addWall(TABLE.shooterWallX, archAtShooterY + 2, TABLE.shooterWallX, 172, {
    kind: 'oneWayGate',
    radius: 2.5,
    restitution: 0.4,
    oneWayNormalX: -1,
  });

  // 3. Left outer wall tapering smoothly to x = 44 so lower playfield is symmetric around x = 300.
  addWall(TABLE.leftWallX, archCy, TABLE.leftWallX, 336, { kind: 'outer' });
  addWall(TABLE.leftWallX, 336, TABLE.symLeftX, 424, { kind: 'outer' });
  addWall(TABLE.symLeftX, 424, TABLE.symLeftX, 650, { kind: 'outer' });

  // Lower apron side slopes guiding outlane balls toward bottom drain visuals.
  addWall(TABLE.symLeftX, 650, 118, 742, { kind: 'apron' });
  addWall(TABLE.shooterWallX, 650, 482, 742, { kind: 'apron' });
  addWall(118, 742, 236, 756, { kind: 'apron' });
  addWall(482, 742, 364, 756, { kind: 'apron' });

  // 4. Top N-E-O-N rollover lanes (4 lanes centered around x = 300).
  const rolloverLaneXs = [225, 275, 325, 375];
  const rolloverLetters = ['N', 'E', 'O', 'N'];
  const rolloverDividers = [200, 250, 300, 350, 400];
  for (const dx of rolloverDividers) {
    addWall(dx, 92, dx, 126, { kind: 'guide', radius: 4.5, restitution: PHYSICS.guideRestitution });
  }
  const rollovers = rolloverLaneXs.map((x, idx) => ({
    id: idx,
    letter: rolloverLetters[idx],
    x,
    y: 109,
    radius: 17,
  }));

  // 5. Three circular bumpers in upper triangle.
  const bumpers = [
    { id: 0, x: 210, y: 180, radius: PHYSICS.bumperRadius, color: '#ff2e93', label: '100' },
    { id: 1, x: 390, y: 180, radius: PHYSICS.bumperRadius, color: '#22e5ff', label: '100' },
    { id: 2, x: 300, y: 265, radius: PHYSICS.bumperRadius, color: '#ff8a2b', label: '100' },
  ];

  // 6. Five central red lantern targets at y = 380, x = 180..420.
  const lanterns = [180, 240, 300, 360, 420].map((x, idx) => ({
    id: idx,
    x,
    y: 380,
    radius: PHYSICS.lanternRadius,
  }));

  // 7. Central Jackpot sensor zone between lower bumper and lantern row.
  const jackpotZone = {
    x: 300,
    y: 325,
    radius: 23,
  };

  // 8. Left and right elevated ramps (entry sensors + smooth overhead return paths to opposite inlane).
  const leftRampPath = buildArcPath([
    { x: 112, y: 232 },
    { x: 66, y: 152 },
    { x: 96, y: 62 },
    { x: 200, y: 34 },
    { x: 304, y: 28 },
    { x: 420, y: 38 },
    { x: 508, y: 72 },
    { x: 534, y: 158 },
    { x: 522, y: 330 },
    { x: 504, y: 495 },
    { x: 488, y: 604 },
  ]);

  const rightRampPath = buildArcPath([
    { x: 488, y: 232 },
    { x: 534, y: 152 },
    { x: 504, y: 62 },
    { x: 400, y: 34 },
    { x: 296, y: 28 },
    { x: 180, y: 38 },
    { x: 92, y: 72 },
    { x: 66, y: 158 },
    { x: 78, y: 330 },
    { x: 96, y: 495 },
    { x: 112, y: 604 },
  ]);

  const ramps = [
    {
      id: 'left',
      label: 'NOODLE RAMP',
      color: '#ff2e93',
      entry: { x: 112, y: 232, radius: 28 },
      exit: { x: 488, y: 604 },
      arcPath: leftRampPath,
    },
    {
      id: 'right',
      label: 'BAO RAMP',
      color: '#22e5ff',
      entry: { x: 488, y: 232, radius: 28 },
      exit: { x: 112, y: 604 },
      arcPath: rightRampPath,
    },
  ];

  // Small rubber gate posts flanking ramp entrances for clean bounce feedback.
  posts.push(
    { x: 74, y: 214, radius: 6, color: '#ff2e93' },
    { x: 150, y: 226, radius: 6, color: '#ff2e93' },
    { x: 450, y: 226, radius: 6, color: '#22e5ff' },
    { x: 526, y: 214, radius: 6, color: '#22e5ff' },
    // Mid-side rebound posts for lively playfield action.
    { x: 80, y: 468, radius: 7, color: '#ff8a2b' },
    { x: 520, y: 468, radius: 7, color: '#ff8a2b' }
  );

  // 9. Left & right slingshots (triangles above flippers around y = 600).
  const slingshots = [
    {
      id: 'left',
      points: [
        { x: 132, y: 534 },
        { x: 186, y: 626 },
        { x: 132, y: 610 },
      ],
    },
    {
      id: 'right',
      points: [
        { x: 468, y: 534 },
        { x: 414, y: 626 },
        { x: 468, y: 610 },
      ],
    },
  ];

  for (const sling of slingshots) {
    const [pTop, pInner, pOuter] = sling.points;
    // Active kicking face (facing center of playfield)
    addWall(pTop.x, pTop.y, pInner.x, pInner.y, {
      kind: 'slingshot',
      id: sling.id,
      radius: 4.5,
      restitution: PHYSICS.rubberRestitution,
      kickSpeed: PHYSICS.slingshotKickSpeed,
    });
    // Passive rubber back faces
    addWall(pInner.x, pInner.y, pOuter.x, pOuter.y, {
      kind: 'rubber',
      radius: 4,
      restitution: 0.62,
    });
    addWall(pOuter.x, pOuter.y, pTop.x, pTop.y, {
      kind: 'rubber',
      radius: 4,
      restitution: 0.62,
    });
  }

  // 10. Inlane / Outlane divider rails smoothly feeding flipper pivots.
  // Left divider & inlane feed
  addWall(92, 548, 92, 634, { kind: 'laneRail', radius: 4.5, restitution: PHYSICS.guideRestitution });
  addWall(92, 634, 211, 686, { kind: 'laneRail', radius: 4.5, restitution: 0.32 });
  // Right divider & inlane feed
  addWall(508, 548, 508, 634, { kind: 'laneRail', radius: 4.5, restitution: PHYSICS.guideRestitution });
  addWall(508, 634, 389, 686, { kind: 'laneRail', radius: 4.5, restitution: 0.32 });

  // Top rubber caps on lane dividers
  posts.push(
    { x: 92, y: 548, radius: 6, color: '#ffd34e' },
    { x: 508, y: 548, radius: 6, color: '#ffd34e' }
  );

  const outlanes = [
    { id: 'left', xMin: TABLE.symLeftX, xMax: 92, ySensor: 668 },
    { id: 'right', xMin: 508, xMax: TABLE.shooterWallX, ySensor: 668 },
  ];

  // 11. Flipper definitions.
  const deg = Math.PI / 180;
  const flippers = {
    left: {
      side: 'left',
      pivotX: FLIPPER.leftPivotX,
      pivotY: FLIPPER.pivotY,
      length: FLIPPER.length,
      pivotRadius: FLIPPER.pivotRadius,
      tipRadius: FLIPPER.tipRadius,
      restAngle: FLIPPER.restAngleDeg * deg,
      activeAngle: -FLIPPER.activeAngleDeg * deg,
    },
    right: {
      side: 'right',
      pivotX: FLIPPER.rightPivotX,
      pivotY: FLIPPER.pivotY,
      length: FLIPPER.length,
      pivotRadius: FLIPPER.pivotRadius,
      tipRadius: FLIPPER.tipRadius,
      restAngle: Math.PI - FLIPPER.restAngleDeg * deg,
      activeAngle: Math.PI + FLIPPER.activeAngleDeg * deg,
    },
  };

  return {
    archPoints,
    archAtShooterY,
    segments,
    posts,
    rollovers,
    bumpers,
    lanterns,
    jackpotZone,
    ramps,
    slingshots,
    outlanes,
    flippers,
  };
}
