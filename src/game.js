import { sfx } from './audio.js?v=5';
import { initHDAssets } from './assets.js?v=5';
import {
  pxRect,
  getArtCache,
  drawPenangBackground,
  drawPlatforms,
  drawGround,
  drawHero,
  drawVehicle,
  drawDurianFlail,
  drawDurianBall,
  drawPOWUncle,
  drawEnemy,
  drawProp
} from './sprites.js?v=5';
import {
  DURIAN_ORDER,
  DURIAN_VARIETIES,
  GROUND_Y,
  CAMPAIGN_STAGES,
  buildCampaignStage,
  buildEndlessArena,
  buildBossRushArena
} from './world.js?v=5';
import {
  HEROES,
  DIFFICULTIES,
  RUN_PERKS,
  SHOP_ITEMS,
  META_UPGRADES,
  ACHIEVEMENTS,
  CODEX_ENTRIES,
  loadSaveData,
  writeSaveData,
  getUpgradeCost,
  unlockAchievement
} from './progression.js?v=5';
import { drawHUD, drawOverlay } from './ui.js?v=5';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

initHDAssets();

// Logical arcade coordinate space remains 512x288 while rendering onto a 2x HD 1024x576 canvas!
const W = 512;
const H = 288;
const GRAVITY = 690;

// Input state
const keys = {};
const justPressed = {};
const mouse = {
  x: W / 2,
  y: H / 2,
  leftDown: false,
  leftJust: false,
  rightJust: false,
  active: false
};

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }
  if (!keys[e.code]) {
    justPressed[e.code] = true;
  }
  keys[e.code] = true;
  sfx.init();
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
  mouse.y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
  mouse.active = true;
});

canvas.addEventListener('mousedown', (e) => {
  e.preventDefault();
  sfx.init();
  mouse.active = true;
  if (e.button === 0) {
    mouse.leftDown = true;
    mouse.leftJust = true;
  } else if (e.button === 2) {
    mouse.rightJust = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.leftDown = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Persistent Save State
const save = loadSaveData();

// Core Game State
let state = 'title';
// 'title' | 'select' | 'map_intro' | 'playing' | 'stage_clear' | 'shop' | 'upgrades' | 'codex' | 'paused' | 'victory' | 'gameover'
let mode = 'campaign'; // 'campaign' | 'endless' | 'boss_rush'
let time = 0;
let hitstop = 0;
let shakeTime = 0;
let shakeMag = 0;
let camX = 0;
let levelLength = 3300;
let currentBiome = 'georgetown';

let menuIndex = 0;
let selectedHeroIdx = 0;
let difficultyIdx = 1; // Arcade default
let coopEnabled = false;
let startStageIdx = 0;
let stageIndex = 0;
let endlessWave = 1;
let shopIndex = 0;
let pauseIndex = 0;
let codexTab = 0;
let mapIntroTimer = 0;

let score = 0;
let coins = 0;
let revives = 0;
let combo = 0;
let comboTimer = 0;
let maxStageCombo = 0;
let bestRunCombo = 0;
let stagePowsRescued = 0;
let lastClearCoins = 0;
let lastClearStars = 0;
let runStarsEarned = 0;
let pendingAirdrop = null; // 'trishaw_slug' | 'wok_mech' | null

let bannerText = '';
let bannerTimer = 0;
let toastText = '';
let toastTimer = 0;
let bossTitle = '';

let runPerks = [];
let perkDraftChoices = [];

let hero = null;
let flail = null;
let coopHero = null;
let coopFlail = null;

let platforms = [];
let vehicles = [];
let enemies = [];
let bullets = [];
let friendlyProjectiles = [];
let enemyMortars = [];
let lightningArcs = [];
let gasClouds = [];
let firePools = [];
let bombs = [];
let pickups = [];
let particles = [];
let explosions = [];
let debrisList = [];
let popups = [];
let shockwaves = [];
let props = [];
let pows = [];
let waves = [];
let bossRef = null;
let endlessSpawnDone = false;

function hasPerk(id) {
  return runPerks.some((p) => p.id === id);
}

function triggerAchievement(achId) {
  unlockAchievement(save, achId, (def) => {
    toastText = def.name;
    toastTimer = 3.4;
    sfx.pickup();
  });
}

function addShake(mag, dur = 0.16) {
  shakeMag = Math.max(shakeMag, mag);
  shakeTime = Math.max(shakeTime, dur);
}

function addPopup(x, y, text, color = '#ffd166', scale = 1) {
  popups.push({ x, y, vy: -34, text, color, life: 0.95, maxLife: 0.95, scale });
}

function addCombo(hits = 1) {
  combo += hits;
  comboTimer = 3.8;
  if (combo > maxStageCombo) maxStageCombo = combo;
  if (combo > bestRunCombo) bestRunCombo = combo;
  if (combo >= 30) triggerAchievement('combo_30');
}

function spawnParticles(x, y, count, colors, speedMin = 30, speedMax = 150, grav = 320, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 35,
      grav,
      size: Math.max(1, Math.round(size * (0.6 + Math.random() * 0.8))),
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0.3 + Math.random() * 0.45
    });
  }
}

function spawnSNKExplosion(x, y, count = 3, spread = 18, scale = 1.0, style = 'fire') {
  for (let i = 0; i < count; i++) {
    explosions.push({
      x: x + (i === 0 ? 0 : (Math.random() - 0.5) * spread * 2),
      y: y + (i === 0 ? 0 : (Math.random() - 0.5) * spread * 1.4),
      delay: i * 0.06,
      frameTimer: 0,
      frame: 0,
      style,
      scale: scale * (i === 0 ? 1.15 : 0.8 + Math.random() * 0.35)
    });
  }
}

function spawnDebris(x, y, kind, count = 3) {
  for (let i = 0; i < count; i++) {
    debrisList.push({
      x: x + (Math.random() - 0.5) * 12,
      y: y - 6 - Math.random() * 10,
      vx: (Math.random() - 0.5) * 230,
      vy: -130 - Math.random() * 140,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 16,
      kind,
      bounces: 2,
      life: 1.7 + Math.random() * 0.8
    });
  }
}

function createHeroEntity(heroId, x, playerIndex = 0) {
  const def = HEROES.find((h) => h.id === heroId) || HEROES[0];
  const vitLv = save.upgrades.vitality || 0;
  const ammoLv = save.upgrades.starting_ammo || 0;
  const rationLv = save.upgrades.ration_pouch || 0;
  const diff = DIFFICULTIES[difficultyIdx] || DIFFICULTIES[1];

  const maxHp = def.hp + vitLv * 12;
  const startSpecial = 12 + ammoLv * 5;
  const bonusRation = diff.id === 'casual' ? 2 : 0;

  return {
    playerIndex,
    heroId: def.id,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    jumpsLeft: def.maxJumps,
    maxJumps: def.maxJumps,
    dropTimer: 0,
    stepDustTimer: 0,
    hp: maxHp,
    maxHp,
    shield: 0,
    invuln: 0,
    heat: 0,
    overheatTimer: 0,
    burpTimer: 0,
    eatAnim: 0,
    swingCount: 0,
    vehicle: null,
    durianType: 'kampung',
    ammo: {
      kampung: Infinity,
      musang: startSpecial,
      bio: startSpecial,
      redprawn: startSpecial,
      blackthorn: 8 + ammoLv * 4,
      bamboo: 8 + ammoLv * 4
    },
    bioBombs: 5 + rationLv,
    pulpRations: 3 + rationLv + bonusRation
  };
}

function createFlailFor(h) {
  return {
    x: h.x - 16,
    y: h.y - 16,
    vx: 0,
    vy: 0,
    state: 'idle',
    timer: 0,
    spinTime: 0,
    spinSoundTick: 0,
    aimAngle: 0,
    angle: 0,
    radius: 9,
    speed: 0,
    handOffsetX: 8,
    hitSet: new Set(),
    trail: []
  };
}

function spawnVehicleEntity(def) {
  const mechMult = hasPerk('slug_mechanic') ? 1.6 : 1.0;
  const baseHp = def.type === 'wok_mech' ? 165 : 125;
  const maxHp = Math.round(baseHp * mechMult);
  return {
    type: def.type,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    facing: 1,
    aimAngle: 0,
    onGround: true,
    hp: maxHp,
    maxHp,
    fireCd: 0,
    mortarCd: 0,
    muzzleTimer: 0,
    hitFlash: 0,
    rider: null,
    ejecting: false,
    ejectTimer: 0
  };
}

function clearStageArrays() {
  platforms = [];
  vehicles = [];
  enemies = [];
  bullets = [];
  friendlyProjectiles = [];
  enemyMortars = [];
  lightningArcs = [];
  gasClouds = [];
  firePools = [];
  bombs = [];
  pickups = [];
  particles = [];
  explosions = [];
  debrisList = [];
  popups = [];
  shockwaves = [];
  props = [];
  pows = [];
  waves = [];
  bossRef = null;
}

function startNewRun() {
  const chosenHero = HEROES[selectedHeroIdx] || HEROES[0];
  score = 0;
  combo = 0;
  comboTimer = 0;
  bestRunCombo = 0;
  runStarsEarned = 0;
  runPerks = [];
  perkDraftChoices = [];
  pendingAirdrop = null;

  const vipLv = save.upgrades.kopitiam_vip || 0;
  const credLv = save.upgrades.arcade_credits || 0;
  coins = vipLv * 25;
  revives = credLv;

  hero = createHeroEntity(chosenHero.id, 76, 0);
  flail = createFlailFor(hero);

  if (coopEnabled) {
    const p2Hero = HEROES[(selectedHeroIdx + 1) % HEROES.length];
    coopHero = createHeroEntity(p2Hero.id, 52, 1);
    coopFlail = createFlailFor(coopHero);
  } else {
    coopHero = null;
    coopFlail = null;
  }

  save.heroesPlayed[chosenHero.id] = true;
  if (HEROES.every((h) => save.heroesPlayed[h.id])) {
    triggerAchievement('all_heroes');
  }
  writeSaveData(save);

  if (mode === 'campaign') {
    stageIndex = startStageIdx;
    state = 'map_intro';
    mapIntroTimer = 3.2;
    sfx.bgm.play('title');
  } else if (mode === 'endless') {
    endlessWave = 1;
    loadEndlessWave(1);
  } else if (mode === 'boss_rush') {
    stageIndex = 0;
    loadBossRushStage(0);
  }
}

function prepareHeroForStage(h, f, spawnX) {
  if (!h) return;
  h.x = spawnX;
  h.y = GROUND_Y;
  h.vx = 0;
  h.vy = 0;
  h.onGround = true;
  h.vehicle = null;
  h.invuln = 1.0;
  if (h.hp <= 0) h.hp = Math.round(h.maxHp * 0.6);
  if (hasPerk('nyonya_shield')) h.shield = 30;
  if (hasPerk('thermobaric_master')) h.bioBombs += 2;
  f.x = h.x - 16;
  f.y = h.y - 16;
  f.state = 'idle';
  f.trail = [];
}

function loadCampaignMission(idx) {
  clearStageArrays();
  stageIndex = idx;
  camX = 0;
  hitstop = 0;
  shakeTime = 0;
  maxStageCombo = 0;
  stagePowsRescued = 0;

  const built = buildCampaignStage(idx);
  levelLength = built.meta.length;
  currentBiome = built.meta.biome;
  bossTitle = built.meta.bossTitle;

  platforms = built.platforms.map((p) => ({ ...p }));
  vehicles = built.vehicles.map((v) => spawnVehicleEntity(v));
  if (pendingAirdrop) {
    vehicles.unshift(spawnVehicleEntity({ x: 135, y: GROUND_Y, type: pendingAirdrop }));
    pendingAirdrop = null;
  }
  props = built.props.map((p) => ({ ...p, hitFlash: 0 }));
  pows = built.pows.map((p) => ({ ...p }));
  waves = built.waves.map((w) => ({ ...w, spawned: false }));

  prepareHeroForStage(hero, flail, 76);
  if (coopHero) prepareHeroForStage(coopHero, coopFlail, 52);

  bannerText = `${built.meta.code}: ${built.meta.name}`;
  bannerTimer = 3.2;
  state = 'playing';
  sfx.bgm.play(built.meta.bgm);
  sfx.announce(`MISSION ${idx + 1}, START!`, 0.78, 1.12);
}

function loadEndlessWave(waveNum) {
  clearStageArrays();
  endlessWave = waveNum;
  camX = 0;
  maxStageCombo = 0;

  const arena = buildEndlessArena(waveNum);
  levelLength = arena.length;
  currentBiome = arena.biome;
  bossTitle = `ENDLESS OVERLORD · WAVE ${waveNum}`;

  platforms = arena.platforms;
  props = arena.props.map((p) => ({ ...p, hitFlash: 0 }));
  if (pendingAirdrop) {
    vehicles.push(spawnVehicleEntity({ x: 210, y: GROUND_Y, type: pendingAirdrop }));
    pendingAirdrop = null;
  } else if (waveNum % 4 === 2) {
    vehicles.push(spawnVehicleEntity({ x: 240, y: GROUND_Y, type: waveNum >= 6 ? 'wok_mech' : 'trishaw_slug' }));
  }

  prepareHeroForStage(hero, flail, 360);
  if (coopHero) prepareHeroForStage(coopHero, coopFlail, 330);

  for (const ed of arena.enemies) spawnEnemy(ed);
  endlessSpawnDone = true;

  bannerText = `汕头街无尽狂潮 · WAVE ${waveNum}!!`;
  bannerTimer = 2.6;
  state = 'playing';
  sfx.bgm.play(arena.bgm);
  if (waveNum >= 10) triggerAchievement('endless_10');
}

function loadBossRushStage(idx) {
  clearStageArrays();
  stageIndex = idx;
  camX = 0;
  const arena = buildBossRushArena(idx);
  levelLength = arena.length;
  currentBiome = arena.biome;
  bossTitle = arena.meta.bossTitle;
  platforms = arena.platforms;
  props = arena.props.map((p) => ({ ...p, hitFlash: 0 }));
  if (pendingAirdrop) {
    vehicles.push(spawnVehicleEntity({ x: 160, y: GROUND_Y, type: pendingAirdrop }));
    pendingAirdrop = null;
  }

  prepareHeroForStage(hero, flail, 110);
  if (coopHero) prepareHeroForStage(coopHero, coopFlail, 84);

  spawnEnemy(arena.bossDef);
  bannerText = `BOSS RUSH ${idx + 1}/5: ${arena.meta.bossTitle}`;
  bannerTimer = 3.0;
  state = 'playing';
  sfx.bgm.play('boss');
}

