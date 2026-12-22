// Headless ESM regression suite (compatible with Node.js CI):
// Verifies deterministic seeded stepping, window.__DURIAN_GAME__ inspection bridge,
// all 5 Penang Missions + 5 Boss Phase 1 & 2, 3 Heroes, 6 Durian varieties,
// Chemical Reactions (Thermobaric, Chain Lightning, Cryo Shatter), Vehicles + Anti-Air + Eject,
// Kopitiam Shop Perk Draft + Purchase, Endless Waves 1 & 5, 5-Boss Rush, and Telemetry.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

function makeMockCanvas(width = 64, height = 64) {
  const listeners = new Map();
  return {
    width,
    height,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(type, event = {}) {
      for (const fn of listeners.get(type) || []) {
        fn(event);
      }
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width, height };
    },
    getContext(type) {
      if (type === 'webgl2') return null;
      return {
        imageSmoothingEnabled: false,
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        globalAlpha: 1,
        filter: 'none',
        textAlign: 'left',
        save() {},
        restore() {},
        translate() {},
        scale() {},
        rotate() {},
        clearRect() {},
        fillRect() {},
        strokeRect() {},
        fillText() {},
        drawImage() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        arc() {},
        stroke() {},
        fill() {},
        getImageData(_x, _y, w, h) {
          return { data: new Uint8ClampedArray(w * h * 4) };
        },
        putImageData() {}
      };
    }
  };
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`Assertion failed: ${msg}`);
  }
}

function readAchievements() {
  const raw = globalThis.localStorage.getItem('durian_slug_penang_save_v1');
  if (!raw) return {};
  return JSON.parse(raw).achievements || {};
}

const windowListeners = new Map();
if (!globalThis.window) {
  globalThis.window = {};
}
globalThis.window.AudioContext = null;
globalThis.window.addEventListener = (type, fn) => {
  if (!windowListeners.has(type)) windowListeners.set(type, []);
  windowListeners.get(type).push(fn);
};
globalThis.window.dispatchEvent = (type, event = {}) => {
  for (const fn of windowListeners.get(type) || []) {
    fn(event);
  }
};

const mainGameCanvas = makeMockCanvas(512, 288);

if (!globalThis.localStorage) {
  globalThis.localStorage = {
    _store: {},
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null;
    },
    setItem(k, v) {
      this._store[k] = String(v);
    }
  };
}

globalThis.document = {
  createElement() {
    return makeMockCanvas(64, 64);
  },
  getElementById(id) {
    return id === 'gameCanvas' ? mainGameCanvas : makeMockCanvas(512, 288);
  }
};

if (!globalThis.performance) {
  globalThis.performance = { now: () => 0 };
}

globalThis.requestAnimationFrame = () => {};

await import('../src/game.js');
const {
  G,
  PREFS_KEY,
  MAX_ACTIVE_POPUPS,
  POPUP_MERGE_WINDOW_SEC,
  POPUP_MERGE_RADIUS_PX,
  POPUP_PRIORITY,
  classifyPopupPriority,
  addPopup,
  loadPrefs,
  applyAudioPrefs,
  setReduceFlashing,
  toggleReduceFlashing,
  rng
} = await import('../src/core/state.js');
const {
  MAX_LIGHTS,
  MAX_SHOCKWAVES,
  collectFrameLights,
  getBiomeAtmosphere,
  computeWaterRegion,
  collectFrameShockwaves
} = await import('../src/render/lights.js');
const {
  COMPOSITOR_FRAGMENT_SHADER,
  computeWaterRegion: pipelineComputeWaterRegion,
  syncScanlinesOverlay
} = await import('../src/render/webgl_pipeline.js');
const { ditherBand } = await import('../src/pixel_engine.js');
const { GROUND_Y, DURIAN_VARIETIES } = await import('../src/world.js');
const {
  createVerletChain,
  resetVerletChain,
  stepVerletChain
} = await import('../src/sim/verlet_chain.js');
const {
  createHeroAnimState,
  resetHeroAnim,
  updateHeroAnim,
  createVehicleAnimState,
  updateVehicleAnim
} = await import('../src/render/animation.js');
const { damageEnemy, hurtPlayer, triggerExplosion, triggerThermobaricCombo } = await import('../src/sim/combat.js');
const { renderScene, renderUI } = await import('../src/render/renderer.js');
const {
  createStreetProp,
  getPropDamageState,
  damageStreetProp,
  spawnDebris,
  updateEffects
} = await import('../src/sim/props.js');
const {
  buildStageCables,
  applyCableImpulse,
  updateCables,
  getCableLightEmitters
} = await import('../src/sim/cables.js');
const { drawCables } = await import('../src/render/cables_fx.js');
const { drawPerkEffects } = await import('../src/render/perk_fx.js');
const { BG_MANIFEST, SPRITE_MANIFEST, hdAssets } = await import('../src/assets.js');
const {
  TRANSITION_WORLD_X,
  PLATFORM_THEMES,
  resolvePlatformTheme,
  computeJettyBackdropBlend,
  renderPenangParallax,
  renderStagePlatforms,
  renderPenangGroundAndForeground
} = await import('../src/art_penang.js');
const { buildCampaignStage } = await import('../src/world.js');
const {
  getArtCache,
  bakePropSprites,
  bakeDebris,
  drawDurianFlail,
  drawHero,
  drawHeroSilhouetteRim,
  drawVehicle,
  drawProp,
  drawRuin
} = await import('../src/sprites.js');
const {
  DSPSynth,
  MAX_ACTIVE_VOICES,
  MUFFLE_OPEN_HZ,
  MUFFLE_CLOSED_HZ,
  createDSPSynth
} = await import('../src/audio/dsp_synth.js');
const {
  AdaptiveBGM,
  TRACKS,
  TRACK_NAMES,
  STEPS_PER_TRACK
} = await import('../src/audio/adaptive_bgm.js');
const { ArcadeBGM } = await import('../src/bgm.js');
const {
  ArcadeFoley,
  VOICE_ARCHETYPES,
  classifyVoiceArchetype
} = await import('../src/audio/foley.js');
const { ArcadeAudio, sfx } = await import('../src/audio.js');
const { RUN_PERKS, loadSaveData } = await import('../src/progression.js');
const { spawnEnemy } = await import('../src/sim/enemies.js');
const {
  PERK_SYNERGIES,
  getActiveSynergies,
  getChoiceSynergies,
  getPerkSynergyPlans
} = await import('../src/sim/perks.js');
const { applyBootQueryParams } = await import('../src/core/bridge.js');
const { hasInputOverride, handleCanvasMouseMove, isKeyDown } = await import('../src/core/input.js');
const { getHeroPortraitMood, drawHUD, drawOverlay } = await import('../src/ui.js');
const {
  HUD_WIDTH,
  HUD_HEIGHT,
  HUD_RECTS,
  HUD_COVISIBILITY,
  COMBO_POP_MAX_SCALE,
  COMBO_POP_OFFSET_Y,
  STAGE_BANNER_ENTRY_FLASH_SECONDS,
  STAGE_BANNER_FLASH_COLOR,
  STAGE_BANNER_STEADY_COLOR,
  rectsIntersect,
  isRectWithinCanvas,
  getScaledComboRect,
  getPerfPillRect,
  getToastRect,
  getAttractPressKeyBannerRect,
  getLetterboxRects,
  getStageBannerTextColor
} = await import('../src/render/hud_layout.js');

const api = globalThis.window.__DURIAN_GAME__;
assert(api, 'Missing __DURIAN_GAME__ test bridge');

const requiredMethods = [
  'getState',
  'loadMission',
  'startEndless',
  'startBossRush',
  'openShopPreview',
  'setHeroX',
  'setSeed',
  'stepFrames',
  'getSnapshot',
  'getTelemetry',
  'getRenderInfo',
  'setFxPreset',
  'jumpToBoss',
  'jumpToVehicleCombat',
  'openTitlePreview',
  'startAttractMode',
  'stopAttractMode',
  'grantPerk',
  'setInputState',
  'clearInputState'
];
for (const m of requiredMethods) {
  assert(typeof api[m] === 'function', `Missing bridge method: ${m}`);
}

function tapKey(code, framesAfter = 0) {
  api.setInputState({ justPressed: { [code]: true } });
  api.stepFrames(1);
  api.clearInputState();
  if (framesAfter > 0) api.stepFrames(framesAfter);
}

// 1. Determinism Check: two seeded (1337) 60-frame Mission 1 combat sequences
function runSeededCombatSequence() {
  api.setSeed(1337);
  api.loadMission(0, 'ah_keong');
  api.setHeroX(310);
  let frame = 0;
  api.setInputState(() => {
    const f = frame++;
    return {
      keys: {
        KeyD: true,
        KeyJ: f >= 1 && f < 16
      },
      justPressed: {
        KeyJ: f === 1,
        KeyU: f === 24
      }
    };
  });
  api.stepFrames(60);
  const snap = api.getSnapshot();
  api.clearInputState();
  return snap;
}

const detA = runSeededCombatSequence();
const detB = runSeededCombatSequence();
assert(detA.score > 0, `Expected seeded combat to score points, got ${detA.score}`);
assert(detA.hero.x === detB.hero.x && detA.hero.y === detB.hero.y, 'Determinism failed: hero position mismatch');
assert(detA.score === detB.score, 'Determinism failed: score mismatch');
assert(detA.enemies === detB.enemies, 'Determinism failed: enemy count mismatch');
assert(JSON.stringify(detA) === JSON.stringify(detB), 'Determinism failed: full snapshot mismatch');

// 2. Title Preview & Menu Flow
const titleSnap = api.openTitlePreview();
assert(titleSnap.state === 'title' && titleSnap.biome === 'georgetown', 'openTitlePreview failed');
api.stepFrames(3);
tapKey('KeyJ', 2);
assert(api.getSnapshot().state === 'select', 'Title -> Select failed');
tapKey('KeyJ', 2);
assert(api.getSnapshot().state === 'map_intro', 'Select -> Map Intro failed');
tapKey('KeyJ', 4);
assert(api.getSnapshot().state === 'playing', 'Map Intro -> Playing failed');

// 3. All 5 Campaign Missions + All 5 Bosses (Phase 1 & Phase 2) + 3 Heroes + 6 Durians
const heroes = ['ah_keong', 'mei_ling', 'anand'];
const durians = ['kampung', 'musang', 'bio', 'redprawn', 'blackthorn', 'bamboo'];
const bossTypes = ['boss', 'boss_naga', 'boss_wafer', 'boss_leviathan', 'boss_emperor'];

for (let m = 0; m < 5; m++) {
  const h = heroes[m % heroes.length];
  const p1 = api.jumpToBoss(m, h, 1);
  assert(p1.state === 'playing' && p1.mode === 'campaign' && p1.stageIndex === m, `Mission ${m + 1} P1 state invalid`);
  assert(p1.hero.id === h, `Mission ${m + 1} hero mismatch`);
  assert(p1.boss && p1.boss.type === bossTypes[m], `Mission ${m + 1} boss type mismatch`);
  assert(p1.boss.hp === p1.boss.maxHp, `Mission ${m + 1} phase 1 boss should have full HP`);
  assert(p1.enemies >= 1, `Mission ${m + 1} phase 1 boss wave empty`);
  api.stepFrames(15);

  const p2 = api.jumpToBoss(m, h, 2);
  assert(p2.boss && p2.boss.type === bossTypes[m], `Mission ${m + 1} phase 2 boss type mismatch`);
  assert(p2.boss.hp < p2.boss.maxHp * 0.5, `Mission ${m + 1} phase 2 boss HP not lowered`);
  api.stepFrames(75);
  const p2After = api.getSnapshot();
  assert(p2After.boss && p2After.boss.phase > 0, `Mission ${m + 1} phase 2 AI did not advance`);
}

for (const heroId of heroes) {
  api.loadMission(0, heroId);
  assert(api.getSnapshot().hero.id === heroId, `Hero load failed for ${heroId}`);
  for (let d = 0; d < durians.length; d++) {
    tapKey(`Digit${d + 1}`);
    assert(api.getSnapshot().hero.variety === durians[d], `Durian switch failed for ${durians[d]}`);
    tapKey('KeyJ', 14);
  }
  tapKey('KeyU', 4);
  tapKey('KeyL', 4);
}

// 4. Chemical Reactions: Thermobaric Blast, Chain Lightning, Cryo Shatter
// 4a. Thermobaric Blast (Bio-Gas cloud + Red Prawn fire)
api.setSeed(42);
api.loadMission(0, 'ah_keong');
api.setHeroX(355);
api.stepFrames(2);
tapKey('Digit3');
api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
api.stepFrames(1);
api.setInputState({ keys: { KeyS: true } });
api.stepFrames(14);
api.clearInputState();
const gasSnap = api.getSnapshot();
assert(gasSnap.gasClouds >= 1, `Expected Bio-Gas cloud to spawn, got ${gasSnap.gasClouds}`);

tapKey('Digit4');
api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
api.stepFrames(1);
api.setInputState({ keys: { KeyS: true } });
api.stepFrames(14);
api.clearInputState();
const thermoSnap = api.getSnapshot();
assert(
  thermoSnap.gasClouds < gasSnap.gasClouds,
  `Expected Thermobaric blast to consume gas cloud (before=${gasSnap.gasClouds}, after=${thermoSnap.gasClouds})`
);
assert(thermoSnap.firePools === 0, `Expected Thermobaric blast to consume fire splash, got ${thermoSnap.firePools}`);
assert(thermoSnap.score > gasSnap.score, `Expected Thermobaric blast to kill nearby enemy, score=${thermoSnap.score}`);
assert(readAchievements().thermobaric === true, 'Thermobaric achievement did not trigger');

// 4b. Chain Lightning (Black Thorn)
api.setSeed(42);
api.loadMission(0, 'ah_keong');
api.setHeroX(335);
api.stepFrames(2);
tapKey('Digit5');
tapKey('KeyJ', 14);
const boltSnap = api.getSnapshot();
assert(boltSnap.combo >= 2, `Expected Chain Lightning multi-hit combo >= 2, got ${boltSnap.combo}`);
assert(boltSnap.score >= 200, `Expected Chain Lightning kill score >= 200, got ${boltSnap.score}`);

// 4c. Cryo Shatter (Green Bamboo freeze + shatter against Crab Mech)
api.setSeed(42);
api.loadMission(0, 'ah_keong');
api.setHeroX(1195);
api.stepFrames(2);
tapKey('Digit6');
tapKey('KeyJ', 16);
tapKey('KeyJ', 16);
const cryoSnap = api.getSnapshot();
assert(cryoSnap.combo >= 2, `Expected Cryo Shatter combo >= 2, got ${cryoSnap.combo}`);
assert(readAchievements().cryo_breaker === true, 'Cryo Shatter achievement did not trigger');

// 5. Vehicle Mounting, Anti-Air Shooting, and Vehicle Eject Detonation
const trishawSnap = api.jumpToVehicleCombat(0, 'ah_keong');
assert(trishawSnap.hero.inVehicle === true && trishawSnap.vehicles >= 1, 'Failed to mount Trishaw Slug');
api.setInputState({ keys: { KeyW: true, KeyJ: true }, justPressed: { KeyU: true } });
api.stepFrames(1);
api.setInputState({ keys: { KeyW: true, KeyJ: true } });
api.stepFrames(9);
api.clearInputState();
assert(api.getSnapshot().hero.inVehicle === true, 'Should remain mounted while anti-air firing');

tapKey('KeyF');
const ejectSnap = api.getSnapshot();
assert(ejectSnap.hero.inVehicle === false && ejectSnap.hero.vy < 0, 'Vehicle eject jump failed');
api.stepFrames(30);
assert(api.getSnapshot().vehicles === 0, 'Ejected vehicle did not detonate and despawn');

const wokSnap = api.jumpToVehicleCombat(2, 'mei_ling');
assert(wokSnap.hero.inVehicle === true, 'Failed to mount Wok-Mech in Mission 3');

// 6. Kopitiam Shop Perk Draft + Item Purchase
api.openShopPreview();
const shopStart = api.getSnapshot();
assert(shopStart.state === 'shop' && shopStart.coins === 180 && shopStart.runPerks.length === 0, 'Shop preview init failed');
tapKey('Digit1', 2);
const afterDraft = api.getSnapshot();
assert(afterDraft.runPerks.length === 1, 'Kopitiam perk draft failed');
tapKey('KeyJ', 2);
const afterBuy = api.getSnapshot();
assert(afterBuy.coins === 145, `Expected 145 coins after buying first shop item, got ${afterBuy.coins}`);

// 7. Endless Survival (Waves 1 & 5)
api.startEndless(1);
api.stepFrames(15);
const end1 = api.getSnapshot();
assert(end1.mode === 'endless' && end1.endlessWave === 1 && end1.enemies >= 1, 'Endless wave 1 invalid');

api.startEndless(5);
api.stepFrames(15);
const end5 = api.getSnapshot();
assert(end5.mode === 'endless' && end5.endlessWave === 5 && end5.boss && end5.boss.type === 'boss', 'Endless boss wave 5 invalid');

// 8. All 5 Boss Rush Encounters
for (let b = 0; b < 5; b++) {
  api.startBossRush(b);
  api.stepFrames(12);
  const br = api.getSnapshot();
  assert(br.mode === 'boss_rush' && br.stageIndex === b, `Boss Rush ${b + 1} state invalid`);
  assert(br.boss && br.boss.type === bossTypes[b], `Boss Rush ${b + 1} boss mismatch`);
}

// 9. Telemetry Sanity Check
const tel = api.getTelemetry();
assert(typeof tel.simSteps === 'number' && Number.isFinite(tel.simSteps) && tel.simSteps > 0, `Invalid simSteps: ${tel.simSteps}`);
assert(typeof tel.fps === 'number' && Number.isFinite(tel.fps) && tel.fps >= 0, `Invalid fps: ${tel.fps}`);
assert(typeof tel.frameTimeMs === 'number' && Number.isFinite(tel.frameTimeMs) && tel.frameTimeMs >= 0, `Invalid frameTimeMs: ${tel.frameTimeMs}`);
assert(tel.timeScale === 1, `Expected timeScale === 1, got ${tel.timeScale}`);
assert(typeof tel.hitstop === 'number' && Number.isFinite(tel.hitstop) && tel.hitstop >= 0, `Invalid hitstop: ${tel.hitstop}`);

// 10. WebGL2 Fallback Render Pipeline & FX Presets
const renderInfoInit = api.getRenderInfo();
assert(
  renderInfoInit && renderInfoInit.backend === 'canvas2d',
  `Expected headless canvas2d fallback backend, got ${renderInfoInit?.backend}`
);
assert(
  renderInfoInit.webglAvailable === false,
  `Expected webglAvailable === false in headless Node, got ${renderInfoInit.webglAvailable}`
);
assert(
  renderInfoInit.preset === 'FULL',
  `Expected default FX preset FULL, got ${renderInfoInit.preset}`
);
assert(
  typeof renderInfoInit.width === 'number' &&
    renderInfoInit.width > 0 &&
    typeof renderInfoInit.height === 'number' &&
    renderInfoInit.height > 0,
  `Invalid render dimensions: ${renderInfoInit.width}x${renderInfoInit.height}`
);

assert(
  typeof renderInfoInit.lastLightCount === 'number' &&
    Number.isInteger(renderInfoInit.lastLightCount) &&
    renderInfoInit.lastLightCount >= 0 &&
    renderInfoInit.lastLightCount <= MAX_LIGHTS,
  `Invalid lastLightCount: ${renderInfoInit.lastLightCount}`
);

for (const preset of ['CLEAN', 'RAW', 'FULL']) {
  const applied = api.setFxPreset(preset);
  const info = api.getRenderInfo();
  assert(
    applied === preset && info.preset === preset,
    `Failed to switch FX preset to ${preset} (applied=${applied}, info=${info.preset})`
  );
  api.stepFrames(1);
}

// 11. Dynamic Lighting Bounds, Emitter Detection, Biome Atmosphere & Zero NaNs
function assertValidLightPack(pack, label) {
  assert(
    pack && Number.isInteger(pack.count) && pack.count >= 0 && pack.count <= MAX_LIGHTS,
    `${label}: light count out of bounds (${pack?.count})`
  );
  assert(
    pack.positions instanceof Float32Array && pack.positions.length === MAX_LIGHTS * 2,
    `${label}: invalid positions buffer`
  );
  assert(
    pack.colors instanceof Float32Array && pack.colors.length === MAX_LIGHTS * 3,
    `${label}: invalid colors buffer`
  );
  assert(
    pack.params instanceof Float32Array && pack.params.length === MAX_LIGHTS * 2,
    `${label}: invalid params buffer`
  );
  for (let i = 0; i < pack.positions.length; i++) {
    assert(Number.isFinite(pack.positions[i]), `${label}: non-finite position at ${i}`);
  }
  for (let i = 0; i < pack.colors.length; i++) {
    assert(
      Number.isFinite(pack.colors[i]) && pack.colors[i] >= 0 && pack.colors[i] <= 1,
      `${label}: invalid color channel at ${i}: ${pack.colors[i]}`
    );
  }
  for (let i = 0; i < pack.params.length; i++) {
    assert(Number.isFinite(pack.params[i]), `${label}: non-finite param at ${i}`);
  }
  for (let i = 0; i < pack.count; i++) {
    const radiusUV = pack.params[i * 2];
    const intensity = pack.params[i * 2 + 1];
    assert(radiusUV > 0 && radiusUV <= 0.5, `${label}: invalid radiusUV ${radiusUV} at ${i}`);
    assert(intensity > 0, `${label}: invalid intensity ${intensity} at ${i}`);
  }
}

const expectedAtmoModes = {
  georgetown: 'sunset_shafts',
  penang_hill: 'golden_incense',
  bayan_lepas: 'neon_rain',
  ferry_strait: 'storm_rain',
  balik_pulau: 'bio_spores'
};
for (const [biome, expectedMode] of Object.entries(expectedAtmoModes)) {
  const atmo = getBiomeAtmosphere(biome, 1.25);
  assert(atmo.mode === expectedMode, `Expected atmosphere mode ${expectedMode} for ${biome}, got ${atmo.mode}`);
  assert(atmo.shadowFloor >= 0.65 && atmo.shadowFloor <= 0.90, `Unreadable shadowFloor for ${biome}: ${atmo.shadowFloor}`);
  assert(Number.isFinite(atmo.bloomStrength) && atmo.bloomStrength > 0, `Invalid bloomStrength for ${biome}`);
  assert(Number.isFinite(atmo.atmoStrength) && atmo.atmoStrength > 0, `Invalid atmoStrength for ${biome}`);
  for (const ch of [...atmo.ambientTint, ...atmo.atmoColor]) {
    assert(Number.isFinite(ch), `Non-finite atmosphere color channel for ${biome}`);
  }
}

for (let m = 0; m < 5; m++) {
  api.loadMission(m, 'ah_keong');
  api.stepFrames(1);
  const stageLights = collectFrameLights(G);
  assertValidLightPack(stageLights, `mission-${m + 1}`);
  const info = api.getRenderInfo();
  assert(
    info.lastLightCount === stageLights.count,
    `Expected getRenderInfo().lastLightCount (${info.lastLightCount}) === collectFrameLights (${stageLights.count})`
  );
}

api.setSeed(77);
api.loadMission(0, 'ah_keong');
api.stepFrames(1);
const baseLights = collectFrameLights(G);
assertValidLightPack(baseLights, 'dynamic-base');

G.firePools.push({ x: G.camX + 180, y: 236, width: 52, life: 3.0, tick: 0 });
G.gasClouds.push({ x: G.camX + 240, y: 224, radius: 46, life: 4.0, maxLife: 4.0, tickTimer: 0, puffs: [] });
G.explosions.push({ x: G.camX + 290, y: 170, delay: 0, frameTimer: 0, frame: 1, style: 'thermobaric', scale: 1.2 });
G.lightningArcs.push({ x1: G.camX + 160, y1: 180, x2: G.camX + 310, y2: 140, life: 0.2 });
const combatLights = collectFrameLights(G);
assertValidLightPack(combatLights, 'dynamic-combat');
assert(
  combatLights.count > baseLights.count,
  `Expected dynamic fire/gas/explosion/lightning emitters to increase lights (${baseLights.count} -> ${combatLights.count})`
);

api.jumpToBoss(0, 'ah_keong', 1);
const bossLights = collectFrameLights(G);
assertValidLightPack(bossLights, 'boss-scene');
assert(api.getRenderInfo().lastLightCount === bossLights.count, 'Boss scene lastLightCount mismatch');

for (let i = 0; i < 40; i++) {
  G.explosions.push({
    x: G.camX + 60 + (i % 10) * 38,
    y: 90 + Math.floor(i / 10) * 32,
    delay: 0,
    frameTimer: 0,
    frame: 0,
    style: 'cryo',
    scale: 1.0
  });
}
G.explosions.push({ x: Number.NaN, y: Number.NaN, delay: 0, frameTimer: 0, frame: 0, style: 'fire', scale: 1.0 });
const clampedLights = collectFrameLights(G);
assertValidLightPack(clampedLights, 'clamped-overflow');
assert(clampedLights.count === MAX_LIGHTS, `Expected overflow lights clamped to ${MAX_LIGHTS}, got ${clampedLights.count}`);
assert(
  Math.abs(clampedLights.colors[0] - 0.4) < 0.05 && Math.abs(clampedLights.colors[2] - 1.0) < 0.05,
  'Expected high-priority cryo explosions to outrank ambient lanterns during light clamping'
);

// Verify JSON serializability of getSnapshot()
const serialized = JSON.parse(JSON.stringify(api.getSnapshot()));
assert(serialized && typeof serialized === 'object', 'Snapshot must be JSON-serializable');

// 12. [V] Hotkey Cycling, Water Region Bounds, Shockwaves & Chromatic Aberration Decay
assert(
  typeof pipelineComputeWaterRegion === 'function',
  'computeWaterRegion must also be exported from webgl_pipeline.js'
);

api.openTitlePreview();
api.setFxPreset('FULL');
assert(api.getRenderInfo().preset === 'FULL', 'Failed to reset preset to FULL before KeyV test');
for (const expected of ['CLEAN', 'RAW', 'FULL']) {
  tapKey('KeyV');
  assert(
    api.getRenderInfo().preset === expected,
    `Title KeyV cycling expected ${expected}, got ${api.getRenderInfo().preset}`
  );
  assert(G.toastText === `FX: ${expected}`, `Expected toast FX: ${expected}, got ${G.toastText}`);
}

api.loadMission(0, 'ah_keong');
for (const expected of ['CLEAN', 'RAW', 'FULL']) {
  tapKey('KeyV');
  assert(
    api.getRenderInfo().preset === expected,
    `Playing KeyV cycling expected ${expected}, got ${api.getRenderInfo().preset}`
  );
}

const geoStartWater = computeWaterRegion('georgetown', 0);
assert(!geoStartWater.active && geoStartWater.waterActive === 0, 'Georgetown start should have inactive water');

const chewJettyWater = computeWaterRegion('georgetown', 2100);
assert(
  chewJettyWater.active &&
    chewJettyWater.waterActive === 1 &&
    chewJettyWater.seaStartUV > 0 &&
    chewJettyWater.seaEndUV === 1 &&
    chewJettyWater.waterTopUV > 0.8 &&
    chewJettyWater.waterTopUV < 0.9,
  `Expected Chew Jetty water active at camX=2100, got ${JSON.stringify(chewJettyWater)}`
);

const ferryWater = computeWaterRegion('ferry_strait', 0);
assert(
  ferryWater.active && ferryWater.waterActive === 1 && ferryWater.seaStartUV === 0 && ferryWater.seaEndUV === 1,
  `Expected Ferry Strait water active at camX=0, got ${JSON.stringify(ferryWater)}`
);

for (const dryBiome of ['penang_hill', 'bayan_lepas', 'balik_pulau']) {
  const dry = computeWaterRegion(dryBiome, 2200);
  assert(!dry.active && dry.waterActive === 0, `Expected ${dryBiome} water inactive`);
}

api.loadMission(0, 'ah_keong');
api.stepFrames(1);
assert(api.getRenderInfo().waterRegion.active === false, 'Mission 1 start render waterRegion should be inactive');

api.setHeroX(2580);
api.stepFrames(1);
assert(G.camX >= 2100, `Expected Mission 1 Chew Jetty camX >= 2100, got ${G.camX}`);
assert(
  api.getRenderInfo().waterRegion.active === true && api.getRenderInfo().waterRegion.waterActive === 1,
  'Mission 1 Chew Jetty render waterRegion should be active'
);

api.loadMission(3, 'ah_keong');
api.stepFrames(1);
assert(G.currentBiome === 'ferry_strait', 'Expected Mission 4 biome ferry_strait');
assert(
  api.getRenderInfo().waterRegion.active === true && api.getRenderInfo().waterRegion.waterActive === 1,
  'Mission 4 Ferry Strait render waterRegion should be active'
);

api.loadMission(1, 'ah_keong');
api.setHeroX(2500);
api.stepFrames(1);
assert(G.currentBiome === 'penang_hill', 'Expected Mission 2 biome penang_hill');
assert(api.getRenderInfo().waterRegion.active === false, 'Mission 2 Penang Hill render waterRegion should be inactive');

function assertValidShockwavePack(pack, label) {
  assert(
    pack && Number.isInteger(pack.count) && pack.count >= 0 && pack.count <= MAX_SHOCKWAVES,
    `${label}: shockwave count out of bounds (${pack?.count})`
  );
  assert(
    pack.data instanceof Float32Array && pack.data.length === MAX_SHOCKWAVES * 4,
    `${label}: invalid shockwave buffer`
  );
  for (let i = 0; i < pack.data.length; i++) {
    assert(Number.isFinite(pack.data[i]), `${label}: non-finite shockwave value at ${i}`);
  }
}

// 12a. Thermobaric Blast Shockwave + Chroma Pulse Trigger & Decay
api.setSeed(42);
api.loadMission(0, 'ah_keong');
api.setHeroX(355);
api.stepFrames(2);
tapKey('Digit3');
api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
api.stepFrames(1);
api.setInputState({ keys: { KeyS: true } });
api.stepFrames(14);
api.clearInputState();

tapKey('Digit4');
let peakThermoChroma = 0;
let peakThermoShockwaves = 0;
api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
api.stepFrames(1);
api.setInputState({ keys: { KeyS: true } });
for (let f = 0; f < 14; f++) {
  api.stepFrames(1);
  peakThermoChroma = Math.max(peakThermoChroma, G.chromaPulse);
  peakThermoShockwaves = Math.max(peakThermoShockwaves, G.shockwaves.length);
  if (G.shockwaves.length > 0) {
    const pack = collectFrameShockwaves(G);
    assertValidShockwavePack(pack, 'thermobaric-active');
  }
}
api.clearInputState();
assert(peakThermoChroma > 0.5, `Expected thermobaric blast chromaPulse > 0.5, got ${peakThermoChroma}`);
assert(peakThermoShockwaves >= 1, `Expected thermobaric blast shockwave, got ${peakThermoShockwaves}`);

api.stepFrames(40);
assert(G.chromaPulse === 0, `Expected thermobaric chromaPulse to decay to 0, got ${G.chromaPulse}`);
assert(G.shockwaves.length === 0, `Expected thermobaric shockwaves to decay to 0, got ${G.shockwaves.length}`);

// 12b. Boss Finisher Slow-Mo + Shockwave + Chroma Pulse Trigger & Decay (even after transitioning to stage_clear)
api.jumpToBoss(3, 'ah_keong', 1);
assert(G.bossRef && G.bossRef.type === 'boss_leviathan', 'Expected Mission 4 Boss Leviathan');
G.bossRef.hp = 1;
api.setHeroX(G.bossRef.x - 36);
tapKey('Digit2');
api.setInputState({ justPressed: { KeyJ: true } });
api.stepFrames(1);
api.clearInputState();
api.stepFrames(12);
assert(G.bossFinisher && G.bossFinisher.timer > 0, 'Expected boss kill to trigger G.bossFinisher');
assert(G.timeScale < 0.5, `Expected slow-mo G.timeScale < 0.5 during boss finisher, got ${G.timeScale}`);
assert(G.cameraZoom > 1.05, `Expected zoomed G.cameraZoom > 1.05 during boss finisher, got ${G.cameraZoom}`);
assert(G.letterbox > 0.2, `Expected letterbox > 0.2 during boss finisher, got ${G.letterbox}`);

for (let f = 0; f < 140 && G.state === 'playing'; f++) {
  api.stepFrames(1);
}
assert(G.state === 'stage_clear', `Expected boss kill finisher to enter stage_clear, got ${G.state}`);
assert(G.timeScale === 1, `Expected G.timeScale restored to 1 after finisher, got ${G.timeScale}`);
assert(G.bossFinisher === null, 'Expected G.bossFinisher cleared after completion');
assert(G.chromaPulse > 0.5, `Expected boss explosion chromaPulse > 0.5, got ${G.chromaPulse}`);
assert(G.shockwaves.length >= 1, `Expected boss explosion shockwave, got ${G.shockwaves.length}`);
assertValidShockwavePack(collectFrameShockwaves(G), 'boss-victory');

api.stepFrames(60);
assert(G.chromaPulse === 0, `Expected boss chromaPulse to decay to 0 in stage_clear, got ${G.chromaPulse}`);
assert(G.shockwaves.length === 0, `Expected boss shockwaves to decay to 0 in stage_clear, got ${G.shockwaves.length}`);
assert(G.cameraZoom === 1, `Expected cameraZoom settled back to 1 in stage_clear, got ${G.cameraZoom}`);
assert(G.letterbox === 0, `Expected letterbox settled back to 0 in stage_clear, got ${G.letterbox}`);

// 12c. Vehicle Eject Detonation Shockwave + Chroma Pulse Trigger & Decay
api.jumpToVehicleCombat(0, 'ah_keong');
tapKey('KeyF');
let peakVehChroma = 0;
let peakVehShockwaves = 0;
for (let f = 0; f < 32; f++) {
  api.stepFrames(1);
  peakVehChroma = Math.max(peakVehChroma, G.chromaPulse);
  peakVehShockwaves = Math.max(peakVehShockwaves, G.shockwaves.length);
}
assert(peakVehChroma > 0.5, `Expected vehicle detonation chromaPulse > 0.5, got ${peakVehChroma}`);
assert(peakVehShockwaves >= 1, `Expected vehicle detonation shockwave, got ${peakVehShockwaves}`);
api.stepFrames(35);
assert(G.chromaPulse === 0, `Expected vehicle chromaPulse to decay to 0, got ${G.chromaPulse}`);
assert(G.shockwaves.length === 0, `Expected vehicle shockwaves to decay to 0, got ${G.shockwaves.length}`);

