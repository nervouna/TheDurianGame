import { G } from './core/state.js';
import { initHDAssets } from './assets.js';
import { bindInput, setPhysicalInputHandler } from './core/input.js';
import { startLoop } from './core/loop.js';
import { createInspectionBridge, applyBootQueryParams } from './core/bridge.js';
import { updateEffects } from './sim/props.js';
import { updatePlaying } from './sim/player.js';
import { updateAttractAI, handlePhysicalInput } from './sim/attract_ai.js';
import {
  restartCurrentStage,
  initTitlePreview,
  handleMenus
} from './sim/menus.js';
import { renderScene, renderUI } from './render/renderer.js';
import { createRenderPipeline } from './render/webgl_pipeline.js';
import {
  collectFrameLights,
  getBiomeAtmosphere,
  computeWaterRegion,
  collectFrameShockwaves
} from './render/lights.js';

const canvas = typeof document !== 'undefined' ? document.getElementById('gameCanvas') : null;
const pipeline = createRenderPipeline(canvas);

initHDAssets();
setPhysicalInputHandler(handlePhysicalInput);
bindInput(canvas);
initTitlePreview();

const loopCallbacks = {
  updatePlaying,
  updateAttract: updateAttractAI,
  updateEffects,
  handleMenus,
  onRestart: restartCurrentStage,
  pipeline,
  render: () => {
    if (pipeline.sceneCtx) {
      const sceneW = pipeline.sceneCanvas ? pipeline.sceneCanvas.width : canvas?.width;
      const sceneH = pipeline.sceneCanvas ? pipeline.sceneCanvas.height : canvas?.height;
      renderScene(pipeline.sceneCtx, sceneW, sceneH);
    }
    if (pipeline.uiCtx) {
      const uiW = pipeline.uiCanvas ? pipeline.uiCanvas.width : canvas?.width;
      const uiH = pipeline.uiCanvas ? pipeline.uiCanvas.height : canvas?.height;
      if (pipeline.uiCtx !== pipeline.sceneCtx && typeof pipeline.uiCtx.clearRect === 'function') {
        pipeline.uiCtx.clearRect(0, 0, uiW || 1024, uiH || 576);
      }
      const renderInfo = typeof pipeline.getInfo === 'function' ? pipeline.getInfo() : null;
      renderUI(pipeline.uiCtx, uiW, uiH, renderInfo);
    }
    const lights = collectFrameLights(G);
    const atmosphere = getBiomeAtmosphere(G.currentBiome, G.time);
    const shockwaves = collectFrameShockwaves(G);
    const waterRegion = computeWaterRegion(G.currentBiome, G.camX);
    pipeline.present({
      time: G.time,
      camX: G.camX,
      biome: G.currentBiome,
      lights,
      atmosphere,
      shockwaves,
      waterRegion,
      chromaPulse: G.chromaPulse,
      reduceFlashing: Boolean(G.reduceFlashing)
    });
  }
};

const bridge = createInspectionBridge(loopCallbacks);
applyBootQueryParams(bridge, pipeline, loopCallbacks.render);

if (typeof window !== 'undefined') {
  window.__DURIAN_GAME__ = bridge;
}

startLoop(loopCallbacks);