// Initialize idle background preview on Title screen!
function initTitlePreview() {
  clearStageArrays();
  const built = buildCampaignStage(0);
  levelLength = built.meta.length;
  currentBiome = 'georgetown';
  platforms = built.platforms;
  props = built.props.map((p) => ({ ...p, hitFlash: 0 }));
  hero = createHeroEntity('ah_keong', 120, 0);
  flail = createFlailFor(hero);
  state = 'title';
}

initTitlePreview();

// ============================================================================
// ELEMENTAL REACTIONS, PROJECTILES, ENEMIES & COMBAT HELPERS
// ============================================================================

function getBaseDamageBonus() {
  return 1 + (save.upgrades.chain_alloy || 0) * 0.06;
}

function spawnPickup(x, y, kind) {
  pickups.push({
    x,
    y: y - 10,
    vy: -135,
    kind,
    life: 18
  });
}

function awardCoins(amount, x, y) {
  const diff = DIFFICULTIES[difficultyIdx] || DIFFICULTIES[1];
  const vipMult = 1 + (save.upgrades.kopitiam_vip || 0) * 0.12;
  const gain = Math.max(1, Math.round(amount * diff.rewardMult * vipMult));
  coins += gain;
  if (x !== undefined && y !== undefined) {
    spawnParticles(x, y - 12, 4, ['#ffd166', '#ffffff'], 20, 75, 240, 2);
  }
}

function triggerThermobaricCombo(gx, gy, baseRadius) {
  const boost = hasPerk('thermobaric_master') ? 1.45 : 1.0;
  const r = Math.round(baseRadius * 1.65 * boost);
  const dmg = Math.round(88 * boost * getBaseDamageBonus());

  sfx.thermobaricBoom();
  addShake(11, 0.42);
  hitstop = Math.max(hitstop, 0.06);
  spawnSNKExplosion(gx, gy - 12, 6, 30, 1.35, 'thermobaric');
  spawnParticles(gx, gy - 10, 32, ['#a3e635', '#f72585', '#ffbe0b', '#ffffff'], 60, 250, 240, 3);
  addPopup(gx, gy - 42, '毒火沼气大轰爆!! THERMOBARIC!!', '#f72585', 1.3);
  triggerAchievement('thermobaric');

  for (const e of enemies) {
    const d = Math.hypot(e.x - gx, (e.y - e.h * 0.5) - gy);
    if (d < r + e.w * 0.45) {
      e.burnTimer = 4.0;
      e.poisonTimer = 4.0;
      damageEnemy(e, dmg, Math.sign(e.x - gx) || 1, true);
    }
  }
}

function spawnBioGasCloud(x, y, radius = 46, duration = 4.8) {
  const gy = Math.min(y, GROUND_Y - 12);
  // Check immediate Thermobaric Ignition if overlapping an existing Fire Pool!
  for (let i = firePools.length - 1; i >= 0; i--) {
    const fp = firePools[i];
    if (Math.abs(fp.x - x) < radius + fp.width * 0.5 && gy > GROUND_Y - 68) {
      firePools.splice(i, 1);
      triggerThermobaricCombo(x, GROUND_Y - 18, radius);
      return;
    }
  }

  sfx.gasBurst();
  gasClouds.push({
    x,
    y: gy,
    radius,
    life: duration,
    maxLife: duration,
    tickTimer: 0,
    puffs: Array.from({ length: 10 }, (_, idx) => ({
      ox: (Math.random() - 0.5) * radius * 1.35,
      oy: (Math.random() - 0.6) * radius * 0.85,
      r: 10 + Math.random() * 14,
      phase: idx * 0.85
    }))
  });
  addPopup(x, gy - 24, 'BAU BUSUK! 毒香弥漫!', '#a3e635');
}

function spawnFirePool(x, y = GROUND_Y, width = 52) {
  // Check immediate Thermobaric Ignition if overlapping any Bio-Gas Cloud!
  for (let i = gasClouds.length - 1; i >= 0; i--) {
    const g = gasClouds[i];
    if (Math.abs(g.x - x) < g.radius + width * 0.5) {
      const gx = g.x;
      const gr = g.radius;
      gasClouds.splice(i, 1);
      triggerThermobaricCombo(gx, GROUND_Y - 18, gr);
      return;
    }
  }

  firePools.push({
    x,
    y,
    width,
    life: 3.4,
    tick: 0
  });
}

function triggerChainLightning(startX, startY, maxTargets = 4, dmg = 28) {
  sfx.zap();
  let curX = startX;
  let curY = startY;
  const hitIds = new Set();

  for (let step = 0; step < maxTargets; step++) {
    let best = null;
    let bestD = 175;
    for (const e of enemies) {
      if (e.hp <= 0 || hitIds.has(e)) continue;
      const d = Math.hypot(e.x - curX, (e.y - e.h * 0.5) - curY);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) break;
    hitIds.add(best);
    const nx = best.x;
    const ny = best.y - best.h * 0.5;
    lightningArcs.push({ x1: curX, y1: curY, x2: nx, y2: ny, life: 0.2 });

    // Lightning breaks Riot Shields & stuns!
    if (best.shieldHp > 0) best.shieldHp = Math.max(0, best.shieldHp - dmg * 1.5);
    best.stunTimer = Math.max(best.stunTimer, 0.32);
    damageEnemy(best, dmg * (best.poisonTimer > 0 ? 1.25 : 1.0), Math.sign(nx - curX) || 1, false);
    curX = nx;
    curY = ny;
  }
}

function triggerCryoShatter(e) {
  e.freezeTimer = 0;
  sfx.freezeShatter();
  addShake(5.5, 0.18);
  spawnSNKExplosion(e.x, e.y - e.h * 0.5, 2, 12, 0.85, 'cryo');
  spawnDebris(e.x, e.y - 16, 'ice_shard', 5);
  addPopup(e.x, e.y - e.h - 8, '破冰碎裂!! SHATTER!', '#67e8f9', 1.15);
  triggerAchievement('cryo_breaker');

  if (hasPerk('frost_heart') && hero) {
    hero.hp = Math.min(hero.maxHp, hero.hp + 5);
  }

  const shardCount = hasPerk('frost_heart') ? 8 : 5;
  for (let i = 0; i < shardCount; i++) {
    const a = (i * Math.PI * 2) / shardCount;
    friendlyProjectiles.push({
      x: e.x,
      y: e.y - e.h * 0.5,
      vx: Math.cos(a) * 240,
      vy: Math.sin(a) * 240,
      r: 4,
      dmg: 22,
      color: '#67e8f9',
      life: 0.55
    });
  }
}

function triggerExplosion(x, y, radius = 68, damage = 65) {
  // Also ignite nearby Bio-Gas clouds!
  for (let i = gasClouds.length - 1; i >= 0; i--) {
    const g = gasClouds[i];
    if (Math.hypot(g.x - x, g.y - y) < radius + g.radius) {
      const gx = g.x;
      const gr = g.radius;
      gasClouds.splice(i, 1);
      triggerThermobaricCombo(gx, GROUND_Y - 18, gr);
    }
  }

  sfx.explosion(radius > 50);
  addShake(7.5, 0.3);
  hitstop = Math.max(hitstop, 0.045);
  spawnSNKExplosion(x, y - 18, 4, 22, 1.2);
  spawnDebris(x, y - 10, 'rivet', 5);
  spawnParticles(x, y - 12, 22, ['#ffbe0b', '#fb5607', '#ffffff', '#495057'], 45, 220, 280, 3);
  addPopup(x, y - 34, 'KABOOM!!', '#ff9f1c', 1.2);

  for (const e of enemies) {
    const dist = Math.hypot(e.x - x, (e.y - e.h * 0.5) - (y - 14));
    if (dist < radius + e.w * 0.4) {
      if (e.shieldHp > 0) e.shieldHp = 0;
      damageEnemy(e, damage, Math.sign(e.x - x) || 1, true);
    }
  }
}

function isBossType(t) {
  return t === 'boss' || t === 'boss_naga' || t === 'boss_wafer' || t === 'boss_leviathan' || t === 'boss_emperor';
}

function spawnEnemy(def) {
  const diff = DIFFICULTIES[difficultyIdx] || DIFFICULTIES[1];
  const endlessScale = mode === 'endless' ? 1 + (endlessWave - 1) * 0.09 : 1.0;
  const mult = diff.hpMult * endlessScale;

  const stats = {
    mars_grunt: { hp: 34, w: 22, h: 32, score: 200, coins: 4, shootCd: 1.6 + Math.random() },
    jetpack_raider: { hp: 38, w: 24, h: 34, score: 300, coins: 6, shootCd: 1.45 + Math.random() * 0.7 },
    shield_brute: { hp: 78, w: 28, h: 38, score: 520, coins: 9, shootCd: 2.0, shieldHp: 55 },
    mortar_bug: { hp: 56, w: 30, h: 26, score: 450, coins: 8, shootCd: 2.3 + Math.random() * 0.6 },
    kamikaze_jelly: { hp: 26, w: 22, h: 24, score: 280, coins: 5, shootCd: 99 },
    sniper_drone: { hp: 42, w: 24, h: 20, score: 420, coins: 7, shootCd: 2.4 },
    ufo: { hp: 44, w: 38, h: 22, score: 350, coins: 6, shootCd: 1.4 + Math.random() },
    crab_mech: { hp: 125, w: 44, h: 40, score: 850, coins: 15, shootCd: 1.8 },
    boss: { hp: 760, w: 106, h: 70, score: 10000, coins: 55, shootCd: 1.35 },
    boss_naga: { hp: 920, w: 96, h: 72, score: 12500, coins: 65, shootCd: 1.25 },
    boss_wafer: { hp: 1080, w: 104, h: 74, score: 15000, coins: 75, shootCd: 1.25 },
    boss_leviathan: { hp: 1240, w: 118, h: 78, score: 18000, coins: 85, shootCd: 1.2 },
    boss_emperor: { hp: 1550, w: 112, h: 84, score: 30000, coins: 120, shootCd: 1.1 }
  }[def.type] || { hp: 34, w: 22, h: 32, score: 200, coins: 4, shootCd: 1.8 };

  const scaledHp = Math.round(stats.hp * mult);
  const e = {
    type: def.type,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    hp: scaledHp,
    maxHp: scaledHp,
    shieldHp: stats.shieldHp ? Math.round(stats.shieldHp * mult) : 0,
    w: stats.w,
    h: stats.h,
    score: stats.score,
    coins: stats.coins,
    facing: -1,
    shootTimer: stats.shootCd,
    auxTimer: 2.8,
    aimTelegraph: 0,
    aimAngle: Math.PI,
    batted: false,
    smokeTimer: 0,
    poisonTimer: 0,
    burnTimer: 0,
    freezeTimer: 0,
    hitFlash: 0,
    stunTimer: 0,
    seed: Math.random() * 10,
    phase: 0,
    emperorMutatedAnnounced: false
  };
  enemies.push(e);
  if (isBossType(def.type)) {
    bossRef = e;
    sfx.bgm.play('boss');
    sfx.announce('WARNING! GIANT ALIEN BOSS APPROACHING!', 0.65, 1.02);
  }
}

function openKopitiamShop() {
  state = 'shop';
  shopIndex = 0;
  popups.length = 0;
  toastTimer = 0;
  sfx.bgm.play('shop');

  // Roll 3 distinct Run Perks not yet owned (or repeatable boost if almost all owned)
  const unowned = RUN_PERKS.filter((p) => !hasPerk(p.id));
  const pool = unowned.length >= 3 ? [...unowned] : [...RUN_PERKS];
  perkDraftChoices = [];
  while (perkDraftChoices.length < 3 && pool.length > 0) {
    const rIdx = Math.floor(Math.random() * pool.length);
    perkDraftChoices.push(pool.splice(rIdx, 1)[0]);
  }
}

function handleBossVictory(e) {
  sfx.explosion(true);
  addShake(14, 0.95);
  spawnSNKExplosion(e.x, e.y, 11, 52, 1.5, 'thermobaric');
  spawnDebris(e.x, e.y, 'rivet', 14);
  spawnParticles(e.x, e.y, 65, ['#ffbe0b', '#ff006e', '#a3e635', '#ffffff'], 50, 260, 200, 4);

  if (mode === 'campaign') {
    const clearAch = ['clear_m1', 'clear_m2', 'clear_m3', 'clear_m4', 'campaign_clear'][stageIndex];
    if (clearAch) triggerAchievement(clearAch);

    const diff = DIFFICULTIES[difficultyIdx] || DIFFICULTIES[1];
    const stars = Math.max(2, Math.round((2 + stageIndex) * diff.rewardMult));
    const bonusCoins = Math.round((45 + stageIndex * 15) * diff.rewardMult);

    coins += bonusCoins;
    save.stars += stars;
    runStarsEarned += stars;
    save.highestStageCleared = Math.max(save.highestStageCleared || 0, stageIndex + 1);
    save.totalScore += score;
    writeSaveData(save);

    lastClearCoins = bonusCoins;
    lastClearStars = stars;
    score += stagePowsRescued * 1000 + maxStageCombo * 120;

    if (stageIndex >= CAMPAIGN_STAGES.length - 1) {
      sfx.stageClearFanfare();
      sfx.announce('PENANG IS LIBERATED! MISSION COMPLETE!', 0.8, 1.05);
      state = 'victory';
      sfx.bgm.play('title');
    } else {
      sfx.stageClearFanfare();
      sfx.announce('MISSION COMPLETE!', 0.8, 1.08);
      state = 'stage_clear';
      sfx.bgm.play('shop');
    }
  } else if (mode === 'boss_rush') {
    const stars = 3;
    save.stars += stars;
    runStarsEarned += stars;
    coins += 65;
    writeSaveData(save);

    if (stageIndex >= CAMPAIGN_STAGES.length - 1) {
      triggerAchievement('boss_rush_clear');
      sfx.stageClearFanfare();
      state = 'victory';
      sfx.bgm.play('title');
    } else {
      openKopitiamShop();
    }
  }
}

