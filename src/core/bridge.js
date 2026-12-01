import { W, G, setSeed as applySeed, resetRunClock } from './state.js';
import { setInputOverride, resetInputState } from './input.js';
import { FIXED_DT, stepFixed, resetLoop, getTelemetry } from './loop.js';
import { HEROES, RUN_PERKS } from '../progression.js';
import { checkBossPhaseTransition } from '../sim/bosses.js';
import { tryMountOrEjectVehicle } from '../sim/vehicles.js';
import { getActiveSynergies, syncOrbitals } from '../sim/perks.js';
import { resetHeroAnim } from '../render/animation.js';
import {
  OFFSCREEN_WIDTH,
  OFFSCREEN_HEIGHT,
  normalizeFxPreset,
  syncScanlinesOverlay
} from '../render/webgl_pipeline.js';
import { computeWaterRegion } from '../render/lights.js';
import {
  startNewRun,
  loadCampaignMission,
  loadEndlessWave,
  loadBossRushStage,
  initTitlePreview,
  openKopitiamShop
} from '../sim/menus.js';
import { startAttractDemo, stopAttractDemo } from '../sim/attract_ai.js';

function getHeroSnapshot() {
  if (!G.hero) return null;
  return {
    id: G.hero.heroId,
    x: G.hero.x,
    y: G.hero.y,
    vx: G.hero.vx,
    vy: G.hero.vy,
    hp: G.hero.hp,
    maxHp: G.hero.maxHp,
    variety: G.hero.durianType,
    overheat: G.hero.overheatTimer > 0,
    inVehicle: Boolean(G.hero.vehicle)
  };
}

function getBossSnapshot() {
  if (!G.bossRef || G.bossRef.hp <= 0) return null;
  return {
    type: G.bossRef.type,
    hp: G.bossRef.hp,
    maxHp: G.bossRef.maxHp,
    phase: G.bossRef.phase,
    x: G.bossRef.x,
    y: G.bossRef.y,
    parts: Array.isArray(G.bossRef.parts)
      ? G.bossRef.parts.map((pt) => ({
          id: pt.id,
          label: pt.label,
          ox: pt.ox,
          oy: pt.oy,
          r: pt.r,
          hp: pt.hp,
          maxHp: pt.maxHp,
          broken: Boolean(pt.broken)
        }))
      : [],
    telegraph: G.bossRef.telegraph
      ? {
          kind: G.bossRef.telegraph.kind,
          timer: G.bossRef.telegraph.timer,
          maxTimer: G.bossRef.telegraph.maxTimer,
          x1: G.bossRef.telegraph.x1,
          y1: G.bossRef.telegraph.y1,
          x2: G.bossRef.telegraph.x2,
          y2: G.bossRef.telegraph.y2,
          targetX: G.bossRef.telegraph.targetX,
          targetY: G.bossRef.telegraph.targetY,
          color: G.bossRef.telegraph.color
        }
      : null
  };
}

