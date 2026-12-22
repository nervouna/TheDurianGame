import { G, W, GRAVITY, hasPerk, addPopup, rng } from '../core/state.js';
import { GROUND_Y } from '../world.js';
import { DIFFICULTIES } from '../progression.js';
import { sfx } from '../audio.js';
import {
  spawnParticles,
  spawnSNKExplosion,
  spawnPickup,
  awardCoins
} from './props.js';
import { triggerExplosion, hurtPlayer, getNearestLivingPlayer, damageEnemy } from './combat.js';
import { createBossParts, triggerBossIntro, updateBossAI } from './bosses.js';

const ENEMY_STATS = {
  mars_grunt: { hp: 34, w: 22, h: 32, score: 200, coins: 4, shootCd: () => 1.6 + rng() },
  jetpack_raider: { hp: 38, w: 24, h: 34, score: 300, coins: 6, shootCd: () => 1.45 + rng() * 0.7 },
  shield_brute: { hp: 78, w: 28, h: 38, score: 520, coins: 9, shootCd: () => 2.0, shieldHp: 55 },
  mortar_bug: { hp: 56, w: 30, h: 26, score: 450, coins: 8, shootCd: () => 2.3 + rng() * 0.6 },
  kamikaze_jelly: { hp: 26, w: 22, h: 24, score: 280, coins: 5, shootCd: () => 99 },
  sniper_drone: { hp: 42, w: 24, h: 20, score: 420, coins: 7, shootCd: () => 2.4 },
  ufo: { hp: 44, w: 38, h: 22, score: 350, coins: 6, shootCd: () => 1.4 + rng() },
  crab_mech: { hp: 125, w: 44, h: 40, score: 850, coins: 15, shootCd: () => 1.8 },
  boss: { hp: 760, w: 106, h: 70, score: 10000, coins: 55, shootCd: () => 0.9 },
  boss_naga: { hp: 920, w: 96, h: 72, score: 12500, coins: 65, shootCd: () => 0.85 },
  boss_wafer: { hp: 1080, w: 104, h: 74, score: 15000, coins: 75, shootCd: () => 0.85 },
  boss_leviathan: { hp: 1240, w: 118, h: 78, score: 18000, coins: 85, shootCd: () => 0.8 },
  boss_emperor: { hp: 1550, w: 112, h: 84, score: 30000, coins: 120, shootCd: () => 0.75 }
};

export function isBossType(t) {
  return t === 'boss' || t === 'boss_naga' || t === 'boss_wafer' || t === 'boss_leviathan' || t === 'boss_emperor';
}

export function spawnEnemy(def) {
  const diff = DIFFICULTIES[G.difficultyIdx] || DIFFICULTIES[1];
  const endlessScale = G.mode === 'endless' ? 1 + (G.endlessWave - 1) * 0.09 : 1.0;
  const mult = diff.hpMult * endlessScale;

  const stats = ENEMY_STATS[def.type] || { hp: 34, w: 22, h: 32, score: 200, coins: 4, shootCd: () => 1.8 };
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
    shootTimer: stats.shootCd(),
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
    hitStun: 0,
    knockVx: 0,
    knockVy: 0,
    knockDir: 0,
    seed: rng() * 10,
    phase: 0,
    emperorMutatedAnnounced: false,
    parts: null,
    telegraph: null,
    chargeState: null,
    attackSeq: 0,
    dying: false,
    finisherTriggered: false,
    coreExposed: false
  };
  if (isBossType(def.type)) {
    e.parts = createBossParts(def.type, mult);
    G.enemies.push(e);
    G.bossRef = e;
    sfx.bgm.play('boss');
    triggerBossIntro(e);
  } else {
    G.enemies.push(e);
  }
}

function campaignProgressX() {
  let x = G.hero ? G.hero.x : 0;
  let anyLiving = false;
  if (G.hero && G.hero.hp > 0) {
    x = G.hero.x;
    anyLiving = true;
  }
  if (G.coopHero && G.coopHero.hp > 0) {
    x = anyLiving ? Math.max(x, G.coopHero.x) : G.coopHero.x;
  }
  return x;
}

const BURN_TICK_INTERVAL = 0.5;

function enemyStandingInFire(e) {
  for (const fp of G.firePools) {
    if (Math.abs(e.x - fp.x) < fp.width * 0.6 && Math.abs(e.y - fp.y) < 22) return true;
  }
  return false;
}

function tickBurn(e, dt) {
  if (!(e.burnTimer > 0)) {
    e.burnTick = 0;
    return;
  }
  e.burnTimer = Math.max(0, e.burnTimer - dt);
  e.burnTick = (e.burnTick || 0) + dt;
  if (e.burnTick < BURN_TICK_INTERVAL || e.hp <= 0) return;
  e.burnTick -= BURN_TICK_INTERVAL;
  const inPool = enemyStandingInFire(e);
  const base = isBossType(e.type) ? 4 : 6;
  damageEnemy(e, inPool ? base * 0.5 : base, 0, true);
}

