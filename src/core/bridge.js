import { W, G, setSeed as applySeed, resetRunClock } from './state.js';
import { setInputOverride, resetInputState } from './input.js';
import { FIXED_DT, stepFixed, resetLoop, getTelemetry } from './loop.js';
import { HEROES } from '../progression.js';
import { checkBossPhaseTransition } from '../sim/bosses.js';
import { tryMountOrEjectVehicle } from '../sim/vehicles.js';
import {
  startNewRun,
  loadCampaignMission,
  loadEndlessWave,
  loadBossRushStage,
  initTitlePreview,
  openKopitiamShop
} from '../sim/menus.js';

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
    y: G.bossRef.y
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
      vehicles: G.vehicles.length
    };
  }

  function getSnapshot() {
    return {
      state: G.state,
      mode: G.mode,
      stageIndex: G.stageIndex,
      endlessWave: G.endlessWave,
      biome: G.currentBiome,
      time: G.time,
      camX: G.camX,
      score: G.score,
      coins: G.coins,
      combo: G.combo,
      maxStageCombo: G.maxStageCombo,
      hero: getHeroSnapshot(),
      boss: getBossSnapshot(),
      enemies: G.enemies.length,
      vehicles: G.vehicles.length,
      bullets: G.bullets.length,
      gasClouds: G.gasClouds.length,
      firePools: G.firePools.length,
      props: G.props.length,
      pows: G.pows.length,
      pickups: G.pickups.length,
      runPerks: G.runPerks.map((p) => p.id)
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

  function setInputState(overrides) {
    setInputOverride(overrides);
  }

  function clearInputState() {
    resetInputState();
  }

  return {
    getState,
    getSnapshot,
    getTelemetry,
    setSeed,
    stepFrames,
    loadMission,
    startEndless,
    startBossRush,
    openShopPreview,
    openTitlePreview,
    jumpToBoss,
    jumpToVehicleCombat,
    setHeroX,
    setInputState,
    clearInputState
  };
}
