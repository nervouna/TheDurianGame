import {
  G,
  W,
  hasPerk,
  addShake,
  addChromaPulse,
  addPopup,
  addCombo,
  rng
} from '../core/state.js';
import { DURIAN_VARIETIES, GROUND_Y } from '../world.js';
import { sfx } from '../audio.js';
import { pxRect, drawDurianBall } from '../sprites.js';
import {
  spawnParticles,
  spawnDirectionalSparks,
  spawnParryFlash,
  spawnSNKExplosion,
  spawnDebris,
  spawnShockwave
} from './props.js';
import { applyCableImpulse } from './cables.js';
import { isBossType } from './enemies.js';
import {
  circleHitsEnemyOrPart,
  getBaseDamageBonus,
  damageEnemy,
  triggerChainLightning,
  triggerThermobaricCombo,
  spawnFirePool
} from './combat.js';

const MAX_PYLONS_PER_PLAYER = 3;
const MAX_TETHER_SPAN = 380;
const MAX_PARRY_BEAMS = 6;
const VORTEX_CHARGE_TIME = 0.85;

export const PERK_SYNERGIES = [
  {
    id: 'storm_vortex',
    name: 'STORM VORTEX',
    label: '风雷旋涡 · STORM VORTEX',
    perks: ['gravity_vortex', 'thunder_coil'],
    color: '#a855f7',
    desc: '旋涡坍缩爆引动高压连锁闪电，并强化电塔吸附感电！'
  },
  {
    id: 'solar_aegis',
    name: 'SOLAR AEGIS',
    label: '烈阳铁锅盾 · SOLAR AEGIS',
    perks: ['orbit_satellites', 'triple_deflect'],
    color: '#ffd166',
    desc: '榴莲卫星拦弹时触发烈阳爆反，回敬黄金追踪反击弹！'
  },
  {
    id: 'nuclear_hawker',
    name: 'NUCLEAR HAWKER',
    label: '核爆小贩 · NUCLEAR HAWKER',
    perks: ['slug_mechanic', 'thermobaric_master'],
    color: '#ff9f1c',
    desc: '核爆弃车溅射6枚火榴莲子母弹并铺开宽域爆燃火海！'
  },
  {
    id: 'cryo_orbit',
    name: 'CRYO ORBIT',
    label: '寒冰双星 · CRYO ORBIT',
    perks: ['orbit_satellites', 'frost_heart'],
    color: '#67e8f9',
    desc: '双星榴莲卫星附带寒冰碎骨劲，撞击敌军即刻冰冻！'
  },
  {
    id: 'voltaic_parry',
    name: 'VOLTAIC PARRY',
    label: '雷霆铁锅炮 · VOLTAIC PARRY',
    perks: ['triple_deflect', 'thunder_coil'],
    color: '#38bdf8',
    desc: '铁锅激光命中引动高压连锁落雷并自动布下电塔！'
  }
];

function extractPerkIdSet(runPerks = G.runPerks) {
  const ids = new Set();
  if (!Array.isArray(runPerks)) return ids;
  for (const item of runPerks) {
    if (typeof item === 'string') ids.add(item);
    else if (item && typeof item.id === 'string') ids.add(item.id);
  }
  return ids;
}

export function getActiveSynergies(runPerks = G.runPerks) {
  const owned = extractPerkIdSet(runPerks);
  return PERK_SYNERGIES.filter((syn) => syn.perks.every((id) => owned.has(id)));
}

export function getChoiceSynergies(choiceId, runPerks = G.runPerks) {
  if (!choiceId) return [];
  const owned = extractPerkIdSet(runPerks);
  return PERK_SYNERGIES.filter(
    (syn) =>
      syn.perks.includes(choiceId) &&
      syn.perks.some((id) => id !== choiceId) &&
      syn.perks.every((id) => id === choiceId || owned.has(id))
  );
}

export function hasSynergy(synergyId, runPerks = G.runPerks) {
  return getActiveSynergies(runPerks).some((syn) => syn.id === synergyId);
}

