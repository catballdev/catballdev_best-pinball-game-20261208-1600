// Neon Night Market — Substepped 2D pinball physics with flipper angular-velocity transfer.

import { FLIPPER, LAUNCHER, PHYSICS, TABLE } from './config.js';
import { evaluateArcPath } from './table.js';

/**
 * Clamp ball velocity magnitude to prevent runaway physics impulses.
 */
function clampBallSpeed(ball) {
  const spd = Math.hypot(ball.vx, ball.vy);
  if (spd > PHYSICS.maxSpeed) {
    const scale = PHYSICS.maxSpeed / spd;
    ball.vx *= scale;
    ball.vy *= scale;
  }
}

/**
 * Step a single flipper toward its target angle and return the actual angular velocity for this substep.
 */
function stepFlipper(flipper, pressed, dt) {
  const target = pressed ? flipper.activeAngle : flipper.restAngle;
  const diff = target - flipper.angle;
  if (Math.abs(diff) < 1e-6) {
    flipper.omega = 0;
    return;
  }
  const movingUp = flipper.side === 'left' ? diff < 0 : diff > 0;
  const maxRate = movingUp ? FLIPPER.upOmega : FLIPPER.downOmega;
  const maxStep = maxRate * dt;
  const delta = Math.abs(diff) <= maxStep ? diff : Math.sign(diff) * maxStep;
  flipper.angle += delta;
  flipper.omega = delta / dt;
}

/**
 * Resolve collision between a ball and a static line segment (capsule with endpoint radii).
 */
function resolveBallSegment(ball, seg, events) {
  // One-way gate at shooter exit: only collides when ball is to the left of the gate moving rightward.
  if (seg.oneWayNormalX !== 0) {
    if (ball.x >= seg.x1 - 1 || ball.vx <= 0) {
      return;
    }
  }

  const abx = seg.x2 - seg.x1;
  const aby = seg.y2 - seg.y1;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-8) return;

  let t = ((ball.x - seg.x1) * abx + (ball.y - seg.y1) * aby) / abLenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  const cx = seg.x1 + abx * t;
  const cy = seg.y1 + aby * t;
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distSq = dx * dx + dy * dy;
  const minDist = ball.r + seg.radius;

  if (distSq >= minDist * minDist) return;

  const dist = Math.sqrt(distSq);
  let nx;
  let ny;
  if (dist > 1e-6) {
    nx = dx / dist;
    ny = dy / dist;
  } else {
    const len = Math.sqrt(abLenSq);
    nx = -aby / len;
    ny = abx / len;
    if (nx * ball.vx + ny * ball.vy > 0) {
      nx = -nx;
      ny = -ny;
    }
  }

  // Separate penetration
  const overlap = minDist - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn >= 0) return;

  if (seg.kind === 'slingshot' && seg.kickSpeed > 0) {
    // Only kick when hitting from the playfield-facing normal (pointing upward/inward).
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    const outNormal = Math.max(seg.kickSpeed, -vn * 1.15);
    ball.vx = tx * vt * 0.92 + nx * outNormal;
    ball.vy = ty * vt * 0.92 + ny * outNormal;
    clampBallSpeed(ball);
    events.push({ type: 'slingshot', id: seg.id, x: cx, y: cy });
    return;
  }

  const impulse = -(1 + seg.restitution) * vn;
  ball.vx += nx * impulse;
  ball.vy += ny * impulse;

  // Mild tangential damping on rails for clean controlled rolling.
  const tx = -ny;
  const ty = nx;
  const vt = ball.vx * tx + ball.vy * ty;
  ball.vx -= tx * vt * 0.012;
  ball.vy -= ty * vt * 0.012;
  clampBallSpeed(ball);
}

/**
 * Resolve collision between a ball and a static circle (bumper, lantern target, or rubber post).
 */
