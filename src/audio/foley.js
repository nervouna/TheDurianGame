import { clampAudioParam, createDSPSynth } from './dsp_synth.js';

export const VOICE_ARCHETYPES = Object.freeze([
  'FEVER_OVERHEAT',
  'MISSION_START',
  'BOSS_WARNING',
  'HEAVY_DURIAN_WEAPON',
  'CLEAR_VICTORY',
  'THANK_YOU_POW',
  'GAME_OVER',
  'DEFAULT'
]);

const VOWELS = Object.freeze({
  AH: [730, 1090, 2440],
  AE: [660, 1720, 2410],
  EH: [530, 1840, 2480],
  EE: [290, 2260, 3010],
  IH: [400, 1960, 2550],
  OH: [570, 880, 2410],
  OO: [320, 900, 2240],
  ER: [490, 1350, 1690]
});

const ARCHETYPE_SCRIPTS = Object.freeze({
  FEVER_OVERHEAT: {
    syllables: [
      {
        delay: 0,
        dur: 0.1,
        pitchStart: 170,
        pitchEnd: 215,
        from: VOWELS.EH,
        to: VOWELS.EE,
        vol: 0.28,
        consonant: { type: 'fricative', freq: 3400, dur: 0.028, gain: 0.28 }
      },
      {
        delay: 0.105,
        dur: 0.11,
        pitchStart: 205,
        pitchEnd: 245,
        from: VOWELS.ER,
        to: VOWELS.AH,
        vol: 0.3,
        consonant: { type: 'plosive', freq: 1800, dur: 0.02, gain: 0.2 }
      },
      {
        delay: 0.225,
        dur: 0.22,
        pitchStart: 235,
        pitchMid: 295,
        pitchEnd: 255,
        from: VOWELS.AE,
        to: VOWELS.AH,
        vol: 0.34,
        drive: 2,
        vibratoDepth: 0.014
      }
    ],
    accent: { kind: 'brass', freqs: [440, 659.25], delay: 0.02, dur: 0.28, vol: 0.16 }
  },
  MISSION_START: {
    syllables: [
      {
        delay: 0,
        dur: 0.09,
        pitchStart: 155,
        pitchEnd: 170,
        from: VOWELS.IH,
        to: VOWELS.AH,
        vol: 0.28,
        consonant: { type: 'plosive', freq: 950, dur: 0.022, gain: 0.22 }
      },
      {
        delay: 0.095,
        dur: 0.11,
        pitchStart: 168,
        pitchEnd: 148,
        from: VOWELS.ER,
        to: VOWELS.AH,
        vol: 0.28,
        consonant: { type: 'fricative', freq: 2900, dur: 0.032, gain: 0.3 }
      },
      {
        delay: 0.24,
        dur: 0.24,
        pitchStart: 185,
        pitchMid: 222,
        pitchEnd: 165,
        from: VOWELS.AH,
        to: VOWELS.ER,
        vol: 0.35,
        drive: 2,
        consonant: { type: 'fricative', freq: 3800, dur: 0.025, gain: 0.28 }
      }
    ],
    accent: { kind: 'snare_brass', freqs: [329.63, 440], delay: 0.23, dur: 0.26, vol: 0.17 }
  },
  BOSS_WARNING: {
    syllables: [
      {
        delay: 0,
        dur: 0.15,
        pitchStart: 135,
        pitchEnd: 172,
        from: VOWELS.OO,
        to: VOWELS.OH,
        vol: 0.3,
        drive: 2
      },
      {
        delay: 0.16,
        dur: 0.15,
        pitchStart: 168,
        pitchEnd: 132,
        from: VOWELS.IH,
        to: VOWELS.EE,
        vol: 0.29,
        drive: 2,
        consonant: { type: 'plosive', freq: 1400, dur: 0.02, gain: 0.22 }
      },
      {
        delay: 0.35,
        dur: 0.23,
        pitchStart: 148,
        pitchEnd: 108,
        from: VOWELS.OH,
        to: VOWELS.AH,
        vol: 0.36,
        drive: 2,
        consonant: { type: 'fricative', freq: 3600, dur: 0.03, gain: 0.26 }
      }
    ],
    accent: { kind: 'alarm', freqs: [220, 311.13], delay: 0, dur: 0.45, vol: 0.16 }
  },
  HEAVY_DURIAN_WEAPON: {
    syllables: [
      {
        delay: 0,
        dur: 0.085,
        pitchStart: 175,
        pitchEnd: 198,
        from: VOWELS.EH,
        to: VOWELS.AE,
        vol: 0.28,
        consonant: { type: 'fricative', freq: 2600, dur: 0.024, gain: 0.25 }
      },
      {
        delay: 0.095,
        dur: 0.095,
        pitchStart: 192,
        pitchEnd: 215,
        from: VOWELS.OO,
        to: VOWELS.EE,
        vol: 0.29,
        consonant: { type: 'plosive', freq: 1600, dur: 0.02, gain: 0.24 }
      },
      {
        delay: 0.2,
        dur: 0.2,
        pitchStart: 215,
        pitchMid: 245,
        pitchEnd: 185,
        from: VOWELS.AH,
        to: VOWELS.OH,
        vol: 0.34,
        drive: 2
      }
    ],
    accent: { kind: 'metallic', freqs: [587.33, 880], delay: 0.01, dur: 0.2, vol: 0.14 }
  },
  CLEAR_VICTORY: {
    syllables: [
      {
        delay: 0,
        dur: 0.1,
        pitchStart: 185,
        pitchEnd: 210,
        from: VOWELS.IH,
        to: VOWELS.EE,
        vol: 0.28,
        consonant: { type: 'fricative', freq: 3100, dur: 0.022, gain: 0.2 }
      },
      {
        delay: 0.11,
        dur: 0.11,
        pitchStart: 212,
        pitchEnd: 238,
        from: VOWELS.OH,
        to: VOWELS.EE,
        vol: 0.3,
        consonant: { type: 'plosive', freq: 1900, dur: 0.018, gain: 0.22 }
      },
      {
        delay: 0.23,
        dur: 0.26,
        pitchStart: 245,
        pitchMid: 295,
        pitchEnd: 262,
        from: VOWELS.EE,
        to: VOWELS.AH,
        vol: 0.34,
        vibratoDepth: 0.012
      }
    ],
    accent: { kind: 'chime', freqs: [523.25, 659.25, 783.99, 1046.5], delay: 0.04, dur: 0.35, vol: 0.14 }
  },
  THANK_YOU_POW: {
    syllables: [
      {
        delay: 0,
        dur: 0.125,
        pitchStart: 180,
        pitchEnd: 225,
        from: VOWELS.AE,
        to: VOWELS.EH,
        vol: 0.29,
        consonant: { type: 'fricative', freq: 3900, dur: 0.028, gain: 0.24 }
      },
      {
        delay: 0.14,
        dur: 0.2,
        pitchStart: 245,
        pitchEnd: 205,
        from: VOWELS.EE,
        to: VOWELS.OO,
        vol: 0.31,
        vibratoDepth: 0.01
      }
    ],
    accent: { kind: 'chime', freqs: [587.33, 880], delay: 0.02, dur: 0.22, vol: 0.12 }
  },
  GAME_OVER: {
    syllables: [
      {
        delay: 0,
        dur: 0.16,
        pitchStart: 165,
        pitchEnd: 142,
        from: VOWELS.EH,
        to: VOWELS.AE,
        vol: 0.3,
        drive: 1,
        consonant: { type: 'plosive', freq: 1500, dur: 0.02, gain: 0.2 }
      },
      {
        delay: 0.19,
        dur: 0.28,
        pitchStart: 148,
        pitchEnd: 102,
        from: VOWELS.OH,
        to: VOWELS.ER,
        vol: 0.33,
        drive: 2
      }
    ],
    accent: { kind: 'brass', freqs: [220, 164.81], delay: 0.18, dur: 0.38, vol: 0.16 }
  },
  DEFAULT: {
    syllables: [
      {
        delay: 0,
        dur: 0.1,
        pitchStart: 175,
        pitchEnd: 215,
        from: VOWELS.EH,
        to: VOWELS.AH,
        vol: 0.28,
        consonant: { type: 'plosive', freq: 1700, dur: 0.02, gain: 0.2 }
      },
      {
        delay: 0.115,
        dur: 0.16,
        pitchStart: 208,
        pitchEnd: 180,
        from: VOWELS.OH,
        to: VOWELS.EE,
        vol: 0.3
      }
    ],
    accent: { kind: 'chime', freqs: [523.25, 783.99], delay: 0.01, dur: 0.2, vol: 0.12 }
  }
});

