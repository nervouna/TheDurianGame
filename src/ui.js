// SNK Neo-Geo Arcade Menus, Tactical Penang Map, Kopitiam Shop, Perk Draft, Codex & HUD Renderer
// Uses 100% crisp custom pixel icons (Star, Trophy, Heart, Durian) so zero missing-glyph boxes ever appear!
import {
  pxRect,
  drawHero,
  drawDurianBall,
  drawPOWUncle,
  drawUncleShopkeeper,
  drawEnemy
} from './sprites.js';
import { DURIAN_ORDER, DURIAN_VARIETIES, CAMPAIGN_STAGES } from './world.js';
import {
  HEROES,
  DIFFICULTIES,
  RUN_PERKS,
  SHOP_ITEMS,
  META_UPGRADES,
  ACHIEVEMENTS,
  CODEX_ENTRIES,
  getUpgradeCost
} from './progression.js';
import { getActiveSynergies, getPerkSynergyPlans } from './sim/perks.js';
import {
  HUD_WIDTH,
  HUD_HEIGHT,
  HUD_RECTS,
  HUD_INNER_LAYOUT,
  COMBO_POP_SCALE_DELTA,
  COMBO_POP_OFFSET_Y,
  getPerfPillRect,
  getToastRect,
  getAttractPressKeyBannerRect,
  getLetterboxRects,
  getStageBannerTextColor
} from './render/hud_layout.js';

const W = HUD_WIDTH;
const H = HUD_HEIGHT;

function drawPixelStar(ctx, x, y) {
  pxRect(ctx, x + 3, y, 2, 8, '#ffd166');
  pxRect(ctx, x, y + 3, 8, 2, '#ffd166');
  pxRect(ctx, x + 2, y + 2, 4, 4, '#fde047');
  pxRect(ctx, x + 3, y + 3, 2, 2, '#ffffff');
}

function drawPixelTrophy(ctx, x, y, unlocked = true) {
  const c1 = unlocked ? '#eab308' : '#495057';
  const c2 = unlocked ? '#fef08a' : '#6c757d';
  pxRect(ctx, x + 1, y, 6, 5, c1);
  pxRect(ctx, x, y + 1, 8, 2, c2);
  pxRect(ctx, x + 3, y + 5, 2, 2, c1);
  pxRect(ctx, x + 1, y + 7, 6, 2, c2);
}

function getComboRank(combo) {
  if (combo >= 40) return { grade: 'SSS', word: 'DURIAN GOD!!', col: '#ff0054' };
  if (combo >= 25) return { grade: 'SS', word: 'SIBEH PADU!!', col: '#ffbe0b' };
  if (combo >= 15) return { grade: 'S', word: 'PADU LAH!!', col: '#a3e635' };
  if (combo >= 8) return { grade: 'A', word: 'SHIOK!!', col: '#72efdd' };
  if (combo >= 4) return { grade: 'B', word: 'STEADY!', col: '#ffd166' };
  return { grade: 'C', word: 'HIT!', col: '#ffffff' };
}

const PORTRAIT_THEMES = {
  hurt: { border: '#ef233c', bg: '#2b0d1a', bandHi: '#ff758f' },
  overheat: { border: '#ff9f1c', bg: '#2f140a', bandHi: '#fef08a' },
  eating: { border: '#a3e635', bg: '#182818', bandHi: '#fef08a' },
  roaring: { border: '#ffbe0b', bg: '#2c1228', bandHi: '#ffffff' },
  grin: { border: '#72efdd', bg: '#122634', bandHi: '#ffffff' },
  normal: { border: '#ffd166', bg: '#1b1530', bandHi: '#ffffff' }
};

export function getHeroPortraitMood(hero, gs = {}) {
  if (!hero) return 'normal';
  if ((hero.hurtTimer || 0) > 0 || (hero.invuln || 0) > 0.6) {
    return 'hurt';
  }
  if ((hero.overheatTimer || 0) > 0) {
    return 'overheat';
  }
  if ((hero.eatAnim || 0) > 0) {
    return 'eating';
  }

  const flail = gs?.flail || hero.flail;
  const flailRoaring =
    Boolean(
      flail &&
        (flail.state === 'swing' || flail.state === 'spin' || flail.state === 'heavy_release')
    ) || Boolean(hero.roaring);
  const veh = hero.vehicle;
  const vehicleFiring = Boolean(
    veh && ((veh.muzzleTimer || 0) > 0 || (veh.mortarCd || 0) > 0.6)
  );
  const boss = gs?.bossRef;
  const bossLowHp = Boolean(
    boss && boss.hp > 0 && boss.maxHp > 0 && boss.hp < boss.maxHp * 0.5
  );
  if (flailRoaring || vehicleFiring || bossLowHp) {
    return 'roaring';
  }

  const powSalute =
    Array.isArray(gs?.pows) &&
    gs.pows.some((pow) => pow && pow.state === 'salute' && (pow.timer || 0) > 0);
  if (
    (gs?.combo || 0) >= 8 ||
    Boolean(hero.vehicle) ||
    gs?.state === 'stage_clear' ||
    (gs?.rescueTimer || 0) > 0 ||
    powSalute
  ) {
    return 'grin';
  }

  return 'normal';
}

