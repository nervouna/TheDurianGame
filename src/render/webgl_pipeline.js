import { G } from '../core/state.js';
import {
  MAX_LIGHTS,
  MAX_SHOCKWAVES,
  getBiomeAtmosphere,
  computeWaterRegion,
  collectFrameShockwaves
} from './lights.js';

export { computeWaterRegion } from './lights.js';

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
precision highp int;

const int MAX_LIGHTS = 32;
const int MAX_SHOCKWAVES = 4;

uniform sampler2D uSceneTex;
uniform sampler2D uUiTex;
uniform vec2 uResolution;
uniform vec2 uSceneResolution;
uniform float uTime;
uniform float uCamX;
uniform int uFxPreset;

uniform int uLightCount;
uniform vec2 uLightPos[MAX_LIGHTS];
uniform vec3 uLightColor[MAX_LIGHTS];
uniform vec2 uLightParam[MAX_LIGHTS];

uniform vec3 uAmbientTint;
uniform float uShadowFloor;
uniform float uBloomStrength;
uniform int uAtmoMode;
uniform vec3 uAtmoColor;
uniform float uAtmoStrength;

uniform vec4 uWaterRegion;
uniform int uShockwaveCount;
uniform vec4 uShockwaves[MAX_SHOCKWAVES];
uniform float uChromaPulse;
uniform float uFlashScale;

in vec2 vUv;
out vec4 fragColor;

float quantizedFalloff(float dist, float radius) {
  float r = max(radius, 0.001);
  float t = clamp(1.0 - dist / r, 0.0, 1.0);
  float smoothAtt = t * t * (3.0 - 2.0 * t);
  float bands = 6.0;
  float stepped = floor(smoothAtt * bands) / bands;
  float frac = fract(smoothAtt * bands);
  float softStep = stepped + smoothstep(0.32, 0.68, frac) / bands;
  return mix(smoothAtt, softStep, 0.55);
}

vec3 extractEmissive(vec3 col) {
  float maxC = max(col.r, max(col.g, col.b));
  float minC = min(col.r, min(col.g, col.b));
  float sat = maxC > 0.001 ? (maxC - minC) / maxC : 0.0;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float chromaGlow = smoothstep(0.74, 0.96, maxC * (0.38 + 0.62 * sat));
  float whiteHotGlow = smoothstep(0.95, 1.0, luma);
  float mask = max(chromaGlow, whiteHotGlow * 0.55);
  return col * mask;
}

vec3 sampleSelectiveBloom(vec2 uv, vec2 texel) {
  vec2 inner = texel * 2.5;
  vec2 outer = texel * 4.2;
  vec3 acc = vec3(0.0);
  acc += extractEmissive(texture(uSceneTex, uv + vec2(inner.x, 0.0)).rgb) * 0.15;
  acc += extractEmissive(texture(uSceneTex, uv - vec2(inner.x, 0.0)).rgb) * 0.15;
  acc += extractEmissive(texture(uSceneTex, uv + vec2(0.0, inner.y)).rgb) * 0.15;
  acc += extractEmissive(texture(uSceneTex, uv - vec2(0.0, inner.y)).rgb) * 0.15;
  acc += extractEmissive(texture(uSceneTex, uv + vec2(outer.x, outer.y)).rgb) * 0.10;
  acc += extractEmissive(texture(uSceneTex, uv + vec2(-outer.x, outer.y)).rgb) * 0.10;
  acc += extractEmissive(texture(uSceneTex, uv + vec2(outer.x, -outer.y)).rgb) * 0.10;
  acc += extractEmissive(texture(uSceneTex, uv + vec2(-outer.x, -outer.y)).rgb) * 0.10;
  return acc;
}