export function updateCampaignWaves() {
  if (G.mode !== 'campaign' || !G.hero) return;
  const progressX = campaignProgressX();
  for (const w of G.waves) {
    if (!w.spawned && progressX >= w.triggerX) {
      w.spawned = true;
      if (G.hero.shield < 30 && hasPerk('nyonya_shield')) G.hero.shield = 30;
      if (w.banner) {
        G.bannerText = w.banner;
        G.bannerTimer = 3.0;
        G.bannerMaxTimer = 3.0;
      }
      for (const ed of w.enemies) spawnEnemy(ed);
    }
  }
}

export function checkEndlessWaveClear(onOpenShop, onNextWave) {
  if (G.mode !== 'endless' || !G.endlessSpawnDone || G.enemies.length !== 0) {
    return false;
  }
  G.endlessSpawnDone = false;
  awardCoins(28 + G.endlessWave * 4, G.hero.x, G.hero.y);
  if (G.coopHero && G.coopHero.hp <= 0) {
    G.coopHero.hp = Math.round(G.coopHero.maxHp * 0.5);
    G.coopHero.x = G.hero.x - 24;
    G.coopHero.y = GROUND_Y;
  }
  if (G.endlessWave % 3 === 0) {
    onOpenShop();
  } else {
    onNextWave(G.endlessWave + 1);
  }
  return true;
}