function drawHeroPortrait(ctx, x, y, hero, gs, mood) {
  const time = Number(gs?.time) || 0;
  const heroId = hero?.heroId || 'ah_keong';
  const theme = PORTRAIT_THEMES[mood] || PORTRAIT_THEMES.normal;
  const pulse = Math.floor(time * 12) % 2 === 0;
  const frameCol =
    mood === 'overheat'
      ? pulse
        ? '#ffbe0b'
        : '#fb5607'
      : mood === 'hurt'
      ? pulse
        ? '#ef233c'
        : '#ffffff'
      : theme.border;

  pxRect(ctx, x, y, 26, 26, '#0d0918');
  pxRect(ctx, x + 1, y + 1, 24, 24, frameCol);
  pxRect(ctx, x + 2, y + 2, 22, 22, theme.bg);
  pxRect(ctx, x + 2, y + 2, 22, 2, 'rgba(255, 255, 255, 0.14)');

  if (mood === 'roaring') {
    for (let i = 0; i < 4; i++) {
      const ly = y + 4 + i * 5;
      const shift = Math.round((time * 48 + i * 5) % 10);
      pxRect(ctx, x + 2 + shift, ly, 8, 1, 'rgba(255, 209, 102, 0.55)');
    }
  } else if (mood === 'overheat') {
    const flicker = Math.round(Math.sin(time * 24) * 1.5);
    pxRect(ctx, x + 3, y + 4 + flicker, 20, 18, 'rgba(251, 86, 7, 0.35)');
    pxRect(ctx, x + 4, y + 3, 2, 2, '#ffbe0b');
    pxRect(ctx, x + 20, y + 5 - flicker, 2, 2, '#ffffff');
    pxRect(ctx, x + 3, y + 18, 2, 2, '#ffbe0b');
  }

  const shakeX = mood === 'hurt' ? (pulse ? -1 : 1) : 0;
  const chompY = mood === 'eating' ? (pulse ? -1 : 0) : 0;
  const ix = x + 2 + shakeX;
  const iy = y + 2;

  const skin = heroId === 'anand' ? '#9c5a34' : heroId === 'mei_ling' ? '#f2c6a0' : '#e09f6d';
  const skinDk = heroId === 'anand' ? '#6f3b1e' : heroId === 'mei_ling' ? '#d49a6a' : '#ba7a4c';
  const skinHi = heroId === 'anand' ? '#c68256' : heroId === 'mei_ling' ? '#ffe5d0' : '#f3ba8c';

  // Neck & shoulder collar
  pxRect(ctx, ix + 6, iy + 18, 10, 4, skinDk);
  const collarCol =
    heroId === 'mei_ling' ? '#d62828' : heroId === 'anand' ? '#f59e0b' : '#e9ecef';
  pxRect(ctx, ix + 3, iy + 19, 16, 3, collarCol);

  // Face block
  pxRect(ctx, ix + 5, iy + 6 + chompY, 12, 13, skin);
  pxRect(ctx, ix + 5, iy + 6 + chompY, 3, 13, skinDk);
  pxRect(ctx, ix + 14, iy + 8 + chompY, 3, 9, skinHi);
  pxRect(ctx, ix + 4, iy + 11 + chompY, 2, 3, skinDk);
  pxRect(ctx, ix + 16, iy + 11 + chompY, 2, 3, skinHi);

  // Hero-specific hair & headband/bandana
  if (heroId === 'mei_ling') {
    pxRect(ctx, ix + 5, iy + 1, 6, 4, '#1a1826');
    pxRect(ctx, ix + 2, iy + 2, 4, 2, '#52b788');
    pxRect(ctx, ix + 5, iy + 3, 12, 4, '#1a1826');
    pxRect(ctx, ix + 4, iy + 5, 14, 3, '#e63946');
    pxRect(ctx, ix + 7, iy + 5, 9, 1, '#ffd166');
  } else if (heroId === 'anand') {
    pxRect(ctx, ix + 5, iy + 1, 12, 5, '#14121f');
    pxRect(ctx, ix + 4, iy + 3, 14, 3, '#14121f');
    pxRect(ctx, ix + 8, iy + 2, 4, 1, '#4a4e69');
    pxRect(ctx, ix + 4, iy + 5, 14, 3, '#00b4d8');
    pxRect(ctx, ix + 7, iy + 5, 9, 1, '#ffd166');
  } else {
    pxRect(ctx, ix + 4, iy + 1, 14, 5, '#1a1826');
    pxRect(ctx, ix + 6, iy + 1, 4, 3, '#1a1826');
    pxRect(ctx, ix + 12, iy + 1, 4, 3, '#1a1826');
    pxRect(ctx, ix + 8, iy + 2, 3, 1, '#4a4e69');
    pxRect(ctx, ix + 4, iy + 5, 14, 3, '#d62828');
    pxRect(ctx, ix + 7, iy + 5, 9, 1, '#ff595e');
    pxRect(ctx, ix + 2, iy + 7, 2, 3, '#9b2226');
  }

  // Normal mood headband glare sweep
  if (mood === 'normal') {
    const glareX = ix + 5 + Math.floor((time * 16) % 10);
    pxRect(ctx, glareX, iy + 5, 2, 2, '#ffffff');
  }

  // Facial features per mood
  const fy = iy + chompY;
  if (mood === 'hurt') {
    // > < wince eyes + grimace + sweat drop
    pxRect(ctx, ix + 7, fy + 10, 2, 1, '#140f1d');
    pxRect(ctx, ix + 9, fy + 11, 1, 1, '#140f1d');
    pxRect(ctx, ix + 7, fy + 12, 2, 1, '#140f1d');

    pxRect(ctx, ix + 14, fy + 10, 2, 1, '#140f1d');
    pxRect(ctx, ix + 13, fy + 11, 1, 1, '#140f1d');
    pxRect(ctx, ix + 14, fy + 12, 2, 1, '#140f1d');

    pxRect(ctx, ix + 9, fy + 15, 6, 2, '#ffffff');
    pxRect(ctx, ix + 11, fy + 15, 2, 2, '#6a040f');

    const sweatY = fy + 9 + (pulse ? 1 : 0);
    pxRect(ctx, ix + 17, sweatY, 2, 4, '#72efdd');
    pxRect(ctx, ix + 17, sweatY, 1, 1, '#ffffff');
  } else if (mood === 'overheat') {
    // Fierce angled brows + glowing amber/white eyes + roaring flame grin
    pxRect(ctx, ix + 7, fy + 9, 3, 1, '#590d22');
    pxRect(ctx, ix + 13, fy + 9, 3, 1, '#590d22');
    pxRect(ctx, ix + 7, fy + 10, 3, 3, '#ffbe0b');
    pxRect(ctx, ix + 13, fy + 10, 3, 3, '#ffbe0b');
    pxRect(ctx, ix + 8, fy + 11, 1, 1, '#ffffff');
    pxRect(ctx, ix + 14, fy + 11, 1, 1, '#ffffff');

    pxRect(ctx, ix + 9, fy + 15, 6, 3, '#fb5607');
    pxRect(ctx, ix + 10, fy + 15, 4, 1, '#ffffff');
    pxRect(ctx, ix + 10, fy + 17, 4, 1, '#ffbe0b');
  } else if (mood === 'eating') {
    // Happy ^ ^ eyes + puffed chomping cheeks + golden durian pulp + sparkle
    pxRect(ctx, ix + 7, fy + 10, 3, 1, '#140f1d');
    pxRect(ctx, ix + 13, fy + 10, 3, 1, '#140f1d');
    pxRect(ctx, ix + 6, fy + 12, 3, 3, skinHi);
    pxRect(ctx, ix + 15, fy + 12, 3, 3, skinHi);
    pxRect(ctx, ix + 9, fy + 14, 6, 4, '#800f2f');
    pxRect(ctx, ix + 11, fy + 14, 5, 4, '#fde047');
    pxRect(ctx, ix + 12, fy + 15, 3, 1, '#ffffff');

    if (pulse) {
      pxRect(ctx, ix + 18, iy + 4, 3, 1, '#ffd166');
      pxRect(ctx, ix + 19, iy + 3, 1, 3, '#ffffff');
    } else {
      pxRect(ctx, ix + 2, iy + 14, 3, 1, '#a3e635');
      pxRect(ctx, ix + 3, iy + 13, 1, 3, '#ffffff');
    }
  } else if (mood === 'roaring') {
    // Intense brows + sharp white eyes + wide battle-cry mouth
    pxRect(ctx, ix + 7, fy + 9, 3, 1, '#140f1d');
    pxRect(ctx, ix + 13, fy + 9, 3, 1, '#140f1d');
    pxRect(ctx, ix + 7, fy + 10, 3, 2, '#ffffff');
    pxRect(ctx, ix + 13, fy + 10, 3, 2, '#ffffff');
    pxRect(ctx, ix + 8, fy + 10, 2, 2, '#140f1d');
    pxRect(ctx, ix + 14, fy + 10, 2, 2, '#140f1d');

    pxRect(ctx, ix + 9, fy + 14, 6, 5, '#6a040f');
    pxRect(ctx, ix + 10, fy + 14, 4, 1, '#ffffff');
    pxRect(ctx, ix + 10, fy + 17, 4, 2, '#ff758f');
  } else if (mood === 'grin') {
    // Raised brow + confident eyes + asymmetric smirk with tooth glint
    pxRect(ctx, ix + 7, fy + 9, 3, 1, '#140f1d');
    pxRect(ctx, ix + 13, fy + 8, 3, 1, '#140f1d');
    pxRect(ctx, ix + 7, fy + 10, 3, 2, '#ffffff');
    pxRect(ctx, ix + 13, fy + 10, 3, 2, '#ffffff');
    pxRect(ctx, ix + 8, fy + 10, 2, 2, '#140f1d');
    pxRect(ctx, ix + 14, fy + 10, 2, 2, '#140f1d');

    pxRect(ctx, ix + 9, fy + 15, 5, 1, '#140f1d');
    pxRect(ctx, ix + 12, fy + 14, 3, 2, '#ffffff');
    if (pulse) {
      pxRect(ctx, ix + 17, iy + 4, 3, 1, '#72efdd');
      pxRect(ctx, ix + 18, iy + 3, 1, 3, '#ffffff');
    }
  } else {
    // Normal focused combat expression
    pxRect(ctx, ix + 7, fy + 9, 3, 1, '#140f1d');
    pxRect(ctx, ix + 13, fy + 9, 3, 1, '#140f1d');
    pxRect(ctx, ix + 7, fy + 10, 3, 3, '#ffffff');
    pxRect(ctx, ix + 13, fy + 10, 3, 3, '#ffffff');
    pxRect(ctx, ix + 8, fy + 10, 2, 3, '#140f1d');
    pxRect(ctx, ix + 14, fy + 10, 2, 3, '#140f1d');
    pxRect(ctx, ix + 10, fy + 15, 4, 1, '#6f3b1e');
  }

  if (heroId === 'anand') {
    const mustY = mood === 'roaring' ? fy + 13 : fy + 14;
    pxRect(ctx, ix + 8, mustY, 7, 2, '#140f1d');
  }

  if (mood === 'hurt' && pulse) {
    pxRect(ctx, x + 2, y + 2, 22, 22, 'rgba(239, 35, 60, 0.22)');
  }
}

function drawPerfPill(ctx, gs, bossBarActive, letterbox) {
  if (gs.showPerfHud === false || letterbox > 0.1) return;
  const fps = Math.max(0, Math.round(Number(gs.fps) || 0));
  const backend = gs.renderBackend === 'WGL2' ? 'WGL2' : '2D';
  const preset = gs.fxPreset || 'FULL';
  const label = `${fps} FPS | ${backend} | ${preset}`;
  const pill = getPerfPillRect({ label, bossBarActive });
  const accent = backend === 'WGL2' ? '#72efdd' : '#ffd166';

  pxRect(ctx, pill.x, pill.y, pill.w, pill.h, 'rgba(12, 8, 24, 0.84)');
  pxRect(ctx, pill.x, pill.y, pill.w, 1, accent);
  pxRect(ctx, pill.x, pill.y + pill.h - 1, pill.w, 1, '#343a40');
  pxRect(ctx, pill.x, pill.y, 2, pill.h, accent);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, pill.x + pill.w / 2 + 1, pill.y + 8);
  ctx.textAlign = 'left';
}