export function createInspectionBridge(loopCallbacks) {
  function getState() {
    return {
      state: G.state,
      mode: G.mode,
      stageIndex: G.stageIndex,
      endlessWave: G.endlessWave,
      biome: G.currentBiome,
      heroHp: G.hero ? G.hero.hp : 0,
      coins: G.coins,
      score: G.score,
      enemies: G.enemies.length,
      vehicles: G.vehicles.length,
      attractMode: Boolean(G.attractMode)
    };
  }

  function getSnapshot() {
    return {
      state: G.state,
      mode: G.mode,
      attractMode: Boolean(G.attractMode),
      titleIdleTimer: Number(G.titleIdleTimer) || 0,
      stageIndex: G.stageIndex,
      endlessWave: G.endlessWave,
      biome: G.currentBiome,
      time: G.time,
      timeScale: G.timeScale,
      camX: G.camX,
      cameraZoom: G.cameraZoom,
      cameraTargetZoom: G.cameraTargetZoom,
      cameraFocusX: G.cameraFocusX,
      cameraFocusY: G.cameraFocusY,
      letterbox: G.letterbox,
      score: G.score,
      coins: G.coins,
      combo: G.combo,
      maxStageCombo: G.maxStageCombo,
      hero: getHeroSnapshot(),
      boss: getBossSnapshot(),
      bossIntro: G.bossIntro
        ? {
            timer: G.bossIntro.timer,
            maxTimer: G.bossIntro.maxTimer,
            bossType: G.bossIntro.bossType,
            name: G.bossIntro.name,
            subtitle: G.bossIntro.subtitle,
            accentColor: G.bossIntro.accentColor
          }
        : null,
      bossFinisher: G.bossFinisher
        ? {
            timer: G.bossFinisher.timer,
            maxTimer: G.bossFinisher.maxTimer,
            x: G.bossFinisher.x,
            y: G.bossFinisher.y,
            explosionTick: G.bossFinisher.explosionTick,
            bossType: G.bossFinisher.boss ? G.bossFinisher.boss.type : null
          }
        : null,
      enemies: G.enemies.length,
      vehicles: G.vehicles.length,
      bullets: G.bullets.length,
      gasClouds: G.gasClouds.length,
      firePools: G.firePools.length,
      props: G.props.length,
      pows: G.pows.length,
      pickups: G.pickups.length,
      pylons: G.pylons.length,
      parryBeams: G.parryBeams.length,
      vortexFields: G.vortexFields.length,
      orbitals: G.orbitals.length,
      runPerks: G.runPerks.map((p) => p.id),
      activeSynergies: getActiveSynergies(G.runPerks).map((s) => s.id)
    };
  }

  function loadMission(idx, heroId = 'ah_keong') {
    G.selectedHeroIdx = Math.max(0, HEROES.findIndex((h) => h.id === heroId));
    G.mode = 'campaign';
    startNewRun();
    loadCampaignMission(idx);
  }

  function startEndless(wave = 1) {
    G.mode = 'endless';
    startNewRun();
    loadEndlessWave(wave);
  }

  function startBossRush(idx = 0) {
    G.mode = 'boss_rush';
    startNewRun();
    loadBossRushStage(idx);
  }

  function openShopPreview() {
    G.coins = 180;
    openKopitiamShop();
  }

  function setHeroX(x) {
    if (G.hero) {
      G.hero.x = x;
      G.camX = Math.max(0, Math.min(G.levelLength - W, x - 180));
      G.camProgressX = G.camX;
      if (G.hero.anim && Math.abs(x - G.hero.anim.lastX) > 40) {
        resetHeroAnim(G.hero.anim, x, G.hero.y, G.hero.facing || 1, G.hero.heroId);
      }
    }
  }

  function setSeed(seed) {
    const normalized = applySeed(seed);
    resetLoop();
    resetRunClock();
    return normalized;
  }

  function stepFrames(count = 1, dt = FIXED_DT, renderEveryFrame = false) {
    const total = Math.max(0, Math.floor(count));
    if (total === 0) return 0;
    let steps = 0;
    for (let i = 0; i < total; i++) {
      steps += stepFixed(dt, loopCallbacks);
      if (renderEveryFrame && loopCallbacks.render) {
        loopCallbacks.render();
      }
    }
    if (!renderEveryFrame && loopCallbacks.render) {
      loopCallbacks.render();
    }
    return steps;
  }

  function jumpToBoss(missionIdx = 0, heroId = 'ah_keong', phase = 1) {
    loadMission(missionIdx, heroId);
    const bossWave = G.waves.find((w) => w.isBossWave) || G.waves[G.waves.length - 1];
    if (bossWave) {
      for (const w of G.waves) {
        if (w !== bossWave) w.spawned = true;
      }
      setHeroX(bossWave.triggerX + 20);
    }
    for (let i = 0; i < 30 && !G.bossRef; i++) {
      stepFrames(1);
    }
    if (phase >= 2 && G.bossRef) {
      G.bossRef.hp = Math.max(1, Math.round(G.bossRef.maxHp * 0.45));
      G.bossIntro = null;
      G.letterbox = 0;
      G.cameraZoom = 1;
      G.cameraTargetZoom = 1;
      G.bossRef.shootTimer = 0.15;
      checkBossPhaseTransition(G.bossRef);
      stepFrames(1);
    }
    return getSnapshot();
  }

  function jumpToVehicleCombat(missionIdx = 0, heroId = 'ah_keong') {
    loadMission(missionIdx, heroId);
    const vehicle = G.vehicles[0];
    if (vehicle && G.hero) {
      setHeroX(vehicle.x);
      G.hero.y = vehicle.y;
      tryMountOrEjectVehicle(G.hero, true);
      stepFrames(1);
    }
    return getSnapshot();
  }

  function openTitlePreview() {
    resetInputState();
    resetLoop();
    initTitlePreview();
    if (loopCallbacks.render) {
      loopCallbacks.render();
    }
    return getSnapshot();
  }

  function startAttractMode() {
    resetLoop();
    startAttractDemo();
    if (loopCallbacks.render) {
      loopCallbacks.render();
    }
    return getSnapshot();
  }

  function stopAttractMode(returnToTitle = true) {
    stopAttractDemo(returnToTitle);
    if (loopCallbacks.render) {
      loopCallbacks.render();
    }
    return getSnapshot();
  }

  function grantPerk(id) {
    const perk = RUN_PERKS.find((p) => p.id === id);
    if (!perk) return null;
    if (!G.runPerks.some((p) => p.id === id)) {
      G.runPerks.push(perk);
    }
    if (id === 'nyonya_shield') {
      if (G.hero && G.hero.shield < 30) G.hero.shield = 30;
      if (G.coopHero && G.coopHero.shield < 30) G.coopHero.shield = 30;
    }
    if (id === 'thermobaric_master') {
      if (G.hero) G.hero.bioBombs += 2;
      if (G.coopHero) G.coopHero.bioBombs += 2;
    }
    if (id === 'slug_mechanic' && Array.isArray(G.vehicles)) {
      for (const v of G.vehicles) {
        if (v && !v._slugMechApplied) {
          v._slugMechApplied = true;
          v.maxHp = Math.round(v.maxHp * 1.6);
          v.hp = Math.round(v.hp * 1.6);
        }
      }
    }
    if (id === 'orbit_satellites') {
      syncOrbitals();
    }
    return {
      ok: true,
      id: perk.id,
      name: perk.name,
      runPerks: G.runPerks.map((p) => p.id),
      activeSynergies: getActiveSynergies(G.runPerks).map((s) => s.id)
    };
  }

  function setInputState(overrides) {
    setInputOverride(overrides);
  }

  function clearInputState() {
    resetInputState();
  }

  function getRenderInfo() {
    const pipeline = loopCallbacks?.pipeline;
    if (pipeline && typeof pipeline.getInfo === 'function') {
      return pipeline.getInfo();
    }
    const flashScale = G.reduceFlashing ? 0.5 : 1.0;
    return {
      backend: 'canvas2d',
      preset: normalizeFxPreset(G.fxPreset, 'FULL'),
      width: OFFSCREEN_WIDTH,
      height: OFFSCREEN_HEIGHT,
      webglAvailable: false,
      lastLightCount: 0,
      lastShockwaveCount: 0,
      lastChromaPulse: (Number(G.chromaPulse) || 0) * flashScale,
      reduceFlashing: Boolean(G.reduceFlashing),
      waterRegion: computeWaterRegion(G.currentBiome, G.camX)
    };
  }

  function setFxPreset(preset) {
    const pipeline = loopCallbacks?.pipeline;
    let applied;
    if (pipeline && typeof pipeline.setPreset === 'function') {
      applied = pipeline.setPreset(preset);
    } else {
      applied = normalizeFxPreset(preset, G.fxPreset || 'FULL');
      G.fxPreset = applied;
      syncScanlinesOverlay(applied, false);
    }
    if (loopCallbacks?.render) {
      loopCallbacks.render();
    }
    return applied;
  }

  return {
    getState,
    getSnapshot,
    getTelemetry,
    getRenderInfo,
    setFxPreset,
    setSeed,
    stepFrames,
    loadMission,
    startEndless,
    startBossRush,
    openShopPreview,
    openTitlePreview,
    startAttractMode,
    stopAttractMode,
    jumpToBoss,
    jumpToVehicleCombat,
    setHeroX,
    grantPerk,
    setInputState,
    clearInputState
  };
}

