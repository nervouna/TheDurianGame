export const MAX_ACTIVE_VOICES = 48;
export const MUFFLE_OPEN_HZ = 20000;
export const MUFFLE_CLOSED_HZ = 650;
export const MIN_AUDIO_PARAM_EXP = 0.0001;

const DEFAULT_DELAY_WET = 0.28;
const DEFAULT_REVERB_WET = 0.24;
const NOISE_BUFFER_SECONDS = 2.0;
const METALLIC_BUFFER_SECONDS = 1.5;
const REVERB_IR_SECONDS = 1.15;
const WAVESHAPER_SAMPLES = 2048;

const VALID_FILTER_TYPES = new Set([
  'lowpass',
  'highpass',
  'bandpass',
  'notch',
  'peaking',
  'lowshelf',
  'highshelf',
  'allpass'
]);

const VALID_OSC_TYPES = new Set([
  'sine',
  'triangle',
  'sawtooth',
  'square'
]);

export function clampAudioParam(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function createDeterministicRng(seed = 0x51a7beef) {
  let state = (seed >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function createOverdriveCurve(drive = 3.5, asymmetry = 0.15, samples = WAVESHAPER_SAMPLES) {
  const count = Math.max(64, Math.floor(samples));
  const curve = new Float32Array(count);
  const norm = Math.tanh(drive + Math.abs(asymmetry));
  for (let i = 0; i < count; i++) {
    const x = (i * 2) / (count - 1) - 1;
    curve[i] = Math.tanh(x * drive + asymmetry * x * x) / norm;
  }
  return curve;
}

export function createBitCrushCurve(steps = 16, samples = WAVESHAPER_SAMPLES) {
  const count = Math.max(64, Math.floor(samples));
  const levels = Math.max(2, Math.floor(steps));
  const curve = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (i * 2) / (count - 1) - 1;
    curve[i] = Math.max(-1, Math.min(1, Math.round(x * levels) / levels));
  }
  return curve;
}

export function createRoomImpulseBuffer(ctx, durationSec = REVERB_IR_SECONDS, decayRate = 4.8, allocateBuffer = null) {
  const sampleRate = clampAudioParam(ctx?.sampleRate, 8000, 192000, 44100);
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const alloc = allocateBuffer || ((ch, len, sr) => ctx.createBuffer(ch, len, sr));
  const buffer = alloc(2, length, sampleRate);
  const rng = createDeterministicRng(0x9e3779b9);
  const fadeSamples = Math.max(1, Math.floor(sampleRate * 0.005));
  const earlyTaps = [
    { ms: 7, gain: 0.42, pan: -0.4 },
    { ms: 14, gain: 0.34, pan: 0.45 },
    { ms: 23, gain: 0.28, pan: -0.25 },
    { ms: 34, gain: 0.22, pan: 0.3 },
    { ms: 48, gain: 0.16, pan: -0.15 }
  ];

  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < length; i++) {
    const t = i / length;
    const env = Math.exp(-decayRate * t) * Math.min(1, i / fadeSamples);
    const whiteL = rng() * 2 - 1;
    const whiteR = rng() * 2 - 1;
    const damp = 0.35 + 0.5 * (1 - t);
    lpL = lpL * (1 - damp) + whiteL * damp;
    lpR = lpR * (1 - damp) + whiteR * damp;
    left[i] = lpL * env * 0.24;
    right[i] = lpR * env * 0.24;
  }

  for (const tap of earlyTaps) {
    const idx = Math.floor((tap.ms / 1000) * sampleRate);
    if (idx >= 0 && idx < length) {
      const gainL = tap.gain * (0.5 - tap.pan * 0.4);
      const gainR = tap.gain * (0.5 + tap.pan * 0.4);
      left[idx] = Math.max(-1, Math.min(1, left[idx] + gainL));
      right[idx] = Math.max(-1, Math.min(1, right[idx] + gainR));
    }
  }

  return buffer;
}

function getSafeMaxFreq(ctx) {
  const sr = clampAudioParam(ctx?.sampleRate, 8000, 192000, 44100);
  return Math.min(20000, sr * 0.46);
}

function clampFreq(ctx, freq, fallback = 440) {
  return clampAudioParam(freq, 20, getSafeMaxFreq(ctx), fallback);
}

function clampExp(value) {
  return Math.max(MIN_AUDIO_PARAM_EXP, clampAudioParam(value, MIN_AUDIO_PARAM_EXP, 100000, MIN_AUDIO_PARAM_EXP));
}

function safeSetValue(param, value, time) {
  if (!param) return;
  const v = clampAudioParam(value, -100000, 100000, 0);
  if (typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(v, time);
  } else {
    param.value = v;
  }
}

function safeExpRamp(param, value, time) {
  if (!param) return;
  const v = clampExp(value);
  if (typeof param.exponentialRampToValueAtTime === 'function') {
    param.exponentialRampToValueAtTime(v, time);
  } else {
    param.value = v;
  }
}

function safeLinearRamp(param, value, time) {
  if (!param) return;
  const v = clampAudioParam(value, -100000, 100000, 0);
  if (typeof param.linearRampToValueAtTime === 'function') {
    param.linearRampToValueAtTime(v, time);
  } else {
    param.value = v;
  }
}

function safeSetTarget(param, target, startTime, timeConstant) {
  if (!param) return;
  const v = clampAudioParam(target, 0, 100000, 0);
  const tau = Math.max(0.001, clampAudioParam(timeConstant, 0.001, 10, 0.015));
  if (typeof param.cancelScheduledValues === 'function') {
    param.cancelScheduledValues(startTime);
  }
  if (typeof param.setTargetAtTime === 'function') {
    param.setTargetAtTime(v, startTime, tau);
  } else {
    param.value = v;
  }
}

function resolveAudioContextClass() {
  if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    return window.AudioContext || window.webkitAudioContext;
  }
  if (typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext)) {
    return globalThis.AudioContext || globalThis.webkitAudioContext;
  }
  return null;
}

export class DSPSynth {
  static MAX_ACTIVE_VOICES = MAX_ACTIVE_VOICES;

  constructor(options = {}) {
    this._providedCtx = options.audioContext || null;
    this._AudioContextClass = options.AudioContextClass || null;
    this.maxVoices = Math.max(1, Math.floor(clampAudioParam(options.maxVoices, 1, 256, MAX_ACTIVE_VOICES)));
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.masterVolume = 1.0;
    this.muffled = false;

    this._nominalDelayWet = DEFAULT_DELAY_WET;
    this._nominalReverbWet = DEFAULT_REVERB_WET;

    this.masterGain = null;
    this.masterLimiter = null;
    this.muffleFilter = null;
    this.dryBus = null;
    this.buses = {};

    this.delaySendBus = null;
    this.delayToneFilter = null;
    this.delayL = null;
    this.delayR = null;
    this.delayFeedbackL = null;
    this.delayFeedbackR = null;
    this.delayMerger = null;
    this.delayWetGain = null;

    this.reverbSendBus = null;
    this.reverbConvolver = null;
    this.reverbWetGain = null;

    this.buffers = {
      whiteNoise: null,
      pinkNoise: null,
      metallicNoise: null,
      reverbIR: null
    };
    this.curves = {
      overdrive: null,
      heavyDrive: null,
      bitCrush: null
    };

    this._activeVoices = new Map();
    this._voiceSeq = 0;
    this._peakVoices = 0;
    this._createdVoices = 0;
    this._disposedVoices = 0;
    this._bufferAllocations = 0;
    this._noiseCursor = 0;
  }

  isReady() {
    return Boolean(this.ready && this.ctx && this.ctx.state !== 'closed');
  }