export function classifyVoiceArchetype(cueText) {
  const upper = String(cueText || '').toUpperCase();
  if (/(GAME\s*OVER|DEFEAT)/.test(upper)) return 'GAME_OVER';
  if (/(CLEAR|VICTORY|COMPLETE|LIBERATED|\bWIN\b)/.test(upper)) return 'CLEAR_VICTORY';
  if (/(FEVER|OVERHEAT|FURY|RUSH|REVIVE)/.test(upper)) return 'FEVER_OVERHEAT';
  if (/(BOSS|WARNING|DANGER|MUTATED|APPROACHING)/.test(upper)) return 'BOSS_WARNING';
  if (/(MISSION|START)/.test(upper)) return 'MISSION_START';
  if (/(THANK|\bPOW\b|STEADY|\bLAH\b)/.test(upper)) return 'THANK_YOU_POW';
  if (/(HEAVY|DURIAN|WEAPON|IRON|MUSANG|BIO|PRAWN|THORN|BAMBOO|BLAST|THUNDER|CRYO|MECH|TRISHAW|SLUG|COOLING|ONLINE|READY)/.test(upper)) {
    return 'HEAVY_DURIAN_WEAPON';
  }
  return 'DEFAULT';
}

export class ArcadeFoley {
  constructor(synth = null, onInit = null) {
    this.synth = synth || createDSPSynth();
    this._onInit = typeof onInit === 'function' ? onInit : null;
    this._jitterState = 0x2f6e2b1;
    this._cuesTriggered = 0;
    this._announcementsTriggered = 0;
    this._lastArchetype = null;
  }

