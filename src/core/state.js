import { loadSaveData, unlockAchievement } from '../progression.js';
import { sfx } from '../audio.js';

export const W = 512;
export const H = 288;
export const GRAVITY = 690;

export const PREFS_KEY = 'durian_slug_penang_prefs_v1';

export const MAX_ACTIVE_POPUPS = 4;
export const POPUP_MERGE_WINDOW_SEC = 0.4;
export const POPUP_MERGE_RADIUS_PX = 48;
export const POPUP_PRIORITY = Object.freeze({
  HERO: 3,
  REACTION: 2,
  ONOMATOPOEIA: 1,
  DAMAGE: 0
});

const POPUP_REACTION_RE =
  /THERMOBARIC|毒火沼气大轰爆|SHATTER|破冰碎裂|FREEZE ALL|液氮寒潮|VORTEX|引力坍缩|旋涡爆|风雷共振|WOK BEAM|铁锅激光炮|INFERNO|子母炎爆|NUCLEAR EJECT|核爆弃车|NUCLEAR HAWKER|核爆小贩|PART BREAK|FINAL BLOW|TEH ZAP|拉茶雷暴|SHIELD BREAK|破盾/;

const POPUP_HERO_RE =
  /ALAMAK|\bHURT\b|娘惹盾|娘惹核盾|SHIELD BLOCK|\bSHIELD!|续命金牌|满血复活|\bREVIVE\b|炫榴莲|上火UP|香火庇佑|\bEAT\b|\bHEAL\b|\+\d+\s*HP|上火狂暴|SUPER FEVER|OVERHEAT|猛火锅气火海|拉茶闪电风暴|入手|果肉\s*\+|冰山竹降火|\bPICKUP\b|甘榜铁刺榴莲|猫山王黄金锤|生化变异臭榴莲|红虾爆浆火榴莲|黑刺雷霆王|青竹冰魄榴莲|弹药用完|弹药耗尽|没果肉啦|\bWEAPON\b|SLUG EJECT|弃车自爆|合体|启动|\bMOUNT\b|\bEJECT\b|二段跳|DOUBLE JUMP|\bPOW\b|KAMXIA|RESCUE|发酵臭榴莲拿去|改装花三轮车|沼气大爆炸|降火大回血|一锤连锁闪电|外星母舰来啦|冻住他们|阿弥陀佛|香炉里有|压压惊|跳上宝塔|打爆液氮罐|前面有我们研发|用大风车把激光|补满状态|重锤破甲|绝不投降|乒乓球拍回去|马六甲海峡|深海战列舰|躲避鱼雷齐射|天降榴莲砸扁|老母树啊|母巢核心|阿伯都在为你呐喊/;

function stripPopupCountSuffix(text) {
  return String(text ?? '').replace(/\s*×\d+$/, '');
}

export function classifyPopupPriority(text) {
  const base = stripPopupCountSuffix(text).trim();
  if (!base) return POPUP_PRIORITY.ONOMATOPOEIA;
  const upper = base.toUpperCase();
  if (POPUP_REACTION_RE.test(upper)) return POPUP_PRIORITY.REACTION;
  if (POPUP_HERO_RE.test(upper)) return POPUP_PRIORITY.HERO;
  if (/^-\d+/.test(base)) return POPUP_PRIORITY.DAMAGE;
  return POPUP_PRIORITY.ONOMATOPOEIA;
}

export function loadPrefs() {
  const fallback = { reduceFlashing: false, muted: false };
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return fallback;
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      reduceFlashing: Boolean(parsed && parsed.reduceFlashing),
      muted: Boolean(parsed && parsed.muted)
    };
  } catch (_) {
    return fallback;
  }
}

function writePrefs(partial) {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return;
    const prev = loadPrefs();
    const next = {
      reduceFlashing:
        partial && Object.prototype.hasOwnProperty.call(partial, 'reduceFlashing')
          ? Boolean(partial.reduceFlashing)
          : prev.reduceFlashing,
      muted:
        partial && Object.prototype.hasOwnProperty.call(partial, 'muted')
          ? Boolean(partial.muted)
          : prev.muted
    };
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch (_) {}
}

export function applyAudioPrefs() {
  const prefs = loadPrefs();
  sfx.muted = Boolean(prefs.muted);
  if (sfx.synth && typeof sfx.synth.setMuted === 'function') {
    sfx.synth.setMuted(sfx.muted);
  }
  return sfx.muted;
}

