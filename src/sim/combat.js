import { G, W, GRAVITY, hasPerk, triggerAchievement, addShake, addChromaPulse, addPopup, addCombo, rng } from '../core/state.js';
import { isKeyDown, getMouseState } from '../core/input.js';
import { DURIAN_ORDER, DURIAN_VARIETIES, GROUND_Y } from '../world.js';
import { HEROES, DIFFICULTIES, writeSaveData } from '../progression.js';
import { sfx } from '../audio.js';
import {
  spawnParticles,
  spawnDirectionalSparks,
  spawnParryFlash,
  spawnSNKExplosion,
  spawnDebris,
  spawnPickup,
  spawnShockwave,
  awardCoins,
  damageStreetProp,
  rescuePow
} from './props.js';
import { ejectFromVehicle } from './vehicles.js';
import { isBossType } from './enemies.js';
import {
  checkBossPhaseTransition,
  damageBossParts,
  getBossCoreDamageMult,
  startBossFinisher
} from './bosses.js';
import { createVerletChain, resetVerletChain, stepVerletChain } from './verlet_chain.js';
import { applyCableImpulse } from './cables.js';
import {
  plantDurianPylon,
  fireWokParryBeam,
  spawnThermobaricEmbers
} from './perks.js';

export function circleHitsEnemyOrPart(e, cx, cy, cr, bodyScale = 0.45) {
  if (Math.hypot(e.x - cx, (e.y - e.h * 0.5) - cy) < cr + e.w * bodyScale) {
    return true;
  }
  if (Array.isArray(e.parts)) {
    for (const pt of e.parts) {
      if (!pt.broken && Math.hypot(e.x + pt.ox - cx, e.y + pt.oy - cy) < cr + pt.r + 4) {
        return true;
      }
    }
  }
  return false;
}

export function getBaseDamageBonus() {
  return 1 + (G.save.upgrades.chain_alloy || 0) * 0.06;
}