function updateStandardEnemy(e, dt, slowMult, target) {
  const tx = target ? target.x : e.x;
  const ty = target ? target.y : GROUND_Y;
  const tvx = target ? target.vx || 0 : 0;
  const dx = tx - e.x;
  if (e.type === 'mars_grunt') {
    e.vy += GRAVITY * dt;
    if (e.stunTimer <= 0) {
      const targetDist = 115 + Math.sin(G.time * 2 + e.seed) * 26;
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
      e.shootTimer = 2.0 + rng() * 0.8;
      sfx.alienShoot();
      G.bullets.push({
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
    const hoverX = tx - e.facing * 95 + Math.sin(G.time * 3 + e.seed) * 45;
    const hoverY = 105 + Math.sin(G.time * 4 + e.seed) * 28;
    e.x += (hoverX - e.x) * 2.2 * slowMult * dt;
    e.y += (hoverY - e.y) * 2.5 * slowMult * dt;
    e.shootTimer -= dt * slowMult;
    if (e.shootTimer <= 0 && Math.abs(dx) < 300) {
      e.shootTimer = 1.65 + rng() * 0.6;
      const a = Math.atan2((ty - 20) - e.y, tx - e.x);
      sfx.alienShoot();
      G.bullets.push({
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
      G.bullets.push({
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
    if (e.y < GROUND_Y || e.vy < 0) {
      e.vy += GRAVITY * dt;
      e.y = Math.min(GROUND_Y, e.y + e.vy * dt);
      if (e.y >= GROUND_Y) e.vy = 0;
    }
    e.shootTimer -= dt * slowMult;
    if (e.shootTimer <= 0 && Math.abs(dx) < 360) {
      e.shootTimer = 2.6;
      sfx.mortarLaunch();
      const flightT = 1.15;
      const targetX = tx + tvx * 0.25;
      G.enemyMortars.push({
        x: e.x,
        y: e.y - 24,
        targetX,
        vx: (targetX - e.x) / flightT,
        vy: -0.5 * GRAVITY * 0.72 * flightT
      });
    }
  } else if (e.type === 'kamikaze_jelly') {
    const a = Math.atan2((ty - 22) - e.y, tx - e.x);
    e.x += Math.cos(a) * 76 * slowMult * dt;
    e.y += Math.sin(a) * 76 * slowMult * dt;
    if (target && Math.hypot(e.x - target.x, e.y - (target.y - 20)) < 20) {
      hurtPlayer(target, 18);
      spawnSNKExplosion(e.x, e.y, 2, 10, 0.8);
      e.hp = 0;
      return false;
    }
  } else if (e.type === 'sniper_drone') {
    const perchX = tx - e.facing * 165;
    const perchY = 86 + Math.sin(G.time * 2.5 + e.seed) * 18;
    e.x += (perchX - e.x) * 1.6 * slowMult * dt;
    e.y += (perchY - e.y) * 2.0 * slowMult * dt;

    if (e.aimTelegraph > 0) {
      e.aimTelegraph -= dt * slowMult;
      if (e.aimTelegraph <= 0) {
        sfx.alienShoot();
        G.bullets.push({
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
        e.aimAngle = Math.atan2((ty - 20) - e.y, tx - e.x);
        e.aimTelegraph = 0.75;
      }
    }
  } else if (e.type === 'ufo') {
    const orbitX = tx + Math.sin(G.time * 1.8 + e.seed) * 100;
    const orbitY = 78 + Math.cos(G.time * 2.3 + e.seed) * 18;
    e.x += (orbitX - e.x) * 1.8 * slowMult * dt;
    e.y += (orbitY - e.y) * 2.2 * slowMult * dt;

    e.shootTimer -= dt * slowMult;
    if (e.shootTimer <= 0 && Math.abs(dx) < 280) {
      e.shootTimer = 1.9 + rng() * 0.7;
      const a = Math.atan2((ty - 20) - e.y, tx - e.x);
      sfx.alienShoot();
      G.bullets.push({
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
    if (e.y < GROUND_Y || e.vy < 0) {
      e.vy += GRAVITY * dt;
      e.y = Math.min(GROUND_Y, e.y + e.vy * dt);
      if (e.y >= GROUND_Y) e.vy = 0;
    }
    e.shootTimer -= dt * slowMult;
    if (e.shootTimer <= 0 && Math.abs(dx) < 320) {
      e.shootTimer = 2.1;
      sfx.alienShoot();
      for (const vy of [-28, 8]) {
        G.bullets.push({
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
  }
  return true;
}

function isGroundEnemyType(type) {
  return type === 'mars_grunt' || type === 'shield_brute' || type === 'mortar_bug' || type === 'crab_mech';
}

function stepEnemyHitStun(e, dt) {
  e.hitStun = Math.max(0, e.hitStun - dt);
  if (isGroundEnemyType(e.type)) {
    e.knockVx *= Math.exp(-5.5 * dt);
    e.knockVy += GRAVITY * dt;
    e.x += e.knockVx * dt;
    e.y += e.knockVy * dt;
    if (e.y >= GROUND_Y) {
      e.y = GROUND_Y;
      e.knockVy = 0;
      e.knockVx *= Math.exp(-8.0 * dt);
    }
  } else {
    const airDamp = Math.exp(-6.5 * dt);
    e.knockVx *= airDamp;
    e.knockVy *= airDamp;
    e.x += e.knockVx * dt;
    e.y = Math.min(GROUND_Y - 14, Math.max(28, e.y + e.knockVy * dt));
  }
  const minX = Math.max(16, G.camX - 24);
  const maxX = Math.max(minX, G.levelLength - 16);
  e.x = Math.max(minX, Math.min(maxX, e.x));
  e.vx = e.knockVx;
  e.vy = e.knockVy;
}

export function updateEnemies(dt) {
  const activePlayers = G.coopHero && G.coopHero.hp > 0 ? [G.hero, G.coopHero] : [G.hero];

  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.hp <= 0) {
      if (G.bossFinisher && G.bossFinisher.boss === e) {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        continue;
      }
      G.enemies.splice(i, 1);
      continue;
    }

    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (Array.isArray(e.parts)) {
      for (const pt of e.parts) {
        if (pt.hitFlash > 0) pt.hitFlash = Math.max(0, pt.hitFlash - dt);
      }
    }
    if (e.poisonTimer > 0) e.poisonTimer -= dt;
    if (e.stunTimer > 0) e.stunTimer -= dt;
    tickBurn(e, dt);
    if (e.hp <= 0) continue;

    if (e.freezeTimer > 0) {
      e.freezeTimer -= dt;
      continue;
    }

    const target = getNearestLivingPlayer(e.x, e.y) || G.hero;
    const aimX = target ? target.x : e.x;

    if (G.bossIntro && G.bossIntro.timer > 0) {
      if (isBossType(e.type)) {
        const dx = aimX - e.x;
        e.facing = dx >= 0 ? 1 : -1;
        updateBossAI(e, dt, 1.0);
      }
      continue;
    }

    if (e.type === 'kamikaze_jelly' && e.batted) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      for (const other of G.enemies) {
        if (other !== e && other.hp > 0 && Math.hypot(other.x - e.x, (other.y - other.h * 0.5) - e.y) < other.w * 0.6 + 14) {
          triggerExplosion(e.x, e.y, 64, 72);
          e.hp = 0;
          break;
        }
      }
      if (e.x < G.camX - 40 || e.x > G.camX + W + 40) e.hp = 0;
      continue;
    }

    if ((e.type === 'crab_mech' || isBossType(e.type)) && e.hp < e.maxHp * 0.55) {
      e.smokeTimer += dt;
      if (e.smokeTimer >= 0.14) {
        e.smokeTimer = 0;
        spawnParticles(
          e.x + (rng() - 0.5) * (e.w * 0.6),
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
    const dx = aimX - e.x;

    if (e.hitStun > 0 && !isBossType(e.type)) {
      stepEnemyHitStun(e, dt);
      continue;
    }

    e.facing = dx >= 0 ? 1 : -1;

    if (isBossType(e.type)) {
      updateBossAI(e, dt, slowMult);
    } else if (!updateStandardEnemy(e, dt, slowMult, target)) {
      continue;
    }

    for (const pl of activePlayers) {
      if (!pl) continue;
      if (
        !pl.vehicle &&
        Math.abs(e.x - pl.x) < e.w * 0.38 + 6 &&
        Math.abs((e.y - e.h * 0.5) - (pl.y - 20)) < e.h * 0.42 + 12
      ) {
        hurtPlayer(pl, 10);
      }
    }
  }
}
