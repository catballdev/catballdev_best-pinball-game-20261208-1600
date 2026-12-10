// Neon Night Market — Keyboard and mouse input controller (flippers, plunger drag, nudge, HUD clicks).

import { CANVAS, TABLE } from './config.js';
import { getHudButtons } from './hud.js';
import { getOverlayButtons } from './render.js';
import { launchPlunger, restartGame, startGame, togglePause } from './world.js';

function hitRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

/**
 * Bind keyboard and pointer controls to the canvas and game world.
 */
export function createInputController(canvas, world, audio, onUserTakeover) {
  const keys = {
    left: false,
    right: false,
    space: false,
  };

  const pointer = {
    left: false,
    right: false,
    draggingPlunger: false,
    dragStartY: 0,
    manualPull: null,
  };

  let pendingNudge = null;

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS.width / Math.max(1, rect.width);
    const scaleY = CANVAS.height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function handleKeyDown(e) {
    audio.unlock();
    const code = e.code;
    const key = e.key ? e.key.toLowerCase() : '';

    if (
      code === 'Space' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Slash'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyM' || key === 'm') {
      audio.toggleMute();
      return;
    }
    if (code === 'KeyR' || key === 'r') {
      onUserTakeover();
      restartGame(world);
      return;
    }
    if (code === 'KeyP' || key === 'p') {
      onUserTakeover();
      togglePause(world);
      return;
    }

    if (code === 'Space') {
      onUserTakeover();
      if (world.mode === 'start') {
        startGame(world);
      } else if (world.mode === 'gameover') {
        restartGame(world);
        return;
      } else if (world.mode === 'paused') {
        togglePause(world);
        return;
      }
      keys.space = true;
      return;
    }

    if (code === 'KeyZ' || code === 'ArrowLeft') {
      onUserTakeover();
      if (world.mode === 'start') startGame(world);
      keys.left = true;
      return;
    }
    if (code === 'Slash' || code === 'ArrowRight') {
      onUserTakeover();
      if (world.mode === 'start') startGame(world);
      keys.right = true;
      return;
    }

    if (world.mode === 'playing') {
      if (code === 'KeyA') pendingNudge = { dx: -1, dy: 0 };
      else if (code === 'KeyD') pendingNudge = { dx: 1, dy: 0 };
      else if (code === 'KeyW') pendingNudge = { dx: 0, dy: -1 };
    }
  }

  function handleKeyUp(e) {
    const code = e.code;
    if (code === 'KeyZ' || code === 'ArrowLeft') keys.left = false;
    else if (code === 'Slash' || code === 'ArrowRight') keys.right = false;
    else if (code === 'Space') keys.space = false;
  }

  function handlePointerDown(e) {
    audio.unlock();
    const pos = toCanvasCoords(e.clientX, e.clientY);

    // 1. Check right sidebar HUD buttons.
    for (const btn of getHudButtons()) {
      if (hitRect(pos.x, pos.y, btn)) {
        if (btn.id === 'mute') {
          audio.toggleMute();
        } else if (btn.id === 'restart') {
          onUserTakeover();
          restartGame(world);
        } else if (btn.id === 'pause') {
          onUserTakeover();
          if (world.mode === 'start' || world.mode === 'gameover') startGame(world);
          else togglePause(world);
        }
        return;
      }
    }

    // 2. Check playfield overlay buttons (Start / Play Again / Resume).
    for (const btn of getOverlayButtons(world)) {
      if (hitRect(pos.x, pos.y, btn)) {
        onUserTakeover();
        if (btn.id === 'startPlay') startGame(world);
        else if (btn.id === 'playAgain') restartGame(world);
        else if (btn.id === 'resumePlay') togglePause(world);
        return;
      }
    }

    // Clicking anywhere on table from start screen begins play immediately.
    if (world.mode === 'start') {
      onUserTakeover();
      startGame(world);
      return;
    }

    if (world.mode !== 'playing') return;
    onUserTakeover();

    // 3. Check shooter lane drag-to-pull plunger.
    const shooterLeft = TABLE.x + TABLE.shooterWallX - 8;
    const shooterRight = TABLE.x + TABLE.width + 6;
    if (pos.x >= shooterLeft && pos.x <= shooterRight && pos.y >= TABLE.y + 420 && pos.y <= TABLE.y + TABLE.height) {
      pointer.draggingPlunger = true;
      pointer.dragStartY = pos.y;
      pointer.manualPull = 0.08;
      return;
    }

    // 4. Playfield left half -> left flipper, right half -> right flipper.
    if (pos.x >= TABLE.x && pos.x < TABLE.x + TABLE.centerX) {
      pointer.left = true;
    } else if (pos.x >= TABLE.x + TABLE.centerX && pos.x < shooterLeft) {
      pointer.right = true;
    }
  }

  function handlePointerMove(e) {
    if (!pointer.draggingPlunger) return;
    const pos = toCanvasCoords(e.clientX, e.clientY);
    const delta = Math.max(0, pos.y - pointer.dragStartY);
    pointer.manualPull = Math.max(0.08, Math.min(1, delta / 110));
  }

  function handlePointerUp() {
    if (pointer.draggingPlunger) {
      const pull = pointer.manualPull ?? 0.5;
      pointer.draggingPlunger = false;
      pointer.manualPull = null;
      launchPlunger(world, pull);
    }
    pointer.left = false;
    pointer.right = false;
  }

  function handleBlur() {
    keys.left = false;
    keys.right = false;
    keys.space = false;
    pointer.left = false;
    pointer.right = false;
    pointer.draggingPlunger = false;
    pointer.manualPull = null;
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);
  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerUp);

  return {
    sample() {
      const nudge = pendingNudge;
      pendingNudge = null;
      return {
        leftFlipper: keys.left || pointer.left,
        rightFlipper: keys.right || pointer.right,
        plungerHeld: keys.space,
        manualPlungerPull: pointer.draggingPlunger ? pointer.manualPull : null,
        nudge,
      };
    },
    destroy() {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    },
  };
}
