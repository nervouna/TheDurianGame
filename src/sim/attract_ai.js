import { G, W, rng } from '../core/state.js';
import {
  setInputOverride,
  clearInputOverride,
  resetInputState
} from '../core/input.js';
import { GROUND_Y, CAMPAIGN_STAGES } from '../world.js';
import { HEROES, RUN_PERKS } from '../progression.js';
import { sfx } from '../audio.js';
import { initTitlePreview, loadCampaignMission } from './menus.js';
import { createHeroEntity, createFlailFor } from './player.js';
import { syncOrbitals } from './perks.js';

export const TITLE_ATTRACT_IDLE_SECONDS = 8.0;

const SHOWCASE_PERK_IDS = ['orbit_satellites', 'thermobaric_master'];
const SHOWCASE_VARIETIES = [
  { id: 'musang', key: 'Digit2' },
  { id: 'blackthorn', key: 'Digit5' },
  { id: 'bamboo', key: 'Digit6' }
];

export function createAttractAI() {
  return {
    active: false,
    phaseTime: 0,
    spinHoldTimer: 0,
    spinCooldown: 0,
    attackCooldown: 0,
    jumpCooldown: 0,
    subCooldown: 0,
    eatCooldown: 0,
    switchCooldown: 0,
    mountCooldown: 0,
    ejectCooldown: 0,
    vehicleRideTime: 0,
    thermoCooldown: 0.4,
    varietyCycleIdx: 0,
    lastProgressX: 0,
    stuckTimer: 0,
    unstuckTimer: 0,
    unstuckDir: 1,
    savedSnapshot: null,
    input: {
      keys: {},
      justPressed: {},
      mouse: {
        x: W / 2,
        y: 144,
        leftDown: false,
        leftJust: false,
        rightJust: false,
        active: false
      }
    }
  };
}

const attractAI = createAttractAI();

function resetAttractTimers(ai) {
  ai.phaseTime = 0;
  ai.spinHoldTimer = 0;
  ai.spinCooldown = 0;
  ai.attackCooldown = 0;
  ai.jumpCooldown = 0;
  ai.subCooldown = 0;
  ai.eatCooldown = 0;
  ai.switchCooldown = 0;
  ai.mountCooldown = 0;
  ai.ejectCooldown = 0;
  ai.vehicleRideTime = 0;
  ai.thermoCooldown = 0.4;
  ai.lastProgressX = G.hero ? G.hero.x : 76;
  ai.stuckTimer = 0;
  ai.unstuckTimer = 0;
  ai.unstuckDir = 1;
  ai.input.keys = {};
  ai.input.justPressed = {};
  ai.input.mouse.active = false;
  ai.input.mouse.leftDown = false;
  ai.input.mouse.leftJust = false;
  ai.input.mouse.rightJust = false;
}

function cloneSaveSnapshot(save) {
  try {
    return JSON.parse(JSON.stringify(save));
  } catch (_) {
    return null;
  }
}

function grantAttractShowcaseLoadout() {
  if (!G.hero) return;
  for (const perkId of SHOWCASE_PERK_IDS) {
    const perk = RUN_PERKS.find((p) => p.id === perkId);
    if (perk && !G.runPerks.some((p) => p.id === perkId)) {
      G.runPerks.push(perk);
    }
  }
  syncOrbitals();

  for (const key of ['musang', 'bio', 'redprawn', 'blackthorn', 'bamboo']) {
    G.hero.ammo[key] = Math.max(G.hero.ammo[key] || 0, 30);
  }
  G.hero.bioBombs = Math.max(G.hero.bioBombs || 0, 12);
  G.hero.pulpRations = Math.max(G.hero.pulpRations || 0, 8);
  G.hero.durianType = 'musang';
}

function maintainDemoSupplies(hero) {
  if (!hero) return;
  if (hero.pulpRations < 2) hero.pulpRations = 5;
  if (hero.bioBombs < 2) hero.bioBombs = 6;
  for (const key of ['musang', 'bio', 'redprawn', 'blackthorn', 'bamboo']) {
    if ((hero.ammo[key] || 0) < 3) {
      hero.ammo[key] = 20;
    }
  }
}