function getActivePlayers() {
  const players = [];
  if (G.hero && G.hero.hp > 0) players.push(G.hero);
  if (G.coopHero && G.coopHero.hp > 0) players.push(G.coopHero);
  return players;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function findNearestEnemy(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, (e.y - e.h * 0.5) - y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

export function syncOrbitals() {
  if (!Array.isArray(G.orbitals)) G.orbitals = [];
  if (!hasPerk('orbit_satellites')) {
    G.orbitals.length = 0;
    return;
  }

  const players = getActivePlayers();
  const activeIndices = new Set(players.map((p) => p.playerIndex));
  for (let i = G.orbitals.length - 1; i >= 0; i--) {
    if (!activeIndices.has(G.orbitals[i].ownerIndex)) {
      G.orbitals.splice(i, 1);
    }
  }

  const cryoMode = hasSynergy('cryo_orbit');
  for (const p of players) {
    const cx = p.x;
    const cy = p.y - (p.vehicle ? 26 : 22);
    for (let slot = 0; slot < 2; slot++) {
      let orb = G.orbitals.find((o) => o.ownerIndex === p.playerIndex && o.slot === slot);
      if (!orb) {
        orb = {
          ownerIndex: p.playerIndex,
          slot,
          angle: slot * Math.PI,
          radiusX: 34,
          radiusY: 20,
          orbitSpeed: 4.5,
          x: cx + Math.cos(slot * Math.PI) * 34,
          y: cy + Math.sin(slot * Math.PI) * 20,
          r: 8,
          flashTimer: 0,
          cryo: cryoMode,
          enemyCooldowns: new Map()
        };
        G.orbitals.push(orb);
      } else {
        orb.cryo = cryoMode;
      }
    }
  }
}

function updateOrbitals(dt) {
  syncOrbitals();
  if (G.orbitals.length === 0) return;

  const players = getActivePlayers();
  const solarAegis = hasSynergy('solar_aegis');
  const cryoOrbit = hasSynergy('cryo_orbit');
  const orbDmg = Math.round(16 * getBaseDamageBonus());

  for (const orb of G.orbitals) {
    const owner = players.find((p) => p.playerIndex === orb.ownerIndex);
    if (!owner) continue;

    if (orb.flashTimer > 0) orb.flashTimer = Math.max(0, orb.flashTimer - dt);
    if (orb.enemyCooldowns) {
      for (const [enemy, cd] of orb.enemyCooldowns.entries()) {
        if (cd - dt <= 0 || enemy.hp <= 0) orb.enemyCooldowns.delete(enemy);
        else orb.enemyCooldowns.set(enemy, cd - dt);
      }
    }

    const cx = owner.x;
    const cy = owner.y - (owner.vehicle ? 26 : 22);
    orb.angle = (orb.angle + orb.orbitSpeed * dt) % (Math.PI * 2);
    orb.x = cx + Math.cos(orb.angle) * orb.radiusX;
    orb.y = cy + Math.sin(orb.angle) * orb.radiusY;
    orb.cryo = cryoOrbit;

    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      if (orb.enemyCooldowns && orb.enemyCooldowns.get(e) > 0) continue;
      if (circleHitsEnemyOrPart(e, orb.x, orb.y, orb.r + 5, 0.45)) {
        if (orb.enemyCooldowns) orb.enemyCooldowns.set(e, 0.28);
        orb.flashTimer = 0.16;
        damageEnemy(e, orbDmg, Math.sign(e.x - cx) || 1, false, {
          hitX: orb.x,
          hitY: orb.y,
          hitRadius: orb.r + 6,
          isBlast: false
        });
        if (cryoOrbit) {
          e.freezeTimer = Math.max(e.freezeTimer || 0, isBossType(e.type) ? 0.9 : 1.8);
          spawnParticles(orb.x, orb.y, 4, ['#67e8f9', '#ffffff'], 22, 85, 110, 2);
        } else {
          spawnParticles(orb.x, orb.y, 4, ['#ffd166', '#fef08a', '#ffffff'], 25, 95, 140, 2);
        }
        sfx.hitMeat(false);
      }
    }

    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      if (!b.fromEnemy || b.deflected) continue;
      if (Math.hypot(b.x - orb.x, b.y - orb.y) <= orb.r + (b.r || 4) + 6) {
        orb.flashTimer = 0.18;
        if (solarAegis) {
          const target = findNearestEnemy(b.x, b.y);
          const aim = target
            ? Math.atan2((target.y - target.h * 0.5) - b.y, target.x - b.x)
            : Math.atan2(b.y - cy, b.x - cx);
          b.fromEnemy = false;
          b.deflected = true;
          b.vx = Math.cos(aim) * 340;
          b.vy = Math.sin(aim) * 340;
          b.color = '#ffd166';
          G.friendlyProjectiles.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(aim) * 320,
            vy: Math.sin(aim) * 320,
            r: 4,
            dmg: 26,
            color: '#ffd166',
            homing: true,
            life: 0.9
          });
          spawnParryFlash(b.x, b.y, aim);
          spawnDirectionalSparks(b.x, b.y, aim, 8, ['#ffffff', '#ffd166', '#ffbe0b']);
          sfx.deflect();
          G.score += 45;
          addCombo(1);
        } else {
          G.bullets.splice(i, 1);
          sfx.deflect();
          spawnParticles(b.x, b.y, 7, ['#ffd166', '#fef08a', '#ffffff'], 35, 130, 140, 2);
          G.score += 25;
          addPopup(b.x, b.y - 8, '卫星碎弹!', '#ffd166', 0.85);
        }
      }
    }
  }
}