function resolveBallCircle(ball, cx, cy, cr, opts, events) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distSq = dx * dx + dy * dy;
  const minDist = ball.r + cr;
  if (distSq >= minDist * minDist) return false;

  const dist = Math.sqrt(distSq);
  const nx = dist > 1e-6 ? dx / dist : 0;
  const ny = dist > 1e-6 ? dy / dist : -1;

  ball.x = cx + nx * (minDist + 0.15);
  ball.y = cy + ny * (minDist + 0.15);

  const vn = ball.vx * nx + ball.vy * ny;
  if (opts.kind === 'bumper') {
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    const exitNormal = Math.max(PHYSICS.bumperMinExitSpeed, Math.abs(vn) * PHYSICS.bumperBoostFactor);
    ball.vx = tx * vt * 0.7 + nx * exitNormal;
    ball.vy = ty * vt * 0.7 + ny * exitNormal;
    clampBallSpeed(ball);
    events.push({ type: 'bumper', id: opts.id, x: cx + nx * cr, y: cy + ny * cr });
    return true;
  }

  if (opts.kind === 'lantern') {
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    const exitNormal = Math.max(PHYSICS.lanternMinExitSpeed, -vn * 0.85);
    if (vn < 0) {
      ball.vx = tx * vt * 0.92 + nx * exitNormal;
      ball.vy = ty * vt * 0.92 + ny * exitNormal;
      clampBallSpeed(ball);
    }
    events.push({ type: 'lantern', id: opts.id, x: cx + nx * cr, y: cy + ny * cr });
    return true;
  }

  // Rubber post
  if (vn < 0) {
    const impulse = -(1 + PHYSICS.rubberRestitution) * vn;
    ball.vx += nx * impulse;
    ball.vy += ny * impulse;
    clampBallSpeed(ball);
  }
  return true;
}

/**
 * Resolve ball collision with a tapered rotating flipper, transferring tip tangential velocity.
 */
function resolveBallFlipper(ball, flipper, events) {
  const cosA = Math.cos(flipper.angle);
  const sinA = Math.sin(flipper.angle);
  const tipX = flipper.pivotX + cosA * flipper.length;
  const tipY = flipper.pivotY + sinA * flipper.length;

  const abx = tipX - flipper.pivotX;
  const aby = tipY - flipper.pivotY;
  const abLenSq = abx * abx + aby * aby;

  let t = ((ball.x - flipper.pivotX) * abx + (ball.y - flipper.pivotY) * aby) / abLenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  const cx = flipper.pivotX + abx * t;
  const cy = flipper.pivotY + aby * t;
  const localRadius = flipper.pivotRadius + (flipper.tipRadius - flipper.pivotRadius) * t;
  const minDist = ball.r + localRadius;

  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return;

  const dist = Math.sqrt(distSq);
  let nx;
  let ny;
  if (dist > 1e-6) {
    nx = dx / dist;
    ny = dy / dist;
  } else {
    // Fallback normal pointing upward off the flipper top surface.
    nx = flipper.side === 'left' ? sinA : -sinA;
    ny = flipper.side === 'left' ? -cosA : cosA;
  }

  // Push ball out cleanly
  const overlap = minDist - dist;
  ball.x += nx * (overlap + 0.15);
  ball.y += ny * (overlap + 0.15);

  // Tangential velocity of the flipper surface at contact point (r = contact - pivot):
  // In screen coordinates (x right, y down), v_tangential = (-omega * ry, +omega * rx).
  const rx = cx - flipper.pivotX;
  const ry = cy - flipper.pivotY;
  const surfVx = -flipper.omega * ry;
  const surfVy = flipper.omega * rx;

  const relVx = ball.vx - surfVx;
  const relVy = ball.vy - surfVy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const isSwingingUp = flipper.side === 'left' ? flipper.omega < -1 : flipper.omega > 1;
    const restitution = isSwingingUp ? 0.54 : FLIPPER.restitution;
    const impulse = -(1 + restitution) * relVn;
    ball.vx += nx * impulse;
    ball.vy += ny * impulse;

    // Ensure vigorous upward swing transfers crisp tangential velocity for reliable ramp shots.
    if (isSwingingUp) {
      const tangentBoost = 0.22 * t;
      ball.vx += surfVx * tangentBoost;
      ball.vy += surfVy * tangentBoost;
      if (ball.hitFlipperCooldown <= 0) {
        events.push({ type: 'flipperHit', side: flipper.side, x: cx, y: cy });
        ball.hitFlipperCooldown = 0.08;
      }
    } else {
      // Gentle damping on resting flipper lets skilled players cradle and aim the ball.
      ball.vx *= 0.96;
      ball.vy *= 0.98;
    }
    clampBallSpeed(ball);
  }
}

