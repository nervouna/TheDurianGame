import { W, H, G } from '../core/state.js';
import {
  pxRect,
  getArtCache,
  drawPenangBackground,
  drawPlatforms,
  drawGround,
  drawHero,
  drawHeroSilhouetteRim,
  drawVehicle,
  drawDurianFlail,
  drawDurianBall,
  drawPOWUncle,
  drawEnemy,
  drawProp,
  drawRuin
} from '../sprites.js';
import { drawCables } from './cables_fx.js';
import { drawPerkEffects } from './perk_fx.js';
import { DURIAN_VARIETIES, GROUND_Y } from '../world.js';
import { drawHUD, drawOverlay, drawAttractOverlay } from '../ui.js';
import { sfx } from '../audio.js';
import { telemetry } from '../core/loop.js';
import { normalizeFxPreset } from './webgl_pipeline.js';

function buildUIState(renderInfo = null) {
  const rawBackend = renderInfo?.backend ?? G.renderBackend ?? 'canvas2d';
  const renderBackend =
    rawBackend === 'webgl2' || rawBackend === 'WGL2' ? 'WGL2' : '2D';
  const fxPreset = normalizeFxPreset(renderInfo?.preset ?? G.fxPreset, 'FULL');
  const fps = Math.max(0, Math.round(Number(telemetry?.fps) || 0));

  return {
    state: G.state,
    mode: G.mode,
    attractMode: Boolean(G.attractMode),
    time: G.time,
    hero: G.hero,
    flail: G.flail,
    coopHero: G.coopHero,
    pows: G.pows,
    rescueTimer: G.rescueTimer || 0,
    score: G.score,
    coins: G.coins,
    revives: G.revives,
    combo: G.combo,
    comboTimer: G.comboTimer,
    comboPop: G.comboPop || 0,
    maxStageCombo: G.maxStageCombo,
    bestRunCombo: G.bestRunCombo,
    stageIndex: G.stageIndex,
    endlessWave: G.endlessWave,
    startStageIdx: G.startStageIdx,
    selectedHeroIdx: G.selectedHeroIdx,
    difficultyIdx: G.difficultyIdx,
    coopEnabled: G.coopEnabled,
    menuIndex: G.menuIndex,
    shopIndex: G.shopIndex,
    pauseIndex: G.pauseIndex,
    codexTab: G.codexTab,
    stagePowsRescued: G.stagePowsRescued,
    lastClearCoins: G.lastClearCoins,
    lastClearStars: G.lastClearStars,
    runStarsEarned: G.runStarsEarned,
    runPerks: G.runPerks,
    perkDraftChoices: G.perkDraftChoices,
    bossRef: G.bossRef,
    bossIntro: G.bossIntro,
    bossFinisher: G.bossFinisher,
    letterbox: G.letterbox,
    cameraZoom: G.cameraZoom,
    bossTitle: G.bossTitle,
    bannerText: G.bannerText,
    bannerTimer: G.bannerTimer,
    bannerMaxTimer: G.bannerMaxTimer,
    toastText: G.toastText,
    toastTimer: G.toastTimer,
    muted: sfx.muted,
    showPerfHud: G.showPerfHud !== false,
    reduceFlashing: Boolean(G.reduceFlashing),
    fps,
    renderBackend,
    fxPreset,
    save: G.save
  };
}