const SCENE_HANDLERS = {
  title: (bridge) => bridge.openTitlePreview(),
  attract: (bridge) => bridge.startAttractMode(),
  mission1: (bridge) => bridge.loadMission(0),
  mission2: (bridge) => bridge.loadMission(1),
  mission3: (bridge) => bridge.loadMission(2),
  mission4: (bridge) => bridge.loadMission(3),
  mission5: (bridge) => bridge.loadMission(4),
  jetty: (bridge) => {
    bridge.loadMission(0);
    for (const w of G.waves) {
      if (w.triggerX < 2360 || w.isBossWave) w.spawned = true;
    }
    bridge.setHeroX(2580);
    bridge.stepFrames(1);
  },
  ferry: (bridge) => {
    bridge.loadMission(3);
    bridge.setHeroX(220);
    bridge.stepFrames(1);
  },
  boss1: (bridge) => bridge.jumpToBoss(0),
  boss2: (bridge) => bridge.jumpToBoss(1),
  boss3: (bridge) => bridge.jumpToBoss(2),
  boss4: (bridge) => bridge.jumpToBoss(3),
  boss5: (bridge) => bridge.jumpToBoss(4),
  shop: (bridge) => bridge.openShopPreview(),
  vehicle: (bridge) => bridge.jumpToVehicleCombat(0),
  endless: (bridge) => bridge.startEndless(1),
  bossrush: (bridge) => bridge.startBossRush(0)
};

