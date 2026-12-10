// Neon Night Market — Main entry point, fixed 1/60s simulation loop, and URL shot/seed routing.

import { SoundEngine } from './audio.js';
import { PHYSICS, RULES } from './config.js';
import { renderHud } from './hud.js';
import { createInputController } from './input.js';
import { drawBackdrop, renderPlayfield } from './render.js';
import { buildShotWorld } from './shots.js';
import { createWorld, stepWorld } from './world.js';

function parseLaunchParams() {
  const params = new URLSearchParams(window.location.search);
  const rawSeed = params.get('seed');
  const parsedSeed = rawSeed !== null ? Number(rawSeed) : RULES.defaultSeed;
  const seed = Number.isFinite(parsedSeed) && parsedSeed >= 0 ? Math.floor(parsedSeed) : RULES.defaultSeed;
  const shot = params.get('shot');
  return { seed, shot };
}

function renderFrame(ctx, world, audio) {
  drawBackdrop(ctx, world.time);
  renderPlayfield(ctx, world);
  renderHud(ctx, world, audio);
}

function bootstrap() {
  const canvas = document.getElementById('stage');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { seed, shot } = parseLaunchParams();
  const audio = new SoundEngine();

  let frozenForShot = Boolean(shot);
  const world = shot ? buildShotWorld(shot, seed) : createWorld(seed, { shotMode: false });

  const input = createInputController(canvas, world, audio, () => {
    frozenForShot = false;
  });

  // Render initial frame immediately (crucial for deterministic first-frame screenshots).
  renderFrame(ctx, world, audio);

  let lastTimestamp = performance.now();
  let accumulator = 0;

  function loop(now) {
    const rawDt = (now - lastTimestamp) / 1000;
    lastTimestamp = now;

    if (!frozenForShot) {
      const clampedDt = Math.min(0.1, Math.max(0, rawDt));
      accumulator += clampedDt;
      let steps = 0;
      while (accumulator >= PHYSICS.fixedDt && steps < 6) {
        const controls = input.sample();
        stepWorld(world, controls, PHYSICS.fixedDt);
        if (world.audioQueue.length > 0) {
          audio.playQueue(world.audioQueue);
        }
        accumulator -= PHYSICS.fixedDt;
        steps += 1;
      }
    }

    renderFrame(ctx, world, audio);
    window.requestAnimationFrame(loop);
  }

  window.requestAnimationFrame(loop);
}

bootstrap();