export function getNearestLivingPlayer(x, y) {
  const candidates = [];
  if (G.hero && G.hero.hp > 0) candidates.push(G.hero);
  if (G.coopHero && G.coopHero.hp > 0) candidates.push(G.coopHero);
  if (candidates.length === 0) return G.hero || G.coopHero || null;
  let best = candidates[0];
  let bestD = Infinity;
  for (const p of candidates) {
    const dx = p.x - x;
    const dy = p.y - 20 - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function livingPartner(p) {
  if (!p || !G.coopHero || !G.hero) return null;
  const other = p.playerIndex === 1 ? G.hero : G.coopHero;
  if (!other || other.hp <= 0) return null;
  return other;
}

function finishRunGameOver() {
  if (G.state === 'gameover') return;
  if (G.mode === 'endless') {
    const waveStars = Math.max(1, Math.floor(G.endlessWave / 2));
    G.save.stars += waveStars;
    G.runStarsEarned += waveStars;
    G.save.bestEndlessWave = Math.max(G.save.bestEndlessWave || 0, G.endlessWave);
    writeSaveData(G.save);
  }
  G.state = 'gameover';
  sfx.explosion(true);
  sfx.announce('GAME OVER!', 0.65, 0.95);
  sfx.bgm.stop();
}

export function triggerThermobaricCombo(gx, gy, baseRadius, options = {}) {
  const master = hasPerk('thermobaric_master');
  const boost = master ? 1.45 : 1.0;
  const r = Math.round(baseRadius * 1.65 * boost);
  const dmg = Math.round(88 * boost * getBaseDamageBonus());

  if (G.m1Cues) G.m1Cues.ignited = true;
  sfx.thermobaricBoom();
  addShake(11, 0.42);
  addChromaPulse(0.95);
  G.hitstop = Math.max(G.hitstop, 0.06);
  spawnSNKExplosion(gx, gy - 12, 6, 30, 1.35, 'thermobaric');
  spawnShockwave(gx, gy - 12, Math.max(150, r * 1.45), 0.48, '#f72585', 1.0);
  applyCableImpulse(gx, gy - 16, Math.max(230, r * 1.9), 460);
  spawnParticles(gx, gy - 10, 32, ['#a3e635', '#f72585', '#ffbe0b', '#ffffff'], 60, 250, 240, 3);
  addPopup(gx, gy - 42, '毒火沼气大轰爆!! THERMOBARIC!!', '#f72585', 1.3);
  triggerAchievement('thermobaric');

  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    if (circleHitsEnemyOrPart(e, gx, gy, r, 0.45)) {
      e.burnTimer = 4.0;
      e.poisonTimer = 4.0;
      damageEnemy(e, dmg, Math.sign(e.x - gx) || 1, true, {
        hitX: gx,
        hitY: gy,
        hitRadius: r,
        isBlast: true
      });
    }
  }

  if (master && !options.fromEmber) {
    spawnThermobaricEmbers(gx, gy - 14, 3);
  }
}

export function spawnBioGasCloud(x, y, radius = 46, duration = 4.8) {
  const gy = Math.min(y, GROUND_Y - 12);
  for (let i = G.firePools.length - 1; i >= 0; i--) {
    const fp = G.firePools[i];
    if (Math.abs(fp.x - x) < radius + fp.width * 0.5 && gy > GROUND_Y - 68) {
      G.firePools.splice(i, 1);
      triggerThermobaricCombo(x, GROUND_Y - 18, radius);
      return;
    }
  }

  sfx.gasBurst();
  G.gasClouds.push({
    x,
    y: gy,
    radius,
    life: duration,
    maxLife: duration,
    tickTimer: 0,
    puffs: Array.from({ length: 10 }, (_, idx) => ({
      ox: (rng() - 0.5) * radius * 1.35,
      oy: (rng() - 0.6) * radius * 0.85,
      r: 10 + rng() * 14,
      phase: idx * 0.85
    }))
  });
  addPopup(x, gy - 24, 'BAU BUSUK! 毒香弥漫!', '#a3e635');
}

export function spawnFirePool(x, y = GROUND_Y, width = 52) {
  for (let i = G.gasClouds.length - 1; i >= 0; i--) {
    const g = G.gasClouds[i];
    if (Math.abs(g.x - x) < g.radius + width * 0.5) {
      const gx = g.x;
      const gr = g.radius;
      G.gasClouds.splice(i, 1);
      triggerThermobaricCombo(gx, GROUND_Y - 18, gr);
      return;
    }
  }

  G.firePools.push({
    x,
    y,
    width,
    life: 3.4,
    tick: 0
  });
}

export function triggerChainLightning(startX, startY, maxTargets = 4, dmg = 28) {
  sfx.zap();
  let curX = startX;
  let curY = startY;
  const hitIds = new Set();

  for (let step = 0; step < maxTargets; step++) {
    let best = null;
    let bestD = 175;
    for (const e of G.enemies) {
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
    G.lightningArcs.push({ x1: curX, y1: curY, x2: nx, y2: ny, life: 0.2 });

    if (best.shieldHp > 0) best.shieldHp = Math.max(0, best.shieldHp - dmg * 1.5);
    best.stunTimer = Math.max(best.stunTimer, 0.32);
    damageEnemy(best, dmg * (best.poisonTimer > 0 ? 1.25 : 1.0), Math.sign(nx - curX) || 1, false);
    curX = nx;
    curY = ny;
  }
}

export function triggerCryoShatter(e) {
  e.freezeTimer = 0;
  sfx.freezeShatter();
  addShake(5.5, 0.18);
  spawnSNKExplosion(e.x, e.y - e.h * 0.5, 2, 12, 0.85, 'cryo');
  spawnDebris(e.x, e.y - 16, 'ice_shard', 5);
  addPopup(e.x, e.y - e.h - 8, '破冰碎裂!! SHATTER!', '#67e8f9', 1.15);
  triggerAchievement('cryo_breaker');

  if (hasPerk('frost_heart') && G.hero) {
    G.hero.hp = Math.min(G.hero.maxHp, G.hero.hp + 5);
  }

  const shardCount = hasPerk('frost_heart') ? 8 : 5;
  for (let i = 0; i < shardCount; i++) {
    const a = (i * Math.PI * 2) / shardCount;
    G.friendlyProjectiles.push({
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

export function triggerExplosion(x, y, radius = 68, damage = 65) {
  for (let i = G.gasClouds.length - 1; i >= 0; i--) {
    const g = G.gasClouds[i];
    if (Math.hypot(g.x - x, g.y - y) < radius + g.radius) {
      const gx = g.x;
      const gr = g.radius;
      G.gasClouds.splice(i, 1);
      triggerThermobaricCombo(gx, GROUND_Y - 18, gr);
    }
  }

  const heavy = radius >= 90;
  sfx.explosion(radius > 50);
  addShake(7.5, 0.3);
  addChromaPulse(heavy ? 0.85 : 0.55);
  G.hitstop = Math.max(G.hitstop, 0.045);
  spawnSNKExplosion(x, y - 18, 4, 22, 1.2);
  spawnShockwave(x, y - 16, Math.max(96, radius * 1.45), heavy ? 0.46 : 0.36, '#ff9f1c', heavy ? 0.95 : 0.72);
  applyCableImpulse(x, y - 16, Math.max(185, radius * 2.2), 260 + radius * 1.8);
  spawnDebris(x, y - 10, 'rivet', 5);
  spawnParticles(x, y - 12, 22, ['#ffbe0b', '#fb5607', '#ffffff', '#495057'], 45, 220, 280, 3);
  addPopup(x, y - 34, 'KABOOM!!', '#ff9f1c', 1.2);

  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    if (circleHitsEnemyOrPart(e, x, y - 14, radius, 0.4)) {
      if (e.shieldHp > 0) e.shieldHp = 0;
      damageEnemy(e, damage, Math.sign(e.x - x) || 1, true, {
        hitX: x,
        hitY: y - 14,
        hitRadius: radius,
        isBlast: true
      });
    }
  }
}

export function damageEnemy(e, dmg, knockDir = 1, isBlast = false, hitCtx = null) {
  if (e.hp <= 0) return;

  if (e.freezeTimer > 0 && dmg >= 26 && !isBlast) {
    dmg *= 1.45;
    triggerCryoShatter(e);
  }

  let actualDmg = isBossType(e.type) ? dmg * getBossCoreDamageMult(e) : dmg;
  if (isBossType(e.type) && Array.isArray(e.parts) && hitCtx) {
    const partResult = damageBossParts(e, actualDmg, hitCtx);
    if (partResult.hitAny) {
      actualDmg = Math.max(1, Math.round(actualDmg * 0.75)) + partResult.breakBonusDmg;
    }
  }

  e.hp -= actualDmg;
  e.hitFlash = 0.11;
  addCombo(1);

  if (!isBossType(e.type)) {
    const applyImpact = (!isBlast || dmg >= 22) && knockDir !== 0;
    if (applyImpact) {
      const heavyOrCrit = Boolean(hitCtx?.isHeavy || hitCtx?.isCrit || (isBlast && dmg >= 40));
      const dir = knockDir >= 0 ? 1 : -1;
      const isHeavyBody = e.type === 'crab_mech' || e.type === 'shield_brute';
      const kbScale = isHeavyBody ? 0.42 : 1.0;
      const isGroundEnemy =
        e.type === 'mars_grunt' ||
        e.type === 'shield_brute' ||
        e.type === 'mortar_bug' ||
        e.type === 'crab_mech';

      e.hitStun = Math.max(e.hitStun || 0, heavyOrCrit ? 0.28 : 0.16);
      e.knockDir = dir;
      e.knockVx = dir * (heavyOrCrit ? 195 : 145) * kbScale;
      e.vx = e.knockVx;
      e.knockVy = isGroundEnemy
        ? (heavyOrCrit ? -138 : -96) * (isHeavyBody ? 0.55 : 1.0)
        : heavyOrCrit
        ? -68
        : -42;
      e.vy = e.knockVy;
    }
  } else {
    e.hitStun = 0;
    e.knockVx = 0;
    e.knockVy = 0;
    checkBossPhaseTransition(e);
  }

  if (e.hp <= 0) {
    G.score += e.score;
    G.save.totalKills = (G.save.totalKills || 0) + 1;
    triggerAchievement('first_blood');
    awardCoins(e.coins || 5, e.x, e.y);

    if (hasPerk('vampire_pulp') && G.combo >= 5) {
      awardCoins(3, e.x, e.y);
      if (rng() < 0.22) spawnPickup(e.x, e.y, 'pulp');
    }

    if (isBossType(e.type)) {
      startBossFinisher(e);
    } else if (e.type === 'crab_mech' || e.type === 'ufo' || e.type === 'sniper_drone') {
      sfx.explosion(e.type === 'crab_mech');
      spawnSNKExplosion(e.x, e.y - e.h * 0.5, e.type === 'crab_mech' ? 4 : 2, 18, 1.05);
      spawnDebris(e.x, e.y - 12, e.type === 'sniper_drone' ? 'wafer' : 'rivet', 4);
      addPopup(e.x, e.y - e.h, 'WRECKED!', '#ffbe0b');
      if (rng() < 0.45) {
        const dropPool = ['musang', 'blackthorn', 'bamboo', 'pulp'];
        spawnPickup(e.x, e.y, dropPool[Math.floor(rng() * dropPool.length)]);
      }
    } else {
      sfx.alienScream();
      spawnParticles(e.x, e.y - e.h * 0.5, 18, ['#80ed99', '#c77dff', '#b5e48c', '#ffffff'], 35, 180, 340, 3);
      const words =
        e.poisonTimer > 0
          ? ['CHOKED!', '臭晕了!', 'MELTED!']
          : ['SPLAT!', 'PADU!', 'SHIOK!', '扁他!'];
      addPopup(e.x, e.y - e.h, words[Math.floor(rng() * words.length)], '#ffd166');
      if (rng() < 0.28) {
        spawnPickup(e.x, e.y, rng() < 0.6 ? 'pulp' : 'bio');
      }
    }
  } else if (!isBlast) {
    addPopup(e.x + (rng() - 0.5) * 10, e.y - e.h - 4, `-${Math.round(actualDmg)}`, '#ffffff');
  }
}

export function hurtPlayer(p, rawDmg) {
  if (!p || p.invuln > 0 || G.state !== 'playing' || G.bossFinisher) return;
  const diff = DIFFICULTIES[G.difficultyIdx] || DIFFICULTIES[1];
  const scaledDmg = Math.max(4, Math.round(rawDmg * diff.dmgMult));

  if (p.vehicle) {
    p.vehicle.hp -= scaledDmg;
    p.vehicle.hitFlash = 0.1;
    if (p.vehicle.anim) {
      p.vehicle.anim.suspensionV += 48;
      p.vehicle.anim.riderBobV += 30;
    }
    p.invuln = 0.35;
    sfx.hitMeat(false);
    addShake(3.5, 0.12);
    if (p.vehicle.hp <= 0) {
      ejectFromVehicle(p, true);
    }
    return;
  }

  if (p.shield > 0) {
    const absorbed = Math.min(p.shield, scaledDmg);
    p.shield -= absorbed;
    const rem = scaledDmg - absorbed;
    p.invuln = 0.6;
    sfx.deflect();
    addChromaPulse(0.35);
    addPopup(p.x, p.y - 44, '娘惹盾抵挡!', '#72efdd');
    if (rem <= 0) return;
    p.hp = Math.max(0, p.hp - rem);
    p.hurtTimer = 0.28;
  } else {
    const actual = p.overheatTimer > 0 ? Math.round(scaledDmg * 0.65) : scaledDmg;
    p.hp = Math.max(0, p.hp - actual);
    p.invuln = 0.85;
    p.hurtTimer = 0.28;
    sfx.playerHurt();
    addShake(5, 0.2);
    addPopup(p.x, p.y - 44, `-${actual} ALAMAK!`, '#ff4d6d');
  }

  G.combo = 0;

  if (p.hp > 0) return;

  if (p.playerIndex === 0 && G.attractMode) {
    p.hp = p.maxHp;
    p.invuln = 2.0;
    p.hurtTimer = 0;
    G.bullets.length = 0;
    return;
  }

  if (G.revives > 0) {
    G.revives--;
    p.hp = p.maxHp;
    p.invuln = 2.4;
    p.hurtTimer = 0;
    p.downAnnounce = false;
    G.bullets.length = 0;
    sfx.overheat('PHOENIX DURIAN REVIVE!');
    addShake(9, 0.4);
    spawnSNKExplosion(p.x, p.y - 20, 4, 28, 1.1, 'thermobaric');
    addPopup(p.x, p.y - 56, `续命金牌发动!! 满血复活! (剩余+${G.revives}UP)`, '#ffd166', 1.25);
    return;
  }

  p.vx = 0;
  p.vy = 0;
  const partner = livingPartner(p);
  if (partner) {
    if (!p.downAnnounce) {
      p.downAnnounce = true;
      const tag = p.playerIndex === 1 ? '2P' : '1P';
      addPopup(p.x, p.y - 52, `${tag} 倒下! 靠近救援!`, '#ff4d6d', 1.05);
    }
    return;
  }

  finishRunGameOver();
}

export function getAimAngleFor(p) {
  const m = getMouseState();
  if (p.playerIndex === 1) {
    let kx = 0;
    let ky = 0;
    if (isKeyDown('ArrowLeft')) kx -= 1;
    if (isKeyDown('ArrowRight')) kx += 1;
    if (isKeyDown('ArrowUp')) ky -= 1;
    if (isKeyDown('ArrowDown')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      if (kx === 0) return ky < 0 ? -Math.PI / 2 : Math.PI / 2;
      return Math.atan2(ky, kx);
    }
    return p.facing >= 0 ? -0.12 : Math.PI + 0.12;
  }

  let kx = 0;
  let ky = 0;
  if (isKeyDown('KeyA') || (!G.coopEnabled && isKeyDown('ArrowLeft'))) kx -= 1;
  if (isKeyDown('KeyD') || (!G.coopEnabled && isKeyDown('ArrowRight'))) kx += 1;
  if (isKeyDown('KeyW') || (!G.coopEnabled && isKeyDown('ArrowUp'))) ky -= 1;
  if (isKeyDown('KeyS') || (!G.coopEnabled && isKeyDown('ArrowDown'))) ky += 1;

  if (kx !== 0 || ky !== 0) {
    if (kx === 0) return ky < 0 ? -Math.PI / 2 : Math.PI / 2;
    return Math.atan2(ky, kx);
  }

  if (m.active && m.leftDown) {
    return Math.atan2(m.y - (p.y - 24), m.x + G.camX - p.x);
  }
  return p.facing >= 0 ? -0.12 : Math.PI + 0.12;
}

export function cycleDurianVariety(p, slotId = null, delta = 1) {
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

export function consumeVarietyAmmo(p, amount = 1) {
  const v = p.durianType;
  if (!DURIAN_VARIETIES[v].infinite) {
    p.ammo[v] = Math.max(0, p.ammo[v] - amount);
    if (p.ammo[v] === 0) {
      p.durianType = 'kampung';
      addPopup(p.x, p.y - 46, '切回甘榜铁刺榴莲!', '#ecf39e');
    }
  }
}

export function eatDurianHeal(p) {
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
    addChromaPulse(0.75);
    addPopup(p.x, p.y - 58, '上火狂暴!! SUPER FEVER!!', '#ffbe0b', 1.25);
    spawnShockwave(p.x, p.y - 20, 115, 0.42, '#ff9f1c', 0.7);
    applyCableImpulse(p.x, p.y - 24, 170, 210);
    G.shockwaves.push({ x: p.x, y: p.y, dir: 1, life: 0.45, maxLife: 0.45, color: '#ff9f1c' });
    G.shockwaves.push({ x: p.x, y: p.y, dir: -1, life: 0.45, maxLife: 0.45, color: '#ff9f1c' });
  }
}

export function throwHeroSubWeapon(p) {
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

  G.bombs.push({
    kind: subType,
    x: p.x + dir * 10,
    y: p.y - 26,
    vx: Math.cos(aim) * 235 + p.vx * 0.3,
    vy: Math.min(-145, Math.sin(aim) * 225 - 90),
    rot: 0
  });
}

function triggerParryEffects(x, y, dirAngle) {
  G.hitstop = Math.max(G.hitstop, 0.065);
  sfx.deflect();
  addChromaPulse(0.45);
  addShake(4.5, 0.14);
  spawnParryFlash(x, y, dirAngle);
  spawnShockwave(x, y, 60, 0.25, '#ffd166', 0.5);
  spawnDirectionalSparks(x, y, dirAngle, 14, ['#ffffff', '#fef08a', '#ffd166', '#ffbe0b']);
  applyCableImpulse(x, y, 120, 110);
}

export function checkFlailHits(p, f, variety, heavyMult = 1.0) {
  const hDef = HEROES.find((h) => h.id === p.heroId) || HEROES[0];
  const hitR = f.radius * (p.overheatTimer > 0 ? 1.4 : 1.1) + 7;
  const deflectR = hitR + hDef.deflectBonus;
  const isCritRoll = rng() < hDef.critChance;
  const critMult = isCritRoll ? 1.35 : 1.0;
  const baseDmg =
    22 *
    variety.dmgMult *
    heavyMult *
    critMult *
    (p.overheatTimer > 0 ? 1.45 : 1.0) *
    getBaseDamageBonus();

  for (const b of G.bullets) {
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
      triggerParryEffects(b.x, b.y, a);
      G.score += 60;
      addCombo(1);
      G.save.totalDeflects = (G.save.totalDeflects || 0) + 1;
      if (G.save.totalDeflects >= 15) triggerAchievement('deflect_ace');

      addPopup(b.x, b.y - 8, p.heroId === 'mei_ling' ? '锅气爆反!!' : '弹反! DEFLECT!', '#ffd166');

      if (hasPerk('triple_deflect')) {
        for (const sp of [-0.24, 0.24]) {
          G.friendlyProjectiles.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(a + sp) * 330,
            vy: Math.sin(a + sp) * 330,
            r: 4,
            dmg: 32,
            color: '#ffd166',
            homing: true,
            life: 0.9
          });
        }
        fireWokParryBeam(p, b.y, p.facing >= 0 ? 1 : -1);
      }
    }
  }

  for (const pow of G.pows) {
    if (pow.state !== 'tied') continue;
    if (Math.hypot(pow.x - f.x, (pow.y - 18) - f.y) < hitR + 14) {
      rescuePow(pow);
    }
  }

  for (let i = G.props.length - 1; i >= 0; i--) {
    const pr = G.props[i];
    if (f.hitSet.has(pr)) continue;
    if (Math.hypot(pr.x - f.x, (pr.y - 16) - f.y) < hitR + 18) {
      f.hitSet.add(pr);
      damageStreetProp(pr, i, baseDmg, p.x);
    }
  }

  for (const e of G.enemies) {
    if (e.hp <= 0 || f.hitSet.has(e)) continue;
    if (circleHitsEnemyOrPart(e, f.x, f.y, hitR, 0.46)) {
      f.hitSet.add(e);
      const knockDir = f.x >= p.x ? 1 : -1;

      if (e.type === 'kamikaze_jelly' && !e.batted) {
        e.batted = true;
        e.vx = knockDir * 360;
        e.vy = -45;
        triggerParryEffects(e.x, e.y - 12, Math.atan2(e.vy, e.vx));
        addPopup(e.x, e.y - 20, 'HOME RUN!! 拍飞自爆水母!', '#ffd166');
        continue;
      }

      const fromFront = (p.x - e.x) * e.facing > 0;
      if (e.type === 'shield_brute' && e.shieldHp > 0 && fromFront && heavyMult < 1.3 && !variety.lightning) {
        e.shieldHp -= baseDmg * 0.75;
        sfx.deflect();
        addChromaPulse(0.30);
        spawnParticles(f.x, f.y, 6, ['#00f5d4', '#ffffff'], 30, 100, 100, 2);
        addPopup(e.x, e.y - 42, e.shieldHp <= 0 ? '破盾!! SHIELD BREAK!' : '护盾格挡! 用蓄力重击!', '#00f5d4');
        continue;
      }

      const isCrit = heavyMult > 1.2 || variety.id === 'musang' || isCritRoll;
      sfx.hitMeat(isCrit);
      G.hitstop = Math.max(G.hitstop, isCrit ? 0.042 : 0.022);
      addShake(isCrit ? 5.5 : 3.0, 0.14);
      if (isCrit) {
        addChromaPulse(heavyMult > 1.2 ? 0.58 : 0.42);
        if (heavyMult > 1.2) {
          spawnShockwave(f.x, f.y, 74, 0.28, variety.pulpColor, 0.55);
          applyCableImpulse(f.x, f.y, 145, 165);
        }
      }

      damageEnemy(e, baseDmg, knockDir, false, {
        hitX: f.x,
        hitY: f.y,
        hitRadius: hitR + 6,
        isBlast: false,
        isHeavy: heavyMult > 1.2,
        isCrit
      });
      spawnParticles(f.x, f.y, 10, [variety.pulpColor, variety.spikeColor, '#ffffff'], 40, 155, 280, 3);

      if (hasPerk('thorny_shrapnel') && isCrit) {
        for (let k = 0; k < 5; k++) {
          const sa = (k * Math.PI * 2) / 5 + G.time;
          G.friendlyProjectiles.push({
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

export function resetHeroFlail(p, f) {
  if (!f) return;
  const facing = p && p.facing ? (p.facing >= 0 ? 1 : -1) : 1;
  const handOffset = facing * 8;
  const anchorX = (p ? p.x : 0) + handOffset;
  const anchorY = (p ? p.y : GROUND_Y) - 24;
  if (!f.chain) {
    f.chain = createVerletChain(anchorX, anchorY, 7, 10);
  }
  resetVerletChain(f.chain, anchorX, anchorY, facing);
  const tip = f.chain.nodes[f.chain.nodes.length - 1];
  f.x = tip.x;
  f.y = tip.y;
  f.vx = 0;
  f.vy = 0;
  f.state = 'idle';
  f.timer = 0;
  f.spinTime = 0;
  f.spinSoundTick = 0;
  f.speed = 0;
  f.handOffsetX = handOffset;
  if (f.hitSet) f.hitSet.clear();
  f.trail = f.chain.trail;
}

function spawnFlailTensionSparks(p, f, variety) {
  const chain = f.chain;
  if (!chain || chain.tension <= 0.65) return;
  if (f.state !== 'spin' && f.state !== 'swing' && f.state !== 'heavy_release') return;

  const overRatio = (chain.tension - 0.65) / 0.35;
  if (rng() >= 0.32 + overRatio * 0.65) return;

  const nodes = chain.nodes;
  const idx = 1 + Math.floor(rng() * (nodes.length - 1));
  const node = nodes[idx];
  const colors = p.overheatTimer > 0
    ? ['#ffbe0b', '#ff9f1c', '#ffffff', variety.spikeColor]
    : [variety.spikeColor, '#ffd166', '#ffffff', variety.pulpColor];
  spawnParticles(node.x, node.y, 1, colors, 28, 105, 110, 2);
}

function spawnFlailBounceEffects(f, variety) {
  if (!f.chain || !f.chain.justBounced) return;
  const count = f.state === 'heavy_release' ? 8 : f.state === 'swing' ? 5 : 2;
  const colors = ['#e9c46a', '#ffd166', variety.spikeColor, '#ffffff'];
  spawnParticles(f.x, GROUND_Y - 2, count, colors, 30, 140, 290, 2);
}

export function updateHeroFlail(p, f, dt, attackJust, attackHeld) {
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

  if (!f.chain) {
    f.chain = createVerletChain(anchorX, anchorY, 7, chainLen / 6);
  }

  let action = 'idle';
  let targetX = p.x - p.facing * 12;
  let targetY = Math.min(GROUND_Y - 10, p.y - 16);
  let targetAngle = p.facing >= 0 ? Math.PI - 0.35 : 0.35;
  let effectiveLen = chainLen;
  let angularVel = 0;
  let pendingPostHit = null;

  if (f.state === 'idle') {
    if (attackJust) {
      f.aimAngle = getAimAngleFor(p);
      if (Math.cos(f.aimAngle) > 0.15) p.facing = 1;
      else if (Math.cos(f.aimAngle) < -0.15) p.facing = -1;

      f.handOffsetX = p.facing * 8;
      p.swingCount++;
      f.state = 'swing';
      f.timer = 0;
      f.hitSet.clear();
      sfx.swing(variety.id === 'musang' || p.overheatTimer > 0);
      consumeVarietyAmmo(p, 1);

      const windAngle = f.aimAngle - 1.25 * p.facing;
      const windReach = chainLen * 0.52;
      const windAnchorX = p.x + f.handOffsetX;
      action = 'swing';
      targetAngle = windAngle;
      targetX = windAnchorX + Math.cos(windAngle) * windReach;
      targetY = anchorY + Math.sin(windAngle) * windReach;
      effectiveLen = Math.max(chainLen, windReach);
      angularVel = (2.15 * p.facing) / 0.2;
    }
  } else if (f.state === 'swing') {
    const dur = 0.2;
    f.timer += dt;
    const prog = Math.min(1, f.timer / dur);
    const arcOffset = (-1.25 + prog * 2.15) * p.facing;
    const curAngle = f.aimAngle + arcOffset;
    const reach = chainLen * (0.52 + Math.sin(prog * Math.PI) * 0.65);

    action = 'swing';
    targetAngle = curAngle;
    targetX = anchorX + Math.cos(curAngle) * reach;
    targetY = anchorY + Math.sin(curAngle) * reach;
    effectiveLen = Math.max(chainLen, reach);
    angularVel = (2.15 * p.facing) / dur;

    pendingPostHit = () => {
      if (f.chain.justBounced || f.y >= GROUND_Y - Math.max(10, f.radius) - 0.5) {
        if (!f.hitSet.has('ground_slam')) {
          f.hitSet.add('ground_slam');
          addShake(4, 0.14);
          spawnParticles(f.x, GROUND_Y, 10, ['#e9c46a', '#adb5bd', variety.spikeColor], 30, 120, 320, 2);
          if (variety.shockwave || p.overheatTimer > 0) {
            G.shockwaves.push({ x: f.x, y: GROUND_Y, dir: p.facing, life: 0.44, maxLife: 0.44, color: '#ffd166' });
          }
          if (variety.bioGas) spawnBioGasCloud(f.x, GROUND_Y - 12, 44, 4.2);
          if (variety.fireSplash) spawnFirePool(f.x, GROUND_Y);
          if (hasPerk('thunder_coil') && !f.hitSet.has('pylon_planted')) {
            f.hitSet.add('pylon_planted');
            plantDurianPylon(p, f.x, GROUND_Y);
          }
        }
      }

      if (f.timer > 0.025) {
        checkFlailHits(p, f, variety, 1.0);
      }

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
    };
  } else if (f.state === 'spin') {
    const tickRateMult = hasPerk('kopi_rush') ? 0.78 : 1.0;
    f.spinTime += dt;
    f.spinSoundTick += dt;
    const spinSpeed = 16 + Math.min(9, f.spinTime * 6.5);
    f.angle += spinSpeed * p.facing * dt;

    const spinRadius = chainLen * 0.88;
    action = 'spin';
    targetAngle = f.angle;
    targetX = anchorX + Math.cos(f.angle) * spinRadius;
    targetY = anchorY + Math.sin(f.angle) * spinRadius;
    effectiveLen = chainLen;
    angularVel = spinSpeed * p.facing;

    pendingPostHit = () => {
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
    };
  } else if (f.state === 'heavy_release') {
    const dur = 0.26;
    f.timer += dt;
    const prog = Math.min(1, f.timer / dur);
    const ext = Math.sin(prog * Math.PI) * (chainLen * 1.28);

    action = 'slam';
    targetAngle = f.aimAngle;
    targetX = anchorX + Math.cos(f.aimAngle) * ext;
    targetY = anchorY + Math.sin(f.aimAngle) * ext;
    effectiveLen = Math.max(chainLen, ext);

    pendingPostHit = () => {
      if (prog >= 0.42 && !f.hitSet.has('heavy_cable_gust')) {
        f.hitSet.add('heavy_cable_gust');
        applyCableImpulse(f.x, f.y, 155, 175);
      }

      if (f.chain.justBounced || f.y >= GROUND_Y - Math.max(10, f.radius) - 0.5) {
        if (!f.hitSet.has('heavy_slam')) {
          f.hitSet.add('heavy_slam');
          sfx.explosion(false);
          addShake(6.5, 0.22);
          addChromaPulse(0.55);
          spawnSNKExplosion(f.x, GROUND_Y - 12, 1, 6, 0.65);
          spawnShockwave(f.x, GROUND_Y - 12, 92, 0.34, variety.pulpColor, 0.65);
          applyCableImpulse(f.x, GROUND_Y - 12, 195, 250);
          G.shockwaves.push({ x: f.x, y: GROUND_Y, dir: 1, life: 0.48, maxLife: 0.48, color: variety.pulpColor });
          G.shockwaves.push({ x: f.x, y: GROUND_Y, dir: -1, life: 0.48, maxLife: 0.48, color: variety.pulpColor });
          if (variety.bioGas) spawnBioGasCloud(f.x, GROUND_Y - 14, 54, 5.0);
          if (variety.fireSplash) spawnFirePool(f.x, GROUND_Y);
          if (hasPerk('thunder_coil') && !f.hitSet.has('pylon_planted')) {
            f.hitSet.add('pylon_planted');
            plantDurianPylon(p, f.x, GROUND_Y);
          }
        }
      }

      if (prog >= 0.5 && hasPerk('thunder_coil') && !f.hitSet.has('pylon_planted')) {
        f.hitSet.add('pylon_planted');
        plantDurianPylon(p, f.x, GROUND_Y);
      }

      checkFlailHits(p, f, variety, 1.78);

      if (f.timer >= dur) {
        f.state = 'idle';
      }
    };
  }

  const stepAnchorX = p.x + f.handOffsetX;
  const stepAnchorY = p.y - 24;
  stepVerletChain(f.chain, {
    dt,
    anchorX: stepAnchorX,
    anchorY: stepAnchorY,
    targetX,
    targetY,
    action,
    facing: p.facing,
    totalLen: effectiveLen,
    angle: targetAngle,
    angularVel,
    overheat: p.overheatTimer > 0,
    floorY: GROUND_Y - 10,
    time: G.time
  });

  const tip = f.chain.nodes[f.chain.nodes.length - 1];
  f.x = tip.x;
  f.y = tip.y;
  f.speed = f.chain.tipSpeed;
  f.trail = f.chain.trail;
  f.vx = (f.x - prevX) / Math.max(0.001, dt);
  f.vy = (f.y - prevY) / Math.max(0.001, dt);
  if (f.state !== 'spin') {
    f.angle = Math.atan2(f.y - stepAnchorY, f.x - stepAnchorX);
  }

  if (pendingPostHit) {
    pendingPostHit();
  }

  spawnFlailBounceEffects(f, variety);
  spawnFlailTensionSparks(p, f, variety);
}

export function updateShockwaves(dt) {
  const swDmg = 65 * (hasPerk('long_chain') ? 1.35 : 1.0) * getBaseDamageBonus();
  for (let i = G.shockwaves.length - 1; i >= 0; i--) {
    const sw = G.shockwaves[i];
    if (sw.radial || !sw.dir) continue;
    sw.x += sw.dir * 275 * dt;
    spawnParticles(sw.x, sw.y - 3, 1, [sw.color, '#ffffff'], 10, 45, 200, 2);
    for (const e of G.enemies) {
      if (Math.abs(e.x - sw.x) < 22 && Math.abs(e.y - sw.y) < 34) {
        if (e.shieldHp > 0) e.shieldHp = Math.max(0, e.shieldHp - swDmg * dt * 2);
        damageEnemy(e, swDmg * dt, sw.dir, true);
      }
    }
  }
}

export function updateFriendlyProjectiles(dt) {
  for (let i = G.friendlyProjectiles.length - 1; i >= 0; i--) {
    const fp = G.friendlyProjectiles[i];
    if (fp.homing && G.enemies.length > 0) {
      let best = null;
      let bestD = 260;
      for (const e of G.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - fp.x, (e.y - e.h * 0.5) - fp.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        const speed = Math.hypot(fp.vx, fp.vy) || 320;
        const desired = Math.atan2((best.y - best.h * 0.5) - fp.y, best.x - fp.x);
        const cur = Math.atan2(fp.vy, fp.vx);
        let diff = desired - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-7.5 * dt, Math.min(7.5 * dt, diff));
        const nextA = cur + turn;
        fp.vx = Math.cos(nextA) * speed;
        fp.vy = Math.sin(nextA) * speed;
      }
    }
    fp.x += fp.vx * dt;
    fp.y += fp.vy * dt;
    fp.life -= dt;

    for (let pi = G.props.length - 1; pi >= 0; pi--) {
      const pr = G.props[pi];
      if (Math.hypot(pr.x - fp.x, (pr.y - 16) - fp.y) < 18) {
        damageStreetProp(pr, pi, fp.dmg, G.hero.x);
        fp.life = 0;
        break;
      }
    }

    if (fp.life > 0) {
      for (const e of G.enemies) {
        if (e.hp <= 0) continue;
        if (circleHitsEnemyOrPart(e, fp.x, fp.y, fp.r, 0.45)) {
          if (e.type === 'shield_brute' && e.shieldHp > 0 && (fp.vx * e.facing < 0)) {
            e.shieldHp -= fp.dmg * 0.6;
          } else {
            damageEnemy(e, fp.dmg, Math.sign(fp.vx) || 1, false, {
              hitX: fp.x,
              hitY: fp.y,
              hitRadius: fp.r + 10,
              isBlast: false
            });
            if (fp.fire) spawnFirePool(e.x, GROUND_Y, 36);
          }
          spawnParticles(fp.x, fp.y, 4, [fp.color, '#ffffff'], 25, 90, 120, 2);
          fp.life = 0;
          break;
        }
      }
    }
    if (fp.life <= 0) G.friendlyProjectiles.splice(i, 1);
  }
}

export function updateBombs(dt) {
  for (let i = G.bombs.length - 1; i >= 0; i--) {
    const bm = G.bombs[i];
    bm.vy += GRAVITY * (bm.antiAir ? 0.28 : 0.85) * dt;
    bm.x += bm.vx * dt;
    bm.y += bm.vy * dt;
    bm.rot += 11 * dt;

    if (bm.y < -60) {
      G.bombs.splice(i, 1);
      continue;
    }

    let hitSomething = bm.y >= GROUND_Y - 7;
    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      if (circleHitsEnemyOrPart(e, bm.x, bm.y, 10, 0.5)) {
        hitSomething = true;
        damageEnemy(e, bm.kind === 'natural_durian' ? 75 : 32, Math.sign(bm.vx) || 1, false, {
          hitX: bm.x,
          hitY: bm.y,
          hitRadius: 20,
          isBlast: false
        });
        break;
      }
    }

    if (hitSomething) {
      if (bm.kind === 'mortar') {
        triggerExplosion(bm.x, bm.y, 76, 78 * getBaseDamageBonus());
      } else if (bm.kind === 'ember_cluster') {
        sfx.explosion(false);
        spawnSNKExplosion(bm.x, bm.y - 8, 2, 10, 0.8, 'thermobaric');
        spawnParticles(bm.x, bm.y - 6, 12, ['#ff9f1c', '#f72585', '#ffbe0b', '#ffffff'], 40, 160, 200, 2);
        for (let gi = G.gasClouds.length - 1; gi >= 0; gi--) {
          const g = G.gasClouds[gi];
          if (Math.hypot(g.x - bm.x, g.y - bm.y) < g.radius + 36) {
            const gx = g.x;
            const gr = g.radius;
            G.gasClouds.splice(gi, 1);
            triggerThermobaricCombo(gx, GROUND_Y - 18, gr, { fromEmber: true });
          }
        }
        for (const e of G.enemies) {
          if (e.hp <= 0) continue;
          if (circleHitsEnemyOrPart(e, bm.x, bm.y - 10, 48, 0.45)) {
            e.burnTimer = 3.5;
            damageEnemy(e, Math.round(36 * getBaseDamageBonus()), Math.sign(e.x - bm.x) || 1, true, {
              hitX: bm.x,
              hitY: bm.y - 10,
              hitRadius: 48,
              isBlast: true
            });
          }
        }
        G.firePools.push({
          x: bm.x,
          y: GROUND_Y,
          width: 56,
          life: 3.6,
          tick: 0
        });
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
      G.bombs.splice(i, 1);
    }
  }
}

export function updateEnemyMortars(dt) {
  for (let i = G.enemyMortars.length - 1; i >= 0; i--) {
    const em = G.enemyMortars[i];
    em.vy += GRAVITY * 0.72 * dt;
    em.x += em.vx * dt;
    em.y += em.vy * dt;
    if (em.y >= GROUND_Y - 4) {
      sfx.explosion(false);
      spawnSNKExplosion(em.x, GROUND_Y - 12, 2, 10, 0.75);
      if (Math.hypot(G.hero.x - em.x, G.hero.y - GROUND_Y) < 34) hurtPlayer(G.hero, 15);
      if (G.coopHero && Math.hypot(G.coopHero.x - em.x, G.coopHero.y - GROUND_Y) < 34) hurtPlayer(G.coopHero, 15);
      G.enemyMortars.splice(i, 1);
    }
  }
}

export function updateGasClouds(dt) {
  for (let i = G.gasClouds.length - 1; i >= 0; i--) {
    const g = G.gasClouds[i];
    g.life -= dt;
    g.tickTimer += dt;
    if (g.tickTimer >= 0.28) {
      g.tickTimer = 0;
      for (const e of G.enemies) {
        const d = Math.hypot(e.x - g.x, (e.y - e.h * 0.45) - g.y);
        if (d < g.radius + e.w * 0.35) {
          e.poisonTimer = 2.4;
          damageEnemy(e, isBossType(e.type) ? 8.0 : 7.0, 0, true);
        }
      }
    }
    if (g.life <= 0) G.gasClouds.splice(i, 1);
  }
}

export function updateFirePools(dt) {
  for (let i = G.firePools.length - 1; i >= 0; i--) {
    const fp = G.firePools[i];
    fp.life -= dt;
    fp.tick += dt;
    if (fp.tick >= 0.25) {
      fp.tick = 0;
      spawnParticles(fp.x + (rng() - 0.5) * fp.width, fp.y - 2, 2, ['#ffbe0b', '#fb5607', '#ff006e'], 15, 55, -80, 2);
      for (const e of G.enemies) {
        if (Math.abs(e.x - fp.x) < fp.width * 0.6 && Math.abs(e.y - fp.y) < 22) {
          damageEnemy(e, 7.5, 0, true);
        }
      }
    }
    if (fp.life <= 0) G.firePools.splice(i, 1);
  }
}

export function updateBullets(dt) {
  const activePlayers = G.coopHero && G.coopHero.hp > 0 ? [G.hero, G.coopHero] : [G.hero];
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x < G.camX - 40 || b.x > G.camX + W + 40 || b.y < -30 || b.y > GROUND_Y + 6) {
      G.bullets.splice(i, 1);
      continue;
    }

    if (b.fromEnemy) {
      for (const pl of activePlayers) {
        if (!pl) continue;
        if (Math.hypot(b.x - pl.x, b.y - (pl.y - 20)) < b.r + (pl.vehicle ? 18 : 8)) {
          hurtPlayer(pl, b.dmg);
          G.bullets.splice(i, 1);
          break;
        }
      }
    } else {
      for (const e of G.enemies) {
        if (e.hp <= 0) continue;
        if (circleHitsEnemyOrPart(e, b.x, b.y, b.r, 0.5)) {
          sfx.hitMeat(true);
          damageEnemy(e, b.explosive ? 58 : 42, Math.sign(b.vx) || 1, false, {
            hitX: b.x,
            hitY: b.y,
            hitRadius: b.r + 10,
            isBlast: false
          });
          spawnSNKExplosion(b.x, b.y, b.explosive ? 2 : 1, 8, b.explosive ? 0.85 : 0.55);
          if (b.explosive) spawnFirePool(e.x, GROUND_Y, 44);
          G.bullets.splice(i, 1);
          break;
        }
      }
    }
  }
}

export function updateCombatHazards(dt) {
  updateShockwaves(dt);
  updateFriendlyProjectiles(dt);
  updateBombs(dt);
  updateEnemyMortars(dt);
  updateGasClouds(dt);
  updateFirePools(dt);
}