export function startAttractDemo(stageIdx = 0, heroIdx = 0, preserveScore = false) {
  if (attractAI.savedSnapshot === null && G.save) {
    attractAI.savedSnapshot = cloneSaveSnapshot(G.save);
  }

  const normalizedStage = ((stageIdx % CAMPAIGN_STAGES.length) + CAMPAIGN_STAGES.length) % CAMPAIGN_STAGES.length;
  const normalizedHero = ((heroIdx % HEROES.length) + HEROES.length) % HEROES.length;
  const chosenHero = HEROES[normalizedHero] || HEROES[0];

  resetInputState();
  G.attractMode = true;
  G.titleIdleTimer = 0;
  G.mode = 'campaign';
  G.coopEnabled = false;
  G.difficultyIdx = 1;
  G.selectedHeroIdx = normalizedHero;
  G.startStageIdx = normalizedStage;
  if (!preserveScore) {
    G.score = 0;
    G.bestRunCombo = 0;
  }
  G.combo = 0;
  G.comboTimer = 0;
  G.runStarsEarned = 0;
  G.coins = 0;
  G.revives = 0;
  G.runPerks = [];
  G.perkDraftChoices = [];
  G.pendingAirdrop = null;

  G.hero = createHeroEntity(chosenHero.id, 76, 0);
  G.flail = createFlailFor(G.hero);
  G.coopHero = null;
  G.coopFlail = null;

  loadCampaignMission(normalizedStage);
  G.m1Cues = null;
  grantAttractShowcaseLoadout();

  resetAttractTimers(attractAI);
  attractAI.active = true;
  setInputOverride(() => attractAI.input);
}

export function stopAttractDemo(returnToTitle = true) {
  attractAI.active = false;
  resetAttractTimers(attractAI);
  clearInputOverride();
  G.attractMode = false;
  G.titleIdleTimer = 0;

  if (attractAI.savedSnapshot) {
    G.save = attractAI.savedSnapshot;
    attractAI.savedSnapshot = null;
  }

  if (returnToTitle) {
    G.score = 0;
    G.coins = 0;
    G.combo = 0;
    G.comboTimer = 0;
    G.maxStageCombo = 0;
    G.bestRunCombo = 0;
    G.runPerks = [];
    G.perkDraftChoices = [];
    resetInputState();
    initTitlePreview();
    sfx.bgm.play('title');
  }
}

export function handlePhysicalInput(eventInfo) {
  if (G.attractMode) {
    if (eventInfo && eventInfo.kind === 'mousemove') {
      return false;
    }
    stopAttractDemo(true);
    return true;
  }
  if (G.state === 'title') {
    G.titleIdleTimer = 0;
  }
  return false;
}

function tickAICooldowns(ai, dt) {
  ai.phaseTime += dt;
  ai.spinHoldTimer = Math.max(0, ai.spinHoldTimer - dt);
  ai.spinCooldown = Math.max(0, ai.spinCooldown - dt);
  ai.attackCooldown = Math.max(0, ai.attackCooldown - dt);
  ai.jumpCooldown = Math.max(0, ai.jumpCooldown - dt);
  ai.subCooldown = Math.max(0, ai.subCooldown - dt);
  ai.eatCooldown = Math.max(0, ai.eatCooldown - dt);
  ai.switchCooldown = Math.max(0, ai.switchCooldown - dt);
  ai.mountCooldown = Math.max(0, ai.mountCooldown - dt);
  ai.ejectCooldown = Math.max(0, ai.ejectCooldown - dt);
  ai.thermoCooldown = Math.max(0, ai.thermoCooldown - dt);
  ai.unstuckTimer = Math.max(0, ai.unstuckTimer - dt);
}

