import {
  G,
  W,
  GRAVITY,
  triggerAchievement,
  addShake,
  addChromaPulse,
  addPopup,
  rng
} from '../core/state.js';
import { GROUND_Y, CAMPAIGN_STAGES } from '../world.js';
import { DIFFICULTIES, writeSaveData } from '../progression.js';
import { sfx } from '../audio.js';
import {
  spawnParticles,
  spawnSNKExplosion,
  spawnDebris,
  spawnPickup,
  spawnShockwave,
  awardCoins
} from './props.js';
import { spawnEnemy } from './enemies.js';
import { getNearestLivingPlayer } from './combat.js';
import { openKopitiamShop } from './menus.js';
import { applyCableImpulse } from './cables.js';

export const BOSS_INTRO_META = {
  boss: {
    name: 'MOTHER-KRAKEN MK-PENANG',
    subtitle: '外星噬星母舰 · CHEW JETTY OVERLORD',
    accentColor: '#f72585'
  },
  boss_naga: {
    name: 'MECHA-NAGA MK-II',
    subtitle: '盘塔机甲巨蟒 · KEK LOK SI WYRM',
    accentColor: '#ffbe0b'
  },
  boss_wafer: {
    name: 'WAFER OVERLORD 9000',
    subtitle: '晶圆蚀刻巨像 · BAYAN LEPAS COLOSSUS',
    accentColor: '#00f5d4'
  },
  boss_leviathan: {
    name: 'DREADNOUGHT BELACAN-X',
    subtitle: '深海巨鳌战列舰 · STRAIT WARSHIP',
    accentColor: '#fb5607'
  },
  boss_emperor: {
    name: 'EMPEROR ZORGON',
    subtitle: '外星榴莲暴君 · BALIK PULAU HIVE TYRANT',
    accentColor: '#c77dff'
  }
};

const BOSS_PART_SPECS = {
  boss: [
    { id: 'left_cannon', label: 'LEFT PLASMA TENTACLE', ox: -34, oy: -12, r: 17, hp: 145 },
    { id: 'right_cannon', label: 'RIGHT PLASMA TENTACLE', ox: 34, oy: -12, r: 17, hp: 145 }
  ],
  boss_naga: [
    { id: 'jade_horn', label: 'JADE HORN RESONATOR', ox: -4, oy: -44, r: 18, hp: 230 }
  ],
  boss_wafer: [
    { id: 'top_pod', label: 'UPPER LASER TURRET POD', ox: -34, oy: -50, r: 17, hp: 190 },
    { id: 'bot_pod', label: 'LOWER LASER TURRET POD', ox: -34, oy: -14, r: 17, hp: 190 }
  ],
  boss_leviathan: [
    { id: 'mortar_deck', label: 'DECK MORTAR BATTERY', ox: -16, oy: -56, r: 20, hp: 280 }
  ],
  boss_emperor: [
    { id: 'left_pauldron', label: 'LEFT ROYAL PAULDRON', ox: -36, oy: -38, r: 18, hp: 240 },
    { id: 'right_pauldron', label: 'RIGHT ROYAL PAULDRON', ox: 36, oy: -38, r: 18, hp: 240 }
  ]
};

export function createBossParts(bossType, mult = 1) {
  const specs = BOSS_PART_SPECS[bossType] || BOSS_PART_SPECS.boss;
  return specs.map((spec) => {
    const scaled = Math.max(40, Math.round(spec.hp * mult));
    return {
      id: spec.id,
      label: spec.label,
      ox: spec.ox,
      oy: spec.oy,
      r: spec.r,
      hp: scaled,
      maxHp: scaled,
      broken: false,
      hitFlash: 0
    };
  });
}

function isPartBroken(e, partId) {
  if (!e || !Array.isArray(e.parts)) return false;
  const pt = e.parts.find((p) => p.id === partId);
  return Boolean(pt && pt.broken);
}

function countParts(e, wantBroken) {
  if (!e || !Array.isArray(e.parts)) return 0;
  let total = 0;
  for (const pt of e.parts) {
    if (Boolean(pt.broken) === wantBroken) total++;
  }
  return total;
}

