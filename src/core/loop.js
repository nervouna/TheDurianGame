import { W, H, G } from './state.js';
import { pollInput, endInputFrame, wasJustPressed, latchUnconsumedEdges, releaseLatchedEdges } from './input.js';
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

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function selectCameraSubject() {
  const hero = G.hero;
  const coop = G.coopHero;
  if (hero && hero.hp > 0) return hero;
  if (coop && coop.hp > 0) return coop;
  return hero;
}

function getDownedCoopBody() {
  if (!G.hero || !G.coopHero) return null;
  if (G.hero.hp <= 0 && G.coopHero.hp > 0) return G.hero;
  if (G.coopHero.hp <= 0 && G.hero.hp > 0) return G.coopHero;
  return null;
}

export function updateCamera(dt) {
  const subject = selectCameraSubject();
  if (!subject) return;
  const maxCam = Math.max(0, G.levelLength - W);
  const lookAhead = (subject.facing >= 0 ? 1 : -1) * 36;
  const downed = G.mode === 'campaign' ? getDownedCoopBody() : null;

  if (G.bossFinisher && G.bossFinisher.timer > 0) {
    const desiredCam = clamp(G.bossFinisher.x - W * 0.56, 0, maxCam);
    G.camX += (desiredCam - G.camX) * Math.min(1, 6 * dt);
    return;
  }

  if (G.bossRef && G.bossRef.hp > 0) {
    const midCam = (subject.x + G.bossRef.x) * 0.5 - W * 0.5;
    const minShowBoss = G.bossRef.x - (W - 64);
    const introBias = G.bossRef.x - W * 0.68;
    const desiredCam =
      G.bossIntro && G.bossIntro.timer > 0
        ? clamp(introBias, 0, maxCam)
        : clamp(Math.max(minShowBoss, midCam), 0, maxCam);
    G.camX += (desiredCam - G.camX) * Math.min(1, 6.5 * dt);
    return;
  }

  if (G.mode === 'campaign') {
    G.camProgressX = Math.max(G.camProgressX || 0, clamp(subject.x - W * 0.44, 0, maxCam));
    if (downed) {
      G.camProgressX = Math.min(G.camProgressX, clamp(downed.x - 48, 0, maxCam));
    }
    const targetCam = subject.x + lookAhead - W * 0.40;
    const minFloor = Math.max(0, G.camProgressX - 36);
    let desiredCam = clamp(Math.max(minFloor, targetCam), 0, maxCam);
    if (downed) {
      const maxKeep = clamp(downed.x - 48, 0, maxCam);
      const minKeep = clamp(downed.x - (W - 72), 0, maxCam);
      desiredCam = clamp(desiredCam, minKeep, maxKeep);
    }
    G.camX += (desiredCam - G.camX) * Math.min(1, 7 * dt);
  } else {
    const desiredCam = clamp(subject.x + lookAhead - W * 0.5, 0, maxCam);
    G.camX += (desiredCam - G.camX) * Math.min(1, 7 * dt);
  }
}

export function updateDirectorCamera(dt) {
  let targetZoom = 1.0;
  let targetLetterbox = 0;
  let targetFocusX = W * 0.5;
  let targetFocusY = H * 0.5;

  if (G.state === 'playing') {
    if (G.bossFinisher && G.bossFinisher.timer > 0) {
      const closing = G.bossFinisher.timer <= 0.28;
      targetZoom = closing ? 1.0 : 1.26;
      targetLetterbox = closing ? 0 : 1;
      targetFocusX = clamp(G.bossFinisher.x - G.camX, 56, W - 56);
      targetFocusY = clamp(G.bossFinisher.y, 56, H - 56);
    } else if (G.bossIntro && G.bossIntro.timer > 0) {
      const closing = G.bossIntro.timer <= 0.25;
      targetZoom = closing ? 1.0 : 1.18;
      targetLetterbox = closing ? 0 : 1;
      if (G.bossRef) {
        const by =
          G.bossRef.type === 'boss_leviathan'
            ? G.bossRef.y - 34
            : G.bossRef.y - G.bossRef.h * 0.5;
        targetFocusX = clamp(G.bossRef.x - G.camX, 64, W - 64);
        targetFocusY = clamp(by, 56, H - 56);
      }
    }
  }

  G.cameraTargetZoom = targetZoom;
  const zoomRate = targetZoom > G.cameraZoom ? 8.0 : 9.5;
  G.cameraZoom += (G.cameraTargetZoom - G.cameraZoom) * Math.min(1, zoomRate * dt);
  if (Math.abs(G.cameraZoom - G.cameraTargetZoom) < 0.001) {
    G.cameraZoom = G.cameraTargetZoom;
  }

  const focusRate = Math.min(1, 8.5 * dt);
  G.cameraFocusX += (targetFocusX - G.cameraFocusX) * focusRate;
  G.cameraFocusY += (targetFocusY - G.cameraFocusY) * focusRate;

  const lbRate = targetLetterbox > G.letterbox ? 9.5 : 10.5;
  G.letterbox += (targetLetterbox - G.letterbox) * Math.min(1, lbRate * dt);
  if (Math.abs(G.letterbox - targetLetterbox) < 0.002) {
    G.letterbox = targetLetterbox;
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
  const scale = G.timeScale === undefined ? 1 : Math.max(0, G.timeScale);
  const simDt = FIXED_DT * scale;

  if (G.attractMode && G.state === 'playing' && G.hitstop <= 0 && callbacks.updateAttract) {
    callbacks.updateAttract(simDt);
  }

  pollInput();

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
  if (wasJustPressed('F3')) {
    G.showPerfHud = !G.showPerfHud;
    G.toastText = `PERF HUD: ${G.showPerfHud ? 'ON' : 'OFF'}`;
    G.toastTimer = 1.4;
    sfx.menuMove();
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
      latchUnconsumedEdges();
    } else {
      releaseLatchedEdges();
      if (callbacks.updatePlaying) callbacks.updatePlaying(simDt, FIXED_DT);
      if (callbacks.updateEffects) callbacks.updateEffects(simDt);
    }
  } else {
    if (G.attractMode && callbacks.updateAttract) {
      callbacks.updateAttract(FIXED_DT);
    } else if (callbacks.handleMenus) {
      callbacks.handleMenus(FIXED_DT);
    }
    if (callbacks.updateEffects) callbacks.updateEffects(FIXED_DT);
  }

  if (G.state !== 'paused') {
    updateDirectorCamera(FIXED_DT);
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