export function setReduceFlashing(val) {
  const next = Boolean(val);
  G.reduceFlashing = next;
  writePrefs({ reduceFlashing: next });
  return next;
}

export function toggleReduceFlashing() {
  return setReduceFlashing(!G.reduceFlashing);
}

const DEFAULT_SEED = 0x6d2b79f5;

let seededMode = false;
let prngState = DEFAULT_SEED;

export function setSeed(seed) {
  if (seed === null || seed === false) {
    seededMode = false;
    G.seed = null;
    return null;
  }
  const normalized = seed === undefined || seed === true ? DEFAULT_SEED : (Number(seed) >>> 0);
  seededMode = true;
  prngState = normalized;
  G.seed = normalized;
  return normalized;
}

export function rng() {
  if (!seededMode) return Math.random();
  prngState = (prngState + 0x6d2b79f5) | 0;
  let t = Math.imul(prngState ^ (prngState >>> 15), 1 | prngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function rngRange(min, max) {
  return min + rng() * (max - min);
}

export const G = {
  state: 'title',
  mode: 'campaign',
  time: 0,
  hitstop: 0,
  timeScale: 1,
  shakeTime: 0,
  shakeMag: 0,
  chromaPulse: 0,
  camX: 0,
  camProgressX: 0,
  cameraZoom: 1,
  cameraTargetZoom: 1,
  cameraFocusX: W * 0.5,
  cameraFocusY: H * 0.5,
  letterbox: 0,
  levelLength: 3300,
  currentBiome: 'georgetown',
  seed: null,
  fxPreset: 'FULL',
  renderBackend: 'canvas2d',
  showPerfHud: false,
  reduceFlashing: loadPrefs().reduceFlashing,
  attractMode: false,
  titleIdleTimer: 0,

  menuIndex: 0,
  selectedHeroIdx: 0,
  difficultyIdx: 1,
  coopEnabled: false,
  startStageIdx: 0,
  stageIndex: 0,
  endlessWave: 1,
  shopIndex: 0,
  pauseIndex: 0,
  codexTab: 0,
  mapIntroTimer: 0,

  score: 0,
  coins: 0,
  revives: 0,
  combo: 0,
  comboTimer: 0,
  comboPop: 0,
  rescueTimer: 0,
  maxStageCombo: 0,
  bestRunCombo: 0,
  stagePowsRescued: 0,
  lastClearCoins: 0,
  lastClearStars: 0,
  runStarsEarned: 0,
  pendingAirdrop: null,

  bannerText: '',
  bannerTimer: 0,
  bannerMaxTimer: 0,
  toastText: '',
  toastTimer: 0,
  bossTitle: '',

  runPerks: [],
  perkDraftChoices: [],

  hero: null,
  flail: null,
  coopHero: null,
  coopFlail: null,

  platforms: [],
  vehicles: [],
  enemies: [],
  bullets: [],
  friendlyProjectiles: [],
  enemyMortars: [],
  lightningArcs: [],
  gasClouds: [],
  firePools: [],
  pylons: [],
  parryBeams: [],
  vortexFields: [],
  orbitals: [],
  bombs: [],
  pickups: [],
  particles: [],
  explosions: [],
  debrisList: [],
  popups: [],
  shockwaves: [],
  parryFlashes: [],
  props: [],
  ruins: [],
  cables: [],
  pows: [],
  waves: [],
  bossRef: null,
  bossIntro: null,
  bossFinisher: null,
  m1Cues: null,
  endlessSpawnDone: false,

  save: loadSaveData()
};

export function resetRunClock() {
  G.time = 0;
  G.hitstop = 0;
  G.timeScale = 1;
  G.shakeTime = 0;
  G.shakeMag = 0;
  G.chromaPulse = 0;
  G.camProgressX = 0;
  G.cameraZoom = 1;
  G.cameraTargetZoom = 1;
  G.cameraFocusX = W * 0.5;
  G.cameraFocusY = H * 0.5;
  G.letterbox = 0;
  G.comboPop = 0;
  G.rescueTimer = 0;
  G.bannerTimer = 0;
  G.bannerMaxTimer = 0;
  G.toastTimer = 0;
}

export function clearStageArrays() {
  G.rescueTimer = 0;
  G.platforms = [];
  G.vehicles = [];
  G.enemies = [];
  G.bullets = [];
  G.friendlyProjectiles = [];
  G.enemyMortars = [];
  G.lightningArcs = [];
  G.gasClouds = [];
  G.firePools = [];
  G.pylons = [];
  G.parryBeams = [];
  G.vortexFields = [];
  G.orbitals = [];
  G.bombs = [];
  G.pickups = [];
  G.particles = [];
  G.explosions = [];
  G.debrisList = [];
  G.popups = [];
  G.shockwaves = [];
  G.parryFlashes = [];
  G.props = [];
  G.ruins = [];
  G.cables = [];
  G.pows = [];
  G.waves = [];
  G.bossRef = null;
  G.bossIntro = null;
  G.bossFinisher = null;
  G.m1Cues = null;
}

export function hasPerk(id) {
  return G.runPerks.some((p) => p.id === id);
}

export function triggerAchievement(achId) {
  if (G.attractMode) return;
  unlockAchievement(G.save, achId, (def) => {
    G.toastText = def.name;
    G.toastTimer = 3.4;
    sfx.pickup();
  });
}

export function addShake(mag, dur = 0.16) {
  G.shakeMag = Math.max(G.shakeMag, mag);
  G.shakeTime = Math.max(G.shakeTime, dur);
}

export function addChromaPulse(amount = 0.5) {
  const val = Number(amount);
  if (!Number.isFinite(val) || val <= 0) return;
  G.chromaPulse = Math.min(1, Math.max(G.chromaPulse || 0, val));
}

let popupSeq = 0;

export function addPopup(x, y, text, color = '#ffd166', scale = 1) {
  const baseText = stripPopupCountSuffix(text);
  const now = Number.isFinite(G.time) ? G.time : 0;
  const priority = classifyPopupPriority(baseText);
  const px = Number.isFinite(x) ? x : 0;
  const py = Number.isFinite(y) ? y : 0;

  for (let i = G.popups.length - 1; i >= 0; i--) {
    const pp = G.popups[i];
    if (!pp) continue;
    const ppBase = pp.baseText ?? stripPopupCountSuffix(pp.text);
    if (ppBase !== baseText) continue;
    const refTime = Number.isFinite(pp.lastMergeTime)
      ? pp.lastMergeTime
      : Number.isFinite(pp.spawnTime)
      ? pp.spawnTime
      : now;
    const elapsed = now - refTime;
    if (elapsed < 0 || elapsed > POPUP_MERGE_WINDOW_SEC) continue;
    if (Math.hypot((pp.x || 0) - px, (pp.y || 0) - py) > POPUP_MERGE_RADIUS_PX) continue;

    pp.count = (pp.count || 1) + 1;
    pp.baseText = baseText;
    pp.text = `${baseText} ×${pp.count}`;
    pp.life = pp.maxLife || 0.95;
    pp.lastMergeTime = now;
    return pp;
  }

  while (G.popups.length >= MAX_ACTIVE_POPUPS) {
    let victimIdx = 0;
    let victimPri = Number.isFinite(G.popups[0].priority)
      ? G.popups[0].priority
      : classifyPopupPriority(G.popups[0].baseText ?? G.popups[0].text);
    let victimSeq = Number.isFinite(G.popups[0].seq) ? G.popups[0].seq : 0;

    for (let i = 1; i < G.popups.length; i++) {
      const cand = G.popups[i];
      const candPri = Number.isFinite(cand.priority)
        ? cand.priority
        : classifyPopupPriority(cand.baseText ?? cand.text);
      const candSeq = Number.isFinite(cand.seq) ? cand.seq : i;
      if (candPri < victimPri || (candPri === victimPri && candSeq < victimSeq)) {
        victimIdx = i;
        victimPri = candPri;
        victimSeq = candSeq;
      }
    }

    if (priority < victimPri) {
      return null;
    }
    G.popups.splice(victimIdx, 1);
  }

  const entry = {
    x: px,
    y: py,
    vy: -34,
    text: baseText,
    baseText,
    color,
    life: 0.95,
    maxLife: 0.95,
    scale,
    priority,
    count: 1,
    spawnTime: now,
    lastMergeTime: now,
    seq: ++popupSeq
  };
  G.popups.push(entry);
  return entry;
}

sfx.onMuteChanged = (muted) => {
  writePrefs({ muted: Boolean(muted) });
};

applyAudioPrefs();

export function addCombo(hits = 1) {
  G.combo += hits;
  G.comboTimer = 3.8;
  G.comboPop = 1.0;
  if (G.combo > G.maxStageCombo) G.maxStageCombo = G.combo;
  if (G.combo > G.bestRunCombo) G.bestRunCombo = G.combo;
  if (G.combo >= 30) triggerAchievement('combo_30');
}
