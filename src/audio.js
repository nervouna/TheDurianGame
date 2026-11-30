// Neo-Geo / Arcade style Web Audio synthesizer + Metal Slug voice stingers + BGM hook
import { ArcadeBGM } from './bgm.js';
import { createDSPSynth } from './audio/dsp_synth.js';

class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.synth = createDSPSynth();
    this.bgm = new ArcadeBGM(this, this.synth);
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch (_) {}
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.synth) {
      if (this.ctx && !this.synth.isReady()) {
        this.synth.init(this.ctx);
      } else if (!this.ctx && this.synth.init()) {
        this.ctx = this.synth.ctx;
      }
      this.synth.setMuted(this.muted);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.synth) {
      this.synth.setMuted(this.muted);
    }
    if (this.muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    return this.muted;
  }

  announce(text, pitch = 0.85, rate = 1.15) {
    if (this.muted || typeof window === 'undefined') return;
    try {
      if ('speechSynthesis' in window && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.pitch = pitch;
        u.rate = rate;
        u.volume = 0.7;
        window.speechSynthesis.speak(u);
      }
    } catch (_) {}
  }

  tone(type, freqStart, freqEnd, duration, vol = 0.2, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise(duration, vol = 0.25, filterFreq = 900, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const t0 = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(120, t0 + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t0);
  }

  swing(heavy = false) {
    this.noise(heavy ? 0.18 : 0.11, heavy ? 0.22 : 0.14, heavy ? 1400 : 1900);
    this.tone('triangle', heavy ? 260 : 340, heavy ? 95 : 130, heavy ? 0.16 : 0.1, 0.18);
  }

  spinTick() {
    this.noise(0.05, 0.09, 2200);
    this.tone('sawtooth', 190, 120, 0.05, 0.08);
  }

  hitMeat(crit = false) {
    this.noise(crit ? 0.22 : 0.13, crit ? 0.36 : 0.25, crit ? 1500 : 1100);
    this.tone('square', crit ? 220 : 160, 45, crit ? 0.2 : 0.12, crit ? 0.3 : 0.22);
    if (crit) {
      this.tone('sawtooth', 520, 140, 0.15, 0.18, 0.02);
    }
  }

  deflect() {
    this.tone('square', 680, 1480, 0.09, 0.2);
    this.tone('triangle', 1200, 880, 0.08, 0.15, 0.03);
  }

  gatling() {
    this.noise(0.045, 0.16, 2600);
    this.tone('square', 280, 95, 0.045, 0.15);
  }

  mortarLaunch() {
    this.noise(0.14, 0.22, 950);
    this.tone('triangle', 180, 68, 0.16, 0.24);
  }

  zap() {
    this.tone('sawtooth', 980, 260, 0.09, 0.17);
    this.tone('square', 1420, 520, 0.07, 0.13, 0.03);
  }

  freezeShatter() {
    this.noise(0.16, 0.24, 4200);
    this.tone('sine', 1200, 2200, 0.08, 0.16);
    this.tone('triangle', 1760, 880, 0.12, 0.14, 0.04);
  }

  thermobaricBoom() {
    this.noise(0.68, 0.5, 950);
    this.tone('sawtooth', 165, 24, 0.58, 0.36);
    this.tone('square', 330, 55, 0.38, 0.24, 0.06);
  }

  explosion(big = false) {
    this.noise(big ? 0.55 : 0.32, big ? 0.45 : 0.32, big ? 800 : 1100);
    this.tone('sawtooth', big ? 130 : 170, 28, big ? 0.48 : 0.28, 0.32);
  }

  gasBurst() {
    this.noise(0.38, 0.22, 650);
    this.tone('sine', 240, 95, 0.32, 0.16);
    this.tone('triangle', 150, 210, 0.25, 0.1, 0.08);
  }

  eatDurian() {
    this.noise(0.08, 0.2, 1600);
    this.tone('square', 330, 440, 0.08, 0.18, 0.04);
    this.tone('square', 440, 587, 0.08, 0.18, 0.12);
    this.tone('square', 587, 880, 0.16, 0.22, 0.20);
  }

  overheat(voiceLine = 'SUPER DURIAN FEVER!') {
    this.tone('sawtooth', 220, 660, 0.28, 0.25);
    this.tone('square', 440, 880, 0.32, 0.22, 0.08);
    this.announce(voiceLine, 0.72, 1.1);
  }

  pickup(voiceText) {
    this.tone('square', 523, 659, 0.07, 0.18);
    this.tone('square', 659, 784, 0.07, 0.18, 0.07);
    this.tone('square', 784, 1046, 0.15, 0.22, 0.14);
    if (voiceText) this.announce(voiceText, 0.78, 1.18);
  }

  coin() {
    this.tone('square', 987, 1318, 0.06, 0.12);
  }

  menuMove() {
    this.tone('square', 440, 520, 0.045, 0.11);
  }

  menuConfirm() {
    this.tone('square', 523, 784, 0.06, 0.14);
    this.tone('square', 784, 1046, 0.1, 0.16, 0.05);
  }

  stageClearFanfare() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    const durs = [0.11, 0.11, 0.11, 0.22, 0.11, 0.36];
    let t = 0;
    for (let i = 0; i < notes.length; i++) {
      this.tone('square', notes[i], notes[i], durs[i], 0.2, t);
      t += durs[i] + 0.02;
    }
  }

  alienScream() {
    const base = 460 + Math.random() * 180;
    this.tone('sawtooth', base, base * 0.35, 0.18, 0.13);
  }

  alienShoot() {
    this.tone('sine', 760, 260, 0.11, 0.1);
  }

  playerHurt() {
    this.noise(0.18, 0.3, 900);
    this.tone('sawtooth', 260, 70, 0.24, 0.28);
  }

  jump() {
    this.tone('square', 190, 420, 0.1, 0.12);
  }
}

export const sfx = new ArcadeAudio();