export function plantDurianPylon(p, x, y = GROUND_Y) {
  if (!Array.isArray(G.pylons)) G.pylons = [];
  const ownerIndex = p && Number.isFinite(p.playerIndex) ? p.playerIndex : 0;
  const maxX = Math.max(24, (G.levelLength || 3300) - 24);
  let pylonX = clamp(Number.isFinite(x) ? x : p ? p.x : 120, 24, maxX);
  const pylonY = Number.isFinite(y) ? clamp(y, 90, GROUND_Y) : GROUND_Y;

  const sameSpotSameTick = G.pylons.find(
    (py) => py.ownerIndex === ownerIndex && py.age < 0.1 && Math.abs(py.x - pylonX) < 6
  );
  if (sameSpotSameTick) return sameSpotSameTick;

  const overlapping = G.pylons.find(
    (py) => py.ownerIndex === ownerIndex && Math.abs(py.x - pylonX) < 16
  );
  if (overlapping) {
    const dir = p && p.facing ? (p.facing >= 0 ? 1 : -1) : 1;
    const altX = clamp(pylonX + dir * 40, 24, maxX);
    pylonX = Math.abs(altX - overlapping.x) >= 16 ? altX : clamp(pylonX - dir * 40, 24, maxX);
  }

  const ownerPylons = G.pylons.filter((py) => py.ownerIndex === ownerIndex);
  if (ownerPylons.length >= MAX_PYLONS_PER_PLAYER) {
    const oldest = ownerPylons[0];
    const idx = G.pylons.indexOf(oldest);
    if (idx !== -1) G.pylons.splice(idx, 1);
  }

  const pylon = {
    ownerIndex,
    x: pylonX,
    y: pylonY,
    life: 12.0,
    maxLife: 12.0,
    age: 0,
    zapCd: 0
  };
  G.pylons.push(pylon);

  sfx.zap();
  spawnParticles(pylonX, pylonY - 14, 10, ['#fb923c', '#fef08a', '#38bdf8', '#ffffff'], 35, 130, 170, 2);
  spawnShockwave(pylonX, pylonY - 8, 42, 0.22, '#fb923c', 0.42);
  addPopup(pylonX, pylonY - 34, '高压电塔!! PYLON!', '#fb923c', 0.9);
  return pylon;
}

