import { loadSaveData, unlockAchievement } from '../progression.js';
import { sfx } from '../audio.js';

export const W = 512;
export const H = 288;
export const GRAVITY = 690;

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

export function addPopup(x, y, text, color = '#ffd166', scale = 1) {
  G.popups.push({ x, y, vy: -34, text, color, life: 0.95, maxLife: 0.95, scale });
}

export function addCombo(hits = 1) {
  G.combo += hits;
  G.comboTimer = 3.8;
  G.comboPop = 1.0;
  if (G.combo > G.maxStageCombo) G.maxStageCombo = G.combo;
  if (G.combo > G.bestRunCombo) G.bestRunCombo = G.combo;
  if (G.combo >= 30) triggerAchievement('combo_30');
}