export function triggerBossIntro(e) {
  if (!e) return;
  const meta = BOSS_INTRO_META[e.type] || BOSS_INTRO_META.boss;
  G.bossIntro = {
    timer: 2.0,
    maxTimer: 2.0,
    bossType: e.type,
    name: meta.name,
    subtitle: meta.subtitle,
    accentColor: meta.accentColor
  };
  sfx.announce('WARNING! BOSS!', 0.65, 1.02);
}

export function updateBossIntro(rawDt) {
  if (!G.bossIntro) return false;
  G.bossIntro.timer = Math.max(0, G.bossIntro.timer - rawDt);
  if (G.bossIntro.timer <= 0) {
    G.bossIntro = null;
    return false;
  }
  return true;
}

export function getBossCoreDamageMult(e) {
  if (!e || e.type !== 'boss_emperor' || !Array.isArray(e.parts)) return 1.0;
  const broken = countParts(e, true);
  if (broken >= 2) return 1.25;
  if (broken === 1) return 1.125;
  return 1.0;
}

function handleBossPartBroken(e, pt) {
  const px = e.x + pt.ox;
  const py = e.y + pt.oy;

  sfx.explosion(true);
  addShake(8, 0.34);
  addChromaPulse(0.78);
  G.hitstop = Math.max(G.hitstop, 0.055);
  spawnSNKExplosion(px, py, 4, 20, 1.15, 'thermobaric');
  spawnShockwave(px, py, 118, 0.4, '#ffbe0b', 0.88);
  applyCableImpulse(px, py, 195, 270);
  spawnDebris(px, py, 'rivet', 5);
  spawnParticles(px, py, 20, ['#ffbe0b', '#ff006e', '#ffffff'], 40, 185, 220, 3);

  awardCoins(18, px, py);
  G.score += 1200;
  const drops = ['musang', 'blackthorn', 'redprawn', 'pulp'];
  spawnPickup(px, Math.min(GROUND_Y - 12, py), drops[Math.floor(rng() * drops.length)]);

  let extraTag = pt.label;
  if (e.type === 'boss') {
    extraTag = 'VOLLEY WEAKENED!';
  } else if (e.type === 'boss_naga' && pt.id === 'jade_horn') {
    e.telegraph = null;
    e.chargeState = null;
    e.shootTimer = Math.max(e.shootTimer, 1.9);
    extraTag = 'BARRAGE INTERRUPTED!';
  } else if (e.type === 'boss_wafer') {
    extraTag = 'LASER SWEEP SHRUNK!';
  } else if (e.type === 'boss_leviathan' && pt.id === 'mortar_deck') {
    if (e.telegraph && e.telegraph.kind === 'mortar_reticle') {
      e.telegraph = null;
    }
    extraTag = 'MORTARS DISABLED!';
  } else if (e.type === 'boss_emperor') {
    const brokenCount = countParts(e, true);
    e.coreExposed = brokenCount >= 2;
    extraTag = brokenCount >= 2 ? 'CORE EXPOSED (+25% DMG)!' : 'ARMOR CRACKED!';
  }

  addPopup(px, py - 18, `PART BREAK! ${extraTag}`, '#ffbe0b', 1.25);
}

export function damageBossParts(e, dmg, hitCtx) {
  if (!e || !Array.isArray(e.parts) || e.parts.length === 0 || !hitCtx) {
    return { hitAny: false, breakBonusDmg: 0 };
  }
  const hitX = hitCtx.hitX;
  const hitY = hitCtx.hitY;
  const hitRadius = hitCtx.hitRadius ?? 18;
  if (!Number.isFinite(hitX) || !Number.isFinite(hitY)) {
    return { hitAny: false, breakBonusDmg: 0 };
  }

  const hits = [];
  for (const pt of e.parts) {
    if (pt.broken) continue;
    const dist = Math.hypot(e.x + pt.ox - hitX, e.y + pt.oy - hitY);
    if (dist <= pt.r + hitRadius) {
      hits.push({ pt, dist });
    }
  }
  if (hits.length === 0) {
    return { hitAny: false, breakBonusDmg: 0 };
  }

  if (!hitCtx.isBlast && hits.length > 1) {
    hits.sort((a, b) => a.dist - b.dist);
    hits.length = 1;
  }

  let breakBonusDmg = 0;
  for (const { pt } of hits) {
    const partDmg = Math.max(1, Math.round(dmg * (hitCtx.isBlast ? 0.78 : 0.9)));
    pt.hp = Math.max(0, pt.hp - partDmg);
    pt.hitFlash = 0.14;
    if (pt.hp <= 0 && !pt.broken) {
      pt.broken = true;
      pt.hitFlash = 0.28;
      handleBossPartBroken(e, pt);
      breakBonusDmg += Math.round(e.maxHp * 0.04);
    }
  }

  return { hitAny: true, breakBonusDmg };
}