function findNearestEnemy(hx, hy) {
  let best = null;
  let bestDist = Infinity;
  for (const e of G.enemies) {
    if (!e || e.hp <= 0) continue;
    const cy = e.y - (e.h || 32) * 0.5;
    const d = Math.hypot(e.x - hx, (cy - hy) * 0.75);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return { enemy: best, dist: bestDist };
}

function countNearbyEnemies(x, radius) {
  let count = 0;
  for (const e of G.enemies) {
    if (!e || e.hp <= 0) continue;
    if (Math.abs(e.x - x) <= radius) count++;
  }
  return count;
}

function isAirborneThreat(e, groundY) {
  if (!e) return false;
  if (
    e.type === 'ufo' ||
    e.type === 'jetpack_raider' ||
    e.type === 'sniper_drone' ||
    e.type === 'kamikaze_jelly'
  ) {
    return true;
  }
  return e.y - (e.h || 32) * 0.5 < groundY - 46;
}

function findIncomingBulletThreat(hx, hy) {
  let closest = null;
  let closestDist = Infinity;
  for (const b of G.bullets) {
    if (!b || !b.fromEnemy || b.deflected) continue;
    const dx = hx - b.x;
    const dy = hy - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 125) continue;
    const dot = dx * b.vx + dy * b.vy;
    if (dot <= 0 && dist > 38) continue;

    const speedSq = b.vx * b.vx + b.vy * b.vy;
    let missDist = dist;
    if (speedSq > 100) {
      const t = Math.max(0, Math.min(0.42, dot / speedSq));
      missDist = Math.hypot(b.x + b.vx * t - hx, b.y + b.vy * t - hy);
    }
    if (missDist <= 46 && dist < closestDist) {
      closestDist = dist;
      closest = { bullet: b, dist, missDist };
    }
  }
  return closest;
}

function detectHazardEvade(hx, hy) {
  let evadeDir = 0;
  let shouldJump = false;

  for (const em of G.enemyMortars) {
    if (em.y > 118 && Math.abs(em.targetX - hx) < 48) {
      evadeDir = hx >= em.targetX ? 1 : -1;
      if (em.y > 175) shouldJump = true;
      break;
    }
  }

  const boss = G.bossRef;
  if (boss && boss.hp > 0 && boss.telegraph) {
    const tele = boss.telegraph;
    if (tele.kind === 'mortar_reticle' && Math.abs(hx - tele.targetX) < 58) {
      evadeDir = hx >= tele.targetX ? 1 : -1;
      if (tele.timer < 0.25) shouldJump = true;
    } else if (tele.kind === 'dive_lane' && tele.timer < 0.54) {
      const nearEnd = Math.abs(hx - tele.x2) < 68 && Math.abs(hy - tele.y2) < 52;
      if (nearEnd) {
        evadeDir = hx >= tele.x2 ? 1 : -1;
        if (tele.y2 > GROUND_Y - 64) shouldJump = true;
      }
    } else if (tele.kind === 'laser_sweep' && tele.timer < 0.44) {
      if (Math.abs(hx - tele.x1) < 230) {
        shouldJump = true;
      }
    }
  }

  return { evadeDir, shouldJump };
}

function findNextAdvanceX(heroX) {
  for (const w of G.waves) {
    if (!w.spawned) return w.triggerX + 38;
  }
  return Math.max(heroX + 120, G.levelLength - 210);
}

function clampMoveToBounds(x, moveDir) {
  const minSafe = Math.max(26, G.camX + 28);
  const maxSafe = Math.max(minSafe + 40, G.levelLength - 38);
  if (moveDir < 0 && x <= minSafe + 6) return 1;
  if (moveDir > 0 && x >= maxSafe - 6) return -1;
  return moveDir;
}

function applyInputs(ai, hero, moveDir, jumpWant, extraKeys, extraJust) {
  const keys = {};
  const justPressed = {};
  const safeDir = clampMoveToBounds(hero.x, moveDir);

  if (safeDir > 0) keys.KeyD = true;
  else if (safeDir < 0) keys.KeyA = true;

  for (const [k, v] of Object.entries(extraKeys)) {
    if (v) keys[k] = true;
  }
  for (const [k, v] of Object.entries(extraJust)) {
    if (v) justPressed[k] = true;
  }

  if (jumpWant && ai.jumpCooldown <= 0) {
    const canAirJump = !hero.onGround && (hero.jumpsLeft || 0) > 0 && hero.vy > -45;
    if (hero.onGround || canAirJump) {
      justPressed.KeyK = true;
      ai.jumpCooldown = 0.34;
    }
  }

  ai.input.keys = keys;
  ai.input.justPressed = justPressed;
  ai.input.mouse.active = false;
}

