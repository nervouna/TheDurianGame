import { G } from '../core/state.js';

export const OFFSCREEN_WIDTH = 1024;
export const OFFSCREEN_HEIGHT = 576;
export const FX_PRESETS = ['FULL', 'CLEAN', 'RAW'];

const PRESET_CODES = {
  RAW: 0,
  CLEAN: 1,
  FULL: 2
};

export const COMPOSITOR_VERTEX_SHADER = `#version 300 es
precision highp float;

in vec2 aPos;
out vec2 vUv;

void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const COMPOSITOR_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D uSceneTex;
uniform sampler2D uUiTex;
uniform vec2 uResolution;
uniform vec2 uSceneResolution;
uniform float uTime;
uniform int uFxPreset;

in vec2 vUv;
out vec4 fragColor;

void main() {
  vec4 sceneColor = texture(uSceneTex, vUv);
  vec4 uiColor = texture(uUiTex, vUv);
  vec3 composited = sceneColor.rgb * (1.0 - uiColor.a) + uiColor.rgb;
  fragColor = vec4(composited, 1.0);
}
`;

export function normalizeFxPreset(preset, fallback = 'FULL') {
  if (typeof preset !== 'string') return fallback;
  const upper = preset.trim().toUpperCase();
  return FX_PRESETS.includes(upper) ? upper : fallback;
}

