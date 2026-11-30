import { initHDAssets } from './assets.js';
import { HEROES } from './progression.js';
import { W, G } from './core/state.js';
import { bindInput } from './core/input.js';
import { startLoop } from './core/loop.js';
import { updateEffects } from './sim/props.js';
import { updatePlaying } from './sim/player.js';
import {
  startNewRun,
  loadCampaignMission,
  loadEndlessWave,
  loadBossRushStage,
  restartCurrentStage,
  initTitlePreview,
  openKopitiamShop,
  handleMenus
} from './sim/menus.js';
import { renderGame } from './render/renderer.js';

const canvas = typeof document !== 'undefined' ? document.getElementById('gameCanvas') : null;
const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
if (ctx) {
  ctx.imageSmoothingEnabled = false;
}

initHDAssets();
bindInput(canvas);
initTitlePreview();

if (typeof window !== 'undefined') {
  window.__DURIAN_GAME__ = {
    getState: () => ({
      state: G.state,
      mode: G.mode,
      stageIndex: G.stageIndex,
      endlessWave: G.endlessWave,
      biome: G.currentBiome,
      heroHp: G.hero ? G.hero.hp : 0,
      coins: G.coins,
      score: G.score,
      enemies: G.enemies.length,
      vehicles: G.vehicles.length
    }),
    loadMission: (idx, heroId = 'ah_keong') => {
      G.selectedHeroIdx = Math.max(0, HEROES.findIndex((h) => h.id === heroId));
      G.mode = 'campaign';
      startNewRun();
      loadCampaignMission(idx);
    },
    startEndless: (wave = 1) => {
      G.mode = 'endless';
      startNewRun();
      loadEndlessWave(wave);
    },
    startBossRush: (idx = 0) => {
      G.mode = 'boss_rush';
      startNewRun();
      loadBossRushStage(idx);
    },
    openShopPreview: () => {
      G.coins = 180;
      openKopitiamShop();
    },
    setHeroX: (x) => {
      if (G.hero) {
        G.hero.x = x;
        G.camX = Math.max(0, Math.min(G.levelLength - W, x - 180));
      }
    }
  };
}

startLoop({
  updatePlaying,
  updateEffects,
  handleMenus,
  onRestart: restartCurrentStage,
  render: () => {
    if (ctx && canvas) {
      renderGame(ctx, canvas.width, canvas.height);
    }
  }
});