function updateVehicleAttractAI(ai, hero, dt) {
  ai.vehicleRideTime += dt;
  const v = hero.vehicle;
  const armorRatio = v.hp / Math.max(1, v.maxHp);
  const nearby = countNearbyEnemies(v.x, 96);
  const { enemy: target } = findNearestEnemy(v.x, v.y - 24);
  const extraKeys = {};
  const extraJust = {};

  const shouldEject =
    ai.ejectCooldown <= 0 &&
    (armorRatio < 0.35 ||
      nearby >= 3 ||
      (nearby >= 2 && armorRatio < 0.72) ||
      (ai.vehicleRideTime >= 7.5 && nearby >= 1));

  if (shouldEject) {
    extraJust.KeyF = true;
    ai.mountCooldown = 2.6;
    ai.vehicleRideTime = 0;
    applyInputs(ai, hero, v.facing, false, extraKeys, extraJust);
    return;
  }

  let moveDir = 0;
  let jumpWant = false;
  const bulletThreat = findIncomingBulletThreat(v.x, v.y - 26);
  const hazard = detectHazardEvade(v.x, v.y - 26);

  if (target) {
    const dx = target.x - v.x;
    const airTarget = isAirborneThreat(target, v.y);
    const idealMin = airTarget ? 28 : 105;
    const idealMax = airTarget ? 120 : 210;

    if (Math.abs(dx) > idealMax) moveDir = Math.sign(dx);
    else if (Math.abs(dx) < idealMin && !airTarget) moveDir = -Math.sign(dx) || -1;

    if (Math.abs(dx) < 340) {
      extraKeys.KeyJ = true;
      if (airTarget) {
        extraKeys.KeyW = true;
        if (Math.abs(dx) < 38) moveDir = 0;
      }
      if (v.mortarCd <= 0 && Math.abs(dx) < 280) {
        extraJust.KeyU = true;
      }
    }
  } else {
    const targetX = findNextAdvanceX(v.x);
    if (v.x < targetX) moveDir = 1;
  }

  if (hazard.evadeDir !== 0) moveDir = hazard.evadeDir;
  if (hazard.shouldJump || (bulletThreat && bulletThreat.dist < 56 && bulletThreat.bullet.y > v.y - 34)) {
    jumpWant = true;
  }

  applyInputs(ai, hero, moveDir, jumpWant, extraKeys, extraJust);
}