  init(providedCtx = null) {
    if (this.isReady()) {
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    let ctx = providedCtx || this._providedCtx || null;
    if (!ctx) {
      const AudioCtx = this._AudioContextClass || resolveAudioContextClass();
      if (!AudioCtx) return false;
      try {
        ctx = new AudioCtx();
      } catch (_) {
        return false;
      }
    }

    if (!ctx || typeof ctx.createGain !== 'function' || typeof ctx.createBuffer !== 'function') {
      return false;
    }

    this.ctx = ctx;
    this._buildBusArchitecture();
    this._bakeReusableAssets();
    this.ready = true;

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  _allocateBuffer(channels, length, sampleRate) {
    const buffer = this.ctx.createBuffer(channels, length, sampleRate);
    this._bufferAllocations += 1;
    return buffer;
  }

  _buildBusArchitecture() {
    const ctx = this.ctx;
    const now = ctx.currentTime || 0;

    this.masterGain = ctx.createGain();
    safeSetValue(this.masterGain.gain, this.muted ? 0 : this.masterVolume, now);
    this.masterGain.connect(ctx.destination);

    if (typeof ctx.createDynamicsCompressor === 'function') {
      this.masterLimiter = ctx.createDynamicsCompressor();
      safeSetValue(this.masterLimiter.threshold, -3, now);
      safeSetValue(this.masterLimiter.knee, 2, now);
      safeSetValue(this.masterLimiter.ratio, 20, now);
      safeSetValue(this.masterLimiter.attack, 0.002, now);
      safeSetValue(this.masterLimiter.release, 0.08, now);
      this.masterLimiter.connect(this.masterGain);
    } else {
      this.masterLimiter = ctx.createGain();
      safeSetValue(this.masterLimiter.gain, 1.0, now);
      this.masterLimiter.connect(this.masterGain);
    }

    this.muffleFilter = ctx.createBiquadFilter();
    this.muffleFilter.type = 'lowpass';
    safeSetValue(this.muffleFilter.Q, 0.707, now);
    const initialCutoff = clampFreq(ctx, this.muffled ? MUFFLE_CLOSED_HZ : MUFFLE_OPEN_HZ, 20000);
    safeSetValue(this.muffleFilter.frequency, initialCutoff, now);
    this.muffleFilter.connect(this.masterLimiter);

    this.dryBus = ctx.createGain();
    safeSetValue(this.dryBus.gain, 1.0, now);
    this.dryBus.connect(this.muffleFilter);

    const busGains = {
      sfx: 1.0,
      bgm: 0.88,
      drums: 0.94,
      lead: 0.86,
      bass: 0.92,
      guitar: 0.86,
      pad: 0.82
    };
    this.buses = {};
    for (const [name, level] of Object.entries(busGains)) {
      const bus = ctx.createGain();
      safeSetValue(bus.gain, level, now);
      bus.connect(this.dryBus);
      this.buses[name] = bus;
    }

    this._buildDelayBus(now);
    this._buildReverbBus(now);
  }

  _buildDelayBus(now) {
    const ctx = this.ctx;
    this.delaySendBus = ctx.createGain();
    safeSetValue(this.delaySendBus.gain, 1.0, now);

    this.delayToneFilter = ctx.createBiquadFilter();
    this.delayToneFilter.type = 'lowpass';
    safeSetValue(this.delayToneFilter.frequency, clampFreq(ctx, 3200, 3200), now);
    safeSetValue(this.delayToneFilter.Q, 0.65, now);

    this.delayWetGain = ctx.createGain();
    safeSetValue(this.delayWetGain.gain, this.muted ? 0 : this._nominalDelayWet, now);
    this.delayWetGain.connect(this.muffleFilter);

    if (typeof ctx.createDelay === 'function') {
      this.delayL = ctx.createDelay(1.0);
      this.delayR = ctx.createDelay(1.0);
      safeSetValue(this.delayL.delayTime, 0.21, now);
      safeSetValue(this.delayR.delayTime, 0.27, now);

      this.delayFeedbackL = ctx.createGain();
      this.delayFeedbackR = ctx.createGain();
      safeSetValue(this.delayFeedbackL.gain, 0.34, now);
      safeSetValue(this.delayFeedbackR.gain, 0.31, now);

      this.delaySendBus.connect(this.delayToneFilter);
      this.delayToneFilter.connect(this.delayL);
      this.delayL.connect(this.delayFeedbackL);
      this.delayFeedbackL.connect(this.delayR);
      this.delayR.connect(this.delayFeedbackR);
      this.delayFeedbackR.connect(this.delayToneFilter);

      if (typeof ctx.createChannelMerger === 'function') {
        this.delayMerger = ctx.createChannelMerger(2);
        this.delayL.connect(this.delayMerger, 0, 0);
        this.delayR.connect(this.delayMerger, 0, 1);
        this.delayMerger.connect(this.delayWetGain);
      } else {
        this.delayL.connect(this.delayWetGain);
        this.delayR.connect(this.delayWetGain);
      }
    } else {
      this.delayL = null;
      this.delayR = null;
      this.delayFeedbackL = null;
      this.delayFeedbackR = null;
      this.delayMerger = null;
      this.delaySendBus.connect(this.delayToneFilter);
      this.delayToneFilter.connect(this.delayWetGain);
    }
  }

  _buildReverbBus(now) {
    const ctx = this.ctx;
    this.reverbSendBus = ctx.createGain();
    safeSetValue(this.reverbSendBus.gain, 1.0, now);

    this.reverbWetGain = ctx.createGain();
    safeSetValue(this.reverbWetGain.gain, this.muted ? 0 : this._nominalReverbWet, now);
    this.reverbWetGain.connect(this.muffleFilter);

    this.buffers.reverbIR = createRoomImpulseBuffer(
      ctx,
      REVERB_IR_SECONDS,
      4.8,
      (ch, len, sr) => this._allocateBuffer(ch, len, sr)
    );

    if (typeof ctx.createConvolver === 'function') {
      this.reverbConvolver = ctx.createConvolver();
      this.reverbConvolver.normalize = false;
      this.reverbConvolver.buffer = this.buffers.reverbIR;
      this.reverbSendBus.connect(this.reverbConvolver);
      this.reverbConvolver.connect(this.reverbWetGain);
    } else {
      this.reverbConvolver = ctx.createGain();
      safeSetValue(this.reverbConvolver.gain, 0.35, now);
      this.reverbSendBus.connect(this.reverbConvolver);
      this.reverbConvolver.connect(this.reverbWetGain);
    }
  }

  _bakeReusableAssets() {
    const ctx = this.ctx;
    const sr = clampAudioParam(ctx.sampleRate, 8000, 192000, 44100);
    const rng = createDeterministicRng(0x1337cafe);

    const whiteLen = Math.max(1, Math.floor(sr * NOISE_BUFFER_SECONDS));
    const whiteBuf = this._allocateBuffer(1, whiteLen, sr);
    const whiteData = whiteBuf.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      whiteData[i] = rng() * 2 - 1;
    }
    this.buffers.whiteNoise = whiteBuf;

    const pinkBuf = this._allocateBuffer(1, whiteLen, sr);
    const pinkData = pinkBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let maxPink = 0.001;
    for (let i = 0; i < whiteLen; i++) {
      const w = rng() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
      pinkData[i] = sample;
      const abs = Math.abs(sample);
      if (abs > maxPink) maxPink = abs;
    }
    const pinkScale = 0.9 / maxPink;
    for (let i = 0; i < whiteLen; i++) {
      pinkData[i] *= pinkScale;
    }
    this.buffers.pinkNoise = pinkBuf;

    const metalLen = Math.max(1, Math.floor(sr * METALLIC_BUFFER_SECONDS));
    const metalBuf = this._allocateBuffer(1, metalLen, sr);
    const metalData = metalBuf.getChannelData(0);
    const ratios = [1.0, 1.483, 1.931, 2.546, 3.173, 4.19];
    const baseMetalHz = 311.13;
    for (let i = 0; i < metalLen; i++) {
      const t = i / sr;
      let sum = 0;
      for (let r = 0; r < ratios.length; r++) {
        sum += Math.sin(Math.PI * 2 * baseMetalHz * ratios[r] * t) > 0 ? 1 : -1;
      }
      const grit = (rng() * 2 - 1) * 0.35;
      metalData[i] = Math.max(-1, Math.min(1, (sum / ratios.length) * 0.72 + grit));
    }
    this.buffers.metallicNoise = metalBuf;

    this.curves.overdrive = createOverdriveCurve(3.6, 0.16, WAVESHAPER_SAMPLES);
    this.curves.heavyDrive = createOverdriveCurve(7.8, 0.24, WAVESHAPER_SAMPLES);
    this.curves.bitCrush = createBitCrushCurve(16, WAVESHAPER_SAMPLES);
  }

  setMasterVolume(volume) {
    if (!Number.isFinite(volume)) return this.masterVolume;
    this.masterVolume = clampAudioParam(volume, 0, 1, this.masterVolume);
    if (this.isReady() && this.masterGain && !this.muted) {
      safeSetTarget(this.masterGain.gain, this.masterVolume, this.ctx.currentTime || 0, 0.015);
    }
    return this.masterVolume;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (!this.isReady()) return this.muted;
    const now = this.ctx.currentTime || 0;
    safeSetTarget(this.masterGain.gain, this.muted ? 0 : this.masterVolume, now, 0.015);
    safeSetTarget(this.delayWetGain.gain, this.muted ? 0 : this._nominalDelayWet, now, 0.015);
    safeSetTarget(this.reverbWetGain.gain, this.muted ? 0 : this._nominalReverbWet, now, 0.015);
    return this.muted;
  }

  setMuffled(muffled) {
    this.muffled = Boolean(muffled);
    if (!this.isReady() || !this.muffleFilter) return this.muffled;
    const now = this.ctx.currentTime || 0;
    const cutoff = clampFreq(
      this.ctx,
      this.muffled ? MUFFLE_CLOSED_HZ : MUFFLE_OPEN_HZ,
      this.muffled ? MUFFLE_CLOSED_HZ : 20000
    );
    safeSetTarget(this.muffleFilter.frequency, cutoff, now, 0.06);
    return this.muffled;
  }

  setBusGain(busName, gainValue, rampSec = 0.02) {
    const bus = this.buses[busName];
    if (!this.isReady() || !bus) return false;
    const target = clampAudioParam(gainValue, 0, 2, 1);
    safeSetTarget(bus.gain, target, this.ctx.currentTime || 0, Math.max(0.002, rampSec));
    return true;
  }

  getBus(busName) {
    return this.buses[busName] || this.buses.sfx || null;
  }

  getDiagnostics() {
    return {
      ready: this.isReady(),
      muted: this.muted,
      masterVolume: this.masterVolume,
      muffled: this.muffled,
      activeVoices: this._activeVoices.size,
      peakVoices: this._peakVoices,
      createdVoices: this._createdVoices,
      disposedVoices: this._disposedVoices,
      bufferAllocations: this._bufferAllocations
    };
  }

  stopAllVoices() {
    for (const voice of [...this._activeVoices.values()]) {
      this._disposeVoice(voice, true);
    }
  }

  _prepareVoiceTiming(timeOffset, dur, tail = 0.025) {
    if (this.muted) return null;
    if (!this.isReady() && !this.init()) return null;

    const now = clampAudioParam(this.ctx.currentTime, 0, 1e9, 0);
    const offset = Math.max(0, clampAudioParam(timeOffset, 0, 30, 0));
    const safeDur = clampAudioParam(dur, 0.015, 20, 0.1);
    const safeTail = clampAudioParam(tail, 0.01, 2, 0.025);
    const t0 = now + offset;
    const tEnd = t0 + safeDur;
    const tStop = tEnd + safeTail;
    return { t0, dur: safeDur, tEnd, tStop };
  }

  _beginVoice(tag, priority, t0, tStop) {
    while (this._activeVoices.size >= this.maxVoices) {
      this._stealOldestVoice();
    }

    const voice = {
      id: ++this._voiceSeq,
      tag,
      priority,
      startTime: t0,
      endTime: tStop,
      nodes: [],
      sources: [],
      disposed: false
    };
    this._activeVoices.set(voice.id, voice);
    this._createdVoices += 1;
    if (this._activeVoices.size > this._peakVoices) {
      this._peakVoices = this._activeVoices.size;
    }
    return voice;
  }

  _stealOldestVoice() {
    let victim = null;
    for (const candidate of this._activeVoices.values()) {
      if (
        !victim ||
        candidate.priority < victim.priority ||
        (candidate.priority === victim.priority && candidate.startTime < victim.startTime)
      ) {
        victim = candidate;
      }
    }
    if (victim) {
      this._disposeVoice(victim, true);
    }
  }

  _disposeVoice(voice, forceStop) {
    if (!voice || voice.disposed) return;
    voice.disposed = true;
    this._activeVoices.delete(voice.id);
    this._disposedVoices += 1;

    if (forceStop) {
      const now = this.ctx ? clampAudioParam(this.ctx.currentTime, 0, 1e9, 0) : 0;
      for (const src of voice.sources) {
        try {
          src.onended = null;
          if (typeof src.stop === 'function') src.stop(now);
        } catch (_) {}
      }
    }

    for (const node of voice.nodes) {
      try {
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch (_) {}
    }
    voice.nodes.length = 0;
    voice.sources.length = 0;
  }

  _finalizeVoice(voice) {
    if (voice.disposed || voice.sources.length === 0) {
      this._disposeVoice(voice, false);
      return voice;
    }
    let remaining = voice.sources.length;
    for (const src of voice.sources) {
      let ended = false;
      src.onended = () => {
        if (ended) return;
        ended = true;
        remaining -= 1;
        if (remaining <= 0) {
          this._disposeVoice(voice, false);
        }
      };
    }
    return voice;
  }

  _createOutputStage(voice, options = {}) {
    const ctx = this.ctx;
    const outGain = ctx.createGain();
    voice.nodes.push(outGain);

    const busName = options.bus || 'sfx';
    const targetBus = this.getBus(busName) || this.dryBus;
    const pan = clampAudioParam(options.pan, -1, 1, 0);

    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      safeSetValue(panner.pan, pan, voice.startTime);
      voice.nodes.push(panner);
      outGain.connect(panner);
      panner.connect(targetBus);
    } else {
      outGain.connect(targetBus);
    }

    const delaySendAmt = clampAudioParam(options.delaySend, 0, 1, 0);
    if (delaySendAmt > 0 && this.delaySendBus) {
      const dSend = ctx.createGain();
      safeSetValue(dSend.gain, delaySendAmt, voice.startTime);
      voice.nodes.push(dSend);
      outGain.connect(dSend);
      dSend.connect(this.delaySendBus);
    }

    const reverbSendAmt = clampAudioParam(options.reverbSend, 0, 1, 0);
    if (reverbSendAmt > 0 && this.reverbSendBus) {
      const rSend = ctx.createGain();
      safeSetValue(rSend.gain, reverbSendAmt, voice.startTime);
      voice.nodes.push(rSend);
      outGain.connect(rSend);
      rSend.connect(this.reverbSendBus);
    }

    return outGain;
  }

  _createNoiseSource(voice, bufferType, t0, tStop) {
    const buffer = this.buffers[bufferType] || this.buffers.whiteNoise;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const sr = clampAudioParam(this.ctx.sampleRate, 8000, 192000, 44100);
    const bufDur = buffer && Number.isFinite(buffer.duration) && buffer.duration > 0
      ? buffer.duration
      : buffer && buffer.length
        ? buffer.length / sr
        : 1.0;
    const maxOffset = Math.max(0, bufDur - 0.05);
    const offset = maxOffset > 0 ? ((this._noiseCursor++ * 0.173) % maxOffset) : 0;

    src.start(t0, offset);
    src.stop(tStop);
    voice.nodes.push(src);
    voice.sources.push(src);
    return src;
  }

  _scheduleEnvADSR(param, peakVol, t0, dur, tStop, attackSec = 0.004, sustainRatio = 0.6) {
    const peak = Math.max(0.001, clampAudioParam(peakVol, 0.001, 1.5, 0.2));
    const attack = Math.min(dur * 0.4, Math.max(0.002, attackSec));
    const tAttack = t0 + attack;
    const tDecay = Math.max(tAttack + 0.004, t0 + dur);
    const sustain = Math.max(MIN_AUDIO_PARAM_EXP, peak * clampAudioParam(sustainRatio, 0.05, 1, 0.6));

    safeSetValue(param, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(param, peak, tAttack);
    safeExpRamp(param, sustain, tDecay);
    safeExpRamp(param, MIN_AUDIO_PARAM_EXP, Math.max(tDecay + 0.004, tStop - 0.003));
    safeLinearRamp(param, 0, tStop);
  }

  playFMSlapBass(freq, dur, vol = 0.24, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.03);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const baseFreq = clampFreq(this.ctx, freq, 82.41);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.24);
    const modRatio = clampAudioParam(options.modRatio, 0.5, 8, 2.0);
    const slapDepth = clampAudioParam(options.slapDepth, 0.5, 10, 4.8);

    const voice = this._beginVoice('fm_slap_bass', options.priority || 2, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'bass',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.03,
      delaySend: options.delaySend ?? 0
    });

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sine';
    safeSetValue(carrier.frequency, baseFreq, t0);

    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    safeSetValue(mod.frequency, clampFreq(this.ctx, baseFreq * modRatio, baseFreq * 2), t0);