/**
 * Resolve ball-to-ball elastic collisions during multiball.
 */
function resolveBallPair(a, b) {
  if (a.onRamp || b.onRamp || a.inShooter || b.inShooter) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.r + b.r;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq < 1e-8) return;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const halfOverlap = (minDist - dist) * 0.5;
  a.x -= nx * halfOverlap;
  a.y -= ny * halfOverlap;
  b.x += nx * halfOverlap;
  b.y += ny * halfOverlap;

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;

  const imp = -(1 + 0.85) * vn * 0.5;
  a.vx -= nx * imp;
  a.vy -= ny * imp;
  b.vx += nx * imp;
  b.vy += ny * imp;
  clampBallSpeed(a);
  clampBallSpeed(b);
}

/**
 * Advance all balls and flippers by one fixed frame `dt` using adaptive substeps (<4px per substep).
 */
export function stepPhysics(state, table, controls, dt) {
  const events = [];

  // Determine required substeps so fastest active ball never moves more than PHYSICS.maxStepMove px.
  let maxSpd = 0;
  for (const ball of state.balls) {
    if (!ball.onRamp) {
      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd > maxSpd) maxSpd = spd;
    }
  }
  const needed = Math.ceil((maxSpd * dt) / PHYSICS.maxStepMove);
  const substeps = Math.max(PHYSICS.minSubsteps, Math.min(PHYSICS.maxSubsteps, needed));
  const subDt = dt / substeps;

  const leftActive = !state.tilted && controls.leftFlipper;
  const rightActive = !state.tilted && controls.rightFlipper;

  for (let s = 0; s < substeps; s++) {
    stepFlipper(state.flippers.left, leftActive, subDt);
    stepFlipper(state.flippers.right, rightActive, subDt);

    for (const ball of state.balls) {
      if (ball.hitFlipperCooldown > 0) {
        ball.hitFlipperCooldown = Math.max(0, ball.hitFlipperCooldown - subDt);
      }
      if (ball.rampCooldown > 0) {
        ball.rampCooldown = Math.max(0, ball.rampCooldown - subDt);
      }

      // 1. Ball travelling along an elevated overhead ramp track.
      if (ball.onRamp) {
        const ramp = table.ramps.find((r) => r.id === ball.onRamp.id);
        ball.onRamp.elapsed += subDt;
        const u = ball.onRamp.elapsed / PHYSICS.rampTravelDuration;
        if (u >= 1) {
          ball.x = ramp.exit.x;
          ball.y = ramp.exit.y;
          ball.vx = 0;
          ball.vy = PHYSICS.rampExitDownSpeed;
          ball.onRamp = null;
          ball.rampCooldown = 0.45;
          events.push({ type: 'rampExit', id: ramp.id, x: ball.x, y: ball.y });
        } else {
          const pos = evaluateArcPath(ramp.arcPath, u);
          ball.vx = (pos.x - ball.x) / subDt;
          ball.vy = (pos.y - ball.y) / subDt;
          ball.x = pos.x;
          ball.y = pos.y;
        }
        continue;
      }

      // 2. Ball resting on the shooter plunger waiting to be launched.
      if (ball.inShooter && ball.restingOnPlunger) {
        const plungerTopY = LAUNCHER.restY + state.plungerPull * LAUNCHER.maxPullOffset;
        ball.x = TABLE.shooterCenterX;
        ball.y = plungerTopY - ball.r;
        ball.vx = 0;
        ball.vy = 0;
        continue;
      }

      // 3. Free playfield integration.
      ball.vy += PHYSICS.gravity * subDt;
      ball.vx *= PHYSICS.rollingDamp;
      ball.vy *= PHYSICS.rollingDamp;
      clampBallSpeed(ball);

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Track shooter lane exit / re-entry onto plunger.
      if (ball.inShooter) {
        if (ball.x < TABLE.shooterWallX - ball.r) {
          ball.inShooter = false;
        } else {
          const plungerTopY = LAUNCHER.restY + state.plungerPull * LAUNCHER.maxPullOffset;
          if (ball.y + ball.r >= plungerTopY && ball.vy >= 0) {
            ball.y = plungerTopY - ball.r;
            ball.x = TABLE.shooterCenterX;
            ball.vx = 0;
            ball.vy = 0;
            ball.restingOnPlunger = true;
            ball.skillShotArmed = false;
            continue;
          }
        }
      }

      // 4. Collisions with walls, guides, slingshots, and one-way gate.
      for (const seg of table.segments) {
        resolveBallSegment(ball, seg, events);
      }

      // 5. Collisions with bumpers, lantern targets, and rubber posts.
      for (const bumper of table.bumpers) {
        resolveBallCircle(ball, bumper.x, bumper.y, bumper.radius, { kind: 'bumper', id: bumper.id }, events);
      }
      for (const lantern of table.lanterns) {
        resolveBallCircle(ball, lantern.x, lantern.y, lantern.radius, { kind: 'lantern', id: lantern.id }, events);
      }
      for (const post of table.posts) {
        resolveBallCircle(ball, post.x, post.y, post.radius, { kind: 'post' }, events);
      }

      // 6. Flipper collisions.
      resolveBallFlipper(ball, state.flippers.left, events);
      resolveBallFlipper(ball, state.flippers.right, events);

      // 7. Sensor checks: Rollovers, Ramp entries, Jackpot star, Outlanes, Center Drain.
      for (const ro of table.rollovers) {
        const d = Math.hypot(ball.x - ro.x, ball.y - ro.y);
        if (d < ro.radius) {
          if (ball.activeRolloverId !== ro.id) {
            ball.activeRolloverId = ro.id;
            events.push({ type: 'rollover', id: ro.id, ballId: ball.id, x: ro.x, y: ro.y });
          }
        } else if (ball.activeRolloverId === ro.id) {
          ball.activeRolloverId = -1;
        }
      }

      if (ball.rampCooldown <= 0 && !ball.inShooter) {
        for (const ramp of table.ramps) {
          const d = Math.hypot(ball.x - ramp.entry.x, ball.y - ramp.entry.y);
          if (d <= ramp.entry.radius && -ball.vy >= PHYSICS.rampEntryMinUpSpeed) {
            ball.onRamp = { id: ramp.id, elapsed: 0 };
            ball.x = ramp.entry.x;
            ball.y = ramp.entry.y;
            events.push({ type: 'rampEnter', id: ramp.id, ballId: ball.id, x: ramp.entry.x, y: ramp.entry.y });
            break;
          }
        }
      }

      // Jackpot sensor check during multiball.
      if (!ball.onRamp && state.jackpotLit && state.jackpotCooldown <= 0) {
        const dj = Math.hypot(ball.x - table.jackpotZone.x, ball.y - table.jackpotZone.y);
        if (dj <= table.jackpotZone.radius + ball.r) {
          events.push({ type: 'jackpot', ballId: ball.id, x: table.jackpotZone.x, y: table.jackpotZone.y });
        }
      }

      // Outlane drain check.
      if (!ball.onRamp && !ball.inShooter) {
        for (const ol of table.outlanes) {
          if (ball.x >= ol.xMin && ball.x <= ol.xMax && ball.y >= ol.ySensor) {
            ball.drained = 'outlane';
            events.push({ type: 'drain', reason: 'outlane', side: ol.id, ballId: ball.id, x: ball.x, y: ball.y });
            break;
          }
        }
        // Center drain below flippers.
        if (!ball.drained && ball.y >= TABLE.drainY) {
          ball.drained = 'center';
          events.push({ type: 'drain', reason: 'center', ballId: ball.id, x: ball.x, y: ball.y });
        }
      }
    }

    // 8. Ball-to-ball collisions during multiball.
    for (let i = 0; i < state.balls.length; i++) {
      for (let j = i + 1; j < state.balls.length; j++) {
        resolveBallPair(state.balls[i], state.balls[j]);
      }
    }
  }

  return events;
}