function drawPickups(ctx) {
  for (const pk of G.pickups) {
    const bob = Math.round(Math.sin(G.time * 8 + pk.x) * 2);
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
}

function drawBossTelegraph(ctx, e, time) {
  const tele = e.telegraph;
  if (!tele || tele.timer <= 0) return;

  const progress = Math.max(0, Math.min(1, 1 - tele.timer / Math.max(0.01, tele.maxTimer)));
  const urgent = tele.timer <= 0.26;
  const blink = Math.floor(time * 24) % 2 === 0;
  const mainCol = urgent && blink ? '#ffffff' : tele.color || '#ff0054';

  if (tele.kind === 'laser_sweep') {
    const baseAngle = Math.atan2(tele.y2 - tele.y1, tele.x2 - tele.x1);
    const beamCount = Math.max(1, tele.beamCount || 1);
    const len = 300;

    ctx.save();
    for (let k = 0; k < beamCount; k++) {
      const a = baseAngle + (k - (beamCount - 1) / 2) * 0.24;
      const ex = tele.x1 + Math.cos(a) * len;
      const ey = tele.y1 + Math.sin(a) * len;

      ctx.strokeStyle = 'rgba(255, 0, 84, 0.28)';
      ctx.lineWidth = Math.max(3, 10 - 6 * progress);
      ctx.beginPath();
      ctx.moveTo(tele.x1, tele.y1);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = mainCol;
      ctx.lineWidth = urgent ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(tele.x1, tele.y1);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    const orbR = Math.round(4 + progress * 5);
    pxRect(ctx, tele.x1 - orbR, tele.y1 - orbR, orbR * 2, orbR * 2, mainCol);
    pxRect(ctx, tele.x1 - 2, tele.y1 - 2, 4, 4, '#ffffff');
    ctx.restore();
    return;
  }

  if (tele.kind === 'dive_lane') {
    const dx = tele.x2 - tele.x1;
    const dy = tele.y2 - tele.y1;
    const len = Math.max(24, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(Math.round(tele.x1), Math.round(tele.y1));
    ctx.rotate(angle);

    ctx.fillStyle = urgent && blink ? 'rgba(255, 190, 11, 0.34)' : 'rgba(255, 0, 84, 0.22)';
    ctx.fillRect(0, -10, len, 20);
    ctx.fillStyle = mainCol;
    ctx.fillRect(0, -10, len, 2);
    ctx.fillRect(0, 8, len, 2);

    const shift = (time * 160) % 24;
    ctx.fillStyle = '#ffffff';
    for (let cx = shift; cx < len - 10; cx += 24) {
      ctx.fillRect(cx, -5, 4, 2);
      ctx.fillRect(cx + 3, -3, 4, 2);
      ctx.fillRect(cx + 5, -1, 4, 2);
      ctx.fillRect(cx + 3, 1, 4, 2);
      ctx.fillRect(cx, 3, 4, 2);
    }

    pxRect(ctx, len - 6, -12, 8, 24, mainCol);
    ctx.restore();
    return;
  }

  if (tele.kind === 'mortar_reticle') {
    const tx = Math.round(tele.targetX);
    const ty = GROUND_Y;
    const steps = 10;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const ax = tele.x1 + (tx - tele.x1) * t;
      const ay = tele.y1 + (ty - tele.y1) * t - Math.sin(t * Math.PI) * 58;
      if ((s + Math.floor(time * 14)) % 2 === 0) {
        pxRect(ctx, ax - 1, ay - 1, 3, 3, mainCol);
      }
    }

    const ringR = Math.max(5, Math.round(18 * (1 - progress * 0.68)));
    pxRect(ctx, tx - 18, ty - 4, 36, 5, 'rgba(255, 0, 84, 0.45)');
    pxRect(ctx, tx - 18, ty - 10, 4, 10, mainCol);
    pxRect(ctx, tx + 14, ty - 10, 4, 10, mainCol);
    pxRect(ctx, tx - ringR, ty - 3, ringR * 2, 2, '#ffffff');
    pxRect(ctx, tx - 2, ty - 24 - Math.round(Math.sin(time * 18) * 2), 4, 8, '#140f1d');
    pxRect(ctx, tx - 1, ty - 23 - Math.round(Math.sin(time * 18) * 2), 2, 5, mainCol);
    pxRect(ctx, tx - 1, ty - 15 - Math.round(Math.sin(time * 18) * 2), 2, 2, '#ffffff');
  }
}

function drawParryFlashes(ctx) {
  if (!Array.isArray(G.parryFlashes) || G.parryFlashes.length === 0) return;
  const flashScale = G.reduceFlashing ? 0.5 : 1;
  for (const pf of G.parryFlashes) {
    const maxL = Math.max(0.01, pf.maxLife || 0.22);
    const t = Math.max(0, Math.min(1, 1 - pf.life / maxL));
    const alpha = Math.max(0, Math.min(1, pf.life / maxL)) * flashScale;
    const r = Math.round(6 + t * (pf.radius || 26));

    ctx.save();
    ctx.translate(Math.round(pf.x), Math.round(pf.y));
    ctx.globalAlpha = alpha;

    ctx.strokeStyle = t < 0.25 ? '#ffffff' : '#ffd166';
    ctx.lineWidth = t < 0.35 ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    if (t < 0.45) {
      const coreR = Math.max(2, Math.round(7 * (1 - t / 0.45)));
      pxRect(ctx, -coreR, -1, coreR * 2, 2, '#ffffff');
      pxRect(ctx, -1, -coreR, 2, coreR * 2, '#ffffff');
    }

    ctx.rotate(pf.dirAngle || 0);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, -0.58, 0.58);
    ctx.stroke();

    const tipLen = Math.round(12 + t * 18);
    pxRect(ctx, 4, -2, tipLen, 4, '#ffd166');
    pxRect(ctx, 6, -1, Math.max(4, tipLen - 3), 2, '#ffffff');
    ctx.restore();
  }
}

function drawKeycap(ctx, x, y, label, accent = '#ffd166') {
  const w = Math.max(13, label.length * 6 + 7);
  const h = 13;
  const rx = Math.round(x - w * 0.5);
  const ry = Math.round(y - h * 0.5);
  pxRect(ctx, rx - 1, ry - 1, w + 2, h + 3, '#140f1d');
  pxRect(ctx, rx, ry, w, h, '#1b1630');
  pxRect(ctx, rx, ry + h - 2, w, 2, '#0b0814');
  pxRect(ctx, rx, ry, w, 1, accent);
  pxRect(ctx, rx, ry, 1, h, accent);
  pxRect(ctx, rx + w - 1, ry, 1, h, accent);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8px monospace';
  ctx.fillText(label, rx + 4, ry + 9);
}

function drawMission1Cues(ctx) {
  if (G.state !== 'playing' || G.mode !== 'campaign' || G.stageIndex !== 0 || !G.m1Cues) return;
  const cues = G.m1Cues;
  const bob = Math.round(Math.sin(G.time * 5.2) * 2.5);

  if (cues.moveAlpha > 0.01) {
    const mx = 128;
    const my = GROUND_Y - 76 + bob;
    const arrowShift = Math.round(Math.sin(G.time * 7) * 2);
    ctx.save();
    ctx.globalAlpha = cues.moveAlpha;
    drawKeycap(ctx, mx - 16, my, 'A', '#ffd166');
    drawKeycap(ctx, mx, my, 'D', '#ffd166');
    const ax = mx + 12 + arrowShift;
    pxRect(ctx, ax - 1, my - 2, 8, 4, '#140f1d');
    pxRect(ctx, ax, my - 1, 6, 2, '#a3e635');
    pxRect(ctx, ax + 5, my - 3, 2, 6, '#ffd166');
    pxRect(ctx, ax + 7, my - 2, 2, 4, '#ffffff');
    pxRect(ctx, ax + 9, my - 1, 1, 2, '#ffffff');
    ctx.restore();
  }

  if (cues.swingAlpha > 0.01) {
    const firstEnemy = G.enemies.find((e) => e.hp > 0 && e.x >= 140 && e.x <= 460);
    const jx = firstEnemy ? Math.max(210, Math.min(340, firstEnemy.x - 42)) : 235;
    const jy = GROUND_Y - 76 + bob;
    ctx.save();
    ctx.globalAlpha = cues.swingAlpha;
    drawKeycap(ctx, jx - 8, jy, 'J', '#a3e635');
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(jx + 4), Math.round(jy + 3), 10, -1.35, 0.35);
    ctx.stroke();
    pxRect(ctx, jx + 11, jy + 1, 5, 5, '#140f1d');
    pxRect(ctx, jx + 12, jy + 2, 3, 3, '#a3e635');
    pxRect(ctx, jx + 13, jy + 3, 1, 1, '#ffffff');
    ctx.restore();
  }

  if (cues.mountAlpha > 0.01) {
    const slug =
      G.vehicles.find((v) => !v.rider && !v.ejecting && v.hp > 0 && v.type === 'trishaw_slug') ||
      G.vehicles.find((v) => !v.rider && !v.ejecting && v.hp > 0);
    if (slug) {
      const pulse = Math.round(Math.sin(G.time * 8) * 3);
      const fx = Math.round(slug.x);
      const fy = Math.round(slug.y - 72 + pulse);
      ctx.save();
      ctx.globalAlpha = cues.mountAlpha;
      drawKeycap(ctx, fx, fy, 'F', '#72efdd');
      pxRect(ctx, fx - 5, fy + 10, 10, 3, '#140f1d');
      pxRect(ctx, fx - 4, fy + 10, 8, 2, '#72efdd');
      pxRect(ctx, fx - 3, fy + 12, 6, 2, '#ffffff');
      pxRect(ctx, fx - 1, fy + 14, 2, 2, '#ffd166');
      ctx.restore();
    }
  }

  drawAdvancedMission1Cues(ctx, cues);
}