export function checkBossPhaseTransition(e) {
  if (e.type === 'boss_emperor' && !e.emperorMutatedAnnounced && e.hp < e.maxHp * 0.65) {
    e.emperorMutatedAnnounced = true;
    addShake(10, 0.5);
    addChromaPulse(0.85);
    G.bannerText = '佐贡偷吃黑刺榴莲上火变异!! JELAK MUTATION!!';
    G.bannerTimer = 3.2;
    G.bannerMaxTimer = 3.2;
    sfx.announce('DANGER! EMPEROR MUTATED!', 0.62, 1.05);
    spawnSNKExplosion(e.x, e.y, 5, 34, 1.2, 'thermobaric');
    spawnShockwave(e.x, e.y - 18, 165, 0.5, '#ff006e', 0.95);
    applyCableImpulse(e.x, e.y - 18, 220, 340);
  }
}

function clampArenaX(x) {
  const minX = Math.max(48, G.levelLength - W + 48);
  const maxX = Math.max(minX + 40, G.levelLength - 44);
  return Math.max(minX, Math.min(maxX, x));
}

function updateBossOrbit(e, dt, rage) {
  const arenaCenter = Math.max(W * 0.6, G.levelLength - 180);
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
    const tx = G.levelLength - 110 + Math.sin(e.phase * 1.1) * 45;
    e.x += (tx - e.x) * 2.0 * dt;
    e.y = GROUND_Y - 6;
  } else if (e.type === 'boss_emperor') {
    const speed = rage ? 2.2 : 1.5;
    const tx = arenaCenter + Math.sin(e.phase * speed) * 135;
    const ty = 112 + Math.cos(e.phase * speed * 1.6) * 38;
    e.x += (tx - e.x) * 3.0 * dt;
    e.y += (ty - e.y) * 3.0 * dt;
  }
}

function chooseBossTelegraphSpec(e, rage) {
  e.attackSeq = (e.attackSeq || 0) + 1;
  const seq = e.attackSeq;

  if (e.type === 'boss') {
    return seq % 2 === 1
      ? { kind: 'laser_sweep', dur: rage ? 0.65 : 0.78, color: '#f72585' }
      : { kind: 'dive_lane', dur: rage ? 0.64 : 0.75, color: '#ff006e' };
  }
  if (e.type === 'boss_naga') {
    return seq % 2 === 1
      ? { kind: 'dive_lane', dur: rage ? 0.65 : 0.78, color: '#ffbe0b' }
      : { kind: 'laser_sweep', dur: rage ? 0.68 : 0.80, color: '#a3e635' };
  }
  if (e.type === 'boss_wafer') {
    const intactPods = countParts(e, false);
    if (seq % 3 === 0) {
      return { kind: 'dive_lane', dur: 0.7, color: '#ff0054' };
    }
    return {
      kind: 'laser_sweep',
      dur: rage ? 0.72 : 0.84,
      color: '#00f5d4',
      beamCount: 1 + intactPods
    };
  }
  if (e.type === 'boss_leviathan') {
    const mortarBroken = isPartBroken(e, 'mortar_deck');
    if (seq % 2 === 1 && !mortarBroken) {
      return { kind: 'mortar_reticle', dur: rage ? 0.70 : 0.82, color: '#fb5607' };
    }
    return { kind: 'laser_sweep', dur: rage ? 0.64 : 0.74, color: '#ffbe0b' };
  }
  const mod = seq % 3;
  if (mod === 1) return { kind: 'laser_sweep', dur: rage ? 0.62 : 0.74, color: '#c77dff' };
  if (mod === 2) return { kind: 'dive_lane', dur: rage ? 0.62 : 0.72, color: '#ffbe0b' };
  return { kind: 'mortar_reticle', dur: rage ? 0.68 : 0.78, color: '#a3e635' };
}