function damageEnemy(e, dmg, knockDir = 1, isBlast = false) {
  if (e.hp <= 0) return;

  // Cryo-Frozen Shatter Combo on heavy hit!
  if (e.freezeTimer > 0 && dmg >= 26 && !isBlast) {
    dmg *= 1.45;
    triggerCryoShatter(e);
  }

  e.hp -= dmg;
  e.hitFlash = 0.11;
  addCombo(1);

  if (!isBossType(e.type)) {
    const kb = e.type === 'crab_mech' || e.type === 'shield_brute' ? 42 : 140;
    e.vx = knockDir * kb;
    if (e.type === 'mars_grunt') {
      e.vy = -88;
      e.stunTimer = 0.22;
    }
  } else if (e.type === 'boss_emperor' && !e.emperorMutatedAnnounced && e.hp < e.maxHp * 0.65) {
    e.emperorMutatedAnnounced = true;
    addShake(10, 0.5);
    bannerText = '佐贡偷吃黑刺榴莲上火变异!! JELAK MUTATION!!';
    bannerTimer = 3.2;
    sfx.announce('DANGER! EMPEROR MUTATED!', 0.62, 1.05);
    spawnSNKExplosion(e.x, e.y, 5, 34, 1.2, 'thermobaric');
  }

  if (e.hp <= 0) {
    score += e.score;
    save.totalKills = (save.totalKills || 0) + 1;
    triggerAchievement('first_blood');
    awardCoins(e.coins || 5, e.x, e.y);

    if (hasPerk('vampire_pulp') && combo >= 5) {
      awardCoins(3, e.x, e.y);
      if (Math.random() < 0.22) spawnPickup(e.x, e.y, 'pulp');
    }

    if (isBossType(e.type) && mode !== 'endless') {
      handleBossVictory(e);
    } else if (isBossType(e.type) && mode === 'endless') {
      sfx.explosion(true);
      addShake(11, 0.6);
      spawnSNKExplosion(e.x, e.y, 8, 42, 1.35);
      save.stars += 2;
      runStarsEarned += 2;
      writeSaveData(save);
      spawnPickup(e.x, GROUND_Y, 'mangosteen');
    } else if (e.type === 'crab_mech' || e.type === 'ufo' || e.type === 'sniper_drone') {
      sfx.explosion(e.type === 'crab_mech');
      spawnSNKExplosion(e.x, e.y - e.h * 0.5, e.type === 'crab_mech' ? 4 : 2, 18, 1.05);
      spawnDebris(e.x, e.y - 12, e.type === 'sniper_drone' ? 'wafer' : 'rivet', 4);
      addPopup(e.x, e.y - e.h, 'WRECKED!', '#ffbe0b');
      if (Math.random() < 0.45) {
        const dropPool = ['musang', 'blackthorn', 'bamboo', 'pulp'];
        spawnPickup(e.x, e.y, dropPool[Math.floor(Math.random() * dropPool.length)]);
      }
    } else {
      sfx.alienScream();
      spawnParticles(e.x, e.y - e.h * 0.5, 18, ['#80ed99', '#c77dff', '#b5e48c', '#ffffff'], 35, 180, 340, 3);
      const words =
        e.poisonTimer > 0
          ? ['CHOKED!', '臭晕了!', 'MELTED!']
          : ['SPLAT!', 'PADU!', 'SHIOK!', '扁他!'];
      addPopup(e.x, e.y - e.h, words[Math.floor(Math.random() * words.length)], '#ffd166');
      if (Math.random() < 0.28) {
        spawnPickup(e.x, e.y, Math.random() < 0.6 ? 'pulp' : 'bio');
      }
    }
  } else if (!isBlast) {
    addPopup(e.x + (Math.random() - 0.5) * 10, e.y - e.h - 4, `-${Math.round(dmg)}`, '#ffffff');
  }
}

function getAimAngleFor(p) {
  if (p.playerIndex === 1) {
    let kx = 0;
    let ky = 0;
    if (keys['ArrowLeft']) kx -= 1;
    if (keys['ArrowRight']) kx += 1;
    if (keys['ArrowUp']) ky -= 1;
    if (keys['ArrowDown']) ky += 1;
    if (kx !== 0 || ky !== 0) {
      if (kx === 0) return ky < 0 ? -Math.PI / 2 : Math.PI / 2;
      return Math.atan2(ky, kx);
    }
    return p.facing >= 0 ? -0.12 : Math.PI + 0.12;
  }

  let kx = 0;
  let ky = 0;
  if (keys['KeyA'] || (!coopEnabled && keys['ArrowLeft'])) kx -= 1;
  if (keys['KeyD'] || (!coopEnabled && keys['ArrowRight'])) kx += 1;
  if (keys['KeyW'] || (!coopEnabled && keys['ArrowUp'])) ky -= 1;
  if (keys['KeyS'] || (!coopEnabled && keys['ArrowDown'])) ky += 1;

  if (kx !== 0 || ky !== 0) {
    if (kx === 0) return ky < 0 ? -Math.PI / 2 : Math.PI / 2;
    return Math.atan2(ky, kx);
  }

  if (mouse.active && mouse.leftDown) {
    return Math.atan2(mouse.y - (p.y - 24), mouse.x + camX - p.x);
  }
  return p.facing >= 0 ? -0.12 : Math.PI + 0.12;
}

function cycleDurianVariety(p, slotId = null, delta = 1) {
  if (slotId) {
    if (p.ammo[slotId] > 0) {
      p.durianType = slotId;
      addPopup(p.x, p.y - 46, DURIAN_VARIETIES[slotId].name, DURIAN_VARIETIES[slotId].spikeColor);
      sfx.menuMove();
    } else {
      addPopup(p.x, p.y - 46, '该榴莲弹药用完啦!', '#ff6b6b');
    }
    return;
  }
  const idx = DURIAN_ORDER.indexOf(p.durianType);
  for (let step = 1; step <= DURIAN_ORDER.length; step++) {
    const next = DURIAN_ORDER[(idx + step * delta + DURIAN_ORDER.length * 4) % DURIAN_ORDER.length];
    if (p.ammo[next] > 0) {
      p.durianType = next;
      addPopup(p.x, p.y - 46, DURIAN_VARIETIES[next].name, DURIAN_VARIETIES[next].spikeColor);
      sfx.menuMove();
      break;
    }
  }
}

function consumeVarietyAmmo(p, amount = 1) {
  const v = p.durianType;
  if (!DURIAN_VARIETIES[v].infinite) {
    p.ammo[v] = Math.max(0, p.ammo[v] - amount);
    if (p.ammo[v] === 0) {
      p.durianType = 'kampung';
      addPopup(p.x, p.y - 46, '切回甘榜铁刺榴莲!', '#ecf39e');
    }
  }
}

function eatDurianHeal(p) {
  if (p.pulpRations <= 0) {
    if (p.durianType !== 'kampung' && p.ammo[p.durianType] >= 2) {
      p.ammo[p.durianType] -= 2;
      if (p.ammo[p.durianType] <= 0) p.durianType = 'kampung';
    } else {
      addPopup(p.x, p.y - 46, '没果肉啦! 砸档口或救阿伯!', '#ff6b6b');
      return;
    }
  } else {
    p.pulpRations--;
  }

  sfx.eatDurian();
  p.eatAnim = 0.5;
  const healAmt = hasPerk('jelak_gourmet') ? 52 : 35;
  p.hp = Math.min(p.maxHp, p.hp + healAmt);
  p.heat = Math.min(100, p.heat + 45);

  spawnDebris(p.x, p.y - 24, 'husk', 2);
  spawnParticles(p.x + p.facing * 8, p.y - 28, 12, ['#ffd60a', '#fef08a', '#65a30d'], 25, 95, 260, 3);
  addPopup(p.x, p.y - 48, `炫榴莲! +${healAmt}HP 上火UP!`, '#ff758f');

  if (p.heat >= 100 && p.overheatTimer <= 0) {
    const hDef = HEROES.find((h) => h.id === p.heroId) || HEROES[0];
    p.overheatTimer = hasPerk('jelak_gourmet') ? 15.5 : 11.0;
    sfx.overheat(hDef.ultVoice);
    triggerAchievement('super_jelak');
    addShake(6, 0.3);
    addPopup(p.x, p.y - 58, '上火狂暴!! SUPER FEVER!!', '#ffbe0b', 1.25);
    shockwaves.push({ x: p.x, y: p.y, dir: 1, life: 0.45, color: '#ff9f1c' });
    shockwaves.push({ x: p.x, y: p.y, dir: -1, life: 0.45, color: '#ff9f1c' });
  }
}

function throwHeroSubWeapon(p) {
  if (p.bioBombs <= 0 && p.ammo.bio <= 0) {
    addPopup(p.x, p.y - 46, '副武器弹药耗尽!', '#a3e635');
    return;
  }
  if (p.bioBombs > 0) p.bioBombs--;
  else {
    p.ammo.bio--;
    if (p.durianType === 'bio' && p.ammo.bio <= 0) p.durianType = 'kampung';
  }

  sfx.swing(true);
  const aim = getAimAngleFor(p);
  const dir = Math.cos(aim) >= 0 ? 1 : -1;
  p.facing = dir;

  const subType =
    p.heroId === 'mei_ling' ? 'sambal_wok' : p.heroId === 'anand' ? 'teh_mug' : 'bio_bomb';

  bombs.push({
    kind: subType,
    x: p.x + dir * 10,
    y: p.y - 26,
    vx: Math.cos(aim) * 235 + p.vx * 0.3,
    vy: Math.min(-145, Math.sin(aim) * 225 - 90),
    rot: 0
  });
}

function damageStreetProp(pr, idx, dmg, attackerX) {
  pr.hp -= dmg;
  pr.hitFlash = 0.1;
  sfx.hitMeat(false);
  spawnParticles(pr.x, pr.y - 14, 7, ['#dda15e', '#adb5bd', '#ffbe0b'], 30, 120, 300, 3);

  // Special interactive Balik Pulau Durian Tree drops natural giant durians when hit!
  if (pr.type === 'durian_tree') {
    bombs.push({
      kind: 'natural_durian',
      x: pr.x + (Math.random() - 0.5) * 34,
      y: pr.y - 68,
      vx: (Math.random() - 0.5) * 45,
      vy: -40,
      rot: 0
    });
  }

  if (pr.hp <= 0) {
    awardCoins(5, pr.x, pr.y);
    if (pr.type === 'gas_tank') {
      triggerExplosion(pr.x, pr.y, 74, 70);
    } else if (pr.type === 'cryo_vat') {
      sfx.freezeShatter();
      spawnSNKExplosion(pr.x, pr.y - 18, 3, 18, 1.0, 'cryo');
      spawnDebris(pr.x, pr.y - 16, 'ice_shard', 6);
      addPopup(pr.x, pr.y - 38, '液氮寒潮爆发!! FREEZE ALL!', '#67e8f9');
      if (pr.drop) spawnPickup(pr.x, pr.y, pr.drop);
      for (const e of enemies) {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < 125) {
          e.freezeTimer = 4.2;
          damageEnemy(e, 24, Math.sign(e.x - pr.x) || 1, true);
        }
      }
    } else if (pr.type === 'incense_urn') {
      sfx.pickup();
      spawnDebris(pr.x, pr.y - 16, 'tile_gold', 5);
      awardCoins(18, pr.x, pr.y);
      if (hero) hero.hp = Math.min(hero.maxHp, hero.hp + 15);
      if (pr.drop) spawnPickup(pr.x, pr.y, pr.drop);
      addPopup(pr.x, pr.y - 38, '极乐寺香火庇佑! +15HP +金币!', '#fde047');
    } else {
      sfx.hitMeat(true);
      addShake(3.5, 0.14);
      spawnSNKExplosion(pr.x, pr.y - 18, 1, 8, 0.75);
      if (pr.drop) spawnPickup(pr.x, pr.y, pr.drop);

      if (pr.type === 'hawker_cart') {
        spawnDebris(pr.x, pr.y - 20, 'wok', 2);
        spawnDebris(pr.x, pr.y - 16, 'wood', 3);
        addPopup(pr.x, pr.y - 42, '炒粿条铁锅飞天啦!!', '#ff9f1c');
      } else if (pr.type === 'kopitiam_set') {
        spawnDebris(pr.x, pr.y - 12, 'stool', 3);
        spawnDebris(pr.x, pr.y - 14, 'teacup', 2);
        addPopup(pr.x, pr.y - 34, '茶室红胶椅起飞!!', '#ff758f');
      } else if (pr.type === 'trishaw') {
        spawnDebris(pr.x, pr.y - 16, 'rivet', 4);
        addPopup(pr.x, pr.y - 38, '花三轮散架啦!', '#ffd166');
      } else {
        spawnDebris(pr.x, pr.y - 12, 'wood', 4);
      }
    }
    props.splice(idx, 1);
  }
}

function rescuePow(pow) {
  pow.state = 'salute';
  pow.timer = 1.15;
  score += 500;
  stagePowsRescued++;
  save.totalPows = (save.totalPows || 0) + 1;
  if (save.totalPows >= 15) triggerAchievement('pow_savior');

  const conn = hasPerk('uncle_connections');
  awardCoins(conn ? 45 : 12, pow.x, pow.y);

  sfx.pickup('THANK YOU!');
  spawnParticles(pow.x, pow.y - 18, 12, ['#ddb892', '#ffffff'], 20, 95, 240, 2);
  addPopup(pow.x, pow.y - 42, pow.line, '#ffd166');
  spawnPickup(pow.x + 14, pow.y, pow.reward);
  if (conn) spawnPickup(pow.x - 14, pow.y, 'pulp');
}