vec3 computeAtmosphere(vec2 uv) {
  float skyFade = smoothstep(0.92, 0.08, uv.y);
  if (uAtmoMode == 0) {
    float coord = uv.x + uv.y * 0.52 + uCamX * 0.00025;
    float s1 = pow(0.5 + 0.5 * sin(coord * 14.0 + uTime * 0.25), 2.0);
    float s2 = 0.5 + 0.5 * sin(coord * 6.0 - uTime * 0.18 + 1.1);
    float shaft = s1 * s2 * skyFade;
    return uAtmoColor * (shaft * uAtmoStrength);
  }
  if (uAtmoMode == 1) {
    float coord = uv.x - uv.y * 0.45 + uCamX * 0.00022;
    float rays = pow(0.5 + 0.5 * sin(coord * 16.0 + uTime * 0.32), 2.0) * skyFade;
    float mist = smoothstep(0.38, 0.78, uv.y) * smoothstep(0.96, 0.64, uv.y);
    float shimmer = 0.55 + 0.45 * sin(uv.x * 22.0 + uTime * 0.9);
    return uAtmoColor * ((rays * 0.75 + mist * shimmer * 0.35) * uAtmoStrength);
  }
  if (uAtmoMode == 2) {
    float slant = uv.x * 24.0 + uv.y * 7.5 - uTime * 2.6 + uCamX * 0.00045;
    float gleam = pow(0.5 + 0.5 * sin(slant), 4.0) * (0.5 + 0.5 * sin(uv.y * 12.0 - uTime * 1.4));
    float hueMix = 0.5 + 0.5 * sin(uv.x * 6.0 + uTime * 0.6);
    vec3 neonTint = mix(uAtmoColor, vec3(1.0, 0.22, 0.68), hueMix * 0.48);
    float wetGround = smoothstep(0.76, 0.96, uv.y) * 0.55;
    return neonTint * ((gleam * 0.65 + wetGround) * uAtmoStrength);
  }
  if (uAtmoMode == 3) {
    float slant = uv.x * 20.0 + uv.y * 6.0 - uTime * 3.2 + uCamX * 0.0004;
    float rain = pow(0.5 + 0.5 * sin(slant), 3.0) * skyFade;
    float seaMist = smoothstep(0.72, 0.95, uv.y) * 0.45;
    return uAtmoColor * ((rain * 0.65 + seaMist) * uAtmoStrength);
  }
  float drift = 0.5 + 0.5 * sin(uv.x * 11.0 + uCamX * 0.0003 + uTime * 0.7) * cos(uv.y * 9.0 - uTime * 0.55);
  float band = smoothstep(0.14, 0.55, uv.y) * smoothstep(0.95, 0.62, uv.y);
  float bioHue = 0.5 + 0.5 * sin(uv.x * 5.0 - uTime * 0.4);
  vec3 bioTint = mix(uAtmoColor, vec3(0.78, 0.36, 1.0), bioHue * 0.40);
  return bioTint * (drift * band * uAtmoStrength);
}

vec3 softShoulder(vec3 col) {
  float peak = max(col.r, max(col.g, col.b));
  if (peak <= 0.78) return col;
  float over = peak - 0.78;
  float compressedPeak = 0.78 + 0.16 * (over / (0.28 + over));
  vec3 huePreserved = col * (compressedPeak / peak);
  vec3 perChanBase = min(col, vec3(0.78));
  vec3 perChanOver = max(col - vec3(0.78), vec3(0.0));
  vec3 perChan = perChanBase + 0.16 * (perChanOver / (vec3(0.28) + perChanOver));
  return mix(huePreserved, perChan, 0.25);
}

vec2 distortShockwaves(vec2 uv, float aspectY) {
  vec2 totalOffset = vec2(0.0);
  int swCount = clamp(uShockwaveCount, 0, MAX_SHOCKWAVES);
  for (int i = 0; i < MAX_SHOCKWAVES; i++) {
    if (i >= swCount) break;
    vec4 sw = uShockwaves[i];
    vec2 delta = vec2(uv.x - sw.x, (uv.y - sw.y) * aspectY);
    float dist = length(delta);
    float radius = max(sw.z, 0.001);
    float band = 0.038;
    float ringDist = dist - radius;
    if (abs(ringDist) < band && dist > 0.0005) {
      float wave = 1.0 - abs(ringDist) / band;
      float pulse = sin((ringDist / band) * 3.14159265);
      vec2 dir = delta / dist;
      vec2 uvDir = vec2(dir.x, dir.y / max(aspectY, 0.001));
      totalOffset += uvDir * (pulse * wave * 0.014 * sw.w);
    }
  }
  return clamp(uv + totalOffset, vec2(0.0), vec2(1.0));
}