export function getPylonTetherPairs(pylons = G.pylons) {
  if (!Array.isArray(pylons) || pylons.length < 2) return [];
  const pairs = [];
  for (const ownerIndex of [0, 1]) {
    const group = pylons
      .filter((py) => py && py.ownerIndex === ownerIndex)
      .sort((a, b) => a.x - b.x);
    for (let i = 0; i < group.length - 1; i++) {
      const a = group[i];
      const b = group[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) <= MAX_TETHER_SPAN) {
        pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

function updatePylons(dt) {
  if (!Array.isArray(G.pylons) || G.pylons.length === 0) return;
  for (let i = G.pylons.length - 1; i >= 0; i--) {
    const py = G.pylons[i];
    py.age = (py.age || 0) + dt;
    py.life -= dt;
    py.zapCd = Math.max(0, (py.zapCd || 0) - dt);
    if (py.life <= 0) {
      G.pylons.splice(i, 1);
    }
  }

  const pairs = getPylonTetherPairs(G.pylons);
  if (pairs.length === 0) return;

  const zapDmg = Math.round(15 * getBaseDamageBonus());
  for (const [a, b] of pairs) {
    if (a.zapCd > 0) continue;
    let zappedAny = false;
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const maxY = Math.max(a.y, b.y);
    const minY = Math.min(a.y, b.y);

    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x;
      const ey = e.y - e.h * 0.5;
      const segDist = pointToSegmentDist(ex, ey, a.x, a.y - 16, b.x, b.y - 16);
      const betweenSpan =
        ex >= minX - e.w * 0.5 &&
        ex <= maxX + e.w * 0.5 &&
        e.y >= minY - 40 &&
        e.y - e.h <= maxY;
      if (segDist <= e.w * 0.5 + 16 || betweenSpan) {
        zappedAny = true;
        if (e.shieldHp > 0) e.shieldHp = Math.max(0, e.shieldHp - zapDmg * 1.4);
        e.stunTimer = Math.max(e.stunTimer || 0, 0.45);
        damageEnemy(e, zapDmg, 0, true, {
          hitX: ex,
          hitY: ey,
          hitRadius: 18,
          isBlast: true
        });
        spawnParticles(ex, ey, 4, ['#38bdf8', '#fef08a', '#fb923c'], 30, 110, 110, 2);
        G.lightningArcs.push({
          x1: (a.x + b.x) * 0.5,
          y1: (a.y + b.y) * 0.5 - 16,
          x2: ex,
          y2: ey,
          life: 0.12
        });
      }
    }

    if (zappedAny) {
      a.zapCd = 0.18;
      sfx.zap();
    }
  }
}

function detonateVortexField(vf, owner, isRelease) {
  const absorbed = vf.absorbedBullets || 0;
  const charge = clamp(vf.charge || 0, 0, 1);
  const blastRadius = Math.round(115 + charge * 48 + absorbed * 6);
  const blastDmg = Math.round((58 + charge * 44 + absorbed * 10) * getBaseDamageBonus());

  sfx.thermobaricBoom();
  addShake(8, 0.3);
  addChromaPulse(0.78);
  G.hitstop = Math.max(G.hitstop, 0.045);
  spawnShockwave(vf.x, vf.y, blastRadius, 0.42, '#c084fc', 0.94);
  spawnSNKExplosion(vf.x, vf.y, 3, 18, 1.08, 'thermobaric');
  applyCableImpulse(vf.x, vf.y, blastRadius * 1.45, 340);
  spawnParticles(vf.x, vf.y, 26, ['#c084fc', '#a855f7', '#ffd166', '#ffffff'], 45, 220, 140, 3);
  addPopup(vf.x, vf.y - 44, isRelease ? '引力坍缩爆!! VORTEX!' : '极限旋涡爆!! MAX VORTEX!', '#c084fc', 1.2);

  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    if (circleHitsEnemyOrPart(e, vf.x, vf.y, blastRadius, 0.45)) {
      if (e.shieldHp > 0) e.shieldHp = Math.max(0, e.shieldHp - blastDmg * 0.7);
      damageEnemy(e, blastDmg, Math.sign(e.x - vf.x) || 1, true, {
        hitX: vf.x,
        hitY: vf.y,
        hitRadius: blastRadius,
        isBlast: true
      });
    }
  }

  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    if (b.fromEnemy && Math.hypot(b.x - vf.x, b.y - vf.y) <= blastRadius * 0.85) {
      G.bullets.splice(i, 1);
    }
  }

  if (hasSynergy('storm_vortex')) {
    triggerChainLightning(vf.x, vf.y, 4, Math.round(28 * getBaseDamageBonus()));
    addPopup(vf.x, vf.y - 58, '风雷共振!! STORM VORTEX!', '#38bdf8', 1.18);
  }

  G.vortexFields.push({
    ownerIndex: vf.ownerIndex,
    x: vf.x,
    y: vf.y,
    radius: blastRadius,
    charge: 1,
    active: false,
    blast: true,
    life: 0.42,
    maxLife: 0.42
  });
}