export function drawHUD(ctx, gs) {
  const hero = gs.hero;
  if (!hero) return;
  const time = gs.time || 0;
  const lb = Number(gs.letterbox) || 0;
  const hideTopHud = lb > 0.35;
  const hDef = HEROES.find((h) => h.id === hero.heroId) || HEROES[0];

  if (!hideTopHud) {
    const hudSlideY = lb > 0.02 ? -Math.round(lb * 32) : 0;
    const hudAlpha = lb > 0.02 ? Math.max(0, 1 - lb / 0.35) : 1;
    ctx.save();
    if (hudAlpha < 1) ctx.globalAlpha = hudAlpha;
    if (hudSlideY !== 0) ctx.translate(0, hudSlideY);

    // 1. Top-Left: Reactive 26x26 Portrait + 1P HP + Shield + Heat / Vehicle Armor
    const heroBox = HUD_RECTS.heroPanel;
    const heroIn = HUD_INNER_LAYOUT.heroPanel;
    const mood = getHeroPortraitMood(hero, gs);
    const moodTheme = PORTRAIT_THEMES[mood] || PORTRAIT_THEMES.normal;
    pxRect(ctx, heroBox.x, heroBox.y, heroBox.w, heroBox.h, 'rgba(16, 12, 28, 0.88)');
    pxRect(ctx, heroBox.x, heroBox.y, heroBox.w, heroIn.borderH, moodTheme.border);

    drawHeroPortrait(ctx, heroIn.portraitX, heroIn.portraitY, hero, gs, mood);

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 8px "Noto Sans SC", monospace';
    const creditTag = gs.revives > 0 ? ` +${gs.revives}UP` : '';
    ctx.fillText(`1P ${hDef.name.split('·')[0].trim()}${creditTag}`, heroIn.nameX, heroIn.nameY);

    pxRect(ctx, heroIn.hpBarX, heroIn.hpBarY, heroIn.hpBarW, heroIn.hpBarH, '#140f1d');
    const hpRatio = Math.max(0, Math.min(1, hero.hp / Math.max(1, hero.maxHp)));
    const hpCol = hpRatio > 0.5 ? '#52b788' : hpRatio > 0.25 ? '#ffbe0b' : '#ef233c';
    pxRect(ctx, heroIn.hpBarX + 1, heroIn.hpBarY + 1, Math.round((heroIn.hpBarW - 2) * hpRatio), heroIn.hpBarH - 2, hpCol);
    if (hero.shield > 0) {
      const shRatio = Math.min(1, hero.shield / 35);
      pxRect(ctx, heroIn.hpBarX + 1, heroIn.hpBarY + 1, Math.round((heroIn.hpBarW - 2) * shRatio), 2, '#72efdd');
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7px monospace';
    ctx.fillText(`${Math.ceil(hero.hp)}/${hero.maxHp}`, heroIn.hpTextX, heroIn.hpTextY);

    if (hero.vehicle) {
      const vRatio = Math.max(0, hero.vehicle.hp / Math.max(1, hero.vehicle.maxHp));
      ctx.fillStyle = '#72efdd';
      ctx.fillText(hero.vehicle.type === 'wok_mech' ? '铁锅机甲' : '花三轮甲', heroIn.subLabelX, heroIn.subLabelY);
      pxRect(ctx, heroIn.subBarX, heroIn.subBarY, heroIn.subBarW, heroIn.subBarH, '#140f1d');
      pxRect(ctx, heroIn.subBarX + 1, heroIn.subBarY + 1, Math.round((heroIn.subBarW - 2) * vRatio), heroIn.subBarH - 2, '#00f5d4');
    } else {
      ctx.fillStyle = hero.overheatTimer > 0 ? '#ffbe0b' : '#f4a261';
      ctx.fillText(hero.overheatTimer > 0 ? '上火狂暴' : '上火值', heroIn.subLabelX, heroIn.subLabelY);
      pxRect(ctx, heroIn.subBarX, heroIn.subBarY, heroIn.subBarW, heroIn.subBarH, '#140f1d');
      const heatCol =
        hero.overheatTimer > 0 && Math.floor(time * 16) % 2 === 0 ? '#ffffff' : '#fb5607';
      pxRect(
        ctx,
        heroIn.subBarX + 1,
        heroIn.subBarY + 1,
        Math.round((heroIn.subBarW - 2) * Math.min(1, hero.heat / 100)),
        heroIn.subBarH - 2,
        heatCol
      );
    }

    if (gs.coopHero) {
      const coopBox = HUD_RECTS.coopPanel;
      const coopIn = HUD_INNER_LAYOUT.coopPanel;
      const coopDown = gs.coopHero.hp <= 0;
      const coopVariety = DURIAN_VARIETIES[gs.coopHero.durianType] || DURIAN_VARIETIES.kampung;
      pxRect(ctx, coopBox.x, coopBox.y, coopBox.w, coopBox.h, 'rgba(16, 12, 28, 0.85)');
      ctx.fillStyle = coopDown ? '#ff4d6d' : '#72efdd';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(coopDown ? '2P' : `2P·${coopVariety.badge}`, coopIn.labelX, coopIn.labelY);
      pxRect(ctx, coopIn.barX, coopIn.barY, coopIn.barW, coopIn.barH, '#140f1d');
      const coopRatio = coopDown ? 0 : gs.coopHero.hp / Math.max(1, gs.coopHero.maxHp);
      pxRect(
        ctx,
        coopIn.barX + 1,
        coopIn.barY + 1,
        Math.round((coopIn.barW - 2) * coopRatio),
        coopIn.barH - 2,
        coopDown ? '#ef233c' : '#4cc9f0'
      );
      ctx.fillStyle = coopDown ? '#ff8fa3' : '#fff';
      ctx.fillText(coopDown ? 'DOWN' : `${Math.ceil(gs.coopHero.hp)}`, coopIn.hpTextX, coopIn.hpTextY);
    }

    // 2. Top-Center: 6-Slot SNK Durian Arsenal Box
    const weaponBox = HUD_RECTS.weaponPanel;
    const weaponIn = HUD_INNER_LAYOUT.weaponPanel;
    const curV = DURIAN_VARIETIES[hero.durianType] || DURIAN_VARIETIES.kampung;
    pxRect(ctx, weaponBox.x, weaponBox.y, weaponBox.w, weaponBox.h, 'rgba(16, 12, 28, 0.88)');
    pxRect(ctx, weaponBox.x, weaponBox.y, weaponBox.w, weaponIn.borderH, '#a3e635');

    ctx.fillStyle = curV.spikeColor;
    ctx.font = 'bold 8px "Noto Sans SC", monospace';
    const curAmmo = hero.ammo?.[hero.durianType] ?? 0;
    const ammoStr = curV.infinite ? 'INF' : curAmmo;
    ctx.fillText(`[${curV.slot}:${curV.badge}] ${curV.name} x${ammoStr}`, weaponIn.titleX, weaponIn.titleY);

    const pulseReady = Math.floor(time * 6) % 2 === 0;
    const subReady = (hero.bioBombs || 0) > 0;
    if (subReady) {
      pxRect(ctx, weaponIn.bioPipX, weaponIn.bioPipY, 3, 6, pulseReady ? '#a3e635' : '#52b788');
    }
    ctx.fillStyle = subReady ? (pulseReady ? '#bef264' : '#a3e635') : '#6c757d';
    ctx.font = 'bold 7px "Noto Sans SC", monospace';
    ctx.fillText(`${hDef.subName}[U]:${hero.bioBombs || 0}`, weaponIn.bioTextX, weaponIn.bioTextY);

    const pulpReady = (hero.pulpRations || 0) > 0;
    const lowHpHealHint = pulpReady && hero.hp < hero.maxHp * 0.55;
    if (pulpReady) {
      pxRect(ctx, weaponIn.pulpPipX, weaponIn.pulpPipY, 3, 6, lowHpHealHint && pulseReady ? '#ffd166' : '#ff758f');
    }
    ctx.fillStyle = pulpReady
      ? lowHpHealHint && pulseReady
        ? '#ffd166'
        : '#ff758f'
      : '#6c757d';
    ctx.fillText(`果肉[L]:${hero.pulpRations || 0}`, weaponIn.pulpTextX, weaponIn.pulpTextY);

    DURIAN_ORDER.forEach((id, idx) => {
      const vDef = DURIAN_VARIETIES[id];
      const active = hero.durianType === id;
      const ammoCount = vDef.infinite ? 1 : hero.ammo?.[id] || 0;
      const hasAmmo = ammoCount > 0;
      const sx = weaponIn.slotStartX + idx * weaponIn.slotStepX;
      const sy = weaponIn.slotY;
      const sw = weaponIn.slotW;
      const sh = weaponIn.slotH;

      if (active) {
        pxRect(ctx, sx - 1, sy - 1, sw + 2, sh + 2, '#ffd166');
        pxRect(ctx, sx, sy, sw, sh - 3, '#ffd166');
      } else {
        pxRect(ctx, sx, sy, sw, sh, hasAmmo ? '#343a40' : '#191624');
      }

      ctx.fillStyle = active ? '#140f1d' : hasAmmo ? vDef.spikeColor : '#6c757d';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(`${idx + 1}:${vDef.badge}`, sx + 4, sy + 7);

      pxRect(ctx, sx + 2, sy + 9, sw - 4, 2, '#100c1c');
      if (hasAmmo) {
        const capRef = vDef.infinite ? 1 : id === 'musang' || id === 'bio' || id === 'redprawn' ? 15 : 10;
        const fillRatio = vDef.infinite ? 1 : Math.min(1, ammoCount / capRef);
        const fillW = Math.max(2, Math.round((sw - 4) * fillRatio));
        pxRect(ctx, sx + 2, sy + 9, fillW, 2, active ? '#a3e635' : vDef.spikeColor);
      }
    });

    // 3. Top-Right: Score, RM Ringgit Coins, Pixel Star & Stage Tag
    const scoreBox = HUD_RECTS.scorePanel;
    const scoreIn = HUD_INNER_LAYOUT.scorePanel;
    pxRect(ctx, scoreBox.x, scoreBox.y, scoreBox.w, scoreBox.h, 'rgba(16, 12, 28, 0.88)');
    pxRect(ctx, scoreBox.x, scoreBox.y, scoreBox.w, scoreIn.borderH, '#ffd166');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`SCORE ${String(gs.score).padStart(7, '0')}`, scoreIn.scoreX, scoreIn.scoreY);

    ctx.fillStyle = '#a3e635';
    ctx.fillText(`RM ${gs.coins}`, scoreIn.coinsX, scoreIn.coinsY);
    drawPixelStar(ctx, scoreIn.starX, scoreIn.starY);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${gs.save?.stars ?? 0}`, scoreIn.starsTextX, scoreIn.starsTextY);

    ctx.fillStyle = '#caf0f8';
    const stageLabel =
      gs.mode === 'endless'
        ? `ENDLESS WAVE ${gs.endlessWave}`
        : gs.mode === 'boss_rush'
        ? `BOSS RUSH ${gs.stageIndex + 1}/5`
        : `STAGE ${gs.stageIndex + 1}/5`;
    ctx.fillText(`${stageLabel}${gs.muted ? ' [MUTE]' : ''}`, scoreIn.stageX, scoreIn.stageY);

    ctx.restore();
  }

  // 4. Dynamic SNK Combo & Style Rank Meter (with pop bounce, rank frame & segmented glowing timer)
  if (gs.combo >= 2 && gs.comboTimer > 0) {
    const rk = getComboRank(gs.combo);
    const pop = Math.max(0, Math.min(1, Number(gs.comboPop) || 0));
    const popScale = 1 + pop * COMBO_POP_SCALE_DELTA;
    const box = HUD_RECTS.comboBox;
    const comboIn = HUD_INNER_LAYOUT.comboBox;
    const cx = box.x + box.w * 0.5;
    const cy = box.y + box.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy - Math.round(pop * COMBO_POP_OFFSET_Y));
    ctx.scale(popScale, popScale);
    ctx.translate(-cx, -cy);

    pxRect(ctx, box.x, box.y, box.w, box.h, 'rgba(20, 12, 34, 0.92)');
    pxRect(ctx, box.x, box.y, box.w, 1, rk.col);
    pxRect(ctx, box.x, box.y + box.h - 1, box.w, 1, rk.col);
    pxRect(ctx, box.x, box.y, 3, box.h, rk.col);
    pxRect(ctx, box.x + box.w - 1, box.y, 1, box.h, rk.col);

    const badgeW = rk.grade.length >= 3 ? 28 : rk.grade.length === 2 ? 22 : 16;
    const badgeX = box.x + box.w - badgeW - comboIn.badgeOffsetRight;
    pxRect(ctx, badgeX, comboIn.badgeY, badgeW, comboIn.badgeH, rk.col);
    ctx.fillStyle = '#140f1d';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(rk.grade, badgeX + badgeW / 2, comboIn.badgeTextY);
    ctx.textAlign = 'left';

    ctx.fillStyle = pop > 0.35 ? '#ffffff' : rk.col;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(`${gs.combo} HIT`, comboIn.hitsX, comboIn.hitsY);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7px monospace';
    ctx.fillText(rk.word, comboIn.wordX, comboIn.wordY);

    const segCount = comboIn.segCount;
    const ratio = Math.max(0, Math.min(1, gs.comboTimer / 3.8));
    const litSegs = Math.ceil(ratio * segCount);
    const lowTimer = gs.comboTimer < 1.0 && Math.floor(time * 16) % 2 === 0;
    for (let s = 0; s < segCount; s++) {
      const segX = comboIn.segStartX + s * comboIn.segStepX;
      pxRect(ctx, segX, comboIn.segY, comboIn.segW, comboIn.segH, '#100c1c');
      if (s < litSegs) {
        const isHead = s === litSegs - 1;
        const segCol = lowTimer ? '#ef233c' : isHead ? '#ffffff' : rk.col;
        pxRect(ctx, segX, comboIn.segY, comboIn.segW, comboIn.segH, segCol);
      }
    }

    ctx.restore();
  }

  // 5. Colossal Boss HP Bar!
  const bossBarActive = Boolean(
    gs.bossRef &&
      gs.bossRef.hp > 0 &&
      gs.state === 'playing' &&
      !(gs.bossIntro && gs.bossIntro.timer > 0)
  );
  if (bossBarActive) {
    const bossIn = HUD_INNER_LAYOUT.bossHpBar;
    pxRect(ctx, bossIn.barX, bossIn.barY, bossIn.barW, bossIn.barH, 'rgba(16, 0, 43, 0.92)');
    const bRatio = Math.max(0, gs.bossRef.hp / Math.max(1, gs.bossRef.maxHp));
    const barCol = bRatio < 0.35 ? '#ffbe0b' : '#f72585';
    pxRect(
      ctx,
      bossIn.barX + bossIn.fillPadX,
      bossIn.barY + bossIn.fillPadY,
      Math.round((bossIn.barW - bossIn.fillPadX * 2) * bRatio),
      bossIn.barH - bossIn.fillPadY * 2,
      barCol
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(gs.bossTitle || 'GIANT ALIEN OVERLORD', bossIn.titleX, bossIn.titleY);
    ctx.textAlign = 'left';

    if (Array.isArray(gs.bossRef.parts) && gs.bossRef.parts.length > 0) {
      gs.bossRef.parts.forEach((pt, idx) => {
        const pipX = bossIn.pipStartX + idx * bossIn.pipStepX;
        pxRect(ctx, pipX, bossIn.pipY, bossIn.pipW, bossIn.pipH, '#140f1d');
        pxRect(
          ctx,
          pipX + 1,
          bossIn.pipY + 1,
          bossIn.pipW - 2,
          bossIn.pipH - 2,
          pt.broken ? '#495057' : '#00f5d4'
        );
      });
    }
  }

  // 6. Stage / Wave Warning Banner
  if (gs.bannerTimer > 0 && gs.state === 'playing' && !(gs.bossIntro && gs.bossIntro.timer > 0)) {
    const ban = HUD_RECTS.stageBanner;
    const banIn = HUD_INNER_LAYOUT.stageBanner;
    const textCol = getStageBannerTextColor(gs.bannerTimer, gs.bannerMaxTimer);
    pxRect(ctx, ban.x, ban.y, ban.w, ban.h, 'rgba(0, 0, 0, 0.82)');
    pxRect(ctx, ban.x, ban.y, ban.w, banIn.borderH, '#e63946');
    pxRect(ctx, ban.x, ban.y + ban.h - banIn.borderH, ban.w, banIn.borderH, '#e63946');
    ctx.fillStyle = textCol;
    ctx.font = 'bold 11px "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(gs.bannerText, banIn.textX, banIn.textY);
    ctx.textAlign = 'left';
  }

  // 7. Cinematic Letterbox Bars & Comic-Slash Boss Intro Banner!
  drawLetterboxBars(ctx, gs);
  drawBossIntroBanner(ctx, gs);

  // 8. Live Achievement Unlock / FX Preset / Perf HUD Toast
  if (gs.state === 'playing') {
    drawToast(ctx, gs);
  }

  // 9. [F3] Optional Performance & FX Telemetry Pill
  drawPerfPill(ctx, gs, bossBarActive, lb);

  if (gs.attractMode) {
    drawAttractOverlay(ctx, gs);
  }
}

export function drawAttractOverlay(ctx, gs) {
  const time = gs.time || 0;
  const pillFlash = Math.floor(time * 4) % 2 === 0;
  const startFlash = Math.floor(time * 3.5) % 2 === 0;

  const demo = HUD_RECTS.attractDemoBanner;
  const pillAccent = pillFlash ? '#ffd166' : '#72efdd';

  pxRect(ctx, demo.x, demo.y, demo.w, demo.h, 'rgba(12, 8, 24, 0.90)');
  pxRect(ctx, demo.x, demo.y, demo.w, 1, pillAccent);
  pxRect(ctx, demo.x, demo.y + demo.h - 1, demo.w, 1, pillAccent);
  pxRect(ctx, demo.x + 6, demo.y + 4, 4, 4, pillFlash ? '#ff0054' : '#ffbe0b');
  pxRect(ctx, demo.x + demo.w - 10, demo.y + 4, 4, 4, pillFlash ? '#ff0054' : '#ffbe0b');

  ctx.textAlign = 'center';
  ctx.fillStyle = pillAccent;
  ctx.font = 'bold 8px monospace';
  ctx.fillText('DEMO PLAY — AI SHOWCASE', demo.x + demo.w / 2, demo.y + 9);

  const bossBarActive =
    gs.bossRef &&
    gs.bossRef.hp > 0 &&
    gs.state === 'playing' &&
    !(gs.bossIntro && gs.bossIntro.timer > 0);
  const letterboxActive = (Number(gs.letterbox) || 0) > 0.1;
  const compactBottom = bossBarActive || letterboxActive;

  const pressKey = getAttractPressKeyBannerRect(compactBottom);
  const borderCol = startFlash ? '#ffd166' : '#a3e635';

  pxRect(ctx, pressKey.x, pressKey.y, pressKey.w, pressKey.h, 'rgba(12, 8, 24, 0.88)');
  pxRect(ctx, pressKey.x, pressKey.y, pressKey.w, 2, borderCol);
  pxRect(ctx, pressKey.x, pressKey.y + pressKey.h - 2, pressKey.w, 2, '#a3e635');
  pxRect(ctx, pressKey.x, pressKey.y, 3, pressKey.h, '#ff0054');
  pxRect(ctx, pressKey.x + pressKey.w - 3, pressKey.y, 3, pressKey.h, '#ff0054');

  const pressCenterX = pressKey.x + pressKey.w / 2;
  ctx.fillStyle = '#140f1d';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('PRESS ANY KEY TO START', pressCenterX + 1, pressKey.y + 13);
  ctx.fillStyle = startFlash ? '#ffd166' : '#ffffff';
  ctx.fillText('PRESS ANY KEY TO START', pressCenterX, pressKey.y + 12);

  if (!compactBottom) {
    ctx.fillStyle = '#72efdd';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('CLICK OR PRESS ANY KEY FOR TITLE MENU', pressCenterX, pressKey.y + 20);
  }
  ctx.textAlign = 'left';
}

function drawLetterboxBars(ctx, gs) {
  const lb = Number(gs.letterbox) || 0;
  if (lb <= 0.01) return;
  const { barH, top, bottom } = getLetterboxRects(lb);
  if (barH <= 0) return;

  const accent = gs.bossIntro?.accentColor || '#ffbe0b';
  pxRect(ctx, top.x, top.y, top.w, top.h, '#080610');
  pxRect(ctx, top.x, top.y + top.h - 1, top.w, 1, accent);
  pxRect(ctx, bottom.x, bottom.y, bottom.w, bottom.h, '#080610');
  pxRect(ctx, bottom.x, bottom.y, bottom.w, 1, accent);
}

function drawBossIntroBanner(ctx, gs) {
  const intro = gs.bossIntro;
  if (!intro || intro.timer <= 0 || gs.state !== 'playing') return;

  const maxT = Math.max(0.1, intro.maxTimer || 2.0);
  const elapsed = maxT - intro.timer;
  const enterT = Math.min(1, elapsed / 0.24);
  const exitT = intro.timer < 0.26 ? Math.max(0, intro.timer / 0.26) : 1;
  const enterEase = 1 - Math.pow(1 - enterT, 3);
  const exitEase = Math.pow(exitT, 2);
  const slideShift = (1 - enterEase) * -W + (1 - exitEase) * W;

  const accent = intro.accentColor || '#f72585';
  const introBox = HUD_RECTS.bossIntroBanner;
  const introIn = HUD_INNER_LAYOUT.bossIntroBanner;
  const yTop = introIn.yTop;
  const yBot = introIn.yBot;
  const skew = introIn.skew;
  const ox = introIn.overscanX;

  ctx.save();
  ctx.translate(Math.round(slideShift), 0);

  // Bold diagonal comic-slash backdrop
  ctx.fillStyle = 'rgba(12, 8, 24, 0.94)';
  ctx.beginPath();
  ctx.moveTo(-ox, yTop);
  ctx.lineTo(W + ox, yTop - 10);
  ctx.lineTo(W + ox - skew, yBot - 8);
  ctx.lineTo(-ox - skew, yBot);
  if (typeof ctx.closePath === 'function') ctx.closePath();
  ctx.fill();

  // Animated comic speedlines across the banner
  for (let i = 0; i < 9; i++) {
    const lx = ((gs.time * 460 + i * 79) % (W + 120)) - 90;
    const ly = yTop + 12 + (i * 11) % 80;
    const lw = 38 + (i % 3) * 26;
    pxRect(ctx, lx, ly, lw, 2, i % 2 === 0 ? 'rgba(255,255,255,0.22)' : accent);
  }

  // Crisp top & bottom diagonal slash borders
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-ox, yTop);
  ctx.lineTo(W + ox, yTop - 10);
  ctx.stroke();

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-ox, yBot);
  ctx.lineTo(W + ox, yBot - 10);
  ctx.stroke();

  // Animated Boss Portrait frame on right side of comic slash
  const frameX = introIn.frameX;
  const frameY = introIn.frameY;
  ctx.fillStyle = 'rgba(24, 16, 46, 0.96)';
  ctx.beginPath();
  ctx.moveTo(frameX + 18, frameY);
  ctx.lineTo(frameX + introIn.frameW, frameY);
  ctx.lineTo(frameX + introIn.frameW - 16, frameY + introIn.frameH);
  ctx.lineTo(frameX + 2, frameY + introIn.frameH);
  if (typeof ctx.closePath === 'function') ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();

  const portraitScale = intro.bossType === 'boss_emperor' ? 0.72 : 0.76;
  const portraitY =
    intro.bossType === 'boss_leviathan' ? introIn.portraitYLeviathan : introIn.portraitYDefault;
  ctx.save();
  if (typeof ctx.clip === 'function') {
    ctx.clip();
  }
  ctx.translate(introIn.portraitX, portraitY);
  ctx.scale(portraitScale, portraitScale);
  drawEnemy(
    ctx,
    {
      type: intro.bossType,
      x: 0,
      y: 0,
      w: 96,
      h: 72,
      hp: 100,
      maxHp: 100,
      facing: -1,
      hitFlash: elapsed < 0.14 ? 0.1 : 0,
      poisonTimer: 0,
      freezeTimer: 0,
      seed: 1.5,
      parts: null
    },
    gs.time
  );
  ctx.restore();

  // Comic warning strip & bold codename typography
  const warnFlash = Math.floor(gs.time * 18) % 2 === 0;
  pxRect(ctx, introIn.warnX, yTop + introIn.warnOffsetY, introIn.warnW, introIn.warnH, warnFlash ? '#e63946' : '#ffd166');
  ctx.fillStyle = warnFlash ? '#ffffff' : '#140f1d';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('/// WARNING!! GIANT BOSS APPROACHING ///', introIn.warnTextX, yTop + introIn.warnTextOffsetY);

  ctx.font = 'bold 16px "Noto Sans SC", monospace';
  ctx.fillStyle = '#140f1d';
  ctx.fillText(intro.name || 'ALIEN OVERLORD', introIn.titleX + 2, yTop + introIn.titleOffsetY + 2);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(intro.name || 'ALIEN OVERLORD', introIn.titleX, yTop + introIn.titleOffsetY);

  pxRect(ctx, introIn.subX, yTop + introIn.subOffsetY, introIn.subW, introIn.subH, 'rgba(0, 0, 0, 0.55)');
  pxRect(ctx, introIn.subX, yTop + introIn.subOffsetY, 4, introIn.subH, accent);
  ctx.fillStyle = '#caf0f8';
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  ctx.fillText(intro.subtitle || 'PENANG SECTOR THREAT', introIn.subTextX, yTop + introIn.subTextOffsetY);

  const partCount = Array.isArray(gs.bossRef?.parts) ? gs.bossRef.parts.length : 0;
  if (partCount > 0) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`BREAKABLE SUB-PARTS: ${partCount}  |  TARGET WEAKPOINTS!`, introIn.partsX, yTop + introIn.partsOffsetY);
  }

  if (elapsed < 0.14) {
    const flashPeak = gs.reduceFlashing ? 0.24 : 0.48;
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - elapsed / 0.14) * flashPeak})`;
    ctx.fillRect(introBox.x, introBox.y, introBox.w, introBox.h);
  }

  ctx.restore();
}