function checkFlailHits(p, f, variety, heavyMult = 1.0) {
  const hDef = HEROES.find((h) => h.id === p.heroId) || HEROES[0];
  const hitR = f.radius * (p.overheatTimer > 0 ? 1.4 : 1.1) + 7;
  const deflectR = hitR + hDef.deflectBonus;
  const isCritRoll = Math.random() < hDef.critChance;
  const critMult = isCritRoll ? 1.35 : 1.0;
  const baseDmg =
    22 *
    variety.dmgMult *
    heavyMult *
    critMult *
    (p.overheatTimer > 0 ? 1.45 : 1.0) *
    getBaseDamageBonus();

  // 1. Deflect Alien Bullets!
  for (const b of bullets) {
    if (!b.fromEnemy || b.deflected) continue;
    const d = Math.hypot(b.x - f.x, b.y - f.y);
    const meiSpinHit = p.heroId === 'mei_ling' && f.state === 'spin' && Math.hypot(b.x - p.x, b.y - (p.y - 22)) < 50;
    if (d < deflectR + b.r + 5 || meiSpinHit) {
      b.deflected = true;
      b.fromEnemy = false;
      const a = Math.atan2(b.y - (p.y - 22), b.x - p.x);
      b.vx = Math.cos(a) * 340;
      b.vy = Math.sin(a) * 340;
      b.explosive = p.heroId === 'mei_ling';
      b.color = p.heroId === 'mei_ling' ? '#ff9f1c' : '#ffd166';
      sfx.deflect();
      score += 60;
      addCombo(1);
      save.totalDeflects = (save.totalDeflects || 0) + 1;
      if (save.totalDeflects >= 15) triggerAchievement('deflect_ace');

      addPopup(b.x, b.y - 8, p.heroId === 'mei_ling' ? '锅气爆反!!' : '弹反! DEFLECT!', '#ffd166');
      spawnParticles(b.x, b.y, 8, ['#ffd166', '#ffffff'], 40, 120, 0, 2);

      if (hasPerk('triple_deflect')) {
        for (const sp of [-0.24, 0.24]) {
          friendlyProjectiles.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(a + sp) * 330,
            vy: Math.sin(a + sp) * 330,
            r: 4,
            dmg: 32,
            color: '#ffd166',
            life: 0.9
          });
        }
      }
    }
  }

  // 2. Rescue Tied-Up POW Uncles
  for (const pow of pows) {
    if (pow.state !== 'tied') continue;
    if (Math.hypot(pow.x - f.x, (pow.y - 18) - f.y) < hitR + 14) {
      rescuePow(pow);
    }
  }

  // 3. Smash Street Props
  for (let i = props.length - 1; i >= 0; i--) {
    const pr = props[i];
    if (f.hitSet.has(pr)) continue;
    if (Math.hypot(pr.x - f.x, (pr.y - 16) - f.y) < hitR + 18) {
      f.hitSet.add(pr);
      damageStreetProp(pr, i, baseDmg, p.x);
    }
  }

  // 4. Smash Aliens & Bat Kamikaze Jellyfish!
  for (const e of enemies) {
    if (e.hp <= 0 || f.hitSet.has(e)) continue;
    const ex = e.x;
    const ey = e.y - e.h * 0.5;
    if (Math.hypot(ex - f.x, ey - f.y) < hitR + e.w * 0.46) {
      f.hitSet.add(e);
      const knockDir = f.x >= p.x ? 1 : -1;

      // Pinball Bat Kamikaze Jellyfish!
      if (e.type === 'kamikaze_jelly' && !e.batted) {
        e.batted = true;
        e.vx = knockDir * 360;
        e.vy = -45;
        sfx.deflect();
        addPopup(e.x, e.y - 20, 'HOME RUN!! 拍飞自爆水母!', '#ffd166');
        continue;
      }

      // Riot Shield Brute Frontal Block Check!
      const fromFront = (p.x - e.x) * e.facing > 0;
      if (e.type === 'shield_brute' && e.shieldHp > 0 && fromFront && heavyMult < 1.3 && !variety.lightning) {
        e.shieldHp -= baseDmg * 0.75;
        sfx.deflect();
        spawnParticles(f.x, f.y, 6, ['#00f5d4', '#ffffff'], 30, 100, 100, 2);
        addPopup(e.x, e.y - 42, e.shieldHp <= 0 ? '破盾!! SHIELD BREAK!' : '护盾格挡! 用蓄力重击!', '#00f5d4');
        continue;
      }

      const isCrit = heavyMult > 1.2 || variety.id === 'musang' || isCritRoll;
      sfx.hitMeat(isCrit);
      hitstop = Math.max(hitstop, isCrit ? 0.042 : 0.022);
      addShake(isCrit ? 5.5 : 3.0, 0.14);

      damageEnemy(e, baseDmg, knockDir, false);
      spawnParticles(f.x, f.y, 10, [variety.pulpColor, variety.spikeColor, '#ffffff'], 40, 155, 280, 3);

      if (hasPerk('thorny_shrapnel') && isCrit) {
        for (let k = 0; k < 5; k++) {
          const sa = (k * Math.PI * 2) / 5 + time;
          friendlyProjectiles.push({
            x: f.x,
            y: f.y,
            vx: Math.cos(sa) * 250,
            vy: Math.sin(sa) * 250,
            r: 3,
            dmg: 18,
            color: '#fde047',
            life: 0.5
          });
        }
      }

      if (variety.bioGas) {
        e.poisonTimer = 4.5;
        spawnBioGasCloud(f.x, f.y, 40, 3.8);
      }
      if (variety.fireSplash) {
        e.burnTimer = 3.5;
        spawnFirePool(e.x, GROUND_Y);
      }
      if (variety.lightning || (hasPerk('thunder_coil') && p.swingCount % 3 === 0)) {
        triggerChainLightning(f.x, f.y, 4, 24 * getBaseDamageBonus());
      }
      if (variety.cryo) {
        e.freezeTimer = isBossType(e.type) ? 1.4 : 3.2;
        spawnParticles(f.x, f.y, 8, ['#67e8f9', '#ffffff'], 30, 110, 120, 2);
      }
    }
  }
}

function updateHeroFlail(p, f, dt, attackJust, attackHeld) {
  const variety = DURIAN_VARIETIES[p.durianType] || DURIAN_VARIETIES.kampung;
  const hDef = HEROES.find((h) => h.id === p.heroId) || HEROES[0];
  f.radius = variety.radius;
  const chainMult =
    hDef.chainMult *
    (hasPerk('long_chain') ? 1.26 : 1.0) *
    (p.overheatTimer > 0 ? 1.18 : 1.0);
  const chainLen = variety.chainLen * chainMult;

  const prevX = f.x;
  const prevY = f.y;

  f.handOffsetX = p.facing * 8;
  const anchorX = p.x + f.handOffsetX;
  const anchorY = p.y - 24;

  if (f.state === 'idle') {
    const restX = p.x - p.facing * 18;
    const restY = p.y - 13;
    f.vx += (restX - f.x) * 26 * dt;
    f.vy += (restY - f.y) * 26 * dt;
    f.vx *= Math.pow(0.06, dt);
    f.vy *= Math.pow(0.06, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y > GROUND_Y - f.radius) f.y = GROUND_Y - f.radius;

    if (attackJust) {
      f.aimAngle = getAimAngleFor(p);
      if (Math.cos(f.aimAngle) > 0.15) p.facing = 1;
      else if (Math.cos(f.aimAngle) < -0.15) p.facing = -1;

      p.swingCount++;
      f.state = 'swing';
      f.timer = 0;
      f.hitSet.clear();
      sfx.swing(variety.id === 'musang' || p.overheatTimer > 0);
      consumeVarietyAmmo(p, 1);
    }
  } else if (f.state === 'swing') {
    const dur = 0.2;
    f.timer += dt;
    const prog = Math.min(1, f.timer / dur);
    const arcOffset = (-1.25 + prog * 2.15) * p.facing;
    const curAngle = f.aimAngle + arcOffset;
    const reach = chainLen * (0.45 + Math.sin(prog * Math.PI) * 0.72);

    f.x = anchorX + Math.cos(curAngle) * reach;
    f.y = anchorY + Math.sin(curAngle) * reach;

    if (f.y >= GROUND_Y - f.radius) {
      f.y = GROUND_Y - f.radius;
      if (!f.hitSet.has('ground_slam')) {
        f.hitSet.add('ground_slam');
        addShake(4, 0.14);
        spawnParticles(f.x, GROUND_Y, 10, ['#e9c46a', '#adb5bd', variety.spikeColor], 30, 120, 320, 2);
        if (variety.shockwave || p.overheatTimer > 0) {
          shockwaves.push({ x: f.x, y: GROUND_Y, dir: p.facing, life: 0.44, color: '#ffd166' });
        }
        if (variety.bioGas) spawnBioGasCloud(f.x, GROUND_Y - 12, 44, 4.2);
        if (variety.fireSplash) spawnFirePool(f.x, GROUND_Y);
      }
    }

    checkFlailHits(p, f, variety, 1.0);

    if (f.timer >= dur) {
      if (attackHeld) {
        f.state = 'spin';
        f.spinTime = 0;
        f.spinSoundTick = 0;
        f.angle = curAngle;
        f.hitSet.clear();
      } else {
        f.state = 'idle';
      }
    }
  } else if (f.state === 'spin') {
    const tickRateMult = hasPerk('kopi_rush') ? 0.78 : 1.0;
    f.spinTime += dt;
    f.spinSoundTick += dt;
    const spinSpeed = 16 + Math.min(9, f.spinTime * 6.5);
    f.angle += spinSpeed * p.facing * dt;

    const spinRadius = chainLen * 0.78;
    f.x = anchorX + Math.cos(f.angle) * spinRadius;
    f.y = Math.min(GROUND_Y - f.radius, anchorY + Math.sin(f.angle) * spinRadius);

    if (f.spinSoundTick >= 0.11 * tickRateMult) {
      f.spinSoundTick = 0;
      sfx.spinTick();
      f.hitSet.clear();
    }

    checkFlailHits(p, f, variety, 0.58);

    if (!attackHeld) {
      f.state = 'heavy_release';
      f.timer = 0;
      f.aimAngle = getAimAngleFor(p);
      if (Math.cos(f.aimAngle) > 0.15) p.facing = 1;
      else if (Math.cos(f.aimAngle) < -0.15) p.facing = -1;
      f.hitSet.clear();
      sfx.swing(true);
      consumeVarietyAmmo(p, 1);
    }
  } else if (f.state === 'heavy_release') {
    const dur = 0.26;
    f.timer += dt;
    const prog = Math.min(1, f.timer / dur);
    const ext = Math.sin(prog * Math.PI) * (chainLen * 1.38);

    f.x = anchorX + Math.cos(f.aimAngle) * ext;
    f.y = anchorY + Math.sin(f.aimAngle) * ext;

    if (f.y >= GROUND_Y - f.radius) {
      f.y = GROUND_Y - f.radius;
      if (!f.hitSet.has('heavy_slam')) {
        f.hitSet.add('heavy_slam');
        sfx.explosion(false);
        addShake(6.5, 0.22);
        spawnSNKExplosion(f.x, GROUND_Y - 12, 1, 6, 0.65);
        shockwaves.push({ x: f.x, y: GROUND_Y, dir: 1, life: 0.48, color: variety.pulpColor });
        shockwaves.push({ x: f.x, y: GROUND_Y, dir: -1, life: 0.48, color: variety.pulpColor });
        if (variety.bioGas) spawnBioGasCloud(f.x, GROUND_Y - 14, 54, 5.0);
        if (variety.fireSplash) spawnFirePool(f.x, GROUND_Y);
      }
    }

    checkFlailHits(p, f, variety, 1.78);

    if (f.timer >= dur) {
      f.state = 'idle';
    }
  }

  f.speed = Math.hypot(f.x - prevX, f.y - prevY) / Math.max(0.001, dt);
  f.trail.push({ x: f.x, y: f.y });
  if (f.trail.length > 5) f.trail.shift();
}

function ejectFromVehicle(p, detonate = true) {
  const v = p.vehicle;
  if (!v) return;
  p.vehicle = null;
  v.rider = null;
  p.vy = -275;
  p.onGround = false;
  p.invuln = 1.1;
  sfx.jump();

  if (detonate) {
    v.ejecting = true;
    v.ejectTimer = 0.42;
    v.vx = v.facing * 245;
    addPopup(v.x, v.y - 48, '弃车自爆冲锋!! SLUG EJECT!!', '#ffbe0b', 1.2);
  }
}

function hurtPlayer(p, rawDmg) {
  if (!p || p.invuln > 0 || state !== 'playing') return;
  const diff = DIFFICULTIES[difficultyIdx] || DIFFICULTIES[1];
  const scaledDmg = Math.max(4, Math.round(rawDmg * diff.dmgMult));

  // Vehicle absorbs damage first!
  if (p.vehicle) {
    p.vehicle.hp -= scaledDmg;
    p.vehicle.hitFlash = 0.1;
    p.invuln = 0.35;
    sfx.hitMeat(false);
    addShake(3.5, 0.12);
    if (p.vehicle.hp <= 0) {
      ejectFromVehicle(p, true);
    }
    return;
  }

  // Nyonya Barrier Shield absorbs next!
  if (p.shield > 0) {
    const absorbed = Math.min(p.shield, scaledDmg);
    p.shield -= absorbed;
    const rem = scaledDmg - absorbed;
    p.invuln = 0.6;
    sfx.deflect();
    addPopup(p.x, p.y - 44, '娘惹盾抵挡!', '#72efdd');
    if (rem <= 0) return;
    p.hp = Math.max(0, p.hp - rem);
  } else {
    const actual = p.overheatTimer > 0 ? Math.round(scaledDmg * 0.65) : scaledDmg;
    p.hp = Math.max(0, p.hp - actual);
    p.invuln = 0.85;
    sfx.playerHurt();
    addShake(5, 0.2);
    addPopup(p.x, p.y - 44, `-${actual} ALAMAK!`, '#ff4d6d');
  }

  combo = 0;

  if (p.hp <= 0 && p.playerIndex === 0) {
    // Check Auto-Revive Medallion!
    if (revives > 0) {
      revives--;
      p.hp = p.maxHp;
      p.invuln = 2.4;
      bullets.length = 0;
      sfx.overheat('PHOENIX DURIAN REVIVE!');
      addShake(9, 0.4);
      spawnSNKExplosion(p.x, p.y - 20, 4, 28, 1.1, 'thermobaric');
      addPopup(p.x, p.y - 56, `续命金牌发动!! 满血复活! (剩余+${revives}UP)`, '#ffd166', 1.25);
      return;
    }

    // End of Run -> Bank survival stars if Endless!
    if (mode === 'endless') {
      const waveStars = Math.max(1, Math.floor(endlessWave / 2));
      save.stars += waveStars;
      runStarsEarned += waveStars;
      save.bestEndlessWave = Math.max(save.bestEndlessWave || 0, endlessWave);
      writeSaveData(save);
    }
    state = 'gameover';
    sfx.explosion(true);
    sfx.announce('GAME OVER!', 0.65, 0.95);
    sfx.bgm.stop();
  }
}

function resolvePlatformLanding(ent, prevY, dt) {
  if (ent.dropTimer > 0) {
    ent.dropTimer -= dt;
    return false;
  }
  if (ent.vy >= 0) {
    for (const pl of platforms) {
      if (ent.x >= pl.x - 6 && ent.x <= pl.x + pl.w + 6) {
        if (prevY <= pl.y + 5 && ent.y >= pl.y) {
          ent.y = pl.y;
          ent.vy = 0;
          ent.onGround = true;
          if (ent.maxJumps) ent.jumpsLeft = ent.maxJumps;
          return true;
        }
      }
    }
  }
  return false;
}