function drawDownedRescueMarker(ctx, pl) {
  const pulse = 0.55 + 0.45 * Math.sin(G.time * 7);
  const progress = Math.max(0, Math.min(1, (pl.reviveProgress || 0) / 1.05));
  const x = Math.round(pl.x);
  const y = Math.round(pl.y - 58);
  const tag = pl.playerIndex === 1 ? '2P' : '1P';
  pxRect(ctx, x - 22, y - 8, 44, 12, 'rgba(20, 8, 14, 0.9)');
  pxRect(ctx, x - 22, y - 8, 44, 2, '#ff4d6d');
  ctx.fillStyle = pulse > 0.7 ? '#ffd166' : '#ff8fa3';
  ctx.font = 'bold 7px "Noto Sans SC", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(progress > 0 ? `${tag} 救援中` : `${tag} 靠近救援`, x, y + 1);
  pxRect(ctx, x - 18, y + 6, 36, 3, '#140f1d');
  pxRect(ctx, x - 17, y + 7, Math.max(2, Math.round(34 * progress)), 1, '#72efdd');
  ctx.textAlign = 'left';
}

function drawAdvancedMission1Cues(ctx, cues) {
  if (!G.hero) return;
  const bob = Math.round(Math.sin(G.time * 5.2) * 2);

  if (cues.spinAlpha > 0.01) {
    const sx = G.hero.x;
    const sy = G.hero.y - 84 + bob;
    const hold = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(G.time * 5));
    ctx.save();
    ctx.globalAlpha = cues.spinAlpha;
    drawKeycap(ctx, sx - 22, sy, 'J', '#ff9f1c');
    pxRect(ctx, sx - 8, sy - 4, 34, 7, '#140f1d');
    pxRect(ctx, sx - 7, sy - 3, Math.max(4, Math.round(32 * hold)), 5, '#ff9f1c');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 7px "Noto Sans SC", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('按住 · 大风车弹反', sx - 8, sy + 14);
    ctx.restore();
  }

  if (cues.switchAlpha > 0.01) {
    const sx = G.hero.x;
    const sy = G.hero.y - 84 + bob;
    ctx.save();
    ctx.globalAlpha = cues.switchAlpha;
    drawKeycap(ctx, sx - 28, sy, '1', '#ffd166');
    drawKeycap(ctx, sx - 10, sy, '6', '#ff9f1c');
    drawKeycap(ctx, sx + 10, sy, 'Q', '#a3e635');
    drawKeycap(ctx, sx + 26, sy, 'E', '#72efdd');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 7px "Noto Sans SC", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('切换榴莲', sx - 20, sy + 16);
    ctx.restore();
  }

  if (cues.igniteAlpha > 0.01) {
    const gas = (G.gasClouds || []).find((g) => g && g.life > 0.2 && Math.abs(g.x - G.hero.x) < 260);
    const sx = gas ? gas.x : G.hero.x + 28;
    const sy = (gas ? gas.y : G.hero.y - 36) - 28 + bob;
    ctx.save();
    ctx.globalAlpha = cues.igniteAlpha;
    pxRect(ctx, sx - 16, sy - 6, 10, 8, '#65a30d');
    pxRect(ctx, sx - 12, sy - 10, 6, 4, '#a3e635');
    pxRect(ctx, sx + 2, sy - 8, 8, 10, '#fb5607');
    pxRect(ctx, sx + 4, sy - 12, 4, 4, '#ffbe0b');
    pxRect(ctx, sx + 14, sy - 6, 8, 8, '#f72585');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 7px "Noto Sans SC", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('毒雾点火 · 大爆炸', sx - 18, sy + 14);
    ctx.restore();
  }
}