function updateGravityVortex(dt) {
  if (!Array.isArray(G.vortexFields)) G.vortexFields = [];

  for (let i = G.vortexFields.length - 1; i >= 0; i--) {
    const vf = G.vortexFields[i];
    if (vf.blast) {
      vf.life -= dt;
      if (vf.life <= 0) G.vortexFields.splice(i, 1);
    }
  }

  const players = getActivePlayers();
  const vortexEnabled = hasPerk('gravity_vortex');
  const activeSet = new Set();

  for (const p of players) {
    const flail = p.playerIndex === 1 ? G.coopFlail : G.flail;
    const isSpinning = vortexEnabled && !p.vehicle && flail && flail.state === 'spin';
    let vf = G.vortexFields.find((v) => v.ownerIndex === p.playerIndex && v.active);

    if (isSpinning) {
      activeSet.add(p.playerIndex);
      if (!vf) {
        vf = {
          ownerIndex: p.playerIndex,
          x: p.x,
          y: p.y - 22,
          radius: 96,
          charge: 0,
          spinDuration: 0,
          crushCd: 0.16,
          absorbedBullets: 0,
          active: true,
          blast: false
        };
        G.vortexFields.push(vf);
      }

      vf.x = p.x;
      vf.y = p.y - 22;
      vf.spinDuration += dt;
      vf.charge = clamp(vf.spinDuration / VORTEX_CHARGE_TIME, 0, 1);
      vf.radius = 96 + vf.charge * 54;
      vf.crushCd = Math.max(0, (vf.crushCd || 0) - dt);

      const pullR = vf.radius + 20;
      const shouldCrush = vf.crushCd <= 0;
      if (shouldCrush) vf.crushCd = 0.24;

      for (const e of G.enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x;
        const ey = e.y - e.h * 0.5;
        const dx = vf.x - ex;
        const dy = vf.y - ey;
        const dist = Math.hypot(dx, dy);
        if (dist > 14 && dist < pullR) {
          const pullScale = isBossType(e.type) ? 0.14 : 1.0;
          const pullSpeed = (155 + vf.charge * 115) * pullScale;
          e.x += (dx / dist) * pullSpeed * dt;
          if (!isBossType(e.type) && (e.y < GROUND_Y || dy < 0)) {
            e.y = Math.min(GROUND_Y, e.y + (dy / dist) * pullSpeed * 0.45 * dt);
          }
        }
        if (shouldCrush && dist < vf.radius * 0.85) {
          damageEnemy(e, Math.round(7 * getBaseDamageBonus()), 0, true, {
            hitX: ex,
            hitY: ey,
            hitRadius: 16,
            isBlast: true
          });
        }
      }

      for (let i = G.bullets.length - 1; i >= 0; i--) {
        const b = G.bullets[i];
        if (!b.fromEnemy || b.deflected) continue;
        const dx = vf.x - b.x;
        const dy = vf.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < pullR) {
          const safeDist = Math.max(1, dist);
          b.x += (dx / safeDist) * 180 * dt;
          b.y += (dy / safeDist) * 180 * dt;
          b.vx = b.vx * 0.86 + (dx / safeDist) * 170 * 0.14;
          b.vy = b.vy * 0.86 + (dy / safeDist) * 170 * 0.14;
          if (dist < 28) {
            G.bullets.splice(i, 1);
            vf.absorbedBullets = (vf.absorbedBullets || 0) + 1;
            spawnParticles(b.x, b.y, 4, ['#c084fc', '#ffd166', '#ffffff'], 25, 90, 90, 2);
          }
        }
      }

      if (vf.spinDuration >= 0.92) {
        detonateVortexField(vf, p, false);
        vf.spinDuration = 0;
        vf.charge = 0;
        vf.absorbedBullets = 0;
      }
    } else if (vf) {
      const idx = G.vortexFields.indexOf(vf);
      if (idx !== -1) G.vortexFields.splice(idx, 1);
      if (vf.spinDuration >= 0.08) {
        detonateVortexField(vf, p, true);
      }
    }
  }

  for (let i = G.vortexFields.length - 1; i >= 0; i--) {
    const vf = G.vortexFields[i];
    if (vf.active && !activeSet.has(vf.ownerIndex)) {
      G.vortexFields.splice(i, 1);
    }
  }
}

export function fireWokParryBeam(p, y, dir = 1) {
  if (!Array.isArray(G.parryBeams)) G.parryBeams = [];
  const owner = p || G.hero;
  const beamDir = dir >= 0 ? 1 : -1;
  const originX = (owner ? owner.x : G.camX + 120) + beamDir * 10;
  const beamY = Number.isFinite(y) ? y : owner ? owner.y - 24 : GROUND_Y - 24;
  const targetEnd = beamDir > 0 ? Math.max(originX + W, G.camX + W + 40) : Math.min(originX - W, G.camX - 40);

  if (G.parryBeams.length >= MAX_PARRY_BEAMS) {
    G.parryBeams.shift();
  }

  const dmg = Math.round(78 * getBaseDamageBonus());
  const beam = {
    x1: originX,
    x2: targetEnd,
    y: beamY,
    dir: beamDir,
    width: 18,
    life: 0.36,
    maxLife: 0.36,
    dmg,
    ownerIndex: owner ? owner.playerIndex : 0
  };
  G.parryBeams.push(beam);

  sfx.zap();
  sfx.deflect();
  addShake(7.5, 0.24);
  addChromaPulse(0.75);
  spawnDirectionalSparks(originX, beamY, beamDir > 0 ? 0 : Math.PI, 20, [
    '#ffffff',
    '#fef08a',
    '#ffd166',
    '#38bdf8'
  ]);
  spawnShockwave(originX, beamY, 72, 0.28, '#ffd166', 0.65);
  applyCableImpulse(originX + beamDir * 90, beamY, 180, 210);
  addPopup(originX + beamDir * 28, beamY - 24, '铁锅激光炮!! WOK BEAM!', '#ffd166', 1.15);

  const minX = Math.min(beam.x1, beam.x2) - 12;
  const maxX = Math.max(beam.x1, beam.x2) + 12;
  let firstHit = null;

  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    const inHoriz = e.x + e.w * 0.5 >= minX && e.x - e.w * 0.5 <= maxX;
    const eyCenter = e.y - e.h * 0.5;
    let hitsBeam = inHoriz && Math.abs(eyCenter - beamY) <= e.h * 0.55 + 22;
    if (!hitsBeam && inHoriz && Array.isArray(e.parts)) {
      hitsBeam = e.parts.some((pt) => !pt.broken && Math.abs(e.y + pt.oy - beamY) <= pt.r + 20);
    }
    if (!hitsBeam) continue;

    if (!firstHit) firstHit = e;
    if (e.shieldHp > 0) e.shieldHp = 0;
    damageEnemy(e, dmg, beamDir, false, {
      hitX: e.x,
      hitY: beamY,
      hitRadius: 20,
      isHeavy: true,
      isCrit: true
    });
    spawnDirectionalSparks(e.x, beamY, beamDir > 0 ? 0 : Math.PI, 8, ['#ffffff', '#ffd166', '#38bdf8']);
  }

  if (hasSynergy('voltaic_parry')) {
    if (firstHit) {
      triggerChainLightning(firstHit.x, beamY, 4, Math.round(26 * getBaseDamageBonus()));
    }
    const ownerPylons = (G.pylons || []).filter((py) => py.ownerIndex === beam.ownerIndex);
    if (ownerPylons.length < MAX_PYLONS_PER_PLAYER) {
      plantDurianPylon(owner, originX + beamDir * 72, GROUND_Y);
    }
  }

  return beam;
}