function updateSinglePlayer(p, f, dt) {
  if (!p || p.hp <= 0) return;
  const isP2 = p.playerIndex === 1;
  const hDef = HEROES.find((h) => h.id === p.heroId) || HEROES[0];

  let moveDir = 0;
  let downHeld = false;
  let jumpJust = false;
  let attackJust = false;
  let attackHeld = false;
  let subJust = false;
  let eatJust = false;
  let mountJust = false;

  if (!isP2) {
    if (keys['KeyA'] || (!coopEnabled && keys['ArrowLeft'])) moveDir -= 1;
    if (keys['KeyD'] || (!coopEnabled && keys['ArrowRight'])) moveDir += 1;
    downHeld = Boolean(keys['KeyS'] || (!coopEnabled && keys['ArrowDown']));
    jumpJust = Boolean(justPressed['KeyK'] || justPressed['Space']);
    attackJust = Boolean(justPressed['KeyJ'] || mouse.leftJust);
    attackHeld = Boolean(keys['KeyJ'] || mouse.leftDown);
    subJust = Boolean(justPressed['KeyU'] || mouse.rightJust);
    eatJust = Boolean(justPressed['KeyL']);
    mountJust = Boolean(justPressed['KeyF']);

    if (justPressed['Digit1']) cycleDurianVariety(p, 'kampung');
    if (justPressed['Digit2']) cycleDurianVariety(p, 'musang');
    if (justPressed['Digit3']) cycleDurianVariety(p, 'bio');
    if (justPressed['Digit4']) cycleDurianVariety(p, 'redprawn');
    if (justPressed['Digit5']) cycleDurianVariety(p, 'blackthorn');
    if (justPressed['Digit6']) cycleDurianVariety(p, 'bamboo');
    if (justPressed['KeyQ']) cycleDurianVariety(p, null, 1);
    if (justPressed['KeyE']) cycleDurianVariety(p, null, -1);
  } else {
    if (keys['ArrowLeft']) moveDir -= 1;
    if (keys['ArrowRight']) moveDir += 1;
    downHeld = Boolean(keys['ArrowDown']);
    jumpJust = Boolean(justPressed['Numpad2'] || justPressed['Slash']);
    attackJust = Boolean(justPressed['Numpad1'] || justPressed['Period']);
    attackHeld = Boolean(keys['Numpad1'] || keys['Period']);
    subJust = Boolean(justPressed['Numpad3'] || justPressed['Comma']);
    eatJust = Boolean(justPressed['Numpad0']);
    mountJust = Boolean(justPressed['Enter']);
  }

  if (p.invuln > 0) p.invuln -= dt;
  if (p.eatAnim > 0) p.eatAnim -= dt;

  // Mount / Eject Vehicle Check ([F])!
  if (mountJust) {
    if (p.vehicle) {
      ejectFromVehicle(p, true);
      return;
    } else {
      for (const v of vehicles) {
        if (!v.rider && !v.ejecting && v.hp > 0 && Math.hypot(v.x - p.x, v.y - p.y) < 42) {
          p.vehicle = v;
          v.rider = p;
          sfx.pickup(v.type === 'wok_mech' ? 'WOK MECH ONLINE!' : 'TRISHAW SLUG READY!');
          triggerAchievement('trishaw_rider');
          addPopup(v.x, v.y - 52, v.type === 'wok_mech' ? '铁锅重装机甲合体!!' : '武装花三轮启动!!', '#ffd166');
          break;
        }
      }
    }
  }

    // Riding a Vehicle! (Supports Metal Slug 8-Direction + 360° Mouse Swivel Aiming!)
    if (p.vehicle) {
      const v = p.vehicle;
      const vSpeed = v.type === 'wok_mech' ? 148 : 176;
      v.vx = moveDir * vSpeed;
      if (moveDir !== 0) v.facing = moveDir;

      const upHeld = !isP2
        ? Boolean(keys['KeyW'] || (!coopEnabled && keys['ArrowUp']))
        : Boolean(keys['ArrowUp']);

      // Compute 8-way / Mouse Vehicle Turret Aim Angle!
      const pivotX = v.x;
      const pivotY = v.y - 30;
      let targetAim = v.facing >= 0 ? 0 : Math.PI;

      if (upHeld || (downHeld && !v.onGround)) {
        const ky = upHeld ? -1 : 1;
        if (moveDir !== 0) {
          targetAim = Math.atan2(ky, moveDir); // 45° diagonal anti-air / dive shot!
        } else {
          targetAim = ky < 0 ? -Math.PI / 2 : Math.PI / 2; // 90° straight UP or straight DOWN!
        }
      } else if (downHeld && v.onGround) {
        targetAim = v.facing >= 0 ? 0.22 : Math.PI - 0.22;
      } else if (!isP2 && mouse.active && (mouse.leftDown || mouse.rightJust)) {
        const worldMX = mouse.x + camX;
        const worldMY = mouse.y;
        targetAim = Math.atan2(worldMY - pivotY, worldMX - pivotX);
        if (moveDir === 0 && Math.abs(Math.cos(targetAim)) > 0.18) {
          v.facing = Math.cos(targetAim) >= 0 ? 1 : -1;
        }
      }

      v.aimAngle = targetAim;

      if (jumpJust) {
        if (downHeld && v.y < GROUND_Y - 2) {
          v.dropTimer = 0.22;
          v.onGround = false;
        } else if (v.onGround) {
          v.vy = v.type === 'wok_mech' ? -320 : -250;
          v.onGround = false;
          sfx.jump();
        }
      }

      const prevVY = v.y;
      v.vy += GRAVITY * dt;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      if (!resolvePlatformLanding(v, prevVY, dt) && v.y >= GROUND_Y) {
        v.y = GROUND_Y;
        v.vy = 0;
        v.onGround = true;
      }

      const minX = Math.max(24, camX + 22);
      const maxX = levelLength - 28;
      v.x = Math.max(minX, Math.min(maxX, v.x));
      p.x = v.x;
      p.y = v.y;
      p.facing = v.facing;

      // Vehicle 360° / 8-Way Weapons!
      const dmgBoost = (hasPerk('slug_mechanic') ? 1.35 : 1.0) * getBaseDamageBonus();
      if (v.fireCd > 0) v.fireCd -= dt;
      if (v.mortarCd > 0) v.mortarCd -= dt;
      if (v.muzzleTimer > 0) v.muzzleTimer -= dt;

      const cosA = Math.cos(v.aimAngle);
      const sinA = Math.sin(v.aimAngle);
      const muzzleX = v.x + cosA * 28;
      const muzzleY = (v.y - 30) + sinA * 28;

      if (attackHeld && v.fireCd <= 0) {
        v.fireCd = v.type === 'wok_mech' ? 0.12 : 0.088;
        v.muzzleTimer = 0.065;
        sfx.gatling();
        if (v.type === 'trishaw_slug') {
          spawnDebris(v.x - v.facing * 6, v.y - 32, 'shell_brass', 1);
          const jitter = (Math.random() - 0.5) * 0.08;
          const shotA = v.aimAngle + jitter;
          friendlyProjectiles.push({
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(shotA) * 430,
            vy: Math.sin(shotA) * 430,
            r: 3.5,
            dmg: 15 * dmgBoost,
            color: '#fde047',
            life: 1.05
          });
        } else {
          // Wok-Mech 360° Blazing Sambal Flame Stream + Directional Wok Bullet Deflect!
          const jitter = (Math.random() - 0.5) * 0.14;
          const shotA = v.aimAngle + jitter;
          friendlyProjectiles.push({
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(shotA) * 355,
            vy: Math.sin(shotA) * 355,
            r: 6,
            dmg: 22 * dmgBoost,
            color: '#ff9f1c',
            fire: true,
            life: 0.72
          });
          for (const b of bullets) {
            if (b.fromEnemy && Math.hypot(b.x - muzzleX, b.y - muzzleY) < 38) {
              b.fromEnemy = false;
              b.deflected = true;
              b.vx = cosA * 350;
              b.vy = sinA * 350;
              b.color = '#ffd166';
              sfx.deflect();
            }
          }
        }
      }

      if (subJust && v.mortarCd <= 0) {
        v.mortarCd = 0.82;
        sfx.mortarLaunch();
        const isAntiAir = sinA < -0.35;
        bombs.push({
          kind: 'mortar',
          antiAir: isAntiAir,
          x: muzzleX,
          y: muzzleY - 4,
          vx: cosA * (isAntiAir ? 320 : 265) + v.vx * 0.25,
          vy: isAntiAir ? sinA * 340 : Math.min(-185, sinA * 260 - 150),
          rot: 0
        });
      }

    // Vehicle Ramming Crush on small grunts & POW rescue!
    for (const pow of pows) {
      if (pow.state === 'tied' && Math.hypot(pow.x - v.x, pow.y - v.y) < 34) {
        rescuePow(pow);
      }
    }
    if (Math.abs(v.vx) > 40) {
      for (const e of enemies) {
        if (!isBossType(e.type) && e.type !== 'crab_mech' && Math.hypot(e.x - v.x, e.y - v.y) < 30) {
          damageEnemy(e, 38 * dt * 12, v.facing, true);
        }
      }
    }
    return;
  }

  // On-foot Hero Controls!
  if (eatJust) eatDurianHeal(p);
  if (subJust) throwHeroSubWeapon(p);

  const rushMult = hasPerk('kopi_rush') ? 1.18 : 1.0;
  const feverMult = p.overheatTimer > 0 ? (p.heroId === 'anand' ? 1.28 : 1.15) : 1.0;
  const moveSpeed = hDef.speed * rushMult * feverMult;

  p.vx = moveDir * moveSpeed;
  if (moveDir !== 0 && f.state === 'idle') {
    p.facing = moveDir;
  }

  if (moveDir !== 0 && p.onGround) {
    p.stepDustTimer += dt;
    if (p.stepDustTimer >= 0.16) {
      p.stepDustTimer = 0;
      spawnParticles(p.x - p.facing * 6, p.y - 1, 2, ['#c9b89e', '#8d7b68'], 10, 32, -20, 2);
    }
  }

  if (jumpJust) {
    if (downHeld && p.onGround && p.y < GROUND_Y - 2) {
      p.dropTimer = 0.22;
      p.onGround = false;
    } else if (p.onGround || p.jumpsLeft > 0) {
      const jumpPow = (hasPerk('kopi_rush') ? -306 : -284) * (p.onGround ? 1 : 0.92);
      p.vy = jumpPow;
      if (!p.onGround) {
        spawnParticles(p.x, p.y - 6, 8, ['#72efdd', '#ffd166'], 25, 80, 60, 2);
        addPopup(p.x, p.y - 24, '二段跳!', '#72efdd', 0.85);
      }
      p.onGround = false;
      p.jumpsLeft = Math.max(0, (p.jumpsLeft || 1) - 1);
      sfx.jump();
      spawnParticles(p.x, p.y, 5, ['#dfd3bd', '#8d7b68'], 15, 50, -10, 2);
    }
  }

  const prevY = p.y;
  const wasAir = !p.onGround;
  p.vy += GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (!resolvePlatformLanding(p, prevY, dt) && p.y >= GROUND_Y) {
    p.y = GROUND_Y;
    p.vy = 0;
    p.onGround = true;
    p.jumpsLeft = p.maxJumps;
    if (wasAir) {
      spawnParticles(p.x, GROUND_Y, 5, ['#dfd3bd', '#8d7b68'], 20, 60, 40, 2);
    }
  }

  const minX = Math.max(18, camX + 16);
  const maxX = levelLength - 24;
  p.x = Math.max(minX, Math.min(maxX, p.x));

  // Hero Ultimate Fever Passives!
  if (p.overheatTimer > 0) {
    const maxDur = hasPerk('jelak_gourmet') ? 15.5 : 11.0;
    p.overheatTimer -= dt;
    p.heat = Math.max(0, (p.overheatTimer / maxDur) * 100);
    p.burpTimer += dt;
    if (p.burpTimer >= 2.0) {
      p.burpTimer = 0;
      if (p.heroId === 'mei_ling') {
        spawnFirePool(p.x + p.facing * 24, GROUND_Y, 64);
        addPopup(p.x, p.y - 48, '猛火锅气火海!!', '#ff9f1c');
      } else if (p.heroId === 'anand') {
        triggerChainLightning(p.x, p.y - 24, 4, 26);
        addPopup(p.x, p.y - 48, '拉茶闪电风暴!!', '#72efdd');
      } else {
        spawnBioGasCloud(p.x + p.facing * 26, p.y - 20, 34, 2.5);
        addPopup(p.x, p.y - 48, '*BURP!* 榴莲毒火嗝!', '#ffbe0b');
      }
    }
  } else if (p.heat > 0) {
    p.heat = Math.max(0, p.heat - 3.5 * dt);
  }

  updateHeroFlail(p, f, dt, attackJust, attackHeld);
}

