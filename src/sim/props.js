import { G, GRAVITY, hasPerk, triggerAchievement, addShake, addPopup, rng } from '../core/state.js';
import { DURIAN_VARIETIES, GROUND_Y } from '../world.js';
import { DIFFICULTIES } from '../progression.js';
import { sfx } from '../audio.js';
import { triggerExplosion, damageEnemy } from './combat.js';

export function spawnParticles(x, y, count, colors, speedMin = 30, speedMax = 150, grav = 320, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const sp = speedMin + rng() * (speedMax - speedMin);
    G.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 35,
      grav,
      size: Math.max(1, Math.round(size * (0.6 + rng() * 0.8))),
      color: colors[Math.floor(rng() * colors.length)],
      life: 0.3 + rng() * 0.45
    });
  }
}

export function spawnSNKExplosion(x, y, count = 3, spread = 18, scale = 1.0, style = 'fire') {
  for (let i = 0; i < count; i++) {
    G.explosions.push({
      x: x + (i === 0 ? 0 : (rng() - 0.5) * spread * 2),
      y: y + (i === 0 ? 0 : (rng() - 0.5) * spread * 1.4),
      delay: i * 0.06,
      frameTimer: 0,
      frame: 0,
      style,
      scale: scale * (i === 0 ? 1.15 : 0.8 + rng() * 0.35)
    });
  }
}

export function spawnDebris(x, y, kind, count = 3) {
  for (let i = 0; i < count; i++) {
    G.debrisList.push({
      x: x + (rng() - 0.5) * 12,
      y: y - 6 - rng() * 10,
      vx: (rng() - 0.5) * 230,
      vy: -130 - rng() * 140,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 16,
      kind,
      bounces: 2,
      life: 1.7 + rng() * 0.8
    });
  }
}

export function spawnPickup(x, y, kind) {
  G.pickups.push({
    x,
    y: y - 10,
    vy: -135,
    kind,
    life: 18
  });
}

export function spawnShockwave(x, y, maxR = 120, duration = 0.45, color = '#ffd166', strength = 0.9) {
  const dur = Math.max(0.05, Number(duration) || 0.45);
  G.shockwaves.push({
    x,
    y,
    r: 4,
    maxR: Math.max(16, Number(maxR) || 120),
    life: dur,
    maxLife: dur,
    dir: 0,
    radial: true,
    strength: Math.max(0, Number(strength) || 0.9),
    color
  });
}

export function awardCoins(amount, x, y) {
  const diff = DIFFICULTIES[G.difficultyIdx] || DIFFICULTIES[1];
  const vipMult = 1 + (G.save.upgrades.kopitiam_vip || 0) * 0.12;
  const gain = Math.max(1, Math.round(amount * diff.rewardMult * vipMult));
  G.coins += gain;
  if (x !== undefined && y !== undefined) {
    spawnParticles(x, y - 12, 4, ['#ffd166', '#ffffff'], 20, 75, 240, 2);
  }
}