function bossAimPoint(e, fallbackDx) {
  const target = getNearestLivingPlayer(e.x, e.y);
  if (!target) return { x: e.x + fallbackDx, y: GROUND_Y - 20 };
  return { x: target.x, y: target.y - 20 };
}

function startBossTelegraph(e, rage) {
  const spec = chooseBossTelegraphSpec(e, rage);
  const aim = bossAimPoint(e, -160);
  const heroX = aim.x;
  const heroY = aim.y;
  const originX = e.x;
  const originY = e.type === 'boss_leviathan' ? e.y - 34 : e.y - 14;

  let x2 = heroX;
  let y2 = heroY;
  let targetX = heroX;
  let targetY = heroY;
  const baseAngle = Math.atan2(heroY - originY, heroX - originX);

  if (spec.kind === 'laser_sweep') {
    const startA = baseAngle - 0.35;
    x2 = originX + Math.cos(startA) * 280;
    y2 = originY + Math.sin(startA) * 280;
  } else if (spec.kind === 'dive_lane') {
    const dir = heroX >= e.x ? 1 : -1;
    targetX = clampArenaX(heroX + dir * 32);
    targetY = e.type === 'boss_leviathan' ? GROUND_Y - 6 : Math.max(76, Math.min(GROUND_Y - 36, heroY));
    x2 = targetX;
    y2 = targetY;
  } else if (spec.kind === 'mortar_reticle') {
    targetX = clampArenaX(heroX);
    targetY = GROUND_Y;
    x2 = targetX;
    y2 = GROUND_Y;
  }

  e.telegraph = {
    kind: spec.kind,
    timer: spec.dur,
    maxTimer: spec.dur,
    x1: originX,
    y1: originY,
    x2,
    y2,
    targetX,
    targetY,
    color: spec.color,
    beamCount: spec.beamCount || 1,
    baseAngle
  };
}

function maybeSpawnBossAdd(e) {
  const arenaCenter = Math.max(W * 0.6, G.levelLength - 180);
  if (G.enemies.length < 4 && rng() < 0.38) {
    const addType = e.type === 'boss_wafer' ? 'kamikaze_jelly' : 'mars_grunt';
    spawnEnemy({
      type: addType,
      x: G.levelLength - 55,
      y: addType === 'kamikaze_jelly' ? 120 : GROUND_Y
    });
    if (rng() < 0.6) {
      const bossDrops = ['musang', 'bio', 'redprawn', 'blackthorn', 'pulp'];
      spawnPickup(
        arenaCenter - 110 + rng() * 160,
        80,
        bossDrops[Math.floor(rng() * bossDrops.length)]
      );
    }
  }
}