function updatePlaying(dt) {
  if (bannerTimer > 0) bannerTimer -= dt;
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 0;
  }

  updateSinglePlayer(hero, flail, dt);
  if (coopHero) updateSinglePlayer(coopHero, coopFlail, dt);

  // Update Ejecting Vehicles!
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    if (v.hitFlash > 0) v.hitFlash -= dt;
    if (v.ejecting) {
      v.x += v.vx * dt;
      v.ejectTimer -= dt;
      spawnParticles(v.x, v.y - 20, 2, ['#ff9f1c', '#495057'], 20, 70, -60, 3);
      if (v.ejectTimer <= 0) {
        triggerExplosion(v.x, v.y, 96, 115);
        vehicles.splice(i, 1);
      }
    }
  }

  // Camera scroll
  if (mode === 'campaign') {
    const targetCam = Math.max(camX, Math.min(levelLength - W, hero.x - W * 0.36));
    const desiredCam = bossRef
      ? Math.min(levelLength - W, Math.max(levelLength - W - 36, targetCam))
      : Math.max(0, Math.min(levelLength - W, hero.x - W * 0.38));
    camX += (desiredCam - camX) * Math.min(1, 7 * dt);

    for (const w of waves) {
      if (!w.spawned && hero.x >= w.triggerX) {
        w.spawned = true;
        if (hero.shield < 30 && hasPerk('nyonya_shield')) hero.shield = 30;
        if (w.banner) {
          bannerText = w.banner;
          bannerTimer = 3.0;
        }
        for (const ed of w.enemies) spawnEnemy(ed);
      }
    }
  } else {
    const desiredCam = Math.max(0, Math.min(levelLength - W, hero.x - W * 0.5));
    camX += (desiredCam - camX) * Math.min(1, 7 * dt);
  }

  // Endless Wave Clear Check!
  if (mode === 'endless' && endlessSpawnDone && enemies.length === 0) {
    endlessSpawnDone = false;
    awardCoins(28 + endlessWave * 4, hero.x, hero.y);
    if (coopHero && coopHero.hp <= 0) {
      coopHero.hp = Math.round(coopHero.maxHp * 0.5);
      coopHero.x = hero.x - 24;
      coopHero.y = GROUND_Y;
    }
    if (endlessWave % 3 === 0) {
      openKopitiamShop();
    } else {
      loadEndlessWave(endlessWave + 1);
    }
    return;
  }

  // Shockwaves
  const swDmg = 65 * (hasPerk('long_chain') ? 1.35 : 1.0) * getBaseDamageBonus();
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.x += sw.dir * 275 * dt;
    sw.life -= dt;
    spawnParticles(sw.x, sw.y - 3, 1, [sw.color, '#ffffff'], 10, 45, 200, 2);
    for (const e of enemies) {
      if (Math.abs(e.x - sw.x) < 22 && Math.abs(e.y - sw.y) < 34) {
        if (e.shieldHp > 0) e.shieldHp = Math.max(0, e.shieldHp - swDmg * dt * 2);
        damageEnemy(e, swDmg * dt, sw.dir, true);
      }
    }
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }

  // Friendly Projectiles (Gatling seeds, Wok flames, Ice shards, Thorns!)
  for (let i = friendlyProjectiles.length - 1; i >= 0; i--) {
    const fp = friendlyProjectiles[i];
    fp.x += fp.vx * dt;
    fp.y += fp.vy * dt;
    fp.life -= dt;

    for (let pi = props.length - 1; pi >= 0; pi--) {
      const pr = props[pi];
      if (Math.hypot(pr.x - fp.x, (pr.y - 16) - fp.y) < 18) {
        damageStreetProp(pr, pi, fp.dmg, hero.x);
        fp.life = 0;
        break;
      }
    }

    if (fp.life > 0) {
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - fp.x, (e.y - e.h * 0.5) - fp.y) < fp.r + e.w * 0.45) {
          if (e.type === 'shield_brute' && e.shieldHp > 0 && (fp.vx * e.facing < 0)) {
            e.shieldHp -= fp.dmg * 0.6;
          } else {
            damageEnemy(e, fp.dmg, Math.sign(fp.vx) || 1, false);
            if (fp.fire) spawnFirePool(e.x, GROUND_Y, 36);
          }
          spawnParticles(fp.x, fp.y, 4, [fp.color, '#ffffff'], 25, 90, 120, 2);
          fp.life = 0;
          break;
        }
      }
    }
    if (fp.life <= 0) friendlyProjectiles.splice(i, 1);
  }

  // Thrown Hero Sub-Bombs, Vehicle Mortars & Falling Natural Durians!
  for (let i = bombs.length - 1; i >= 0; i--) {
    const bm = bombs[i];
    bm.vy += GRAVITY * (bm.antiAir ? 0.28 : 0.85) * dt;
    bm.x += bm.vx * dt;
    bm.y += bm.vy * dt;
    bm.rot += 11 * dt;

    if (bm.y < -60) {
      bombs.splice(i, 1);
      continue;
    }

    let hitSomething = bm.y >= GROUND_Y - 7;
    for (const e of enemies) {
      if (Math.hypot(e.x - bm.x, (e.y - e.h * 0.5) - bm.y) < e.w * 0.5 + 10) {
        hitSomething = true;
        damageEnemy(e, bm.kind === 'natural_durian' ? 75 : 32, Math.sign(bm.vx) || 1, false);
        break;
      }
    }

    if (hitSomething) {
      if (bm.kind === 'mortar') {
        triggerExplosion(bm.x, bm.y, 76, 78 * getBaseDamageBonus());
      } else if (bm.kind === 'sambal_wok') {
        sfx.explosion(false);
        spawnDebris(bm.x, bm.y, 'wok', 1);
        spawnSNKExplosion(bm.x, bm.y - 10, 2, 14, 0.9);
        spawnFirePool(bm.x, GROUND_Y, 76);
      } else if (bm.kind === 'teh_mug') {
        spawnDebris(bm.x, bm.y, 'teacup', 2);
        triggerChainLightning(bm.x, bm.y - 12, 4, 34 * getBaseDamageBonus());
        addPopup(bm.x, bm.y - 28, '拉茶雷暴!! TEH ZAP!', '#72efdd');
      } else if (bm.kind === 'natural_durian') {
        sfx.hitMeat(true);
        spawnDebris(bm.x, bm.y, 'husk', 3);
        addPopup(bm.x, bm.y - 26, '天降神山榴莲!!', '#fde047');
      } else {
        spawnDebris(bm.x, bm.y, 'husk', 3);
        spawnParticles(bm.x, bm.y, 16, ['#a3e635', '#c084fc', '#65a30d'], 35, 140, 260, 3);
        spawnBioGasCloud(bm.x, Math.min(GROUND_Y - 12, bm.y), 56, 5.5);
      }
      bombs.splice(i, 1);
    }
  }

  // Enemy Mortar Shells (with ground warning reticle!)
  for (let i = enemyMortars.length - 1; i >= 0; i--) {
    const em = enemyMortars[i];
    em.vy += GRAVITY * 0.72 * dt;
    em.x += em.vx * dt;
    em.y += em.vy * dt;
    if (em.y >= GROUND_Y - 4) {
      sfx.explosion(false);
      spawnSNKExplosion(em.x, GROUND_Y - 12, 2, 10, 0.75);
      if (Math.hypot(hero.x - em.x, hero.y - GROUND_Y) < 34) hurtPlayer(hero, 15);
      if (coopHero && Math.hypot(coopHero.x - em.x, coopHero.y - GROUND_Y) < 34) hurtPlayer(coopHero, 15);
      enemyMortars.splice(i, 1);
    }
  }

  // Bio-Gas Clouds
  for (let i = gasClouds.length - 1; i >= 0; i--) {
    const g = gasClouds[i];
    g.life -= dt;
    g.tickTimer += dt;
    if (g.tickTimer >= 0.28) {
      g.tickTimer = 0;
      for (const e of enemies) {
        const d = Math.hypot(e.x - g.x, (e.y - e.h * 0.45) - g.y);
        if (d < g.radius + e.w * 0.35) {
          e.poisonTimer = 2.4;
          damageEnemy(e, isBossType(e.type) ? 8.0 : 7.0, 0, true);
        }
      }
    }
    if (g.life <= 0) gasClouds.splice(i, 1);
  }

  // Fire Pools
  for (let i = firePools.length - 1; i >= 0; i--) {
    const fp = firePools[i];
    fp.life -= dt;
    fp.tick += dt;
    if (fp.tick >= 0.25) {
      fp.tick = 0;
      spawnParticles(fp.x + (Math.random() - 0.5) * fp.width, fp.y - 2, 2, ['#ffbe0b', '#fb5607', '#ff006e'], 15, 55, -80, 2);
      for (const e of enemies) {
        if (Math.abs(e.x - fp.x) < fp.width * 0.6 && Math.abs(e.y - fp.y) < 22) {
          damageEnemy(e, 7.5, 0, true);
        }
      }
    }
    if (fp.life <= 0) firePools.splice(i, 1);
  }

  // POW Uncles
  for (let i = pows.length - 1; i >= 0; i--) {
    const pow = pows[i];
    if (pow.state === 'salute') {
      pow.timer -= dt;
      if (pow.timer <= 0) pow.state = 'run';
    } else if (pow.state === 'run') {
      pow.x -= 138 * dt;
      if (pow.x < camX - 40) pows.splice(i, 1);
    }
  }

  // Pickups
  const activePlayers = coopHero && coopHero.hp > 0 ? [hero, coopHero] : [hero];
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i];
    pk.vy += GRAVITY * 0.7 * dt;
    pk.y += pk.vy * dt;
    if (pk.y >= GROUND_Y) {
      pk.y = GROUND_Y;
      pk.vy = 0;
    }
    pk.life -= dt;

    let picked = false;
    for (const pl of activePlayers) {
      if (Math.hypot(pk.x - pl.x, (pk.y - 12) - (pl.y - 18)) < 26) {
        score += 300;
        const ammoGain = hasPerk('uncle_connections') ? 20 : 14;
        if (pk.kind === 'pulp') {
          pl.pulpRations += 2;
          sfx.pickup();
          addPopup(pk.x, pk.y - 26, '榴莲果肉 +2 (按L炫!)', '#ffd60a');
        } else if (pk.kind === 'mangosteen') {
          pl.hp = Math.min(pl.maxHp, pl.hp + 60);
          pl.pulpRations += 2;
          if (pl.overheatTimer <= 0) pl.heat = Math.max(0, pl.heat - 50);
          sfx.pickup('MANGOSTEEN COOLING!');
          addPopup(pk.x, pk.y - 28, '冰山竹降火! +60HP +2果肉!', '#c77dff');
        } else if (DURIAN_VARIETIES[pk.kind]) {
          const v = DURIAN_VARIETIES[pk.kind];
          pl.ammo[pk.kind] += ammoGain;
          if (pk.kind === 'bio') pl.bioBombs += 3;
          pl.durianType = pk.kind;
          sfx.pickup(v.voice);
          addPopup(pk.x, pk.y - 28, `[${v.badge}] ${v.name} 入手!`, v.spikeColor);
        }
        picked = true;
        break;
      }
    }
    if (picked || pk.life <= 0) pickups.splice(i, 1);
  }

  // Enemies & 5 Colossal Bosses AI!
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.hp <= 0) {
      enemies.splice(i, 1);
      continue;
    }

    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.poisonTimer > 0) e.poisonTimer -= dt;
    if (e.stunTimer > 0) e.stunTimer -= dt;

    if (e.freezeTimer > 0) {
      e.freezeTimer -= dt;
      continue; // Frozen solid in bamboo ice!
    }

    // Batted Kamikaze Jellyfish Pinball bowling through other aliens!
    if (e.type === 'kamikaze_jelly' && e.batted) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      for (const other of enemies) {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, (other.y - other.h * 0.5) - e.y) < other.w * 0.6 + 14) {
          triggerExplosion(e.x, e.y, 64, 72);
          e.hp = 0;
          break;
        }
      }
      if (e.x < camX - 40 || e.x > camX + W + 40) e.hp = 0;
      continue;
    }

    if ((e.type === 'crab_mech' || isBossType(e.type)) && e.hp < e.maxHp * 0.55) {
      e.smokeTimer += dt;
      if (e.smokeTimer >= 0.14) {
        e.smokeTimer = 0;
        spawnParticles(
          e.x + (Math.random() - 0.5) * (e.w * 0.6),
          e.y - e.h * 0.7,
          2,
          ['#2b2d42', '#495057', '#ff9f1c'],
          12,
          45,
          -90,
          3
        );
      }
    }

    const slowMult = e.poisonTimer > 0 ? 0.35 : 1.0;
    const dx = hero.x - e.x;
    e.facing = dx >= 0 ? 1 : -1;

    if (e.type === 'mars_grunt') {
      e.vy += GRAVITY * dt;
      if (e.stunTimer <= 0) {
        const targetDist = 115 + Math.sin(time * 2 + e.seed) * 26;
        if (Math.abs(dx) > targetDist) e.vx = Math.sign(dx) * 56 * slowMult;
        else if (Math.abs(dx) < 56) e.vx = -Math.sign(dx) * 36 * slowMult;
        else e.vx *= 0.85;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y >= GROUND_Y) {
        e.y = GROUND_Y;
        e.vy = 0;
      }
      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 310) {
        e.shootTimer = 2.0 + Math.random() * 0.8;
        sfx.alienShoot();
        bullets.push({
          x: e.x + e.facing * 10,
          y: e.y - 16,
          vx: e.facing * 124,
          vy: -6,
          r: 4,
          dmg: 12,
          color: '#ff006e',
          fromEnemy: true
        });
      }
    } else if (e.type === 'jetpack_raider') {
      const tx = hero.x - e.facing * 95 + Math.sin(time * 3 + e.seed) * 45;
      const ty = 105 + Math.sin(time * 4 + e.seed) * 28;
      e.x += (tx - e.x) * 2.2 * slowMult * dt;
      e.y += (ty - e.y) * 2.5 * slowMult * dt;
      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 300) {
        e.shootTimer = 1.65 + Math.random() * 0.6;
        const a = Math.atan2((hero.y - 20) - e.y, hero.x - e.x);
        sfx.alienShoot();
        bullets.push({
          x: e.x,
          y: e.y - 14,
          vx: Math.cos(a) * 145,
          vy: Math.sin(a) * 145,
          r: 4,
          dmg: 13,
          color: '#00f5d4',
          fromEnemy: true
        });
      }
    } else if (e.type === 'shield_brute') {
      e.vy += GRAVITY * dt;
      if (Math.abs(dx) > 64) e.vx = Math.sign(dx) * 38 * slowMult;
      else e.vx = 0;
      e.x += e.vx * dt;
      e.y = Math.min(GROUND_Y, e.y + e.vy * dt);
      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 250) {
        e.shootTimer = 2.1;
        sfx.alienShoot();
        bullets.push({
          x: e.x + e.facing * 12,
          y: e.y - 22,
          vx: e.facing * 135,
          vy: 0,
          r: 5,
          dmg: 15,
          color: '#ffbe0b',
          fromEnemy: true
        });
      }
    } else if (e.type === 'mortar_bug') {
      if (Math.abs(dx) > 190) e.vx = Math.sign(dx) * 32 * slowMult;
      else if (Math.abs(dx) < 110) e.vx = -Math.sign(dx) * 28 * slowMult;
      else e.vx = 0;
      e.x += e.vx * dt;
      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 360) {
        e.shootTimer = 2.6;
        sfx.mortarLaunch();
        const flightT = 1.15;
        const targetX = hero.x + hero.vx * 0.25;
        enemyMortars.push({
          x: e.x,
          y: e.y - 24,
          targetX,
          vx: (targetX - e.x) / flightT,
          vy: -0.5 * GRAVITY * 0.72 * flightT
        });
      }
    } else if (e.type === 'kamikaze_jelly') {
      const a = Math.atan2((hero.y - 22) - e.y, hero.x - e.x);
      e.x += Math.cos(a) * 76 * slowMult * dt;
      e.y += Math.sin(a) * 76 * slowMult * dt;
      if (Math.hypot(e.x - hero.x, e.y - (hero.y - 20)) < 20) {
        hurtPlayer(hero, 18);
        spawnSNKExplosion(e.x, e.y, 2, 10, 0.8);
        e.hp = 0;
        continue;
      }
    } else if (e.type === 'sniper_drone') {
      const tx = hero.x - e.facing * 165;
      const ty = 86 + Math.sin(time * 2.5 + e.seed) * 18;
      e.x += (tx - e.x) * 1.6 * slowMult * dt;
      e.y += (ty - e.y) * 2.0 * slowMult * dt;

      if (e.aimTelegraph > 0) {
        e.aimTelegraph -= dt * slowMult;
        if (e.aimTelegraph <= 0) {
          sfx.alienShoot();
          bullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(e.aimAngle) * 235,
            vy: Math.sin(e.aimAngle) * 235,
            r: 4,
            dmg: 16,
            color: '#ff0054',
            fromEnemy: true
          });
          e.shootTimer = 2.4;
        }
      } else {
        e.shootTimer -= dt * slowMult;
        if (e.shootTimer <= 0 && Math.abs(dx) < 350) {
          e.aimAngle = Math.atan2((hero.y - 20) - e.y, hero.x - e.x);
          e.aimTelegraph = 0.75;
        }
      }
    } else if (e.type === 'ufo') {
      const targetX = hero.x + Math.sin(time * 1.8 + e.seed) * 100;
      const targetY = 78 + Math.cos(time * 2.3 + e.seed) * 18;
      e.x += (targetX - e.x) * 1.8 * slowMult * dt;
      e.y += (targetY - e.y) * 2.2 * slowMult * dt;

      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 280) {
        e.shootTimer = 1.9 + Math.random() * 0.7;
        const a = Math.atan2((hero.y - 20) - e.y, hero.x - e.x);
        sfx.alienShoot();
        bullets.push({
          x: e.x,
          y: e.y + 5,
          vx: Math.cos(a) * 128,
          vy: Math.sin(a) * 128,
          r: 4,
          dmg: 14,
          color: '#72efdd',
          fromEnemy: true
        });
      }
    } else if (e.type === 'crab_mech') {
      if (Math.abs(dx) > 96) e.vx = Math.sign(dx) * 34 * slowMult;
      else e.vx = 0;
      e.x += e.vx * dt;
      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0 && Math.abs(dx) < 320) {
        e.shootTimer = 2.1;
        sfx.alienShoot();
        for (const vy of [-28, 8]) {
          bullets.push({
            x: e.x + e.facing * 16,
            y: e.y - 24,
            vx: e.facing * 140,
            vy,
            r: 5,
            dmg: 16,
            color: '#ffbe0b',
            fromEnemy: true
          });
        }
      }
    } else if (isBossType(e.type)) {
      e.phase += dt * slowMult;
      const arenaCenter = levelLength - 180;
      const rage = e.hp < e.maxHp * 0.5;

      if (e.type === 'boss') {
        const tx = arenaCenter + Math.sin(e.phase * 1.3) * 105;
        const ty = 104 + Math.cos(e.phase * 2.1) * 26;
        e.x += (tx - e.x) * 2.4 * dt;
        e.y += (ty - e.y) * 2.4 * dt;
      } else if (e.type === 'boss_naga') {
        const tx = arenaCenter + Math.sin(e.phase * 1.7) * 130;
        const ty = 114 + Math.sin(e.phase * 3.1) * 44;
        e.x += (tx - e.x) * 2.8 * dt;
        e.y += (ty - e.y) * 2.8 * dt;
      } else if (e.type === 'boss_wafer') {
        const tx = arenaCenter + Math.cos(e.phase * 1.5) * 115;
        const ty = 106 + Math.sin(e.phase * 2.4) * 30;
        e.x += (tx - e.x) * 2.5 * dt;
        e.y += (ty - e.y) * 2.5 * dt;
      } else if (e.type === 'boss_leviathan') {
        const tx = levelLength - 110 + Math.sin(e.phase * 1.1) * 45;
        e.x += (tx - e.x) * 2.0 * dt;
        e.y = GROUND_Y - 6;
      } else if (e.type === 'boss_emperor') {
        const speed = rage ? 2.2 : 1.5;
        const tx = arenaCenter + Math.sin(e.phase * speed) * 135;
        const ty = 112 + Math.cos(e.phase * speed * 1.6) * 38;
        e.x += (tx - e.x) * 3.0 * dt;
        e.y += (ty - e.y) * 3.0 * dt;
      }

      e.shootTimer -= dt * slowMult;
      if (e.shootTimer <= 0) {
        e.shootTimer = rage ? 1.05 : 1.55;
        sfx.alienShoot();
        const baseA = Math.atan2((hero.y - 20) - e.y, hero.x - e.x);
        const count = e.type === 'boss_emperor' && rage ? 7 : rage ? 5 : 3;

        for (let k = 0; k < count; k++) {
          const spread = (k - (count - 1) / 2) * 0.22;
          bullets.push({
            x: e.x,
            y: e.y - 12,
            vx: Math.cos(baseA + spread) * 148,
            vy: Math.sin(baseA + spread) * 148,
            r: 5,
            dmg: 15,
            color: k % 2 === 0 ? '#ff006e' : '#ffbe0b',
            fromEnemy: true
          });
        }

        // Boss signature secondary attack & supply drops!
        if (e.type === 'boss_leviathan' || (e.type === 'boss_emperor' && e.hp < e.maxHp * 0.65)) {
          const targetX = hero.x;
          enemyMortars.push({
            x: e.x - 20,
            y: e.y - 40,
            targetX,
            vx: (targetX - (e.x - 20)) / 1.1,
            vy: -0.5 * GRAVITY * 0.72 * 1.1
          });
        }

        if (enemies.length < 4 && Math.random() < 0.42) {
          const addType = e.type === 'boss_wafer' ? 'kamikaze_jelly' : 'mars_grunt';
          spawnEnemy({ type: addType, x: levelLength - 55, y: addType === 'kamikaze_jelly' ? 120 : GROUND_Y });
          if (Math.random() < 0.6) {
            const bossDrops = ['musang', 'bio', 'redprawn', 'blackthorn', 'pulp'];
            spawnPickup(arenaCenter - 110 + Math.random() * 160, 80, bossDrops[Math.floor(Math.random() * bossDrops.length)]);
          }
        }
      }
    }

    // Contact damage
    for (const pl of activePlayers) {
      if (
        !pl.vehicle &&
        Math.abs(e.x - pl.x) < e.w * 0.38 + 6 &&
        Math.abs((e.y - e.h * 0.5) - (pl.y - 20)) < e.h * 0.42 + 12
      ) {
        hurtPlayer(pl, 10);
      }
    }
  }

  // Enemy & Deflected Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x < camX - 40 || b.x > camX + W + 40 || b.y < -30 || b.y > GROUND_Y + 6) {
      bullets.splice(i, 1);
      continue;
    }

    if (b.fromEnemy) {
      for (const pl of activePlayers) {
        if (Math.hypot(b.x - pl.x, b.y - (pl.y - 20)) < b.r + (pl.vehicle ? 18 : 8)) {
          hurtPlayer(pl, b.dmg);
          bullets.splice(i, 1);
          break;
        }
      }
    } else {
      for (const e of enemies) {
        if (Math.hypot(b.x - e.x, b.y - (e.y - e.h * 0.5)) < b.r + e.w * 0.5) {
          sfx.hitMeat(true);
          damageEnemy(e, b.explosive ? 58 : 42, Math.sign(b.vx) || 1, false);
          spawnSNKExplosion(b.x, b.y, b.explosive ? 2 : 1, 8, b.explosive ? 0.85 : 0.55);
          if (b.explosive) spawnFirePool(e.x, GROUND_Y, 44);
          bullets.splice(i, 1);
          break;
        }
      }
    }
  }
}

