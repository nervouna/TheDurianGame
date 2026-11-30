import { initHDAssets } from './assets.js';
import { bindInput } from './core/input.js';
import { startLoop } from './core/loop.js';
import { createInspectionBridge } from './core/bridge.js';
import { updateEffects } from './sim/props.js';
import { updatePlaying } from './sim/player.js';
import {
  restartCurrentStage,
  initTitlePreview,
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

const loopCallbacks = {
  updatePlaying,
  updateEffects,
  handleMenus,
  onRestart: restartCurrentStage,
  render: () => {
    if (ctx && canvas) {
      renderGame(ctx, canvas.width, canvas.height);
    }
  }
};

if (typeof window !== 'undefined') {
  window.__DURIAN_GAME__ = createInspectionBridge(loopCallbacks);
}

startLoop(loopCallbacks);
