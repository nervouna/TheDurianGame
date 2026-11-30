import { W, G } from './state.js';
import { pollInput, endInputFrame, wasJustPressed } from './input.js';
import { sfx } from '../audio.js';
import { FX_PRESETS, normalizeFxPreset, syncScanlinesOverlay } from '../render/webgl_pipeline.js';

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;
const STEP_EPSILON = 1e-5;
const MAX_STEPS_PER_CALL = 240;

export const telemetry = {
  fps: 60,
  frameTimeMs: 1000 / 60,
  simSteps: 0
};

let accumulator = 0;
let lastTs = null;
let fpsAccumTime = 0;
let fpsAccumFrames = 0;

export function resetLoop() {
  accumulator = 0;
  lastTs = null;
  fpsAccumTime = 0;
  fpsAccumFrames = 0;
  telemetry.fps = 60;
  telemetry.frameTimeMs = 1000 / 60;
  telemetry.simSteps = 0;
}

export function getTelemetry() {
  return {
    fps: telemetry.fps,
    frameTimeMs: telemetry.frameTimeMs,
    simSteps: telemetry.simSteps,
    timeScale: G.timeScale,
    hitstop: G.hitstop
  };
}

export function updateShake(dt) {
  if (G.shakeTime > 0) {
    G.shakeTime = Math.max(0, G.shakeTime - dt);
    if (G.shakeTime === 0) {
      G.shakeMag = 0;
    }
  }
}

export function updateChromaPulse(dt) {
  if (G.chromaPulse > 0) {
    G.chromaPulse = Math.max(0, G.chromaPulse * Math.exp(-8.5 * dt) - 0.5 * dt);
  } else {
    G.chromaPulse = 0;
  }
}

function cycleFxPreset(pipeline) {
  const current = normalizeFxPreset(
    pipeline && typeof pipeline.getPreset === 'function' ? pipeline.getPreset() : G.fxPreset,
    'FULL'
  );
  const idx = FX_PRESETS.indexOf(current);
  const next = FX_PRESETS[(idx + 1) % FX_PRESETS.length];
  if (pipeline && typeof pipeline.setPreset === 'function') {
    pipeline.setPreset(next);
  } else {
    G.fxPreset = next;
    syncScanlinesOverlay(next, false);
  }
  G.toastText = `FX: ${next}`;
  G.toastTimer = 1.6;
  sfx.menuMove();
  return next;
}

export function updateCamera(dt) {
  if (!G.hero) return;
  if (G.mode === 'campaign') {
    const targetCam = Math.max(G.camX, Math.min(G.levelLength - W, G.hero.x - W * 0.36));
    const desiredCam = G.bossRef
      ? Math.min(G.levelLength - W, Math.max(G.levelLength - W - 36, targetCam))
      : Math.max(0, Math.min(G.levelLength - W, G.hero.x - W * 0.38));
    G.camX += (desiredCam - G.camX) * Math.min(1, 7 * dt);
  } else {
    const desiredCam = Math.max(0, Math.min(G.levelLength - W, G.hero.x - W * 0.5));
    G.camX += (desiredCam - G.camX) * Math.min(1, 7 * dt);
  }
}

function computeAdaptiveBgmState() {
  const hero = G.hero;
  const coop = G.coopHero;
  const overheat = Boolean(
    (hero && hero.overheatTimer > 0) || (coop && coop.overheatTimer > 0)
  );
  const activeHero =
    hero && hero.hp > 0 ? hero : coop && coop.hp > 0 ? coop : null;
  const criticalHp = Boolean(
    G.state === 'playing' &&
    activeHero &&
    activeHero.maxHp > 0 &&
    activeHero.hp / activeHero.maxHp <= 0.25
  );

  let bossPhase = 0;
  if (G.bossRef && G.bossRef.hp > 0) {
    const bossMax = G.bossRef.maxHp > 0 ? G.bossRef.maxHp : 1;
    const bossRatio = G.bossRef.hp / bossMax;
    if (bossRatio <= 0.25) {
      bossPhase = 3;
    } else if (bossRatio < 0.5 || G.bossRef.emperorMutatedAnnounced) {
      bossPhase = 2;
    } else {
      bossPhase = 1;
    }
  }

  return {
    combo: G.combo || 0,
    overheat,
    bossPhase,
    paused: G.state === 'paused',
    criticalHp
  };
}

function executeFixedTick(callbacks) {
  pollInput();

  const scale = G.timeScale === undefined ? 1 : Math.max(0, G.timeScale);
  const simDt = FIXED_DT * scale;

  G.time += FIXED_DT;
  if (typeof sfx.bgm.setAdaptiveState === 'function') {
    sfx.bgm.setAdaptiveState(computeAdaptiveBgmState());
  }
  sfx.bgm.update(FIXED_DT);
  updateShake(FIXED_DT);
  updateChromaPulse(FIXED_DT);

  if (wasJustPressed('KeyV')) {
    cycleFxPreset(callbacks.pipeline);
  }

  if (G.state === 'playing') {
    if (wasJustPressed('KeyM')) sfx.toggleMute();
    if (wasJustPressed('Escape') || wasJustPressed('KeyP')) {
      G.state = 'paused';
      G.pauseIndex = 0;
    } else if (wasJustPressed('KeyR')) {
      if (callbacks.onRestart) callbacks.onRestart();
    } else if (G.hitstop > 0) {
      G.hitstop = Math.max(0, G.hitstop - FIXED_DT);
    } else {
      if (callbacks.updatePlaying) callbacks.updatePlaying(simDt);
      if (callbacks.updateEffects) callbacks.updateEffects(simDt);
    }
  } else {
    if (callbacks.handleMenus) callbacks.handleMenus(FIXED_DT);
    if (callbacks.updateEffects) callbacks.updateEffects(FIXED_DT);
  }

  endInputFrame();
  telemetry.simSteps++;
}

export function stepFixed(dt = FIXED_DT, callbacks = {}) {
  if (dt <= 0) return 0;
  accumulator += dt;
  let steps = 0;
  while (accumulator + STEP_EPSILON >= FIXED_DT && steps < MAX_STEPS_PER_CALL) {
    executeFixedTick(callbacks);
    accumulator = Math.max(0, accumulator - FIXED_DT);
    steps++;
  }
  return steps;
}

export function startLoop(callbacks = {}) {
  lastTs = typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : 0;

  function frame(ts) {
    const elapsedMs = ts - lastTs;
    lastTs = ts;
    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, elapsedMs / 1000));

    if (elapsedMs > 0) {
      telemetry.frameTimeMs = telemetry.frameTimeMs * 0.9 + elapsedMs * 0.1;
      fpsAccumTime += elapsedMs / 1000;
      fpsAccumFrames++;
      if (fpsAccumTime >= 0.5) {
        telemetry.fps = Math.round(fpsAccumFrames / fpsAccumTime);
        fpsAccumTime = 0;
        fpsAccumFrames = 0;
      }
    }

    stepFixed(rawDt, callbacks);
    if (callbacks.render) callbacks.render();

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(frame);
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(frame);
  }
}