function updateEffects(dt) {
  if (toastTimer > 0) toastTimer -= dt;

  for (let i = lightningArcs.length - 1; i >= 0; i--) {
    lightningArcs[i].life -= dt;
    if (lightningArcs[i].life <= 0) lightningArcs.splice(i, 1);
  }

  for (let i = explosions.length - 1; i >= 0; i--) {
    const ex = explosions[i];
    if (ex.delay > 0) {
      ex.delay -= dt;
      continue;
    }
    ex.frameTimer += dt;
    if (ex.frameTimer >= 0.055) {
      ex.frameTimer = 0;
      ex.frame++;
      if (ex.frame >= 8) explosions.splice(i, 1);
    }
  }

  for (let i = debrisList.length - 1; i >= 0; i--) {
    const db = debrisList[i];
    db.vy += GRAVITY * 0.85 * dt;
    db.x += db.vx * dt;
    db.y += db.vy * dt;
    db.rot += db.vrot * dt;
    db.life -= dt;
    if (db.y >= GROUND_Y - 2 && db.vy > 0) {
      db.y = GROUND_Y - 2;
      if (db.bounces > 0) {
        db.bounces--;
        db.vy *= -0.46;
        db.vx *= 0.72;
      } else {
        db.vy = 0;
        db.vx *= 0.8;
      }
    }
    if (db.life <= 0) debrisList.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.vy += pt.grav * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.y > GROUND_Y && pt.grav > 0) {
      pt.y = GROUND_Y;
      pt.vy *= -0.35;
      pt.vx *= 0.65;
    }
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pp = popups[i];
    pp.y += pp.vy * dt;
    pp.vy *= 0.92;
    pp.life -= dt;
    if (pp.life <= 0) popups.splice(i, 1);
  }
}

// ============================================================================
// MENU & SHOP INPUT HANDLERS
// ============================================================================

function handleMenus(dt) {
  if (justPressed['KeyM']) {
    sfx.toggleMute();
  }

  const up = justPressed['KeyW'] || justPressed['ArrowUp'];
  const down = justPressed['KeyS'] || justPressed['ArrowDown'];
  const left = justPressed['KeyA'] || justPressed['ArrowLeft'];
  const right = justPressed['KeyD'] || justPressed['ArrowRight'];
  const confirm = justPressed['KeyJ'] || justPressed['Space'] || justPressed['Enter'] || mouse.leftJust;
  const back = justPressed['Escape'] || mouse.rightJust;

  if (state === 'title') {
    sfx.bgm.play('title');
    if (up) {
      menuIndex = (menuIndex + 4) % 5;
      sfx.menuMove();
    } else if (down) {
      menuIndex = (menuIndex + 1) % 5;
      sfx.menuMove();
    }
    if (mouse.active && mouse.y >= 90 && mouse.y <= 245) {
      const hovered = Math.floor((mouse.y - 90) / 31);
      if (hovered >= 0 && hovered < 5) menuIndex = hovered;
    }
    if (confirm) {
      sfx.menuConfirm();
      if (menuIndex === 0) {
        mode = 'campaign';
        state = 'select';
      } else if (menuIndex === 1) {
        mode = 'endless';
        state = 'select';
      } else if (menuIndex === 2) {
        mode = 'boss_rush';
        state = 'select';
      } else if (menuIndex === 3) {
        menuIndex = 0;
        state = 'upgrades';
      } else if (menuIndex === 4) {
        menuIndex = 0;
        state = 'codex';
      }
    }
  } else if (state === 'select') {
    if (left) {
      selectedHeroIdx = (selectedHeroIdx + HEROES.length - 1) % HEROES.length;
      sfx.menuMove();
    } else if (right) {
      selectedHeroIdx = (selectedHeroIdx + 1) % HEROES.length;
      sfx.menuMove();
    }
    if (up) {
      difficultyIdx = (difficultyIdx + DIFFICULTIES.length - 1) % DIFFICULTIES.length;
      sfx.menuMove();
    } else if (down) {
      difficultyIdx = (difficultyIdx + 1) % DIFFICULTIES.length;
      sfx.menuMove();
    }
    if (justPressed['KeyC'] || justPressed['Tab']) {
      coopEnabled = !coopEnabled;
      sfx.menuMove();
    }
    if (mode === 'campaign') {
      const maxUnlocked = Math.min(CAMPAIGN_STAGES.length - 1, save.highestStageCleared || 0);
      if (justPressed['KeyQ']) {
        startStageIdx = (startStageIdx + maxUnlocked) % (maxUnlocked + 1);
        sfx.menuMove();
      } else if (justPressed['KeyE']) {
        startStageIdx = (startStageIdx + 1) % (maxUnlocked + 1);
        sfx.menuMove();
      }
    }
    if (mouse.leftJust) {
      // Check Hero Card clicks!
      for (let i = 0; i < HEROES.length; i++) {
        const cx0 = 38 + i * 148;
        if (mouse.x >= cx0 && mouse.x <= cx0 + 140 && mouse.y >= 46 && mouse.y <= 180) {
          selectedHeroIdx = i;
          sfx.menuConfirm();
          startNewRun();
          return;
        }
      }
    }
    if (back) {
      state = 'title';
      menuIndex = 0;
    } else if (confirm) {
      sfx.menuConfirm();
      startNewRun();
    }
  } else if (state === 'map_intro') {
    mapIntroTimer -= dt;
    if (mapIntroTimer <= 0 || confirm) {
      loadCampaignMission(stageIndex);
    }
  } else if (state === 'stage_clear') {
    if (confirm) {
      sfx.menuConfirm();
      openKopitiamShop();
    }
  } else if (state === 'shop') {
    if (perkDraftChoices.length > 0) {
      if (left) {
        shopIndex = (shopIndex + 2) % 3;
        sfx.menuMove();
      } else if (right) {
        shopIndex = (shopIndex + 1) % 3;
        sfx.menuMove();
      }
      if (justPressed['Digit1']) shopIndex = 0;
      if (justPressed['Digit2']) shopIndex = 1;
      if (justPressed['Digit3']) shopIndex = 2;

      if (mouse.active && mouse.y >= 84 && mouse.y <= 236) {
        for (let i = 0; i < 3; i++) {
          const cx0 = 28 + i * 154;
          if (mouse.x >= cx0 && mouse.x <= cx0 + 146) shopIndex = i;
        }
      }

      if (confirm || justPressed['Digit1'] || justPressed['Digit2'] || justPressed['Digit3']) {
        const chosen = perkDraftChoices[shopIndex] || perkDraftChoices[0];
        if (chosen) {
          runPerks.push(chosen);
          if (chosen.id === 'nyonya_shield') hero.shield = 30;
        }
        perkDraftChoices = [];
        shopIndex = 0;
        sfx.pickup('STEADY LAH!');
      }
    } else {
      const totalRows = SHOP_ITEMS.length + 1;
      if (up) {
        shopIndex = (shopIndex + totalRows - 1) % totalRows;
        sfx.menuMove();
      } else if (down) {
        shopIndex = (shopIndex + 1) % totalRows;
        sfx.menuMove();
      }

      if (mouse.active) {
        if (mouse.y >= 242) shopIndex = SHOP_ITEMS.length;
        else if (mouse.y >= 76 && mouse.y < 238) {
          const idx = Math.floor((mouse.y - 76) / 27);
          if (idx >= 0 && idx < SHOP_ITEMS.length) shopIndex = idx;
        }
      }

      const advance =
        justPressed['Space'] ||
        justPressed['KeyN'] ||
        justPressed['Enter'] ||
        (confirm && shopIndex === SHOP_ITEMS.length);

      if (advance) {
        sfx.menuConfirm();
        if (mode === 'campaign') {
          stageIndex++;
          state = 'map_intro';
          mapIntroTimer = 2.8;
        } else if (mode === 'endless') {
          loadEndlessWave(endlessWave + 1);
        } else if (mode === 'boss_rush') {
          loadBossRushStage(stageIndex + 1);
        }
      } else if (justPressed['KeyJ'] || mouse.leftJust) {
        const item = SHOP_ITEMS[shopIndex];
        if (item && coins >= item.cost) {
          coins -= item.cost;
          sfx.coin();
          if (item.id === 'mangosteen_feast') {
            hero.hp = Math.min(hero.maxHp, hero.hp + 75);
            hero.heat = 0;
            hero.overheatTimer = 0;
            hero.pulpRations += 2;
          } else if (item.id === 'all_ammo_crate') {
            for (const k of ['musang', 'bio', 'redprawn', 'blackthorn', 'bamboo']) {
              hero.ammo[k] += 14;
            }
            hero.bioBombs += 3;
          } else if (item.id === 'kopi_vitality') {
            hero.maxHp += 25;
            hero.hp = Math.min(hero.maxHp, hero.hp + 25);
          } else if (item.id === 'airdrop_trishaw') {
            pendingAirdrop = 'trishaw_slug';
          } else if (item.id === 'airdrop_wokmech') {
            pendingAirdrop = 'wok_mech';
          } else if (item.id === 'revive_token') {
            revives += 1;
          }
        } else {
          sfx.playerHurt();
        }
      }
    }
  } else if (state === 'upgrades') {
    if (up) {
      menuIndex = (menuIndex + META_UPGRADES.length - 1) % META_UPGRADES.length;
      sfx.menuMove();
    } else if (down) {
      menuIndex = (menuIndex + 1) % META_UPGRADES.length;
      sfx.menuMove();
    }
    if (back) {
      state = 'title';
      menuIndex = 3;
    } else if (confirm) {
      const u = META_UPGRADES[menuIndex];
      const lv = save.upgrades[u.id] || 0;
      const cost = getUpgradeCost(u, lv);
      if (lv < u.maxLv && save.stars >= cost) {
        save.stars -= cost;
        save.upgrades[u.id] = lv + 1;
        writeSaveData(save);
        sfx.pickup('UPGRADE COMPLETE!');
      } else {
        sfx.playerHurt();
      }
    }
  } else if (state === 'codex') {
    const list = codexTab === 1 ? ACHIEVEMENTS : CODEX_ENTRIES;
    if (left || right) {
      codexTab = 1 - codexTab;
      menuIndex = 0;
      sfx.menuMove();
    } else if (up) {
      menuIndex = (menuIndex + list.length - 1) % list.length;
      sfx.menuMove();
    } else if (down) {
      menuIndex = (menuIndex + 1) % list.length;
      sfx.menuMove();
    }
    if (back) {
      state = 'title';
      menuIndex = 4;
    }
  } else if (state === 'paused') {
    if (justPressed['Escape'] || justPressed['KeyP']) {
      state = 'playing';
      return;
    }
    if (up) {
      pauseIndex = (pauseIndex + 3) % 4;
      sfx.menuMove();
    } else if (down) {
      pauseIndex = (pauseIndex + 1) % 4;
      sfx.menuMove();
    }
    if (confirm) {
      if (pauseIndex === 0) state = 'playing';
      else if (pauseIndex === 1) sfx.toggleMute();
      else if (pauseIndex === 2) {
        if (mode === 'campaign') loadCampaignMission(stageIndex);
        else if (mode === 'endless') loadEndlessWave(1);
        else loadBossRushStage(0);
      } else if (pauseIndex === 3) {
        initTitlePreview();
      }
    }
  } else if (state === 'victory') {
    if (confirm || back) {
      initTitlePreview();
    }
  } else if (state === 'gameover') {
    if (justPressed['KeyR'] || justPressed['KeyJ'] || mouse.leftJust) {
      hero.hp = hero.maxHp;
      if (mode === 'campaign') loadCampaignMission(stageIndex);
      else if (mode === 'endless') loadEndlessWave(1);
      else loadBossRushStage(0);
    } else if (back || justPressed['Space']) {
      initTitlePreview();
    }
  }
}