vec3 applyWaterReflection(vec2 sampleUv, vec3 sceneRgb, vec3 centerRgb) {
  if (uWaterRegion.w < 0.5) {
    return sceneRgb;
  }
  float seaStartUV = uWaterRegion.x;
  float seaEndUV = uWaterRegion.y;
  float waterTopUV = uWaterRegion.z;
  if (sampleUv.x < seaStartUV || sampleUv.x > seaEndUV || sampleUv.y <= waterTopUV) {
    return sceneRgb;
  }
  bool isWater = (centerRgb.b - centerRgb.r > 0.095) &&
                 (centerRgb.b - centerRgb.g > 0.02) &&
                 (centerRgb.b < 0.82);
  if (!isWater) {
    return sceneRgb;
  }

  float depth = clamp((sampleUv.y - waterTopUV) / max(1.0 - waterTopUV, 0.001), 0.0, 1.0);
  float pixelY = floor(sampleUv.y * 288.0) / 288.0;
  float waveRow = pixelY * 288.0;
  float ripple = sin(waveRow * 0.65 - uTime * 5.2 + uCamX * 0.03) * 0.0045
               + sin(waveRow * 1.35 + uTime * 8.1 - sampleUv.x * 18.0) * 0.0022;
  float rippleAmp = 0.35 + 0.65 * depth;

  float mirroredY = waterTopUV - (pixelY - waterTopUV) * 1.80;
  vec2 reflectUv = vec2(
    clamp(sampleUv.x + ripple * rippleAmp, 0.0, 1.0),
    clamp(mirroredY, 0.0, waterTopUV)
  );
  vec3 reflected = texture(uSceneTex, reflectUv).rgb;

  vec3 deepWaterTint = mix(vec3(0.08, 0.30, 0.44), vec3(0.03, 0.10, 0.20), depth);
  vec3 tintedReflect = reflected * vec3(0.56, 0.82, 0.96) + deepWaterTint * 0.20;
  float reflectStrength = (1.0 - smoothstep(0.06, 0.96, depth)) * 0.58;

  float pixelX = floor(sampleUv.x * 512.0 + uCamX);
  float cellX = floor(pixelX * 0.125);
  float rowId = floor(waveRow);
  float h1 = fract(sin(dot(vec2(cellX, rowId), vec2(127.1, 311.7))) * 43758.5453);
  float h2 = fract(sin(dot(vec2(cellX + 19.0, rowId * 2.3), vec2(269.5, 183.3))) * 43758.5453);
  float bandGate = step(0.62, fract(sin(rowId * 17.3 + 4.1) * 9137.5));
  float cellGate = step(0.45, h1);
  float twinkleWave = 0.5 + 0.5 * sin(uTime * (2.0 + h2 * 3.2) + h1 * 6.2831853 + sampleUv.x * 7.0);
  float twinkle = pow(twinkleWave, 4.0) * bandGate * cellGate;
  float glint = smoothstep(0.35, 0.95, twinkle) * (1.0 - depth * 0.70);

  float sunsetCol = 0.0;
  if (uAtmoMode == 0) {
    float bgScroll = mod(uCamX * 0.42, 1024.0);
    float tileX = mod(sampleUv.x * 512.0 + bgScroll, 1024.0);
    float d1 = abs(tileX - 435.0);
    float d2 = abs(tileX - 589.0);
    float sunDist = min(min(d1, d2), 1024.0 - max(d1, d2));
    sunsetCol = 1.0 - smoothstep(14.0, 56.0, sunDist);
  }
  vec3 coolGlint = vec3(0.72, 0.94, 1.0);
  vec3 warmGlint = vec3(1.0, 0.78, 0.48);
  vec3 glintColor = mix(coolGlint, warmGlint, sunsetCol * 0.85);

  vec3 waterOut = mix(sceneRgb, tintedReflect, reflectStrength) + glintColor * (glint * 0.22);
  return clamp(waterOut, 0.0, 1.0);
}