function createOffscreenSurface(width, height) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return { canvas: null, ctx: null };
  }
  const canvas = document.createElement('canvas');
  if (!canvas) {
    return { canvas: null, ctx: null };
  }
  canvas.width = width;
  canvas.height = height;
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
  }
  return { canvas, ctx };
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  if (!vertexShader) return null;
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!fragmentShader) {
    gl.deleteShader(vertexShader);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function createNearestTexture(gl) {
  const texture = gl.createTexture();
  if (!texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

function initWebGL2(displayCanvas, options = {}) {
  if (!displayCanvas || typeof displayCanvas.getContext !== 'function') {
    return null;
  }
  let gl = null;
  try {
    gl = displayCanvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true
    });
  } catch (_) {
    return null;
  }
  if (!gl || typeof gl.createShader !== 'function' || typeof gl.createProgram !== 'function') {
    return null;
  }

  const vertexSource = options.vertexShader || COMPOSITOR_VERTEX_SHADER;
  const fragmentSource = options.fragmentShader || COMPOSITOR_FRAGMENT_SHADER;
  const program = createProgram(gl, vertexSource, fragmentSource);
  if (!program) return null;

  const posLoc = gl.getAttribLocation(program, 'aPos');
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const sceneTex = createNearestTexture(gl);
  const uiTex = createNearestTexture(gl);
  if (posLoc < 0 || !vao || !vbo || !sceneTex || !uiTex) {
    if (sceneTex) gl.deleteTexture(sceneTex);
    if (uiTex) gl.deleteTexture(uiTex);
    if (vbo) gl.deleteBuffer(vbo);
    if (vao) gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
    return null;
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  const uniformCache = new Map();
  function getUniformLocation(name) {
    if (!uniformCache.has(name)) {
      uniformCache.set(name, gl.getUniformLocation(program, name));
    }
    return uniformCache.get(name);
  }

  return {
    gl,
    program,
    vao,
    sceneTex,
    uiTex,
    getUniformLocation
  };
}

function uploadLayerTexture(gl, texture, unit, sourceCanvas) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
}

export function createRenderPipeline(displayCanvas, options = {}) {
  const offScene = createOffscreenSurface(OFFSCREEN_WIDTH, OFFSCREEN_HEIGHT);
  const offUi = createOffscreenSurface(OFFSCREEN_WIDTH, OFFSCREEN_HEIGHT);
  const hasOffscreen = Boolean(offScene.canvas && offScene.ctx && offUi.canvas && offUi.ctx);

  let displayWidth = Math.max(1, Number(displayCanvas?.width) || OFFSCREEN_WIDTH);
  let displayHeight = Math.max(1, Number(displayCanvas?.height) || OFFSCREEN_HEIGHT);
  let currentPreset = normalizeFxPreset(G.fxPreset, 'FULL');
  G.fxPreset = currentPreset;

  const glState = hasOffscreen ? initWebGL2(displayCanvas, options) : null;
  const webglAvailable = Boolean(glState);
  const backend = webglAvailable ? 'webgl2' : 'canvas2d';

  let displayCtx = null;
  if (!webglAvailable && displayCanvas && typeof displayCanvas.getContext === 'function') {
    displayCtx = displayCanvas.getContext('2d');
    if (displayCtx) {
      displayCtx.imageSmoothingEnabled = false;
    }
  }

  const sceneCanvas = offScene.canvas;
  const uiCanvas = offUi.canvas;
  const sceneCtx = offScene.ctx || displayCtx;
  const uiCtx = offUi.ctx || displayCtx;

  function setPreset(preset) {
    currentPreset = normalizeFxPreset(preset, currentPreset);
    G.fxPreset = currentPreset;
    return currentPreset;
  }

  function getPreset() {
    return currentPreset;
  }

  function getInfo() {
    return {
      backend,
      preset: currentPreset,
      width: displayWidth,
      height: displayHeight,
      webglAvailable
    };
  }

  function resize(w, h) {
    const nextW = Math.max(1, Math.round(Number(w) || displayWidth));
    const nextH = Math.max(1, Math.round(Number(h) || displayHeight));
    displayWidth = nextW;
    displayHeight = nextH;
    if (displayCanvas) {
      displayCanvas.width = nextW;
      displayCanvas.height = nextH;
    }
    if (glState) {
      glState.gl.viewport(0, 0, nextW, nextH);
    } else if (displayCtx) {
      displayCtx.imageSmoothingEnabled = false;
    }
    return { width: displayWidth, height: displayHeight };
  }

  function present(frameParams = {}) {
    if (frameParams && frameParams.fxPreset !== undefined) {
      setPreset(frameParams.fxPreset);
    }

    if (glState) {
      const { gl, program, vao, sceneTex, uiTex, getUniformLocation } = glState;
      if (typeof gl.isContextLost === 'function' && gl.isContextLost()) {
        return;
      }

      gl.viewport(0, 0, displayWidth, displayHeight);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      uploadLayerTexture(gl, sceneTex, 0, sceneCanvas);
      uploadLayerTexture(gl, uiTex, 1, uiCanvas);

      gl.useProgram(program);
      const uSceneTex = getUniformLocation('uSceneTex');
      const uUiTex = getUniformLocation('uUiTex');
      const uResolution = getUniformLocation('uResolution');
      const uSceneResolution = getUniformLocation('uSceneResolution');
      const uTime = getUniformLocation('uTime');
      const uFxPreset = getUniformLocation('uFxPreset');

      if (uSceneTex !== null) gl.uniform1i(uSceneTex, 0);
      if (uUiTex !== null) gl.uniform1i(uUiTex, 1);
      if (uResolution !== null) gl.uniform2f(uResolution, displayWidth, displayHeight);
      if (uSceneResolution !== null) {
        gl.uniform2f(uSceneResolution, sceneCanvas.width, sceneCanvas.height);
      }
      if (uTime !== null) gl.uniform1f(uTime, Number(frameParams?.time ?? G.time ?? 0));
      if (uFxPreset !== null) gl.uniform1i(uFxPreset, PRESET_CODES[currentPreset] ?? PRESET_CODES.FULL);

      if (typeof options.applyUniforms === 'function') {
        options.applyUniforms(gl, glState, frameParams, {
          preset: currentPreset,
          width: displayWidth,
          height: displayHeight
        });
      }

      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
      return;
    }

    if (!displayCtx) return;
    displayCtx.imageSmoothingEnabled = false;
    if (sceneCanvas && uiCanvas && sceneCtx !== displayCtx && uiCtx !== displayCtx) {
      if (typeof displayCtx.fillRect === 'function') {
        displayCtx.fillStyle = '#000000';
        displayCtx.fillRect(0, 0, displayWidth, displayHeight);
      }
      if (typeof displayCtx.drawImage === 'function') {
        displayCtx.drawImage(sceneCanvas, 0, 0, displayWidth, displayHeight);
        displayCtx.drawImage(uiCanvas, 0, 0, displayWidth, displayHeight);
      }
    }
  }

  return {
    backend,
    sceneCtx,
    uiCtx,
    sceneCanvas,
    uiCanvas,
    present,
    setPreset,
    getPreset,
    getInfo,
    resize
  };
}