function executeTelegraphedAttack(e, tele, rage) {
  const aim = bossAimPoint(e, -150);
  const heroX = aim.x;
  const heroY = aim.y;
  const originX = tele.x1;
  const originY = tele.y1;

  if (tele.kind === 'dive_lane') {
    const dur = 0.4;
    const dx = tele.x2 - e.x;
    const dy = e.type === 'boss_leviathan' ? 0 : tele.y2 - e.y;
    e.chargeState = {
      vx: dx / dur,
      vy: dy / dur,
      timer: dur
    };
    sfx.swing(true);
    addShake(4, 0.14);
    spawnParticles(e.x, e.y - 16, 12, [tele.color, '#ffffff'], 40, 160, 100, 3);
    return;
  }

  if (tele.kind === 'mortar_reticle') {
    if (e.type === 'boss_leviathan' && isPartBroken(e, 'mortar_deck')) {
      return;
    }
    sfx.mortarLaunch();
    const salvo = rage ? 2 : 1;
    for (let m = 0; m < salvo; m++) {
      const tx = m === 0 ? tele.targetX : clampArenaX(tele.targetX + (rng() - 0.5) * 76);
      const flightT = 1.05;
      G.enemyMortars.push({
        x: e.x - 18,
        y: e.y - 38,
        targetX: tx,
        vx: (tx - (e.x - 18)) / flightT,
        vy: -0.5 * GRAVITY * 0.72 * flightT
      });
    }
    maybeSpawnBossAdd(e);
    return;
  }

  sfx.alienShoot();
  const baseA = Math.atan2(heroY - originY, heroX - originX);

  if (e.type === 'boss') {
    const brokenCannons = countParts(e, true);
    const count = Math.max(1, (rage ? 7 : 5) - brokenCannons * 2);
    const speed = brokenCannons >= 2 ? 128 : 150;
    for (let k = 0; k < count; k++) {
      const spread = (k - (count - 1) / 2) * 0.21;
      G.bullets.push({
        x: originX,
        y: originY,
        vx: Math.cos(baseA + spread) * speed,
        vy: Math.sin(baseA + spread) * speed,
        r: 5,
        dmg: 15,
        color: k % 2 === 0 ? '#ff006e' : '#ffbe0b',
        fromEnemy: true
      });
    }
  } else if (e.type === 'boss_naga') {
    const hornBroken = isPartBroken(e, 'jade_horn');
    const count = hornBroken ? 2 : rage ? 6 : 4;
    const speed = hornBroken ? 132 : 162;
    for (let k = 0; k < count; k++) {
      const spread = (k - (count - 1) / 2) * 0.19;
      G.bullets.push({
        x: originX,
        y: originY,
        vx: Math.cos(baseA + spread) * speed,
        vy: Math.sin(baseA + spread) * speed,
        r: 5,
        dmg: hornBroken ? 12 : 16,
        color: k % 2 === 0 ? '#a3e635' : '#ffbe0b',
        fromEnemy: true
      });
    }
  } else if (e.type === 'boss_wafer') {
    const beams = Math.max(1, tele.beamCount || 1 + countParts(e, false));
    for (let k = 0; k < beams; k++) {
      const spread = (k - (beams - 1) / 2) * 0.24;
      for (let shot = 0; shot < 2; shot++) {
        const speed = 158 + shot * 32;
        G.bullets.push({
          x: originX,
          y: originY,
          vx: Math.cos(baseA + spread) * speed,
          vy: Math.sin(baseA + spread) * speed,
          r: 5,
          dmg: 15,
          color: k % 2 === 0 ? '#00f5d4' : '#f72585',
          fromEnemy: true
        });
      }
    }
  } else if (e.type === 'boss_leviathan') {
    const count = rage ? 4 : 3;
    for (let k = 0; k < count; k++) {
      const spread = (k - (count - 1) / 2) * 0.16;
      G.bullets.push({
        x: originX - 24,
        y: originY,
        vx: Math.cos(baseA + spread) * 155,
        vy: Math.sin(baseA + spread) * 155,
        r: 5,
        dmg: 15,
        color: '#ffbe0b',
        fromEnemy: true
      });
    }
  } else {
    const count = rage ? 7 : 5;
    for (let k = 0; k < count; k++) {
      const spread = (k - (count - 1) / 2) * 0.2;
      G.bullets.push({
        x: originX,
        y: originY,
        vx: Math.cos(baseA + spread) * 156,
        vy: Math.sin(baseA + spread) * 156,
        r: 5,
        dmg: 16,
        color: k % 2 === 0 ? '#c77dff' : '#ffbe0b',
        fromEnemy: true
      });
    }
  }

  maybeSpawnBossAdd(e);
}

function updateBossTelegraph(e, dt, slowMult, rage) {
  const tele = e.telegraph;
  if (!tele) return;
  tele.timer -= dt * slowMult;
  tele.x1 = e.x;
  tele.y1 = e.type === 'boss_leviathan' ? e.y - 34 : e.y - 14;

  if (tele.kind === 'laser_sweep') {
    const progress = Math.max(0, Math.min(1, 1 - tele.timer / Math.max(0.01, tele.maxTimer)));
    const sweepA = tele.baseAngle + (-0.35 + progress * 0.7);
    tele.x2 = tele.x1 + Math.cos(sweepA) * 280;
    tele.y2 = tele.y1 + Math.sin(sweepA) * 280;
  }

  if (tele.timer <= 0) {
    e.telegraph = null;
    executeTelegraphedAttack(e, tele, rage);
    const hornSlow = e.type === 'boss_naga' && isPartBroken(e, 'jade_horn') ? 0.45 : 0;
    e.shootTimer = (rage ? 0.95 : 1.35) + hornSlow;
  }
}