function drawWorldEntities(ctx, art) {
  ctx.save();
  ctx.translate(-Math.round(G.camX), 0);

  for (const fp of G.firePools) {
    pxRect(ctx, fp.x - fp.width / 2, fp.y - 3, fp.width, 4, '#fb5607');
    pxRect(ctx, fp.x - fp.width / 3, fp.y - 5, (fp.width * 2) / 3, 3, '#ffbe0b');
  }

  for (const em of G.enemyMortars) {
    if (Math.floor(G.time * 16) % 2 === 0) {
      pxRect(ctx, em.targetX - 10, GROUND_Y - 2, 20, 3, '#ff0054');
    }
    pxRect(ctx, em.x - 4, em.y - 4, 8, 8, '#140f1d');
    pxRect(ctx, em.x - 3, em.y - 3, 6, 6, '#ff9e00');
  }

  if (Array.isArray(G.ruins)) {
    for (const ruin of G.ruins) {
      drawRuin(ctx, ruin, G.time);
    }
  }

  for (const pr of G.props) {
    drawProp(ctx, pr, G.time);
  }

  for (const pow of G.pows) {
    drawPOWUncle(ctx, pow, G.time);
  }

  for (const v of G.vehicles) {
    if (!v.rider) drawVehicle(ctx, v, G.time, null);
  }

  drawPickups(ctx);

  for (const e of G.enemies) {
    if (e.telegraph) {
      drawBossTelegraph(ctx, e, G.time);
    }
  }

  for (const e of G.enemies) {
    drawEnemy(ctx, e, G.time);
    if ((e.type === 'crab_mech' || e.type === 'shield_brute') && e.hp < e.maxHp) {
      pxRect(ctx, e.x - 16, e.y - 46, 32, 4, '#140f1d');
      pxRect(ctx, e.x - 15, e.y - 45, Math.round(30 * (e.hp / e.maxHp)), 2, '#ff006e');
    }
  }

  for (const [pl, fl] of [
    [G.coopHero, G.coopFlail],
    [G.hero, G.flail]
  ]) {
    if (!pl) continue;
    if (pl.hp <= 0) {
      drawHero(ctx, pl, G.time, false);
      drawDownedRescueMarker(ctx, pl);
      continue;
    }
    if (pl.vehicle) {
      drawVehicle(ctx, pl.vehicle, G.time, pl);
    } else {
      drawHero(ctx, pl, G.time, fl.state !== 'idle');
      drawDurianFlail(
        ctx,
        pl.x,
        pl.y,
        fl,
        DURIAN_VARIETIES[pl.durianType] || DURIAN_VARIETIES.kampung,
        pl.overheatTimer > 0,
        G.time,
        pl.heroId
      );
    }
  }

  for (const bm of G.bombs) {
    const vStyle =
      bm.kind === 'sambal_wok' || bm.kind === 'ember_cluster'
        ? DURIAN_VARIETIES.redprawn
        : bm.kind === 'teh_mug'
        ? DURIAN_VARIETIES.bamboo
        : bm.kind === 'mortar' || bm.kind === 'natural_durian'
        ? DURIAN_VARIETIES.musang
        : DURIAN_VARIETIES.bio;
    drawDurianBall(ctx, bm.x, bm.y, vStyle, bm.rot, bm.kind === 'natural_durian');
  }

  drawPerkEffects(ctx, G.time);

  for (const db of G.debrisList) {
    const dSpr = art.debris[db.kind] || art.debris.rivet;
    const fade = db.life < 0.55 ? Math.max(0, db.life / 0.55) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(Math.round(db.x), Math.round(db.y));
    const snapRot = Math.round(db.rot / (Math.PI / 8)) * (Math.PI / 8);
    ctx.rotate(snapRot);
    ctx.drawImage(dSpr, -(dSpr.width >> 1), -(dSpr.height >> 1));
    ctx.restore();
  }

  for (const g of G.gasClouds) {
    const fade = Math.min(1, g.life / 1.0);
    for (const pf of g.puffs) {
      const wx = g.x + pf.ox + Math.sin(G.time * 2.5 + pf.phase) * 5;
      const wy = g.y + pf.oy - (1 - g.life / g.maxLife) * 14 + Math.cos(G.time * 2 + pf.phase) * 3;
      ctx.fillStyle = `rgba(158, 240, 26, ${(0.3 * fade).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.round(wx), Math.round(wy), pf.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const arc of G.lightningArcs) {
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

  for (const ex of G.explosions) {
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

  for (const fp of G.friendlyProjectiles) {
    pxRect(ctx, fp.x - fp.r - 1, fp.y - fp.r - 1, fp.r * 2 + 2, fp.r * 2 + 2, '#140f1d');
    pxRect(ctx, fp.x - fp.r, fp.y - fp.r, fp.r * 2, fp.r * 2, fp.color);
  }

  for (const b of G.bullets) {
    pxRect(ctx, b.x - b.r - 1, b.y - b.r - 1, b.r * 2 + 2, b.r * 2 + 2, '#140f1d');
    pxRect(ctx, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2, b.color);
    pxRect(ctx, b.x - b.r + 1, b.y - b.r + 1, Math.max(2, b.r * 2 - 2), Math.max(2, b.r * 2 - 2), '#ffffff');
  }

  for (const pt of G.particles) {
    pxRect(ctx, pt.x, pt.y, pt.size, pt.size, pt.color);
  }

  drawParryFlashes(ctx);

  for (const [pl, fl] of [
    [G.coopHero, G.coopFlail],
    [G.hero, G.flail]
  ]) {
    if (!pl || pl.hp <= 0) continue;
    drawHeroSilhouetteRim(ctx, pl, G.time, Boolean(fl && fl.state !== 'idle'));
  }

  drawMission1Cues(ctx);

  for (const pp of G.popups) {
    ctx.globalAlpha = Math.min(1, pp.life * 2);
    ctx.font = `bold ${Math.round(8 * pp.scale)}px "Noto Sans SC", monospace`;
    ctx.fillStyle = '#140f1d';
    ctx.fillText(pp.text, Math.round(pp.x - 18) + 1, Math.round(pp.y) + 1);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, Math.round(pp.x - 18), Math.round(pp.y));
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export function renderScene(
  ctx,
  canvasWidth = ctx?.canvas?.width || W * 2,
  canvasHeight = ctx?.canvas?.height || H * 2
) {
  if (!ctx) return;
  const art = getArtCache();
  if (typeof ctx.clearRect === 'function') {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(canvasWidth / W, canvasHeight / H);

  const zoom = Number.isFinite(G.cameraZoom) ? Math.max(1, G.cameraZoom) : 1;
  if (zoom > 1.0005) {
    const fx = Number.isFinite(G.cameraFocusX) ? Math.max(0, Math.min(W, G.cameraFocusX)) : W * 0.5;
    const fy = Number.isFinite(G.cameraFocusY) ? Math.max(0, Math.min(H, G.cameraFocusY)) : H * 0.5;
    ctx.translate(fx, fy);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);
  }

  if (G.shakeTime > 0) {
    const shakeScale = G.reduceFlashing ? 0.5 : 1;
    const sx = (Math.random() - 0.5) * G.shakeMag * 2 * shakeScale;
    const sy = (Math.random() - 0.5) * G.shakeMag * 2 * shakeScale;
    ctx.translate(Math.round(sx), Math.round(sy));
  }

  drawPenangBackground(ctx, G.camX, W, H, G.time, G.currentBiome);
  drawPlatforms(ctx, G.platforms, G.camX, G.currentBiome, G.time);
  drawGround(ctx, G.camX, W, GROUND_Y, H, G.time, G.currentBiome);
  drawCables(ctx, G.camX, G.time);

  drawWorldEntities(ctx, art);
  ctx.restore();
}

export function renderUI(
  ctx,
  canvasWidth = ctx?.canvas?.width || W * 2,
  canvasHeight = ctx?.canvas?.height || H * 2,
  renderInfo = null
) {
  if (!ctx) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(canvasWidth / W, canvasHeight / H);

  const gs = buildUIState(renderInfo);
  if (G.state === 'playing' || G.state === 'paused') {
    drawHUD(ctx, gs);
  }
  if (G.state !== 'playing') {
    drawOverlay(ctx, gs);
    if (gs.attractMode && G.state !== 'paused') {
      drawAttractOverlay(ctx, gs);
    }
  }

  ctx.restore();
}

export function renderGame(
  ctx,
  canvasWidth = ctx?.canvas?.width || W * 2,
  canvasHeight = ctx?.canvas?.height || H * 2
) {
  if (!ctx) return;
  renderScene(ctx, canvasWidth, canvasHeight);
  renderUI(ctx, canvasWidth, canvasHeight);
}