export function damageStreetProp(pr, idx, dmg, _attackerX) {
  pr.hp -= dmg;
  pr.hitFlash = 0.1;
  sfx.hitMeat(false);
  spawnParticles(pr.x, pr.y - 14, 7, ['#dda15e', '#adb5bd', '#ffbe0b'], 30, 120, 300, 3);

  if (pr.type === 'durian_tree') {
    G.bombs.push({
      kind: 'natural_durian',
      x: pr.x + (rng() - 0.5) * 34,
      y: pr.y - 68,
      vx: (rng() - 0.5) * 45,
      vy: -40,
      rot: 0
    });
  }

  if (pr.hp > 0) return;

  awardCoins(5, pr.x, pr.y);
  if (pr.type === 'gas_tank') {
    triggerExplosion(pr.x, pr.y, 74, 70);
  } else if (pr.type === 'cryo_vat') {
    sfx.freezeShatter();
    spawnSNKExplosion(pr.x, pr.y - 18, 3, 18, 1.0, 'cryo');
    spawnDebris(pr.x, pr.y - 16, 'ice_shard', 6);
    addPopup(pr.x, pr.y - 38, '液氮寒潮爆发!! FREEZE ALL!', '#67e8f9');
    if (pr.drop) spawnPickup(pr.x, pr.y, pr.drop);
    for (const e of G.enemies) {
      if (Math.hypot(e.x - pr.x, e.y - pr.y) < 125) {
        e.freezeTimer = 4.2;
        damageEnemy(e, 24, Math.sign(e.x - pr.x) || 1, true);
      }
    }
  } else if (pr.type === 'incense_urn') {
    sfx.pickup();
    spawnDebris(pr.x, pr.y - 16, 'tile_gold', 5);
    awardCoins(18, pr.x, pr.y);
    if (G.hero) G.hero.hp = Math.min(G.hero.maxHp, G.hero.hp + 15);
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
  G.props.splice(idx, 1);
}

export function rescuePow(pow) {
  pow.state = 'salute';
  pow.timer = 1.15;
  G.score += 500;
  G.stagePowsRescued++;
  G.save.totalPows = (G.save.totalPows || 0) + 1;
  if (G.save.totalPows >= 15) triggerAchievement('pow_savior');

  const conn = hasPerk('uncle_connections');
  awardCoins(conn ? 45 : 12, pow.x, pow.y);

  sfx.pickup('THANK YOU!');
  spawnParticles(pow.x, pow.y - 18, 12, ['#ddb892', '#ffffff'], 20, 95, 240, 2);
  addPopup(pow.x, pow.y - 42, pow.line, '#ffd166');
  spawnPickup(pow.x + 14, pow.y, pow.reward);
  if (conn) spawnPickup(pow.x - 14, pow.y, 'pulp');
}

export function resolvePlatformLanding(ent, prevY, dt) {
  if (ent.dropTimer > 0) {
    ent.dropTimer -= dt;
    return false;
  }
  if (ent.vy >= 0) {
    for (const pl of G.platforms) {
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

export function updatePows(dt) {
  for (let i = G.pows.length - 1; i >= 0; i--) {
    const pow = G.pows[i];
    if (pow.state === 'salute') {
      pow.timer -= dt;
      if (pow.timer <= 0) pow.state = 'run';
    } else if (pow.state === 'run') {
      pow.x -= 138 * dt;
      if (pow.x < G.camX - 40) G.pows.splice(i, 1);
    }
  }
}

export function updatePickups(dt) {
  const activePlayers = G.coopHero && G.coopHero.hp > 0 ? [G.hero, G.coopHero] : [G.hero];
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const pk = G.pickups[i];
    pk.vy += GRAVITY * 0.7 * dt;
    pk.y += pk.vy * dt;
    if (pk.y >= GROUND_Y) {
      pk.y = GROUND_Y;
      pk.vy = 0;
    }
    pk.life -= dt;

    let picked = false;
    for (const pl of activePlayers) {
      if (!pl) continue;
      if (Math.hypot(pk.x - pl.x, (pk.y - 12) - (pl.y - 18)) < 26) {
        G.score += 300;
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
    if (picked || pk.life <= 0) G.pickups.splice(i, 1);
  }
}

export function updateEffects(dt) {
  if (G.toastTimer > 0) G.toastTimer -= dt;

  for (const pr of G.props) {
    if (pr.hitFlash > 0) pr.hitFlash = Math.max(0, pr.hitFlash - dt);
  }

  for (let i = G.lightningArcs.length - 1; i >= 0; i--) {
    G.lightningArcs[i].life -= dt;
    if (G.lightningArcs[i].life <= 0) G.lightningArcs.splice(i, 1);
  }

  for (let i = G.explosions.length - 1; i >= 0; i--) {
    const ex = G.explosions[i];
    if (ex.delay > 0) {
      ex.delay -= dt;
      continue;
    }
    ex.frameTimer += dt;
    if (ex.frameTimer >= 0.055) {
      ex.frameTimer = 0;
      ex.frame++;
      if (ex.frame >= 8) G.explosions.splice(i, 1);
    }
  }

  for (let i = G.debrisList.length - 1; i >= 0; i--) {
    const db = G.debrisList[i];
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
    if (db.life <= 0) G.debrisList.splice(i, 1);
  }

  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.vy += pt.grav * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.y > GROUND_Y && pt.grav > 0) {
      pt.y = GROUND_Y;
      pt.vy *= -0.35;
      pt.vx *= 0.65;
    }
    pt.life -= dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }

  for (let i = G.popups.length - 1; i >= 0; i--) {
    const pp = G.popups[i];
    pp.y += pp.vy * dt;
    pp.vy *= 0.92;
    pp.life -= dt;
    if (pp.life <= 0) G.popups.splice(i, 1);
  }

  for (let i = G.shockwaves.length - 1; i >= 0; i--) {
    const sw = G.shockwaves[i];
    if (!(sw.maxLife > 0)) {
      sw.maxLife = Math.max(0.01, sw.life || 0.45);
    }
    sw.life -= dt;
    if (sw.maxR > 0) {
      const progress = Math.max(0, Math.min(1, 1 - sw.life / sw.maxLife));
      sw.r = sw.maxR * progress;
    }
    if (sw.life <= 0) G.shockwaves.splice(i, 1);
  }
}