function updateParryBeams(dt) {
  if (!Array.isArray(G.parryBeams) || G.parryBeams.length === 0) return;
  for (let i = G.parryBeams.length - 1; i >= 0; i--) {
    G.parryBeams[i].life -= dt;
    if (G.parryBeams[i].life <= 0) {
      G.parryBeams.splice(i, 1);
    }
  }
}

export function spawnThermobaricEmbers(x, y, count = 3) {
  const baseY = Math.min(GROUND_Y - 14, Number.isFinite(y) ? y : GROUND_Y - 24);
  const baseX = Number.isFinite(x) ? x : 200;
  const total = Math.max(1, Math.floor(count));

  for (let i = 0; i < total; i++) {
    const spread = total === 3 ? [-120, 0, 120][i] : (i - (total - 1) / 2) * 75;
    G.bombs.push({
      kind: 'ember_cluster',
      x: baseX,
      y: baseY,
      vx: spread + (rng() - 0.5) * 28,
      vy: -205 - (i % 2) * 45 - rng() * 35,
      rot: rng() * Math.PI * 2
    });
  }
  addPopup(baseX, baseY - 26, '子母炎爆弹!! INFERNO!', '#ff9f1c', 1.0);
}

export function triggerNuclearEject(v, p) {
  const pilot = p || G.hero;
  const vx = v ? v.x : pilot ? pilot.x : 200;
  const vy = v ? v.y : pilot ? pilot.y : GROUND_Y;
  const radius = 190;
  const dmg = Math.round(210 * getBaseDamageBonus());

  for (let i = G.gasClouds.length - 1; i >= 0; i--) {
    const g = G.gasClouds[i];
    if (Math.hypot(g.x - vx, g.y - vy) < radius + g.radius) {
      const gx = g.x;
      const gr = g.radius;
      G.gasClouds.splice(i, 1);
      triggerThermobaricCombo(gx, GROUND_Y - 18, gr, { fromEmber: true });
    }
  }

  sfx.thermobaricBoom();
  sfx.explosion(true);
  addShake(14, 0.55);
  addChromaPulse(1.0);
  G.hitstop = Math.max(G.hitstop, 0.075);

  G.shockwaves.push({
    x: vx,
    y: vy - 18,
    r: 8,
    maxR: 220,
    life: 0.56,
    maxLife: 0.56,
    dir: 0,
    radial: true,
    nuke: true,
    strength: 1.0,
    color: '#ffbe0b'
  });
  spawnShockwave(vx, vy - 18, 138, 0.42, '#f72585', 0.95);
  G.shockwaves.push({ x: vx, y: GROUND_Y, dir: 1, life: 0.5, maxLife: 0.5, color: '#ffbe0b' });
  G.shockwaves.push({ x: vx, y: GROUND_Y, dir: -1, life: 0.5, maxLife: 0.5, color: '#ffbe0b' });

  applyCableImpulse(vx, vy - 20, 340, 620);
  spawnSNKExplosion(vx, vy - 18, 6, 26, 1.5, 'thermobaric');
  spawnSNKExplosion(vx, vy - 64, 4, 24, 1.32, 'fire');
  spawnDebris(vx, vy - 14, 'gear', 5);
  spawnDebris(vx, vy - 14, 'rivet', 6);
  spawnParticles(vx, vy - 24, 42, ['#ffffff', '#fef08a', '#ffbe0b', '#f72585', '#fb5607'], 70, 290, 210, 3);
  addPopup(vx, vy - 62, '核爆弃车!! NUCLEAR EJECT!!', '#ffbe0b', 1.35);

  for (const e of G.enemies) {
    if (e.hp <= 0) continue;
    if (circleHitsEnemyOrPart(e, vx, vy - 18, radius, 0.45)) {
      if (e.shieldHp > 0) e.shieldHp = 0;
      e.burnTimer = Math.max(e.burnTimer || 0, 4.0);
      damageEnemy(e, dmg, Math.sign(e.x - vx) || 1, true, {
        hitX: vx,
        hitY: vy - 18,
        hitRadius: radius,
        isBlast: true
      });
    }
  }

  if (pilot) {
    pilot.shield = Math.max(pilot.shield || 0, 35);
    pilot.tempShieldTimer = 12.0;
    pilot.invuln = Math.max(pilot.invuln || 0, 1.5);
    addPopup(pilot.x, pilot.y - 46, '娘惹核盾护体!! +35 SHIELD!', '#72efdd', 1.1);
  }

  if (hasSynergy('nuclear_hawker')) {
    spawnThermobaricEmbers(vx, vy - 20, 6);
    spawnFirePool(vx, GROUND_Y, 108);
    addPopup(vx, vy - 78, '核爆小贩!! NUCLEAR HAWKER!', '#ff9f1c', 1.2);
  }

  return { x: vx, y: vy, radius, dmg };
}