function drawToast(ctx, gs) {
  if (!(gs.toastTimer > 0 && gs.toastText)) return;
  const toastBox = getToastRect(gs.toastText);
  if (gs.toastText.startsWith('FX:') || gs.toastText.startsWith('PERF HUD:')) {
    pxRect(ctx, toastBox.x, toastBox.y, toastBox.w, toastBox.h, 'rgba(16, 12, 28, 0.94)');
    pxRect(ctx, toastBox.x, toastBox.y, toastBox.w, 2, '#72efdd');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(gs.toastText, toastBox.x + toastBox.w / 2, toastBox.y + 12);
    ctx.textAlign = 'left';
    return;
  }
  pxRect(ctx, toastBox.x, toastBox.y, toastBox.w, toastBox.h, 'rgba(22, 42, 28, 0.95)');
  pxRect(ctx, toastBox.x, toastBox.y, toastBox.w, 2, '#ffd166');
  drawPixelTrophy(ctx, toastBox.x + 10, toastBox.y + 6, true);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 8px "Noto Sans SC", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`勋章解锁: ${gs.toastText} (+1 星章)`, toastBox.x + toastBox.w / 2 + 6, toastBox.y + 14);
  ctx.textAlign = 'left';
}

export function drawOverlay(ctx, gs) {
  if (gs.state === 'title') drawTitleScreen(ctx, gs);
  else if (gs.state === 'select') drawHeroSelectScreen(ctx, gs);
  else if (gs.state === 'map_intro') drawMapIntroScreen(ctx, gs);
  else if (gs.state === 'stage_clear') drawStageClearScreen(ctx, gs);
  else if (gs.state === 'shop') drawKopitiamShopScreen(ctx, gs);
  else if (gs.state === 'upgrades') drawUpgradesScreen(ctx, gs);
  else if (gs.state === 'codex') drawCodexScreen(ctx, gs);
  else if (gs.state === 'paused') drawPauseOverlay(ctx, gs);
  else if (gs.state === 'victory') drawVictoryScreen(ctx, gs);
  else if (gs.state === 'gameover') drawGameOverScreen(ctx, gs);
  drawToast(ctx, gs);
}

function drawTitleScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 8, 20, 0.62)');
  pxRect(ctx, 36, 18, 440, 252, 'rgba(20, 15, 34, 0.94)');
  pxRect(ctx, 36, 18, 440, 3, '#ffd166');
  pxRect(ctx, 36, 267, 440, 3, '#a3e635');

  drawDurianBall(ctx, 74, 58, DURIAN_VARIETIES.musang, gs.time * 2.2, true);
  drawDurianBall(ctx, 438, 58, DURIAN_VARIETIES.blackthorn, -gs.time * 2.2, true);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('NEO-PENANG 32-BIT ARCADE · v2.0 FRONTIER SHOWCASE EDITION', W / 2, 35);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 23px "Noto Sans SC", monospace';
  ctx.fillText('榴莲弹头：保卫槟城', W / 2, 62);

  ctx.fillStyle = '#ff9f1c';
  ctx.font = 'bold 8px "Noto Sans SC", monospace';
  const medalCount = Object.keys(gs.save.achievements || {}).length;
  ctx.fillText(
    `5 MISSIONS · 3 HEROES · SLUG VEHICLES · ROGUELITE  |  星章:${gs.save.stars}  勋章:${medalCount}/${ACHIEVEMENTS.length}`,
    W / 2,
    78
  );

  const items = [
    { label: '战役大反攻 · PENANG 5-MISSION CAMPAIGN', sub: '乔治市 -> 极乐寺 -> 峇六拜硅谷 -> 老渡轮 -> 浮罗山背母巢' },
    { label: '汕头街夜市无尽肉鸽 · ENDLESS SURVIVAL', sub: '无限波次外星狂潮 + 每3波阿伯军火茶室三选一词条构筑!' },
    { label: '槟城五大魔王连战 · 5-BOSS RUSH', sub: '连续讨伐五大巨型外星关底魔王，挑战极速 S 级传说!' },
    { label: `阿伯茶室永久天赋树 · KOPITIAM UPGRADES (星章:${gs.save.stars})`, sub: '消耗金榴莲星章永久强化全角色血量、弹药库与续命币!' },
    { label: `槟城风物图鉴与勋章 · CODEX & MEDALS (${medalCount}/${ACHIEVEMENTS.length})`, sub: '查阅 6 款名种榴莲、街头载具、槟城地标与荣誉成就!' }
  ];

  items.forEach((it, idx) => {
    const sel = gs.menuIndex === idx;
    const ry = 90 + idx * 31;
    pxRect(ctx, 58, ry, 396, 27, sel ? 'rgba(234, 179, 8, 0.25)' : 'rgba(36, 28, 56, 0.85)');
    pxRect(ctx, 58, ry, 4, 27, sel ? '#ffd166' : '#4a4e69');
    ctx.textAlign = 'left';
    ctx.fillStyle = sel ? '#ffd166' : '#f8f0d8';
    ctx.font = 'bold 10px "Noto Sans SC", monospace';
    ctx.fillText(`${sel ? '> ' : '  '}${it.label}`, 68, ry + 12);
    ctx.fillStyle = sel ? '#bef264' : '#9ca3af';
    ctx.font = '8px "Noto Sans SC", monospace';
    ctx.fillText(it.sub, 80, ry + 23);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = Math.floor(gs.time * 4) % 2 === 0 ? '#a3e635' : '#ffd166';
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  ctx.fillText('[W/S 或 鼠标] 选择模式   [J / Space / 左键] 确认进入   [M] 音乐开关', W / 2, 259);
  ctx.textAlign = 'left';
}

function drawHeroSelectScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 8, 20, 0.78)');
  pxRect(ctx, 24, 16, 464, 256, 'rgba(20, 15, 36, 0.96)');
  pxRect(ctx, 24, 16, 464, 3, '#ffd166');

  ctx.textAlign = 'center';
  const modeTitle =
    gs.mode === 'endless'
      ? '夜市无尽肉鸽 · 出战准备'
      : gs.mode === 'boss_rush'
      ? '五大魔王连战 · 出战准备'
      : '槟城五大战役 · 选择英雄与难度';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px "Noto Sans SC", monospace';
  ctx.fillText(modeTitle, W / 2, 36);

  HEROES.forEach((h, idx) => {
    const sel = gs.selectedHeroIdx === idx;
    const cx0 = 38 + idx * 148;
    const cy0 = 46;
    pxRect(ctx, cx0, cy0, 140, 134, sel ? 'rgba(82, 183, 136, 0.22)' : 'rgba(34, 28, 52, 0.9)');
    pxRect(ctx, cx0, cy0, 140, 2, sel ? '#ffd166' : '#4a4e69');
    if (sel) {
      pxRect(ctx, cx0, cy0 + 132, 140, 2, '#a3e635');
    }

    drawHero(
      ctx,
      {
        x: cx0 + 70,
        y: cy0 + 64,
        vx: sel ? 40 : 0,
        onGround: true,
        facing: 1,
        heroId: h.id,
        isPreview: true,
        invuln: 0,
        overheatTimer: 0,
        eatAnim: 0,
        shield: 0
      },
      gs.time,
      sel && Math.floor(gs.time * 2) % 2 === 0
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = sel ? '#ffd166' : '#e9ecef';
    ctx.font = 'bold 9px "Noto Sans SC", monospace';
    ctx.fillText(h.name, cx0 + 70, cy0 + 80);

    ctx.fillStyle = '#a3e635';
    ctx.font = '8px "Noto Sans SC", monospace';
    ctx.fillText(h.title, cx0 + 70, cy0 + 92);

    ctx.fillStyle = '#caf0f8';
    ctx.font = '7px "Noto Sans SC", monospace';
    ctx.fillText(`HP:${h.hp}  移速:${h.speed}  跳:${h.maxJumps}段`, cx0 + 70, cy0 + 105);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`副武[U]: ${h.subName}`, cx0 + 70, cy0 + 117);
  });

  const curHero = HEROES[gs.selectedHeroIdx] || HEROES[0];
  pxRect(ctx, 38, 186, 436, 22, 'rgba(12, 10, 22, 0.85)');
  ctx.fillStyle = '#f8f0d8';
  ctx.font = '8px "Noto Sans SC", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(curHero.desc, W / 2, 200);

  const diff = DIFFICULTIES[gs.difficultyIdx] || DIFFICULTIES[1];
  pxRect(ctx, 38, 214, 210, 28, 'rgba(36, 28, 56, 0.92)');
  ctx.fillStyle = diff.color;
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  ctx.fillText(`[W/S] 难度: ${diff.name}`, 143, 226);
  ctx.fillStyle = '#ced4da';
  ctx.font = '7px "Noto Sans SC", monospace';
  ctx.fillText(`奖励倍率 x${diff.rewardMult.toFixed(2)}`, 143, 237);

  pxRect(ctx, 256, 214, 218, 28, 'rgba(36, 28, 56, 0.92)');
  ctx.fillStyle = gs.coopEnabled ? '#72efdd' : '#ffd166';
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  const stagePickStr = gs.mode === 'campaign' ? ` | [Q/E] 第${gs.startStageIdx + 1}关` : '';
  ctx.fillText(
    `[C] 模式: ${gs.coopEnabled ? '2P 双人同屏!' : '1P 单人闯关'}${stagePickStr}`,
    365,
    226
  );
  ctx.fillStyle = '#ced4da';
  ctx.font = '7px "Noto Sans SC", monospace';
  ctx.fillText(
    gs.coopEnabled ? '2P: 方向键 · 键1锤/2跳/3副 · 4-9或+/-切榴莲' : '按 [C] 可开启双人同屏合作!',
    365,
    237
  );

  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 10px "Noto Sans SC", monospace';
  ctx.fillText('[A/D] 选英雄   [J / Space / 点击出击] 立即开战!!   [ESC] 返回标题', W / 2, 260);
  ctx.textAlign = 'left';
}

function drawMapIntroScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, '#0d1b2a');
  ctx.strokeStyle = 'rgba(72, 202, 228, 0.14)';
  for (let x = 0; x < W; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Sculpted Pulau Pinang Island (Turtle-shaped heritage island!) + Mainland Butterworth
  pxRect(ctx, 212, 82, 144, 134, '#1b4332');
  pxRect(ctx, 228, 70, 118, 152, '#2d6a4f');
  pxRect(ctx, 346, 98, 26, 36, '#2d6a4f');  // George Town eastern cape!
  pxRect(ctx, 256, 92, 74, 96, '#40916c');  // Central Penang Hill & Balik Pulau ridge!
  pxRect(ctx, 404, 58, 88, 178, '#2d6a4f'); // Seberang Perai / Butterworth Mainland!

  // Penang First & Second Bridges!
  pxRect(ctx, 364, 144, 42, 4, '#ffd166');
  pxRect(ctx, 346, 202, 60, 3, '#adb5bd');

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= gs.stageIndex && i < CAMPAIGN_STAGES.length; i++) {
    const pt = CAMPAIGN_STAGES[i].mapPin;
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  const shortNames = ['M1 乔治市', 'M2 极乐寺', 'M3 峇六拜', 'M4 北海港', 'M5 浮罗山背'];
  CAMPAIGN_STAGES.forEach((st, idx) => {
    const active = idx === gs.stageIndex;
    const done = idx < gs.stageIndex;
    const col = active ? '#ff0054' : done ? '#a3e635' : '#adb5bd';
    pxRect(ctx, st.mapPin.x - 5, st.mapPin.y - 5, 10, 10, '#140f1d');
    pxRect(ctx, st.mapPin.x - 4, st.mapPin.y - 4, 8, 8, col);
    if (active && Math.floor(gs.time * 8) % 2 === 0) {
      ctx.strokeStyle = '#ffd166';
      ctx.strokeRect(st.mapPin.x - 9, st.mapPin.y - 9, 18, 18);
    }
    ctx.fillStyle = active ? '#ffd166' : '#e0fbfc';
    ctx.font = 'bold 8px "Noto Sans SC", monospace';
    ctx.fillText(shortNames[idx], st.mapPin.x - 18, st.mapPin.y - 10);
  });

  const cur = CAMPAIGN_STAGES[gs.stageIndex] || CAMPAIGN_STAGES[0];
  pxRect(ctx, 20, 16, 472, 42, 'rgba(16, 12, 28, 0.92)');
  pxRect(ctx, 20, 16, 472, 2, '#ffd166');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px "Noto Sans SC", monospace';
  ctx.fillText(`${cur.code}: ${cur.name}`, W / 2, 35);
  ctx.fillStyle = '#72efdd';
  ctx.font = 'bold 9px monospace';
  ctx.fillText(cur.sub, W / 2, 50);

  pxRect(ctx, 56, 242, 400, 30, 'rgba(16, 12, 28, 0.92)');
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 10px "Noto Sans SC", monospace';
  ctx.fillText(`首领目标: ${cur.bossTitle}  |  按任意键空降开战!`, W / 2, 261);
  ctx.textAlign = 'left';
}

function drawStageClearScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 14, 24, 0.80)');
  pxRect(ctx, 52, 26, 408, 234, 'rgba(20, 32, 28, 0.96)');
  pxRect(ctx, 52, 26, 408, 3, '#ffd166');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px "Noto Sans SC", monospace';
  ctx.fillText(`MISSION ${gs.stageIndex + 1} COMPLETE!!`, W / 2, 54);

  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 10px "Noto Sans SC", monospace';
  ctx.fillText('战俘阿伯清点结算 · PENANG UNCLE RESCUE TALLY', W / 2, 74);

  const rescued = gs.stagePowsRescued || 0;
  const startX = W / 2 - Math.max(0, (rescued - 1) * 16);
  for (let i = 0; i < Math.min(8, rescued); i++) {
    drawPOWUncle(ctx, { x: startX + i * 32, y: 124, state: 'salute' }, gs.time + i * 0.3);
  }
  if (rescued === 0) {
    ctx.fillStyle = '#adb5bd';
    ctx.fillText('(本关未解救阿伯 — 下关记得挥锤砍绳子!)', W / 2, 112);
  }

  const powBonus = rescued * 1000;
  const comboBonus = gs.maxStageCombo * 120;
  const rank =
    rescued >= 4 && gs.maxStageCombo >= 15
      ? 'S'
      : rescued >= 3 || gs.maxStageCombo >= 10
      ? 'A'
      : 'B';

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px "Noto Sans SC", monospace';
  ctx.fillText(`解救阿伯奖励: ${rescued} 人 x 1000 = +${powBonus} PTS`, W / 2, 152);
  ctx.fillText(`最高连击奖励: ${gs.maxStageCombo} HIT = +${comboBonus} PTS`, W / 2, 170);
  ctx.fillStyle = '#a3e635';
  ctx.fillText(`通关赏金: +${gs.lastClearCoins || 45} RM   金榴莲星章: +${gs.lastClearStars || 2}`, W / 2, 190);

  ctx.fillStyle = '#ffbe0b';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`MISSION RANK: [ ${rank} ]`, W / 2, 218);

  ctx.fillStyle = Math.floor(gs.time * 4) % 2 === 0 ? '#ffd166' : '#ffffff';
  ctx.font = 'bold 10px "Noto Sans SC", monospace';
  ctx.fillText('>>> 按 [J / Space / 左键] 前往汕头街阿伯军火茶室整备! <<<', W / 2, 246);
  ctx.textAlign = 'left';
}

function drawKopitiamShopScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(12, 8, 22, 0.88)');
  pxRect(ctx, 18, 12, 476, 264, 'rgba(26, 18, 38, 0.97)');
  pxRect(ctx, 18, 12, 476, 3, '#ffd166');

  drawUncleShopkeeper(ctx, 56, 86, gs.time);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px "Noto Sans SC", monospace';
  ctx.fillText('阿伯茶室军火铺 · UNCLE LIM KOPITIAM ARMORY', 96, 32);

  const activeSynergies = getActiveSynergies(gs.runPerks || []);
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  ctx.fillText(
    `钱包余额: RM ${gs.coins}  |  HP: ${Math.ceil(gs.hero.hp)}/${gs.hero.maxHp}  |  秘传词条: ${gs.runPerks.length}  |  组合神技: ${activeSynergies.length}`,
    96,
    46
  );

  if (activeSynergies.length > 0) {
    let pillX = 96;
    const pillY = 51;
    for (const syn of activeSynergies) {
      const label = `* ${syn.name}`;
      const pillW = Math.max(58, label.length * 5 + 10);
      if (pillX + pillW > 486) break;
      pxRect(ctx, pillX, pillY, pillW, 12, '#140f1d');
      pxRect(ctx, pillX, pillY, pillW, 1, syn.color);
      pxRect(ctx, pillX, pillY, 2, 12, syn.color);
      ctx.fillStyle = syn.color;
      ctx.font = 'bold 7px monospace';
      ctx.fillText(label, pillX + 5, pillY + 9);
      pillX += pillW + 5;
    }
  } else {
    pxRect(ctx, 96, 51, 146, 12, 'rgba(20, 15, 34, 0.9)');
    ctx.fillStyle = '#8d99ae';
    ctx.font = 'bold 7px "Noto Sans SC", monospace';
    ctx.fillText('SYNERGY: 集齐配套词条解锁组合技', 100, 60);
  }

  if (gs.perkDraftChoices && gs.perkDraftChoices.length > 0) {
    ctx.fillStyle = '#ffbe0b';
    ctx.font = 'bold 9px "Noto Sans SC", monospace';
    ctx.fillText('阿伯免费请客！请先从下列 3 项【南洋秘传词条】选 1 项 ([A/D]选, [J/点击]领):', 96, 75);

    gs.perkDraftChoices.forEach((pk, idx) => {
      const sel = gs.shopIndex === idx;
      const cx0 = 28 + idx * 154;
      const cy0 = 84;
      const synergyPlans = getPerkSynergyPlans(pk.id, gs.runPerks || []).slice(0, 2);
      const primaryPlan = synergyPlans[0] || null;
      const primarySyn = primaryPlan ? primaryPlan.synergy : null;
      pxRect(
        ctx,
        cx0,
        cy0,
        146,
        172,
        sel ? 'rgba(163, 230, 53, 0.22)' : primarySyn ? 'rgba(52, 26, 72, 0.95)' : 'rgba(38, 30, 58, 0.95)'
      );
      pxRect(ctx, cx0, cy0, 146, 3, sel ? '#ffd166' : primarySyn ? primarySyn.color : pk.color);
      if (primarySyn) {
        ctx.strokeStyle = primarySyn.color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx0 + 1, cy0 + 1, 144, 170);
      }

      const vObj = DURIAN_VARIETIES[pk.durianIcon || 'musang'] || DURIAN_VARIETIES.musang;
      drawDurianBall(ctx, cx0 + 52, cy0 + 28, vObj, gs.time * 2.5 + idx, false);
      pxRect(ctx, cx0 + 70, cy0 + 19, 48, 16, '#140f1d');
      ctx.textAlign = 'center';
      ctx.fillStyle = pk.color;
      ctx.font = 'bold 9px monospace';
      ctx.fillText(pk.badge || 'PERK', cx0 + 94, cy0 + 30);

      ctx.fillStyle = sel ? '#ffd166' : '#ffffff';
      ctx.font = 'bold 10px "Noto Sans SC", monospace';
      ctx.fillText(`[${idx + 1}] ${pk.name}`, cx0 + 73, cy0 + 58);

      ctx.fillStyle = '#e9ecef';
      ctx.font = '8px "Noto Sans SC", monospace';
      const txt = pk.desc;
      ctx.fillText(txt.slice(0, 15), cx0 + 73, cy0 + 78);
      if (txt.length > 15) ctx.fillText(txt.slice(15, 30), cx0 + 73, cy0 + 91);
      if (txt.length > 30) ctx.fillText(txt.slice(30, 46), cx0 + 73, cy0 + 104);

      if (synergyPlans.length > 0) {
        const boxH = synergyPlans.length > 1 ? 40 : 32;
        const boxY = cy0 + (synergyPlans.length > 1 ? 108 : 114);
        pxRect(ctx, cx0 + 6, boxY, 134, boxH, 'rgba(14, 10, 26, 0.96)');
        pxRect(ctx, cx0 + 6, boxY, 134, 2, primarySyn.color);
        pxRect(ctx, cx0 + 6, boxY, 2, boxH, primarySyn.color);
        synergyPlans.forEach((plan, planIdx) => {
          const syn = plan.synergy;
          const partnerDef = RUN_PERKS.find((p) => p.id === plan.partnerId);
          const partnerName = partnerDef ? partnerDef.name : plan.partnerId;
          const stacked = synergyPlans.length > 1;
          const rowY = boxY + (stacked ? 11 + planIdx * 16 : 12);
          if (plan.ready) {
            const flashSyn = Math.floor(gs.time * 6) % 2 === 0;
            ctx.fillStyle = flashSyn ? '#ffd166' : syn.color;
            ctx.font = 'bold 8px monospace';
            ctx.fillText(`SYNERGY: ${syn.name}`, cx0 + 73, rowY);
            if (!stacked) {
              ctx.fillStyle = '#bef264';
              ctx.font = 'bold 7px "Noto Sans SC", monospace';
              ctx.fillText(`+ ${partnerName}`, cx0 + 73, rowY + 13);
            }
          } else if (!stacked) {
            ctx.fillStyle = syn.color;
            ctx.font = 'bold 7px monospace';
            ctx.fillText(`NEXT: ${syn.name}`, cx0 + 73, rowY);
            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 7px "Noto Sans SC", monospace';
            ctx.fillText(`未来还需 ${partnerName}`, cx0 + 73, rowY + 12);
          } else {
            ctx.fillStyle = syn.color;
            ctx.font = 'bold 7px monospace';
            ctx.fillText(`NEXT: ${syn.name}`, cx0 + 73, rowY);
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 6px "Noto Sans SC", monospace';
            ctx.fillText(`需 ${partnerName}`, cx0 + 73, rowY + 8);
          }
        });
      }

      ctx.fillStyle = sel ? '#a3e635' : '#8d99ae';
      ctx.font = 'bold 9px "Noto Sans SC", monospace';
      ctx.fillText(sel ? '> 点击或按J免费习得!' : '免费三选一', cx0 + 73, cy0 + 161);
    });
    ctx.textAlign = 'left';
    return;
  }

  ctx.fillStyle = '#caf0f8';
  ctx.font = '9px "Noto Sans SC", monospace';
  ctx.fillText('选购补给与下关空投载具 ([W/S] 选商品, [J/左键] 购买, [Space/N] 出发下一战!):', 96, 73);

  SHOP_ITEMS.forEach((it, idx) => {
    const sel = gs.shopIndex === idx;
    const ry = 80 + idx * 27;
    const canAfford = gs.coins >= it.cost;
    pxRect(ctx, 28, ry, 456, 24, sel ? 'rgba(255, 209, 102, 0.22)' : 'rgba(36, 28, 54, 0.9)');
    pxRect(ctx, 28, ry, 4, 24, sel ? '#ffd166' : it.color);

    ctx.fillStyle = sel ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 9px "Noto Sans SC", monospace';
    ctx.fillText(`${sel ? '> ' : '  '}${it.name}`, 38, ry + 10);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '8px "Noto Sans SC", monospace';
    ctx.fillText(it.desc, 48, ry + 20);

    ctx.textAlign = 'right';
    ctx.fillStyle = canAfford ? '#a3e635' : '#ef233c';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`RM ${it.cost}`, 476, ry + 15);
    ctx.textAlign = 'left';
  });

  const goSel = gs.shopIndex === SHOP_ITEMS.length;
  pxRect(ctx, 136, 244, 240, 24, goSel ? '#a3e635' : '#2d6a4f');
  ctx.textAlign = 'center';
  ctx.fillStyle = goSel ? '#140f1d' : '#ffffff';
  ctx.font = 'bold 11px "Noto Sans SC", monospace';
  ctx.fillText('>>> [Space / N] 整备完毕！杀向下一战!! >>>', W / 2, 260);
  ctx.textAlign = 'left';
}

function drawUpgradesScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 8, 20, 0.88)');
  pxRect(ctx, 24, 16, 464, 256, 'rgba(22, 16, 38, 0.97)');
  pxRect(ctx, 24, 16, 464, 3, '#ffd166');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px "Noto Sans SC", monospace';
  ctx.fillText(`阿伯茶室永久天赋树 · 持有金榴莲星章: ${gs.save.stars}`, W / 2, 36);
  ctx.textAlign = 'left';

  META_UPGRADES.forEach((u, idx) => {
    const sel = gs.menuIndex === idx;
    const lv = gs.save.upgrades[u.id] || 0;
    const maxed = lv >= u.maxLv;
    const cost = getUpgradeCost(u, lv);
    const ry = 48 + idx * 33;

    pxRect(ctx, 36, ry, 440, 29, sel ? 'rgba(234, 179, 8, 0.22)' : 'rgba(36, 28, 56, 0.9)');
    pxRect(ctx, 36, ry, 4, 29, sel ? '#ffd166' : '#52b788');

    ctx.fillStyle = sel ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 10px "Noto Sans SC", monospace';
    ctx.fillText(`${sel ? '> ' : '  '}${u.name}  [Lv.${lv}/${u.maxLv}]`, 46, ry + 12);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '8px "Noto Sans SC", monospace';
    ctx.fillText(u.desc, 56, ry + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = maxed ? '#72efdd' : gs.save.stars >= cost ? '#a3e635' : '#ef233c';
    ctx.font = 'bold 10px "Noto Sans SC", monospace';
    ctx.fillText(maxed ? 'MAXED' : `${cost} 星章`, 468, ry + 18);
    ctx.textAlign = 'left';
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  ctx.fillText('[W/S] 选择天赋   [J / Space / 左键] 升级强化   [ESC / 右键] 返回主菜单', W / 2, 261);
  ctx.textAlign = 'left';
}

function drawCodexScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 8, 20, 0.88)');
  pxRect(ctx, 20, 14, 472, 260, 'rgba(20, 16, 36, 0.97)');
  pxRect(ctx, 20, 14, 472, 3, '#72efdd');

  const showMedals = gs.codexTab === 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px "Noto Sans SC", monospace';
  ctx.fillText(
    showMedals
      ? `街机荣誉勋章馆 (${Object.keys(gs.save.achievements).length}/${ACHIEVEMENTS.length})  [按 A/D 切换风物图鉴]`
      : '槟城风物与外星军情图鉴  [按 A/D 切换荣誉勋章馆]',
    W / 2,
    34
  );
  ctx.textAlign = 'left';

  const list = showMedals ? ACHIEVEMENTS : CODEX_ENTRIES;
  const pageSize = 6;
  const start = Math.floor(gs.menuIndex / pageSize) * pageSize;

  for (let i = 0; i < pageSize && start + i < list.length; i++) {
    const idx = start + i;
    const item = list[idx];
    const sel = gs.menuIndex === idx;
    const ry = 46 + i * 33;
    const unlocked = showMedals ? Boolean(gs.save.achievements[item.id]) : true;

    pxRect(ctx, 32, ry, 448, 29, sel ? 'rgba(114, 239, 221, 0.18)' : 'rgba(34, 28, 52, 0.88)');
    pxRect(ctx, 32, ry, 4, 29, unlocked ? '#a3e635' : '#495057');

    if (showMedals) {
      drawPixelTrophy(ctx, 42, ry + 5, unlocked);
    }

    ctx.fillStyle = unlocked ? '#ffd166' : '#6c757d';
    ctx.font = 'bold 9px "Noto Sans SC", monospace';
    const title = showMedals
      ? `${unlocked ? '[已解锁]' : '[未解锁]'} ${item.name}`
      : `[${item.cat}] ${item.name}`;
    ctx.fillText(title, showMedals ? 55 : 42, ry + 12);

    ctx.fillStyle = unlocked ? '#e2e8f0' : '#6c757d';
    ctx.font = '8px "Noto Sans SC", monospace';
    ctx.fillText(item.desc, 44, ry + 24);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 9px "Noto Sans SC", monospace';
  ctx.fillText(
    `第 ${gs.menuIndex + 1}/${list.length} 条  |  [W/S] 翻阅   [A/D] 切换图鉴/勋章   [ESC / 右键] 返回标题`,
    W / 2,
    262
  );
  ctx.textAlign = 'left';
}

function drawPauseOverlay(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(10, 8, 20, 0.72)');
  pxRect(ctx, 116, 49, 280, 190, 'rgba(22, 16, 38, 0.96)');
  pxRect(ctx, 116, 49, 280, 3, '#ffd166');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px "Noto Sans SC", monospace';
  ctx.fillText('PAUSED · 街机暂停喝杯茶', W / 2, 75);

  ctx.fillStyle = '#a3e635';
  ctx.font = '9px "Noto Sans SC", monospace';
  const perkNames = gs.runPerks.map((p) => p.name).slice(0, 3).join(' · ') || '暂无词条';
  ctx.fillText(`当前秘传: ${perkNames}`, W / 2, 95);

  const opts = [
    '继续战斗 · RESUME GAME [ESC/P]',
    `切换音乐音效 · AUDIO: ${gs.muted ? 'OFF' : 'ON'} [M]`,
    `减少闪烁 · REDUCE FLASH: ${gs.reduceFlashing ? 'ON' : 'OFF'}`,
    '重新挑战本关 · RESTART STAGE [R]',
    '返回街机标题 · QUIT TO TITLE'
  ];
  opts.forEach((op, i) => {
    const sel = gs.pauseIndex === i;
    const ry = 107 + i * 24;
    pxRect(ctx, 136, ry, 240, 20, sel ? 'rgba(255, 209, 102, 0.25)' : 'rgba(38, 30, 58, 0.9)');
    ctx.fillStyle = sel ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 9px "Noto Sans SC", monospace';
    ctx.fillText(`${sel ? '> ' : ''}${op}`, W / 2, ry + 13);
  });
  ctx.textAlign = 'left';
}

function drawVictoryScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(16, 28, 24, 0.84)');
  pxRect(ctx, 56, 34, 400, 220, 'rgba(20, 35, 28, 0.96)');
  pxRect(ctx, 56, 34, 400, 3, '#ffd166');

  drawDurianBall(ctx, 96, 74, DURIAN_VARIETIES.musang, gs.time * 3, true);
  drawDurianBall(ctx, 416, 74, DURIAN_VARIETIES.blackthorn, -gs.time * 3, true);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px "Noto Sans SC", monospace';
  ctx.fillText(
    gs.mode === 'boss_rush' ? '五王连战传说达成!!' : 'PENANG LIBERATED!! 槟城大获全胜!!',
    W / 2,
    68
  );

  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 11px "Noto Sans SC", monospace';
  ctx.fillText('宇宙暴君佐贡已被神山黑刺与猫山王彻底轰回老家！', W / 2, 94);
  ctx.fillText('全岛阿伯齐聚汕头街夜市：炒粿条、煎蕊、榴莲今晚免单！！', W / 2, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`FINAL SCORE: ${gs.score}   |   MAX COMBO: ${gs.bestRunCombo} HIT`, W / 2, 142);

  ctx.fillStyle = '#ffbe0b';
  ctx.font = 'bold 11px "Noto Sans SC", monospace';
  ctx.fillText(`本局荣誉结算: 共斩获 +${gs.runStarsEarned} 枚金榴莲星章 (库存 ${gs.save.stars})!`, W / 2, 168);

  ctx.fillStyle = '#72efdd';
  ctx.font = '8px "Noto Sans SC", monospace';
  ctx.fillText('提示: 可去【永久天赋树】强化角色，或挑战【绝命榴莲王】难度 & 夜市无尽肉鸽!', W / 2, 196);

  ctx.fillStyle = Math.floor(gs.time * 4) % 2 === 0 ? '#ffd166' : '#a3e635';
  ctx.font = 'bold 11px "Noto Sans SC", monospace';
  ctx.fillText('按 [Space / Enter / 左键] 凯旋返回主菜单！', W / 2, 232);
  ctx.textAlign = 'left';
}

function drawGameOverScreen(ctx, gs) {
  pxRect(ctx, 0, 0, W, H, 'rgba(24, 6, 12, 0.80)');
  pxRect(ctx, 86, 56, 340, 176, 'rgba(40, 12, 20, 0.96)');
  pxRect(ctx, 86, 56, 340, 3, '#ef233c');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef233c';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(gs.mode === 'endless' ? 'SURVIVAL ENDED' : 'MISSION FAILED', W / 2, 92);

  ctx.fillStyle = '#f8f0d8';
  ctx.font = '10px "Noto Sans SC", monospace';
  if (gs.mode === 'endless') {
    ctx.fillText(`你在汕头街无尽狂潮中英勇坚守到了第 ${gs.endlessWave} 波！`, W / 2, 118);
  } else {
    ctx.fillText('英雄倒在了榴莲壳旁… 但挣到的金榴莲星章已永久入库！', W / 2, 118);
  }

  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 11px "Noto Sans SC", monospace';
  ctx.fillText(`SCORE: ${gs.score}   |   本局收获星章: +${gs.runStarsEarned}`, W / 2, 146);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px "Noto Sans SC", monospace';
  ctx.fillText('[R / J / 左键] 原地投币再战本关！', W / 2, 182);
  ctx.fillStyle = '#caf0f8';
  ctx.font = '9px "Noto Sans SC", monospace';
  ctx.fillText('[ESC / Space] 返回标题去阿伯茶室点永久天赋!', W / 2, 208);
  ctx.textAlign = 'left';
}