// 12d. #scanlines Overlay Sync Guard & Toggle
const prevGetElementById = globalThis.document.getElementById;
const mockScanlines = { style: { display: 'initial' } };
globalThis.document.getElementById = (id) => (id === 'scanlines' ? mockScanlines : makeMockCanvas(512, 288));
syncScanlinesOverlay('FULL', false);
assert(mockScanlines.style.display === '', 'Canvas2D FULL should show #scanlines');
syncScanlinesOverlay('CLEAN', false);
assert(mockScanlines.style.display === 'none', 'Canvas2D CLEAN should hide #scanlines');
syncScanlinesOverlay('RAW', false);
assert(mockScanlines.style.display === 'none', 'Canvas2D RAW should hide #scanlines');
syncScanlinesOverlay('FULL', true);
assert(mockScanlines.style.display === 'none', 'WebGL2 FULL should hide CSS #scanlines');
globalThis.document.getElementById = prevGetElementById;

// 12e. Shockwave Clamping & NaN Resilience
for (let i = 0; i < 6; i++) {
  G.shockwaves.push({
    x: G.camX + 120 + i * 30,
    y: 160,
    r: 24,
    maxR: 120,
    life: 0.3,
    maxLife: 0.4,
    radial: true,
    strength: 0.9
  });
}
G.shockwaves.push({ x: Number.NaN, y: Number.NaN, r: Number.NaN, maxR: 100, life: 0.3, radial: true });
const clampedSw = collectFrameShockwaves(G);
assertValidShockwavePack(clampedSw, 'clamped-shockwaves');
assert(clampedSw.count === MAX_SHOCKWAVES, `Expected shockwave clamp to ${MAX_SHOCKWAVES}, got ${clampedSw.count}`);
G.shockwaves.length = 0;

// 12f. ditherBand transform-safe drawImage & headless fallback
{
  const targetCalls = [];
  const targetCtx = {
    fillStyle: '',
    fillRect(x, y, w, h) {
      targetCalls.push({ op: 'fillRect', x, y, w, h, fill: this.fillStyle });
    },
    drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh) {
      targetCalls.push({ op: 'drawImage', img, sx, sy, sw, sh, dx, dy, dw, dh });
    },
    getImageData() {
      throw new Error('ditherBand must not call getImageData on target context');
    },
    putImageData() {
      throw new Error('ditherBand must not call putImageData on target context');
    }
  };

  ditherBand(targetCtx, 10, 242, 100, 46, '#1b4965', '#0d1b2a');
  assert(
    targetCalls.length === 2 && targetCalls.every((c) => c.op === 'fillRect'),
    'Expected ditherBand headless fallback to use fillRect without getImageData/putImageData'
  );

  targetCalls.length = 0;
  let offscreenCreates = 0;
  const prevCreateElement = globalThis.document.createElement;
  globalThis.document.createElement = () => {
    offscreenCreates += 1;
    const canvas = {
      width: 0,
      height: 0,
      lastPut: null,
      getContext() {
        return {
          imageSmoothingEnabled: false,
          createImageData(w, h) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
          },
          putImageData(img) {
            canvas.lastPut = img;
          }
        };
      }
    };
    return canvas;
  };
  try {
    ditherBand(targetCtx, 128, 242, 160, 46, '#1b4965', '#0d1b2a');
    assert(offscreenCreates === 1, `Expected 1 cached offscreen tile creation, got ${offscreenCreates}`);
    assert(targetCalls.length === 3, `Expected 3 drawImage slices for width 160, got ${targetCalls.length}`);
    assert(targetCalls.every((c) => c.op === 'drawImage' && c.dy === 242 && c.dh === 46), 'Expected drawImage at y=242, h=46');
    const cachedImg = targetCalls[0].img.lastPut;
    assert(cachedImg && cachedImg.data[0] === 0x1b && cachedImg.data[1] === 0x49 && cachedImg.data[2] === 0x65, 'Expected colA at top row');
    const lastRowOffset = (45 * 64) * 4;
    assert(cachedImg.data[lastRowOffset] === 0x0d && cachedImg.data[lastRowOffset + 1] === 0x1b && cachedImg.data[lastRowOffset + 2] === 0x2a, 'Expected colB at bottom row');

    targetCalls.length = 0;
    ditherBand(targetCtx, 0, 242, 64, 46, '#1b4965', '#0d1b2a');
    assert(offscreenCreates === 1, 'Expected ditherBand cache hit to reuse tile without creating another canvas');
    assert(targetCalls.length === 1 && targetCalls[0].op === 'drawImage', 'Expected cached single drawImage slice');
  } finally {
    globalThis.document.createElement = prevCreateElement;
  }
}

// 13. Verlet Flail Physics, Tension Sparks, Smear Trails, Hitstop, Flips & 2P Co-op
function assertValidVerletChain(chain, label) {
  assert(chain && Array.isArray(chain.nodes) && chain.nodes.length >= 2, `${label}: invalid chain nodes`);
  assert(
    Number.isFinite(chain.tension) && chain.tension >= 0 && chain.tension <= 1,
    `${label}: tension out of bounds (${chain.tension})`
  );
  assert(
    Number.isFinite(chain.tipSpeed) && chain.tipSpeed >= 0,
    `${label}: invalid tipSpeed (${chain.tipSpeed})`
  );
  assert(
    Number.isFinite(chain.slamBounce) && chain.slamBounce >= 0,
    `${label}: invalid slamBounce (${chain.slamBounce})`
  );
  for (let i = 0; i < chain.nodes.length; i++) {
    const n = chain.nodes[i];
    assert(
      Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.prevX) && Number.isFinite(n.prevY),
      `${label}: non-finite node at ${i}`
    );
    assert(n.y <= GROUND_Y - 10 + 1e-6, `${label}: floor clamp violated at node ${i}: y=${n.y}`);
    if (i > 0) {
      const prev = chain.nodes[i - 1];
      const dist = Math.hypot(n.x - prev.x, n.y - prev.y);
      assert(
        Number.isFinite(dist) && dist <= chain.segmentLen * 1.4,
        `${label}: link ${i - 1}->${i} stretch exceeded (${dist} > ${chain.segmentLen * 1.4})`
      );
    }
  }
  for (let i = 0; i < chain.trail.length; i++) {
    const tr = chain.trail[i];
    assert(
      tr &&
        Number.isFinite(tr.x) &&
        Number.isFinite(tr.y) &&
        Number.isFinite(tr.speed) &&
        Number.isFinite(tr.angle),
      `${label}: invalid trail sample at ${i}`
    );
  }
}

// 13a. Pure Verlet solver unit checks (NaN recovery, dt=0 hitstop, teleport, slam bounce)
{
  const chain = createVerletChain(120, 212, 7, 10);
  assert(chain.nodes.length === 7, 'Expected default 7 Verlet nodes');
  assertValidVerletChain(chain, 'verlet-init');

  stepVerletChain(chain, { dt: 0, anchorX: 120, anchorY: 212, action: 'swing', facing: 1 });
  assertValidVerletChain(chain, 'verlet-zero-dt');

  chain.nodes[3].x = Number.NaN;
  stepVerletChain(chain, { dt: 1 / 60, anchorX: 125, anchorY: 212, action: 'idle', facing: 1 });
  assertValidVerletChain(chain, 'verlet-nan-recovery');

  stepVerletChain(chain, { dt: 1 / 60, anchorX: 900, anchorY: 180, action: 'idle', facing: -1 });
  assertValidVerletChain(chain, 'verlet-teleport');

  resetVerletChain(chain, 120, 212, 1);
  let bounced = false;
  for (let i = 0; i < 16; i++) {
    stepVerletChain(chain, {
      dt: 1 / 60,
      anchorX: 120,
      anchorY: 212,
      targetX: 125,
      targetY: GROUND_Y + 45,
      action: 'slam',
      facing: 1,
      totalLen: 64,
      angle: Math.PI / 2
    });
    assertValidVerletChain(chain, `verlet-slam-${i}`);
    if (chain.slamBounce > 0) bounced = true;
  }
  assert(bounced, 'Expected downward Verlet slam to set slamBounce > 0');
}

// 13b. Gameplay Idle, Swing, Sustained Spin, Tension Sparks, Trail Decay & Slam Bounce
api.setSeed(2026);
api.loadMission(0, 'ah_keong');
api.stepFrames(20);
assertValidVerletChain(G.flail.chain, 'gameplay-idle');
assert(G.flail.chain.tension < 0.35, `Expected low idle tension, got ${G.flail.chain.tension}`);
assert(G.flail.chain.trail.length === 0, `Expected empty trail when idle, got ${G.flail.chain.trail.length}`);
{
  const tip = G.flail.chain.nodes[G.flail.chain.nodes.length - 1];
  assert(G.flail.x === tip.x && G.flail.y === tip.y, 'Expected flail tip synced with Verlet chain tip');
}

// Swing
api.setInputState({ justPressed: { KeyJ: true } });
api.stepFrames(1);
api.clearInputState();
let peakSwingTrail = 0;
for (let i = 0; i < 12; i++) {
  api.stepFrames(1);
  assertValidVerletChain(G.flail.chain, `gameplay-swing-${i}`);
  peakSwingTrail = Math.max(peakSwingTrail, G.flail.chain.trail.length);
}
assert(peakSwingTrail >= 2, `Expected swing to populate smear trail, got ${peakSwingTrail}`);

// Sustained windmill spin + tension sparks + heavy release slam bounce
api.setInputState({ keys: { KeyJ: true }, justPressed: { KeyJ: true } });
api.stepFrames(1);
api.setInputState({ keys: { KeyJ: true } });
let peakSpinTension = 0;
let peakSpinTrail = 0;
let enteredSpin = false;
let peakParticlesDuringSpin = 0;
for (let i = 0; i < 45; i++) {
  api.stepFrames(1);
  assertValidVerletChain(G.flail.chain, `gameplay-spin-${i}`);
  if (G.flail.state === 'spin') enteredSpin = true;
  peakSpinTension = Math.max(peakSpinTension, G.flail.chain.tension);
  peakSpinTrail = Math.max(peakSpinTrail, G.flail.chain.trail.length);
  if (G.flail.chain.tension > 0.65) {
    peakParticlesDuringSpin = Math.max(peakParticlesDuringSpin, G.particles.length);
  }
}
assert(enteredSpin, 'Expected held attack to enter spin state');
assert(peakSpinTension > 0.65, `Expected centrifugal tension > 0.65 during spin, got ${peakSpinTension}`);
assert(peakSpinTrail >= 5, `Expected spin smear trail >= 5, got ${peakSpinTrail}`);
assert(peakParticlesDuringSpin > 0, 'Expected centrifugal tension sparks when tension > 0.65');

// Release while holding down for ground slam bounce
api.setInputState({ keys: { KeyS: true } });
let peakSlamBounce = 0;
for (let i = 0; i < 20; i++) {
  api.stepFrames(1);
  assertValidVerletChain(G.flail.chain, `gameplay-slam-${i}`);
  peakSlamBounce = Math.max(peakSlamBounce, G.flail.chain.slamBounce);
}
api.clearInputState();
assert(peakSlamBounce > 0, 'Expected heavy release slam to trigger floor slamBounce');

// Smooth trail decay on idle
api.stepFrames(22);
assertValidVerletChain(G.flail.chain, 'gameplay-trail-decay');
assert(G.flail.chain.trail.length === 0, `Expected trail to decay to 0 when idle, got ${G.flail.chain.trail.length}`);

// 13c. Rapid Left/Right Direction Flips + Hitstop Frames
api.setSeed(777);
api.loadMission(0, 'anand');
for (let f = 0; f < 44; f++) {
  const goLeft = Math.floor(f / 2) % 2 === 0;
  api.setInputState({
    keys: {
      [goLeft ? 'KeyA' : 'KeyD']: true,
      KeyJ: f >= 2 && f < 34
    },
    justPressed: {
      KeyJ: f === 2
    }
  });
  api.stepFrames(1);
  assertValidVerletChain(G.flail.chain, `rapid-flip-${f}`);
}
api.clearInputState();

G.hitstop = 0.08;
api.setInputState({ keys: { KeyD: true, KeyJ: true }, justPressed: { KeyJ: true } });
for (let f = 0; f < 16; f++) {
  api.stepFrames(1);
  if (f === 0) api.setInputState({ keys: { KeyD: true, KeyJ: true } });
  assertValidVerletChain(G.flail.chain, `hitstop-resume-${f}`);
}
api.clearInputState();

// 13d. Vehicle Mount & Eject Resets Flail Chain Cleanly
api.jumpToVehicleCombat(0, 'ah_keong');
tapKey('KeyF');
assertValidVerletChain(G.flail.chain, 'vehicle-eject');
assert(G.flail.state === 'idle' && G.flail.chain.trail.length === 0, 'Expected vehicle eject to reset flail cleanly');
api.stepFrames(32);

// 13e. 2P Co-op Independent Verlet Chains
api.setSeed(9001);
api.openTitlePreview();
tapKey('KeyJ', 1);
tapKey('KeyC', 1);
assert(G.coopEnabled === true, 'Failed to toggle 2P co-op on hero select');
tapKey('KeyJ', 1);
tapKey('KeyJ', 2);
assert(G.state === 'playing' && G.hero && G.coopHero && G.flail && G.coopFlail, 'Failed to start 2P co-op mission');
assert(G.flail.chain !== G.coopFlail.chain, '2P co-op must allocate distinct Verlet chain instances');

for (let f = 0; f < 36; f++) {
  api.setInputState({
    keys: {
      KeyD: true,
      KeyJ: f >= 1 && f < 28,
      ArrowLeft: true,
      Numpad1: f >= 3 && f < 30
    },
    justPressed: {
      KeyJ: f === 1,
      Numpad1: f === 3
    }
  });
  api.stepFrames(1);
  assertValidVerletChain(G.flail.chain, `coop-p1-${f}`);
  assertValidVerletChain(G.coopFlail.chain, `coop-p2-${f}`);
}
api.clearInputState();
assert(G.flail.chain.trail.length > 0 && G.coopFlail.chain.trail.length > 0, 'Expected both P1 and P2 Verlet trails active');
G.coopEnabled = false;

// 13f. Backwards compatibility of drawDurianFlail without flail.chain
{
  const mockCtx = makeMockCanvas(512, 288).getContext('2d');
  drawDurianFlail(
    mockCtx,
    180,
    236,
    {
      x: 224,
      y: 208,
      handOffsetX: 8,
      state: 'swing',
      speed: 340,
      radius: 10,
      angle: -0.2,
      trail: [{ x: 204, y: 196 }, { x: 214, y: 202 }]
    },
    DURIAN_VARIETIES.musang,
    true,
    1.25,
    'mei_ling'
  );
  drawDurianFlail(mockCtx, 180, 236, G.flail, DURIAN_VARIETIES.blackthorn, false, 1.5, 'anand');
}

// 14. Hero & Vehicle Multi-Pose Hybrid Animation + Secondary Motion
const VALID_HERO_POSES = new Set([
  'idle',
  'run',
  'jump_rise',
  'jump_fall',
  'attack',
  'spin',
  'eat',
  'hurt'
]);

function assertValidHeroAnim(anim, label) {
  assert(anim && typeof anim === 'object', `${label}: missing hero anim state`);
  assert(VALID_HERO_POSES.has(anim.pose), `${label}: invalid hero pose '${anim.pose}'`);
  assert(
    Number.isFinite(anim.squashX) && anim.squashX >= 0.5 && anim.squashX <= 1.6,
    `${label}: invalid squashX (${anim.squashX})`
  );
  assert(
    Number.isFinite(anim.squashY) && anim.squashY >= 0.5 && anim.squashY <= 1.6,
    `${label}: invalid squashY (${anim.squashY})`
  );
  assert(Number.isFinite(anim.leanAngle), `${label}: non-finite leanAngle`);
  assert(Number.isFinite(anim.stridePhase), `${label}: non-finite stridePhase`);
  assert(Number.isFinite(anim.bobOffset), `${label}: non-finite bobOffset`);
  assert(Number.isFinite(anim.hurtFlash) && anim.hurtFlash >= 0, `${label}: invalid hurtFlash`);
  assert(
    Array.isArray(anim.ribbonNodes) && anim.ribbonNodes.length === 5,
    `${label}: expected 5 ribbonNodes, got ${anim.ribbonNodes?.length}`
  );
  for (let i = 0; i < anim.ribbonNodes.length; i++) {
    const n = anim.ribbonNodes[i];
    assert(
      n &&
        Number.isFinite(n.x) &&
        Number.isFinite(n.y) &&
        Number.isFinite(n.prevX) &&
        Number.isFinite(n.prevY),
      `${label}: non-finite ribbon node at ${i}`
    );
    if (i > 0) {
      const prev = anim.ribbonNodes[i - 1];
      const segDist = Math.hypot(n.x - prev.x, n.y - prev.y);
      assert(Number.isFinite(segDist) && segDist <= 14, `${label}: ribbon segment ${i} stretched (${segDist})`);
    }
  }
}

function assertValidVehicleAnim(anim, label) {
  assert(anim && typeof anim === 'object', `${label}: missing vehicle anim state`);
  for (const field of [
    'suspensionY',
    'suspensionV',
    'pitchAngle',
    'pitchV',
    'wheelAngle',
    'stridePhase',
    'recoilOffset',
    'exhaustTimer',
    'casingTimer',
    'riderBobY',
    'riderBobV'
  ]) {
    assert(Number.isFinite(anim[field]), `${label}: non-finite vehicle anim field ${field}=${anim[field]}`);
  }
}

// 14a. Pure hero & vehicle anim unit guards (zero dt, NaN recovery, teleport)
{
  const heroStub = { heroId: 'mei_ling', x: 120, y: GROUND_Y, vx: 0, vy: 0, facing: 1, onGround: true, eatAnim: 0, hurtTimer: 0 };
  heroStub.anim = createHeroAnimState(heroStub.x, heroStub.y, heroStub.facing, heroStub.heroId);
  assertValidHeroAnim(heroStub.anim, 'hero-anim-init');

  updateHeroAnim(heroStub, null, 0);
  assertValidHeroAnim(heroStub.anim, 'hero-anim-zero-dt');

  heroStub.anim.ribbonNodes[2].x = Number.NaN;
  updateHeroAnim(heroStub, null, 1 / 60);
  assertValidHeroAnim(heroStub.anim, 'hero-anim-nan-recovery');

  heroStub.x = 1200;
  updateHeroAnim(heroStub, null, 1 / 60);
  assertValidHeroAnim(heroStub.anim, 'hero-anim-teleport');
  resetHeroAnim(heroStub.anim, 120, GROUND_Y, -1, 'anand');
  assertValidHeroAnim(heroStub.anim, 'hero-anim-reset');

  const vehStub = { type: 'trishaw_slug', x: 200, y: GROUND_Y, vx: 120, vy: 0, facing: 1, onGround: true, rider: heroStub };
  vehStub.anim = createVehicleAnimState(vehStub.type);
  updateVehicleAnim(vehStub, 0);
  updateVehicleAnim(vehStub, 1 / 60);
  assertValidVehicleAnim(vehStub.anim, 'veh-anim-unit');
}

// 14b. Hero pose lifecycle: idle -> run -> jump_rise -> jump_fall -> landing squash -> attack -> spin -> eat -> hurt
for (const heroId of heroes) {
  api.setSeed(313);
  api.loadMission(0, heroId);
  api.stepFrames(2);
  assertValidHeroAnim(G.hero.anim, `${heroId}-idle`);
  assert(G.hero.anim.pose === 'idle', `Expected ${heroId} initial pose idle, got ${G.hero.anim.pose}`);

  api.setInputState({ keys: { KeyD: true } });
  let sawRun = false;
  let peakStride = 0;
  let peakLean = 0;
  let sawStepDust = false;
  for (let f = 0; f < 22; f++) {
    api.stepFrames(1);
    assertValidHeroAnim(G.hero.anim, `${heroId}-run-${f}`);
    if (G.hero.anim.pose === 'run') sawRun = true;
    peakStride = Math.max(peakStride, G.hero.anim.stridePhase);
    peakLean = Math.max(peakLean, G.hero.anim.leanAngle);
    if (G.particles.length > 0) sawStepDust = true;
  }
  assert(sawRun && peakStride > 2 && peakLean > 0.05, `${heroId}: run pose/stride/lean failed`);
  assert(sawStepDust, `${heroId}: expected footstep dust puffs while running`);

  api.setInputState({ keys: { KeyD: true }, justPressed: { Space: true } });
  api.stepFrames(1);
  assertValidHeroAnim(G.hero.anim, `${heroId}-jump-start`);
  assert(G.hero.anim.pose === 'jump_rise', `Expected ${heroId} jump_rise, got ${G.hero.anim.pose}`);
  assert(G.hero.anim.squashY > 1.05 && G.hero.anim.squashX < 0.95, `${heroId}: expected jump launch stretch`);

  api.setInputState({ keys: { KeyD: true } });
  let sawJumpFall = false;
  let landingSquashX = 1;
  let landingSquashY = 1;
  let landed = false;
  for (let f = 0; f < 75; f++) {
    api.stepFrames(1);
    assertValidHeroAnim(G.hero.anim, `${heroId}-air-${f}`);
    if (G.hero.anim.pose === 'jump_fall') sawJumpFall = true;
    if (sawJumpFall && G.hero.onGround && !landed) {
      landed = true;
      landingSquashX = G.hero.anim.squashX;
      landingSquashY = G.hero.anim.squashY;
      break;
    }
  }
  api.clearInputState();
  assert(sawJumpFall && landed, `${heroId}: expected jump_fall and touchdown`);
  assert(
    landingSquashX > 1.08 && landingSquashY < 0.92,
    `${heroId}: expected landing squash (x=${landingSquashX}, y=${landingSquashY})`
  );

  api.stepFrames(24);
  assertValidHeroAnim(G.hero.anim, `${heroId}-spring-recover`);
  assert(
    Math.abs(G.hero.anim.squashX - 1) < 0.08 && Math.abs(G.hero.anim.squashY - 1) < 0.08,
    `${heroId}: expected squash/stretch spring-back toward 1.0`
  );

  api.setInputState({ keys: { KeyJ: true }, justPressed: { KeyJ: true } });
  api.stepFrames(1);
  assertValidHeroAnim(G.hero.anim, `${heroId}-attack`);
  assert(G.hero.anim.pose === 'attack', `Expected ${heroId} attack pose, got ${G.hero.anim.pose}`);

  api.setInputState({ keys: { KeyJ: true } });
  let sawSpin = false;
  for (let f = 0; f < 24; f++) {
    api.stepFrames(1);
    assertValidHeroAnim(G.hero.anim, `${heroId}-spin-${f}`);
    if (G.hero.anim.pose === 'spin') sawSpin = true;
  }
  api.clearInputState();
  assert(sawSpin, `${heroId}: expected spin pose while holding KeyJ`);

  api.stepFrames(20);
  tapKey('KeyL');
  assertValidHeroAnim(G.hero.anim, `${heroId}-eat`);
  assert(G.hero.anim.pose === 'eat', `Expected ${heroId} eat pose, got ${G.hero.anim.pose}`);
  api.stepFrames(34);

  G.hero.invuln = 0;
  G.hero.shield = 0;
  hurtPlayer(G.hero, 12);
  api.stepFrames(1);
  assertValidHeroAnim(G.hero.anim, `${heroId}-hurt`);
  assert(G.hero.anim.pose === 'hurt', `Expected ${heroId} hurt pose, got ${G.hero.anim.pose}`);
  assert(G.hero.anim.hurtFlash > 0 && G.hero.anim.leanAngle < 0, `${heroId}: hurt flash/lean missing`);
}

// 14c. 2P Co-op independent hero animation states
api.setSeed(9002);
api.openTitlePreview();
tapKey('KeyJ', 1);
tapKey('KeyC', 1);
tapKey('KeyJ', 1);
tapKey('KeyJ', 2);
assert(G.hero.anim !== G.coopHero.anim, '2P co-op heroes must have independent anim state');
api.setInputState({ keys: { KeyD: true, ArrowLeft: true } });
api.stepFrames(12);
api.clearInputState();
assertValidHeroAnim(G.hero.anim, 'coop-p1-anim');
assertValidHeroAnim(G.coopHero.anim, 'coop-p2-anim');
assert(G.hero.anim.pose === 'run' && G.coopHero.anim.pose === 'run', 'Both 2P heroes should enter run pose');
G.coopEnabled = false;

// 14d. Vehicle suspension compression, wheel rotation, mech stride, exhaust & turret recoil
{
  api.setSeed(5150);
  api.jumpToVehicleCombat(0, 'ah_keong');
  const v = G.hero.vehicle;
  assert(v && v.anim, 'Expected mounted Trishaw Slug to have anim state');
  assertValidVehicleAnim(v.anim, 'trishaw-mount');

  const startWheel = v.anim.wheelAngle;
  api.setInputState({ keys: { KeyD: true } });
  api.stepFrames(16);
  const wheelAfterRight = v.anim.wheelAngle;
  assert(wheelAfterRight > startWheel + 0.5, `Expected Trishaw wheelAngle to increase moving right (${startWheel} -> ${wheelAfterRight})`);

  api.setInputState({ keys: { KeyA: true } });
  api.stepFrames(16);
  const wheelAfterLeft = v.anim.wheelAngle;
  assert(wheelAfterLeft < wheelAfterRight - 0.5, `Expected Trishaw wheelAngle to decrease moving left (${wheelAfterRight} -> ${wheelAfterLeft})`);

  api.setInputState({ justPressed: { Space: true } });
  api.stepFrames(1);
  api.clearInputState();
  let trishawLanded = false;
  let peakTrishawSusp = 0;
  let peakRiderBob = 0;
  for (let f = 0; f < 60; f++) {
    api.stepFrames(1);
    assertValidVehicleAnim(v.anim, `trishaw-air-${f}`);
    if (v.onGround && f > 5) {
      trishawLanded = true;
    }
    if (trishawLanded) {
      peakTrishawSusp = Math.max(peakTrishawSusp, v.anim.suspensionY);
      peakRiderBob = Math.max(peakRiderBob, Math.abs(v.anim.riderBobY));
    }
  }
  assert(trishawLanded && peakTrishawSusp > 0.6, `Expected Trishaw landing suspension compression > 0.6, got ${peakTrishawSusp}`);
  assert(peakRiderBob > 0.1, `Expected Trishaw rider reaction bobbing > 0.1, got ${peakRiderBob}`);

  api.setInputState({ keys: { KeyJ: true } });
  let peakRecoil = 0;
  let sawCasing = false;
  for (let f = 0; f < 10; f++) {
    api.stepFrames(1);
    peakRecoil = Math.min(peakRecoil, v.anim.recoilOffset);
    if (v.anim.casingTimer > 0) sawCasing = true;
  }
  api.clearInputState();
  assert(peakRecoil < -1.0, `Expected turret recoil kickback < -1.0, got ${peakRecoil}`);
  assert(sawCasing, 'Expected brass casing timer trigger on Trishaw turret fire');
  api.stepFrames(16);
  assert(Math.abs(v.anim.recoilOffset) < 0.25, `Expected turret recoilOffset to snap back toward 0, got ${v.anim.recoilOffset}`);

  api.jumpToVehicleCombat(2, 'mei_ling');
  const mech = G.hero.vehicle;
  assert(mech && mech.type === 'wok_mech' && mech.anim, 'Expected Wok-Mech anim state');
  api.setInputState({ keys: { KeyD: true, KeyJ: true } });
  let peakMechRecoil = 0;
  for (let f = 0; f < 14; f++) {
    api.stepFrames(1);
    assertValidVehicleAnim(mech.anim, `wokmech-stride-${f}`);
    peakMechRecoil = Math.min(peakMechRecoil, mech.anim.recoilOffset);
  }
  api.clearInputState();
  assertValidVehicleAnim(mech.anim, 'wokmech-stride-fire');
  assert(mech.anim.stridePhase > 0.8, `Expected Wok-Mech stridePhase to advance, got ${mech.anim.stridePhase}`);
  assert(peakMechRecoil < -1.0, `Expected Wok-Mech turret recoil < -1.0, got ${peakMechRecoil}`);
}

// 14e. Backwards compatibility of drawHero & drawVehicle (without anim and with mock HD sprites)
{
  const mockCtx = makeMockCanvas(512, 288).getContext('2d');
  for (const heroId of heroes) {
    drawHero(
      mockCtx,
      {
        x: 100,
        y: 110,
        vx: 40,
        onGround: true,
        facing: 1,
        heroId,
        isPreview: true,
        invuln: 0,
        overheatTimer: 0,
        eatAnim: 0,
        shield: 0
      },
      1.25,
      true
    );
  }
  drawVehicle(
    mockCtx,
    { type: 'trishaw_slug', x: 180, y: GROUND_Y, vx: 60, facing: 1, onGround: true, hp: 100, muzzleTimer: 0.05 },
    1.25,
    { heroId: 'ah_keong', playerIndex: 0 }
  );
  drawVehicle(
    mockCtx,
    { type: 'wok_mech', x: 240, y: GROUND_Y, vx: 50, facing: -1, onGround: true, hp: 120, muzzleTimer: 0 },
    1.25,
    null
  );

  const savedSprites = { ...hdAssets.sprites };
  hdAssets.sprites.hero_ah_keong = { normal: makeMockCanvas(68, 98), flash: makeMockCanvas(68, 98) };
  hdAssets.sprites.hero_mei_ling = { normal: makeMockCanvas(85, 98), flash: makeMockCanvas(85, 98) };
  hdAssets.sprites.hero_anand = { normal: makeMockCanvas(75, 98), flash: makeMockCanvas(75, 98) };
  hdAssets.sprites.vehicle_trishaw = { normal: makeMockCanvas(140, 114), flash: makeMockCanvas(140, 114) };
  hdAssets.sprites.vehicle_wokmech = { normal: makeMockCanvas(136, 125), flash: makeMockCanvas(136, 125) };
  try {
    for (const pose of ['idle', 'run', 'jump_rise', 'jump_fall', 'attack', 'eat', 'hurt']) {
      const anim = createHeroAnimState(180, GROUND_Y, 1, 'ah_keong');
      anim.pose = pose;
      anim.hurtFlash = pose === 'hurt' ? 0.25 : 0;
      drawHero(
        mockCtx,
        {
          x: 180,
          y: pose.startsWith('jump') ? GROUND_Y - 24 : GROUND_Y,
          vx: pose === 'run' ? 140 : 0,
          vy: pose === 'jump_rise' ? -120 : pose === 'jump_fall' ? 120 : 0,
          onGround: !pose.startsWith('jump'),
          facing: 1,
          heroId: 'ah_keong',
          invuln: 0,
          overheatTimer: 0,
          eatAnim: pose === 'eat' ? 0.3 : 0,
          shield: 0,
          anim
        },
        2.0,
        pose === 'attack'
      );
    }
    drawVehicle(
      mockCtx,
      { type: 'trishaw_slug', x: 160, y: GROUND_Y, vx: 80, facing: 1, onGround: true, hp: 100, muzzleTimer: 0.05, anim: createVehicleAnimState('trishaw_slug') },
      2.0,
      G.hero
    );
    drawVehicle(
      mockCtx,
      { type: 'wok_mech', x: 220, y: GROUND_Y, vx: 70, facing: 1, onGround: false, hp: 100, anim: createVehicleAnimState('wok_mech') },
      2.0,
      G.hero
    );
  } finally {
    hdAssets.sprites = savedSprites;
  }
}

// 15. Destructible Penang Setpieces (Multi-Damage States), Rigid-Body Debris & Overhead Verlet Cables
// 15a. Sprites & Prop Placement Verification
{
  const debrisKinds = ['wok', 'stool', 'bowl', 'husk', 'plank', 'tile', 'rivet', 'gear', 'ice'];
  const bakedDebris = bakeDebris();
  const cachedArt = getArtCache();
  for (const kind of debrisKinds) {
    assert(bakedDebris[kind], `bakeDebris missing sprite for '${kind}'`);
    assert(cachedArt.debris[kind], `getArtCache().debris missing sprite for '${kind}'`);
  }

  const propKinds = [
    'hawker_cart',
    'trishaw_decor',
    'durian_tree',
    'gas_tank',
    'incense_urn',
    'cryo_vat',
    'kopitiam_table'
  ];
  const bakedProps = bakePropSprites();
  for (const kind of propKinds) {
    assert(bakedProps[kind], `bakePropSprites missing sprite for '${kind}'`);
    assert(cachedArt.props[kind], `getArtCache().props missing sprite for '${kind}'`);
  }

  api.loadMission(0, 'ah_keong');
  assert(
    G.props.some((p) => p.type === 'kopitiam_table'),
    'Expected George Town Mission 1 to include kopitiam_table setpieces'
  );
  assert(
    G.props.every((p) => p.damageState === 'pristine' && p.maxHp > 0),
    'Expected Mission 1 props to initialize with pristine damageState and maxHp'
  );

  api.startEndless(1);
  assert(
    G.props.some((p) => p.type === 'kopitiam_table'),
    'Expected Endless street wave 1 to include kopitiam_table setpieces'
  );
}