export function applyBootQueryParams(bridge, pipeline, renderFn) {
  if (typeof window === 'undefined' || !window.location || !window.location.search) {
    return false;
  }
  const params = new URLSearchParams(window.location.search);
  let applied = false;

  const perf = params.get('perf');
  if (perf !== null) {
    const normalizedPerf = perf.trim().toLowerCase();
    if (normalizedPerf === '1' || normalizedPerf === 'true') {
      G.showPerfHud = true;
      applied = true;
    } else if (normalizedPerf === '0' || normalizedPerf === 'false') {
      G.showPerfHud = false;
      applied = true;
    }
  }

  const fx = params.get('fx');
  if (fx) {
    if (bridge && typeof bridge.setFxPreset === 'function') {
      bridge.setFxPreset(fx);
      applied = true;
    } else if (pipeline && typeof pipeline.setPreset === 'function') {
      pipeline.setPreset(fx);
      applied = true;
    }
  }

  const scene = params.get('scene');
  if (scene && bridge) {
    const key = scene.trim().toLowerCase();
    const phaseParam = Number(params.get('phase'));
    const bossMatch = /^boss([1-5])$/.exec(key);
    if (bossMatch && Number.isFinite(phaseParam) && phaseParam >= 2) {
      bridge.jumpToBoss(Number(bossMatch[1]) - 1, 'ah_keong', phaseParam);
      applied = true;
    } else {
      const handler = SCENE_HANDLERS[key];
      if (handler) {
        handler(bridge);
        applied = true;
      }
    }
  }

  const perksParam = params.get('perks');
  if (perksParam && bridge && typeof bridge.grantPerk === 'function') {
    const ids = perksParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const id of ids) {
      if (bridge.grantPerk(id)) {
        applied = true;
      }
    }
    if (G.state === 'shop' && Array.isArray(G.perkDraftChoices) && G.perkDraftChoices.length > 0) {
      const ownedIds = new Set(G.runPerks.map((p) => p.id));
      const candidates = RUN_PERKS.filter(
        (p) => !ownedIds.has(p.id) && !G.perkDraftChoices.some((c) => c.id === p.id)
      );
      for (let i = 0; i < G.perkDraftChoices.length; i++) {
        if (ownedIds.has(G.perkDraftChoices[i].id) && candidates.length > 0) {
          G.perkDraftChoices[i] = candidates.shift();
        }
      }
    }
  }

  if (applied && bridge) {
    const stepParam = Number(params.get('step'));
    if (Number.isFinite(stepParam) && stepParam > 0) {
      bridge.stepFrames(Math.min(600, Math.floor(stepParam)));
    }
  }

  if (applied && typeof renderFn === 'function') {
    renderFn();
  }
  return applied;
}