// ============================================================================
// RENDERING PIPELINE
// ============================================================================

function render() {
  const art = getArtCache();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(canvas.width / W, canvas.height / H);

  if (shakeTime > 0) {
    const sx = (Math.random() - 0.5) * shakeMag * 2;
    const sy = (Math.random() - 0.5) * shakeMag * 2;
    ctx.translate(Math.round(sx), Math.round(sy));
  }

  // 1. Multi-Biome Parallax Background, Jump-Through Platforms & Ground!
  drawPenangBackground(ctx, camX, W, H, time, currentBiome);
  drawPlatforms(ctx, platforms, camX, currentBiome, time);
  drawGround(ctx, camX, W, GROUND_Y, H, time, currentBiome);

  // 2. World-space Entities
  ctx.save();
  ctx.translate(-Math.round(camX), 0);

  for (const fp of firePools) {
    pxRect(ctx, fp.x - fp.width / 2, fp.y - 3, fp.width, 4, '#fb5607');
    pxRect(ctx, fp.x - fp.width / 3, fp.y - 5, (fp.width * 2) / 3, 3, '#ffbe0b');
  }

  // Enemy Mortar Warning Reticles on Ground!
  for (const em of enemyMortars) {
    if (Math.floor(time * 16) % 2 === 0) {
      pxRect(ctx, em.targetX - 10, GROUND_Y - 2, 20, 3, '#ff0054');
    }
    pxRect(ctx, em.x - 4, em.y - 4, 8, 8, '#140f1d');
    pxRect(ctx, em.x - 3, em.y - 3, 6, 6, '#ff9e00');
  }

  for (const pr of props) {
    if (pr.hitFlash > 0) pr.hitFlash -= 0.016;
    drawProp(ctx, pr, time);
  }

  for (const pow of pows) {
    drawPOWUncle(ctx, pow, time);
  }

  // Unoccupied or ejecting vehicles behind/beside heroes
  for (const v of vehicles) {
    if (!v.rider) drawVehicle(ctx, v, time, null);
  }

  // Pickups
  for (const pk of pickups) {
    const bob = Math.round(Math.sin(time * 8 + pk.x) * 2);
    const py = pk.y - 12 + bob;
    if (pk.kind === 'pulp') {
      pxRect(ctx, pk.x - 8, py - 6, 16, 12, '#140f1d');
      pxRect(ctx, pk.x - 7, py - 5, 14, 10, '#ca8a04');
      pxRect(ctx, pk.x - 5, py - 3, 10, 6, '#fef08a');
      pxRect(ctx, pk.x - 3, py - 2, 6, 2, '#ffffff');
    } else if (pk.kind === 'mangosteen') {
      pxRect(ctx, pk.x - 7, py - 7, 14, 13, '#140f1d');
      pxRect(ctx, pk.x - 6, py - 6, 12, 11, '#5a189a');
      pxRect(ctx, pk.x - 3, py - 9, 6, 3, '#52b788');
      pxRect(ctx, pk.x - 3, py - 3, 6, 5, '#ffffff');
    } else if (DURIAN_VARIETIES[pk.kind]) {
      const v = DURIAN_VARIETIES[pk.kind];
      pxRect(ctx, pk.x - 10, py - 10, 20, 18, '#140f1d');
      pxRect(ctx, pk.x - 9, py - 9, 18, 16, '#e9c46a');
      pxRect(ctx, pk.x - 7, py - 7, 14, 12, '#1d3557');
      ctx.fillStyle = v.spikeColor;
      ctx.font = 'bold 9px monospace';
      ctx.fillText(v.badge, pk.x - 3, py + 2);
    }
  }

  for (const e of enemies) {
    drawEnemy(ctx, e, time);
    if ((e.type === 'crab_mech' || e.type === 'shield_brute') && e.hp < e.maxHp) {
      pxRect(ctx, e.x - 16, e.y - 46, 32, 4, '#140f1d');
      pxRect(ctx, e.x - 15, e.y - 45, Math.round(30 * (e.hp / e.maxHp)), 2, '#ff006e');
    }
  }

  // Render 2P Co-op Hero + 1P Hero (or their Mounted Vehicles!)
  for (const [pl, fl] of [
    [coopHero, coopFlail],
    [hero, flail]
  ]) {
    if (!pl || pl.hp <= 0) continue;
    if (pl.vehicle) {
      drawVehicle(ctx, pl.vehicle, time, pl);
    } else {
      drawHero(ctx, pl, time, fl.state !== 'idle');
      drawDurianFlail(
        ctx,
        pl.x,
        pl.y,
        fl,
        DURIAN_VARIETIES[pl.durianType] || DURIAN_VARIETIES.kampung,
        pl.overheatTimer > 0,
        time,
        pl.heroId
      );
    }
  }

  // Thrown Bombs / Mortars / Natural Durians
  for (const bm of bombs) {
    const vStyle =
      bm.kind === 'sambal_wok'
        ? DURIAN_VARIETIES.redprawn
        : bm.kind === 'teh_mug'
        ? DURIAN_VARIETIES.bamboo
        : bm.kind === 'mortar' || bm.kind === 'natural_durian'
        ? DURIAN_VARIETIES.musang
        : DURIAN_VARIETIES.bio;
    drawDurianBall(ctx, bm.x, bm.y, vStyle, bm.rot, bm.kind === 'natural_durian');
  }

  // Spinning Debris
  for (const db of debrisList) {
    const dSpr = art.debris[db.kind] || art.debris.rivet;
    ctx.save();
    ctx.translate(Math.round(db.x), Math.round(db.y));
    const snapRot = Math.round(db.rot / (Math.PI / 4)) * (Math.PI / 4);
    ctx.rotate(snapRot);
    ctx.drawImage(dSpr, -(dSpr.width >> 1), -(dSpr.height >> 1));
    ctx.restore();
  }

  // Bio-Stench Gas Clouds
  for (const g of gasClouds) {
    const fade = Math.min(1, g.life / 1.0);
    for (const pf of g.puffs) {
      const wx = g.x + pf.ox + Math.sin(time * 2.5 + pf.phase) * 5;
      const wy = g.y + pf.oy - (1 - g.life / g.maxLife) * 14 + Math.cos(time * 2 + pf.phase) * 3;
      ctx.fillStyle = `rgba(158, 240, 26, ${(0.3 * fade).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.round(wx), Math.round(wy), pf.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Black Thorn / Teh Tarik Chain Lightning Bolts!
  for (const arc of lightningArcs) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(arc.x1, arc.y1);
    const midX = (arc.x1 + arc.x2) * 0.5 + (Math.random() - 0.5) * 14;
    const midY = (arc.y1 + arc.y2) * 0.5 + (Math.random() - 0.5) * 14;
    ctx.lineTo(midX, midY);
    ctx.lineTo(arc.x2, arc.y2);
    ctx.stroke();
  }

  // SNK Fireball / Thermobaric / Cryo Explosions!
  for (const ex of explosions) {
    if (ex.delay > 0) continue;
    const sheet =
      ex.style === 'thermobaric'
        ? art.thermobaricExplosions
        : ex.style === 'cryo'
        ? art.cryoExplosions
        : art.explosions;
    const spr = sheet[Math.min(7, ex.frame)];
    const w = Math.round(spr.width * ex.scale);
    const h = Math.round(spr.height * ex.scale);
    ctx.drawImage(spr, Math.round(ex.x - w / 2), Math.round(ex.y - h / 2), w, h);
  }

  // Friendly & Enemy Projectiles
  for (const fp of friendlyProjectiles) {
    pxRect(ctx, fp.x - fp.r - 1, fp.y - fp.r - 1, fp.r * 2 + 2, fp.r * 2 + 2, '#140f1d');
    pxRect(ctx, fp.x - fp.r, fp.y - fp.r, fp.r * 2, fp.r * 2, fp.color);
  }

  for (const b of bullets) {
    pxRect(ctx, b.x - b.r - 1, b.y - b.r - 1, b.r * 2 + 2, b.r * 2 + 2, '#140f1d');
    pxRect(ctx, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2, b.color);
    pxRect(ctx, b.x - b.r + 1, b.y - b.r + 1, Math.max(2, b.r * 2 - 2), Math.max(2, b.r * 2 - 2), '#ffffff');
  }

  for (const pt of particles) {
    pxRect(ctx, pt.x, pt.y, pt.size, pt.size, pt.color);
  }

  for (const pp of popups) {
    ctx.globalAlpha = Math.min(1, pp.life * 2);
    ctx.font = `bold ${Math.round(8 * pp.scale)}px "Noto Sans SC", monospace`;
    ctx.fillStyle = '#140f1d';
    ctx.fillText(pp.text, Math.round(pp.x - 18) + 1, Math.round(pp.y) + 1);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, Math.round(pp.x - 18), Math.round(pp.y));
    ctx.globalAlpha = 1;
  }

  ctx.restore(); // End world space

  const gs = {
    state,
    mode,
    time,
    hero,
    coopHero,
    score,
    coins,
    revives,
    combo,
    comboTimer,
    maxStageCombo,
    bestRunCombo,
    stageIndex,
    endlessWave,
    startStageIdx,
    selectedHeroIdx,
    difficultyIdx,
    coopEnabled,
    menuIndex,
    shopIndex,
    pauseIndex,
    codexTab,
    stagePowsRescued,
    lastClearCoins,
    lastClearStars,
    runStarsEarned,
    runPerks,
    perkDraftChoices,
    bossRef,
    bossTitle,
    bannerText,
    bannerTimer,
    toastText,
    toastTimer,
    muted: sfx.muted,
    save
  };

  if (state === 'playing' || state === 'paused') {
    drawHUD(ctx, gs);
  }
  if (state !== 'playing') {
    drawOverlay(ctx, gs);
  }

  ctx.restore();
}

// Expose deterministic testing/inspection bridge for headless CI & preview scripts
if (typeof window !== 'undefined') {
  window.__DURIAN_GAME__ = {
    getState: () => ({
      state,
      mode,
      stageIndex,
      endlessWave,
      biome: currentBiome,
      heroHp: hero ? hero.hp : 0,
      coins,
      score,
      enemies: enemies.length,
      vehicles: vehicles.length
    }),
    loadMission: (idx, heroId = 'ah_keong') => {
      selectedHeroIdx = Math.max(0, HEROES.findIndex((h) => h.id === heroId));
      mode = 'campaign';
      startNewRun();
      loadCampaignMission(idx);
    },
    startEndless: (wave = 1) => {
      mode = 'endless';
      startNewRun();
      loadEndlessWave(wave);
    },
    startBossRush: (idx = 0) => {
      mode = 'boss_rush';
      startNewRun();
      loadBossRushStage(idx);
    },
    openShopPreview: () => {
      coins = 180;
      openKopitiamShop();
    },
    setHeroX: (x) => {
      if (hero) {
        hero.x = x;
        camX = Math.max(0, Math.min(levelLength - W, x - 180));
      }
    }
  };
}

// Main Loop
let lastTs = performance.now();
function loop(ts) {
  const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  time += rawDt;

  sfx.bgm.update(rawDt);
  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - rawDt);

  if (state === 'playing') {
    if (justPressed['KeyM']) sfx.toggleMute();
    if (justPressed['Escape'] || justPressed['KeyP']) {
      state = 'paused';
      pauseIndex = 0;
    } else if (justPressed['KeyR']) {
      if (mode === 'campaign') loadCampaignMission(stageIndex);
      else if (mode === 'endless') loadEndlessWave(1);
      else loadBossRushStage(0);
    } else if (hitstop > 0) {
      hitstop -= rawDt;
    } else {
      updatePlaying(rawDt);
      updateEffects(rawDt);
    }
  } else {
    handleMenus(rawDt);
    updateEffects(rawDt);
  }

  for (const k in justPressed) delete justPressed[k];
  mouse.leftJust = false;
  mouse.rightJust = false;

  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