void main() {
  vec4 uiColor = texture(uUiTex, vUv);

  if (uFxPreset == 0) {
    vec4 rawScene = texture(uSceneTex, vUv);
    vec3 rawComposite = rawScene.rgb * (1.0 - uiColor.a) + uiColor.rgb;
    fragColor = vec4(rawComposite, 1.0);
    return;
  }

  float aspectY = uSceneResolution.y / max(uSceneResolution.x, 1.0);
  vec2 sampleUv = distortShockwaves(vUv, aspectY);
  vec4 sceneCenter = texture(uSceneTex, sampleUv);
  vec3 sceneRgb = sceneCenter.rgb;

  if (uChromaPulse > 0.001) {
    vec2 chromaShift = ((sampleUv - vec2(0.5)) * 0.0085 + vec2(0.0035, 0.0)) * clamp(uChromaPulse, 0.0, 1.0);
    sceneRgb.r = texture(uSceneTex, clamp(sampleUv + chromaShift, vec2(0.0), vec2(1.0))).r;
    sceneRgb.b = texture(uSceneTex, clamp(sampleUv - chromaShift, vec2(0.0), vec2(1.0))).b;
  }

  sceneRgb = applyWaterReflection(sampleUv, sceneRgb, sceneCenter.rgb);

  vec2 logicalGrid = vec2(512.0, 288.0);
  vec2 lightUv = (floor(sampleUv * logicalGrid) + 0.5) / logicalGrid;

  vec3 lightAccum = vec3(0.0);
  int count = clamp(uLightCount, 0, MAX_LIGHTS);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= count) break;
    vec2 delta = vec2(lightUv.x - uLightPos[i].x, (lightUv.y - uLightPos[i].y) * aspectY);
    float dist = length(delta);
    float att = quantizedFalloff(dist, uLightParam[i].x);
    lightAccum += uLightColor[i] * (att * uLightParam[i].y);
  }

  float lightPeak = max(lightAccum.r, max(lightAccum.g, lightAccum.b));
  vec3 kneeLight = lightAccum / (vec3(1.0) + lightAccum * 0.9);
  vec3 hueLight = lightPeak > 0.0001 ? lightAccum / (1.0 + lightPeak * 1.15) : vec3(0.0);
  vec3 cappedLight = mix(kneeLight, hueLight, 0.72) * clamp(uFlashScale, 0.25, 1.0);

  vec3 ambient = uAmbientTint * clamp(uShadowFloor, 0.55, 0.95);
  vec3 litScene = sceneRgb * (ambient + cappedLight * 0.68) + cappedLight * 0.04;

  vec2 texel = 1.0 / max(uSceneResolution, vec2(1.0));
  vec3 rawBloom = sampleSelectiveBloom(sampleUv, texel) * uBloomStrength;
  vec3 bloom = rawBloom / (vec3(1.0) + rawBloom * 0.85);
  vec3 atmo = computeAtmosphere(lightUv);

  vec3 shaded = softShoulder(litScene + bloom + atmo);
  vec3 composited = shaded * (1.0 - uiColor.a) + uiColor.rgb;

  if (uFxPreset == 2) {
    float scanLine = mod(floor(vUv.y * (uSceneResolution.y * 0.5)), 2.0);
    float scanFactor = mix(1.0, 0.88, scanLine);
    vec2 vigDelta = vUv - vec2(0.5);
    float vigDist = dot(vigDelta, vigDelta);
    float vignette = clamp(1.0 - vigDist * 0.42, 0.78, 1.0);
    composited *= scanFactor * vignette;
  }

  fragColor = vec4(clamp(composited, 0.0, 1.0), 1.0);
}
`;

export function normalizeFxPreset(preset, fallback = 'FULL') {
  if (typeof preset !== 'string') return fallback;
  const upper = preset.trim().toUpperCase();
  return FX_PRESETS.includes(upper) ? upper : fallback;
}

export function syncScanlinesOverlay(preset, webglActive) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
    return;
  }
  const el = document.getElementById('scanlines');
  if (!el || !el.style) return;
  const showCssScanlines = !webglActive && normalizeFxPreset(preset, 'FULL') === 'FULL';
  el.style.display = showCssScanlines ? '' : 'none';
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

function getArrayUniformLocation(getUniformLocation, name) {
  const loc = getUniformLocation(name);
  return loc !== null ? loc : getUniformLocation(`${name}[0]`);
}

function resolveFloatBuffer(source, staging, expectedLength) {
  if (source instanceof Float32Array && source.length === expectedLength) {
    return source;
  }
  staging.fill(0);
  if (source && typeof source.length === 'number') {
    const count = Math.min(expectedLength, source.length);
    for (let i = 0; i < count; i++) {
      const val = Number(source[i]);
      staging[i] = Number.isFinite(val) ? val : 0;
    }
  }
  return staging;
}

function uploadLightingUniforms(
  gl,
  getUniformLocation,
  frameParams,
  lightCount,
  preset,
  staging,
  flashScale = 1
) {
  const camX = Number(frameParams?.camX ?? G.camX ?? 0);
  const uCamX = getUniformLocation('uCamX');
  if (uCamX !== null) {
    gl.uniform1f(uCamX, Number.isFinite(camX) ? camX : 0);
  }

  const uFlashScale = getUniformLocation('uFlashScale');
  if (uFlashScale !== null) {
    gl.uniform1f(uFlashScale, flashScale);
  }

  const effectiveLights = preset === 'RAW' ? 0 : lightCount;
  const uLightCount = getUniformLocation('uLightCount');
  if (uLightCount !== null) {
    gl.uniform1i(uLightCount, effectiveLights);
  }

  if (preset === 'RAW') return;

  if (effectiveLights > 0 && frameParams?.lights) {
    const uLightPos = getArrayUniformLocation(getUniformLocation, 'uLightPos');
    const uLightColor = getArrayUniformLocation(getUniformLocation, 'uLightColor');
    const uLightParam = getArrayUniformLocation(getUniformLocation, 'uLightParam');

    if (uLightPos !== null) {
      gl.uniform2fv(
        uLightPos,
        resolveFloatBuffer(frameParams.lights.positions, staging.positions, MAX_LIGHTS * 2)
      );
    }
    if (uLightColor !== null) {
      gl.uniform3fv(
        uLightColor,
        resolveFloatBuffer(frameParams.lights.colors, staging.colors, MAX_LIGHTS * 3)
      );
    }
    if (uLightParam !== null) {
      gl.uniform2fv(
        uLightParam,
        resolveFloatBuffer(frameParams.lights.params, staging.params, MAX_LIGHTS * 2)
      );
    }
  }

  const timeVal = Number(frameParams?.time ?? G.time ?? 0);
  const biomeVal = frameParams?.biome ?? G.currentBiome;
  const atmo = frameParams?.atmosphere || getBiomeAtmosphere(biomeVal, Number.isFinite(timeVal) ? timeVal : 0);

  const uAmbientTint = getUniformLocation('uAmbientTint');
  const uShadowFloor = getUniformLocation('uShadowFloor');
  const uBloomStrength = getUniformLocation('uBloomStrength');
  const uAtmoMode = getUniformLocation('uAtmoMode');
  const uAtmoColor = getUniformLocation('uAtmoColor');
  const uAtmoStrength = getUniformLocation('uAtmoStrength');

  if (uAmbientTint !== null) {
    gl.uniform3f(
      uAmbientTint,
      atmo.ambientTint?.[0] ?? 1.0,
      atmo.ambientTint?.[1] ?? 1.0,
      atmo.ambientTint?.[2] ?? 1.0
    );
  }
  if (uShadowFloor !== null) {
    gl.uniform1f(uShadowFloor, Number.isFinite(atmo.shadowFloor) ? atmo.shadowFloor : 0.78);
  }
  if (uBloomStrength !== null) {
    const baseBloom = Number.isFinite(atmo.bloomStrength) ? atmo.bloomStrength : 0.45;
    gl.uniform1f(uBloomStrength, baseBloom * flashScale);
  }
  if (uAtmoMode !== null) {
    gl.uniform1i(uAtmoMode, Number.isInteger(atmo.modeCode) ? atmo.modeCode : 0);
  }
  if (uAtmoColor !== null) {
    gl.uniform3f(
      uAtmoColor,
      atmo.atmoColor?.[0] ?? 1.0,
      atmo.atmoColor?.[1] ?? 0.8,
      atmo.atmoColor?.[2] ?? 0.5
    );
  }
  if (uAtmoStrength !== null) {
    gl.uniform1f(uAtmoStrength, Number.isFinite(atmo.atmoStrength) ? atmo.atmoStrength : 0.14);
  }
}

function uploadPostFxUniforms(
  gl,
  getUniformLocation,
  waterRegion,
  shockwaves,
  chromaPulse,
  preset,
  stagingShockwaves
) {
  const uWaterRegion = getUniformLocation('uWaterRegion');
  const uShockwaveCount = getUniformLocation('uShockwaveCount');
  const uChromaPulse = getUniformLocation('uChromaPulse');

  if (preset === 'RAW') {
    if (uWaterRegion !== null) {
      gl.uniform4f(uWaterRegion, 0, 0, waterRegion.waterTopUV ?? 0.84, 0);
    }
    if (uShockwaveCount !== null) gl.uniform1i(uShockwaveCount, 0);
    if (uChromaPulse !== null) gl.uniform1f(uChromaPulse, 0);
    return;
  }

  if (uWaterRegion !== null) {
    gl.uniform4f(
      uWaterRegion,
      waterRegion.seaStartUV ?? 0,
      waterRegion.seaEndUV ?? 0,
      waterRegion.waterTopUV ?? 0.84,
      waterRegion.waterActive ?? 0
    );
  }

  const swCount = Math.max(0, Math.min(MAX_SHOCKWAVES, shockwaves?.count ?? 0));
  if (uShockwaveCount !== null) {
    gl.uniform1i(uShockwaveCount, swCount);
  }
  if (swCount > 0 && shockwaves?.data) {
    const uShockwaves = getArrayUniformLocation(getUniformLocation, 'uShockwaves');
    if (uShockwaves !== null) {
      gl.uniform4fv(
        uShockwaves,
        resolveFloatBuffer(shockwaves.data, stagingShockwaves, MAX_SHOCKWAVES * 4)
      );
    }
  }
  if (uChromaPulse !== null) {
    gl.uniform1f(uChromaPulse, chromaPulse);
  }
}

export function createRenderPipeline(displayCanvas, options = {}) {
  const offScene = createOffscreenSurface(OFFSCREEN_WIDTH, OFFSCREEN_HEIGHT);
  const offUi = createOffscreenSurface(OFFSCREEN_WIDTH, OFFSCREEN_HEIGHT);
  const hasOffscreen = Boolean(offScene.canvas && offScene.ctx && offUi.canvas && offUi.ctx);

  let displayWidth = Math.max(1, Number(displayCanvas?.width) || OFFSCREEN_WIDTH);
  let displayHeight = Math.max(1, Number(displayCanvas?.height) || OFFSCREEN_HEIGHT);
  let currentPreset = normalizeFxPreset(G.fxPreset, 'FULL');
  let lastLightCount = 0;
  let lastShockwaveCount = 0;
  let lastChromaPulse = 0;
  let lastReduceFlashing = Boolean(G.reduceFlashing);
  let lastWaterRegion = computeWaterRegion(G.currentBiome, G.camX);
  G.fxPreset = currentPreset;

  const stagingLights = {
    positions: new Float32Array(MAX_LIGHTS * 2),
    colors: new Float32Array(MAX_LIGHTS * 3),
    params: new Float32Array(MAX_LIGHTS * 2)
  };
  const stagingShockwaves = new Float32Array(MAX_SHOCKWAVES * 4);

  const glState = hasOffscreen ? initWebGL2(displayCanvas, options) : null;
  const webglAvailable = Boolean(glState);
  const backend = webglAvailable ? 'webgl2' : 'canvas2d';
  G.renderBackend = backend;
  syncScanlinesOverlay(currentPreset, webglAvailable);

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
    syncScanlinesOverlay(currentPreset, webglAvailable);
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
      webglAvailable,
      lastLightCount,
      lastShockwaveCount,
      lastChromaPulse,
      reduceFlashing: lastReduceFlashing,
      waterRegion: { ...lastWaterRegion }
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
    const rawLightCount =
      frameParams?.lights && Number.isFinite(Number(frameParams.lights.count))
        ? Math.floor(Number(frameParams.lights.count))
        : 0;
    lastLightCount = Math.max(0, Math.min(MAX_LIGHTS, rawLightCount));

    const camXVal = Number(frameParams?.camX ?? G.camX ?? 0);
    const biomeVal = frameParams?.biome ?? G.currentBiome;
    const waterRegion = frameParams?.waterRegion || computeWaterRegion(biomeVal, Number.isFinite(camXVal) ? camXVal : 0);
    lastWaterRegion = waterRegion;

    const shockwaves = frameParams?.shockwaves || collectFrameShockwaves(G);
    const rawSwCount = Number.isFinite(Number(shockwaves?.count))
      ? Math.floor(Number(shockwaves.count))
      : 0;
    lastShockwaveCount = Math.max(0, Math.min(MAX_SHOCKWAVES, rawSwCount));

    const reduceFlashing =
      frameParams && frameParams.reduceFlashing !== undefined
        ? Boolean(frameParams.reduceFlashing)
        : Boolean(G.reduceFlashing);
    lastReduceFlashing = reduceFlashing;
    const rawFlashScale = Number(frameParams?.flashScale);
    const flashScale = Number.isFinite(rawFlashScale)
      ? Math.max(0, Math.min(1, rawFlashScale))
      : reduceFlashing
      ? 0.5
      : 1.0;

    const rawChroma = Number(frameParams?.chromaPulse ?? G.chromaPulse ?? 0);
    const clampedChroma = Number.isFinite(rawChroma) ? Math.min(1, Math.max(0, rawChroma)) : 0;
    lastChromaPulse = clampedChroma * flashScale;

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

      uploadLightingUniforms(
        gl,
        getUniformLocation,
        frameParams,
        lastLightCount,
        currentPreset,
        stagingLights,
        flashScale
      );
      uploadPostFxUniforms(
        gl,
        getUniformLocation,
        waterRegion,
        shockwaves,
        lastChromaPulse,
        currentPreset,
        stagingShockwaves
      );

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