// 15b. Multi-Damage Prop State Transitions (pristine -> damaged -> ruined) & Ruins Decals
{
  api.setSeed(2028);
  api.loadMission(0, 'ah_keong');
  const testPropTypes = [
    { type: 'hawker_cart', hp: 40, expectDebris: ['wok', 'bowl', 'plank'] },
    { type: 'kopitiam_table', hp: 24, expectDebris: ['stool', 'bowl', 'plank'] },
    { type: 'trishaw_decor', hp: 32, expectDebris: ['gear', 'rivet', 'plank'] },
    { type: 'durian_tree', hp: 42, expectDebris: ['husk', 'plank'] },
    { type: 'gas_tank', hp: 20, expectDebris: ['rivet', 'gear'] },
    { type: 'incense_urn', hp: 24, expectDebris: ['tile'] },
    { type: 'cryo_vat', hp: 20, expectDebris: ['ice', 'rivet'] }
  ];

  for (const spec of testPropTypes) {
    G.props.length = 0;
    G.ruins.length = 0;
    G.debrisList.length = 0;
    G.particles.length = 0;

    const prop = createStreetProp({ x: 260, y: GROUND_Y, type: spec.type, hp: spec.hp, drop: 'pulp' });
    G.props.push(prop);
    assert(getPropDamageState(prop) === 'pristine' && prop.damageState === 'pristine', `${spec.type}: should start pristine`);

    damageStreetProp(prop, 0, Math.floor(spec.hp * 0.25), 220);
    assert(prop.damageState === 'pristine', `${spec.type}: >60% HP should stay pristine (hp=${prop.hp}/${prop.maxHp})`);
    assert(Math.abs(prop.wobble) > 0, `${spec.type}: hit should impart tilt/wobble`);

    damageStreetProp(prop, 0, Math.ceil(spec.hp * 0.35), 220);
    assert(
      prop.hp > 0 && prop.hp <= prop.maxHp * 0.6 && prop.damageState === 'damaged',
      `${spec.type}: 1..60% HP should transition to damaged (hp=${prop.hp}/${prop.maxHp}, state=${prop.damageState})`
    );

    G.particles.length = 0;
    for (let f = 0; f < 25; f++) {
      updateEffects(1 / 60);
    }
    assert(G.particles.length > 0, `${spec.type}: damaged state should emit periodic smoke/spark puffs`);

    damageStreetProp(prop, 0, prop.hp + 10, 220);
    assert(prop.damageState === 'ruined', `${spec.type}: shattered prop should have damageState=ruined`);
    assert(G.props.length === 0, `${spec.type}: broken prop should be removed from active G.props`);
    assert(G.ruins.length === 1 && G.ruins[0].type === spec.type, `${spec.type}: broken prop should leave ruin decal`);
    for (const kind of spec.expectDebris) {
      assert(
        G.debrisList.some((db) => db.kind === kind),
        `${spec.type}: expected shatter debris kind '${kind}'`
      );
    }
  }

  for (let f = 0; f < 1200 && G.ruins.length > 0; f++) {
    updateEffects(1 / 60);
  }
  assert(G.ruins.length === 0, 'Expected G.ruins decals to expire cleanly over time');
}

// 15c. Rigid-Body Penang Debris Physics (Gravity, Spin, Multi-Bounce ~0.48 Restitution, Friction & Settle)
{
  api.setSeed(8080);
  api.loadMission(0, 'ah_keong');
  G.debrisList.length = 0;

  const bouncedKinds = ['wok', 'stool', 'bowl', 'husk', 'plank', 'tile', 'rivet', 'gear', 'ice'];
  for (const kind of bouncedKinds) {
    spawnDebris(220, GROUND_Y - 24, kind, 2);
  }
  for (const db of G.debrisList) {
    db.vy = -190;
    db.vx = 135;
    db.vrot = 10;
  }

  const initialRot = G.debrisList[0].rot;
  let maxObservedBounces = 0;
  let sawRestitutionBounce = false;
  let sawSettledWithFriction = false;

  for (let f = 0; f < 240 && G.debrisList.length > 0; f++) {
    const prevVys = G.debrisList.map((db) => db.vy);
    updateEffects(1 / 60);
    for (let i = 0; i < G.debrisList.length; i++) {
      const db = G.debrisList[i];
      assert(
        Number.isFinite(db.x) &&
          Number.isFinite(db.y) &&
          Number.isFinite(db.vx) &&
          Number.isFinite(db.vy) &&
          Number.isFinite(db.rot) &&
          Number.isFinite(db.vrot),
        `Non-finite debris state for ${db.kind}`
      );
      assert(db.y <= GROUND_Y + 0.01, `Debris ${db.kind} fell below GROUND_Y (${db.y})`);
      if ((db.bounceCount || 0) > maxObservedBounces) {
        maxObservedBounces = db.bounceCount;
      }
      if (prevVys[i] > 50 && db.vy < 0) {
        const ratio = Math.abs(db.vy / prevVys[i]);
        if (ratio >= 0.38 && ratio <= 0.60) {
          sawRestitutionBounce = true;
        }
      }
      if (db.settled && db.vx === 0 && db.vrot === 0) {
        sawSettledWithFriction = true;
      }
    }
    if (f === 4) {
      assert(G.debrisList[0] && G.debrisList[0].rot !== initialRot, 'Expected debris angular spin rot to update');
    }
  }

  assert(maxObservedBounces >= 2, `Expected multi-bounce debris impacts >= 2, got ${maxObservedBounces}`);
  assert(sawRestitutionBounce, 'Expected debris bounce restitution near ~0.48');
  assert(sawSettledWithFriction, 'Expected settled debris horizontal/angular friction to bring pieces to rest');
  assert(G.debrisList.length === 0, 'Expected debris pieces to fade out and despawn after settling');
}

// 15d. Overhead Verlet Cables Across All 5 Biomes, Blast Impulses, Lighting & NaN Resilience
function assertValidCables(cables, label) {
  assert(Array.isArray(cables) && cables.length >= 4, `${label}: expected >= 4 overhead cables`);
  for (let c = 0; c < cables.length; c++) {
    const cable = cables[c];
    assert(
      cable && Array.isArray(cable.nodes) && cable.nodes.length >= 9 && cable.nodes.length <= 11,
      `${label}: cable ${c} node count must be 9..11 (got ${cable?.nodes?.length})`
    );
    const n0 = cable.nodes[0];
    const nLast = cable.nodes[cable.nodes.length - 1];
    assert(
      Math.hypot(n0.x - cable.x1, n0.y - cable.y1) < 1e-4 &&
        Math.hypot(nLast.x - cable.x2, nLast.y - cable.y2) < 1e-4,
      `${label}: cable ${c} pinned endpoints moved`
    );
    for (let i = 0; i < cable.nodes.length; i++) {
      const n = cable.nodes[i];
      assert(
        Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.prevX) && Number.isFinite(n.prevY),
        `${label}: cable ${c} node ${i} has non-finite coordinate`
      );
      assert(n.y >= 4 && n.y <= GROUND_Y - 30, `${label}: cable ${c} node ${i} y out of sky range (${n.y})`);
      if (i > 0) {
        const prev = cable.nodes[i - 1];
        const segDist = Math.hypot(n.x - prev.x, n.y - prev.y);
        assert(
          Number.isFinite(segDist) && segDist <= cable.segLen * 1.75,
          `${label}: cable ${c} segment ${i} stretched too far (${segDist} > ${cable.segLen * 1.75})`
        );
      }
    }
    for (const fx of cable.fixtures) {
      assert(
        Number.isFinite(fx.swayAngle) &&
          Number.isFinite(fx.swayVel) &&
          Math.abs(fx.swayAngle) <= 1.26,
        `${label}: cable ${c} invalid fixture sway (${fx.swayAngle}, ${fx.swayVel})`
      );
    }
  }
}

{
  const biomeExpectations = {
    georgetown: 'lantern',
    penang_hill: 'flag',
    bayan_lepas: 'neon_node',
    ferry_strait: 'flag',
    balik_pulau: 'spore'
  };

  for (const [biome, expectedFixture] of Object.entries(biomeExpectations)) {
    const cables = buildStageCables(biome, 3300);
    assertValidCables(cables, `biome-${biome}`);
    assert(
      cables.some((cb) => cb.fixtures.some((fx) => fx.kind === expectedFixture)),
      `Expected biome ${biome} cables to contain fixture kind '${expectedFixture}'`
    );

    const targetCable = cables[1];
    const midNode = targetCable.nodes[Math.floor(targetCable.nodes.length / 2)];
    assert(midNode.y >= 64 && midNode.y <= 118, `Expected ${biome} cable sag in sky ~68..112, got ${midNode.y}`);

    const emittersBefore = getCableLightEmitters(0, cables);
    assert(emittersBefore.length >= 1, `Expected visible cable light emitters in ${biome}`);
    const beforeSnapshot = targetCable.nodes.map((n) => ({ x: n.x, y: n.y }));

    const hitCount = applyCableImpulse(midNode.x, midNode.y + 16, 130, 260, cables);
    assert(hitCount > 0, `${biome}: applyCableImpulse did not affect nearby cable nodes`);

    let maxDisp = 0;
    let maxSway = 0;
    for (let f = 0; f < 24; f++) {
      updateCables(1 / 60, cables, f / 60);
      assertValidCables(cables, `biome-${biome}-step-${f}`);
      for (let i = 1; i < targetCable.nodes.length - 1; i++) {
        const d = Math.hypot(targetCable.nodes[i].x - beforeSnapshot[i].x, targetCable.nodes[i].y - beforeSnapshot[i].y);
        if (d > maxDisp) maxDisp = d;
      }
      for (const fx of targetCable.fixtures) {
        maxSway = Math.max(maxSway, Math.abs(fx.swayAngle));
      }
    }
    assert(maxDisp > 2.0, `${biome}: expected visible cable node displacement > 2.0px, got ${maxDisp}`);
    assert(maxSway > 0.04, `${biome}: expected hanging fixture sway > 0.04 rad, got ${maxSway}`);

    const emittersAfter = getCableLightEmitters(0, cables);
    const movedEmitter = emittersAfter.some((em, idx) => {
      const prev = emittersBefore[idx];
      return prev && Math.hypot(em.x - prev.x, em.y - prev.y) > 0.25;
    });
    assert(movedEmitter, `${biome}: expected dynamic light emitter position to follow swaying cable fixture`);

    // Zero-dt, extreme impulse, and NaN recovery guards
    updateCables(0, cables, 1.0);
    for (let k = 0; k < 8; k++) {
      applyCableImpulse(midNode.x, midNode.y, 180, 9500, cables);
    }
    updateCables(1 / 60, cables, 1.02);
    assertValidCables(cables, `biome-${biome}-extreme`);

    cables[0].nodes[3].x = Number.NaN;
    cables[0].fixtures[0].swayAngle = Number.NaN;
    updateCables(1 / 60, cables, 1.04);
    assertValidCables(cables, `biome-${biome}-nan-recovery`);
  }

  // Gameplay integration: title preview + combat explosions + Thermobaric + heavy flail
  api.openTitlePreview();
  assertValidCables(G.cables, 'title-preview-cables');

  api.setSeed(3030);
  api.loadMission(0, 'ah_keong');
  assertValidCables(G.cables, 'mission1-cables-init');
  const firstCable = G.cables[1];
  const restMid = {
    x: firstCable.nodes[Math.floor(firstCable.nodes.length / 2)].x,
    y: firstCable.nodes[Math.floor(firstCable.nodes.length / 2)].y
  };

  triggerExplosion(restMid.x, GROUND_Y - 12, 96, 80);
  triggerThermobaricCombo(restMid.x + 25, GROUND_Y - 18, 56);
  let maxLiveDisp = 0;
  for (let f = 0; f < 20; f++) {
    api.stepFrames(1);
    assertValidCables(G.cables, `mission1-blast-${f}`);
    const mid = G.cables[1].nodes[Math.floor(G.cables[1].nodes.length / 2)];
    maxLiveDisp = Math.max(maxLiveDisp, Math.hypot(mid.x - restMid.x, mid.y - restMid.y));
    assertValidLightPack(collectFrameLights(G), `mission1-cable-lights-${f}`);
  }
  assert(maxLiveDisp > 1.5, `Expected live combat blasts to displace Mission 1 overhead cables > 1.5px, got ${maxLiveDisp}`);

  // Heavy flail release gust also ripples overhead cables
  api.setSeed(3031);
  api.loadMission(0, 'ah_keong');
  const flailTargetCable = G.cables[1];
  const flailRestMid = {
    x: flailTargetCable.nodes[Math.floor(flailTargetCable.nodes.length / 2)].x,
    y: flailTargetCable.nodes[Math.floor(flailTargetCable.nodes.length / 2)].y
  };
  api.setHeroX(flailRestMid.x);
  api.setInputState({ keys: { KeyJ: true }, justPressed: { KeyJ: true } });
  api.stepFrames(1);
  api.setInputState({ keys: { KeyJ: true } });
  api.stepFrames(16);
  api.setInputState({ keys: { KeyW: true } });
  let maxFlailCableDisp = 0;
  for (let f = 0; f < 16; f++) {
    api.stepFrames(1);
    assertValidCables(G.cables, `mission1-flail-${f}`);
    const mid = G.cables[1].nodes[Math.floor(G.cables[1].nodes.length / 2)];
    maxFlailCableDisp = Math.max(maxFlailCableDisp, Math.hypot(mid.x - flailRestMid.x, mid.y - flailRestMid.y));
  }
  api.clearInputState();
  assert(
    maxFlailCableDisp > 0.5,
    `Expected upward heavy flail release to ripple overhead cables > 0.5px, got ${maxFlailCableDisp}`
  );

  // Mock 2D draw compatibility across cables, multi-state props (procedural & HD), and ruins
  const mockCtx = makeMockCanvas(512, 288).getContext('2d');
  for (const biome of Object.keys(biomeExpectations)) {
    const cables = buildStageCables(biome, 1000);
    drawCables(mockCtx, 0, 1.25, cables);
  }
  for (const dState of ['pristine', 'damaged', 'ruined']) {
    const p = createStreetProp({ x: 180, y: GROUND_Y, type: 'kopitiam_table', hp: 20 });
    p.damageState = dState;
    p.hp = dState === 'pristine' ? 20 : dState === 'damaged' ? 10 : 0;
    drawProp(mockCtx, p, 1.25);
  }
  const savedPropSprites = { ...hdAssets.sprites };
  hdAssets.sprites.prop_hawker_cart = { normal: makeMockCanvas(124, 136), flash: makeMockCanvas(124, 136) };
  hdAssets.sprites.prop_trishaw_decor = { normal: makeMockCanvas(108, 88), flash: makeMockCanvas(108, 88) };
  hdAssets.sprites.prop_durian_tree = { normal: makeMockCanvas(112, 172), flash: makeMockCanvas(112, 172) };
  try {
    for (const type of ['hawker_cart', 'trishaw_decor', 'durian_tree']) {
      for (const dState of ['pristine', 'damaged', 'ruined']) {
        const p = createStreetProp({ x: 220, y: GROUND_Y, type, hp: 36 });
        p.damageState = dState;
        p.hp = dState === 'pristine' ? 36 : dState === 'damaged' ? 18 : 0;
        p.hitFlash = dState === 'damaged' ? 0.05 : 0;
        drawProp(mockCtx, p, 1.25);
      }
    }
  } finally {
    hdAssets.sprites = savedPropSprites;
  }
  drawRuin(mockCtx, { x: 200, y: GROUND_Y, type: 'hawker_cart', life: 12, maxLife: 18 }, 1.25);
}

function createMockAudioParam(initialValue = 0, label = 'param', maxLimit = Infinity) {
  return {
    value: initialValue,
    _lastVal: initialValue,
    _lastTime: -1,
    events: [],
    setValueAtTime(val, time) {
      if (!Number.isFinite(val) || !Number.isFinite(time)) {
        throw new TypeError(`${label}.setValueAtTime received non-finite args: ${val}, ${time}`);
      }
      if (val > maxLimit) {
        throw new RangeError(`${label}.setValueAtTime exceeds limit ${maxLimit}: ${val}`);
      }
      this.value = val;
      this._lastVal = val;
      this._lastTime = time;
      this.events.push({ op: 'setValueAtTime', val, time });
    },
    exponentialRampToValueAtTime(val, endTime) {
      if (!Number.isFinite(val) || !Number.isFinite(endTime)) {
        throw new TypeError(`${label}.exponentialRampToValueAtTime non-finite args: ${val}, ${endTime}`);
      }
      if (val <= 0) {
        throw new RangeError(`${label}.exponentialRampToValueAtTime requires positive target, got ${val}`);
      }
      if (this._lastVal <= 0) {
        throw new RangeError(`${label}.exponentialRampToValueAtTime cannot ramp from non-positive ${this._lastVal}`);
      }
      if (endTime < this._lastTime) {
        throw new RangeError(`${label}.exponentialRampToValueAtTime non-monotonic time ${endTime} < ${this._lastTime}`);
      }
      if (val > maxLimit) {
        throw new RangeError(`${label}.exponentialRampToValueAtTime exceeds limit ${maxLimit}: ${val}`);
      }
      this.value = val;
      this._lastVal = val;
      this._lastTime = endTime;
      this.events.push({ op: 'exponentialRampToValueAtTime', val, endTime });
    },
    linearRampToValueAtTime(val, endTime) {
      if (!Number.isFinite(val) || !Number.isFinite(endTime)) {
        throw new TypeError(`${label}.linearRampToValueAtTime non-finite args: ${val}, ${endTime}`);
      }
      if (endTime < this._lastTime) {
        throw new RangeError(`${label}.linearRampToValueAtTime non-monotonic time ${endTime} < ${this._lastTime}`);
      }
      this.value = val;
      this._lastVal = val;
      this._lastTime = endTime;
      this.events.push({ op: 'linearRampToValueAtTime', val, endTime });
    },
    setTargetAtTime(target, startTime, timeConstant) {
      if (!Number.isFinite(target) || !Number.isFinite(startTime) || !Number.isFinite(timeConstant)) {
        throw new TypeError(`${label}.setTargetAtTime non-finite args`);
      }
      if (timeConstant <= 0) {
        throw new RangeError(`${label}.setTargetAtTime requires timeConstant > 0, got ${timeConstant}`);
      }
      if (target < 0 || target > maxLimit) {
        throw new RangeError(`${label}.setTargetAtTime target out of range [0, ${maxLimit}]: ${target}`);
      }
      this.value = target;
      this._lastVal = target;
      this._lastTime = startTime;
      this.events.push({ op: 'setTargetAtTime', target, startTime, timeConstant });
    },
    cancelScheduledValues(startTime) {
      if (!Number.isFinite(startTime)) {
        throw new TypeError(`${label}.cancelScheduledValues non-finite startTime`);
      }
      this.events.push({ op: 'cancelScheduledValues', startTime });
    }
  };
}

function createMockAudioContext(sampleRate = 44100) {
  const ctx = {
    sampleRate,
    currentTime: 0,
    state: 'running',
    destination: { kind: 'destination' },
    bufferCreateCalls: 0,
    createdNodes: [],
    sources: [],
    _pendingSources: [],
    _syncedSourceIdx: 0,
    resumeCalled: 0,
    async resume() {
      ctx.resumeCalled += 1;
      ctx.state = 'running';
    },
    createBuffer(channels, length, sampleRate) {
      ctx.bufferCreateCalls += 1;
      const channelData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData(idx) {
          return channelData[idx];
        }
      };
    },
    _trackNode(node) {
      ctx.createdNodes.push(node);
      return node;
    },
    _baseNode(kind) {
      const node = {
        kind,
        connections: [],
        disconnected: false,
        connect(target, outIdx = 0, inIdx = 0) {
          node.connections.push({ target, outIdx, inIdx });
          return target;
        },
        disconnect() {
          node.connections.length = 0;
          node.disconnected = true;
        }
      };
      return ctx._trackNode(node);
    },
    createGain() {
      const node = ctx._baseNode('gain');
      node.gain = createMockAudioParam(1, 'gain');
      return node;
    },
    createBiquadFilter() {
      const node = ctx._baseNode('biquadFilter');
      node.type = 'lowpass';
      node.frequency = createMockAudioParam(350, 'frequency', ctx.sampleRate * 0.495);
      node.Q = createMockAudioParam(1, 'Q', 1000);
      return node;
    },
    createDynamicsCompressor() {
      const node = ctx._baseNode('dynamicsCompressor');
      node.threshold = createMockAudioParam(-24, 'threshold', 0);
      node.knee = createMockAudioParam(30, 'knee', 40);
      node.ratio = createMockAudioParam(12, 'ratio', 20);
      node.attack = createMockAudioParam(0.003, 'attack', 1);
      node.release = createMockAudioParam(0.25, 'release', 1);
      return node;
    },
    createDelay(maxDelayTime = 1.0) {
      const node = ctx._baseNode('delay');
      node.maxDelayTime = maxDelayTime;
      node.delayTime = createMockAudioParam(0, 'delayTime', maxDelayTime);
      return node;
    },
    createChannelMerger(numberOfInputs = 6) {
      const node = ctx._baseNode('channelMerger');
      node.numberOfInputs = numberOfInputs;
      return node;
    },
    createConvolver() {
      const node = ctx._baseNode('convolver');
      node.normalize = true;
      node.buffer = null;
      return node;
    },
    createWaveShaper() {
      const node = ctx._baseNode('waveShaper');
      node.curve = null;
      node.oversample = 'none';
      return node;
    },
    createStereoPanner() {
      const node = ctx._baseNode('stereoPanner');
      node.pan = createMockAudioParam(0, 'pan', 1);
      return node;
    },
    createOscillator() {
      const node = ctx._baseNode('oscillator');
      node.type = 'sine';
      node.frequency = createMockAudioParam(440, 'osc.frequency', ctx.sampleRate * 0.495);
      node.started = false;
      node.stopped = false;
      node.startTime = null;
      node.stopTime = null;
      node.onended = null;
      node.start = (when = 0) => {
        node.started = true;
        node.startTime = when;
      };
      node.stop = (when = 0) => {
        node.stopped = true;
        node.stopTime = when;
      };
      ctx.sources.push(node);
      ctx._pendingSources.push(node);
      ctx._syncedSourceIdx = ctx.sources.length;
      return node;
    },
    createBufferSource() {
      const node = ctx._baseNode('bufferSource');
      node.buffer = null;
      node.loop = false;
      node.started = false;
      node.stopped = false;
      node.startTime = null;
      node.stopTime = null;
      node.onended = null;
      node.start = (when = 0, offset = 0) => {
        assert(node.buffer && node.buffer.duration > 0, 'BufferSource started without valid cached buffer');
        assert(offset >= 0 && offset < node.buffer.duration, `Invalid buffer start offset ${offset}`);
        node.started = true;
        node.startTime = when;
      };
      node.stop = (when = 0) => {
        node.stopped = true;
        node.stopTime = when;
      };
      ctx.sources.push(node);
      ctx._pendingSources.push(node);
      ctx._syncedSourceIdx = ctx.sources.length;
      return node;
    },
    _syncPendingSources() {
      while (ctx._syncedSourceIdx < ctx.sources.length) {
        ctx._pendingSources.push(ctx.sources[ctx._syncedSourceIdx++]);
      }
    },
    advanceTo(targetTime) {
      ctx._syncPendingSources();
      ctx.currentTime = Math.max(ctx.currentTime, targetTime);
      let writeIdx = 0;
      for (let i = 0; i < ctx._pendingSources.length; i++) {
        const src = ctx._pendingSources[i];
        if (src.started && !src._endedFired && src.stopTime !== null && src.stopTime <= ctx.currentTime) {
          src._endedFired = true;
          if (typeof src.onended === 'function') {
            src.onended();
          }
        } else if (!src._endedFired) {
          ctx._pendingSources[writeIdx++] = src;
        }
      }
      ctx._pendingSources.length = writeIdx;
    },
    flushAllSources() {
      ctx._syncPendingSources();
      let maxStop = ctx.currentTime + 0.05;
      for (const src of ctx._pendingSources) {
        if (src.stopTime !== null && src.stopTime > maxStop) {
          maxStop = src.stopTime;
        }
      }
      ctx.advanceTo(maxStop + 0.05);
    }
  };
  return ctx;
}

// 15. DSPSynth Web Audio DSP Engine, Cached Buffers, Voice Ceiling & Leak-Free Disposal
{
  const savedAudioCtx = globalThis.window.AudioContext;
  const savedWebkitAudioCtx = globalThis.window.webkitAudioContext;
  globalThis.window.AudioContext = null;
  globalThis.window.webkitAudioContext = null;

  const headlessSynth = createDSPSynth();
  assert(headlessSynth.isReady() === false, 'Headless DSPSynth should start unready');
  assert(headlessSynth.init() === false, 'Headless init() should return false cleanly');
  assert(headlessSynth.playFMSlapBass(82.4, 0.2, 0.25) === null, 'Headless voice call should return null');
  assert(headlessSynth.playFilteredNoise({ dur: 0.15, vol: 0.2 }) === null, 'Headless noise call should return null');
  headlessSynth.setMuted(true);
  headlessSynth.setMuffled(true);
  headlessSynth.setMasterVolume(0.75);
  headlessSynth.stopAllVoices();
  const headlessDiag = headlessSynth.getDiagnostics();
  assert(
    headlessDiag.ready === false &&
      headlessDiag.muted === true &&
      headlessDiag.muffled === true &&
      headlessDiag.masterVolume === 0.75 &&
      headlessDiag.activeVoices === 0 &&
      headlessDiag.bufferAllocations === 0,
    `Unexpected headless diagnostics: ${JSON.stringify(headlessDiag)}`
  );

  // 15b. Safari webkitAudioContext lazy initialization
  let lastMockCtx = null;
  class MockWebkitAudioContext {
    constructor() {
      lastMockCtx = createMockAudioContext();
      lastMockCtx.state = 'suspended';
      return lastMockCtx;
    }
  }
  globalThis.window.webkitAudioContext = MockWebkitAudioContext;
  const webkitSynth = new DSPSynth();
  assert(webkitSynth.isReady() === false, 'DSPSynth must initialize lazily');
  assert(webkitSynth.init() === true, 'DSPSynth must support webkitAudioContext');
  assert(webkitSynth.isReady() === true && lastMockCtx.resumeCalled === 1, 'Suspended webkitAudioContext should resume');

  // 15c. Full bus architecture, cached buffers, all 13 voices, 300+ note leak & buffer test
  globalThis.window.AudioContext = savedAudioCtx;
  globalThis.window.webkitAudioContext = savedWebkitAudioCtx;

  const mockAudioCtx = createMockAudioContext();
  const synth = createDSPSynth({ audioContext: mockAudioCtx });
  assert(synth.isReady() === false, 'DSPSynth should not be ready before init()');
  assert(synth.init() === true && synth.isReady() === true, 'DSPSynth init(mock) failed');

  assert(synth.masterGain && synth.masterLimiter && synth.muffleFilter, 'Missing master bus chain');
  assert(synth.delayL && synth.delayR && synth.delayFeedbackL && synth.delayFeedbackR, 'Missing ping-pong delay nodes');
  assert(synth.delayToneFilter && synth.delayWetGain, 'Missing delay filter/wet gain');
  assert(synth.reverbConvolver && synth.reverbWetGain, 'Missing convolution reverb nodes');
  assert(synth.buffers.whiteNoise && synth.buffers.pinkNoise && synth.buffers.metallicNoise && synth.buffers.reverbIR, 'Missing cached buffers');
  assert(synth.curves.overdrive && synth.curves.heavyDrive && synth.curves.bitCrush, 'Missing waveshaper curves');

  const permanentBusNodeCount = mockAudioCtx.createdNodes.length;
  const initDiag = synth.getDiagnostics();
  assert(initDiag.bufferAllocations === 4, `Expected 4 pre-baked buffers at init, got ${initDiag.bufferAllocations}`);
  assert(mockAudioCtx.bufferCreateCalls === 4, `Expected 4 ctx.createBuffer calls at init, got ${mockAudioCtx.bufferCreateCalls}`);

  // Exercise all 13 voice engines + edge-case input resilience
  synth.playFMSlapBass(82.41, 0.25, 0.28, 0);
  synth.playFMBrassStab(220, 0.28, 0.22, 0.02);
  synth.playFMLead(587.33, 0.32, 0.2, 0.04);
  synth.playFMChordPad([220, 261.63, 329.63, 392.0], 0.45, 0.15, 0);
  synth.playFMMetallicPerc(680, 0.22, 0.22, 0.01);
  synth.playDistortedGuitar(146.83, 0.35, 0.24, 0.02);
  synth.playKompang(165, 0.25, 0, { slap: false });
  synth.playKompang(210, 0.22, 0.05, { slap: true });
  synth.playGong(98, 1.2, 0.28, 0);
  synth.playTempleBell(880, 0.85, 0.2, 0.02);
  synth.playKick(0.32, 0, 1.3);
  synth.playSnare(0.24, 0.03, 1.1);
  synth.playHiHat(false, 0.15, 0.01);
  synth.playHiHat(true, 0.18, 0.04);
  synth.playFilteredNoise({
    dur: 0.22,
    vol: 0.25,
    filterType: 'bandpass',
    freqStart: 1800,
    freqEnd: 320,
    q: 1.8,
    delay: 0.02,
    wetSend: 0.18,
    delaySend: 0.12,
    noiseType: 'pink',
    bus: 'sfx'
  });
  synth.playFMSlapBass(Number.NaN, -1, Number.POSITIVE_INFINITY, 0);
  assert(synth.playFMChordPad([], 0.2, 0.1) === null, 'Empty chord array should safely return null');

  mockAudioCtx.flushAllSources();
  const afterSinglePass = synth.getDiagnostics();
  assert(afterSinglePass.activeVoices === 0, `Expected activeVoices === 0 after flush, got ${afterSinglePass.activeVoices}`);
  assert(
    afterSinglePass.createdVoices === afterSinglePass.disposedVoices && afterSinglePass.createdVoices === 16,
    `Expected 16 created/disposed voices, got ${JSON.stringify(afterSinglePass)}`
  );

  // Fire a simultaneous burst exceeding MAX_ACTIVE_VOICES to verify voice-stealing ceiling & zero leaks
  for (let i = 0; i < MAX_ACTIVE_VOICES + 24; i++) {
    synth.playHiHat(i % 2 === 0, 0.14, 0);
    const burstDiag = synth.getDiagnostics();
    assert(
      burstDiag.activeVoices <= MAX_ACTIVE_VOICES,
      `Burst exceeded MAX_ACTIVE_VOICES: ${burstDiag.activeVoices} > ${MAX_ACTIVE_VOICES}`
    );
  }
  const afterBurst = synth.getDiagnostics();
  assert(
    afterBurst.activeVoices === MAX_ACTIVE_VOICES && afterBurst.peakVoices === MAX_ACTIVE_VOICES,
    `Expected activeVoices & peakVoices === ${MAX_ACTIVE_VOICES}, got ${JSON.stringify(afterBurst)}`
  );
  assert(
    afterBurst.disposedVoices === 16 + 24,
    `Expected 24 stolen voices disposed immediately, got ${afterBurst.disposedVoices}`
  );
  mockAudioCtx.flushAllSources();
  assert(synth.getDiagnostics().activeVoices === 0, 'Burst voices did not clear to 0 on flush');

  // Fire 360+ voices across all engines to stress zero buffer allocations and node disposal
  for (let i = 0; i < 360; i++) {
    const mode = i % 13;
    const freq = 110 + (i % 12) * 37;
    if (mode === 0) synth.playFMSlapBass(freq * 0.5, 0.18, 0.22, 0);
    else if (mode === 1) synth.playFMBrassStab(freq, 0.2, 0.2, 0);
    else if (mode === 2) synth.playFMLead(freq * 1.5, 0.24, 0.18, 0);
    else if (mode === 3) synth.playFMChordPad([freq, freq * 1.25, freq * 1.5], 0.3, 0.14, 0);
    else if (mode === 4) synth.playFMMetallicPerc(freq * 2, 0.15, 0.18, 0);
    else if (mode === 5) synth.playDistortedGuitar(freq * 0.75, 0.22, 0.2, 0);
    else if (mode === 6) synth.playKompang(165 + (i % 40), 0.24, 0);
    else if (mode === 7) synth.playGong(98, 0.8, 0.22, 0);
    else if (mode === 8) synth.playTempleBell(740 + (i % 120), 0.5, 0.18, 0);
    else if (mode === 9) synth.playKick(0.3, 0, 1.15);
    else if (mode === 10) synth.playSnare(0.22, 0, 1.0);
    else if (mode === 11) synth.playHiHat(i % 2 === 0, 0.14, 0);
    else {
      synth.playFilteredNoise({
        dur: 0.14,
        vol: 0.2,
        filterType: 'lowpass',
        freqStart: 2200,
        freqEnd: 260,
        q: 1.4,
        delay: 0,
        wetSend: 0.15,
        bus: 'sfx'
      });
    }

    const stepDiag = synth.getDiagnostics();
    assert(
      stepDiag.activeVoices <= MAX_ACTIVE_VOICES,
      `Voice ceiling exceeded at iter ${i}: ${stepDiag.activeVoices} > ${MAX_ACTIVE_VOICES}`
    );
    if (i % 25 === 24) {
      mockAudioCtx.advanceTo(mockAudioCtx.currentTime + 0.35);
    }
  }

  mockAudioCtx.flushAllSources();
  const stressDiag = synth.getDiagnostics();
  assert(
    stressDiag.bufferAllocations === initDiag.bufferAllocations && mockAudioCtx.bufferCreateCalls === 4,
    `Expected zero per-note buffer allocations (got diag=${stressDiag.bufferAllocations}, ctx=${mockAudioCtx.bufferCreateCalls})`
  );
  assert(stressDiag.peakVoices === MAX_ACTIVE_VOICES, `Expected peakVoices to hit ceiling ${MAX_ACTIVE_VOICES}, got ${stressDiag.peakVoices}`);
  assert(stressDiag.activeVoices === 0, `Expected activeVoices === 0 after all onended fired, got ${stressDiag.activeVoices}`);
  assert(
    stressDiag.createdVoices === stressDiag.disposedVoices && stressDiag.createdVoices >= 440,
    `Voice leak detected: created=${stressDiag.createdVoices}, disposed=${stressDiag.disposedVoices}`
  );

  const voiceNodes = mockAudioCtx.createdNodes.slice(permanentBusNodeCount);
  const leakedNode = voiceNodes.find((n) => !n.disconnected);
  assert(!leakedNode, `Found undisconnected voice node of kind ${leakedNode?.kind}`);

  // Pre-init state application + low sampleRate Nyquist safety
  const lowSrCtx = createMockAudioContext();
  lowSrCtx.sampleRate = 22050;
  lowSrCtx.createBiquadFilter = () => {
    const node = lowSrCtx._baseNode('biquadFilter');
    node.type = 'lowpass';
    node.frequency = createMockAudioParam(350, 'frequency', lowSrCtx.sampleRate * 0.495);
    node.Q = createMockAudioParam(1, 'Q', 1000);
    return node;
  };
  lowSrCtx.createOscillator = () => {
    const node = lowSrCtx._baseNode('oscillator');
    node.type = 'sine';
    node.frequency = createMockAudioParam(440, 'osc.frequency', lowSrCtx.sampleRate * 0.495);
    node.started = false;
    node.stopped = false;
    node.startTime = null;
    node.stopTime = null;
    node.onended = null;
    node.start = (when = 0) => { node.started = true; node.startTime = when; };
    node.stop = (when = 0) => { node.stopped = true; node.stopTime = when; };
    lowSrCtx.sources.push(node);
    return node;
  };
  const preConfigSynth = createDSPSynth({ audioContext: lowSrCtx });
  preConfigSynth.setMuted(true);
  preConfigSynth.setMuffled(true);
  preConfigSynth.setMasterVolume(0.62);
  assert(preConfigSynth.init() === true, 'Low-SR pre-configured DSPSynth init failed');
  assert(preConfigSynth.masterGain.gain.value === 0, 'Pre-init mute should keep masterGain at 0');
  assert(preConfigSynth.delayWetGain.gain.value === 0, 'Pre-init mute should keep delayWetGain at 0');
  assert(preConfigSynth.reverbWetGain.gain.value === 0, 'Pre-init mute should keep reverbWetGain at 0');
  assert(preConfigSynth.muffleFilter.frequency.value === MUFFLE_CLOSED_HZ, 'Pre-init muffle should apply on init');
  preConfigSynth.setMuted(false);
  preConfigSynth.setMuffled(false);
  preConfigSynth.playHiHat(true, 0.18, 0);
  preConfigSynth.playFMLead(18000, 0.1, 0.15, 0);
  lowSrCtx.flushAllSources();
  assert(preConfigSynth.getDiagnostics().activeVoices === 0, 'Low-SR synth should dispose all voices cleanly');

  // Mute ramping (master + wet delay/reverb tails) and volume control
  synth.setMasterVolume(0.7);
  assert(Math.abs(synth.masterGain.gain.value - 0.7) < 1e-6, 'setMasterVolume failed to update masterGain');
  synth.setMuted(true);
  assert(synth.getDiagnostics().muted === true, 'setMuted(true) failed');
  assert(synth.masterGain.gain.value === 0, 'setMuted(true) must ramp masterGain to 0');
  assert(synth.delayWetGain.gain.value === 0, 'setMuted(true) must ramp delayWetGain to 0');
  assert(synth.reverbWetGain.gain.value === 0, 'setMuted(true) must ramp reverbWetGain to 0');
  assert(synth.playKick(0.3, 0) === null, 'Voices should not spawn while muted');

  synth.setMasterVolume(0.55);
  assert(synth.masterGain.gain.value === 0, 'setMasterVolume while muted must keep masterGain silent');

  synth.setMuted(false);
  assert(synth.getDiagnostics().muted === false, 'setMuted(false) failed');
  assert(Math.abs(synth.masterGain.gain.value - 0.55) < 1e-6, 'setMuted(false) should restore masterVolume');
  assert(synth.delayWetGain.gain.value > 0, 'setMuted(false) should restore delayWetGain');
  assert(synth.reverbWetGain.gain.value > 0, 'setMuted(false) should restore reverbWetGain');

  // Dynamic low-pass muffling
  assert(synth.muffleFilter.frequency.value === MUFFLE_OPEN_HZ, `Expected initial muffle cutoff ${MUFFLE_OPEN_HZ}`);
  synth.setMuffled(true);
  assert(
    synth.getDiagnostics().muffled === true && synth.muffleFilter.frequency.value === MUFFLE_CLOSED_HZ,
    `setMuffled(true) expected cutoff ${MUFFLE_CLOSED_HZ}, got ${synth.muffleFilter.frequency.value}`
  );
  synth.setMuffled(false);
  assert(
    synth.getDiagnostics().muffled === false && synth.muffleFilter.frequency.value === MUFFLE_OPEN_HZ,
    `setMuffled(false) expected cutoff ${MUFFLE_OPEN_HZ}, got ${synth.muffleFilter.frequency.value}`
  );
}