export function updatePerkSystems(dt) {
  updateOrbitals(dt);
  updatePylons(dt);
  updateGravityVortex(dt);
  updateParryBeams(dt);
}

function drawVortexFields(ctx, time) {
  if (!Array.isArray(G.vortexFields) || G.vortexFields.length === 0) return;
  for (const vf of G.vortexFields) {
    const cx = Math.round(vf.x);
    const cy = Math.round(vf.y);

    if (vf.blast) {
      const progress = 1 - clamp(vf.life / Math.max(0.01, vf.maxLife || 0.42), 0, 1);
      const alpha = clamp(vf.life / Math.max(0.01, vf.maxLife || 0.42), 0, 1);
      const curR = Math.round(vf.radius * (0.25 + progress * 0.75));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, curR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, Math.round(curR * 0.68)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const r = Math.round(vf.radius || 96);
    const charge = clamp(vf.charge || 0, 0, 1);
    ctx.save();
    ctx.fillStyle = `rgba(168, 85, 247, ${(0.08 + charge * 0.1).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 3; k++) {
      const phase = (time * 2.2 + k * 0.333) % 1;
      const ringR = Math.max(10, Math.round(r * (1 - phase)));
      const aStart = time * (5.5 + k * 1.8) + k * 2.1;
      ctx.strokeStyle = k % 2 === 0 ? '#ffd166' : '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, aStart, aStart + Math.PI * 0.85);
      ctx.stroke();
    }

    ctx.strokeStyle = charge >= 0.9 ? '#ffffff' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + Math.round(charge * 6), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.15, charge));
    ctx.stroke();
    ctx.restore();
  }
}

function drawPylonsAndTethers(ctx, time) {
  if (!Array.isArray(G.pylons) || G.pylons.length === 0) return;

  const pairs = getPylonTetherPairs(G.pylons);
  for (const [a, b] of pairs) {
    const x1 = Math.round(a.x);
    const y1 = Math.round(a.y - 18);
    const x2 = Math.round(b.x);
    const y2 = Math.round(b.y - 18);
    const segs = 6;

    ctx.save();
    for (const [col, width, yOff] of [
      ['rgba(56, 189, 248, 0.45)', 4, 0],
      ['#fef08a', 1.5, 0],
      ['rgba(251, 146, 60, 0.75)', 1.5, 8]
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + yOff);
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jitter = Math.sin(time * 42 + s * 2.7 + x1 + yOff) * 5;
        ctx.lineTo(Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t + yOff + jitter));
      }
      ctx.lineTo(x2, y2 + yOff);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const py of G.pylons) {
    if (py.life < 1.8 && Math.floor(time * 16) % 2 === 0) continue;
    const px = Math.round(py.x);
    const pyY = Math.round(py.y);
    const spark = Math.sin(time * 28 + px) > 0;

    pxRect(ctx, px - 7, pyY - 4, 14, 4, '#140f1d');
    pxRect(ctx, px - 6, pyY - 3, 12, 2, '#fb923c');
    pxRect(ctx, px - 3, pyY - 22, 6, 19, '#140f1d');
    pxRect(ctx, px - 2, pyY - 21, 4, 17, '#495057');
    pxRect(ctx, px - 1, pyY - 20, 2, 14, spark ? '#38bdf8' : '#fef08a');

    pxRect(ctx, px - 5, pyY - 26, 10, 9, '#140f1d');
    pxRect(ctx, px - 4, pyY - 25, 8, 7, '#78350f');
    pxRect(ctx, px - 2, pyY - 23, 4, 3, spark ? '#ffffff' : '#fb923c');
  }
}

function drawOrbitals(ctx, time) {
  if (!Array.isArray(G.orbitals) || G.orbitals.length === 0) return;
  const players = getActivePlayers();

  for (const p of players) {
    const hasOwn = G.orbitals.some((o) => o.ownerIndex === p.playerIndex);
    if (!hasOwn) continue;
    const cx = Math.round(p.x);
    const cy = Math.round(p.y - (p.vehicle ? 26 : 22));
    const col = hasSynergy('cryo_orbit') ? 'rgba(103, 232, 249, 0.35)' : 'rgba(255, 209, 102, 0.32)';
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12 + time * 1.5;
      pxRect(ctx, cx + Math.cos(a) * 34 - 1, cy + Math.sin(a) * 20 - 1, 2, 2, col);
    }
  }

  for (const orb of G.orbitals) {
    const ox = Math.round(orb.x);
    const oy = Math.round(orb.y);
    const glowCol = orb.cryo ? 'rgba(103, 232, 249, 0.38)' : 'rgba(255, 209, 102, 0.36)';
    const flashBoost = orb.flashTimer > 0 ? 4 : 0;

    ctx.save();
    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.arc(ox, oy, 11 + flashBoost, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const style = orb.cryo ? DURIAN_VARIETIES.bamboo : DURIAN_VARIETIES.musang;
    drawDurianBall(ctx, ox, oy, style, time * 8 + orb.slot * Math.PI, false);
  }
}

function drawParryBeams(ctx, time) {
  if (!Array.isArray(G.parryBeams) || G.parryBeams.length === 0) return;
  for (const beam of G.parryBeams) {
    const maxL = Math.max(0.01, beam.maxLife || 0.36);
    const alpha = clamp(beam.life / maxL, 0, 1);
    const leftX = Math.round(Math.min(beam.x1, beam.x2));
    const beamW = Math.max(12, Math.round(Math.abs(beam.x2 - beam.x1)));
    const by = Math.round(beam.y);
    const outerH = Math.max(6, Math.round(24 * alpha));
    const midH = Math.max(4, Math.round(12 * alpha));
    const coreH = Math.max(2, Math.round(5 * alpha));

    ctx.save();
    ctx.globalAlpha = alpha;
    pxRect(ctx, leftX, by - (outerH >> 1), beamW, outerH, 'rgba(56, 189, 248, 0.42)');
    pxRect(ctx, leftX, by - (midH >> 1), beamW, midH, '#ffd166');
    pxRect(ctx, leftX, by - (coreH >> 1), beamW, coreH, '#ffffff');

    const ox = Math.round(beam.x1);
    pxRect(ctx, ox - 6, by - 14, 12, 28, '#ffd166');
    pxRect(ctx, ox - 3, by - 10, 6, 20, '#ffffff');

    if (Math.floor(time * 30) % 2 === 0) {
      for (let sx = leftX + 20; sx < leftX + beamW - 20; sx += 56) {
        pxRect(ctx, sx, by - outerH, 16, 2, '#38bdf8');
        pxRect(ctx, sx + 22, by + outerH - 2, 16, 2, '#fef08a');
      }
    }
    ctx.restore();
  }
}

function drawNukeMushroomFlashes(ctx) {
  if (!Array.isArray(G.shockwaves)) return;
  for (const sw of G.shockwaves) {
    if (!sw.nuke || sw.life <= 0) continue;
    const maxL = Math.max(0.01, sw.maxLife || 0.56);
    const alpha = clamp(sw.life / maxL, 0, 1);
    const nx = Math.round(sw.x);
    const ny = Math.round(sw.y);

    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    pxRect(ctx, nx - 18, ny - 92, 36, 92, '#ffbe0b');
    pxRect(ctx, nx - 10, ny - 88, 20, 88, '#ffffff');
    ctx.fillStyle = '#f72585';
    ctx.beginPath();
    ctx.arc(nx, ny - 92, Math.round(44 + (1 - alpha) * 24), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(nx, ny - 96, Math.round(28 + (1 - alpha) * 14), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawPerkEffects(ctx, time = G.time) {
  if (!ctx) return;
  drawVortexFields(ctx, time);
  drawPylonsAndTethers(ctx, time);
  drawOrbitals(ctx, time);
  drawParryBeams(ctx, time);
  drawNukeMushroomFlashes(ctx);
}
