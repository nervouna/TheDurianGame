export const HUD_WIDTH = 512;
export const HUD_HEIGHT = 288;

export const COMBO_POP_SCALE_DELTA = 0.14;
export const COMBO_POP_MAX_SCALE = 1 + COMBO_POP_SCALE_DELTA;
export const COMBO_POP_OFFSET_Y = 2;

export const STAGE_BANNER_ENTRY_FLASH_SECONDS = 0.45;
export const STAGE_BANNER_FLASH_HZ = 12;
export const STAGE_BANNER_FLASH_COLOR = '#ffffff';
export const STAGE_BANNER_STEADY_COLOR = '#ffd166';

export const LETTERBOX_MAX_HEIGHT = 24;
export const PERF_PILL_HEIGHT = 12;
export const PERF_PILL_MIN_WIDTH = 88;
export const PERF_PILL_MAX_WIDTH = 120;
export const PERF_PILL_RIGHT_MARGIN = 6;
export const PERF_PILL_BOTTOM_MARGIN = 4;
export const PERF_PILL_BOSS_Y = 244;

export const heroPanel = Object.freeze({ x: 4, y: 6, w: 164, h: 42 });
export const coopPanel = Object.freeze({ x: 4, y: 50, w: 118, h: 13 });
export const weaponPanel = Object.freeze({ x: 172, y: 6, w: 202, h: 42 });
export const scorePanel = Object.freeze({ x: 378, y: 6, w: 130, h: 42 });
export const comboBox = Object.freeze({ x: 378, y: 54, w: 120, h: 29 });
export const stageBanner = Object.freeze({ x: 66, y: 90, w: 380, h: 24 });
export const bossIntroBanner = Object.freeze({ x: 0, y: 86, w: 512, h: 126 });
export const bossHpBar = Object.freeze({ x: 76, y: 258, w: 360, h: 23 });
export const toastCompact = Object.freeze({ x: 192, y: 214, w: 128, h: 18 });
export const toastAchievement = Object.freeze({ x: 130, y: 214, w: 252, h: 22 });
export const toast = toastAchievement;
export const perfPill = Object.freeze({
  x: HUD_WIDTH - 96 - PERF_PILL_RIGHT_MARGIN,
  y: HUD_HEIGHT - PERF_PILL_HEIGHT - PERF_PILL_BOTTOM_MARGIN,
  w: 96,
  h: PERF_PILL_HEIGHT
});
export const perfPillBoss = Object.freeze({
  x: HUD_WIDTH - 96 - PERF_PILL_RIGHT_MARGIN,
  y: PERF_PILL_BOSS_Y,
  w: 96,
  h: PERF_PILL_HEIGHT
});
export const attractDemoBanner = Object.freeze({ x: 160, y: 50, w: 192, h: 12 });
export const attractPressKeyBanner = Object.freeze({ x: 130, y: 254, w: 252, h: 24 });
export const attractPressKeyBannerCompact = Object.freeze({ x: 130, y: 238, w: 252, h: 18 });
export const letterboxTop = Object.freeze({ x: 0, y: 0, w: HUD_WIDTH, h: LETTERBOX_MAX_HEIGHT });
export const letterboxBottom = Object.freeze({
  x: 0,
  y: HUD_HEIGHT - LETTERBOX_MAX_HEIGHT,
  w: HUD_WIDTH,
  h: LETTERBOX_MAX_HEIGHT
});

export const HUD_RECTS = Object.freeze({
  heroPanel,
  coopPanel,
  weaponPanel,
  scorePanel,
  comboBox,
  stageBanner,
  bossIntroBanner,
  bossHpBar,
  toast,
  toastCompact,
  toastAchievement,
  perfPill,
  perfPillBoss,
  attractDemoBanner,
  attractPressKeyBanner,
  attractPressKeyBannerCompact,
  letterboxTop,
  letterboxBottom
});