    const modGain = this.ctx.createGain();
    const slapTime = Math.max(t0 + 0.015, t0 + Math.min(0.055, safeDur * 0.35));
    safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * slapDepth), t0);
    safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * 0.65), slapTime);
    safeExpRamp(modGain.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.004);

    const toneFilter = this.ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    safeSetValue(toneFilter.frequency, clampFreq(this.ctx, options.cutoff ?? 2400, 2400), t0);
    safeSetValue(toneFilter.Q, 0.9, t0);

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, 0.003, 0.52);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(toneFilter);
    toneFilter.connect(out);

    mod.start(t0);
    carrier.start(t0);
    mod.stop(tStop);
    carrier.stop(tStop);

    voice.nodes.push(carrier, mod, modGain, toneFilter);
    voice.sources.push(carrier, mod);
    return this._finalizeVoice(voice);
  }

  playFMBrassStab(freq, dur, vol = 0.22, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.04);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const baseFreq = clampFreq(this.ctx, freq, 220);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.22);

    const voice = this._beginVoice('fm_brass_stab', options.priority || 2, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'lead',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.16,
      delaySend: options.delaySend ?? 0.08
    });

    const brassFilter = this.ctx.createBiquadFilter();
    brassFilter.type = 'lowpass';
    const tBloom = t0 + Math.min(0.025, safeDur * 0.25);
    safeSetValue(brassFilter.frequency, clampFreq(this.ctx, baseFreq * 2.5, 1100), t0);
    safeExpRamp(brassFilter.frequency, clampFreq(this.ctx, Math.min(5400, baseFreq * 8), 3600), tBloom);
    safeExpRamp(brassFilter.frequency, clampFreq(this.ctx, Math.min(2800, baseFreq * 4.5), 2200), tStop - 0.005);
    safeSetValue(brassFilter.Q, 1.1, t0);
    brassFilter.connect(out);

    const pairs = [
      { detuneFactor: 0.996, modRatio: 1.0, peakMod: 3.1, gain: 0.55 },
      { detuneFactor: 1.004, modRatio: 2.0, peakMod: 2.4, gain: 0.45 }
    ];

    for (const pair of pairs) {
      const f = clampFreq(this.ctx, baseFreq * pair.detuneFactor, baseFreq);
      const carrier = this.ctx.createOscillator();
      carrier.type = 'sine';
      safeSetValue(carrier.frequency, f, t0);

      const mod = this.ctx.createOscillator();
      mod.type = 'sine';
      safeSetValue(mod.frequency, clampFreq(this.ctx, f * pair.modRatio, f), t0);

      const modGain = this.ctx.createGain();
      safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f * 0.45), t0);
      safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f * pair.peakMod), tBloom);
      safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f * 0.9), Math.max(tBloom + 0.005, t0 + safeDur));

      const pairGain = this.ctx.createGain();
      safeSetValue(pairGain.gain, pair.gain, t0);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(pairGain);
      pairGain.connect(brassFilter);

      mod.start(t0);
      carrier.start(t0);
      mod.stop(tStop);
      carrier.stop(tStop);

      voice.nodes.push(carrier, mod, modGain, pairGain);
      voice.sources.push(carrier, mod);
    }

    voice.nodes.push(brassFilter);
    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, 0.012, 0.72);
    return this._finalizeVoice(voice);
  }

  playFMLead(freq, dur, vol = 0.18, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.04);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const baseFreq = clampFreq(this.ctx, freq, 440);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.18);
    const modRatio = clampAudioParam(options.modRatio, 0.5, 8, 3.0);

    const voice = this._beginVoice('fm_lead', options.priority || 2, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'lead',
      pan: options.pan ?? 0.08,
      reverbSend: options.reverbSend ?? 0.14,
      delaySend: options.delaySend ?? 0.22
    });

    const carrier = this.ctx.createOscillator();
    carrier.type = options.warm ? 'triangle' : 'sine';
    safeSetValue(carrier.frequency, baseFreq, t0);

    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    safeSetValue(mod.frequency, clampFreq(this.ctx, baseFreq * modRatio, baseFreq * 3), t0);

    const modGain = this.ctx.createGain();
    const tModDecay = Math.max(t0 + 0.015, t0 + Math.min(0.11, safeDur * 0.55));
    safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * 2.6), t0);
    safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * 0.85), tModDecay);
    safeExpRamp(modGain.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.004);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    safeSetValue(lfo.frequency, clampAudioParam(options.vibratoRate, 1, 16, 5.6), t0);

    const lfoGain = this.ctx.createGain();
    const vibDepth = clampAudioParam(options.vibratoDepth, 0, 0.05, 0.0075);
    const tVibStart = t0 + Math.min(0.05, safeDur * 0.3);
    safeSetValue(lfoGain.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeSetValue(lfoGain.gain, MIN_AUDIO_PARAM_EXP, tVibStart);
    safeExpRamp(lfoGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * vibDepth), Math.max(tVibStart + 0.02, t0 + safeDur * 0.75));

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, 0.008, 0.68);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(out);

    lfo.start(t0);
    mod.start(t0);
    carrier.start(t0);
    lfo.stop(tStop);
    mod.stop(tStop);
    carrier.stop(tStop);

    voice.nodes.push(carrier, mod, modGain, lfo, lfoGain);
    voice.sources.push(carrier, mod, lfo);
    return this._finalizeVoice(voice);
  }

  playFMChordPad(freqs, dur, vol = 0.14, timeOffset = 0, options = {}) {
    const list = Array.isArray(freqs) ? freqs : [freqs];
    const validFreqs = [];
    for (const f of list) {
      if (Number.isFinite(f) && f > 15 && validFreqs.length < 5) {
        validFreqs.push(clampFreq(this.ctx, f, 220));
      }
    }
    if (validFreqs.length === 0) return null;

    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.12);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const peakVol = clampAudioParam(vol, 0.001, 1.0, 0.14);

    const voice = this._beginVoice('fm_chord_pad', options.priority || 2, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'pad',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.28,
      delaySend: options.delaySend ?? 0.08
    });

    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    safeSetValue(padFilter.frequency, clampFreq(this.ctx, options.cutoff ?? 3200, 3200), t0);
    safeSetValue(padFilter.Q, 0.65, t0);
    padFilter.connect(out);
    voice.nodes.push(padFilter);

    const noteScale = 1 / Math.sqrt(validFreqs.length);
    for (let i = 0; i < validFreqs.length; i++) {
      const f = validFreqs[i];
      const carrier = this.ctx.createOscillator();
      carrier.type = 'sine';
      safeSetValue(carrier.frequency, f, t0);

      const mod = this.ctx.createOscillator();
      mod.type = 'sine';
      safeSetValue(mod.frequency, clampFreq(this.ctx, f * 2.0, f * 2), t0);

      const modGain = this.ctx.createGain();
      safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f * 0.45), t0);
      safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f * 0.85), t0 + safeDur * 0.45);

      const noteGain = this.ctx.createGain();
      safeSetValue(noteGain.gain, noteScale, t0);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(noteGain);
      noteGain.connect(padFilter);

      mod.start(t0);
      carrier.start(t0);
      mod.stop(tStop);
      carrier.stop(tStop);

      voice.nodes.push(carrier, mod, modGain, noteGain);
      voice.sources.push(carrier, mod);
    }

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, Math.min(0.06, safeDur * 0.35), 0.78);
    return this._finalizeVoice(voice);
  }

  playFMMetallicPerc(freq, dur, vol = 0.2, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.04);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const baseFreq = clampFreq(this.ctx, freq, 520);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.2);
    const ratio = clampAudioParam(options.ratio, 0.5, 6, Math.SQRT2);

    const voice = this._beginVoice('fm_metallic_perc', options.priority || 1, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.18,
      delaySend: options.delaySend ?? 0.1
    });

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sine';
    safeSetValue(carrier.frequency, baseFreq, t0);

    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    safeSetValue(mod.frequency, clampFreq(this.ctx, baseFreq * ratio, baseFreq * 1.414), t0);

    const modGain = this.ctx.createGain();
    safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * 6.2), t0);
    safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * 0.35), t0 + safeDur);

    const noiseSrc = this._createNoiseSource(voice, 'metallicNoise', t0, Math.min(tStop, t0 + 0.06));
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    safeSetValue(noiseFilter.frequency, clampFreq(this.ctx, baseFreq * 2.2, 1800), t0);
    safeSetValue(noiseFilter.Q, 2.0, t0);

    const noiseGain = this.ctx.createGain();
    safeSetValue(noiseGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, 0.32), t0);
    safeExpRamp(noiseGain.gain, MIN_AUDIO_PARAM_EXP, Math.min(tStop - 0.002, t0 + 0.045));

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.002);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.003);
    safeLinearRamp(out.gain, 0, tStop);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(out);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(out);

    mod.start(t0);
    carrier.start(t0);
    mod.stop(tStop);
    carrier.stop(tStop);

    voice.nodes.push(carrier, mod, modGain, noiseFilter, noiseGain);
    voice.sources.push(carrier, mod);
    return this._finalizeVoice(voice);
  }

  playDistortedGuitar(freq, dur, vol = 0.2, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.045);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const baseFreq = clampFreq(this.ctx, freq, 164.81);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.2);

    const voice = this._beginVoice('distorted_guitar', options.priority || 2, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'guitar',
      pan: options.pan ?? -0.12,
      reverbSend: options.reverbSend ?? 0.12,
      delaySend: options.delaySend ?? 0.18
    });

    const preGain = this.ctx.createGain();
    safeSetValue(preGain.gain, clampAudioParam(options.drive, 0.5, 4.0, 1.85), t0);

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = options.heavy === false ? this.curves.overdrive : this.curves.heavyDrive;
    shaper.oversample = '2x';

    const cabHighpass = this.ctx.createBiquadFilter();
    cabHighpass.type = 'highpass';
    safeSetValue(cabHighpass.frequency, clampFreq(this.ctx, 110, 110), t0);
    safeSetValue(cabHighpass.Q, 0.7, t0);

    const cabLowpass = this.ctx.createBiquadFilter();
    cabLowpass.type = 'lowpass';
    safeSetValue(cabLowpass.frequency, clampFreq(this.ctx, options.cabFreq ?? 2850, 2850), t0);
    safeSetValue(cabLowpass.Q, 1.6, t0);

    const stack = [
      { type: 'sawtooth', mult: 0.995, level: 0.45 },
      { type: 'sawtooth', mult: 1.005, level: 0.45 },
      { type: 'square', mult: 0.5, level: 0.25 }
    ];

    for (const layer of stack) {
      const osc = this.ctx.createOscillator();
      osc.type = layer.type;
      safeSetValue(osc.frequency, clampFreq(this.ctx, baseFreq * layer.mult, baseFreq), t0);

      const layerGain = this.ctx.createGain();
      safeSetValue(layerGain.gain, layer.level, t0);

      osc.connect(layerGain);
      layerGain.connect(preGain);
      osc.start(t0);
      osc.stop(tStop);

      voice.nodes.push(osc, layerGain);
      voice.sources.push(osc);
    }

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, 0.005, 0.7);

    preGain.connect(shaper);
    shaper.connect(cabHighpass);
    cabHighpass.connect(cabLowpass);
    cabLowpass.connect(out);

    voice.nodes.push(preGain, shaper, cabHighpass, cabLowpass);
    return this._finalizeVoice(voice);
  }

  playKompang(pitch = 165, vol = 0.25, timeOffset = 0, options = {}) {
    const dur = options.slap ? 0.16 : 0.22;
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.03);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const basePitch = clampFreq(this.ctx, pitch, 165);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.25);

    const voice = this._beginVoice('kompang', options.priority || 1, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.14,
      delaySend: options.delaySend ?? 0
    });

    const membrane = this.ctx.createOscillator();
    membrane.type = 'triangle';
    const startHz = clampFreq(this.ctx, basePitch * (options.slap ? 1.85 : 1.55), basePitch * 1.55);
    const endHz = clampFreq(this.ctx, basePitch * 0.92, basePitch);
    safeSetValue(membrane.frequency, startHz, t0);
    safeExpRamp(membrane.frequency, endHz, t0 + 0.055);

    const skinFilter = this.ctx.createBiquadFilter();
    skinFilter.type = 'lowpass';
    safeSetValue(skinFilter.frequency, clampFreq(this.ctx, basePitch * 4.5, 900), t0);
    safeSetValue(skinFilter.Q, 1.4, t0);

    const slapSrc = this._createNoiseSource(voice, 'pinkNoise', t0, Math.min(tStop, t0 + 0.055));
    const slapFilter = this.ctx.createBiquadFilter();
    slapFilter.type = 'bandpass';
    safeSetValue(slapFilter.frequency, clampFreq(this.ctx, basePitch * 3.4, 620), t0);
    safeSetValue(slapFilter.Q, 2.2, t0);

    const slapGain = this.ctx.createGain();
    safeSetValue(slapGain.gain, options.slap ? 0.55 : 0.3, t0);
    safeExpRamp(slapGain.gain, MIN_AUDIO_PARAM_EXP, Math.min(tStop - 0.002, t0 + 0.045));

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.002);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, t0 + safeDur);
    safeLinearRamp(out.gain, 0, tStop);

    membrane.connect(skinFilter);
    skinFilter.connect(out);
    slapSrc.connect(slapFilter);
    slapFilter.connect(slapGain);
    slapGain.connect(out);

    membrane.start(t0);
    membrane.stop(tStop);

    voice.nodes.push(membrane, skinFilter, slapFilter, slapGain);
    voice.sources.push(membrane);
    return this._finalizeVoice(voice);
  }

  playGong(pitch = 98, dur = 1.4, vol = 0.28, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.1);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const basePitch = clampFreq(this.ctx, pitch, 98);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.28);

    const voice = this._beginVoice('gong', options.priority || 3, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.38,
      delaySend: options.delaySend ?? 0.08
    });

    const fundamental = this.ctx.createOscillator();
    fundamental.type = 'sine';
    safeSetValue(fundamental.frequency, clampFreq(this.ctx, basePitch * 0.97, basePitch), t0);
    safeExpRamp(fundamental.frequency, basePitch, t0 + Math.min(0.14, safeDur * 0.2));

    const shimmerCarrier = this.ctx.createOscillator();
    shimmerCarrier.type = 'sine';
    const shimmerBase = clampFreq(this.ctx, basePitch * 1.52, basePitch * 1.5);
    safeSetValue(shimmerCarrier.frequency, shimmerBase, t0);

    const shimmerMod = this.ctx.createOscillator();
    shimmerMod.type = 'sine';
    safeSetValue(shimmerMod.frequency, clampFreq(this.ctx, basePitch * 2.41, basePitch * 2.4), t0);

    const shimmerModGain = this.ctx.createGain();
    const bloomTime = t0 + Math.min(0.12, safeDur * 0.22);
    safeSetValue(shimmerModGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, shimmerBase * 0.9), t0);
    safeExpRamp(shimmerModGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, shimmerBase * 3.1), bloomTime);
    safeExpRamp(shimmerModGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, shimmerBase * 0.35), tStop - 0.01);

    const shimmerGain = this.ctx.createGain();
    safeSetValue(shimmerGain.gain, 0.55, t0);

    const washSrc = this._createNoiseSource(voice, 'metallicNoise', t0, tStop);
    const washFilter = this.ctx.createBiquadFilter();
    washFilter.type = 'bandpass';
    safeSetValue(washFilter.frequency, clampFreq(this.ctx, basePitch * 5.2, 620), t0);
    safeSetValue(washFilter.Q, 2.8, t0);

    const washGain = this.ctx.createGain();
    safeSetValue(washGain.gain, 0.22, t0);
    safeExpRamp(washGain.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.01);

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.014);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.008);
    safeLinearRamp(out.gain, 0, tStop);

    fundamental.connect(out);
    shimmerMod.connect(shimmerModGain);
    shimmerModGain.connect(shimmerCarrier.frequency);
    shimmerCarrier.connect(shimmerGain);
    shimmerGain.connect(out);
    washSrc.connect(washFilter);
    washFilter.connect(washGain);
    washGain.connect(out);

    fundamental.start(t0);
    shimmerCarrier.start(t0);
    shimmerMod.start(t0);
    fundamental.stop(tStop);
    shimmerCarrier.stop(tStop);
    shimmerMod.stop(tStop);

    voice.nodes.push(
      fundamental,
      shimmerCarrier,
      shimmerMod,
      shimmerModGain,
      shimmerGain,
      washFilter,
      washGain
    );
    voice.sources.push(fundamental, shimmerCarrier, shimmerMod);
    return this._finalizeVoice(voice);
  }

  playTempleBell(freq = 880, dur = 0.9, vol = 0.2, timeOffset = 0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.06);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const baseFreq = clampFreq(this.ctx, freq, 880);
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.2);

    const voice = this._beginVoice('temple_bell', options.priority || 2, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.35,
      delaySend: options.delaySend ?? 0.14
    });

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sine';
    safeSetValue(carrier.frequency, baseFreq, t0);

    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    safeSetValue(mod.frequency, clampFreq(this.ctx, baseFreq * 2.0, baseFreq * 2), t0);

    const modGain = this.ctx.createGain();
    safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, baseFreq * 2.2), t0);
    safeExpRamp(modGain.gain, MIN_AUDIO_PARAM_EXP, t0 + Math.min(0.28, safeDur * 0.55));

    const overtone = this.ctx.createOscillator();
    overtone.type = 'sine';
    safeSetValue(overtone.frequency, clampFreq(this.ctx, baseFreq * 2.756, baseFreq * 2.756), t0);

    const overtoneGain = this.ctx.createGain();
    safeSetValue(overtoneGain.gain, 0.34, t0);
    safeExpRamp(overtoneGain.gain, MIN_AUDIO_PARAM_EXP, t0 + safeDur * 0.72);

    const clinkSrc = this._createNoiseSource(voice, 'metallicNoise', t0, Math.min(tStop, t0 + 0.028));
    const clinkFilter = this.ctx.createBiquadFilter();
    clinkFilter.type = 'highpass';
    safeSetValue(clinkFilter.frequency, clampFreq(this.ctx, 2400, 2400), t0);

    const clinkGain = this.ctx.createGain();
    safeSetValue(clinkGain.gain, 0.24, t0);
    safeExpRamp(clinkGain.gain, MIN_AUDIO_PARAM_EXP, Math.min(tStop - 0.002, t0 + 0.025));

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.002);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.005);
    safeLinearRamp(out.gain, 0, tStop);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(out);
    overtone.connect(overtoneGain);
    overtoneGain.connect(out);
    clinkSrc.connect(clinkFilter);
    clinkFilter.connect(clinkGain);
    clinkGain.connect(out);

    mod.start(t0);
    carrier.start(t0);
    overtone.start(t0);
    mod.stop(tStop);
    carrier.stop(tStop);
    overtone.stop(tStop);

    voice.nodes.push(carrier, mod, modGain, overtone, overtoneGain, clinkFilter, clinkGain);
    voice.sources.push(carrier, mod, overtone);
    return this._finalizeVoice(voice);
  }

  playKick(vol = 0.3, timeOffset = 0, punch = 1.0, options = {}) {
    const timing = this._prepareVoiceTiming(timeOffset, 0.16, 0.025);
    if (!timing) return null;
    const { t0, tStop } = timing;
    const peakVol = clampAudioParam(vol, 0.001, 1.3, 0.3);
    const punchScale = clampAudioParam(punch, 0.5, 2.2, 1.0);

    const voice = this._beginVoice('kick', options.priority || 1, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.04,
      delaySend: options.delaySend ?? 0
    });

    const body = this.ctx.createOscillator();
    body.type = 'sine';
    safeSetValue(body.frequency, clampFreq(this.ctx, 150 * punchScale, 150), t0);
    safeExpRamp(body.frequency, 42, t0 + 0.065);

    const click = this.ctx.createOscillator();
    click.type = 'triangle';
    safeSetValue(click.frequency, clampFreq(this.ctx, 320 * punchScale, 320), t0);
    safeExpRamp(click.frequency, 80, t0 + 0.018);

    const clickGain = this.ctx.createGain();
    safeSetValue(clickGain.gain, 0.38, t0);
    safeExpRamp(clickGain.gain, MIN_AUDIO_PARAM_EXP, t0 + 0.02);

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.002);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, t0 + 0.15);
    safeLinearRamp(out.gain, 0, tStop);

    if (punchScale > 1.1 && this.curves.overdrive) {
      const drive = this.ctx.createWaveShaper();
      drive.curve = this.curves.overdrive;
      body.connect(drive);
      drive.connect(out);
      voice.nodes.push(drive);
    } else {
      body.connect(out);
    }

    click.connect(clickGain);
    clickGain.connect(out);

    body.start(t0);
    click.start(t0);
    body.stop(tStop);
    click.stop(tStop);

    voice.nodes.push(body, click, clickGain);
    voice.sources.push(body, click);
    return this._finalizeVoice(voice);
  }

  playSnare(vol = 0.24, timeOffset = 0, tight = 1.0, options = {}) {
    const tightScale = clampAudioParam(tight, 0.5, 2.0, 1.0);
    const dur = 0.16 / tightScale;
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.025);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const peakVol = clampAudioParam(vol, 0.001, 1.2, 0.24);

    const voice = this._beginVoice('snare', options.priority || 1, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan || 0,
      reverbSend: options.reverbSend ?? 0.14,
      delaySend: options.delaySend ?? 0
    });

    const tone = this.ctx.createOscillator();
    tone.type = 'triangle';
    safeSetValue(tone.frequency, 215, t0);
    safeExpRamp(tone.frequency, 112, t0 + Math.min(0.065, safeDur * 0.55));

    const toneGain = this.ctx.createGain();
    safeSetValue(toneGain.gain, 0.58, t0);
    safeExpRamp(toneGain.gain, MIN_AUDIO_PARAM_EXP, t0 + Math.min(0.09, safeDur * 0.75));

    const noiseSrc = this._createNoiseSource(voice, 'whiteNoise', t0, tStop);
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    safeSetValue(noiseFilter.frequency, clampFreq(this.ctx, 1950, 1950), t0);
    safeSetValue(noiseFilter.Q, 1.05, t0);

    const noiseGain = this.ctx.createGain();
    safeSetValue(noiseGain.gain, 0.85, t0);
    safeExpRamp(noiseGain.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.003);

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.002);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.003);
    safeLinearRamp(out.gain, 0, tStop);

    tone.connect(toneGain);
    toneGain.connect(out);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(out);

    tone.start(t0);
    tone.stop(tStop);

    voice.nodes.push(tone, toneGain, noiseFilter, noiseGain);
    voice.sources.push(tone);
    return this._finalizeVoice(voice);
  }

  playHiHat(open = false, vol = 0.16, timeOffset = 0, options = {}) {
    const isOpen = Boolean(open);
    const dur = isOpen ? 0.28 : 0.048;
    const timing = this._prepareVoiceTiming(timeOffset, dur, 0.02);
    if (!timing) return null;
    const { t0, tStop } = timing;
    const peakVol = clampAudioParam(vol, 0.001, 1.0, 0.16);

    const voice = this._beginVoice('hihat', options.priority || 1, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus: options.bus || 'drums',
      pan: options.pan ?? 0.1,
      reverbSend: options.reverbSend ?? (isOpen ? 0.16 : 0.05),
      delaySend: options.delaySend ?? 0
    });

    const noiseSrc = this._createNoiseSource(voice, 'metallicNoise', t0, tStop);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    safeSetValue(hp.frequency, clampFreq(this.ctx, 6800, 6800), t0);
    safeSetValue(hp.Q, 0.8, t0);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    safeSetValue(bp.frequency, clampFreq(this.ctx, 9600, 9600), t0);
    safeSetValue(bp.Q, 1.3, t0);

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + 0.002);
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.003);
    safeLinearRamp(out.gain, 0, tStop);

    noiseSrc.connect(hp);
    hp.connect(bp);
    bp.connect(out);

    voice.nodes.push(hp, bp);
    return this._finalizeVoice(voice);
  }

  playFilteredNoise({
    dur = 0.2,
    vol = 0.2,
    filterType = 'lowpass',
    freqStart = 1200,
    freqEnd = 200,
    q = 1.2,
    delay = 0,
    wetSend = 0,
    delaySend = 0,
    noiseType = 'white',
    bus = 'sfx',
    pan = 0,
    priority = 2
  } = {}) {
    const timing = this._prepareVoiceTiming(delay, dur, 0.03);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const peakVol = clampAudioParam(vol, 0.001, 1.5, 0.2);

    const bufferMap = {
      white: 'whiteNoise',
      pink: 'pinkNoise',
      metallic: 'metallicNoise'
    };
    const bufferKey = bufferMap[noiseType] || 'whiteNoise';

    const voice = this._beginVoice('filtered_noise', priority, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus,
      pan,
      reverbSend: clampAudioParam(wetSend, 0, 1, 0),
      delaySend: clampAudioParam(delaySend, 0, 1, 0)
    });

    const noiseSrc = this._createNoiseSource(voice, bufferKey, t0, tStop);
    const filter = this.ctx.createBiquadFilter();
    filter.type = VALID_FILTER_TYPES.has(filterType) ? filterType : 'lowpass';
    const startHz = clampFreq(this.ctx, freqStart, 1200);
    const endHz = clampFreq(this.ctx, freqEnd, startHz);
    safeSetValue(filter.frequency, startHz, t0);
    if (endHz !== startHz) {
      safeExpRamp(filter.frequency, endHz, t0 + safeDur);
    }
    safeSetValue(filter.Q, clampAudioParam(q, 0.0001, 20, 1.2), t0);

    safeSetValue(out.gain, MIN_AUDIO_PARAM_EXP, t0);
    safeExpRamp(out.gain, peakVol, t0 + Math.min(0.005, safeDur * 0.2));
    safeExpRamp(out.gain, MIN_AUDIO_PARAM_EXP, tStop - 0.003);
    safeLinearRamp(out.gain, 0, tStop);

    noiseSrc.connect(filter);
    filter.connect(out);

    voice.nodes.push(filter);
    return this._finalizeVoice(voice);
  }

  _applyToneShapeStage(voice, sourceNode, t0, safeDur, options = {}) {
    let stage = sourceNode;
    const drive = clampAudioParam(options.drive, 0, 4, 0);
    const bitCrush = Boolean(options.bitCrush);

    if ((bitCrush || drive > 0) && typeof this.ctx.createWaveShaper === 'function') {
      const shaper = this.ctx.createWaveShaper();
      if (bitCrush && this.curves.bitCrush) {
        shaper.curve = this.curves.bitCrush;
        shaper.oversample = 'none';
      } else {
        shaper.curve = drive >= 2 ? this.curves.heavyDrive : this.curves.overdrive;
        shaper.oversample = '2x';
      }
      stage.connect(shaper);
      stage = shaper;
      voice.nodes.push(shaper);
    }

    if (options.filterType && VALID_FILTER_TYPES.has(options.filterType)) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = options.filterType;
      const fStart = clampFreq(this.ctx, options.filterFreqStart ?? 2400, 2400);
      const fEnd = clampFreq(this.ctx, options.filterFreqEnd ?? fStart, fStart);
      safeSetValue(filter.frequency, fStart, t0);
      if (fEnd !== fStart) {
        safeExpRamp(filter.frequency, fEnd, t0 + safeDur);
      }
      safeSetValue(filter.Q, clampAudioParam(options.q, 0.0001, 20, 1.0), t0);
      stage.connect(filter);
      stage = filter;
      voice.nodes.push(filter);
    }

    return stage;
  }

  playToneSweep({
    type = 'sine',
    freqStart = 440,
    freqEnd = freqStart,
    freqMid = null,
    midRatio = 0.35,
    dur = 0.12,
    vol = 0.2,
    delay = 0,
    attack = 0.003,
    sustain = 0.45,
    tail = 0.03,
    filterType = null,
    filterFreqStart = 2400,
    filterFreqEnd = filterFreqStart,
    q = 1.0,
    drive = 0,
    bitCrush = false,
    vibratoRate = 0,
    vibratoDepth = 0,
    wetSend = 0,
    delaySend = 0,
    bus = 'sfx',
    pan = 0,
    priority = 2
  } = {}) {
    const timing = this._prepareVoiceTiming(delay, dur, tail);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const f0 = clampFreq(this.ctx, freqStart, 440);
    const f1 = clampFreq(this.ctx, freqEnd, f0);
    const peakVol = clampAudioParam(vol, 0.001, 1.5, 0.2);

    const voice = this._beginVoice('tone_sweep', priority, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus,
      pan,
      reverbSend: clampAudioParam(wetSend, 0, 1, 0),
      delaySend: clampAudioParam(delaySend, 0, 1, 0)
    });

    const osc = this.ctx.createOscillator();
    osc.type = VALID_OSC_TYPES.has(type) ? type : 'sine';
    safeSetValue(osc.frequency, f0, t0);
    if (Number.isFinite(freqMid)) {
      const fm = clampFreq(this.ctx, freqMid, f0);
      const tMid = t0 + safeDur * clampAudioParam(midRatio, 0.05, 0.95, 0.35);
      safeExpRamp(osc.frequency, fm, tMid);
      if (f1 !== fm) {
        safeExpRamp(osc.frequency, f1, t0 + safeDur);
      }
    } else if (f1 !== f0) {
      safeExpRamp(osc.frequency, f1, t0 + safeDur);
    }

    if (vibratoRate > 0 && vibratoDepth > 0) {
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      safeSetValue(lfo.frequency, clampAudioParam(vibratoRate, 0.5, 40, 6), t0);
      const lfoGain = this.ctx.createGain();
      safeSetValue(lfoGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f0 * clampAudioParam(vibratoDepth, 0.001, 0.5, 0.05)), t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(tStop);
      voice.nodes.push(lfo, lfoGain);
      voice.sources.push(lfo);
    }

    const stage = this._applyToneShapeStage(voice, osc, t0, safeDur, {
      drive,
      bitCrush,
      filterType,
      filterFreqStart,
      filterFreqEnd,
      q
    });
    stage.connect(out);

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, attack, sustain);
    osc.start(t0);
    osc.stop(tStop);

    voice.nodes.push(osc);
    voice.sources.push(osc);
    return this._finalizeVoice(voice);
  }

  playFMVoice({
    carrierType = 'sine',
    modType = 'sine',
    freqStart = 440,
    freqEnd = freqStart,
    modRatio = 2.0,
    modIndexStart = 3.0,
    modIndexEnd = 0.5,
    dur = 0.15,
    vol = 0.2,
    delay = 0,
    attack = 0.002,
    sustain = 0.4,
    tail = 0.035,
    filterType = null,
    filterFreqStart = 3600,
    filterFreqEnd = filterFreqStart,
    q = 1.2,
    drive = 0,
    bitCrush = false,
    wetSend = 0.08,
    delaySend = 0,
    bus = 'sfx',
    pan = 0,
    priority = 2
  } = {}) {
    const timing = this._prepareVoiceTiming(delay, dur, tail);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const f0 = clampFreq(this.ctx, freqStart, 440);
    const f1 = clampFreq(this.ctx, freqEnd, f0);
    const ratio = clampAudioParam(modRatio, 0.25, 16, 2.0);
    const idx0 = clampAudioParam(modIndexStart, 0.05, 16, 3.0);
    const idx1 = clampAudioParam(modIndexEnd, 0.01, 16, 0.5);
    const peakVol = clampAudioParam(vol, 0.001, 1.5, 0.2);

    const voice = this._beginVoice('fm_voice', priority, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus,
      pan,
      reverbSend: clampAudioParam(wetSend, 0, 1, 0.08),
      delaySend: clampAudioParam(delaySend, 0, 1, 0)
    });

    const carrier = this.ctx.createOscillator();
    carrier.type = VALID_OSC_TYPES.has(carrierType) ? carrierType : 'sine';
    safeSetValue(carrier.frequency, f0, t0);
    if (f1 !== f0) {
      safeExpRamp(carrier.frequency, f1, t0 + safeDur);
    }

    const mod = this.ctx.createOscillator();
    mod.type = VALID_OSC_TYPES.has(modType) ? modType : 'sine';
    const m0 = clampFreq(this.ctx, f0 * ratio, f0 * 2);
    const m1 = clampFreq(this.ctx, f1 * ratio, m0);
    safeSetValue(mod.frequency, m0, t0);
    if (m1 !== m0) {
      safeExpRamp(mod.frequency, m1, t0 + safeDur);
    }

    const modGain = this.ctx.createGain();
    safeSetValue(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f0 * idx0), t0);
    safeExpRamp(modGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, f1 * idx1), t0 + safeDur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    const stage = this._applyToneShapeStage(voice, carrier, t0, safeDur, {
      drive,
      bitCrush,
      filterType,
      filterFreqStart,
      filterFreqEnd,
      q
    });
    stage.connect(out);

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, attack, sustain);
    mod.start(t0);
    carrier.start(t0);
    mod.stop(tStop);
    carrier.stop(tStop);

    voice.nodes.push(carrier, mod, modGain);
    voice.sources.push(carrier, mod);
    return this._finalizeVoice(voice);
  }

  playFormantSyllable({
    pitchStart = 175,
    pitchMid = null,
    pitchEnd = pitchStart,
    formantsStart = [730, 1090, 2440],
    formantsEnd = formantsStart,
    formantQ = [4.5, 6.2, 7.5],
    formantGains = [1.0, 0.72, 0.36],
    dur = 0.14,
    vol = 0.28,
    delay = 0,
    attack = 0.008,
    sustain = 0.78,
    tail = 0.035,
    oscType = 'sawtooth',
    subMix = 0.28,
    vibratoRate = 5.5,
    vibratoDepth = 0.008,
    consonant = null,
    bitCrush = true,
    drive = 1,
    cabCutoff = 4800,
    wetSend = 0.18,
    delaySend = 0.12,
    bus = 'sfx',
    pan = 0,
    priority = 3
  } = {}) {
    const safeTail = Math.max(0.03, clampAudioParam(tail, 0.03, 1, 0.035));
    const timing = this._prepareVoiceTiming(delay, dur, safeTail);
    if (!timing) return null;
    const { t0, dur: safeDur, tStop } = timing;
    const peakVol = clampAudioParam(vol, 0.001, 1.5, 0.28);

    const voice = this._beginVoice('formant_voice', priority, t0, tStop);
    const out = this._createOutputStage(voice, {
      bus,
      pan,
      reverbSend: clampAudioParam(wetSend, 0, 1, 0.18),
      delaySend: clampAudioParam(delaySend, 0, 1, 0.12)
    });

    const srcBus = this.ctx.createGain();
    safeSetValue(srcBus.gain, 1.0, t0);
    voice.nodes.push(srcBus);

    const p0 = clampFreq(this.ctx, pitchStart, 175);
    const p1 = clampFreq(this.ctx, pitchEnd, p0);
    const glottal = this.ctx.createOscillator();
    glottal.type = VALID_OSC_TYPES.has(oscType) ? oscType : 'sawtooth';
    safeSetValue(glottal.frequency, p0, t0);
    if (Number.isFinite(pitchMid)) {
      const pm = clampFreq(this.ctx, pitchMid, p0);
      safeExpRamp(glottal.frequency, pm, t0 + safeDur * 0.42);
      if (p1 !== pm) {
        safeExpRamp(glottal.frequency, p1, t0 + safeDur);
      }
    } else if (p1 !== p0) {
      safeExpRamp(glottal.frequency, p1, t0 + safeDur);
    }
    glottal.connect(srcBus);
    glottal.start(t0);
    glottal.stop(tStop);
    voice.nodes.push(glottal);
    voice.sources.push(glottal);

    const safeSubMix = clampAudioParam(subMix, 0, 1, 0.28);
    if (safeSubMix > 0) {
      const subOsc = this.ctx.createOscillator();
      subOsc.type = 'square';
      const subFactor = p0 >= 120 ? 0.5 : 1.006;
      const sp0 = clampFreq(this.ctx, p0 * subFactor, p0);
      const sp1 = clampFreq(this.ctx, p1 * subFactor, sp0);
      safeSetValue(subOsc.frequency, sp0, t0);
      if (sp1 !== sp0) {
        safeExpRamp(subOsc.frequency, sp1, t0 + safeDur);
      }
      const subGain = this.ctx.createGain();
      safeSetValue(subGain.gain, safeSubMix, t0);
      subOsc.connect(subGain);
      subGain.connect(srcBus);
      subOsc.start(t0);
      subOsc.stop(tStop);
      voice.nodes.push(subOsc, subGain);
      voice.sources.push(subOsc);
    }

    if (vibratoRate > 0 && vibratoDepth > 0 && safeDur >= 0.08) {
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      safeSetValue(lfo.frequency, clampAudioParam(vibratoRate, 1, 20, 5.5), t0);
      const lfoGain = this.ctx.createGain();
      safeSetValue(lfoGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, p0 * clampAudioParam(vibratoDepth, 0.001, 0.05, 0.008)), t0);
      lfo.connect(lfoGain);
      lfoGain.connect(glottal.frequency);
      lfo.start(t0);
      lfo.stop(tStop);
      voice.nodes.push(lfo, lfoGain);
      voice.sources.push(lfo);
    }

    const fSum = this.ctx.createGain();
    safeSetValue(fSum.gain, 1.0, t0);
    voice.nodes.push(fSum);

    const baseFormants = Array.isArray(formantsStart) && formantsStart.length > 0
      ? formantsStart
      : [730, 1090, 2440];
    const targetFormants = Array.isArray(formantsEnd) && formantsEnd.length > 0
      ? formantsEnd
      : baseFormants;
    const defaultQs = [4.5, 6.2, 7.5];
    const defaultGains = [1.0, 0.72, 0.36];
    const count = Math.min(3, baseFormants.length);

    for (let i = 0; i < count; i++) {
      const fStart = clampFreq(this.ctx, baseFormants[i], [730, 1090, 2440][i]);
      const fEnd = clampFreq(this.ctx, targetFormants[i] ?? fStart, fStart);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      safeSetValue(bp.frequency, fStart, t0);
      if (fEnd !== fStart) {
        safeExpRamp(bp.frequency, fEnd, t0 + safeDur);
      }
      const qVal = Array.isArray(formantQ) ? formantQ[i] : formantQ;
      safeSetValue(bp.Q, clampAudioParam(qVal, 0.5, 16, defaultQs[i]), t0);

      const fg = this.ctx.createGain();
      const gVal = Array.isArray(formantGains) ? formantGains[i] : formantGains;
      safeSetValue(fg.gain, clampAudioParam(gVal, 0, 2, defaultGains[i]), t0);

      srcBus.connect(bp);
      bp.connect(fg);
      fg.connect(fSum);
      voice.nodes.push(bp, fg);
    }

    if (consonant && Number(consonant.gain) > 0) {
      const cDur = clampAudioParam(consonant.dur, 0.012, Math.min(0.08, safeDur * 0.65), 0.028);
      const cStop = Math.min(tStop - 0.004, t0 + cDur);
      if (cStop > t0 + 0.005) {
        const cBuf = consonant.noiseType === 'pink' ? 'pinkNoise' : 'whiteNoise';
        const cSrc = this._createNoiseSource(voice, cBuf, t0, cStop);
        const cFilter = this.ctx.createBiquadFilter();
        cFilter.type = consonant.type === 'fricative' ? 'highpass' : 'bandpass';
        safeSetValue(cFilter.frequency, clampFreq(this.ctx, consonant.freq ?? 2800, 2800), t0);
        safeSetValue(cFilter.Q, clampAudioParam(consonant.q, 0.5, 10, 1.8), t0);

        const cGain = this.ctx.createGain();
        safeSetValue(cGain.gain, Math.max(MIN_AUDIO_PARAM_EXP, clampAudioParam(consonant.gain, 0.01, 1.2, 0.28)), t0);
        safeExpRamp(cGain.gain, MIN_AUDIO_PARAM_EXP, cStop);

        cSrc.connect(cFilter);
        cFilter.connect(cGain);
        cGain.connect(fSum);
        voice.nodes.push(cFilter, cGain);
      }
    }

    let stage = fSum;
    if (bitCrush && this.curves.bitCrush && typeof this.ctx.createWaveShaper === 'function') {
      const preCrush = this.ctx.createGain();
      safeSetValue(preCrush.gain, 0.85, t0);
      const crusher = this.ctx.createWaveShaper();
      crusher.curve = this.curves.bitCrush;
      crusher.oversample = 'none';
      stage.connect(preCrush);
      preCrush.connect(crusher);
      stage = crusher;
      voice.nodes.push(preCrush, crusher);
    }

    const safeDrive = clampAudioParam(drive, 0, 4, 0);
    if (safeDrive > 0 && typeof this.ctx.createWaveShaper === 'function') {
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = safeDrive >= 2 ? this.curves.heavyDrive : this.curves.overdrive;
      shaper.oversample = '2x';
      stage.connect(shaper);
      stage = shaper;
      voice.nodes.push(shaper);
    }

    const cabFilter = this.ctx.createBiquadFilter();
    cabFilter.type = 'lowpass';
    safeSetValue(cabFilter.frequency, clampFreq(this.ctx, cabCutoff, 4800), t0);
    safeSetValue(cabFilter.Q, 1.1, t0);
    stage.connect(cabFilter);
    cabFilter.connect(out);
    voice.nodes.push(cabFilter);

    this._scheduleEnvADSR(out.gain, peakVol, t0, safeDur, tStop, attack, sustain);
    return this._finalizeVoice(voice);
  }
}

export function createDSPSynth(options = {}) {
  return new DSPSynth(options);
}