  setSynth(synth) {
    this.synth = synth || createDSPSynth();
  }

  getDiagnostics() {
    return {
      cuesTriggered: this._cuesTriggered,
      announcementsTriggered: this._announcementsTriggered,
      lastArchetype: this._lastArchetype
    };
  }

  _nextJitter(span = 0.06) {
    this._jitterState = (this._jitterState * 1664525 + 1013904223) >>> 0;
    const unit = this._jitterState / 4294967296;
    return 1 + (unit * 2 - 1) * span;
  }

  _ensureReady() {
    if (!this.synth) return false;
    if (this.synth.muted) return false;
    if (this.synth.isReady()) return true;
    if (this._onInit) {
      return Boolean(this._onInit());
    }
    return this.synth.init();
  }

  _markCue() {
    this._cuesTriggered += 1;
  }

  announce(cueText, optionsOrPitch = {}, rate = 1) {
    if (!this._ensureReady()) return null;

    let baseDelay = 0;
    let pitchScale = 1;
    let rateScale = 1;

    if (typeof optionsOrPitch === 'object' && optionsOrPitch !== null) {
      baseDelay = Math.max(0, clampAudioParam(optionsOrPitch.delay, 0, 2, 0));
      pitchScale = clampAudioParam(optionsOrPitch.pitchScale, 0.7, 1.4, 1);
      rateScale = clampAudioParam(optionsOrPitch.rateScale, 0.7, 1.4, 1);
    } else if (typeof optionsOrPitch === 'number' && Number.isFinite(optionsOrPitch)) {
      pitchScale = clampAudioParam(optionsOrPitch / 0.8, 0.75, 1.35, 1);
      rateScale = clampAudioParam(rate, 0.75, 1.4, 1);
    }

    const archetype = classifyVoiceArchetype(cueText);
    const script = ARCHETYPE_SCRIPTS[archetype] || ARCHETYPE_SCRIPTS.DEFAULT;
    this._lastArchetype = archetype;
    this._announcementsTriggered += 1;
    this._markCue();

    const durScale = 1 / rateScale;
    for (const syl of script.syllables) {
      this.synth.playFormantSyllable({
        pitchStart: syl.pitchStart * pitchScale,
        pitchMid: syl.pitchMid ? syl.pitchMid * pitchScale : null,
        pitchEnd: syl.pitchEnd * pitchScale,
        formantsStart: syl.from,
        formantsEnd: syl.to,
        dur: syl.dur * durScale,
        vol: syl.vol,
        delay: baseDelay + syl.delay * durScale,
        drive: syl.drive || 1,
        bitCrush: true,
        vibratoDepth: syl.vibratoDepth || 0.008,
        consonant: syl.consonant || null,
        wetSend: 0.2,
        delaySend: 0.14,
        bus: 'sfx',
        priority: 3
      });
    }

    this._triggerVoiceAccent(script.accent, baseDelay, durScale);
    return archetype;
  }

  _triggerVoiceAccent(accent, baseDelay, durScale) {
    if (!accent) return;
    const t = baseDelay + accent.delay * durScale;
    if (accent.kind === 'brass') {
      for (let i = 0; i < accent.freqs.length; i++) {
        this.synth.playFMBrassStab(accent.freqs[i], accent.dur, accent.vol, t + i * 0.03, {
          bus: 'sfx',
          pan: i % 2 === 0 ? -0.15 : 0.15,
          reverbSend: 0.22,
          delaySend: 0.14,
          priority: 3
        });
      }
      return;
    }

    if (accent.kind === 'snare_brass') {
      this.synth.playSnare(0.18, t, 1.2, { bus: 'sfx', priority: 3 });
      for (let i = 0; i < accent.freqs.length; i++) {
        this.synth.playFMBrassStab(accent.freqs[i], accent.dur, accent.vol, t + i * 0.025, {
          bus: 'sfx',
          reverbSend: 0.22,
          delaySend: 0.14,
          priority: 3
        });
      }
      return;
    }

    if (accent.kind === 'alarm') {
      this.synth.playFMVoice({
        carrierType: 'sawtooth',
        freqStart: accent.freqs[0],
        freqEnd: accent.freqs[1],
        modRatio: 1.414,
        modIndexStart: 3.5,
        modIndexEnd: 1.5,
        dur: accent.dur,
        vol: accent.vol,
        delay: t,
        filterType: 'bandpass',
        filterFreqStart: 1200,
        filterFreqEnd: 2400,
        q: 2.2,
        wetSend: 0.25,
        delaySend: 0.18,
        bus: 'sfx',
        priority: 3
      });
      this.synth.playGong(73.42, 0.75, 0.18, t, { bus: 'sfx', reverbSend: 0.3, priority: 3 });
      return;
    }

    if (accent.kind === 'metallic') {
      this.synth.playFMMetallicPerc(accent.freqs[0], accent.dur, accent.vol, t, {
        bus: 'sfx',
        reverbSend: 0.22,
        priority: 3
      });
      this.synth.playTempleBell(accent.freqs[1], accent.dur * 1.1, accent.vol * 0.85, t + 0.03, {
        bus: 'sfx',
        reverbSend: 0.22,
        priority: 3
      });
      return;
    }

    if (accent.kind === 'chime') {
      for (let i = 0; i < accent.freqs.length; i++) {
        this.synth.playTempleBell(accent.freqs[i], accent.dur, accent.vol, t + i * 0.04, {
          bus: 'sfx',
          pan: (i % 2 === 0 ? -1 : 1) * 0.15,
          reverbSend: 0.24,
          delaySend: 0.15,
          priority: 3
        });
      }
    }
  }