export const HUD_COVISIBILITY_SCENES = Object.freeze([
  {
    name: 'normal_combat_and_coop_and_stage_banner_and_attract',
    elements: [
      'heroPanel',
      'coopPanel',
      'weaponPanel',
      'scorePanel',
      'comboBox',
      'stageBanner',
      'toastCompact',
      'perfPill',
      'attractDemoBanner',
      'attractPressKeyBanner'
    ]
  },
  {
    name: 'normal_combat_achievement_toast',
    elements: [
      'heroPanel',
      'coopPanel',
      'weaponPanel',
      'scorePanel',
      'comboBox',
      'stageBanner',
      'toastAchievement',
      'perfPill',
      'attractDemoBanner',
      'attractPressKeyBanner'
    ]
  },
  {
    name: 'boss_fight_with_perf_pill_and_attract',
    elements: [
      'heroPanel',
      'coopPanel',
      'weaponPanel',
      'scorePanel',
      'comboBox',
      'stageBanner',
      'bossHpBar',
      'toastCompact',
      'perfPillBoss',
      'attractDemoBanner',
      'attractPressKeyBannerCompact'
    ]
  },
  {
    name: 'boss_fight_achievement_toast',
    elements: [
      'heroPanel',
      'coopPanel',
      'weaponPanel',
      'scorePanel',
      'comboBox',
      'stageBanner',
      'bossHpBar',
      'toastAchievement',
      'perfPillBoss',
      'attractDemoBanner',
      'attractPressKeyBannerCompact'
    ]
  },
  {
    name: 'cinema_letterbox_boss_intro_and_attract',
    elements: [
      'letterboxTop',
      'letterboxBottom',
      'bossIntroBanner',
      'comboBox',
      'toastCompact',
      'attractDemoBanner',
      'attractPressKeyBannerCompact'
    ]
  },
  {
    name: 'cinema_letterbox_boss_intro_achievement_toast',
    elements: [
      'letterboxTop',
      'letterboxBottom',
      'bossIntroBanner',
      'comboBox',
      'toastAchievement',
      'attractDemoBanner',
      'attractPressKeyBannerCompact'
    ]
  },
  {
    name: 'cinema_letterbox_finisher_with_stage_banner',
    elements: [
      'letterboxTop',
      'letterboxBottom',
      'stageBanner',
      'comboBox',
      'toastAchievement',
      'attractDemoBanner',
      'attractPressKeyBannerCompact'
    ]
  }
]);

function buildCovisibilityPairs() {
  const seen = new Set();
  const pairs = [];
  for (const scene of HUD_COVISIBILITY_SCENES) {
    const els = scene.elements;
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i];
        const b = els[j];
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push(Object.freeze([a, b]));
      }
    }
  }
  return Object.freeze(pairs);
}

export const HUD_COVISIBILITY = buildCovisibilityPairs();

export const HUD_INNER_LAYOUT = Object.freeze({
  heroPanel: {
    borderH: 2,
    portraitX: heroPanel.x + 4,
    portraitY: heroPanel.y + 8,
    nameX: heroPanel.x + 34,
    nameY: heroPanel.y + 11,
    hpBarX: heroPanel.x + 34,
    hpBarY: heroPanel.y + 14,
    hpBarW: 84,
    hpBarH: 7,
    hpTextX: heroPanel.x + 121,
    hpTextY: heroPanel.y + 20,
    subLabelX: heroPanel.x + 34,
    subLabelY: heroPanel.y + 31,
    subBarX: heroPanel.x + 70,
    subBarY: heroPanel.y + 25,
    subBarW: 88,
    subBarH: 6
  },
  coopPanel: {
    labelX: coopPanel.x + 4,
    labelY: coopPanel.y + 9,
    barX: coopPanel.x + 18,
    barY: coopPanel.y + 3,
    barW: 66,
    barH: 6,
    hpTextX: coopPanel.x + 88,
    hpTextY: coopPanel.y + 9
  },
  weaponPanel: {
    borderH: 2,
    titleX: weaponPanel.x + 6,
    titleY: weaponPanel.y + 11,
    bioPipX: weaponPanel.x + 6,
    bioPipY: weaponPanel.y + 16,
    bioTextX: weaponPanel.x + 11,
    bioTextY: weaponPanel.y + 22,
    pulpPipX: weaponPanel.x + 108,
    pulpPipY: weaponPanel.y + 16,
    pulpTextX: weaponPanel.x + 113,
    pulpTextY: weaponPanel.y + 22,
    slotStartX: weaponPanel.x + 6,
    slotY: weaponPanel.y + 27,
    slotStepX: 32,
    slotW: 29,
    slotH: 12
  },
  scorePanel: {
    borderH: 2,
    scoreX: scorePanel.x + 6,
    scoreY: scorePanel.y + 11,
    coinsX: scorePanel.x + 6,
    coinsY: scorePanel.y + 23,
    starX: scorePanel.x + 66,
    starY: scorePanel.y + 15,
    starsTextX: scorePanel.x + 77,
    starsTextY: scorePanel.y + 23,
    stageX: scorePanel.x + 6,
    stageY: scorePanel.y + 35
  },
  comboBox: {
    badgeOffsetRight: 4,
    badgeY: comboBox.y + 4,
    badgeH: 14,
    badgeTextY: comboBox.y + 14,
    hitsX: comboBox.x + 7,
    hitsY: comboBox.y + 14,
    wordX: comboBox.x + 7,
    wordY: comboBox.y + 22,
    segCount: 8,
    segStartX: comboBox.x + 6,
    segStepX: 14,
    segY: comboBox.y + 24,
    segW: 12,
    segH: 3
  },
  bossHpBar: {
    barX: bossHpBar.x,
    barY: bossHpBar.y + 7,
    barW: bossHpBar.w,
    barH: 16,
    fillPadX: 2,
    fillPadY: 2,
    titleX: bossHpBar.x + bossHpBar.w / 2,
    titleY: bossHpBar.y + 18,
    pipStartX: bossHpBar.x + 6,
    pipStepX: 11,
    pipY: bossHpBar.y,
    pipW: 8,
    pipH: 5
  },
  stageBanner: {
    borderH: 2,
    textX: stageBanner.x + stageBanner.w / 2,
    textY: stageBanner.y + 16
  },
  bossIntroBanner: {
    yTop: bossIntroBanner.y + 12,
    yBot: bossIntroBanner.y + bossIntroBanner.h - 8,
    skew: 26,
    overscanX: 24,
    frameX: 352,
    frameY: bossIntroBanner.y + 18,
    frameW: 138,
    frameH: 94,
    portraitX: 422,
    portraitYDefault: bossIntroBanner.y + 90,
    portraitYLeviathan: bossIntroBanner.y + 96,
    warnX: 26,
    warnOffsetY: 10,
    warnW: 294,
    warnH: 15,
    warnTextX: 34,
    warnTextOffsetY: 21,
    titleX: 26,
    titleOffsetY: 46,
    subX: 26,
    subOffsetY: 56,
    subW: 306,
    subH: 18,
    subTextX: 36,
    subTextOffsetY: 68,
    partsX: 28,
    partsOffsetY: 88
  }
});