// 16. AdaptiveBGM Multi-Stem Soundtrack, Crossfade, Muffling, Loop Integration & 5+ Min Stress Test
{
  const expectedTracks = ['title', 'stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'shop', 'boss'];
  assert(ArcadeBGM === AdaptiveBGM, 'src/bgm.js must re-export AdaptiveBGM as ArcadeBGM');
  assert(STEPS_PER_TRACK === 64, `Expected 64-step tracks, got ${STEPS_PER_TRACK}`);
  for (const name of expectedTracks) {
    assert(TRACK_NAMES.includes(name) && TRACKS[name], `Missing adaptive BGM track: ${name}`);
    const tr = TRACKS[name];
    for (const lane of ['drums', 'bass', 'pad', 'lead', 'harmony', 'solo', 'soloHats']) {
      assert(Array.isArray(tr[lane]) && tr[lane].length === 64, `Track ${name}.${lane} must have 64 steps`);
    }
  }

  // Headless fallback & backwards-compatible constructor
  const headlessSfx = { muted: false, ctx: null };
  const headlessBgm = new ArcadeBGM(headlessSfx);
  assert(headlessSfx.synth instanceof DSPSynth, 'ArcadeBGM(sfxRef) must lazily attach sfxRef.synth');
  headlessBgm.play('stage1');
  headlessBgm.setAdaptiveState({ combo: 12, overheat: true, bossPhase: 2, paused: true, criticalHp: false });
  headlessBgm.update(1 / 60);
  const hlStatus = headlessBgm.getAdaptiveStatus();
  assert(
    hlStatus.currentTrack === 'stage1' && hlStatus.muffled === true && hlStatus.bpm === TRACKS.stage1.bpm,
    `Unexpected headless BGM status: ${JSON.stringify(hlStatus)}`
  );
  assert(headlessBgm.toggle() === false && headlessBgm.toggle() === true, 'toggle() failed');
  headlessBgm.stop();
  assert(headlessBgm.getAdaptiveStatus().currentTrack === null, 'stop() must clear currentTrack');

  // Smooth stem crossfade thresholds, Boss Phase BPM escalation & dynamic muffling
  const mockCtx = createMockAudioContext();
  const mockSfx = { muted: false, ctx: mockCtx };
  const bgm = new AdaptiveBGM(mockSfx);
  const synth = mockSfx.synth;
  assert(synth && bgm.synth === synth, 'AdaptiveBGM must share sfx.synth');

  bgm.play('boss');
  bgm.setAdaptiveState({ combo: 0, overheat: false, bossPhase: 1, paused: false, criticalHp: false });
  bgm.update(1 / 60);
  assert(synth.isReady(), 'AdaptiveBGM update should initialize DSPSynth once ctx is running');
  const permanentBusCount = mockCtx.createdNodes.length;
  const initBufAllocs = synth.getDiagnostics().bufferAllocations;

  let status = bgm.getAdaptiveStatus();
  assert(status.bpm === TRACKS.boss.bpm, `Expected boss P1 BPM ${TRACKS.boss.bpm}, got ${status.bpm}`);
  assert(status.stems.base === 1 && status.stems.lead === 1, 'base and lead stems must stay at 1.0');
  assert(status.stems.harmony === 0 && status.stems.solo === 0, 'harmony and solo must start at 0');

  // Combo >= 8 smoothly fades harmony 0 -> 1 while solo remains 0
  bgm.setAdaptiveState({ combo: 8, overheat: false, bossPhase: 1, paused: false, criticalHp: false });
  bgm.update(0.15);
  mockCtx.advanceTo(mockCtx.currentTime + 0.15);
  const midHarmony = bgm.getAdaptiveStatus().stems.harmony;
  assert(midHarmony > 0.1 && midHarmony < 0.9, `Expected smooth harmony crossfade mid-ramp, got ${midHarmony}`);
  assert(bgm.getAdaptiveStatus().stems.solo === 0, 'combo 8 must not trigger solo stem');
  for (let i = 0; i < 120; i++) {
    bgm.update(1 / 60);
    mockCtx.advanceTo(mockCtx.currentTime + 1 / 60);
  }
  assert(bgm.getAdaptiveStatus().stems.harmony === 1, `Expected harmony to settle at 1, got ${bgm.getAdaptiveStatus().stems.harmony}`);

  // Combo >= 20 smoothly fades solo 0 -> 1
  bgm.setAdaptiveState({ combo: 20, overheat: false, bossPhase: 1, paused: false, criticalHp: false });
  bgm.update(0.15);
  mockCtx.advanceTo(mockCtx.currentTime + 0.15);
  const midSolo = bgm.getAdaptiveStatus().stems.solo;
  assert(midSolo > 0.1 && midSolo < 0.9, `Expected smooth solo crossfade mid-ramp, got ${midSolo}`);
  for (let i = 0; i < 120; i++) {
    bgm.update(1 / 60);
    mockCtx.advanceTo(mockCtx.currentTime + 1 / 60);
  }
  assert(bgm.getAdaptiveStatus().stems.solo === 1, 'Expected solo to settle at 1 at combo >= 20');

  // Reset combo, verify overheat and bossPhase >= 2 / 3 escalation
  bgm.setAdaptiveState({ combo: 0, overheat: false, bossPhase: 1, paused: false, criticalHp: false });
  for (let i = 0; i < 180; i++) {
    bgm.update(1 / 60);
    mockCtx.advanceTo(mockCtx.currentTime + 1 / 60);
  }
  status = bgm.getAdaptiveStatus();
  assert(status.stems.harmony === 0 && status.stems.solo === 0, 'Stems failed to crossfade back to 0');

  bgm.setAdaptiveState({ combo: 0, overheat: true, bossPhase: 1, paused: false, criticalHp: false });
  for (let i = 0; i < 120; i++) {
    bgm.update(1 / 60);
    mockCtx.advanceTo(mockCtx.currentTime + 1 / 60);
  }
  status = bgm.getAdaptiveStatus();
  assert(status.stems.harmony === 1 && status.stems.solo === 1, 'Overheat must activate harmony and solo stems');

  bgm.setAdaptiveState({ combo: 0, overheat: false, bossPhase: 2, paused: false, criticalHp: false });
  for (let i = 0; i < 120; i++) {
    bgm.update(1 / 60);
    mockCtx.advanceTo(mockCtx.currentTime + 1 / 60);
  }
  status = bgm.getAdaptiveStatus();
  assert(
    status.bpm > TRACKS.boss.bpm && status.stems.harmony === 1 && status.stems.solo === 1,
    `Boss Phase 2 should escalate BPM and activate stems: ${JSON.stringify(status)}`
  );
  const p2Bpm = status.bpm;

  bgm.setAdaptiveState({ combo: 0, overheat: false, bossPhase: 3, paused: false, criticalHp: false });
  assert(bgm.getAdaptiveStatus().bpm > p2Bpm, 'Boss Phase 3 should escalate BPM beyond Phase 2');

  // Dynamic low-pass muffling on paused and criticalHp
  assert(synth.muffleFilter.frequency.value === MUFFLE_OPEN_HZ, 'Expected unmuffled open cutoff');
  bgm.setAdaptiveState({ combo: 10, overheat: false, bossPhase: 1, paused: true, criticalHp: false });
  assert(
    bgm.getAdaptiveStatus().muffled === true && synth.muffleFilter.frequency.value === MUFFLE_CLOSED_HZ,
    'Paused state must trigger low-pass muffle'
  );
  bgm.setAdaptiveState({ combo: 10, overheat: false, bossPhase: 1, paused: false, criticalHp: false });
  assert(
    bgm.getAdaptiveStatus().muffled === false && synth.muffleFilter.frequency.value === MUFFLE_OPEN_HZ,
    'Unpausing must restore open cutoff'
  );
  bgm.setAdaptiveState({ combo: 10, overheat: false, bossPhase: 1, paused: false, criticalHp: true });
  assert(
    bgm.getAdaptiveStatus().muffled === true && synth.muffleFilter.frequency.value === MUFFLE_CLOSED_HZ,
    'Critical HP <= 25% must trigger low-pass muffle'
  );
  bgm.setAdaptiveState({ combo: 0, overheat: false, bossPhase: 0, paused: false, criticalHp: false });
  assert(synth.muffleFilter.frequency.value === MUFFLE_OPEN_HZ, 'Clearing critical HP must open muffle cutoff');

  // 320-second (5m 20s) continuous simulation across all 8 tracks and adaptive transitions
  const dt = 1 / 60;
  const secondsPerTrack = 40;
  const framesPerTrack = secondsPerTrack * 60;
  let totalSimulatedSeconds = 0;

  for (const trackName of expectedTracks) {
    bgm.play(trackName);
    for (let f = 0; f < framesPerTrack; f++) {
      const tSec = f * dt;
      if (tSec < 8) {
        bgm.setAdaptiveState({ combo: 0, overheat: false, bossPhase: 0, paused: false, criticalHp: false });
      } else if (tSec < 16) {
        bgm.setAdaptiveState({ combo: 10, overheat: false, bossPhase: 0, paused: false, criticalHp: false });
      } else if (tSec < 24) {
        bgm.setAdaptiveState({ combo: 24, overheat: true, bossPhase: 1, paused: false, criticalHp: false });
      } else if (tSec < 30) {
        bgm.setAdaptiveState({
          combo: 24,
          overheat: false,
          bossPhase: tSec < 27 ? 2 : 3,
          paused: false,
          criticalHp: false
        });
      } else if (tSec < 35) {
        bgm.setAdaptiveState({ combo: 12, overheat: false, bossPhase: 2, paused: true, criticalHp: false });
      } else {
        bgm.setAdaptiveState({
          combo: 6,
          overheat: false,
          bossPhase: 0,
          paused: false,
          criticalHp: tSec < 38
        });
      }

      bgm.update(dt);
      mockCtx.advanceTo(mockCtx.currentTime + dt);
      totalSimulatedSeconds += dt;

      const d = synth.getDiagnostics();
      assert(
        d.activeVoices <= MAX_ACTIVE_VOICES,
        `Active voices exceeded ceiling on ${trackName} at t=${totalSimulatedSeconds.toFixed(2)}s: ${d.activeVoices}`
      );
    }
  }

  assert(totalSimulatedSeconds >= 300, `Expected >= 300s simulated, got ${totalSimulatedSeconds}`);
  mockCtx.flushAllSources();
  const longDiag = synth.getDiagnostics();
  assert(
    longDiag.bufferAllocations === initBufAllocs && mockCtx.bufferCreateCalls === initBufAllocs,
    `Per-note buffer allocation leak over 320s: diag=${longDiag.bufferAllocations}, ctx=${mockCtx.bufferCreateCalls}`
  );
  assert(longDiag.activeVoices === 0, `Expected activeVoices === 0 after flush, got ${longDiag.activeVoices}`);
  assert(
    longDiag.createdVoices === longDiag.disposedVoices && longDiag.createdVoices > 5000,
    `Voice disposal mismatch over 320s: created=${longDiag.createdVoices}, disposed=${longDiag.disposedVoices}`
  );
  const allBgmVoiceNodes = mockCtx.createdNodes.slice(permanentBusCount);
  const leakedBgmNode = allBgmVoiceNodes.find((n) => !n.disconnected);
  assert(!leakedBgmNode, `Leaked undisconnected node after 320s run: ${leakedBgmNode?.kind}`);
  const bgmStressSummary = {
    seconds: Math.round(totalSimulatedSeconds),
    voices: longDiag.createdVoices,
    peakVoices: longDiag.peakVoices,
    buffers: longDiag.bufferAllocations
  };

  // Live ArcadeAudio (sfx) + src/core/loop.js integration check
  assert(sfx.synth instanceof DSPSynth && sfx.bgm.synth === sfx.synth, 'sfx must share DSPSynth with sfx.bgm');
  const prevAudioCtxCtor = globalThis.window.AudioContext;
  let sharedCtx = null;
  globalThis.window.AudioContext = class MockGlobalAudioCtx {
    constructor() {
      sharedCtx = createMockAudioContext();
      return sharedCtx;
    }
  };
  const savedSfxCtx = sfx.ctx;
  const savedSfxSynth = sfx.synth;
  const savedSfxMuted = sfx.muted;
  const savedSfxVolume = sfx.volume;
  try {
    sfx.ctx = null;
    sfx.synth = createDSPSynth();
    sfx.bgm.synth = sfx.synth;
    sfx.init();
    assert(sharedCtx && sfx.ctx === sharedCtx && sfx.synth.ctx === sharedCtx, 'sfx.init() must share one AudioContext with DSPSynth');
    assert(sfx.synth.isReady(), 'sfx.init() must initialize sfx.synth');

    assert(sfx.toggleMute() === true && sfx.synth.muted === true, 'sfx.toggleMute() must mute DSPSynth');
    assert(sfx.toggleMute() === false && sfx.synth.muted === false, 'sfx.toggleMute() must unmute DSPSynth');

    // Verify src/core/loop.js drives sfx.bgm.setAdaptiveState from G each tick
    api.loadMission(0, 'ah_keong');
    assert(sfx.bgm.getAdaptiveStatus().currentTrack === 'stage1', 'Mission 1 must play stage1 track');
    G.combo = 22;
    G.hero.overheatTimer = 4.0;
    G.hero.hp = Math.max(1, Math.floor(G.hero.maxHp * 0.2));
    api.stepFrames(1);
    sharedCtx.advanceTo(sharedCtx.currentTime + 1 / 60);
    let loopBgmStatus = sfx.bgm.getAdaptiveStatus();
    assert(
      loopBgmStatus.muffled === true && loopBgmStatus.stems.harmony > 0 && loopBgmStatus.stems.solo > 0,
      `Expected loop to pass overheat, combo & criticalHp to sfx.bgm: ${JSON.stringify(loopBgmStatus)}`
    );

    G.hero.hp = G.hero.maxHp;
    G.hero.overheatTimer = 0;
    G.combo = 0;
    G.state = 'paused';
    api.stepFrames(1);
    sharedCtx.advanceTo(sharedCtx.currentTime + 1 / 60);
    loopBgmStatus = sfx.bgm.getAdaptiveStatus();
    assert(loopBgmStatus.muffled === true, 'Paused game state in loop must muffle BGM');

    // Verify Boss Phase 1 vs Phase 2 escalation from loop
    api.jumpToBoss(0, 'ah_keong', 1);
    api.stepFrames(15);
    sharedCtx.advanceTo(sharedCtx.currentTime + 0.25);
    assert(sfx.bgm.getAdaptiveStatus().currentTrack === 'boss', 'Boss encounter must play boss track');
    assert(sfx.bgm.getAdaptiveStatus().bpm === TRACKS.boss.bpm, 'Boss Phase 1 must stay at base BPM even as animation phase timer advances');

    api.jumpToBoss(0, 'ah_keong', 2);
    api.stepFrames(2);
    sharedCtx.advanceTo(sharedCtx.currentTime + 1 / 30);
    loopBgmStatus = sfx.bgm.getAdaptiveStatus();
    assert(
      loopBgmStatus.bpm > TRACKS.boss.bpm && loopBgmStatus.stems.harmony > 0 && loopBgmStatus.stems.solo > 0,
      `Boss Phase 2 via loop must escalate BPM and solo/harmony stems: ${JSON.stringify(loopBgmStatus)}`
    );

    sharedCtx.flushAllSources();
    assert(sfx.synth.getDiagnostics().activeVoices === 0, 'Shared sfx.synth voices did not clear cleanly');
  } finally {
    sfx.bgm.stop();
    sfx.ctx = savedSfxCtx;
    sfx.synth = savedSfxSynth;
    sfx.bgm.synth = savedSfxSynth;
    sfx.foley.setSynth(savedSfxSynth);
    sfx.muted = savedSfxMuted;
    sfx.volume = savedSfxVolume;
    globalThis.window.AudioContext = prevAudioCtxCtor;
  }

  // 17. ArcadeFoley Layered SFX, Formant Voice Stingers, Zero speechSynthesis, [M] Mute & 5+ Min Combined Stress
  let combinedStressSummary = null;
  {
    assert(sfx instanceof ArcadeAudio, 'sfx must be an instance of ArcadeAudio');
    assert(sfx.foley instanceof ArcadeFoley, 'sfx.foley must be an instance of ArcadeFoley');
    assert(sfx.foley.synth === sfx.synth, 'sfx.foley must share sfx.synth');

    let speechAccessCount = 0;
    const prevSpeechDesc = Object.getOwnPropertyDescriptor(globalThis.window, 'speechSynthesis');
    const prevUtteranceDesc = Object.getOwnPropertyDescriptor(globalThis.window, 'SpeechSynthesisUtterance');
    Object.defineProperty(globalThis.window, 'speechSynthesis', {
      configurable: true,
      get() {
        speechAccessCount += 1;
        throw new Error('Forbidden access to window.speechSynthesis');
      }
    });
    Object.defineProperty(globalThis.window, 'SpeechSynthesisUtterance', {
      configurable: true,
      get() {
        speechAccessCount += 1;
        throw new Error('Forbidden access to window.SpeechSynthesisUtterance');
      }
    });

    const savedFoleyCtx = sfx.ctx;
    const savedFoleySynth = sfx.synth;
    const savedFoleyMuted = sfx.muted;
    const savedFoleyVol = sfx.volume;
    const prevWinAudioCtx = globalThis.window.AudioContext;

    try {
      // 17a. Headless Foley safety (no AudioContext)
      globalThis.window.AudioContext = null;
      const headlessAudio = new ArcadeAudio();
      assert(headlessAudio.init() === false, 'Headless ArcadeAudio.init() must return false');
      headlessAudio.swing(true);
      headlessAudio.thermobaricBoom();
      headlessAudio.announce('MISSION 1, START!');
      headlessAudio.setVolume(0.75);
      const hlAudioDiag = headlessAudio.getDiagnostics();
      assert(
        hlAudioDiag.ready === false &&
          hlAudioDiag.volume === 0.75 &&
          hlAudioDiag.activeVoices === 0 &&
          hlAudioDiag.bufferAllocations === 0 &&
          hlAudioDiag.cuesTriggered === 0,
        `Unexpected headless ArcadeAudio diagnostics: ${JSON.stringify(hlAudioDiag)}`
      );

      // 17b. Archetype classification & mock AudioContext verification across all 22 foley cues + announce()
      let foleyCtx = null;
      globalThis.window.AudioContext = class MockFoleyAudioContext {
        constructor() {
          foleyCtx = createMockAudioContext();
          return foleyCtx;
        }
      };

      sfx.ctx = null;
      sfx.synth = createDSPSynth();
      sfx.muted = false;
      sfx.volume = 1.0;
      sfx.bgm.synth = sfx.synth;
      sfx.foley = new ArcadeFoley(sfx.synth, () => sfx.init());
      assert(sfx.init() === true && foleyCtx && sfx.ctx === foleyCtx, 'Failed to init sfx with MockFoleyAudioContext');

      const permanentBusNodes = foleyCtx.createdNodes.length;
      assert(
        sfx.getDiagnostics().bufferAllocations === 4 && foleyCtx.bufferCreateCalls === 4,
        `Expected 4 pre-baked buffers on init, got diag=${sfx.getDiagnostics().bufferAllocations}, ctx=${foleyCtx.bufferCreateCalls}`
      );

      const expectedArchetypes = [
        ['SUPER DURIAN FEVER!', 'FEVER_OVERHEAT'],
        ['SUPER WOK HEI FURY!', 'FEVER_OVERHEAT'],
        ['TEH TARIK LIGHTNING RUSH!', 'FEVER_OVERHEAT'],
        ['PHOENIX DURIAN REVIVE!', 'FEVER_OVERHEAT'],
        ['MISSION 1, START!', 'MISSION_START'],
        ['WARNING! GIANT ALIEN BOSS APPROACHING!', 'BOSS_WARNING'],
        ['DANGER! EMPEROR MUTATED!', 'BOSS_WARNING'],
        ['HEAVY DURIAN WEAPON!', 'HEAVY_DURIAN_WEAPON'],
        ['IRON DURIAN!', 'HEAVY_DURIAN_WEAPON'],
        ['WOK MECH ONLINE!', 'HEAVY_DURIAN_WEAPON'],
        ['PENANG IS LIBERATED! MISSION COMPLETE!', 'CLEAR_VICTORY'],
        ['MISSION COMPLETE!', 'CLEAR_VICTORY'],
        ['THANK YOU!', 'THANK_YOU_POW'],
        ['GAME OVER!', 'GAME_OVER'],
        ['ARCADE BONUS!', 'DEFAULT']
      ];
      for (const [text, expected] of expectedArchetypes) {
        const actual = classifyVoiceArchetype(text);
        assert(actual === expected, `Archetype mismatch for "${text}": expected ${expected}, got ${actual}`);
      }
      assert(VOICE_ARCHETYPES.length === 8, `Expected 8 voice archetypes, got ${VOICE_ARCHETYPES.length}`);

      const foleyInvocations = [
        ['swing(false)', () => sfx.swing(false)],
        ['swing(true)', () => sfx.swing(true)],
        ['spinTick()', () => sfx.spinTick()],
        ['hitMeat(false)', () => sfx.hitMeat(false)],
        ['hitMeat(true)', () => sfx.hitMeat(true)],
        ['deflect()', () => sfx.deflect()],
        ['gatling()', () => sfx.gatling()],
        ['mortarLaunch()', () => sfx.mortarLaunch()],
        ['zap()', () => sfx.zap()],
        ['freezeShatter()', () => sfx.freezeShatter()],
        ['thermobaricBoom()', () => sfx.thermobaricBoom()],
        ['explosion(false)', () => sfx.explosion(false)],
        ['explosion(true)', () => sfx.explosion(true)],
        ['gasBurst()', () => sfx.gasBurst()],
        ['eatDurian()', () => sfx.eatDurian()],
        ['overheat()', () => sfx.overheat()],
        ['overheat(custom)', () => sfx.overheat('SUPER WOK HEI FURY!')],
        ['pickup()', () => sfx.pickup()],
        ['pickup(cueText)', () => sfx.pickup('IRON DURIAN!')],
        ['coin()', () => sfx.coin()],
        ['menuMove()', () => sfx.menuMove()],
        ['menuConfirm()', () => sfx.menuConfirm()],
        ['stageClearFanfare()', () => sfx.stageClearFanfare()],
        ['alienScream()', () => sfx.alienScream()],
        ['alienShoot()', () => sfx.alienShoot()],
        ['playerHurt()', () => sfx.playerHurt()],
        ['jump()', () => sfx.jump()]
      ];

      for (const [label, invoke] of foleyInvocations) {
        const before = sfx.getDiagnostics().createdVoices;
        invoke();
        const after = sfx.getDiagnostics();
        assert(after.createdVoices > before, `Foley cue ${label} did not create DSPSynth voices`);
        assert(after.activeVoices <= MAX_ACTIVE_VOICES, `Foley cue ${label} exceeded voice ceiling`);
        assert(after.bufferAllocations === 4 && foleyCtx.bufferCreateCalls === 4, `Foley cue ${label} allocated per-SFX buffer`);
        foleyCtx.flushAllSources();
        assert(sfx.getDiagnostics().activeVoices === 0, `Foley cue ${label} left activeVoices > 0 after flush`);
      }

      for (const [cueText, expectedArchetype] of expectedArchetypes) {
        const beforeNodes = foleyCtx.createdNodes.length;
        const beforeVoices = sfx.getDiagnostics().createdVoices;
        const resultArchetype = sfx.announce(cueText, 0.78, 1.12);
        const afterDiag = sfx.getDiagnostics();
        assert(resultArchetype === expectedArchetype, `announce("${cueText}") returned ${resultArchetype}, expected ${expectedArchetype}`);
        assert(afterDiag.lastArchetype === expectedArchetype, `getDiagnostics().lastArchetype mismatch`);
        assert(afterDiag.createdVoices > beforeVoices, `announce("${cueText}") created zero formant voices`);
        const emittedNodes = foleyCtx.createdNodes.slice(beforeNodes);
        assert(
          emittedNodes.some((n) => n.kind === 'waveShaper') &&
            emittedNodes.some((n) => n.kind === 'biquadFilter' && n.type === 'bandpass'),
          `announce("${cueText}") must route through bit-crusher WaveShaper and bandpass formant filters`
        );
        foleyCtx.flushAllSources();
        assert(sfx.getDiagnostics().activeVoices === 0, `announce("${cueText}") left activeVoices > 0`);
      }

      // 17c. [M] Mute / Unmute cycling across dry SFX, BGM stems, and reverb/delay tails + setVolume
      api.loadMission(0, 'ah_keong');
      G.combo = 24;
      G.hero.overheatTimer = 4.0;
      for (let f = 0; f < 30; f++) {
        api.stepFrames(1);
        foleyCtx.advanceTo(foleyCtx.currentTime + 1 / 60);
      }
      sfx.thermobaricBoom();
      sfx.announce('SUPER DURIAN FEVER!');
      assert(sfx.synth.masterGain.gain.value > 0, 'masterGain must be audible before mute');
      assert(sfx.synth.delayWetGain.gain.value > 0, 'delayWetGain must be audible before mute');
      assert(sfx.synth.reverbWetGain.gain.value > 0, 'reverbWetGain must be audible before mute');
      const liveDiag = sfx.getDiagnostics();
      assert(
        liveDiag.bgm && liveDiag.bgm.currentTrack === 'stage1' && liveDiag.bgm.stems.solo > 0,
        `sfx.getDiagnostics().bgm mismatch: ${JSON.stringify(liveDiag)}`
      );

      tapKey('KeyM');
      assert(sfx.muted === true && sfx.synth.muted === true, '[M] key must mute sfx and DSPSynth');
      assert(sfx.synth.masterGain.gain.value === 0, '[M] mute must silence masterGain (dry + stems)');
      assert(sfx.synth.delayWetGain.gain.value === 0, '[M] mute must silence delayWetGain tail');
      assert(sfx.synth.reverbWetGain.gain.value === 0, '[M] mute must silence reverbWetGain tail');

      const voicesAtMute = sfx.getDiagnostics().createdVoices;
      sfx.explosion(true);
      sfx.announce('WARNING! GIANT ALIEN BOSS APPROACHING!');
      for (let f = 0; f < 10; f++) {
        api.stepFrames(1);
        foleyCtx.advanceTo(foleyCtx.currentTime + 1 / 60);
      }
      assert(sfx.getDiagnostics().createdVoices === voicesAtMute, 'No new SFX or BGM voices may spawn while muted');

      assert(sfx.setVolume(0.62) === 0.62, 'setVolume(0.62) failed');
      assert(sfx.synth.masterGain.gain.value === 0, 'setVolume while muted must preserve silent masterGain');
      assert(sfx.setVolume(1.5) === 1 && sfx.setVolume(-0.2) === 0 && sfx.setVolume(0.62) === 0.62, 'setVolume clamping failed');
      assert(sfx.setVolume(Number.NaN) === 0.62, 'setVolume(NaN) should keep current volume');

      tapKey('KeyM');
      assert(sfx.muted === false && sfx.synth.muted === false, 'Second [M] key must unmute sfx and DSPSynth');
      assert(Math.abs(sfx.synth.masterGain.gain.value - 0.62) < 1e-6, 'Unmute must restore masterVolume');
      assert(sfx.synth.delayWetGain.gain.value > 0, 'Unmute must restore delayWetGain');
      assert(sfx.synth.reverbWetGain.gain.value > 0, 'Unmute must restore reverbWetGain');

      api.stepFrames(5);
      sfx.hitMeat(true);
      foleyCtx.advanceTo(foleyCtx.currentTime + 5 / 60);
      assert(sfx.getDiagnostics().createdVoices > voicesAtMute, 'Voices must resume spawning after unmute');

      sfx.setVolume(1.0);
      sfx.bgm.stop();
      foleyCtx.flushAllSources();

      // 17c-bis. Low sampleRate (22050 Hz) Nyquist safety for Foley + Formant Announcer
      const lowSrFoleyCtx = createMockAudioContext(22050);
      const lowSrSynth = createDSPSynth({ audioContext: lowSrFoleyCtx });
      const lowSrFoley = new ArcadeFoley(lowSrSynth);
      lowSrFoley.thermobaricBoom();
      lowSrFoley.freezeShatter();
      lowSrFoley.deflect();
      lowSrFoley.announce('WARNING! GIANT ALIEN BOSS APPROACHING!', 0.65, 1.02);
      lowSrFoleyCtx.flushAllSources();
      assert(lowSrSynth.getDiagnostics().activeVoices === 0, 'Low-SR foley voices did not dispose cleanly');

      // 17d. 320-second (5m 20s) combined AdaptiveBGM + rapid combat Foley & Announcer stress test
      const dt = 1 / 60;
      const stressTracks = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'boss', 'shop', 'title'];
      const stressCalls = [
        () => sfx.gatling(),
        () => sfx.spinTick(),
        () => sfx.swing(false),
        () => sfx.swing(true),
        () => sfx.hitMeat(false),
        () => sfx.hitMeat(true),
        () => sfx.deflect(),
        () => sfx.zap(),
        () => sfx.freezeShatter(),
        () => sfx.gasBurst(),
        () => sfx.mortarLaunch(),
        () => sfx.explosion(false),
        () => sfx.explosion(true),
        () => sfx.thermobaricBoom(),
        () => sfx.eatDurian(),
        () => sfx.coin(),
        () => sfx.jump(),
        () => sfx.alienShoot(),
        () => sfx.alienScream(),
        () => sfx.playerHurt(),
        () => sfx.pickup('RED PRAWN BLAST!'),
        () => sfx.overheat('SUPER JELAK FEVER!'),
        () => sfx.stageClearFanfare(),
        () => sfx.menuMove(),
        () => sfx.menuConfirm()
      ];
      const stressCues = [
        'MISSION 1, START!',
        'WARNING! GIANT ALIEN BOSS APPROACHING!',
        'SUPER DURIAN FEVER!',
        'IRON DURIAN!',
        'THANK YOU!',
        'MISSION COMPLETE!',
        'GAME OVER!'
      ];

      let combinedSeconds = 0;
      const ticksPerTrack = 40 * 60;
      for (let tIdx = 0; tIdx < stressTracks.length; tIdx++) {
        sfx.bgm.play(stressTracks[tIdx]);
        for (let f = 0; f < ticksPerTrack; f++) {
          const sec = f * dt;
          sfx.bgm.setAdaptiveState({
            combo: sec > 12 ? 22 : sec > 6 ? 10 : 0,
            overheat: sec >= 15 && sec < 23,
            bossPhase: stressTracks[tIdx] === 'boss' && sec > 20 ? 3 : sec > 18 ? 2 : 0,
            paused: sec >= 28 && sec < 30,
            criticalHp: sec >= 33 && sec < 36
          });

          if (f === 1200) {
            assert(sfx.toggleMute() === true, 'Stress mute toggle failed');
          } else if (f === 1320) {
            assert(sfx.toggleMute() === false, 'Stress unmute toggle failed');
          }

          sfx.bgm.update(dt);
          if (f % 5 === 0) {
            stressCalls[(f / 5 + tIdx) % stressCalls.length]();
          }
          if (f % 180 === 45) {
            sfx.announce(stressCues[(Math.floor(f / 180) + tIdx) % stressCues.length]);
          }

          foleyCtx.advanceTo(foleyCtx.currentTime + dt);
          combinedSeconds += dt;

          const curDiag = sfx.getDiagnostics();
          assert(
            curDiag.activeVoices <= MAX_ACTIVE_VOICES,
            `Combined BGM+SFX exceeded voice ceiling at ${combinedSeconds.toFixed(2)}s: ${curDiag.activeVoices}`
          );
        }
      }

      if (sfx.muted) sfx.toggleMute();
      sfx.bgm.stop();
      foleyCtx.flushAllSources();

      const finalDiag = sfx.getDiagnostics();
      assert(combinedSeconds >= 300, `Expected >= 300s combined stress test, got ${combinedSeconds}`);
      assert(finalDiag.activeVoices === 0, `Expected activeVoices === 0 after stress flush, got ${finalDiag.activeVoices}`);
      assert(
        finalDiag.bufferAllocations === 4 && foleyCtx.bufferCreateCalls === 4,
        `Buffer leak in combined stress test: diag=${finalDiag.bufferAllocations}, ctx=${foleyCtx.bufferCreateCalls}`
      );
      assert(
        finalDiag.createdVoices === finalDiag.disposedVoices && finalDiag.createdVoices > 12000,
        `Voice disposal mismatch in combined stress test: created=${finalDiag.createdVoices}, disposed=${finalDiag.disposedVoices}`
      );
      const allFoleyNodes = foleyCtx.createdNodes.slice(permanentBusNodes);
      const leakedFoleyNode = allFoleyNodes.find((n) => !n.disconnected);
      assert(!leakedFoleyNode, `Found undisconnected audio node after 320s combined stress: ${leakedFoleyNode?.kind}`);
      assert(speechAccessCount === 0, `Detected forbidden speechSynthesis access (${speechAccessCount})`);

      combinedStressSummary = {
        seconds: Math.round(combinedSeconds),
        voices: finalDiag.createdVoices,
        cues: finalDiag.cuesTriggered,
        announcements: finalDiag.announcementsTriggered,
        peakVoices: finalDiag.peakVoices,
        buffers: finalDiag.bufferAllocations
      };
    } finally {
      sfx.bgm.stop();
      sfx.ctx = savedFoleyCtx;
      sfx.synth = savedFoleySynth;
      sfx.bgm.synth = savedFoleySynth;
      sfx.foley = new ArcadeFoley(savedFoleySynth, () => sfx.init());
      sfx.muted = savedFoleyMuted;
      sfx.volume = savedFoleyVol;
      globalThis.window.AudioContext = prevWinAudioCtx;
      if (prevSpeechDesc) {
        Object.defineProperty(globalThis.window, 'speechSynthesis', prevSpeechDesc);
      } else {
        delete globalThis.window.speechSynthesis;
      }
      if (prevUtteranceDesc) {
        Object.defineProperty(globalThis.window, 'SpeechSynthesisUtterance', prevUtteranceDesc);
      } else {
        delete globalThis.window.SpeechSynthesisUtterance;
      }
    }
  }

  // 18. Milestone 5.1: Director Camera, Comic-Slash Boss Intros, Breakable Boss Parts, Telegraphs & Slow-Mo Finishers
  {
    // 18a. Director Camera look-ahead + unzoomed HUD vs zoomed scene transform
    api.setSeed(2026);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(600);
    api.setInputState({ keys: { KeyD: true } });
    api.stepFrames(24);
    api.clearInputState();
    const camFacingRight = G.camX;
    api.setInputState({ keys: { KeyA: true } });
    api.stepFrames(2);
    api.clearInputState();
    api.stepFrames(20);
    const camFacingLeft = G.camX;
    assert(
      camFacingLeft < camFacingRight,
      `Expected camera look-ahead shift when facing left vs right (${camFacingLeft} < ${camFacingRight})`
    );

    const makeSpyCtx = () => {
      const scales = [];
      const base = makeMockCanvas(1024, 576).getContext('2d');
      return {
        ...base,
        canvas: { width: 1024, height: 576 },
        scales,
        scale(sx, sy) {
          scales.push([sx, sy]);
        }
      };
    };
    G.cameraZoom = 1.24;
    G.cameraFocusX = 340;
    G.cameraFocusY = 120;
    const sceneSpy = makeSpyCtx();
    const uiSpy = makeSpyCtx();
    renderScene(sceneSpy, 1024, 576);
    renderUI(uiSpy, 1024, 576);
    assert(
      sceneSpy.scales.some(([sx, sy]) => Math.abs(sx - 1.24) < 1e-4 && Math.abs(sy - 1.24) < 1e-4),
      `Expected renderScene to apply G.cameraZoom (1.24), got scales=${JSON.stringify(sceneSpy.scales)}`
    );
    assert(
      uiSpy.scales.every(([sx, sy]) => Math.abs(sx - 2) < 1e-4 && Math.abs(sy - 2) < 1e-4),
      `Expected renderUI to remain unzoomed at 2x display scale, got scales=${JSON.stringify(uiSpy.scales)}`
    );

    // 18b. Comic-Slash Boss Intro lifecycle across all 5 bosses, Endless, and Boss Rush
    for (let m = 0; m < 5; m++) {
      const introStart = api.jumpToBoss(m, 'ah_keong', 1);
      assert(
        introStart.bossIntro &&
          introStart.bossIntro.bossType === bossTypes[m] &&
          introStart.bossIntro.maxTimer === 2.0 &&
          introStart.bossIntro.timer > 1.5,
        `Mission ${m + 1} bossIntro not initialized properly: ${JSON.stringify(introStart.bossIntro)}`
      );
      api.stepFrames(24);
      const introPeak = api.getSnapshot();
      assert(introPeak.letterbox > 0.6, `Expected letterbox > 0.6 during bossIntro, got ${introPeak.letterbox}`);
      assert(introPeak.cameraZoom > 1.05, `Expected cameraZoom > 1.05 during bossIntro, got ${introPeak.cameraZoom}`);

      api.stepFrames(110);
      const introDone = api.getSnapshot();
      assert(introDone.bossIntro === null, `Mission ${m + 1} bossIntro did not finish after 2.0s`);
      assert(introDone.cameraZoom < 1.05 && introDone.letterbox < 0.2, 'Expected cameraZoom/letterbox to ease back after intro');
    }

    api.startEndless(5);
    api.stepFrames(4);
    assert(api.getSnapshot().bossIntro !== null, 'Expected Endless Wave 5 boss spawn to trigger bossIntro');

    api.startBossRush(2);
    api.stepFrames(4);
    assert(
      api.getSnapshot().bossIntro?.bossType === 'boss_wafer',
      'Expected Boss Rush stage 3 to trigger bossIntro for boss_wafer'
    );

    // 18c. Breakable sub-components on all 5 bosses + part-break rewards + boss weakening effects
    for (let m = 0; m < 5; m++) {
      api.setSeed(700 + m);
      api.jumpToBoss(m, 'ah_keong', 2);
      const b = G.bossRef;
      assert(b && Array.isArray(b.parts) && b.parts.length >= 1, `Boss ${bossTypes[m]} missing breakable parts`);

      const firstPart = b.parts[0];
      assert(
        firstPart.hp === firstPart.maxHp && firstPart.broken === false,
        `Boss ${bossTypes[m]} part ${firstPart.id} invalid initial state`
      );
      const coinsBefore = G.coins;
      const pickupsBefore = G.pickups.length;
      G.popups.length = 0;

      let safety = 0;
      while (!firstPart.broken && safety++ < 25) {
        G.friendlyProjectiles.push({
          x: b.x + firstPart.ox - 2,
          y: b.y + firstPart.oy,
          vx: 180,
          vy: 0,
          r: 5,
          dmg: 45,
          color: '#fde047',
          life: 0.4
        });
        api.stepFrames(1);
      }
      assert(firstPart.broken === true && firstPart.hp === 0, `Boss ${bossTypes[m]} part ${firstPart.id} failed to break`);
      assert(G.coins > coinsBefore, `Boss ${bossTypes[m]} part break did not award bonus coins`);
      assert(G.pickups.length > pickupsBefore, `Boss ${bossTypes[m]} part break did not spawn pickup drop`);
      assert(
        G.popups.some((pp) => pp.text.includes('PART BREAK!')),
        `Boss ${bossTypes[m]} part break missing PART BREAK! popup`
      );
      assert(G.chromaPulse > 0, `Boss ${bossTypes[m]} part break did not trigger chromaPulse`);
    }

    // Specific boss part-break mechanics verification:
    // (1) Kraken: breaking both cannons weakens spread volley bullet count
    api.setSeed(801);
    api.jumpToBoss(0, 'ah_keong', 2);
    const kraken = G.bossRef;
    kraken.hp = kraken.maxHp;
    kraken.telegraph = null;
    kraken.attackSeq = 0;
    kraken.shootTimer = 0;
    for (let f = 0; f < 70 && G.bullets.length === 0; f++) api.stepFrames(1);
    const intactKrakenBullets = G.bullets.length;
    G.bullets.length = 0;
    for (const pt of kraken.parts) {
      damageEnemy(kraken, 220, 1, false, { hitX: kraken.x + pt.ox, hitY: kraken.y + pt.oy, hitRadius: 10 });
    }
    assert(kraken.hp > 0 && kraken.parts.every((p) => p.broken), 'Expected all Kraken cannons broken while Kraken alive');
    kraken.telegraph = null;
    kraken.attackSeq = 0;
    kraken.shootTimer = 0;
    for (let f = 0; f < 70 && G.bullets.length === 0; f++) api.stepFrames(1);
    const brokenKrakenBullets = G.bullets.length;
    assert(
      brokenKrakenBullets >= 1 && brokenKrakenBullets < intactKrakenBullets,
      `Expected Kraken broken cannons to weaken spread volley (1 <= ${brokenKrakenBullets} < ${intactKrakenBullets})`
    );

    // (2) Naga: breaking jade_horn interrupts active telegraph
    api.setSeed(802);
    api.jumpToBoss(1, 'ah_keong', 2);
    const naga = G.bossRef;
    naga.hp = naga.maxHp;
    naga.shootTimer = 0;
    for (let f = 0; f < 10 && !naga.telegraph; f++) api.stepFrames(1);
    assert(naga.telegraph !== null, 'Expected Naga to enter telegraph state');
    const horn = naga.parts[0];
    damageEnemy(naga, 320, 1, false, { hitX: naga.x + horn.ox, hitY: naga.y + horn.oy, hitRadius: 10 });
    assert(naga.hp > 0 && horn.broken === true && naga.telegraph === null, 'Expected breaking Naga jade_horn to interrupt telegraph');

    // (3) Wafer: breaking pods shrinks beamCount
    api.setSeed(803);
    api.jumpToBoss(2, 'ah_keong', 2);
    const wafer = G.bossRef;
    wafer.hp = wafer.maxHp;
    wafer.attackSeq = 0;
    wafer.shootTimer = 0;
    for (let f = 0; f < 10 && !wafer.telegraph; f++) api.stepFrames(1);
    const intactBeams = wafer.telegraph?.beamCount || 0;
    assert(intactBeams === 3, `Expected Wafer 3 laser beams with intact pods, got ${intactBeams}`);
    for (const pt of wafer.parts) {
      damageEnemy(wafer, 260, 1, false, { hitX: wafer.x + pt.ox, hitY: wafer.y + pt.oy, hitRadius: 10 });
    }
    assert(wafer.hp > 0 && wafer.parts.every((p) => p.broken), 'Expected all Wafer pods broken while Wafer alive');
    wafer.telegraph = null;
    wafer.attackSeq = 0;
    wafer.shootTimer = 0;
    for (let f = 0; f < 10 && !wafer.telegraph; f++) api.stepFrames(1);
    const brokenBeams = wafer.telegraph?.beamCount || 0;
    assert(brokenBeams === 1, `Expected Wafer 1 laser beam after breaking pods, got ${brokenBeams}`);

    // (4) Leviathan: breaking mortar_deck disables mortar volleys
    api.setSeed(804);
    api.jumpToBoss(3, 'ah_keong', 2);
    const lev = G.bossRef;
    lev.hp = lev.maxHp;
    const mortarDeck = lev.parts[0];
    damageEnemy(lev, 360, 1, false, { hitX: lev.x + mortarDeck.ox, hitY: lev.y + mortarDeck.oy, hitRadius: 12 });
    assert(lev.hp > 0 && mortarDeck.broken === true, 'Expected Leviathan mortar_deck broken');
    G.enemyMortars.length = 0;
    for (let f = 0; f < 130; f++) {
      api.stepFrames(1);
      assert(lev.telegraph?.kind !== 'mortar_reticle', 'Leviathan must not telegraph mortar_reticle after mortar_deck breaks');
    }
    assert(G.enemyMortars.length === 0, `Expected 0 enemy mortars after mortar_deck break, got ${G.enemyMortars.length}`);

    // (5) Emperor Zorgon: breaking both pauldrons exposes weak core (+25% damage taken)
    api.setSeed(805);
    api.jumpToBoss(4, 'ah_keong', 2);
    const emp = G.bossRef;
    emp.hp = emp.maxHp;
    const hpBefore = emp.hp;
    damageEnemy(emp, 40, 1, true);
    const intactDmgTaken = hpBefore - emp.hp;
    assert(intactDmgTaken === 40, `Expected 40 base damage on Emperor before part break, got ${intactDmgTaken}`);
    for (const pt of emp.parts) {
      damageEnemy(emp, 320, 1, false, { hitX: emp.x + pt.ox, hitY: emp.y + pt.oy, hitRadius: 10 });
    }
    assert(emp.hp > 0 && emp.coreExposed === true, 'Expected Emperor coreExposed === true after breaking both pauldrons');
    const hpBeforeExposed = emp.hp;
    damageEnemy(emp, 40, 1, true);
    const exposedDmgTaken = hpBeforeExposed - emp.hp;
    assert(exposedDmgTaken === 50, `Expected +25% damage (50) on exposed Emperor core, got ${exposedDmgTaken}`);

    // 18d. Distinct telegraphs (laser_sweep, dive_lane, mortar_reticle) generated before heavy attacks
    const seenTelegraphs = new Set();
    for (let m = 0; m < 5; m++) {
      api.setSeed(900 + m);
      api.jumpToBoss(m, 'ah_keong', 2);
      const b = G.bossRef;
      for (let f = 0; f < 160 && b && b.hp > 0; f++) {
        api.stepFrames(1);
        if (b.telegraph) {
          assert(
            typeof b.telegraph.kind === 'string' &&
              b.telegraph.timer > 0 &&
              b.telegraph.maxTimer >= b.telegraph.timer &&
              Number.isFinite(b.telegraph.x1) &&
              Number.isFinite(b.telegraph.x2),
            `Invalid telegraph object on ${b.type}: ${JSON.stringify(b.telegraph)}`
          );
          seenTelegraphs.add(b.telegraph.kind);
        }
      }
    }
    for (const expectedKind of ['laser_sweep', 'dive_lane', 'mortar_reticle']) {
      assert(seenTelegraphs.has(expectedKind), `Expected telegraph kind ${expectedKind} across boss encounters`);
    }

    // 18e. Slow-Mo Finisher -> Victory (Mission 5) & Boss Rush Shop transitions with clean timeScale === 1
    api.setSeed(999);
    api.jumpToBoss(4, 'ah_keong', 2);
    G.bossRef.hp = 1;
    damageEnemy(G.bossRef, 50, 1, true);
    assert(G.bossFinisher !== null && G.timeScale < 0.5, 'Expected Final Boss kill to enter slow-mo finisher');
    api.stepFrames(15);
    assert(G.cameraZoom > 1.05 && G.bossFinisher.explosionTick >= 1, 'Expected zoomed staggered explosions during finisher');
    for (let f = 0; f < 130 && G.state === 'playing'; f++) {
      api.stepFrames(1);
    }
    assert(G.state === 'victory', `Expected Mission 5 finisher to transition to victory, got ${G.state}`);
    assert(G.timeScale === 1 && G.bossFinisher === null, 'Expected clean timeScale === 1 after Mission 5 finisher');

    api.startBossRush(0);
    api.stepFrames(4);
    G.bossIntro = null;
    G.bossRef.hp = 1;
    damageEnemy(G.bossRef, 50, 1, true);
    for (let f = 0; f < 130 && G.state === 'playing'; f++) {
      api.stepFrames(1);
    }
    assert(G.state === 'shop', `Expected Boss Rush stage 1 finisher to transition to shop, got ${G.state}`);
    assert(G.timeScale === 1 && G.bossFinisher === null, 'Expected clean timeScale === 1 after Boss Rush finisher');
  }

  // 19. M5.2 Game-Feel Polish: Coyote Time (100ms), Jump Buffer (120ms), Parry Freeze/Sparks, Enemy Hit-Stun & M1 Cues
  {
    // 19a. 100ms coyote jump succeeds 5 frames (~83ms) after stepping off a platform and fails after 8 frames (~133ms)
    api.setSeed(3201);
    api.loadMission(0, 'ah_keong');
    G.hero.x = 350.5;
    G.hero.y = 178;
    G.hero.vy = 0;
    G.hero.onGround = true;
    G.hero.jumpsLeft = G.hero.maxJumps;
    api.stepFrames(1);
    assert(G.hero.onGround === true && G.hero.coyoteTimer >= 0.095, 'Hero must prime 100ms coyoteTimer on platform');

    api.setInputState({ keys: { KeyD: true } });
    api.stepFrames(1);
    api.clearInputState();
    assert(G.hero.onGround === false, 'Hero should leave platform after stepping past edge');
    api.stepFrames(4);
    assert(
      G.hero.onGround === false && G.hero.coyoteTimer > 0,
      `Expected active coyoteTimer 5 frames (~83ms) after leaving platform, got ${G.hero.coyoteTimer}`
    );
    tapKey('KeyK', 1);
    assert(
      G.hero.vy < -200 && G.hero.coyoteTimer === 0,
      `Expected coyote jump to succeed at ~83ms and consume coyoteTimer, got vy=${G.hero.vy}, coyote=${G.hero.coyoteTimer}`
    );

    api.loadMission(0, 'ah_keong');
    G.hero.x = 350.5;
    G.hero.y = 178;
    G.hero.vy = 0;
    G.hero.onGround = true;
    G.hero.jumpsLeft = G.hero.maxJumps;
    api.stepFrames(1);
    api.setInputState({ keys: { KeyD: true } });
    api.stepFrames(1);
    api.clearInputState();
    api.stepFrames(7);
    assert(
      G.hero.onGround === false && G.hero.coyoteTimer === 0,
      `Expected coyoteTimer expired 8 frames (~133ms) after leaving platform, got ${G.hero.coyoteTimer}`
    );
    const vyBeforeLateJump = G.hero.vy;
    tapKey('KeyK');
    assert(
      G.hero.vy > 0 && G.hero.vy > vyBeforeLateJump,
      `Expected jump after 8 frames (~133ms) to fail for Ah Keong, got vy=${G.hero.vy}`
    );

    // 19b. 120ms buffered jump triggers automatically on landing when jump was tapped 5 frames before touchdown
    api.setSeed(3202);
    api.loadMission(0, 'ah_keong');
    G.hero.x = 120;
    G.hero.y = GROUND_Y - 16;
    G.hero.vy = 180;
    G.hero.onGround = false;
    G.hero.jumpsLeft = 0;
    G.hero.coyoteTimer = 0;
    G.hero.jumpBuffer.coyoteTimer = 0;
    tapKey('KeyK', 3);
    assert(
      G.hero.onGround === false && G.hero.jumpBufferTimer > 0,
      `Expected jump buffer active midair before touchdown, got timer=${G.hero.jumpBufferTimer}`
    );
    api.stepFrames(1);
    assert(
      G.hero.vy < -200 && G.hero.jumpBufferTimer === 0,
      `Expected 120ms buffered jump to trigger automatically on touchdown, got vy=${G.hero.vy}, timer=${G.hero.jumpBufferTimer}`
    );
    api.stepFrames(1);
    assert(G.hero.y < GROUND_Y && G.hero.vy < -200, 'Expected hero to rise cleanly after buffered landing jump');

    // Preserve Anand's double jump cleanly
    api.loadMission(0, 'anand');
    tapKey('KeyK', 4);
    assert(G.hero.vy < 0 && G.hero.jumpsLeft === 1, 'Expected Anand ground jump to keep 1 air jump left');
    tapKey('KeyK', 1);
    assert(G.hero.vy < -200 && G.hero.jumpsLeft === 0, 'Expected Anand double jump to execute cleanly');

    // 19c. Parry freeze-frame (hitstop >= 0.05) + golden directional parry flash & spark cone
    api.setSeed(3203);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    G.bullets.push({
      x: 218,
      y: GROUND_Y - 24,
      vx: -120,
      vy: 0,
      r: 4,
      dmg: 12,
      color: '#ff006e',
      fromEnemy: true
    });
    api.setInputState({ justPressed: { KeyJ: true } });
    let parryObserved = false;
    for (let f = 0; f < 10; f++) {
      api.stepFrames(1);
      api.clearInputState();
      if (G.bullets.some((b) => b.deflected)) {
        parryObserved = true;
        assert(G.hitstop >= 0.05, `Expected parry freeze-frame hitstop >= 0.05, got ${G.hitstop}`);
        assert(G.parryFlashes.length >= 1, 'Expected spawnParryFlash to push golden parry flash');
        assert(G.chromaPulse >= 0.4, `Expected parry chromaPulse >= 0.4, got ${G.chromaPulse}`);
        assert(
          G.particles.some((pt) => pt.color === '#ffd166' || pt.color === '#ffffff' || pt.color === '#fef08a'),
          'Expected golden/white spark burst particles on parry'
        );
        break;
      }
    }
    assert(parryObserved, 'Expected Durian Flail swing to deflect incoming enemy bullet');
    api.stepFrames(24);
    assert(G.hitstop === 0 && G.parryFlashes.length === 0, 'Expected parry hitstop and flashes to clear cleanly');

    // 19d. Enemy hitStun > 0, knockback arc (knockVx !== 0), boss stun immunity & Mission 1 diegetic cues
    api.setSeed(3204);
    api.loadMission(0, 'ah_keong');
    assert(
      G.m1Cues && G.m1Cues.moveAlpha === 1 && G.m1Cues.swingAlpha === 1 && G.m1Cues.mountAlpha === 1,
      'Expected Mission 1 diegetic cues initialized with full opacity'
    );
    api.setHeroX(335);
    api.stepFrames(2);
    const grunt = G.enemies.find((e) => e.type === 'mars_grunt');
    assert(grunt, 'Expected Mars Grunt in Mission 1 Wave 1');
    api.setHeroX(grunt.x - 32);
    let shootTimerOnStun = 0;
    api.setInputState({ justPressed: { KeyJ: true } });
    let hitObserved = false;
    for (let f = 0; f < 12; f++) {
      api.stepFrames(1);
      api.clearInputState();
      if (grunt.hitStun > 0) {
        hitObserved = true;
        shootTimerOnStun = grunt.shootTimer;
        assert(grunt.knockVx !== 0, `Expected Mars Grunt knockVx !== 0 on hit, got ${grunt.knockVx}`);
        assert(grunt.knockVy < 0, `Expected Mars Grunt knockback arc knockVy < 0, got ${grunt.knockVy}`);
        break;
      }
    }
    assert(hitObserved, 'Expected flail hit on Mars Grunt to set e.hitStun > 0');
    api.stepFrames(2);
    assert(grunt.y < GROUND_Y, `Expected Mars Grunt airborne in knockback arc, got y=${grunt.y}`);
    assert(grunt.shootTimer === shootTimerOnStun, 'Expected enemy shootTimer paused during hitStun');
    api.stepFrames(24);
    assert(grunt.hitStun === 0 && grunt.y === GROUND_Y, 'Expected Mars Grunt to recover to GROUND_Y after hitStun');

    // Bosses stay immune to hit-stun
    api.jumpToBoss(0, 'ah_keong', 1);
    damageEnemy(G.bossRef, 30, 1, false);
    assert(G.bossRef.hitStun === 0 && G.bossRef.knockVx === 0, 'Expected Boss to remain immune to hitStun');

    // Mission 1 diegetic cues react to move/swing/mount & renderScene draws cleanly
    api.loadMission(0, 'ah_keong');
    const mockCtx = makeMockCanvas(1024, 576).getContext('2d');
    renderScene(mockCtx, 1024, 576);
    api.setInputState({ keys: { KeyD: true }, justPressed: { KeyJ: true } });
    api.stepFrames(3);
    api.clearInputState();
    assert(G.m1Cues.movedRight === true && G.m1Cues.swung === true, 'Expected M1 move & swing cues to mark completed');
    assert(G.m1Cues.moveAlpha < 1 && G.m1Cues.swingAlpha < 1, 'Expected M1 move & swing cues to fade out');
    renderScene(mockCtx, 1024, 576);
  }

  // 20. M5.3 Transformative Build-Breaking Roguelite Perks & Kopitiam Synergies
  {
    const expectedPerkIds = [
      'long_chain',
      'thermobaric_master',
      'triple_deflect',
      'thorny_shrapnel',
      'thunder_coil',
      'frost_heart',
      'jelak_gourmet',
      'nyonya_shield',
      'kopi_rush',
      'uncle_connections',
      'slug_mechanic',
      'vampire_pulp',
      'orbit_satellites',
      'gravity_vortex'
    ];
    for (const id of expectedPerkIds) {
      assert(RUN_PERKS.some((p) => p.id === id), `Missing expected RUN_PERKS id: ${id}`);
    }
    assert(PERK_SYNERGIES.length >= 4, `Expected >= 4 named synergies, got ${PERK_SYNERGIES.length}`);
    assert(api.grantPerk('nonexistent_perk_id') === null, 'Unknown perk id must return null');

    const clearStageEnemies = () => {
      for (const w of G.waves) w.spawned = true;
      G.enemies.length = 0;
    };

    // 20a. Dual-Orbiting Durian Satellites (orbit_satellites)
    api.setSeed(4001);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(140);
    const orbitGrant = api.grantPerk('orbit_satellites');
    assert(orbitGrant && orbitGrant.ok && G.orbitals.length === 2, 'Expected orbit_satellites to spawn 2 orbitals');
    const orb0Start = { x: G.orbitals[0].x, y: G.orbitals[0].y };
    api.stepFrames(10);
    assert(
      Math.hypot(G.orbitals[0].x - orb0Start.x, G.orbitals[0].y - orb0Start.y) > 4,
      'Expected orbitals to continuously orbit around hero'
    );
    clearStageEnemies();
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 34, y: GROUND_Y });
    const orbEnemy = G.enemies[0];
    const orbEnemyInitHp = orbEnemy.hp;
    G.bullets.push({
      x: G.orbitals[0].x,
      y: G.orbitals[0].y,
      vx: 0,
      vy: 0,
      r: 4,
      dmg: 12,
      color: '#ff006e',
      fromEnemy: true
    });
    api.stepFrames(18);
    assert(orbEnemy.hp < orbEnemyInitHp, 'Expected orbiting durian satellites to deal contact damage to nearby enemy');
    assert(G.bullets.length === 0, 'Expected orbiting durian satellite to smash enemy bullet on contact');

    // 20b. High-Voltage Durian Pylon Tethers (thunder_coil)
    api.setSeed(4002);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    api.grantPerk('thunder_coil');
    clearStageEnemies();

    api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyS: true } });
    api.stepFrames(13);
    api.clearInputState();
    assert(G.pylons.length === 1, `Expected 1st slam to plant 1 pylon, got ${G.pylons.length}`);

    api.setHeroX(260);
    api.stepFrames(2);
    api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyS: true } });
    api.stepFrames(13);
    api.clearInputState();
    assert(G.pylons.length >= 2, `Expected 2nd slam to plant >= 2 pylons, got ${G.pylons.length}`);

    const pySorted = [...G.pylons].sort((a, b) => a.x - b.x);
    const tetherMidX = (pySorted[0].x + pySorted[1].x) * 0.5;
    spawnEnemy({ type: 'crab_mech', x: tetherMidX, y: GROUND_Y });
    const tetherVictim = G.enemies[G.enemies.length - 1];
    const tetherVictimHp0 = tetherVictim.hp;
    api.stepFrames(18);
    assert(
      tetherVictim.hp < tetherVictimHp0,
      `Expected pylon lightning tether to damage enemy between pylons (${tetherVictim.hp} < ${tetherVictimHp0})`
    );
    assert(tetherVictim.stunTimer > 0, 'Expected pylon lightning tether to stun enemy');

    for (const px of [330, 410]) {
      api.setHeroX(px);
      api.stepFrames(2);
      api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
      api.stepFrames(1);
      api.setInputState({ keys: { KeyS: true } });
      api.stepFrames(13);
      api.clearInputState();
    }
    assert(G.pylons.length === 3, `Expected active pylons capped at 3 per player, got ${G.pylons.length}`);

    // 20c. Gravity-Vortex Windmill Spin (gravity_vortex)
    api.setSeed(4003);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    api.grantPerk('gravity_vortex');
    clearStageEnemies();
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 108, y: GROUND_Y });
    const vEnemy = G.enemies[0];
    const vBullet = {
      x: G.hero.x + 112,
      y: GROUND_Y - 24,
      vx: -6,
      vy: 0,
      r: 4,
      dmg: 12,
      color: '#ff006e',
      fromEnemy: true
    };
    G.bullets.push(vBullet);
    const enemyDist0 = Math.abs(vEnemy.x - G.hero.x);
    const bulletDist0 = Math.hypot(vBullet.x - G.hero.x, vBullet.y - (G.hero.y - 22));

    api.setInputState({ keys: { KeyJ: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyJ: true } });
    api.stepFrames(22);
    assert(G.vortexFields.some((vf) => vf.active), 'Expected active vortex field during sustained spin');
    const enemyDist1 = Math.abs(vEnemy.x - G.hero.x);
    const bulletDist1 = G.bullets.includes(vBullet)
      ? Math.hypot(vBullet.x - G.hero.x, vBullet.y - (G.hero.y - 22))
      : 0;
    assert(
      enemyDist1 < enemyDist0 - 20,
      `Expected gravity_vortex spin to pull enemy inward (${enemyDist0} -> ${enemyDist1})`
    );
    assert(
      bulletDist1 < bulletDist0 - 20,
      `Expected gravity_vortex spin to pull bullet inward (${bulletDist0} -> ${bulletDist1})`
    );

    const enemyHpBeforeRelease = vEnemy.hp;
    api.clearInputState();
    api.stepFrames(2);
    assert(
      G.vortexFields.some((vf) => vf.blast),
      'Expected gravity_vortex release to emit radial vortex implosion blast'
    );
    assert(
      vEnemy.hp < enemyHpBeforeRelease,
      'Expected gravity_vortex implosion blast to damage nearby enemy'
    );

    // 20d. Piercing Wok-Parry Laser Beam (triple_deflect)
    api.setSeed(4004);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    api.grantPerk('triple_deflect');
    clearStageEnemies();
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 150, y: GROUND_Y });
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 310, y: GROUND_Y });
    const lineE1 = G.enemies[0];
    const lineE2 = G.enemies[1];
    const lineHp1 = lineE1.hp;
    const lineHp2 = lineE2.hp;

    G.bullets.push({
      x: G.hero.x + 68,
      y: GROUND_Y - 24,
      vx: -120,
      vy: 0,
      r: 4,
      dmg: 12,
      color: '#ff006e',
      fromEnemy: true
    });
    api.setInputState({ justPressed: { KeyJ: true } });
    let beamFired = false;
    for (let f = 0; f < 10; f++) {
      api.stepFrames(1);
      api.clearInputState();
      if (G.parryBeams.length >= 1) {
        beamFired = true;
        break;
      }
    }
    assert(beamFired, 'Expected triple_deflect parry to spawn piercing G.parryBeams beam');
    assert(
      lineE1.hp < lineHp1 && lineE2.hp < lineHp2,
      `Expected piercing Wok-Parry beam to damage multiple enemies in line (${lineE1.hp}/${lineHp1}, ${lineE2.hp}/${lineHp2})`
    );
    assert(
      G.friendlyProjectiles.some((fp) => fp.homing),
      'Expected triple_deflect to also launch homing counter projectiles'
    );

    // 20e. Nuclear Eject Trishaw (slug_mechanic)
    api.setSeed(4005);
    api.jumpToVehicleCombat(0, 'ah_keong');
    api.grantPerk('slug_mechanic');
    assert(G.hero.vehicle.maxHp === Math.round(125 * 1.6), 'Expected slug_mechanic to boost vehicle maxHp +60%');
    clearStageEnemies();
    const distantX = G.hero.x + 255;
    spawnEnemy({ type: 'crab_mech', x: distantX, y: GROUND_Y });
    const nukeVictim = G.enemies[0];
    const nukeVictimHp0 = nukeVictim.hp;

    tapKey('KeyF');
    assert(G.hero.shield >= 35, `Expected nuclear eject to grant pilot Nyonya shield, got ${G.hero.shield}`);
    let peakNukeShockR = 0;
    for (let f = 0; f < 32; f++) {
      api.stepFrames(1);
      for (const sw of G.shockwaves) {
        if (sw.radial) peakNukeShockR = Math.max(peakNukeShockR, sw.maxR || 0);
      }
    }
    assert(peakNukeShockR >= 170, `Expected nuclear eject shockwave radius >= 170, got ${peakNukeShockR}`);
    assert(G.vehicles.length === 0, 'Expected ejected Trishaw to detonate and despawn');
    assert(
      nukeVictim.hp < nukeVictimHp0,
      `Expected nuclear blast to damage distant enemy (~152px from blast), hp=${nukeVictim.hp}/${nukeVictimHp0}`
    );

    // 20f. Bio-Fire Cascade (thermobaric_master)
    api.setSeed(4006);
    api.loadMission(0, 'ah_keong');
    api.grantPerk('thermobaric_master');
    api.setHeroX(355);
    api.stepFrames(2);
    tapKey('Digit3');
    api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyS: true } });
    api.stepFrames(14);
    api.clearInputState();

    tapKey('Digit4');
    api.setInputState({ keys: { KeyS: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyS: true } });
    let sawClusterBombs = false;
    for (let f = 0; f < 16; f++) {
      api.stepFrames(1);
      if (G.bombs.filter((b) => b.kind === 'ember_cluster').length >= 3) {
        sawClusterBombs = true;
      }
    }
    api.clearInputState();
    assert(sawClusterBombs, 'Expected thermobaric_master blast to scatter 3 ember_cluster bombs');
    api.stepFrames(45);
    assert(
      G.firePools.length >= 2,
      `Expected cluster ember bombs to create cascading fire pools (>= 2), got ${G.firePools.length}`
    );

    // 20g. Synergy Detection, Synergy Gameplay Triggers, Dynamic Lights & Shop UI Callouts
    const stormActive = getActiveSynergies(['gravity_vortex', 'thunder_coil']);
    assert(stormActive.some((s) => s.id === 'storm_vortex'), 'Expected STORM VORTEX active synergy');
    const stormChoice = getChoiceSynergies('gravity_vortex', [{ id: 'thunder_coil' }]);
    assert(stormChoice.some((s) => s.id === 'storm_vortex'), 'Expected getChoiceSynergies to detect STORM VORTEX');
    assert(
      getChoiceSynergies('triple_deflect', [{ id: 'orbit_satellites' }]).some((s) => s.id === 'solar_aegis'),
      'Expected getChoiceSynergies to detect SOLAR AEGIS'
    );
    assert(
      getChoiceSynergies('thermobaric_master', [{ id: 'slug_mechanic' }]).some((s) => s.id === 'nuclear_hawker'),
      'Expected getChoiceSynergies to detect NUCLEAR HAWKER'
    );
    assert(
      getChoiceSynergies('frost_heart', [{ id: 'orbit_satellites' }]).some((s) => s.id === 'cryo_orbit'),
      'Expected getChoiceSynergies to detect CRYO ORBIT'
    );

    // Synergy trigger check: STORM VORTEX triggers chain lightning on vortex release
    api.setSeed(4007);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    api.grantPerk('gravity_vortex');
    api.grantPerk('thunder_coil');
    clearStageEnemies();
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 80, y: GROUND_Y });
    api.setInputState({ keys: { KeyJ: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyJ: true } });
    api.stepFrames(22);
    api.clearInputState();
    api.stepFrames(1);
    assert(G.lightningArcs.length >= 1, 'Expected STORM VORTEX release to trigger chain lightning arcs');

    // Synergy trigger check: SOLAR AEGIS deflects bullet & fires golden homing counter bolt
    api.setSeed(4010);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    api.grantPerk('orbit_satellites');
    api.grantPerk('triple_deflect');
    clearStageEnemies();
    G.props.length = 0;
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 120, y: GROUND_Y });
    G.bullets.push({
      x: G.orbitals[0].x,
      y: G.orbitals[0].y,
      vx: 0,
      vy: 0,
      r: 4,
      dmg: 12,
      color: '#ff006e',
      fromEnemy: true
    });
    api.stepFrames(2);
    assert(
      G.bullets.some((b) => b.deflected) && G.friendlyProjectiles.some((fp) => fp.homing),
      'Expected SOLAR AEGIS orbital intercept to deflect bullet and launch homing counter bolt'
    );

    // Synergy trigger check: CRYO ORBIT freezes enemy on orbital contact
    api.setSeed(4008);
    api.loadMission(0, 'ah_keong');
    api.setHeroX(150);
    api.grantPerk('orbit_satellites');
    api.grantPerk('frost_heart');
    clearStageEnemies();
    spawnEnemy({ type: 'crab_mech', x: G.hero.x + 34, y: GROUND_Y });
    api.stepFrames(16);
    assert(G.enemies[0].freezeTimer > 0, 'Expected CRYO ORBIT synergy to freeze enemy on satellite contact');

    // Synergy trigger check: NUCLEAR HAWKER spawns 6 ember bombs + fire pool on eject
    api.setSeed(4009);
    api.jumpToVehicleCombat(0, 'ah_keong');
    api.grantPerk('slug_mechanic');
    api.grantPerk('thermobaric_master');
    clearStageEnemies();
    tapKey('KeyF');
    let hawkerEmbers = 0;
    for (let f = 0; f < 30; f++) {
      api.stepFrames(1);
      hawkerEmbers = Math.max(hawkerEmbers, G.bombs.filter((b) => b.kind === 'ember_cluster').length);
    }
    assert(hawkerEmbers >= 6, `Expected NUCLEAR HAWKER synergy to spawn 6 ember cluster bombs, got ${hawkerEmbers}`);
    assert(G.firePools.length >= 1, 'Expected NUCLEAR HAWKER synergy to leave fire pool on nuke');

    // Dynamic lights & rendering with all perk visuals active
    G.pylons.push({ ownerIndex: 0, x: G.camX + 160, y: GROUND_Y, life: 5, maxLife: 12, age: 1, zapCd: 0 });
    G.pylons.push({ ownerIndex: 0, x: G.camX + 260, y: GROUND_Y, life: 5, maxLife: 12, age: 1, zapCd: 0 });
    G.parryBeams.push({ x1: G.camX + 140, x2: G.camX + 510, y: GROUND_Y - 24, dir: 1, width: 18, life: 0.3, maxLife: 0.36 });
    G.vortexFields.push({ ownerIndex: 0, x: G.camX + 200, y: GROUND_Y - 22, radius: 110, charge: 0.7, active: true, blast: false });
    const perkLights = collectFrameLights(G);
    assertValidLightPack(perkLights, 'perks-all-active');
    const mockPerkSceneCtx = makeMockCanvas(1024, 576).getContext('2d');
    renderScene(mockPerkSceneCtx, 1024, 576);
    drawPerkEffects(mockPerkSceneCtx, G.time);

    // Kopitiam Shop render with active synergy header pill + draft synergy callout badge
    api.openShopPreview();
    api.grantPerk('thunder_coil');
    api.grantPerk('gravity_vortex');
    G.perkDraftChoices = [
      RUN_PERKS.find((p) => p.id === 'triple_deflect'),
      RUN_PERKS.find((p) => p.id === 'orbit_satellites'),
      RUN_PERKS.find((p) => p.id === 'frost_heart')
    ];
    const shopTextSpy = [];
    const baseShopCtx = makeMockCanvas(1024, 576).getContext('2d');
    const shopCtx = {
      ...baseShopCtx,
      canvas: { width: 1024, height: 576 },
      fillText(txt, x, y) {
        shopTextSpy.push(String(txt));
      }
    };
    renderUI(shopCtx, 1024, 576);
    assert(
      shopTextSpy.some((t) => t.includes('STORM VORTEX')),
      `Expected Kopitiam Shop header to render active STORM VORTEX pill, saw=${JSON.stringify(shopTextSpy)}`
    );
    assert(
      shopTextSpy.some((t) => t.includes('SYNERGY: VOLTAIC PARRY')),
      `Expected Kopitiam Shop draft card to render SYNERGY: VOLTAIC PARRY callout, saw=${JSON.stringify(shopTextSpy)}`
    );

    // Query param boot verification (?scene=mission1&perks=orbit_satellites,gravity_vortex&step=6)
    const prevLocation = globalThis.window.location;
    globalThis.window.location = { search: '?scene=mission1&perks=orbit_satellites,gravity_vortex&step=6' };
    const bootApplied = applyBootQueryParams(api, null, null);
    globalThis.window.location = prevLocation;
    const bootSnap = api.getSnapshot();
    assert(bootApplied === true, 'Expected applyBootQueryParams to apply ?scene&perks');
    assert(
      bootSnap.runPerks.includes('orbit_satellites') &&
        bootSnap.runPerks.includes('gravity_vortex') &&
        bootSnap.orbitals === 2,
      `Expected ?perks boot query to grant perks and sync orbitals: ${JSON.stringify(bootSnap)}`
    );
  }

  // 21. M6.1 Live Arcade AI Attract Mode (8s title idle trigger, 60s+ crash-free combat, clean key/click handoff)
  let attractSummary = null;
  {
    // 21a. Title idle timer resets on input and triggers Attract Mode at 8.0s (480 frames)
    api.setSeed(6101);
    const saveBeforeAttract = globalThis.localStorage.getItem('durian_slug_penang_save_v1');
    const titleStart = api.openTitlePreview();
    assert(
      titleStart.state === 'title' && titleStart.attractMode === false && titleStart.titleIdleTimer === 0,
      'Expected openTitlePreview to initialize idle timer at 0 with attractMode=false'
    );

    api.stepFrames(240);
    assert(
      G.state === 'title' && G.attractMode === false && G.titleIdleTimer >= 3.9 && G.titleIdleTimer < 4.1,
      `Expected titleIdleTimer ~4.0s at 240 frames, got ${G.titleIdleTimer}`
    );

    // Physical key tap on title resets idle timer
    globalThis.window.dispatchEvent('keydown', { code: 'KeyW', preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyW' });
    assert(
      G.state === 'title' && G.attractMode === false && G.titleIdleTimer === 0,
      `Expected physical key on title to reset titleIdleTimer to 0, got ${G.titleIdleTimer}`
    );

    api.stepFrames(479);
    assert(
      G.state === 'title' && G.attractMode === false,
      `Expected Attract Mode NOT to trigger before 8.0s (479 frames), state=${G.state}`
    );

    api.stepFrames(1);
    const autoSnap = api.getSnapshot();
    assert(
      autoSnap.state === 'playing' &&
        autoSnap.attractMode === true &&
        hasInputOverride() === true &&
        autoSnap.runPerks.includes('orbit_satellites') &&
        autoSnap.orbitals === 2,
      `Expected 8.0s title idle to launch Attract Mode showcase: ${JSON.stringify(autoSnap)}`
    );

    // 21b. ?scene=attract boot query param launches Attract Mode immediately
    const prevLoc = globalThis.window.location;
    globalThis.window.location = { search: '?scene=attract&step=4' };
    const attractBootApplied = applyBootQueryParams(api, null, null);
    globalThis.window.location = prevLoc;
    const attractBootSnap = api.getSnapshot();
    assert(attractBootApplied === true, 'Expected ?scene=attract boot query to apply');
    assert(
      attractBootSnap.state === 'playing' && attractBootSnap.attractMode === true && hasInputOverride() === true,
      `Expected ?scene=attract to start live Attract Mode: ${JSON.stringify(attractBootSnap)}`
    );

    // 21c. Verify Attract UI overlay renders DEMO PLAY — AI SHOWCASE and PRESS ANY KEY TO START
    const attractTextSpy = [];
    const baseAttractCtx = makeMockCanvas(1024, 576).getContext('2d');
    const attractUiCtx = {
      ...baseAttractCtx,
      canvas: { width: 1024, height: 576 },
      fillText(txt) {
        attractTextSpy.push(String(txt));
      }
    };
    renderUI(attractUiCtx, 1024, 576);
    assert(
      attractTextSpy.some((t) => t.includes('DEMO PLAY')),
      `Expected Attract Mode overlay to render DEMO PLAY pill, saw=${JSON.stringify(attractTextSpy)}`
    );
    assert(
      attractTextSpy.some((t) => t.includes('PRESS ANY KEY TO START')),
      `Expected Attract Mode overlay to render PRESS ANY KEY TO START banner, saw=${JSON.stringify(attractTextSpy)}`
    );

    // 21d. Continuous 60+ second (3,660 frames) Attract Mode simulation
    api.setSeed(6102);
    api.startAttractMode();
    const simStartMs = Date.now();
    let maxHeroX = G.hero.x;
    let maxScore = 0;
    let maxCombo = 0;
    let sawSwings = 0;
    let sawDeflect = 0;
    let sawVehicleMount = 0;
    let sawVehicleEject = 0;
    let sawThermobaric = 0;
    let sawHeal = 0;
    let prevSwingCount = G.hero.swingCount || 0;
    let prevEatAnim = 0;
    let wasMounted = false;
    let prevExplosions = new Set();

    for (let f = 0; f < 3660; f++) {
      api.stepFrames(1);
      assert(G.attractMode === true, `Attract Mode flag dropped unexpectedly at frame ${f}`);
      assert(G.state !== 'gameover', `Attract Mode must never enter gameover (frame ${f})`);
      assert(G.hero && Number.isFinite(G.hero.x) && Number.isFinite(G.hero.y) && Number.isFinite(G.hero.hp), `Non-finite hero state at frame ${f}`);
      assert(Number.isFinite(G.camX) && Number.isFinite(G.score), `Non-finite camera/score at frame ${f}`);
      for (const e of G.enemies) {
        assert(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.hp), `Non-finite enemy state at frame ${f}`);
      }
      for (const b of G.bullets) {
        assert(Number.isFinite(b.x) && Number.isFinite(b.y), `Non-finite bullet state at frame ${f}`);
        if (b.deflected) sawDeflect++;
      }

      if (G.hero.x > maxHeroX) maxHeroX = G.hero.x;
      if (G.score > maxScore) maxScore = G.score;
      if (G.combo > maxCombo) maxCombo = G.combo;

      const curSwing = G.hero.swingCount || 0;
      if (curSwing !== prevSwingCount) {
        if (curSwing > prevSwingCount) sawSwings += curSwing - prevSwingCount;
        prevSwingCount = curSwing;
      }
      if (G.hero.eatAnim > prevEatAnim + 0.1) {
        sawHeal++;
      }
      prevEatAnim = G.hero.eatAnim;

      if (G.hero.vehicle) {
        sawVehicleMount++;
        wasMounted = true;
      } else if (wasMounted) {
        sawVehicleEject++;
        wasMounted = false;
      }

      for (const ex of G.explosions) {
        if (ex.style === 'thermobaric' && !prevExplosions.has(ex)) {
          prevExplosions.add(ex);
          sawThermobaric++;
        }
      }
    }

    const runtimeMs = Date.now() - simStartMs;
    assert(maxHeroX > 900, `Expected Attract AI to advance hero across Mission 1, maxHeroX=${maxHeroX}`);
    assert(maxScore > 500, `Expected Attract AI to score combat kills, maxScore=${maxScore}`);
    assert(sawSwings >= 8, `Expected Attract AI to execute multiple flail swings, sawSwings=${sawSwings}`);
    assert(
      sawDeflect > 0 || sawThermobaric > 0 || sawVehicleMount > 0,
      `Expected Attract AI to showcase deflects/thermobaric/vehicles (deflect=${sawDeflect}, thermo=${sawThermobaric}, vehMount=${sawVehicleMount})`
    );
    assert(sawThermobaric > 0, `Expected Attract AI to ignite Thermobaric Blast, got ${sawThermobaric}`);
    assert(sawVehicleMount > 0 && sawVehicleEject > 0, `Expected Attract AI to mount and eject Trishaw Slug (mount=${sawVehicleMount}, eject=${sawVehicleEject})`);

    // Verify low-HP KeyL pulp heal & lethal damage gameover immunity in Attract Mode
    G.hero.vehicle = null;
    G.hero.hp = Math.max(1, Math.round(G.hero.maxHp * 0.4));
    const hpBeforeHeal = G.hero.hp;
    api.stepFrames(2);
    assert(
      G.hero.hp > hpBeforeHeal && G.hero.eatAnim > 0,
      `Expected Attract AI to eat durian pulp via KeyL below 55% HP (${hpBeforeHeal} -> ${G.hero.hp})`
    );
    G.hero.invuln = 0;
    G.hero.shield = 0;
    hurtPlayer(G.hero, 9999);
    assert(
      G.state === 'playing' && G.attractMode === true && G.hero.hp > 0,
      `Expected Attract Mode hurtPlayer never to enter gameover (state=${G.state}, hp=${G.hero.hp})`
    );

    // Verify snapshot JSON serializability
    const endAttractSnap = JSON.parse(JSON.stringify(api.getSnapshot()));
    assert(endAttractSnap.attractMode === true, 'Attract snapshot must retain attractMode=true');

    // 21e. Clean handoff: physical key press or click exits to title AND consumes wakeup event
    globalThis.window.dispatchEvent('keydown', { code: 'KeyJ', repeat: false, preventDefault() {} });
    const immediateHandoffSnap = api.getSnapshot();
    assert(
      immediateHandoffSnap.state === 'title' &&
        immediateHandoffSnap.attractMode === false &&
        immediateHandoffSnap.titleIdleTimer === 0 &&
        hasInputOverride() === false,
      `Expected KeyJ during Attract Mode to exit immediately to title: ${JSON.stringify(immediateHandoffSnap)}`
    );
    // OS auto-repeat while user holds wakeup key must not confirm title menu
    globalThis.window.dispatchEvent('keydown', { code: 'KeyJ', repeat: true, preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyJ' });
    const handoffSnap = api.getSnapshot();
    assert(
      handoffSnap.state === 'title' &&
        handoffSnap.attractMode === false &&
        hasInputOverride() === false,
      `Expected KeyJ wakeup event and repeat to be consumed without confirming menu: ${JSON.stringify(handoffSnap)}`
    );

    // Follow-up KeyJ on title cleanly enters hero select
    tapKey('KeyJ', 1);
    assert(api.getSnapshot().state === 'select', 'Expected subsequent KeyJ on title to enter select');

    // Canvas pointer click also exits Attract Mode cleanly without clicking menu item
    api.startAttractMode();
    assert(G.attractMode === true && G.state === 'playing', 'Expected restart of Attract Mode');
    mainGameCanvas.dispatchEvent('mousedown', { button: 0, preventDefault() {} });
    api.stepFrames(1);
    assert(
      G.state === 'title' && G.attractMode === false && hasInputOverride() === false,
      `Expected canvas pointer click to exit Attract Mode cleanly to title, got state=${G.state}`
    );

    // KeyV / KeyM / Escape during Attract Mode exit to title without cycling FX, muting, or pausing
    api.setFxPreset('FULL');
    const prevMuted = sfx.muted;
    api.startAttractMode();
    globalThis.window.dispatchEvent('keydown', { code: 'KeyV', repeat: false, preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyV' });
    assert(
      G.state === 'title' && G.attractMode === false && api.getRenderInfo().preset === 'FULL',
      `Expected KeyV during Attract Mode to exit cleanly without cycling FX preset (state=${G.state}, preset=${api.getRenderInfo().preset})`
    );

    api.startAttractMode();
    globalThis.window.dispatchEvent('keydown', { code: 'KeyM', repeat: false, preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyM' });
    assert(
      G.state === 'title' && G.attractMode === false && sfx.muted === prevMuted,
      `Expected KeyM during Attract Mode to exit cleanly without toggling mute (state=${G.state}, muted=${sfx.muted})`
    );

    api.startAttractMode();
    globalThis.window.dispatchEvent('keydown', { code: 'Escape', repeat: false, preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'Escape' });
    assert(
      G.state === 'title' && G.attractMode === false,
      `Expected Escape during Attract Mode to exit cleanly to title without pausing (state=${G.state})`
    );

    // Verify localStorage save data was not polluted by Attract Mode
    const saveAfterAttract = globalThis.localStorage.getItem('durian_slug_penang_save_v1');
    assert(
      saveAfterAttract === saveBeforeAttract,
      'Expected Attract Mode not to mutate localStorage save data'
    );

    attractSummary = {
      runtimeMs,
      maxHeroX: Math.round(maxHeroX),
      maxScore,
      maxCombo,
      sawSwings,
      sawDeflect,
      sawThermobaric,
      sawVehicleMount,
      sawVehicleEject,
      sawHeal
    };
  }

  // 22. M6.2 Arcade HUD Polish: 6 Reactive Portrait Moods, [F3] Perf Pill Toggle, Combo Meter & Cinema Letterbox Auto-Hide
  {
    const baseHero = () => ({
      heroId: 'ah_keong',
      hp: 100,
      maxHp: 100,
      shield: 0,
      heat: 25,
      hurtTimer: 0,
      invuln: 0,
      overheatTimer: 0,
      eatAnim: 0,
      vehicle: null,
      durianType: 'kampung',
      ammo: { kampung: Infinity, musang: 12, bio: 12, redprawn: 12, blackthorn: 8, bamboo: 8 },
      bioBombs: 4,
      pulpRations: 3
    });

    const baseGs = () => ({
      state: 'playing',
      mode: 'campaign',
      time: 1.5,
      score: 12345,
      coins: 88,
      revives: 1,
      combo: 0,
      comboTimer: 0,
      comboPop: 0,
      stageIndex: 0,
      endlessWave: 1,
      letterbox: 0,
      flail: { state: 'idle' },
      bossRef: null,
      bossIntro: null,
      pows: [],
      rescueTimer: 0,
      showPerfHud: true,
      fps: 60,
      renderBackend: 'WGL2',
      fxPreset: 'FULL',
      muted: false,
      save: { stars: 7 }
    });

    // 22a. Verify all 6 distinct reactive portrait moods from getHeroPortraitMood
    assert(getHeroPortraitMood(baseHero(), baseGs()) === 'normal', 'Expected normal portrait mood');

    const grinComboGs = { ...baseGs(), combo: 8 };
    assert(getHeroPortraitMood(baseHero(), grinComboGs) === 'grin', 'Expected grin mood at combo >= 8');

    const grinVehHero = { ...baseHero(), vehicle: { type: 'trishaw_slug', hp: 100, maxHp: 125, muzzleTimer: 0, mortarCd: 0 } };
    assert(getHeroPortraitMood(grinVehHero, baseGs()) === 'grin', 'Expected grin mood while riding vehicle');

    const grinRescueGs = { ...baseGs(), rescueTimer: 0.9 };
    assert(getHeroPortraitMood(baseHero(), grinRescueGs) === 'grin', 'Expected grin mood after POW rescue');

    const roarFlailGs = { ...baseGs(), flail: { state: 'spin' } };
    assert(getHeroPortraitMood(baseHero(), roarFlailGs) === 'roaring', 'Expected roaring mood on flail spin');

    const roarVehHero = { ...baseHero(), vehicle: { type: 'wok_mech', hp: 140, maxHp: 165, muzzleTimer: 0.05, mortarCd: 0 } };
    assert(getHeroPortraitMood(roarVehHero, baseGs()) === 'roaring', 'Expected roaring mood when firing vehicle turret');

    const roarBossGs = { ...baseGs(), bossRef: { hp: 400, maxHp: 1000 } };
    assert(getHeroPortraitMood(baseHero(), roarBossGs) === 'roaring', 'Expected roaring mood when Boss < 50% HP');

    const eatHero = { ...baseHero(), eatAnim: 0.35 };
    assert(getHeroPortraitMood(eatHero, roarBossGs) === 'eating', 'Expected eating mood over roaring');

    const overheatHero = { ...baseHero(), eatAnim: 0.35, overheatTimer: 6.0 };
    assert(getHeroPortraitMood(overheatHero, roarBossGs) === 'overheat', 'Expected overheat mood over eating');

    const hurtTimerHero = { ...baseHero(), overheatTimer: 6.0, hurtTimer: 0.2 };
    assert(getHeroPortraitMood(hurtTimerHero, roarBossGs) === 'hurt', 'Expected hurt mood over overheat via hurtTimer');

    const hurtInvulnHero = { ...baseHero(), invuln: 0.8 };
    assert(getHeroPortraitMood(hurtInvulnHero, baseGs()) === 'hurt', 'Expected hurt mood via invuln > 0.6');

    // 22b. Verify G.showPerfHud defaults to false and [F3] toggles false -> true -> false cleanly
    api.loadMission(0, 'ah_keong');
    assert(G.showPerfHud === false, 'Expected G.showPerfHud to default to false');
    tapKey('F3');
    assert(G.showPerfHud === true, 'Expected F3 to toggle G.showPerfHud to true');
    assert(G.toastText === 'PERF HUD: ON', `Expected PERF HUD: ON toast, got ${G.toastText}`);
    tapKey('F3');
    assert(G.showPerfHud === false, 'Expected second F3 to restore G.showPerfHud to false');
    assert(G.toastText === 'PERF HUD: OFF', `Expected PERF HUD: OFF toast, got ${G.toastText}`);

    // 22c. Verify drawHUD renders cleanly across all 3 heroes, all 6 moods, SSS combo, letterbox=1, and showPerfHud=true
    const makeSpyCtx = () => {
      const texts = [];
      const rects = [];
      const base = makeMockCanvas(1024, 576).getContext('2d');
      return {
        texts,
        rects,
        ctx: {
          ...base,
          canvas: { width: 1024, height: 576 },
          fillRect(x, y, w, h) {
            rects.push({ x, y, w, h, fill: this.fillStyle });
          },
          fillText(txt, x, y) {
            texts.push({ txt: String(txt), x, y });
          }
        }
      };
    };

    const moodConfigs = [
      { mood: 'normal', heroPatch: {}, gsPatch: {} },
      { mood: 'grin', heroPatch: {}, gsPatch: { combo: 12 } },
      { mood: 'roaring', heroPatch: {}, gsPatch: { flail: { state: 'swing' } } },
      { mood: 'eating', heroPatch: { eatAnim: 0.4 }, gsPatch: {} },
      { mood: 'overheat', heroPatch: { overheatTimer: 5.0, heat: 100 }, gsPatch: {} },
      { mood: 'hurt', heroPatch: { hurtTimer: 0.25 }, gsPatch: {} }
    ];

    for (const heroId of heroes) {
      for (const cfg of moodConfigs) {
        const h = { ...baseHero(), heroId, ...cfg.heroPatch };
        const gs = { ...baseGs(), hero: h, ...cfg.gsPatch };
        assert(
          getHeroPortraitMood(h, gs) === cfg.mood,
          `Mood setup mismatch for ${heroId}/${cfg.mood}`
        );
        const spy = makeSpyCtx();
        drawHUD(spy.ctx, gs);
        assert(
          spy.texts.some((t) => t.txt.startsWith('1P ')),
          `Expected 1P label in drawHUD for ${heroId}/${cfg.mood}`
        );
        assert(
          spy.texts.some((t) => t.txt.includes('60 FPS | WGL2 | FULL')),
          `Expected telemetry pill text in drawHUD for ${heroId}/${cfg.mood}`
        );
        assert(spy.rects.length >= 20, `Expected crisp portrait + HUD rects for ${heroId}/${cfg.mood}`);
      }
    }

    // SSS Combo + Boss Bar + Perf Pill tucked above Boss Bar
    {
      const spy = makeSpyCtx();
      const sssGs = {
        ...baseGs(),
        hero: baseHero(),
        combo: 45,
        comboTimer: 2.9,
        comboPop: 0.85,
        bossRef: { hp: 320, maxHp: 1000, parts: [{ broken: false }, { broken: true }] },
        bossTitle: 'TEST OVERLORD'
      };
      drawHUD(spy.ctx, sssGs);
      assert(
        spy.texts.some((t) => t.txt === 'SSS') &&
          spy.texts.some((t) => t.txt === '45 HIT') &&
          spy.texts.some((t) => t.txt === 'DURIAN GOD!!'),
        `Expected SSS combo rank meter text, saw=${JSON.stringify(spy.texts)}`
      );
      const pillEntry = spy.texts.find((t) => t.txt.includes('60 FPS | WGL2 | FULL'));
      assert(pillEntry && pillEntry.y < 264, `Expected perf pill tucked above Boss HP bar, got y=${pillEntry?.y}`);
    }

    // Cinema letterbox = 1 auto-hides top 3 HUD panels and perf pill
    {
      const spy = makeSpyCtx();
      const lbGs = {
        ...baseGs(),
        hero: baseHero(),
        letterbox: 1,
        bossIntro: { timer: 1.5, maxTimer: 2.0, bossType: 'boss', name: 'KRAKEN', subtitle: 'TEST', accentColor: '#ffbe0b' }
      };
      drawHUD(spy.ctx, lbGs);
      assert(
        !spy.texts.some((t) => t.txt.startsWith('1P ') || t.txt.startsWith('SCORE ')),
        `Expected top HUD panels auto-hidden when letterbox=1, saw=${JSON.stringify(spy.texts)}`
      );
      assert(
        !spy.texts.some((t) => t.txt.includes('FPS |')),
        'Expected perf pill hidden when letterbox=1'
      );
    }

    // Live renderUI integration check for [F3] toggle (default hidden -> ON -> OFF)
    api.loadMission(0, 'ah_keong');
    const liveSpyDefaultOff = makeSpyCtx();
    renderUI(liveSpyDefaultOff.ctx, 1024, 576);
    assert(
      !liveSpyDefaultOff.texts.some((t) => t.txt.includes('FPS |')),
      `Expected renderUI to hide perf pill by default when showPerfHud=false, saw=${JSON.stringify(liveSpyDefaultOff.texts)}`
    );
    tapKey('F3');
    const liveSpyOn = makeSpyCtx();
    renderUI(liveSpyOn.ctx, 1024, 576);
    assert(
      liveSpyOn.texts.some((t) => t.txt.includes('FPS | 2D | FULL')),
      `Expected renderUI to render live perf pill when showPerfHud=true, saw=${JSON.stringify(liveSpyOn.texts)}`
    );
    tapKey('F3');
    const liveSpyOff = makeSpyCtx();
    renderUI(liveSpyOff.ctx, 1024, 576);
    assert(
      !liveSpyOff.texts.some((t) => t.txt.includes('FPS |')),
      'Expected renderUI to hide perf pill when showPerfHud=false'
    );
    assert(G.showPerfHud === false, 'Expected G.showPerfHud to remain false after toggle roundtrip');

    // 22d. Verify ?perf boot query params via applyBootQueryParams
    const prevPerfLoc = globalThis.window.location;
    try {
      let renderCount = 0;
      const countRender = () => {
        renderCount += 1;
      };

      globalThis.window.location = { search: '?perf=1' };
      const appliedPerf1 = applyBootQueryParams(api, null, countRender);
      assert(appliedPerf1 === true, 'Expected ?perf=1 to return applied=true');
      assert(G.showPerfHud === true, 'Expected ?perf=1 to set G.showPerfHud=true');
      assert(renderCount === 1, `Expected ?perf=1 to trigger initial boot render, got ${renderCount}`);
      const perf1Spy = makeSpyCtx();
      renderUI(perf1Spy.ctx, 1024, 576);
      assert(
        perf1Spy.texts.some((t) => t.txt.includes('FPS | 2D | FULL')),
        'Expected renderUI to show perf pill after ?perf=1'
      );

      globalThis.window.location = { search: '?perf=0' };
      const appliedPerf0 = applyBootQueryParams(api, null, countRender);
      assert(appliedPerf0 === true, 'Expected ?perf=0 to return applied=true');
      assert(G.showPerfHud === false, 'Expected ?perf=0 to set G.showPerfHud=false');
      assert(renderCount === 2, `Expected ?perf=0 to trigger initial boot render, got ${renderCount}`);
      const perf0Spy = makeSpyCtx();
      renderUI(perf0Spy.ctx, 1024, 576);
      assert(
        !perf0Spy.texts.some((t) => t.txt.includes('FPS |')),
        'Expected renderUI to hide perf pill after ?perf=0'
      );

      globalThis.window.location = { search: '?perf=true' };
      const appliedPerfTrue = applyBootQueryParams(api, null, countRender);
      assert(appliedPerfTrue === true, 'Expected ?perf=true to return applied=true');
      assert(G.showPerfHud === true, 'Expected ?perf=true to set G.showPerfHud=true');

      globalThis.window.location = { search: '?perf=false' };
      const appliedPerfFalse = applyBootQueryParams(api, null, countRender);
      assert(appliedPerfFalse === true, 'Expected ?perf=false to return applied=true');
      assert(G.showPerfHud === false, 'Expected ?perf=false to set G.showPerfHud=false');

      globalThis.window.location = { search: '?scene=mission1' };
      const appliedNoPerf = applyBootQueryParams(api, null, countRender);
      assert(appliedNoPerf === true, 'Expected ?scene=mission1 to return applied=true');
      assert(G.showPerfHud === false, 'Expected omitting perf query param to leave G.showPerfHud unchanged');
    } finally {
      globalThis.window.location = prevPerfLoc;
      G.showPerfHud = false;
    }

    // 22e. V21-2 HUD Layout Safe Zones, Pairwise Non-Intersection & Stage Banner Entry Flash
    {
      assert(
        rectsIntersect({ x: 10, y: 10, w: 20, h: 20 }, { x: 25, y: 20, w: 10, h: 10 }) === true,
        'Expected rectsIntersect to return true for overlapping rects'
      );
      assert(
        rectsIntersect({ x: 10, y: 10, w: 20, h: 20 }, { x: 30, y: 10, w: 10, h: 20 }) === false,
        'Expected rectsIntersect to return false for edge-touching rects'
      );

      const scaledCombo = getScaledComboRect(COMBO_POP_MAX_SCALE, -COMBO_POP_OFFSET_Y);
      assert(
        isRectWithinCanvas(scaledCombo, HUD_WIDTH, HUD_HEIGHT),
        `Expected 1.14x comboBox to fit inside 0..${HUD_WIDTH}x0..${HUD_HEIGHT}, got ${JSON.stringify(scaledCombo)}`
      );

      for (const [name, rect] of Object.entries(HUD_RECTS)) {
        assert(
          isRectWithinCanvas(rect, HUD_WIDTH, HUD_HEIGHT),
          `Expected HUD rect '${name}' to fit inside 0..${HUD_WIDTH}x0..${HUD_HEIGHT}, got ${JSON.stringify(rect)}`
        );
      }

      const perfLabels = [
        '0 FPS | 2D | FULL',
        '60 FPS | WGL2 | FULL',
        '144 FPS | WGL2 | CLEAN',
        '9999 FPS | WGL2 | CLEAN'
      ];
      for (const label of perfLabels) {
        for (const bossBarActive of [false, true]) {
          const pillRect = getPerfPillRect({ label, bossBarActive });
          assert(
            isRectWithinCanvas(pillRect, HUD_WIDTH, HUD_HEIGHT),
            `Expected perfPill('${label}', boss=${bossBarActive}) inside canvas, got ${JSON.stringify(pillRect)}`
          );
        }
      }
      assert(
        isRectWithinCanvas(getToastRect('FX: FULL'), HUD_WIDTH, HUD_HEIGHT) &&
          isRectWithinCanvas(getToastRect('FIRST BLOOD'), HUD_WIDTH, HUD_HEIGHT) &&
          isRectWithinCanvas(getAttractPressKeyBannerRect(false), HUD_WIDTH, HUD_HEIGHT) &&
          isRectWithinCanvas(getAttractPressKeyBannerRect(true), HUD_WIDTH, HUD_HEIGHT) &&
          isRectWithinCanvas(getLetterboxRects(1).top, HUD_WIDTH, HUD_HEIGHT) &&
          isRectWithinCanvas(getLetterboxRects(1).bottom, HUD_WIDTH, HUD_HEIGHT),
        'Expected all dynamic HUD rect variants to fit inside canvas bounds'
      );

      assert(HUD_COVISIBILITY.length > 0, 'Expected non-empty HUD_COVISIBILITY table');
      for (const [keyA, keyB] of HUD_COVISIBILITY) {
        const variantsA =
          keyA === 'comboBox'
            ? [HUD_RECTS.comboBox, scaledCombo]
            : keyA === 'perfPill' || keyA === 'perfPillBoss'
            ? perfLabels.map((label) => getPerfPillRect({ label, bossBarActive: keyA === 'perfPillBoss' }))
            : [HUD_RECTS[keyA]];
        const variantsB =
          keyB === 'comboBox'
            ? [HUD_RECTS.comboBox, scaledCombo]
            : keyB === 'perfPill' || keyB === 'perfPillBoss'
            ? perfLabels.map((label) => getPerfPillRect({ label, bossBarActive: keyB === 'perfPillBoss' }))
            : [HUD_RECTS[keyB]];
        assert(variantsA[0] && variantsB[0], `Unknown HUD_COVISIBILITY key in [${keyA}, ${keyB}]`);
        for (const rectA of variantsA) {
          for (const rectB of variantsB) {
            assert(
              !rectsIntersect(rectA, rectB),
              `HUD overlap detected between ${keyA} (${JSON.stringify(rectA)}) and ${keyB} (${JSON.stringify(rectB)})`
            );
          }
        }
      }

      // Render check: stage banner + max-pop combo + attract + boss bar + toast + perf pill
      const makeColorSpyCtx = () => {
        const texts = [];
        const base = makeMockCanvas(1024, 576).getContext('2d');
        return {
          texts,
          ctx: {
            ...base,
            canvas: { width: 1024, height: 576 },
            fillText(txt, x, y) {
              texts.push({ txt: String(txt), x, y, fill: this.fillStyle });
            }
          }
        };
      };

      const entrySamples = [3.2, 3.1, 3.0, 2.9, 2.8];
      const entryColors = new Set();
      for (let i = 0; i < entrySamples.length; i++) {
        const spy = makeColorSpyCtx();
        drawHUD(spy.ctx, {
          ...baseGs(),
          hero: baseHero(),
          time: 1.0 + i * 0.1,
          combo: 45,
          comboTimer: 3.1,
          comboPop: 1.0,
          attractMode: true,
          bossRef: { hp: 320, maxHp: 1000, parts: [{ broken: false }] },
          bossTitle: 'TEST OVERLORD',
          bannerText: '乔治市壁画街 · GEORGE TOWN HERITAGE',
          bannerTimer: entrySamples[i],
          bannerMaxTimer: 3.2,
          toastText: 'FIRST BLOOD',
          toastTimer: 2.0
        });
        const bannerEntry = spy.texts.find((t) => t.txt.includes('GEORGE TOWN HERITAGE'));
        assert(bannerEntry, 'Expected stage banner text during entry flash');
        assert(
          bannerEntry.y >= HUD_RECTS.stageBanner.y &&
            bannerEntry.y <= HUD_RECTS.stageBanner.y + HUD_RECTS.stageBanner.h,
          `Expected stage banner text inside safe stageBanner rect, got y=${bannerEntry.y}`
        );
        entryColors.add(bannerEntry.fill);
      }
      assert(
        entryColors.has(STAGE_BANNER_FLASH_COLOR) && entryColors.has(STAGE_BANNER_STEADY_COLOR),
        `Expected stage banner to flash between ${STAGE_BANNER_FLASH_COLOR} and ${STAGE_BANNER_STEADY_COLOR} on entry, saw ${JSON.stringify([...entryColors])}`
      );

      for (const steadyTimer of [2.7, 2.2, 1.5, 0.8, 0.1]) {
        for (const tClock of [0.0, 0.05, 0.1, 0.15, 0.25]) {
          const spy = makeColorSpyCtx();
          drawHUD(spy.ctx, {
            ...baseGs(),
            hero: baseHero(),
            time: tClock,
            bannerText: '乔治市壁画街 · GEORGE TOWN HERITAGE',
            bannerTimer: steadyTimer,
            bannerMaxTimer: 3.2
          });
          const bannerEntry = spy.texts.find((t) => t.txt.includes('GEORGE TOWN HERITAGE'));
          assert(
            bannerEntry && bannerEntry.fill === STAGE_BANNER_STEADY_COLOR,
            `Expected steady ${STAGE_BANNER_STEADY_COLOR} after ${STAGE_BANNER_ENTRY_FLASH_SECONDS}s entry window (timer=${steadyTimer}, time=${tClock}), got ${bannerEntry?.fill}`
          );
        }
      }

      assert(
        getStageBannerTextColor(3.0) === STAGE_BANNER_FLASH_COLOR &&
          getStageBannerTextColor(1.5) === STAGE_BANNER_STEADY_COLOR,
        'Expected getStageBannerTextColor fallback when bannerMaxTimer is omitted'
      );

      // Live Mission 1 banner flash -> settle integration check
      api.setSeed(2026);
      api.loadMission(0, 'ah_keong');
      assert(
        G.bannerTimer === 3.2 && G.bannerMaxTimer === 3.2,
        `Expected Mission 1 to set bannerTimer=3.2 and bannerMaxTimer=3.2, got ${G.bannerTimer}/${G.bannerMaxTimer}`
      );
      api.stepFrames(1);
      assert(
        G.bannerText.includes('GEORGE TOWN HERITAGE') && G.bannerMaxTimer === 3.0,
        `Expected Wave 1 banner to set bannerMaxTimer=3.0, got ${G.bannerText} (${G.bannerMaxTimer})`
      );
      const liveEntryColors = new Set();
      for (let f = 0; f < 24; f++) {
        const spy = makeColorSpyCtx();
        renderUI(spy.ctx, 1024, 576);
        const bannerEntry = spy.texts.find((t) => t.txt === G.bannerText);
        if (bannerEntry) liveEntryColors.add(bannerEntry.fill);
        api.stepFrames(1);
      }
      assert(
        liveEntryColors.has(STAGE_BANNER_FLASH_COLOR) && liveEntryColors.has(STAGE_BANNER_STEADY_COLOR),
        `Expected live stage banner to flash on entry, saw ${JSON.stringify([...liveEntryColors])}`
      );
      api.stepFrames(10);
      for (let f = 0; f < 15; f++) {
        const spy = makeColorSpyCtx();
        renderUI(spy.ctx, 1024, 576);
        const bannerEntry = spy.texts.find((t) => t.txt === G.bannerText);
        assert(
          bannerEntry && bannerEntry.fill === STAGE_BANNER_STEADY_COLOR,
          `Expected live stage banner to hold steady ${STAGE_BANNER_STEADY_COLOR} after entry, got ${bannerEntry?.fill}`
        );
        api.stepFrames(1);
      }
    }
  }

  // 22f. V21-3 Combat Readability: Popup Budget, Hero Silhouette & Reduce Flashing
  {
    assert(MAX_ACTIVE_POPUPS === 4, `Expected MAX_ACTIVE_POPUPS === 4, got ${MAX_ACTIVE_POPUPS}`);
    assert(
      POPUP_MERGE_WINDOW_SEC === 0.4 && POPUP_MERGE_RADIUS_PX === 48,
      `Expected merge window 0.4s / radius 48px, got ${POPUP_MERGE_WINDOW_SEC} / ${POPUP_MERGE_RADIUS_PX}`
    );
    assert(
      POPUP_PRIORITY.HERO === 3 &&
        POPUP_PRIORITY.REACTION === 2 &&
        POPUP_PRIORITY.ONOMATOPOEIA === 1 &&
        POPUP_PRIORITY.DAMAGE === 0,
      `Unexpected POPUP_PRIORITY map: ${JSON.stringify(POPUP_PRIORITY)}`
    );
    assert(PREFS_KEY === 'durian_slug_penang_prefs_v1', `Unexpected PREFS_KEY: ${PREFS_KEY}`);

    // Priority classification coverage
    const heroSamples = [
      '-14 ALAMAK!',
      '娘惹盾抵挡!',
      '续命金牌发动!! 满血复活! (剩余+1UP)',
      '炫榴莲! +35HP 上火UP!',
      '上火狂暴!! SUPER FEVER!!',
      '榴莲果肉 +2 (按L炫!)',
      '[M] 猫山王黄金锤 入手!',
      '猫山王黄金锤',
      '该榴莲弹药用完啦!',
      '弃车自爆冲锋!! SLUG EJECT!!',
      '二段跳!',
      'KAMXIA BOSS! 发酵臭榴莲拿去!',
      'STEADY LAH! 前面有改装花三轮车[F]!'
    ];
    for (const s of heroSamples) {
      assert(
        classifyPopupPriority(s) === POPUP_PRIORITY.HERO,
        `Expected HERO priority for '${s}', got ${classifyPopupPriority(s)}`
      );
    }

    const reactionSamples = [
      '毒火沼气大轰爆!! THERMOBARIC!!',
      '破冰碎裂!! SHATTER!',
      '液氮寒潮爆发!! FREEZE ALL!',
      '引力坍缩爆!! VORTEX!',
      '铁锅激光炮!! WOK BEAM!',
      '子母炎爆弹!! INFERNO!',
      '核爆弃车!! NUCLEAR EJECT!!',
      '核爆小贩!! NUCLEAR HAWKER!',
      'PART BREAK! TURRET',
      'FINAL BLOW!!',
      '拉茶雷暴!! TEH ZAP!',
      '破盾!! SHIELD BREAK!'
    ];
    for (const s of reactionSamples) {
      assert(
        classifyPopupPriority(s) === POPUP_PRIORITY.REACTION,
        `Expected REACTION priority for '${s}', got ${classifyPopupPriority(s)}`
      );
    }

    const onoSamples = [
      'KABOOM!!',
      'SHIOK!',
      'BAU BUSUK! 毒香弥漫!',
      'PADU!',
      'STEADY',
      'WRECKED!',
      '弹反! DEFLECT!',
      'HOME RUN!! 拍飞自爆水母!',
      '*BURP!* 榴莲毒火嗝!',
      '高压电塔!! PYLON!',
      '炒粿条铁锅飞天啦!!'
    ];
    for (const s of onoSamples) {
      assert(
        classifyPopupPriority(s) === POPUP_PRIORITY.ONOMATOPOEIA,
        `Expected ONOMATOPOEIA priority for '${s}', got ${classifyPopupPriority(s)}`
      );
    }

    for (const dmg of ['-18', '-120', '-42 ×3']) {
      assert(
        classifyPopupPriority(dmg) === POPUP_PRIORITY.DAMAGE,
        `Expected DAMAGE priority for '${dmg}', got ${classifyPopupPriority(dmg)}`
      );
    }

    // Merge rule within 0.4 s & 48 px, plus non-merge outside time/radius, and zero rng() mutation
    const savedTime = G.time;
    const savedSeed = G.seed;
    try {
      G.popups.length = 0;
      api.setSeed(9876);
      const rngBefore = rng();
      api.setSeed(9876);

      G.time = 10.0;
      const m1 = addPopup(100, 100, 'KABOOM!!', '#ff9f1c', 1.2);
      assert(m1 && G.popups.length === 1 && m1.text === 'KABOOM!!', 'Initial popup failed');

      G.time = 10.25;
      m1.life = 0.2;
      const m2 = addPopup(130, 130, 'KABOOM!!', '#ff9f1c', 1.2);
      assert(
        G.popups.length === 1 && m2 === m1 && m1.text === 'KABOOM!! ×2' && m1.life === m1.maxLife,
        `Expected merge ×2 and life refresh within 0.4s & 48px, got len=${G.popups.length} text='${m1.text}' life=${m1.life}`
      );

      G.time = 10.55;
      addPopup(100, 100, 'KABOOM!!', '#ff9f1c', 1.2);
      assert(
        G.popups.length === 1 && m1.text === 'KABOOM!! ×3',
        `Expected merge ×3 based on lastMergeTime, got len=${G.popups.length} text='${m1.text}'`
      );

      // Non-merge outside 0.4 s window
      G.time = 11.0;
      addPopup(100, 100, 'KABOOM!!', '#ff9f1c', 1.2);
      assert(
        G.popups.length === 2,
        `Expected separate popup outside 0.4s window, got len=${G.popups.length}`
      );

      // Non-merge outside 48 px Euclidean radius
      addPopup(149, 100, 'KABOOM!!', '#ff9f1c', 1.2);
      assert(
        G.popups.length === 3,
        `Expected separate popup outside 48px radius (dist=49), got len=${G.popups.length}`
      );

      // Cap of 4 + priority eviction + oldest tie-break + drop strictly lower incoming
      G.popups.length = 0;
      G.time = 20.0;
      addPopup(40, 100, '-15', '#ffffff');
      addPopup(100, 100, 'SHIOK!', '#ffd166');
      addPopup(160, 100, 'THERMOBARIC!!', '#f72585');
      addPopup(220, 100, '-12 ALAMAK!', '#ff4d6d');
      assert(G.popups.length === 4, `Expected 4 active popups, got ${G.popups.length}`);

      // Incoming ONOMATOPOEIA evicts DAMAGE ('-15')
      addPopup(280, 100, 'PADU!', '#ffd166');
      assert(G.popups.length === 4, 'Expected popup count capped at 4');
      assert(!G.popups.some((p) => p.text === '-15'), 'Expected lowest-priority DAMAGE to be evicted first');

      // Incoming REACTION evicts oldest ONOMATOPOEIA ('SHIOK!'), preserving newer 'PADU!'
      addPopup(340, 100, 'SHATTER!', '#67e8f9');
      assert(G.popups.length === 4, 'Expected popup count capped at 4');
      assert(!G.popups.some((p) => p.text === 'SHIOK!'), 'Expected oldest ONOMATOPOEIA to be evicted on tie');
      assert(G.popups.some((p) => p.text === 'PADU!'), 'Expected newer ONOMATOPOEIA to survive');

      // Incoming DAMAGE strictly lower than remaining [HERO, REACTION, REACTION, ONOMATOPOEIA] -> dropped
      const droppedDmg = addPopup(400, 100, '-99', '#ffffff');
      assert(droppedDmg === null && G.popups.length === 4, 'Expected strictly lower incoming popup to be dropped');
      assert(!G.popups.some((p) => p.text === '-99'), 'Dropped popup must not enter G.popups');

      // Fill 4 HERO popups: strictly lower REACTION is dropped, incoming HERO evicts oldest HERO
      G.popups.length = 0;
      addPopup(40, 100, '二段跳!', '#72efdd');
      addPopup(100, 100, '娘惹盾抵挡!', '#72efdd');
      addPopup(160, 100, '猫山王黄金锤', '#fde047');
      addPopup(220, 100, '-8 ALAMAK!', '#ff4d6d');
      assert(addPopup(280, 100, 'THERMOBARIC!!', '#f72585') === null, 'Expected REACTION dropped when 4 HERO popups active');
      addPopup(300, 100, '上火狂暴!! SUPER FEVER!!', '#ffbe0b');
      assert(G.popups.length === 4, 'Expected 4 popups after HERO eviction');
      assert(!G.popups.some((p) => p.text === '二段跳!'), 'Expected oldest HERO popup to be evicted first');

      const rngAfter = rng();
      assert(rngBefore === rngAfter, 'addPopup() must never consume rng()');
    } finally {
      G.popups.length = 0;
      G.time = savedTime;
      api.setSeed(savedSeed);
    }

    // Hero silhouette rim: HD mock + procedural fallback + vehicle rider + renderScene order check
    {
      api.loadMission(0, 'ah_keong');
      const heroCalls = [];
      const mockRim = { width: 68, height: 98 };
      const prevHeroSpr = hdAssets.sprites.hero_ah_keong;
      try {
        hdAssets.sprites.hero_ah_keong = {
          normal: { width: 68, height: 98 },
          flash: { width: 68, height: 98 },
          poison: { width: 68, height: 98 },
          silhouetteRim: mockRim
        };
        const rimSpy = {
          ...makeMockCanvas(512, 288).getContext('2d'),
          drawImage(img) {
            heroCalls.push(img);
          }
        };
        drawHeroSilhouetteRim(rimSpy, G.hero, G.time, true);
        assert(heroCalls.includes(mockRim), 'Expected drawHeroSilhouetteRim to render hdAssets silhouetteRim');

        hdAssets.sprites.hero_ah_keong = null;
        const procStrokes = [];
        const procSpy = {
          ...makeMockCanvas(512, 288).getContext('2d'),
          fillRect(x, y, w, h) {
            procStrokes.push({ x, y, w, h, fill: this.fillStyle });
          }
        };
        drawHeroSilhouetteRim(procSpy, G.hero, G.time, false);
        assert(
          procStrokes.some((r) => r.fill === '#0e0918'),
          'Expected procedural drawHeroSilhouetteRim fallback to draw #0e0918 silhouette edges'
        );

        // Mounted vehicle silhouette rim check
        api.jumpToVehicleCombat(0, 'ah_keong');
        assert(G.hero && G.hero.vehicle, 'Expected mounted vehicle for silhouette check');
        const vehStrokes = [];
        const vehSpy = {
          ...makeMockCanvas(512, 288).getContext('2d'),
          arc() {
            vehStrokes.push(this.strokeStyle);
          },
          fillRect() {
            vehStrokes.push(this.fillStyle);
          }
        };
        drawHeroSilhouetteRim(vehSpy, G.hero, G.time, false);
        assert(
          vehStrokes.includes('#0e0918'),
          'Expected vehicle rider silhouette rim to draw #0e0918 outline'
        );

        // renderScene ordering check: silhouette rim runs AFTER explosions and BEFORE popups
        api.loadMission(0, 'ah_keong');
        G.explosions.push({ x: G.hero.x, y: G.hero.y - 20, delay: 0, frame: 1, frameTimer: 0, style: 'thermobaric', scale: 1 });
        addPopup(G.hero.x, G.hero.y - 48, 'THERMOBARIC!!', '#f72585');
        const orderEvents = [];
        const orderSpy = {
          ...makeMockCanvas(1024, 576).getContext('2d'),
          canvas: { width: 1024, height: 576 },
          drawImage(img) {
            if (img === getArtCache().thermobaricExplosions[1]) orderEvents.push('explosion');
            if (img === mockRim) orderEvents.push('silhouette');
          },
          fillText(txt) {
            if (String(txt).includes('THERMOBARIC')) orderEvents.push('popup');
          }
        };
        hdAssets.sprites.hero_ah_keong = {
          normal: { width: 68, height: 98 },
          flash: { width: 68, height: 98 },
          poison: { width: 68, height: 98 },
          silhouetteRim: mockRim
        };
        renderScene(orderSpy, 1024, 576);
        const expIdx = orderEvents.indexOf('explosion');
        const silIdx = orderEvents.lastIndexOf('silhouette');
        const popIdx = orderEvents.indexOf('popup');
        assert(
          expIdx !== -1 && silIdx > expIdx && popIdx > silIdx,
          `Expected explosion -> silhouette -> popup draw order, got ${JSON.stringify(orderEvents)}`
        );
      } finally {
        hdAssets.sprites.hero_ah_keong = prevHeroSpr;
      }
    }

    // Reduce Flashing Pause toggle, localStorage persistence, save isolation & presentation-only halving
    {
      const savedPrefsRaw = globalThis.localStorage.getItem(PREFS_KEY);
      const saveBefore = globalThis.localStorage.getItem('durian_slug_penang_save_v1');
      const prevReduce = G.reduceFlashing;
      try {
        setReduceFlashing(false);
        assert(G.reduceFlashing === false, 'Expected default reduceFlashing === false');
        assert(
          globalThis.localStorage.getItem('durian_slug_penang_save_v1') === saveBefore,
          'setReduceFlashing must never mutate durian_slug_penang_save_v1'
        );

        api.loadMission(0, 'ah_keong');
        tapKey('Escape');
        assert(G.state === 'paused' && G.pauseIndex === 0, 'Expected Escape to enter paused menu at index 0');

        // Navigate across all 5 pause items and back
        for (let expected = 1; expected <= 4; expected++) {
          tapKey('KeyS');
          assert(G.pauseIndex === expected, `Expected pauseIndex ${expected}, got ${G.pauseIndex}`);
        }
        tapKey('KeyS');
        assert(G.pauseIndex === 0, `Expected pauseIndex wrap to 0, got ${G.pauseIndex}`);
        tapKey('KeyW');
        assert(G.pauseIndex === 4, `Expected pauseIndex reverse wrap to 4, got ${G.pauseIndex}`);
        tapKey('KeyS');
        tapKey('KeyS');
        tapKey('KeyS');
        assert(G.pauseIndex === 2, `Expected pauseIndex === 2 (Reduce Flash), got ${G.pauseIndex}`);

        const makePauseSpy = () => {
          const texts = [];
          const base = makeMockCanvas(1024, 576).getContext('2d');
          return {
            texts,
            ctx: {
              ...base,
              fillText(txt) {
                texts.push(String(txt));
              }
            }
          };
        };

        const pauseOffSpy = makePauseSpy();
        renderUI(pauseOffSpy.ctx, 1024, 576);
        assert(
          pauseOffSpy.texts.some((t) => t.includes('REDUCE FLASH: OFF')),
          `Expected Pause menu to render REDUCE FLASH: OFF, saw ${JSON.stringify(pauseOffSpy.texts)}`
        );

        // Toggle Reduce Flashing ON via Pause confirm
        tapKey('KeyJ');
        assert(G.reduceFlashing === true, 'Expected confirm on pauseIndex 2 to toggle reduceFlashing ON');
        assert(G.state === 'paused', 'Toggling Reduce Flash should stay in Pause menu');
        const persistedPrefs = JSON.parse(globalThis.localStorage.getItem(PREFS_KEY) || '{}');
        assert(
          persistedPrefs.reduceFlashing === true,
          `Expected reduceFlashing persisted in ${PREFS_KEY}, got ${globalThis.localStorage.getItem(PREFS_KEY)}`
        );
        assert(
          typeof persistedPrefs.muted === 'boolean',
          `Expected mute pref to round-trip with reduceFlashing, got ${globalThis.localStorage.getItem(PREFS_KEY)}`
        );
        assert(loadPrefs().reduceFlashing === true, 'Expected loadPrefs() to read reduceFlashing=true');
        assert(
          globalThis.localStorage.getItem('durian_slug_penang_save_v1') === saveBefore,
          'Pause Reduce Flash toggle must never mutate durian_slug_penang_save_v1'
        );

        const pauseOnSpy = makePauseSpy();
        renderUI(pauseOnSpy.ctx, 1024, 576);
        assert(
          pauseOnSpy.texts.some((t) => t.includes('REDUCE FLASH: ON')),
          `Expected Pause menu to render REDUCE FLASH: ON, saw ${JSON.stringify(pauseOnSpy.texts)}`
        );

        // Presentation-only halving check without altering G.shakeMag / G.shakeTime / G.chromaPulse
        tapKey('Escape');
        assert(G.state === 'playing', 'Expected Escape to resume gameplay');
        G.chromaPulse = 0.8;
        G.shakeMag = 10;
        G.shakeTime = 0.25;
        api.setFxPreset('FULL');
        assert(G.chromaPulse === 0.8, `Expected G.chromaPulse sim field unchanged, got ${G.chromaPulse}`);
        assert(
          Math.abs(api.getRenderInfo().lastChromaPulse - 0.4) < 1e-6,
          `Expected presentation lastChromaPulse === 0.4 when reduceFlashing=true, got ${api.getRenderInfo().lastChromaPulse}`
        );

        let maxRenderShakeTx = 0;
        const shakeSpyBase = makeMockCanvas(1024, 576).getContext('2d');
        const shakeSpy = {
          ...shakeSpyBase,
          translate(x) {
            if (x !== 0 && Math.abs(x) <= 20) {
              maxRenderShakeTx = Math.max(maxRenderShakeTx, Math.abs(x));
            }
          }
        };
        for (let i = 0; i < 30; i++) {
          renderScene(shakeSpy, 1024, 576);
        }
        assert(
          G.shakeMag === 10 && G.shakeTime === 0.25,
          `Expected sim shake fields untouched, got mag=${G.shakeMag} time=${G.shakeTime}`
        );
        assert(
          maxRenderShakeTx <= 5,
          `Expected presentation shake offset <= 5 when reduceFlashing=true, got ${maxRenderShakeTx}`
        );

        // Boss intro flash alpha halved when reduceFlashing=true
        const collectIntroFlashAlpha = (reduceFlag) => {
          const alphas = [];
          const base = makeMockCanvas(1024, 576).getContext('2d');
          let lastStyle = '';
          const spy = {
            ...base,
            set fillStyle(v) {
              lastStyle = String(v);
            },
            get fillStyle() {
              return lastStyle;
            },
            fillRect() {
              if (lastStyle.startsWith('rgba(255, 255, 255,')) {
                alphas.push(Number(lastStyle.match(/rgba\(255, 255, 255,\s*([\d.]+)\)/)?.[1] || 0));
              }
            }
          };
          drawOverlay(spy, {
            state: 'playing',
            mode: 'campaign',
            time: 1.0,
            hero: G.hero,
            runPerks: [],
            save: G.save
          });
          drawHUD(spy, {
            state: 'playing',
            mode: 'campaign',
            time: 1.0,
            hero: G.hero,
            flail: G.flail,
            pows: [],
            runPerks: [],
            score: 0,
            coins: 0,
            combo: 0,
            comboTimer: 0,
            stageIndex: 0,
            letterbox: 1,
            reduceFlashing: reduceFlag,
            bossIntro: { timer: 2.0, maxTimer: 2.0, bossType: 'boss', name: 'KRAKEN', subtitle: 'TEST', accentColor: '#ffbe0b' }
          });
          return Math.max(0, ...alphas);
        };
        const fullFlashAlpha = collectIntroFlashAlpha(false);
        const reducedFlashAlpha = collectIntroFlashAlpha(true);
        assert(
          Math.abs(fullFlashAlpha - 0.48) < 1e-4 && Math.abs(reducedFlashAlpha - 0.24) < 1e-4,
          `Expected boss intro flash alpha 0.48 -> 0.24 when reduceFlashing=true, got ${fullFlashAlpha} -> ${reducedFlashAlpha}`
        );

        assert(toggleReduceFlashing() === false, 'Expected toggleReduceFlashing() to toggle back to false');
      } finally {
        G.chromaPulse = 0;
        G.shakeMag = 0;
        G.shakeTime = 0;
        G.reduceFlashing = prevReduce;
        if (savedPrefsRaw === null) {
          if (globalThis.localStorage._store) delete globalThis.localStorage._store[PREFS_KEY];
        } else {
          globalThis.localStorage.setItem(PREFS_KEY, savedPrefsRaw);
        }
      }
    }
  }

  // 23. V21-0 Deterministic Simulation Baseline Verification / Recording
  {
    const recordBaseline = process.argv.includes('--record-baseline');
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const baselinePath = path.join(__dirname, 'baselines', 'v2.0-sim.json');
    const saveKey = 'durian_slug_penang_save_v1';

    const savedStore = globalThis.localStorage._store ? { ...globalThis.localStorage._store } : null;
    const savedStorageValue = globalThis.localStorage.getItem(saveKey);
    const savedState = {
      save: G.save ? JSON.parse(JSON.stringify(G.save)) : null,
      seed: G.seed,
      difficultyIdx: G.difficultyIdx,
      coopEnabled: G.coopEnabled,
      selectedHeroIdx: G.selectedHeroIdx,
      startStageIdx: G.startStageIdx,
      mode: G.mode,
      state: G.state,
      attractMode: G.attractMode,
      fxPreset: G.fxPreset,
      showPerfHud: G.showPerfHud
    };

    const resetIsolatedSave = () => {
      if (globalThis.localStorage._store) {
        globalThis.localStorage._store = {};
      }
      G.save = loadSaveData();
      G.difficultyIdx = 1;
      G.coopEnabled = false;
      G.selectedHeroIdx = 0;
      G.startStageIdx = 0;
      G.attractMode = false;
    };

    const extractCanonicalGameplayState = () => ({
      state: G.state,
      mode: G.mode,
      stageIndex: G.stageIndex,
      endlessWave: G.endlessWave,
      score: G.score,
      coins: G.coins,
      combo: G.combo,
      hero: G.hero
        ? {
            heroId: G.hero.heroId,
            x: G.hero.x,
            y: G.hero.y,
            vx: G.hero.vx,
            vy: G.hero.vy,
            hp: G.hero.hp,
            maxHp: G.hero.maxHp,
            shield: G.hero.shield,
            heat: G.hero.heat,
            overheatTimer: G.hero.overheatTimer,
            durianType: G.hero.durianType,
            inVehicle: Boolean(G.hero.vehicle)
          }
        : null,
      enemies: (G.enemies || []).map((e) => ({
        type: e.type,
        x: e.x,
        y: e.y,
        vx: e.vx,
        vy: e.vy,
        hp: e.hp,
        maxHp: e.maxHp,
        shieldHp: e.shieldHp,
        freezeTimer: e.freezeTimer,
        poisonTimer: e.poisonTimer,
        burnTimer: e.burnTimer
      })),
      boss:
        G.bossRef && G.bossRef.hp > 0
          ? {
              type: G.bossRef.type,
              x: G.bossRef.x,
              y: G.bossRef.y,
              hp: G.bossRef.hp,
              maxHp: G.bossRef.maxHp,
              phase: G.bossRef.phase,
              parts: Array.isArray(G.bossRef.parts)
                ? G.bossRef.parts.map((pt) => ({
                    id: pt.id,
                    hp: pt.hp,
                    maxHp: pt.maxHp,
                    broken: Boolean(pt.broken)
                  }))
                : []
            }
          : null,
      waves: (G.waves || []).map((w) => ({
        triggerX: w.triggerX,
        spawned: Boolean(w.spawned),
        isBossWave: Boolean(w.isBossWave)
      }))
    });

    const hashGameplayState = (gameplayState) =>
      crypto.createHash('sha256').update(JSON.stringify(gameplayState)).digest('hex');

    const normalizePlatforms = (list) =>
      (list || []).map((pl) => ({ x: pl.x, y: pl.y, w: pl.w, h: pl.h ?? 8 }));

    const runBaselineScenario = (seed, setupFn) => {
      resetIsolatedSave();
      api.clearInputState();
      api.setSeed(seed);
      setupFn();
      let frame = 0;
      api.setInputState(() => {
        const f = frame++;
        return {
          keys: {
            KeyD: true,
            KeyJ: f % 30 >= 1 && f % 30 < 16
          },
          justPressed: {
            KeyJ: f % 30 === 1,
            KeyU: f % 40 === 20
          }
        };
      });
      api.stepFrames(120);
      api.clearInputState();
      return hashGameplayState(extractCanonicalGameplayState());
    };

    const collectBaselineDiffs = (expected, actual, prefix, diffs) => {
      if (Object.is(expected, actual)) return;
      if (
        expected === null ||
        actual === null ||
        typeof expected !== 'object' ||
        typeof actual !== 'object'
      ) {
        diffs.push(`${prefix}: expected ${JSON.stringify(expected)} !== actual ${JSON.stringify(actual)}`);
        return;
      }
      if (Array.isArray(expected) !== Array.isArray(actual)) {
        diffs.push(
          `${prefix}: expected ${Array.isArray(expected) ? 'array' : 'object'} !== actual ${Array.isArray(actual) ? 'array' : 'object'}`
        );
        return;
      }
      if (Array.isArray(expected)) {
        if (expected.length !== actual.length) {
          diffs.push(`${prefix}.length: expected ${expected.length} !== actual ${actual.length}`);
        }
        const len = Math.min(expected.length, actual.length);
        for (let i = 0; i < len; i++) {
          collectBaselineDiffs(expected[i], actual[i], `${prefix}[${i}]`, diffs);
        }
        return;
      }
      const expKeys = Object.keys(expected);
      const actKeys = Object.keys(actual);
      for (const k of expKeys) {
        if (!Object.prototype.hasOwnProperty.call(actual, k)) {
          diffs.push(`${prefix}.${k}: missing in actual (expected ${JSON.stringify(expected[k])})`);
        } else {
          collectBaselineDiffs(expected[k], actual[k], `${prefix}.${k}`, diffs);
        }
      }
      for (const k of actKeys) {
        if (!Object.prototype.hasOwnProperty.call(expected, k)) {
          diffs.push(`${prefix}.${k}: unexpected extra key (actual ${JSON.stringify(actual[k])})`);
        }
      }
    };

    try {
      const attract61s = {
        maxX: attractSummary.maxHeroX,
        score: attractSummary.maxScore,
        combo: attractSummary.maxCombo,
        swings: attractSummary.sawSwings,
        deflects: attractSummary.sawDeflect,
        thermo: attractSummary.sawThermobaric,
        vehMount: attractSummary.sawVehicleMount,
        vehEject: attractSummary.sawVehicleEject,
        heal: attractSummary.sawHeal
      };

      const stateScenarios = [
        { key: 'mission1', seed: 1001, setup: () => api.loadMission(0, 'ah_keong') },
        { key: 'mission2', seed: 1002, setup: () => api.loadMission(1, 'ah_keong') },
        { key: 'mission3', seed: 1003, setup: () => api.loadMission(2, 'ah_keong') },
        { key: 'mission4', seed: 1004, setup: () => api.loadMission(3, 'ah_keong') },
        { key: 'mission5', seed: 1005, setup: () => api.loadMission(4, 'ah_keong') },
        { key: 'endless_w1', seed: 1006, setup: () => api.startEndless(1) },
        { key: 'endless_w5', seed: 1007, setup: () => api.startEndless(5) },
        { key: 'boss_rush_1', seed: 1008, setup: () => api.startBossRush(0) }
      ];

      const stateHashes = {};
      for (const sc of stateScenarios) {
        stateHashes[sc.key] = runBaselineScenario(sc.seed, sc.setup);
      }

      const platforms = {};
      for (let m = 0; m < 5; m++) {
        resetIsolatedSave();
        api.setSeed(2000 + m);
        api.loadMission(m, 'ah_keong');
        platforms[`mission${m + 1}`] = normalizePlatforms(G.platforms);
      }

      const endlessBiomes = [
        { key: 'endless_georgetown', biome: 'georgetown', wave: 1 },
        { key: 'endless_penang_hill', biome: 'penang_hill', wave: 4 },
        { key: 'endless_bayan_lepas', biome: 'bayan_lepas', wave: 7 },
        { key: 'endless_ferry_strait', biome: 'ferry_strait', wave: 10 },
        { key: 'endless_balik_pulau', biome: 'balik_pulau', wave: 13 }
      ];
      for (const eb of endlessBiomes) {
        resetIsolatedSave();
        api.setSeed(2100 + eb.wave);
        api.startEndless(eb.wave);
        assert(
          G.currentBiome === eb.biome,
          `Expected endless wave ${eb.wave} biome ${eb.biome}, got ${G.currentBiome}`
        );
        platforms[eb.key] = normalizePlatforms(G.platforms);
      }

      for (let b = 0; b < 5; b++) {
        resetIsolatedSave();
        api.setSeed(2200 + b);
        api.startBossRush(b);
        platforms[`boss_rush_${b + 1}`] = normalizePlatforms(G.platforms);
      }

      const actualBaseline = { attract61s, stateHashes, platforms };

      if (recordBaseline) {
        fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
        fs.writeFileSync(baselinePath, `${JSON.stringify(actualBaseline, null, 2)}\n`, 'utf8');
      } else {
        assert(
          fs.existsSync(baselinePath),
          `Missing simulation baseline file: ${baselinePath}. Run "node scripts/smoke-test.mjs --record-baseline" to generate it.`
        );
        const expectedBaseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
        const diffs = [];
        collectBaselineDiffs(expectedBaseline, actualBaseline, 'baseline', diffs);
        assert(
          diffs.length === 0,
          `Simulation baseline mismatch (${diffs.length} diff(s)):\n  - ${diffs.slice(0, 20).join('\n  - ')}`
        );
      }
    } finally {
      api.clearInputState();
      if (globalThis.localStorage._store && savedStore !== null) {
        globalThis.localStorage._store = savedStore;
      } else if (savedStorageValue !== null) {
        globalThis.localStorage.setItem(saveKey, savedStorageValue);
      }
      if (savedState.save) G.save = savedState.save;
      G.difficultyIdx = savedState.difficultyIdx;
      G.coopEnabled = savedState.coopEnabled;
      G.selectedHeroIdx = savedState.selectedHeroIdx;
      G.startStageIdx = savedState.startStageIdx;
      G.mode = savedState.mode;
      G.state = savedState.state;
      G.attractMode = savedState.attractMode;
      G.fxPreset = savedState.fxPreset;
      G.showPerfHud = savedState.showPerfHud;
      api.setSeed(savedState.seed);
    }
  }

  // 24. V21-4 Diegetic Platform Theme Resolution, Grounded Supports & 3-Slice Rendering
  {
    assert(
      resolvePlatformTheme({ x: 260, style: 'awning' }, 'georgetown') === 'georgetown',
      'Mission 1 early platform should resolve to georgetown'
    );
    assert(
      resolvePlatformTheme({ x: TRANSITION_WORLD_X, style: 'awning' }, 'georgetown') === 'chewjetty',
      'Mission 1 transition platform should resolve to chewjetty'
    );
    assert(
      resolvePlatformTheme({ x: 2920, style: 'awning' }, 'georgetown') === 'chewjetty',
      'Mission 1 jetty platform should resolve to chewjetty'
    );
    assert(
      resolvePlatformTheme({ x: 420, style: 'temple' }, 'penang_hill') === 'kekloksi',
      'Mission 2 platform should resolve to kekloksi'
    );
    assert(
      resolvePlatformTheme({ x: 740, style: 'cyber' }, 'bayan_lepas') === 'bayanlepas',
      'Mission 3 platform should resolve to bayanlepas'
    );
    assert(
      resolvePlatformTheme({ x: 260, style: 'cyber' }, 'ferry_strait') === 'ferry',
      'Mission 4 platform should resolve to ferry even when world.js style is cyber'
    );
    assert(
      resolvePlatformTheme({ x: 320, style: 'orchard' }, 'balik_pulau') === 'orchard',
      'Mission 5 orchard platform should resolve to orchard'
    );
    assert(
      resolvePlatformTheme({ x: 2820, style: 'cyber' }, 'balik_pulau') === 'hive',
      'Mission 5 late platform should resolve to hive even when world.js style is cyber'
    );
    assert(
      resolvePlatformTheme({ x: 100 }, 'unknown_biome') === 'georgetown',
      'Unknown biome should fall back to georgetown'
    );

    const expectedDeckTopY = {
      georgetown: 3,
      chewjetty: 2,
      kekloksi: 7,
      bayanlepas: 3,
      ferry: 16,
      orchard: 7,
      hive: 4
    };
    for (const [theme, deckTopY] of Object.entries(expectedDeckTopY)) {
      assert(
        PLATFORM_THEMES[theme]?.deckTopY === deckTopY,
        `Expected PLATFORM_THEMES.${theme}.deckTopY === ${deckTopY}, got ${PLATFORM_THEMES[theme]?.deckTopY}`
      );
    }

    const makePlatformSpy = () => {
      const fills = [];
      const drawImages = [];
      const base = makeMockCanvas(512, 288).getContext('2d');
      let currentFill = '';
      const ctx = {
        ...base,
        set fillStyle(v) {
          currentFill = String(v);
        },
        get fillStyle() {
          return currentFill;
        },
        fillRect(x, y, w, h) {
          fills.push({ x, y, w, h, color: currentFill });
        },
        drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh) {
          drawImages.push({ img, sx, sy, sw, sh, dx, dy, dw, dh, fillsBefore: fills.length });
        }
      };
      return { ctx, fills, drawImages };
    };

    for (let m = 0; m < 5; m++) {
      const stage = buildCampaignStage(m);
      const biome = stage.meta.biome;
      for (const pl of stage.platforms) {
        const spy = makePlatformSpy();
        renderStagePlatforms(spy.ctx, [pl], pl.x - 40, biome, 0.25);
        assert(spy.fills.length > 0, `Fallback mode should draw platform & supports for mission ${m + 1}`);
        if (biome === 'balik_pulau') {
          assert(
            !spy.fills.some((f) => f.color === '#a3e635' || f.color === '#84cc16'),
            'Balik Pulau fallback must not use pulsing neon lime strips'
          );
        }
        if (biome !== 'bayan_lepas') {
          assert(
            !spy.fills.some((f) => f.color === '#ffbe0b'),
            `Biome ${biome} fallback must not use Bayan Lepas hazard yellow`
          );
        }
      }
    }

    const mockDims = {
      georgetown: { w: 208, h: 82 },
      chewjetty: { w: 208, h: 108 },
      kekloksi: { w: 220, h: 45 },
      bayanlepas: { w: 208, h: 43 },
      ferry: { w: 220, h: 83 },
      orchard: { w: 220, h: 95 },
      hive: { w: 220, h: 83 }
    };
    const savedSprites = {};
    for (const cfg of Object.values(PLATFORM_THEMES)) {
      savedSprites[cfg.key] = hdAssets.sprites[cfg.key];
    }
    try {
      for (const [theme, cfg] of Object.entries(PLATFORM_THEMES)) {
        const dims = mockDims[theme];
        hdAssets.sprites[cfg.key] = { normal: { width: dims.w, height: dims.h } };
      }

      const testCases = [
        { biome: 'georgetown', pl: { x: 260, y: 178, w: 86 }, theme: 'georgetown' },
        { biome: 'georgetown', pl: { x: 2560, y: 180, w: 86 }, theme: 'chewjetty' },
        { biome: 'penang_hill', pl: { x: 280, y: 176, w: 92 }, theme: 'kekloksi' },
        { biome: 'bayan_lepas', pl: { x: 740, y: 168, w: 180 }, theme: 'bayanlepas' },
        { biome: 'ferry_strait', pl: { x: 1440, y: 170, w: 116 }, theme: 'ferry' },
        { biome: 'balik_pulau', pl: { x: 840, y: 168, w: 104 }, theme: 'orchard' },
        { biome: 'balik_pulau', pl: { x: 2820, y: 170, w: 100 }, theme: 'hive' }
      ];

      for (const tc of testCases) {
        const cfg = PLATFORM_THEMES[tc.theme];
        const spy = makePlatformSpy();
        renderStagePlatforms(spy.ctx, [tc.pl], tc.pl.x - 40, tc.biome, 0);
        assert(
          spy.drawImages.length >= 3,
          `Expected >= 3 3-slice drawImage calls for ${tc.theme}, got ${spy.drawImages.length}`
        );
        assert(
          spy.drawImages[0].fillsBefore > 0,
          `Expected grounded support fillRect calls before 3-slice sprite for ${tc.theme}`
        );
        const expectedDrawY = Math.round(tc.pl.y - cfg.deckTopY * 0.5);
        const totalDrawnW = spy.drawImages.reduce((acc, call) => acc + call.dw, 0);
        assert(
          totalDrawnW === tc.pl.w,
          `Expected 3-slice total width ${tc.pl.w} for ${tc.theme}, got ${totalDrawnW}`
        );
        for (const call of spy.drawImages) {
          assert(
            call.dy === expectedDrawY,
            `Expected 3-slice dy=${expectedDrawY} for ${tc.theme}, got ${call.dy}`
          );
        }
        for (let i = 1; i < spy.drawImages.length - 1; i++) {
          const midCall = spy.drawImages[i];
          assert(
            midCall.sw === Math.round(midCall.dw * 2),
            `Expected unstretched 2:1 middle slice for ${tc.theme}, got sw=${midCall.sw}, dw=${midCall.dw}`
          );
        }
      }
    } finally {
      for (const [key, prev] of Object.entries(savedSprites)) {
        if (prev === undefined) delete hdAssets.sprites[key];
        else hdAssets.sprites[key] = prev;
      }
    }
  }

  // 25. V21-5 Chew Jetty Backdrop Crossfade, Non-Grid Water Glints & Pier Entrance Seam
  {
    assert(
      BG_MANIFEST.chewjetty === './assets/bg/bg_chewjetty.jpg',
      `Expected BG_MANIFEST.chewjetty registration, got ${BG_MANIFEST.chewjetty}`
    );
    assert(
      SPRITE_MANIFEST.prop_jetty_gate === './assets/sprites/prop_jetty_gate.png',
      `Expected SPRITE_MANIFEST.prop_jetty_gate registration, got ${SPRITE_MANIFEST.prop_jetty_gate}`
    );

    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    assert(fs.existsSync(path.join(repoRoot, 'assets/bg/bg_chewjetty.jpg')), 'Missing assets/bg/bg_chewjetty.jpg');
    assert(fs.existsSync(path.join(repoRoot, 'assets/sprites/prop_jetty_gate.png')), 'Missing assets/sprites/prop_jetty_gate.png');

    assert(computeJettyBackdropBlend(0, 512) === 0, 'Backdrop blend should be 0 well before transitionWorldX');
    assert(
      computeJettyBackdropBlend(TRANSITION_WORLD_X - 400, 512) === 0,
      'Backdrop blend should be 0 before the 200px transition window'
    );
    assert(
      Math.abs(computeJettyBackdropBlend(TRANSITION_WORLD_X - 256, 512) - 0.5) < 1e-6,
      'Backdrop blend should be 0.5 when view center aligns with transitionWorldX'
    );
    assert(
      computeJettyBackdropBlend(TRANSITION_WORLD_X, 512) === 1,
      'Backdrop blend should be 1 once view center passes transitionWorldX + 100'
    );
    assert(
      computeJettyBackdropBlend(TRANSITION_WORLD_X + 300, 512) === 1,
      'Backdrop blend should stay 1 well after transitionWorldX'
    );

    const savedGeorgetownBg = hdAssets.bgs.georgetown;
    const savedChewJettyBg = hdAssets.bgs.chewjetty;
    const savedGateSprite = hdAssets.sprites.prop_jetty_gate;
    try {
      const mockGtBg = { id: 'gt', width: 2048, height: 576 };
      const mockCjBg = { id: 'cj', width: 2048, height: 576 };
      hdAssets.bgs.georgetown = mockGtBg;
      hdAssets.bgs.chewjetty = mockCjBg;

      const makeSceneSpy = () => {
        const fills = [];
        const drawImages = [];
        const base = makeMockCanvas(512, 288).getContext('2d');
        let currentFill = '';
        let currentAlpha = 1;
        const ctx = {
          ...base,
          set fillStyle(v) {
            currentFill = String(v);
          },
          get fillStyle() {
            return currentFill;
          },
          set globalAlpha(v) {
            currentAlpha = Number(v);
          },
          get globalAlpha() {
            return currentAlpha;
          },
          fillRect(x, y, w, h) {
            fills.push({ x, y, w, h, color: currentFill, alpha: currentAlpha });
          },
          drawImage(img, ...rest) {
            drawImages.push({ img, rest, alpha: currentAlpha });
          }
        };
        return { ctx, fills, drawImages };
      };

      const earlyParallax = makeSceneSpy();
      renderPenangParallax(earlyParallax.ctx, 0, 512, 288, GROUND_Y, 0, 'georgetown');
      assert(
        earlyParallax.drawImages.length > 0 && earlyParallax.drawImages.every((d) => d.img === mockGtBg),
        'Early georgetown should draw only bg_georgetown'
      );

      const midParallax = makeSceneSpy();
      renderPenangParallax(midParallax.ctx, TRANSITION_WORLD_X - 256, 512, 288, GROUND_Y, 0, 'georgetown');
      assert(
        midParallax.drawImages.some((d) => d.img === mockGtBg && d.alpha === 1) &&
          midParallax.drawImages.some((d) => d.img === mockCjBg && Math.abs(d.alpha - 0.5) < 1e-6),
        'Mid-transition georgetown should crossfade bg_georgetown and bg_chewjetty at ~0.5 alpha'
      );
      assert(midParallax.ctx.globalAlpha === 1, 'renderPenangParallax must restore globalAlpha to 1');

      const lateParallax = makeSceneSpy();
      renderPenangParallax(lateParallax.ctx, TRANSITION_WORLD_X + 100, 512, 288, GROUND_Y, 0, 'georgetown');
      assert(
        lateParallax.drawImages.length > 0 && lateParallax.drawImages.every((d) => d.img === mockCjBg),
        'Post-transition georgetown should draw only bg_chewjetty'
      );

      const coolColors = new Set(['#90e0ef', '#caf0f8', '#e0fbfc', '#ffffff']);
      const warmColors = new Set(['#f4a261', '#ffd166', '#fde68a']);
      const seedBeforeRender = G.seed;
      const expectedNextRng = (() => {
        const s = seedBeforeRender;
        const v = rng();
        api.setSeed(s);
        return v;
      })();

      // Chew Jetty water + HD pier gate check
      hdAssets.sprites.prop_jetty_gate = { normal: { id: 'gate', width: 144, height: 142 } };
      const jettyCamX = TRANSITION_WORLD_X - 80;
      const jettySpy = makeSceneSpy();
      renderPenangGroundAndForeground(jettySpy.ctx, jettyCamX, 512, 288, GROUND_Y, 1.35, 'georgetown');

      const jettyWaterGlints = jettySpy.fills.filter((f) => f.y >= GROUND_Y + 10 && f.y < 288);
      const jettyCoolGlints = jettyWaterGlints.filter((f) => coolColors.has(f.color));
      const jettyWarmGlints = jettyWaterGlints.filter((f) => warmColors.has(f.color));
      assert(
        jettyCoolGlints.length >= 12,
        `Expected >= 12 cool water glints in Chew Jetty, got ${jettyCoolGlints.length}`
      );
      assert(
        jettyWarmGlints.length < jettyWaterGlints.length * 0.45,
        `Warm sunset glints should be localized under sun column, got ${jettyWarmGlints.length}/${jettyWaterGlints.length}`
      );
      const yellowWaterDashes = jettyWaterGlints.filter((f) => f.color === '#ffd166' && f.w === 6 && f.h === 1);
      const regular18Spacing =
        yellowWaterDashes.length >= 4 &&
        yellowWaterDashes.every((f, idx) => idx === 0 || Math.abs(f.x - yellowWaterDashes[idx - 1].x - 18) <= 2);
      assert(!regular18Spacing, 'Chew Jetty water must not emit regular 18px #ffd166 dashes');

      const expectedGateX = Math.round(TRANSITION_WORLD_X - jettyCamX) - 20;
      const hdGateCall = jettySpy.drawImages.find((d) => d.img?.id === 'gate');
      assert(Boolean(hdGateCall), 'Expected prop_jetty_gate sprite draw call at Chew Jetty entrance');
      assert(
        hdGateCall.rest[4] === expectedGateX &&
          hdGateCall.rest[5] === GROUND_Y + 1 - 71 &&
          hdGateCall.rest[6] === 72 &&
          hdGateCall.rest[7] === 71,
        `Expected 0.5x gate draw at (${expectedGateX}, ${GROUND_Y + 1 - 71}, 72, 71), got ${JSON.stringify(hdGateCall.rest)}`
      );

      // Fallback pier gate check when HD sprite is absent
      delete hdAssets.sprites.prop_jetty_gate;
      const fallbackSpy = makeSceneSpy();
      renderPenangGroundAndForeground(fallbackSpy.ctx, jettyCamX, 512, 288, GROUND_Y, 1.35, 'georgetown');
      const fallbackGateFills = fallbackSpy.fills.filter(
        (f) => f.x >= expectedGateX && f.x <= expectedGateX + 72 && f.y >= GROUND_Y - 71 && f.y < GROUND_Y
      );
      assert(
        fallbackGateFills.length >= 8,
        `Expected procedural pier gate fallback geometry at x=${expectedGateX}, got ${fallbackGateFills.length} rects`
      );

      // Ferry Strait water glints: cool highlights only, zero #ffd166 dashes
      const ferrySpy = makeSceneSpy();
      renderPenangGroundAndForeground(ferrySpy.ctx, 200, 512, 288, GROUND_Y, 1.35, 'ferry_strait');
      const ferryWaterGlints = ferrySpy.fills.filter((f) => f.y >= GROUND_Y + 10 && f.y < 288);
      const ferryCoolGlints = ferryWaterGlints.filter((f) => coolColors.has(f.color));
      const ferryYellowGlints = ferryWaterGlints.filter((f) => f.color === '#ffd166');
      assert(
        ferryCoolGlints.length >= 16,
        `Expected >= 16 cool water glints in Ferry Strait, got ${ferryCoolGlints.length}`
      );
      assert(
        ferryYellowGlints.length === 0,
        `Ferry Strait water must have zero #ffd166 dashes, got ${ferryYellowGlints.length}`
      );

      // Verify simulation PRNG state untouched by rendering
      assert(G.seed === seedBeforeRender, 'Rendering must not mutate PRNG seed');
      assert(rng() === expectedNextRng, 'Rendering must not consume rng() values');
      api.setSeed(seedBeforeRender);

      // Verify WebGL2 water shader no longer uses periodic sampleUv.x * 56.0 yellow grid
      assert(
        !COMPOSITOR_FRAGMENT_SHADER.includes('sampleUv.x * 56.0'),
        'WebGL2 water shader must not use periodic sampleUv.x * 56.0 glints'
      );
      assert(
        !COMPOSITOR_FRAGMENT_SHADER.includes('uAtmoMode == 0 ? vec3(1.0, 0.80, 0.42)'),
        'WebGL2 water shader must not apply full-width yellow tint across uAtmoMode == 0'
      );
    } finally {
      if (savedGeorgetownBg === undefined) delete hdAssets.bgs.georgetown;
      else hdAssets.bgs.georgetown = savedGeorgetownBg;
      if (savedChewJettyBg === undefined) delete hdAssets.bgs.chewjetty;
      else hdAssets.bgs.chewjetty = savedChewJettyBg;
      if (savedGateSprite === undefined) delete hdAssets.sprites.prop_jetty_gate;
      else hdAssets.sprites.prop_jetty_gate = savedGateSprite;
    }
  }

  // 24. Input feel, burn DoT, Mission 1 lessons, 2P co-op, mute persistence, synergy planning
  {
    api.clearInputState();
    G.attractMode = false;
    G.coopEnabled = false;
    api.setSeed(8801);
    api.loadMission(0, 'ah_keong');
    api.clearInputState();

    const groundedY = G.hero.y;
    G.hitstop = 0.12;
    globalThis.window.dispatchEvent('keydown', { code: 'KeyK', preventDefault() {} });
    api.stepFrames(1);
    assert(
      G.hero.y === groundedY && G.hero.vy === 0 && G.hitstop > 0,
      `Jump pressed during hitstop must not be consumed early (y=${G.hero.y}, vy=${G.hero.vy}, hitstop=${G.hitstop})`
    );
    globalThis.window.dispatchEvent('keyup', { code: 'KeyK' });
    api.stepFrames(12);
    assert(
      G.hero.vy < -200,
      `Jump pressed during hitstop must buffer and release, got vy=${G.hero.vy}`
    );

    api.loadMission(0, 'ah_keong');
    api.clearInputState();
    G.hitstop = 0.1;
    G.flail.state = 'idle';
    globalThis.window.dispatchEvent('keydown', { code: 'KeyJ', preventDefault() {} });
    api.stepFrames(1);
    assert(G.flail.state === 'idle', `Swing must wait out hitstop, got state=${G.flail.state}`);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyJ' });
    api.stepFrames(10);
    assert(G.flail.state !== 'idle', `Buffered swing must start after hitstop, got state=${G.flail.state}`);

    api.loadMission(0, 'ah_keong');
    api.clearInputState();
    globalThis.window.dispatchEvent('keydown', { code: 'KeyD', preventDefault() {} });
    assert(isKeyDown('KeyD') === true, 'Expected KeyD to be held before blur');
    globalThis.window.dispatchEvent('blur');
    assert(isKeyDown('KeyD') === false, 'Blur must release held movement keys');
    api.stepFrames(4);
    assert(Math.abs(G.hero.vx) < 1, `Hero must not keep moving after blur, vx=${G.hero.vx}`);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyD' });

    api.openTitlePreview();
    api.clearInputState();
    G.attractMode = false;
    G.menuIndex = 0;
    globalThis.window.dispatchEvent('keydown', { code: 'KeyS', preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyS' });
    assert(G.menuIndex === 1, `Keyboard should move title selection to 1, got ${G.menuIndex}`);
    const menuCanvas = {
      getBoundingClientRect() {
        return { left: 0, top: 0, width: 512, height: 288 };
      }
    };
    handleCanvasMouseMove({ clientX: 200, clientY: 100 }, menuCanvas);
    api.stepFrames(1);
    assert(G.menuIndex === 0, `Mouse movement should retarget title selection, got ${G.menuIndex}`);
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keydown', { code: 'KeyS', preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'KeyS' });
    assert(
      G.menuIndex === 1,
      `Stationary mouse hover must not override keyboard selection, got ${G.menuIndex}`
    );
    api.stepFrames(2);
    assert(G.menuIndex === 1, `Selection must stay on the keyboard item while the mouse is still, got ${G.menuIndex}`);
    handleCanvasMouseMove({ clientX: 210, clientY: 168 }, menuCanvas);
    api.stepFrames(1);
    assert(G.menuIndex === 2, `A real mouse move should update selection, got ${G.menuIndex}`);

    api.setSeed(8802);
    G.coopEnabled = false;
    G.attractMode = false;
    api.loadMission(0, 'ah_keong');
    api.clearInputState();
    for (const w of G.waves) w.spawned = true;
    G.enemies.length = 0;
    spawnEnemy({ type: 'mars_grunt', x: 420, y: GROUND_Y });
    const burning = G.enemies[0];
    burning.hp = 180;
    burning.burnTimer = 2.4;
    burning.burnTick = 0;
    const burnHp = burning.hp;
    api.stepFrames(31);
    assert(burning.burnTimer < 2.4, `burnTimer must tick down, got ${burning.burnTimer}`);
    assert(burning.hp <= burnHp - 6, `Burn DoT should deal at least 6 damage, hp ${burnHp} -> ${burning.hp}`);
    const burnCtx = makeMockCanvas(1024, 576).getContext('2d');
    renderScene(burnCtx, 1024, 576);

    api.loadMission(0, 'ah_keong');
    assert(
      G.m1Cues && G.m1Cues.spinAlpha === 0 && G.m1Cues.switchAlpha === 0 && G.m1Cues.igniteAlpha === 0,
      'Mission 1 advanced cues should start hidden'
    );
    api.setInputState({ keys: { KeyD: true, KeyJ: true }, justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.setInputState({ keys: { KeyD: true, KeyJ: true } });
    api.stepFrames(36);
    api.clearInputState();
    assert(G.m1Cues.swung === true && G.m1Cues.spun === true, 'Holding J should teach and register the spin');
    assert(G.m1Cues.spinAlpha > 0 || G.m1Cues.switchAlpha > 0, 'Spin lesson should have appeared before or as it completes');
    G.m1Cues.spinAlpha = 0;
    G.m1Cues.spinDismissed = true;
    G.hero.durianType = 'redprawn';
    api.stepFrames(24);
    assert(G.m1Cues.switched === true, 'Changing durian variety should complete the switch lesson');
    assert(G.m1Cues.igniteAlpha > 0.25, `Ignite lesson should appear after the switch lesson, alpha=${G.m1Cues.igniteAlpha}`);
    triggerThermobaricCombo(G.hero.x + 30, GROUND_Y - 10, 36);
    assert(G.m1Cues.ignited === true, 'Thermobaric combo should complete the ignite lesson');
    renderScene(makeMockCanvas(1024, 576).getContext('2d'), 1024, 576);

    const futurePlans = getPerkSynergyPlans('orbit_satellites', []);
    assert(futurePlans.length >= 2, `Expected orbit perk to preview multiple synergies, got ${futurePlans.length}`);
    assert(futurePlans.every((plan) => plan.ready === false), 'Future synergies must be listed before either partner is owned');
    const mixedPlans = getPerkSynergyPlans('triple_deflect', [{ id: 'thunder_coil' }]);
    assert(
      mixedPlans[0] && mixedPlans[0].ready === true && mixedPlans[0].synergy.id === 'voltaic_parry',
      'Ready synergy should sort ahead of future plans'
    );
    assert(
      mixedPlans.some((plan) => plan.synergy.id === 'solar_aegis' && plan.ready === false),
      'Unowned partner synergy should still be previewed'
    );

    api.setSeed(8803);
    G.coopEnabled = true;
    G.attractMode = false;
    api.loadMission(0, 'ah_keong');
    api.clearInputState();
    for (const w of G.waves) w.spawned = true;
    G.enemies.length = 0;
    G.bullets.length = 0;
    spawnEnemy({ type: 'kamikaze_jelly', x: 300, y: 120 });
    const jelly = G.enemies.find((e) => e.type === 'kamikaze_jelly');
    G.hero.x = 80;
    G.hero.y = GROUND_Y;
    G.coopHero.x = 470;
    G.coopHero.y = GROUND_Y;
    G.hero.hp = G.hero.maxHp;
    G.coopHero.hp = G.coopHero.maxHp;
    const jellyStart = jelly.x;
    api.stepFrames(18);
    assert(jelly.hp > 0 && jelly.x > jellyStart + 6, `Enemy AI should chase nearer 2P, x ${jellyStart} -> ${jelly.x}`);

    G.enemies.length = 0;
    G.bullets.length = 0;
    G.revives = 0;
    G.hero.invuln = 0;
    G.hero.hp = 6;
    G.coopHero.invuln = 0;
    G.coopHero.hp = G.coopHero.maxHp;
    hurtPlayer(G.hero, 40);
    assert(G.state === 'playing' && G.hero.hp <= 0, `1P down must not end the run while 2P lives (state=${G.state})`);
    G.coopHero.x = G.hero.x;
    G.coopHero.y = G.hero.y;
    api.stepFrames(70);
    assert(G.state === 'playing' && G.hero.hp > 0, `Standing beside a downed partner should revive them, hp=${G.hero.hp}`);

    api.clearInputState();
    const beforeVariety = G.coopHero.durianType;
    globalThis.window.dispatchEvent('keydown', { code: 'NumpadAdd', preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'NumpadAdd' });
    assert(
      G.coopHero.durianType !== beforeVariety,
      `2P Numpad+ should cycle durians, stayed on ${G.coopHero.durianType}`
    );
    globalThis.window.dispatchEvent('keydown', { code: 'Numpad7', preventDefault() {} });
    api.stepFrames(1);
    globalThis.window.dispatchEvent('keyup', { code: 'Numpad7' });
    assert(G.coopHero.durianType === 'redprawn', `2P Numpad7 should select red prawn, got ${G.coopHero.durianType}`);

    G.coins = 120;
    G.perkDraftChoices = [];
    G.shopIndex = 0;
    G.state = 'shop';
    G.hero.hp = 20;
    G.coopHero.hp = 11;
    const coopRations = G.coopHero.pulpRations;
    const coopMusang = G.coopHero.ammo.musang;
    api.setInputState({ justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.clearInputState();
    assert(G.hero.hp >= 90, `Shop feast should heal 1P, hp=${G.hero.hp}`);
    assert(G.coopHero.hp >= 80, `Shop feast should heal 2P, hp=${G.coopHero.hp}`);
    assert(G.coopHero.pulpRations === coopRations + 2, 'Shop feast should restock 2P rations');
    G.shopIndex = 1;
    G.state = 'shop';
    api.setInputState({ justPressed: { KeyJ: true } });
    api.stepFrames(1);
    api.clearInputState();
    assert(G.coopHero.ammo.musang === coopMusang + 14, `Shop ammo crate should refill 2P, got ${G.coopHero.ammo.musang}`);

    G.enemies.length = 0;
    G.bullets.length = 0;
    G.state = 'playing';
    G.revives = 1;
    G.coopHero.hp = 5;
    G.coopHero.invuln = 0;
    hurtPlayer(G.coopHero, 40);
    assert(
      G.state === 'playing' && G.revives === 0 && G.coopHero.hp === G.coopHero.maxHp,
      `Revive token should full-heal 2P, hp=${G.coopHero && G.coopHero.hp} revives=${G.revives} state=${G.state}`
    );
    G.revives = 0;
    G.hero.hp = 4;
    G.hero.invuln = 0;
    G.coopHero.hp = 4;
    G.coopHero.invuln = 0;
    hurtPlayer(G.hero, 30);
    assert(G.state === 'playing', 'Downing 1P first should leave 2P to fight');
    hurtPlayer(G.coopHero, 30);
    assert(G.state === 'gameover', 'The run should end only after both co-op heroes are down');

    const savedPrefs = globalThis.localStorage.getItem(PREFS_KEY);
    if (sfx.muted) sfx.toggleMute();
    assert(sfx.toggleMute() === true, 'Mute toggle should return true');
    const mutedPrefs = JSON.parse(globalThis.localStorage.getItem(PREFS_KEY) || '{}');
    assert(mutedPrefs.muted === true, `Mute must persist in localStorage, got ${globalThis.localStorage.getItem(PREFS_KEY)}`);
    assert(sfx.toggleMute() === false, 'Second toggle should unmute');
    assert(JSON.parse(globalThis.localStorage.getItem(PREFS_KEY)).muted === false, 'Unmute must persist');
    globalThis.localStorage.setItem(PREFS_KEY, JSON.stringify({ reduceFlashing: true, muted: true }));
    applyAudioPrefs();
    assert(sfx.muted === true && loadPrefs().muted === true, 'applyAudioPrefs should restore a saved mute');
    globalThis.localStorage.setItem(PREFS_KEY, JSON.stringify({ reduceFlashing: false, muted: false }));
    applyAudioPrefs();
    assert(sfx.muted === false, 'applyAudioPrefs should clear mute');

    const realStorage = globalThis.localStorage;
    globalThis.localStorage = {
      getItem() {
        throw new Error('storage blocked');
      },
      setItem() {
        throw new Error('storage blocked');
      }
    };
    assert(loadPrefs().muted === false && loadPrefs().reduceFlashing === false, 'Broken storage should fall back safely');
    sfx.toggleMute();
    globalThis.localStorage = realStorage;
    if (sfx.muted) sfx.toggleMute();
    if (savedPrefs === null) {
      if (globalThis.localStorage._store) delete globalThis.localStorage._store[PREFS_KEY];
    } else {
      globalThis.localStorage.setItem(PREFS_KEY, savedPrefs);
    }
    applyAudioPrefs();

    api.openShopPreview();
    G.runPerks = [];
    G.perkDraftChoices = [
      RUN_PERKS.find((p) => p.id === 'orbit_satellites'),
      RUN_PERKS.find((p) => p.id === 'frost_heart'),
      RUN_PERKS.find((p) => p.id === 'slug_mechanic')
    ];
    G.shopIndex = 0;
    const futureText = [];
    const futureBase = makeMockCanvas(1024, 576).getContext('2d');
    const futureCtx = {
      ...futureBase,
      canvas: { width: 1024, height: 576 },
      fillText(txt) {
        futureText.push(String(txt));
      }
    };
    renderUI(futureCtx, 1024, 576);
    assert(
      futureText.some((t) => t.startsWith('NEXT:')),
      `Perk cards should preview future synergies before the partner is owned, saw=${JSON.stringify(futureText)}`
    );

    G.coopEnabled = false;
    G.coopHero = null;
    G.coopFlail = null;
    api.clearInputState();
    G.attractMode = false;
  }

  console.log(
    `[OK] Regression suite passed: ${tel.simSteps} simSteps | determinism, 5 missions/bosses (P1+P2), 3 heroes, 6 durians, 3 chemical reactions, vehicles, shop, endless (W1/W5), 5-boss rush, telemetry, canvas2d fallback, FX presets, dynamic lighting, [V] cycling, water regions, shockwaves, chromaPulse, Verlet chain physics, hybrid hero/vehicle animation, destructible Penang props, rigid-body debris, blast-reactive overhead cables, DSPSynth engine, ${bgmStressSummary.seconds}s 8-track AdaptiveBGM (${bgmStressSummary.voices} voices, peak=${bgmStressSummary.peakVoices}/${MAX_ACTIVE_VOICES}, buffers=${bgmStressSummary.buffers}), ${combinedStressSummary.seconds}s combined BGM+Foley/Voice (${combinedStressSummary.voices} voices, ${combinedStressSummary.cues} cues, ${combinedStressSummary.announcements} announcements, peak=${combinedStressSummary.peakVoices}/${MAX_ACTIVE_VOICES}, buffers=${combinedStressSummary.buffers}), director camera, comic-slash boss intros, breakable boss parts, attack telegraphs, slow-mo finishers, M5.2 game-feel polish, M5.3 6 transformative perks + Kopitiam synergies, M6.1 Attract Mode (61s/3660f in ${attractSummary.runtimeMs}ms, maxX=${attractSummary.maxHeroX}, score=${attractSummary.maxScore}, combo=${attractSummary.maxCombo}, swings=${attractSummary.sawSwings}, deflects=${attractSummary.sawDeflect}, thermo=${attractSummary.sawThermobaric}, veh=${attractSummary.sawVehicleMount}/${attractSummary.sawVehicleEject}) & M6.2 HUD portraits/combo/F3 telemetry verified.`
  );
}
