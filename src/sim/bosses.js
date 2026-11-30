import { G, GRAVITY, triggerAchievement, addShake, addChromaPulse, rng } from '../core/state.js';
import { GROUND_Y, CAMPAIGN_STAGES } from '../world.js';
import { DIFFICULTIES, writeSaveData } from '../progression.js';
import { sfx } from '../audio.js';
import {
  spawnParticles,
  spawnSNKExplosion,
  spawnDebris,
  spawnPickup,
  spawnShockwave
} from './props.js';
import { spawnEnemy } from './enemies.js';
import { openKopitiamShop } from './menus.js';
import { applyCableImpulse } from './cables.js';

export function checkBossPhaseTransition(e) {
  if (e.type === 'boss_emperor' && !e.emperorMutatedAnnounced && e.hp < e.maxHp * 0.65) {
    e.emperorMutatedAnnounced = true;
    addShake(10, 0.5);
    addChromaPulse(0.85);
    G.bannerText = '佐贡偷吃黑刺榴莲上火变异!! JELAK MUTATION!!';
    G.bannerTimer = 3.2;
    sfx.announce('DANGER! EMPEROR MUTATED!', 0.62, 1.05);
    spawnSNKExplosion(e.x, e.y, 5, 34, 1.2, 'thermobaric');
    spawnShockwave(e.x, e.y - 18, 165, 0.5, '#ff006e', 0.95);
    applyCableImpulse(e.x, e.y - 18, 220, 340);
  }
}

export function updateBossAI(e, dt, slowMult) {
  e.phase += dt * slowMult;
  const arenaCenter = G.levelLength - 180;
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

  e.shootTimer -= dt * slowMult;
  if (e.shootTimer > 0) return;

  e.shootTimer = rage ? 1.05 : 1.55;
  sfx.alienShoot();
  const baseA = Math.atan2((G.hero.y - 20) - e.y, G.hero.x - e.x);
  const count = e.type === 'boss_emperor' && rage ? 7 : rage ? 5 : 3;

  for (let k = 0; k < count; k++) {
    const spread = (k - (count - 1) / 2) * 0.22;
    G.bullets.push({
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

  if (e.type === 'boss_leviathan' || (e.type === 'boss_emperor' && e.hp < e.maxHp * 0.65)) {
    const targetX = G.hero.x;
    G.enemyMortars.push({
      x: e.x - 20,
      y: e.y - 40,
      targetX,
      vx: (targetX - (e.x - 20)) / 1.1,
      vy: -0.5 * GRAVITY * 0.72 * 1.1
    });
  }

  if (G.enemies.length < 4 && rng() < 0.42) {
    const addType = e.type === 'boss_wafer' ? 'kamikaze_jelly' : 'mars_grunt';
    spawnEnemy({ type: addType, x: G.levelLength - 55, y: addType === 'kamikaze_jelly' ? 120 : GROUND_Y });
    if (rng() < 0.6) {
      const bossDrops = ['musang', 'bio', 'redprawn', 'blackthorn', 'pulp'];
      spawnPickup(arenaCenter - 110 + rng() * 160, 80, bossDrops[Math.floor(rng() * bossDrops.length)]);
    }
  }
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
    G.save.stars += stars;
    G.runStarsEarned += stars;
    G.save.highestStageCleared = Math.max(G.save.highestStageCleared || 0, G.stageIndex + 1);
    G.save.totalScore += G.score;
    writeSaveData(G.save);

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