export function rectsIntersect(a, b) {
  if (!a || !b) return false;
  if (a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) return false;
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function isRectWithinCanvas(rect, width = HUD_WIDTH, height = HUD_HEIGHT) {
  if (!rect) return false;
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.w) &&
    Number.isFinite(rect.h) &&
    rect.w > 0 &&
    rect.h > 0 &&
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.w <= width &&
    rect.y + rect.h <= height
  );
}

export function getScaledComboRect(scale = COMBO_POP_MAX_SCALE, popOffsetY = -COMBO_POP_OFFSET_Y) {
  const s = Number.isFinite(scale) ? Math.max(0.1, scale) : 1;
  const oy = Number.isFinite(popOffsetY) ? popOffsetY : 0;
  const cx = comboBox.x + comboBox.w * 0.5;
  const cy = comboBox.y + comboBox.h * 0.5 + oy;
  const sw = comboBox.w * s;
  const sh = comboBox.h * s;
  return {
    x: cx - sw * 0.5,
    y: cy - sh * 0.5,
    w: sw,
    h: sh
  };
}

export function getPerfPillRect({ label = '60 FPS | WGL2 | FULL', bossBarActive = false } = {}) {
  const text = String(label || '');
  const pillW = Math.min(
    PERF_PILL_MAX_WIDTH,
    Math.max(PERF_PILL_MIN_WIDTH, Math.round(text.length * 4.4) + 12)
  );
  const pillH = PERF_PILL_HEIGHT;
  return {
    x: HUD_WIDTH - pillW - PERF_PILL_RIGHT_MARGIN,
    y: bossBarActive ? PERF_PILL_BOSS_Y : HUD_HEIGHT - pillH - PERF_PILL_BOTTOM_MARGIN,
    w: pillW,
    h: pillH
  };
}

export function getToastRect(toastText = '') {
  const text = String(toastText || '');
  if (text === 'compact' || text.startsWith('FX:') || text.startsWith('PERF HUD:')) {
    return { ...toastCompact };
  }
  return { ...toastAchievement };
}

export function getAttractPressKeyBannerRect(compactBottom = false) {
  return compactBottom ? { ...attractPressKeyBannerCompact } : { ...attractPressKeyBanner };
}

export function getLetterboxRects(letterbox = 1) {
  const clamped = Math.max(0, Math.min(1, Number(letterbox) || 0));
  const barH = Math.round(LETTERBOX_MAX_HEIGHT * clamped);
  return {
    barH,
    top: { x: 0, y: 0, w: HUD_WIDTH, h: barH },
    bottom: { x: 0, y: HUD_HEIGHT - barH, w: HUD_WIDTH, h: barH }
  };
}

export function getStageBannerTextColor(bannerTimer, bannerMaxTimer = 3.0) {
  const t = Math.max(0, Number(bannerTimer) || 0);
  const rawMax = Number(bannerMaxTimer);
  const maxT = Number.isFinite(rawMax) && rawMax > 0 ? Math.max(t, rawMax) : Math.max(t, 3.0);
  const entryAge = Math.max(0, maxT - t);
  if (entryAge < STAGE_BANNER_ENTRY_FLASH_SECONDS) {
    return Math.floor(entryAge * STAGE_BANNER_FLASH_HZ) % 2 === 0
      ? STAGE_BANNER_FLASH_COLOR
      : STAGE_BANNER_STEADY_COLOR;
  }
  return STAGE_BANNER_STEADY_COLOR;
}