function findMountableVehicle(hx, hy) {
  let best = null;
  let bestD = 280;
  for (const v of G.vehicles) {
    if (!v || v.rider || v.ejecting || v.hp <= 0) continue;
    const d = Math.hypot(v.x - hx, v.y - hy);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

function findNearestGasCloud(hx) {
  let best = null;
  let bestD = 240;
  for (const gc of G.gasClouds) {
    if (!gc || gc.life <= 0.3) continue;
    const d = Math.abs(gc.x - hx);
    if (d < bestD) {
      bestD = d;
      best = gc;
    }
  }
  return best;
}

function findPriorityTarget(hx, hy) {
  const { enemy, dist } = findNearestEnemy(hx, hy);
  if (enemy && dist < 390) {
    return { kind: 'enemy', obj: enemy, x: enemy.x, y: enemy.y - (enemy.h || 32) * 0.5, dist };
  }

  for (const pk of G.pickups) {
    const d = Math.abs(pk.x - hx);
    if (d < 150) {
      return { kind: 'pickup', obj: pk, x: pk.x, y: pk.y, dist: d };
    }
  }

  for (const pow of G.pows) {
    if (pow.state === 'tied' && Math.abs(pow.x - hx) < 170) {
      return { kind: 'pow', obj: pow, x: pow.x, y: pow.y - 16, dist: Math.abs(pow.x - hx) };
    }
  }

  for (const pr of G.props) {
    const d = Math.abs(pr.x - hx);
    if (d < 95) {
      return { kind: 'prop', obj: pr, x: pr.x, y: pr.y - 16, dist: d };
    }
  }

  return null;
}

function updateFootAttractAI(ai, hero, flail, dt) {
  const hx = hero.x;
  const hy = hero.y - 22;
  const extraKeys = {};
  const extraJust = {};

  if (hero.hp / Math.max(1, hero.maxHp) < 0.55 && ai.eatCooldown <= 0) {
    extraJust.KeyL = true;
    ai.eatCooldown = 0.65;
  }

  let moveDir = 0;
  let jumpWant = false;

  const bulletThreat = findIncomingBulletThreat(hx, hy);
  const hazard = detectHazardEvade(hx, hy);
  const gasCloud = findNearestGasCloud(hx);
  const mountVehicle = ai.mountCooldown <= 0 && !gasCloud ? findMountableVehicle(hx, hero.y) : null;
  const target = findPriorityTarget(hx, hy);

  if (ai.spinHoldTimer > 0) {
    extraKeys.KeyJ = true;
  }

  if (bulletThreat) {
    const b = bulletThreat.bullet;
    if (bulletThreat.dist < 98 && ai.spinCooldown <= 0) {
      moveDir = b.x >= hx ? 1 : -1;
      if (flail && flail.state === 'idle') {
        extraJust.KeyJ = true;
        extraKeys.KeyJ = true;
        ai.spinHoldTimer = 0.5;
        ai.spinCooldown = 0.15;
      } else {
        extraKeys.KeyJ = true;
        ai.spinHoldTimer = Math.max(ai.spinHoldTimer, 0.25);
      }
    }
    if (bulletThreat.dist < 52 && (!flail || flail.state === 'idle') && b.y > hero.y - 34) {
      jumpWant = true;
    }
  }

  if (mountVehicle) {
    const dx = mountVehicle.x - hx;
    if (Math.abs(dx) > 20) moveDir = Math.sign(dx);
    if (Math.hypot(dx, mountVehicle.y - hero.y) < 36 && hero.onGround) {
      extraJust.KeyF = true;
      ai.vehicleRideTime = 0;
      ai.ejectCooldown = 1.6;
    }
  } else if (gasCloud) {
    if (hero.durianType !== 'redprawn' && hero.ammo.redprawn > 0 && ai.switchCooldown <= 0) {
      extraJust.Digit4 = true;
      ai.switchCooldown = 0.35;
    }
    const dx = gasCloud.x - hx;
    if (Math.abs(dx) > 40) {
      moveDir = Math.sign(dx);
    } else if (flail && flail.state === 'idle' && ai.attackCooldown <= 0) {
      extraKeys.KeyS = true;
      extraJust.KeyJ = true;
      ai.attackCooldown = 0.28;
      ai.thermoCooldown = 5.0;
    }
  } else if (target && target.kind === 'enemy') {
    const e = target.obj;
    const dx = e.x - hx;
    const absDx = Math.abs(dx);
    const airborne = isAirborneThreat(e, hero.y);

    if (ai.thermoCooldown <= 0 && absDx < 175 && !airborne) {
      if (hero.heroId === 'ah_keong' && hero.bioBombs > 0 && ai.subCooldown <= 0 && absDx >= 56) {
        moveDir = Math.sign(dx) || 1;
        extraJust.KeyU = true;
        ai.subCooldown = 2.0;
        ai.thermoCooldown = 0.9;
      } else if (hero.ammo.bio > 0) {
        if (hero.durianType !== 'bio' && ai.switchCooldown <= 0) {
          extraJust.Digit3 = true;
          ai.switchCooldown = 0.35;
        }
        if (absDx > 52) {
          moveDir = Math.sign(dx);
        } else if (flail && flail.state === 'idle' && ai.attackCooldown <= 0) {
          extraKeys.KeyS = true;
          extraJust.KeyJ = true;
          ai.attackCooldown = 0.28;
          ai.thermoCooldown = 0.65;
        }
      }
    } else if (airborne) {
      if (hero.durianType !== 'blackthorn' && hero.ammo.blackthorn > 0 && ai.switchCooldown <= 0) {
        extraJust.Digit5 = true;
        ai.switchCooldown = 1.4;
      }
      if (absDx > 34) moveDir = Math.sign(dx);
      if (absDx < 96) {
        jumpWant = true;
        extraKeys.KeyW = true;
        if (flail && flail.state === 'idle' && ai.attackCooldown <= 0) {
          extraJust.KeyJ = true;
          ai.attackCooldown = 0.26;
        }
        if (ai.subCooldown <= 0 && hero.bioBombs > 0 && absDx > 24) {
          extraJust.KeyU = true;
          ai.subCooldown = 2.4;
        }
      }
    } else {
      const heavyContact = e.type === 'crab_mech' || e.type === 'shield_brute' || e.type === 'boss_leviathan';
      const minDist = heavyContact ? 42 : 30;
      const maxDist = heavyContact ? 66 : 58;

      if (absDx > maxDist) moveDir = Math.sign(dx);
      else if (absDx < minDist) moveDir = -Math.sign(dx) || -1;

      if (ai.switchCooldown <= 0 && !extraJust.Digit3 && !extraJust.Digit4) {
        if (e.type === 'shield_brute' && e.shieldHp > 0 && hero.durianType !== 'blackthorn') {
          extraJust.Digit5 = true;
          ai.switchCooldown = 1.8;
        } else if (ai.phaseTime > 3.0 && rng() < 0.03) {
          const pick = SHOWCASE_VARIETIES[ai.varietyCycleIdx % SHOWCASE_VARIETIES.length];
          ai.varietyCycleIdx++;
          if (hero.durianType !== pick.id && hero.ammo[pick.id] > 0) {
            extraJust[pick.key] = true;
            ai.switchCooldown = 3.2;
          }
        }
      }

      if (absDx <= 86 && flail && flail.state === 'idle' && ai.attackCooldown <= 0) {
        moveDir = Math.sign(dx) || hero.facing;
        extraJust.KeyJ = true;
        const crowd = countNearbyEnemies(hx, 92);
        if (crowd >= 2 || (e.type === 'shield_brute' && e.shieldHp > 0) || rng() < 0.35) {
          extraKeys.KeyJ = true;
          ai.spinHoldTimer = 0.46;
        }
        ai.attackCooldown = 0.28;
      }

      if (ai.subCooldown <= 0 && hero.bioBombs > 0 && absDx >= 78 && absDx <= 210) {
        moveDir = Math.sign(dx) || 1;
        extraJust.KeyU = true;
        ai.subCooldown = 2.5;
      }
    }
  } else if (target && (target.kind === 'pickup' || target.kind === 'pow')) {
    const dx = target.x - hx;
    if (Math.abs(dx) > 14) moveDir = Math.sign(dx);
    if (target.kind === 'pow' && Math.abs(dx) < 58 && flail && flail.state === 'idle' && ai.attackCooldown <= 0) {
      moveDir = Math.sign(dx) || hero.facing;
      extraJust.KeyJ = true;
      ai.attackCooldown = 0.3;
    }
  } else {
    const nextX = findNextAdvanceX(hx);
    moveDir = hx < nextX ? 1 : -1;
    if (target && target.kind === 'prop' && Math.abs(target.x - hx) < 62) {
      if (target.obj.type === 'gas_tank') {
        jumpWant = true;
      }
      if (flail && flail.state === 'idle' && ai.attackCooldown <= 0) {
        extraJust.KeyJ = true;
        ai.attackCooldown = 0.32;
      }
    }
  }

  if (hazard.evadeDir !== 0) moveDir = hazard.evadeDir;
  if (hazard.shouldJump) jumpWant = true;

  if (!target || target.kind !== 'enemy' || target.dist > 110) {
    if (Math.abs(hx - ai.lastProgressX) < 10) {
      ai.stuckTimer += dt;
      if (ai.stuckTimer > 1.35) {
        ai.unstuckTimer = 0.75;
        ai.unstuckDir = hx > G.levelLength - 140 ? -1 : 1;
        ai.stuckTimer = 0;
        jumpWant = true;
        if (flail && flail.state === 'idle') extraJust.KeyJ = true;
      }
    } else {
      ai.lastProgressX = hx;
      ai.stuckTimer = 0;
    }
  } else {
    ai.lastProgressX = hx;
    ai.stuckTimer = 0;
  }

  if (ai.unstuckTimer > 0) {
    moveDir = ai.unstuckDir;
  }

  applyInputs(ai, hero, moveDir, jumpWant, extraKeys, extraJust);
}

export function updateAttractAI(dt) {
  if (!G.attractMode) return;

  if (G.state === 'stage_clear' || G.state === 'victory' || G.state === 'gameover') {
    const nextStage = (G.stageIndex + 1) % CAMPAIGN_STAGES.length;
    const nextHero = (G.selectedHeroIdx + 1) % HEROES.length;
    startAttractDemo(nextStage, nextHero, true);
    return;
  }

  if (G.state !== 'playing' || !G.hero) {
    attractAI.input.keys = {};
    attractAI.input.justPressed = {};
    return;
  }

  tickAICooldowns(attractAI, dt);
  maintainDemoSupplies(G.hero);

  if (G.bossFinisher && G.bossFinisher.timer > 0) {
    attractAI.input.keys = {};
    attractAI.input.justPressed = {};
    return;
  }

  if (G.hero.vehicle) {
    updateVehicleAttractAI(attractAI, G.hero, dt);
  } else {
    updateFootAttractAI(attractAI, G.hero, G.flail, dt);
  }
}