export function updateBossAI(e, dt, slowMult) {
  e.phase += dt * slowMult;
  const rage = e.hp < e.maxHp * 0.5;

  if (G.bossIntro && G.bossIntro.timer > 0) {
    updateBossOrbit(e, dt * 0.55, rage);
    return;
  }

  if (e.chargeState && e.chargeState.timer > 0) {
    e.chargeState.timer -= dt * slowMult;
    e.x = clampArenaX(e.x + e.chargeState.vx * dt * slowMult);
    if (e.type !== 'boss_leviathan') {
      e.y = Math.max(68, Math.min(GROUND_Y - 14, e.y + e.chargeState.vy * dt * slowMult));
    }
    spawnParticles(e.x, e.y - 18, 1, ['#ffbe0b', '#ff006e'], 20, 70, 0, 3);
    if (e.chargeState.timer <= 0) {
      e.chargeState = null;
    }
    return;
  }

  if (e.telegraph) {
    updateBossOrbit(e, dt * 0.35, rage);
    updateBossTelegraph(e, dt, slowMult, rage);
    return;
  }

  updateBossOrbit(e, dt, rage);

  e.shootTimer -= dt * slowMult;
  if (e.shootTimer <= 0) {
    startBossTelegraph(e, rage);
  }
}

export function startBossFinisher(e) {
  if (!e || e.finisherTriggered || G.bossFinisher) return;
  e.finisherTriggered = true;
  e.dying = true;
  e.telegraph = null;
  e.chargeState = null;
  e.hitFlash = 0.25;
  G.bullets.length = 0;
  G.enemyMortars.length = 0;

  const centerY = e.type === 'boss_leviathan' ? e.y - 34 : e.y - e.h * 0.5;
  G.bossFinisher = {
    timer: 1.65,
    maxTimer: 1.65,
    x: e.x,
    y: centerY,
    boss: e,
    explosionTick: 0
  };

  G.timeScale = 0.24;
  G.cameraTargetZoom = 1.26;
  G.letterbox = Math.max(G.letterbox || 0, 0.25);

  sfx.explosion(true);
  addShake(10, 0.45);
  addChromaPulse(0.95);
  spawnSNKExplosion(e.x, centerY, 5, 28, 1.35, 'thermobaric');
  spawnShockwave(e.x, centerY, 175, 0.55, '#ffbe0b', 0.95);
  applyCableImpulse(e.x, centerY, 240, 380);
  addPopup(e.x, centerY - 28, 'FINAL BLOW!!', '#ffd166', 1.35);
}

function finalizeEndlessBossKill(e) {
  sfx.explosion(true);
  addShake(11, 0.6);
  addChromaPulse(1.0);
  spawnSNKExplosion(e.x, e.y, 8, 42, 1.35, 'thermobaric');
  spawnShockwave(e.x, e.y - 24, 190, 0.58, '#ffbe0b', 1.0);
  applyCableImpulse(e.x, e.y - 24, 240, 420);
  if (!G.attractMode) {
    G.save.stars += 2;
    G.runStarsEarned += 2;
    writeSaveData(G.save);
  }
  spawnPickup(e.x, GROUND_Y, 'mangosteen');
}