  swing(heavy = false) {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.05);

    this.synth.playFilteredNoise({
      dur: heavy ? 0.22 : 0.13,
      vol: heavy ? 0.24 : 0.16,
      filterType: 'bandpass',
      freqStart: (heavy ? 480 : 760) * j,
      freqEnd: (heavy ? 1850 : 2300) * j,
      q: 1.8,
      noiseType: 'pink',
      wetSend: 0.12,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: heavy ? 0.15 : 0.09,
      vol: heavy ? 0.16 : 0.1,
      delay: heavy ? 0.07 : 0.04,
      filterType: 'lowpass',
      freqStart: 1900,
      freqEnd: 240,
      q: 1.1,
      noiseType: 'white',
      bus: 'sfx',
      priority: 2
    });

    const clinks = heavy ? 3 : 2;
    for (let i = 0; i < clinks; i++) {
      this.synth.playFMVoice({
        freqStart: (heavy ? 880 : 1240) * (1 + i * 0.12) * j,
        freqEnd: (heavy ? 640 : 960) * j,
        modRatio: 2.73,
        modIndexStart: 3.2,
        modIndexEnd: 0.6,
        dur: 0.045,
        vol: heavy ? 0.12 : 0.09,
        delay: i * (heavy ? 0.032 : 0.025),
        pan: i % 2 === 0 ? -0.14 : 0.14,
        bus: 'sfx',
        priority: 1
      });
    }

