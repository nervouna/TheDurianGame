import { createDSPSynth } from './audio/dsp_synth.js';
import { AdaptiveBGM } from './audio/adaptive_bgm.js';
import { ArcadeFoley } from './audio/foley.js';

export class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 1.0;
    this.synth = createDSPSynth();
    this.bgm = new AdaptiveBGM(this, this.synth);
    this.foley = new ArcadeFoley(this.synth, () => this.init());
  }

  _syncSynth() {
    if (!this.synth) {
      this.synth = createDSPSynth();
    }
    if (this.bgm && this.bgm.synth !== this.synth) {
      this.bgm.synth = this.synth;
    }
    if (this.foley && this.foley.synth !== this.synth) {
      this.foley.setSynth(this.synth);
    }
  }

  _foley() {
    this._syncSynth();
    return this.foley;
  }

  init() {
    this._syncSynth();
    const ready = this.ctx
      ? this.synth.init(this.ctx)
      : this.synth.init();
    if (ready && this.synth.ctx) {
      this.ctx = this.synth.ctx;
    }
    this.synth.setMasterVolume(this.volume);
    this.synth.setMuted(this.muted);
    return ready;
  }

  toggleMute() {
    this._syncSynth();
    this.muted = !this.muted;
    this.synth.setMuted(this.muted);
    if (typeof this.onMuteChanged === 'function') {
      try {
        this.onMuteChanged(this.muted);
      } catch (_) {}
    }
    return this.muted;
  }

  setVolume(v) {
    this._syncSynth();
    const num = Number(v);
    if (Number.isFinite(num)) {
      this.volume = Math.max(0, Math.min(1, num));
    }
    this.synth.setMasterVolume(this.volume);
    return this.volume;
  }

  getDiagnostics() {
    this._syncSynth();
    const synthDiag = this.synth.getDiagnostics();
    const bgmStatus = this.bgm && typeof this.bgm.getAdaptiveStatus === 'function'
      ? this.bgm.getAdaptiveStatus()
      : null;
    const foleyDiag = this.foley && typeof this.foley.getDiagnostics === 'function'
      ? this.foley.getDiagnostics()
      : null;

    return {
      ready: Boolean(synthDiag?.ready),
      muted: this.muted,
      volume: this.volume,
      masterVolume: synthDiag ? synthDiag.masterVolume : this.volume,
      muffled: Boolean(synthDiag?.muffled),
      activeVoices: synthDiag ? synthDiag.activeVoices : 0,
      peakVoices: synthDiag ? synthDiag.peakVoices : 0,
      createdVoices: synthDiag ? synthDiag.createdVoices : 0,
      disposedVoices: synthDiag ? synthDiag.disposedVoices : 0,
      bufferAllocations: synthDiag ? synthDiag.bufferAllocations : 0,
      cuesTriggered: foleyDiag ? foleyDiag.cuesTriggered : 0,
      announcementsTriggered: foleyDiag ? foleyDiag.announcementsTriggered : 0,
      lastArchetype: foleyDiag ? foleyDiag.lastArchetype : null,
      bgm: bgmStatus
    };
  }

  announce(cueText, pitchOrOptions = {}, rate = 1) {
    return this._foley().announce(cueText, pitchOrOptions, rate);
  }

  swing(heavy = false) {
    this._foley().swing(heavy);
  }

  spinTick() {
    this._foley().spinTick();
  }

  hitMeat(crit = false) {
    this._foley().hitMeat(crit);
  }

  deflect() {
    this._foley().deflect();
  }

  gatling() {
    this._foley().gatling();
  }

  mortarLaunch() {
    this._foley().mortarLaunch();
  }

  zap() {
    this._foley().zap();
  }

  freezeShatter() {
    this._foley().freezeShatter();
  }

  thermobaricBoom() {
    this._foley().thermobaricBoom();
  }

  explosion(big = false) {
    this._foley().explosion(big);
  }

  gasBurst() {
    this._foley().gasBurst();
  }

  eatDurian() {
    this._foley().eatDurian();
  }

  overheat(cueText = 'SUPER DURIAN FEVER!') {
    this._foley().overheat(cueText);
  }

  pickup(cueText = '') {
    this._foley().pickup(cueText);
  }

  coin() {
    this._foley().coin();
  }

  menuMove() {
    this._foley().menuMove();
  }

  menuConfirm() {
    this._foley().menuConfirm();
  }

  stageClearFanfare() {
    this._foley().stageClearFanfare();
  }

  alienScream() {
    this._foley().alienScream();
  }

  alienShoot() {
    this._foley().alienShoot();
  }

  playerHurt() {
    this._foley().playerHurt();
  }

  jump() {
    this._foley().jump();
  }
}

export const sfx = new ArcadeAudio();