export function updateBossFinisher(rawDt) {
  const fin = G.bossFinisher;
  if (!fin) return false;

  fin.timer = Math.max(0, fin.timer - rawDt);
  const elapsed = fin.maxTimer - fin.timer;
  const targetBurstCount = Math.floor(elapsed / 0.24);

  while (fin.explosionTick < targetBurstCount && fin.timer > 0.12) {
    fin.explosionTick++;
    const bx = fin.x + (rng() - 0.5) * ((fin.boss?.w || 90) * 0.85);
    const by = fin.y + (rng() - 0.5) * ((fin.boss?.h || 64) * 0.85);
    if (fin.boss) fin.boss.hitFlash = 0.14;
    sfx.explosion(fin.explosionTick % 2 === 0);
    addShake(8.5, 0.28);
    addChromaPulse(0.85);
    spawnSNKExplosion(bx, by, 4, 24, 1.2, fin.explosionTick % 2 === 0 ? 'thermobaric' : 'fire');
    spawnShockwave(bx, by, 145, 0.42, fin.explosionTick % 2 === 0 ? '#f72585' : '#ffbe0b', 0.88);
    applyCableImpulse(bx, by, 210, 310);
    spawnDebris(bx, by, 'rivet', 4);
    spawnParticles(bx, by, 14, ['#ffbe0b', '#ff006e', '#ffffff'], 40, 210, 200, 3);
  }

  if (fin.timer <= 0.28 && fin.timer > 0) {
    const t = fin.timer / 0.28;
    G.timeScale = 1.0 - (1.0 - 0.24) * t;
    G.cameraTargetZoom = 1.0;
  }

  if (fin.timer <= 0) {
    const boss = fin.boss;
    G.bossFinisher = null;
    G.timeScale = 1.0;
    G.cameraTargetZoom = 1.0;
    if (boss) {
      boss.dying = false;
      const idx = G.enemies.indexOf(boss);
      if (idx >= 0) G.enemies.splice(idx, 1);
    }
    G.bossRef = null;
    if (G.mode === 'endless') {
      finalizeEndlessBossKill(boss);
    } else if (boss) {
      handleBossVictory(boss);
    }
    return false;
  }

  return true;
}

export function handleBossVictory(e) {
  sfx.explosion(true);
  addShake(14, 0.95);
  addChromaPulse(1.0);
  spawnSNKExplosion(e.x, e.y, 11, 52, 1.5, 'thermobaric');
  spawnShockwave(e.x, e.y - 24, 210, 0.65, '#ffbe0b', 1.0);
  applyCableImpulse(e.x, e.y - 24, 280, 480);
  spawnDebris(e.x, e.y, 'rivet', 14);
  spawnParticles(e.x, e.y, 65, ['#ffbe0b', '#ff006e', '#a3e635', '#ffffff'], 50, 260, 200, 4);

  if (G.mode === 'campaign') {
    const clearAch = ['clear_m1', 'clear_m2', 'clear_m3', 'clear_m4', 'campaign_clear'][G.stageIndex];
    if (clearAch) triggerAchievement(clearAch);

    const diff = DIFFICULTIES[G.difficultyIdx] || DIFFICULTIES[1];
    const stars = Math.max(2, Math.round((2 + G.stageIndex) * diff.rewardMult));
    const bonusCoins = Math.round((45 + G.stageIndex * 15) * diff.rewardMult);

    G.coins += bonusCoins;
    if (!G.attractMode) {
      G.save.stars += stars;
      G.runStarsEarned += stars;
      G.save.highestStageCleared = Math.max(G.save.highestStageCleared || 0, G.stageIndex + 1);
      G.save.totalScore += G.score;
      writeSaveData(G.save);
    }

    G.lastClearCoins = bonusCoins;
    G.lastClearStars = stars;
    G.score += G.stagePowsRescued * 1000 + G.maxStageCombo * 120;

    if (G.stageIndex >= CAMPAIGN_STAGES.length - 1) {
      sfx.stageClearFanfare();
      sfx.announce('PENANG IS LIBERATED! MISSION COMPLETE!', 0.8, 1.05);
      G.state = 'victory';
      sfx.bgm.play('title');
    } else {
      sfx.stageClearFanfare();
      sfx.announce('MISSION COMPLETE!', 0.8, 1.08);
      G.state = 'stage_clear';
      sfx.bgm.play('shop');
    }
  } else if (G.mode === 'boss_rush') {
    const stars = 3;
    G.save.stars += stars;
    G.runStarsEarned += stars;
    G.coins += 65;
    writeSaveData(G.save);

    if (G.stageIndex >= CAMPAIGN_STAGES.length - 1) {
      triggerAchievement('boss_rush_clear');
      sfx.stageClearFanfare();
      G.state = 'victory';
      sfx.bgm.play('title');
    } else {
      openKopitiamShop();
    }
  }
}