    this.synth.playToneSweep({
      type: 'triangle',
      freqStart: (heavy ? 225 : 310) * j,
      freqEnd: (heavy ? 64 : 108) * j,
      dur: heavy ? 0.19 : 0.11,
      vol: heavy ? 0.24 : 0.16,
      drive: heavy ? 1 : 0,
      bus: 'sfx',
      priority: 2
    });
  }

  spinTick() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.06);

    this.synth.playFMVoice({
      freqStart: 780 * j,
      freqEnd: 1140 * j,
      modRatio: 3.14,
      modIndexStart: 3.4,
      modIndexEnd: 0.8,
      dur: 0.055,
      vol: 0.11,
      pan: 0.12,
      wetSend: 0.06,
      bus: 'sfx',
      priority: 1
    });
    this.synth.playFilteredNoise({
      dur: 0.052,
      vol: 0.1,
      filterType: 'bandpass',
      freqStart: 2400 * j,
      freqEnd: 4100 * j,
      q: 2.4,
      noiseType: 'metallic',
      bus: 'sfx',
      priority: 1
    });
  }

  hitMeat(crit = false) {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.05);

    this.synth.playToneSweep({
      type: 'sine',
      freqStart: (crit ? 190 : 155) * j,
      freqEnd: 38,
      dur: crit ? 0.18 : 0.12,
      vol: crit ? 0.34 : 0.26,
      drive: 1,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: crit ? 0.21 : 0.13,
      vol: crit ? 0.3 : 0.22,
      filterType: 'bandpass',
      freqStart: (crit ? 1850 : 1420) * j,
      freqEnd: 260,
      q: 1.5,
      noiseType: 'white',
      wetSend: 0.08,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFMVoice({
      freqStart: (crit ? 1480 : 1120) * j,
      freqEnd: 340,
      modRatio: 2.37,
      modIndexStart: 5.5,
      modIndexEnd: 1.0,
      dur: 0.06,
      vol: crit ? 0.22 : 0.16,
      bus: 'sfx',
      priority: 2
    });

    if (crit) {
      this.synth.playDistortedGuitar(146.83, 0.22, 0.2, 0.012, {
        drive: 2.6,
        heavy: true,
        pan: -0.18,
        bus: 'sfx',
        priority: 3
      });
      this.synth.playDistortedGuitar(220, 0.22, 0.16, 0.018, {
        drive: 2.6,
        heavy: true,
        pan: 0.18,
        bus: 'sfx',
        priority: 3
      });
      this.synth.playFMBrassStab(440, 0.15, 0.14, 0.01, {
        bus: 'sfx',
        reverbSend: 0.18,
        priority: 3
      });
    }
  }

  deflect() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.04);

    this.synth.playFMMetallicPerc(880 * j, 0.26, 0.24, 0, {
      ratio: 1.414,
      bus: 'sfx',
      reverbSend: 0.22,
      delaySend: 0.12,
      priority: 3
    });
    this.synth.playTempleBell(1320 * j, 0.22, 0.14, 0.008, {
      bus: 'sfx',
      reverbSend: 0.2,
      priority: 2
    });
    this.synth.playToneSweep({
      type: 'sawtooth',
      freqStart: 540 * j,
      freqEnd: 2280 * j,
      dur: 0.11,
      vol: 0.17,
      delay: 0.012,
      filterType: 'bandpass',
      filterFreqStart: 920,
      filterFreqEnd: 3400,
      q: 2.2,
      delaySend: 0.14,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.085,
      vol: 0.18,
      filterType: 'highpass',
      freqStart: 3600,
      freqEnd: 7200,
      q: 1.4,
      noiseType: 'metallic',
      wetSend: 0.12,
      bus: 'sfx',
      priority: 2
    });
  }

  gatling() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.05);

    this.synth.playFMVoice({
      freqStart: 2200 * j,
      freqEnd: 680 * j,
      modRatio: 1.7,
      modIndexStart: 4.0,
      modIndexEnd: 0.5,
      dur: 0.025,
      vol: 0.15,
      bus: 'sfx',
      priority: 1
    });
    this.synth.playFilteredNoise({
      dur: 0.055,
      vol: 0.18,
      filterType: 'bandpass',
      freqStart: 2800 * j,
      freqEnd: 420,
      q: 1.1,
      noiseType: 'white',
      bus: 'sfx',
      priority: 1
    });
    this.synth.playToneSweep({
      type: 'triangle',
      freqStart: 245 * j,
      freqEnd: 76,
      dur: 0.045,
      vol: 0.16,
      drive: 1,
      bus: 'sfx',
      priority: 1
    });
    this.synth.playFMVoice({
      freqStart: 3150 * j,
      freqEnd: 2850 * j,
      modRatio: 2.41,
      modIndexStart: 1.8,
      modIndexEnd: 0.3,
      dur: 0.05,
      vol: 0.07,
      delay: 0.016,
      pan: 0.22,
      bus: 'sfx',
      priority: 1
    });
  }

  mortarLaunch() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.04);

    this.synth.playToneSweep({
      type: 'triangle',
      freqStart: 185 * j,
      freqEnd: 58,
      dur: 0.17,
      vol: 0.28,
      filterType: 'bandpass',
      filterFreqStart: 260,
      filterFreqEnd: 120,
      q: 2.8,
      wetSend: 0.12,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.19,
      vol: 0.22,
      filterType: 'bandpass',
      freqStart: 450,
      freqEnd: 1500,
      q: 1.6,
      noiseType: 'pink',
      wetSend: 0.14,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFMVoice({
      freqStart: 1620 * j,
      freqEnd: 460 * j,
      modRatio: 1.0,
      modIndexStart: 0.4,
      modIndexEnd: 0.1,
      dur: 0.26,
      vol: 0.11,
      delay: 0.03,
      delaySend: 0.18,
      wetSend: 0.18,
      bus: 'sfx',
      priority: 2
    });
  }

  zap() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.05);

    this.synth.playFMVoice({
      carrierType: 'sawtooth',
      freqStart: 1340 * j,
      freqEnd: 320 * j,
      modRatio: 3.73,
      modIndexStart: 7.5,
      modIndexEnd: 2.2,
      dur: 0.14,
      vol: 0.2,
      bitCrush: true,
      delaySend: 0.14,
      wetSend: 0.12,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playToneSweep({
      type: 'sawtooth',
      freqStart: 1850 * j,
      freqEnd: 410 * j,
      dur: 0.11,
      vol: 0.15,
      delay: 0.015,
      filterType: 'bandpass',
      filterFreqStart: 3800,
      filterFreqEnd: 720,
      q: 7.5,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.06,
      vol: 0.19,
      filterType: 'highpass',
      freqStart: 3200,
      freqEnd: 1400,
      q: 2.5,
      noiseType: 'metallic',
      bus: 'sfx',
      priority: 2
    });
  }

  freezeShatter() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playTempleBell(1760, 0.24, 0.14, 0, {
      bus: 'sfx',
      pan: -0.24,
      reverbSend: 0.28,
      priority: 2
    });
    this.synth.playTempleBell(2349.32, 0.26, 0.13, 0.025, {
      bus: 'sfx',
      pan: 0.22,
      reverbSend: 0.28,
      priority: 2
    });
    this.synth.playFMVoice({
      freqStart: 3135.96,
      freqEnd: 2980,
      modRatio: 2.756,
      modIndexStart: 3.0,
      modIndexEnd: 0.4,
      dur: 0.22,
      vol: 0.12,
      delay: 0.048,
      wetSend: 0.28,
      delaySend: 0.18,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.14,
      vol: 0.24,
      filterType: 'highpass',
      freqStart: 3800,
      freqEnd: 6200,
      q: 1.8,
      noiseType: 'metallic',
      wetSend: 0.24,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.18,
      vol: 0.18,
      delay: 0.04,
      filterType: 'bandpass',
      freqStart: 5400,
      freqEnd: 2800,
      q: 2.4,
      noiseType: 'white',
      wetSend: 0.24,
      delaySend: 0.14,
      bus: 'sfx',
      priority: 2
    });
  }

  thermobaricBoom() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playFilteredNoise({
      dur: 0.085,
      vol: 0.22,
      filterType: 'bandpass',
      freqStart: 280,
      freqEnd: 2400,
      q: 2.6,
      noiseType: 'pink',
      bus: 'sfx',
      priority: 4
    });
    this.synth.playToneSweep({
      type: 'sawtooth',
      freqStart: 140,
      freqEnd: 460,
      dur: 0.075,
      vol: 0.18,
      bus: 'sfx',
      priority: 4
    });

    this.synth.playToneSweep({
      type: 'sine',
      freqStart: 135,
      freqEnd: 24,
      dur: 0.72,
      delay: 0.065,
      vol: 0.44,
      drive: 2,
      wetSend: 0.25,
      bus: 'sfx',
      priority: 4
    });
    this.synth.playToneSweep({
      type: 'sawtooth',
      freqStart: 210,
      freqEnd: 34,
      dur: 0.48,
      delay: 0.065,
      vol: 0.28,
      drive: 2,
      filterType: 'lowpass',
      filterFreqStart: 1400,
      filterFreqEnd: 180,
      bus: 'sfx',
      priority: 4
    });
    this.synth.playFilteredNoise({
      dur: 0.85,
      vol: 0.42,
      delay: 0.065,
      filterType: 'lowpass',
      freqStart: 1800,
      freqEnd: 110,
      q: 1.1,
      noiseType: 'pink',
      wetSend: 0.48,
      delaySend: 0.22,
      bus: 'sfx',
      priority: 4
    });
    this.synth.playFilteredNoise({
      dur: 0.55,
      vol: 0.26,
      delay: 0.11,
      filterType: 'bandpass',
      freqStart: 3200,
      freqEnd: 650,
      q: 2.0,
      noiseType: 'metallic',
      wetSend: 0.36,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playGong(65.41, 1.35, 0.32, 0.07, {
      bus: 'sfx',
      reverbSend: 0.52,
      delaySend: 0.18,
      priority: 4
    });
  }

  explosion(big = false) {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playToneSweep({
      type: 'sine',
      freqStart: big ? 130 : 165,
      freqEnd: big ? 28 : 42,
      dur: big ? 0.52 : 0.3,
      vol: big ? 0.38 : 0.3,
      drive: big ? 2 : 1,
      wetSend: big ? 0.22 : 0.12,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playToneSweep({
      type: 'sawtooth',
      freqStart: big ? 190 : 240,
      freqEnd: 46,
      dur: big ? 0.36 : 0.22,
      vol: big ? 0.24 : 0.18,
      filterType: 'lowpass',
      filterFreqStart: 1100,
      filterFreqEnd: 180,
      drive: 1,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playFilteredNoise({
      dur: big ? 0.56 : 0.32,
      vol: big ? 0.36 : 0.26,
      filterType: 'lowpass',
      freqStart: big ? 1600 : 1900,
      freqEnd: 160,
      q: 1.2,
      noiseType: 'pink',
      wetSend: big ? 0.3 : 0.18,
      delaySend: big ? 0.12 : 0.05,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playFMMetallicPerc(big ? 165 : 260, big ? 0.45 : 0.24, big ? 0.18 : 0.12, 0.02, {
      ratio: 1.483,
      bus: 'sfx',
      reverbSend: 0.25,
      priority: 2
    });
  }

  gasBurst() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playFilteredNoise({
      dur: 0.38,
      vol: 0.22,
      filterType: 'bandpass',
      freqStart: 2200,
      freqEnd: 680,
      q: 2.2,
      noiseType: 'pink',
      wetSend: 0.18,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFMVoice({
      freqStart: 210,
      freqEnd: 120,
      modRatio: 2.15,
      modIndexStart: 3.8,
      modIndexEnd: 1.2,
      dur: 0.32,
      vol: 0.18,
      filterType: 'bandpass',
      filterFreqStart: 420,
      filterFreqEnd: 880,
      q: 4.5,
      wetSend: 0.15,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playToneSweep({
      type: 'triangle',
      freqStart: 160,
      freqEnd: 310,
      dur: 0.22,
      delay: 0.06,
      vol: 0.12,
      vibratoRate: 18,
      vibratoDepth: 0.12,
      filterType: 'bandpass',
      filterFreqStart: 380,
      filterFreqEnd: 740,
      q: 5.0,
      bus: 'sfx',
      priority: 2
    });
  }

  eatDurian() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playFilteredNoise({
      dur: 0.09,
      vol: 0.22,
      filterType: 'bandpass',
      freqStart: 2400,
      freqEnd: 950,
      q: 1.6,
      noiseType: 'white',
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.07,
      vol: 0.16,
      delay: 0.055,
      filterType: 'bandpass',
      freqStart: 2900,
      freqEnd: 1100,
      q: 1.8,
      noiseType: 'white',
      bus: 'sfx',
      priority: 2
    });

    const notes = [293.66, 329.63, 392.0, 440.0, 587.33];
    for (let i = 0; i < notes.length; i++) {
      this.synth.playFMVoice({
        freqStart: notes[i],
        freqEnd: notes[i],
        modRatio: 3.0,
        modIndexStart: 2.4,
        modIndexEnd: 0.25,
        dur: i === notes.length - 1 ? 0.22 : 0.11,
        vol: i === notes.length - 1 ? 0.2 : 0.16,
        delay: 0.04 + i * 0.05,
        pan: (i - 2) * 0.1,
        wetSend: 0.22,
        delaySend: 0.16,
        bus: 'sfx',
        priority: 2
      });
    }
  }

  overheat(cueText = 'SUPER DURIAN FEVER!') {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playFilteredNoise({
      dur: 0.22,
      vol: 0.22,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 3200,
      q: 2.0,
      noiseType: 'pink',
      wetSend: 0.2,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playFMBrassStab(220, 0.28, 0.2, 0, {
      bus: 'sfx',
      reverbSend: 0.24,
      delaySend: 0.14,
      priority: 3
    });
    this.synth.playFMBrassStab(329.63, 0.28, 0.19, 0.04, {
      bus: 'sfx',
      pan: -0.2,
      reverbSend: 0.24,
      priority: 3
    });
    this.synth.playFMBrassStab(440, 0.34, 0.22, 0.08, {
      bus: 'sfx',
      pan: 0.2,
      reverbSend: 0.28,
      delaySend: 0.18,
      priority: 3
    });
    this.synth.playDistortedGuitar(220, 0.36, 0.18, 0.05, {
      bus: 'sfx',
      heavy: true,
      priority: 3
    });

    if (cueText) {
      this.announce(cueText, { delay: 0.12 });
    }
  }

  pickup(cueText = '') {
    if (!this._ensureReady()) return;
    this._markCue();

    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.synth.playFMLead(notes[i], i === notes.length - 1 ? 0.18 : 0.08, 0.15, i * 0.045, {
        bus: 'sfx',
        modRatio: 2.0,
        vibratoDepth: 0.004,
        pan: (i % 2 === 0 ? -1 : 1) * 0.12,
        reverbSend: 0.2,
        delaySend: 0.15,
        priority: 2
      });
    }

    if (cueText) {
      this.announce(cueText, { delay: 0.08 });
    }
  }

  coin() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playTempleBell(987.77, 0.09, 0.12, 0, {
      bus: 'sfx',
      reverbSend: 0.16,
      delaySend: 0.1,
      priority: 2
    });
    this.synth.playTempleBell(1318.51, 0.16, 0.14, 0.045, {
      bus: 'sfx',
      reverbSend: 0.2,
      delaySend: 0.14,
      priority: 2
    });
  }

  menuMove() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playFMVoice({
      freqStart: 440,
      freqEnd: 560,
      modRatio: 2.0,
      modIndexStart: 1.6,
      modIndexEnd: 0.3,
      dur: 0.045,
      vol: 0.12,
      wetSend: 0.08,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFilteredNoise({
      dur: 0.025,
      vol: 0.06,
      filterType: 'highpass',
      freqStart: 2800,
      freqEnd: 4000,
      q: 1.2,
      noiseType: 'white',
      bus: 'sfx',
      priority: 1
    });
  }

  menuConfirm() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playFMBrassStab(523.25, 0.09, 0.14, 0, {
      bus: 'sfx',
      reverbSend: 0.16,
      priority: 2
    });
    this.synth.playFMBrassStab(783.99, 0.14, 0.16, 0.045, {
      bus: 'sfx',
      reverbSend: 0.2,
      delaySend: 0.12,
      priority: 2
    });
    this.synth.playTempleBell(1046.5, 0.16, 0.11, 0.055, {
      bus: 'sfx',
      reverbSend: 0.2,
      priority: 2
    });
  }

  stageClearFanfare() {
    if (!this._ensureReady()) return;
    this._markCue();

    const melody = [
      { freq: 523.25, dur: 0.11, offset: 0 },
      { freq: 659.25, dur: 0.11, offset: 0.12 },
      { freq: 783.99, dur: 0.11, offset: 0.24 },
      { freq: 1046.5, dur: 0.22, offset: 0.36 },
      { freq: 783.99, dur: 0.11, offset: 0.6 },
      { freq: 1046.5, dur: 0.42, offset: 0.73 }
    ];
    for (const note of melody) {
      this.synth.playFMBrassStab(note.freq, note.dur, 0.18, note.offset, {
        bus: 'sfx',
        reverbSend: 0.3,
        delaySend: 0.18,
        priority: 3
      });
    }

    this.synth.playFMSlapBass(130.81, 0.28, 0.2, 0, { bus: 'sfx', priority: 3 });
    this.synth.playFMSlapBass(196.0, 0.28, 0.2, 0.36, { bus: 'sfx', priority: 3 });
    this.synth.playFMSlapBass(261.63, 0.48, 0.22, 0.73, { bus: 'sfx', priority: 3 });
    this.synth.playSnare(0.18, 0.35, 1.15, { bus: 'sfx', priority: 2 });
    this.synth.playGong(130.81, 0.95, 0.22, 0.73, {
      bus: 'sfx',
      reverbSend: 0.38,
      priority: 3
    });
    this.synth.playFMChordPad([261.63, 329.63, 392.0, 523.25], 0.55, 0.14, 0.73, {
      bus: 'sfx',
      reverbSend: 0.35,
      priority: 3
    });
  }

  alienScream() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.14);
    const base = 520 * j;

    this.synth.playFMVoice({
      carrierType: 'sawtooth',
      freqStart: base,
      freqEnd: base * 0.34,
      modRatio: 2.31,
      modIndexStart: 4.5,
      modIndexEnd: 1.4,
      dur: 0.2,
      vol: 0.14,
      filterType: 'bandpass',
      filterFreqStart: 1600,
      filterFreqEnd: 480,
      q: 2.5,
      wetSend: 0.14,
      bus: 'sfx',
      priority: 1
    });
    this.synth.playToneSweep({
      type: 'sawtooth',
      freqStart: base * 1.03,
      freqEnd: base * 0.38,
      dur: 0.18,
      vol: 0.09,
      vibratoRate: 24,
      vibratoDepth: 0.08,
      bus: 'sfx',
      priority: 1
    });
  }

  alienShoot() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.06);

    this.synth.playFMVoice({
      freqStart: 820 * j,
      freqEnd: 240 * j,
      modRatio: 1.5,
      modIndexStart: 2.6,
      modIndexEnd: 0.6,
      dur: 0.11,
      vol: 0.12,
      delaySend: 0.08,
      bus: 'sfx',
      priority: 1
    });
    this.synth.playFilteredNoise({
      dur: 0.045,
      vol: 0.08,
      filterType: 'bandpass',
      freqStart: 2600,
      freqEnd: 900,
      q: 2.0,
      noiseType: 'white',
      bus: 'sfx',
      priority: 1
    });
  }

  playerHurt() {
    if (!this._ensureReady()) return;
    this._markCue();

    this.synth.playToneSweep({
      type: 'sine',
      freqStart: 240,
      freqEnd: 58,
      dur: 0.22,
      vol: 0.3,
      drive: 1,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playFilteredNoise({
      dur: 0.18,
      vol: 0.28,
      filterType: 'lowpass',
      freqStart: 1250,
      freqEnd: 200,
      q: 1.3,
      noiseType: 'pink',
      wetSend: 0.14,
      bus: 'sfx',
      priority: 3
    });
    this.synth.playFMVoice({
      carrierType: 'sawtooth',
      freqStart: 210,
      freqEnd: 92,
      modRatio: 1.75,
      modIndexStart: 4.0,
      modIndexEnd: 1.0,
      dur: 0.2,
      vol: 0.2,
      bitCrush: true,
      bus: 'sfx',
      priority: 3
    });
  }

  jump() {
    if (!this._ensureReady()) return;
    this._markCue();
    const j = this._nextJitter(0.04);

    this.synth.playToneSweep({
      type: 'triangle',
      freqStart: 195 * j,
      freqEnd: 445 * j,
      dur: 0.1,
      vol: 0.14,
      bus: 'sfx',
      priority: 2
    });
    this.synth.playFMVoice({
      freqStart: 320 * j,
      freqEnd: 620 * j,
      modRatio: 2.0,
      modIndexStart: 1.2,
      modIndexEnd: 0.2,
      dur: 0.075,
      vol: 0.08,
      bus: 'sfx',
      priority: 1
    });
    this.synth.playFilteredNoise({
      dur: 0.032,
      vol: 0.07,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 2400,
      q: 1.4,
      noiseType: 'pink',
      bus: 'sfx',
      priority: 1
    });
  }
}

export function createArcadeFoley(synth = null, onInit = null) {
  return new ArcadeFoley(synth, onInit);
}
