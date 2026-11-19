// Neo-Geo / SNK Heavy-Metal + Nanyang Percussion Web Audio BGM Sequencer
// Driven deterministically from the main loop via bgm.update(dt) — zero external assets!

const NOTE_FREQ = {};
(function buildFreqTable() {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let oct = 1; oct <= 7; oct++) {
    for (let i = 0; i < 12; i++) {
      const midi = (oct + 1) * 12 + i;
      NOTE_FREQ[`${names[i]}${oct}`] = 440 * Math.pow(2, (midi - 69) / 12);
    }
  }
})();

const TRACKS = {
  title: {
    bpm: 132,
    leadWave: 'square',
    bassWave: 'triangle',
    leadVol: 0.055,
    bassVol: 0.08,
    lead: [
      'E5', null, 'G5', 'A5', 'B5', null, 'A5', 'G5',
      'E5', 'D5', 'E5', 'G5', 'A5', null, null, null,
      'B5', null, 'D6', 'B5', 'A5', 'G5', 'E5', 'D5',
      'E5', null, 'D5', 'B4', 'E5', null, null, null
    ],
    bass: [
      'E2', 'E2', 'B2', 'E2', 'G2', 'G2', 'D3', 'G2',
      'A2', 'A2', 'E3', 'A2', 'B2', 'B2', 'F#2', 'B2',
      'E2', 'E2', 'B2', 'E2', 'G2', 'G2', 'D3', 'G2',
      'A2', 'B2', 'C3', 'D3', 'E2', 'B2', 'E2', null
    ],
    drums: 'K.H.S.H.K.K.S.H.K.H.S.H.K.S.K.S.'
  },
  stage1: {
    bpm: 152,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    leadVol: 0.052,
    bassVol: 0.075,
    lead: [
      'E4', 'E4', 'G4', 'E4', 'A4', null, 'G4', 'E4',
      'B4', null, 'A4', 'G4', 'A4', 'G4', 'E4', 'D4',
      'E4', 'E4', 'G4', 'B4', 'D5', null, 'B4', 'A4',
      'G4', 'A4', 'B4', 'G4', 'E4', null, 'D4', 'D#4'
    ],
    bass: [
      'E2', 'E2', 'E2', 'E2', 'G2', 'G2', 'A2', 'A2',
      'B2', 'B2', 'A2', 'G2', 'F#2', 'F#2', 'B1', 'B1',
      'E2', 'E2', 'E2', 'G2', 'D2', 'D2', 'D2', 'F#2',
      'C2', 'C2', 'B1', 'B1', 'E2', 'E2', 'D2', 'D#2'
    ],
    drums: 'K.H.S.H.K.K.S.H.K.H.S.K.K.H.S.S.'
  },
  stage2: {
    bpm: 142,
    leadWave: 'square',
    bassWave: 'triangle',
    leadVol: 0.052,
    bassVol: 0.08,
    // Kek Lok Si Oriental Pentatonic + War Drums!
    lead: [
      'D5', null, 'F5', 'G5', 'A5', null, 'C6', 'A5',
      'G5', 'F5', 'D5', 'C5', 'D5', null, null, 'A4',
      'D5', 'F5', 'G5', 'A5', 'D6', null, 'C6', 'A5',
      'G5', null, 'F5', 'C5', 'D5', null, null, null
    ],
    bass: [
      'D2', 'D2', 'A2', 'D2', 'D2', 'D2', 'C2', 'C2',
      'G2', 'G2', 'F2', 'F2', 'D2', 'A2', 'D2', 'C2',
      'D2', 'D2', 'A2', 'D2', 'Bb1', 'Bb1', 'C2', 'C2',
      'G2', 'G2', 'A2', 'A2', 'D2', 'D2', 'A1', 'C2'
    ],
    drums: 'K.K.S.H.K.H.K.S.K.K.S.H.K.S.K.K.'
  },
  stage3: {
    bpm: 156,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    leadVol: 0.048,
    bassVol: 0.075,
    // Bayan Lepas Cyber-Fab Neon Synthwave Shred!
    lead: [
      'F#4', 'A4', 'C#5', 'F#5', 'E5', 'C#5', 'B4', 'A4',
      'F#4', 'A4', 'D5', 'F#5', 'E5', null, 'C#5', null,
      'F#4', 'A4', 'C#5', 'F#5', 'G5', 'F#5', 'E5', 'C#5',
      'D5', 'C#5', 'B4', 'A4', 'G#4', 'B4', 'C#5', 'F4'
    ],
    bass: [
      'F#2', 'F#2', 'F#3', 'F#2', 'E2', 'E2', 'E3', 'E2',
      'D2', 'D2', 'D3', 'D2', 'C#2', 'C#2', 'F2', 'C#2',
      'F#2', 'F#2', 'F#3', 'F#2', 'G2', 'G2', 'E2', 'E2',
      'D2', 'D2', 'B1', 'B1', 'C#2', 'C#2', 'C#3', 'C#2'
    ],
    drums: 'K.H.S.H.K.H.S.H.K.K.S.H.K.H.S.S.'
  },
  stage4: {
    bpm: 154,
    leadWave: 'square',
    bassWave: 'sawtooth',
    leadVol: 0.052,
    bassVol: 0.075,
    // Straits Ferry Galloping Naval Metal!
    lead: [
      'A4', null, 'A4', 'B4', 'C5', null, 'B4', 'A4',
      'G4', null, 'G4', 'A4', 'B4', null, 'G4', 'E4',
      'F4', null, 'A4', 'C5', 'E5', null, 'D5', 'C5',
      'B4', 'C5', 'B4', 'G#4', 'A4', null, null, 'E4'
    ],
    bass: [
      'A2', 'A2', 'A2', 'E2', 'A2', 'A2', 'A2', 'E2',
      'G2', 'G2', 'G2', 'D2', 'G2', 'G2', 'G2', 'E2',
      'F2', 'F2', 'F2', 'C2', 'D2', 'D2', 'D2', 'A1',
      'E2', 'E2', 'F2', 'E2', 'A2', 'E2', 'A1', null
    ],
    drums: 'K.K.S.K.K.K.S.H.K.K.S.K.K.S.S.K.'
  },
  stage5: {
    bpm: 164,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    leadVol: 0.055,
    bassVol: 0.08,
    // Balik Pulau Sacred Durian Finale Anthem!
    lead: [
      'C5', null, 'D#5', 'F5', 'G5', null, 'G#5', 'G5',
      'F5', 'D#5', 'D5', 'F5', 'G5', null, null, 'G4',
      'G#5', null, 'G5', 'F5', 'D#5', null, 'D5', 'C5',
      'D5', 'D#5', 'F5', 'G5', 'C5', null, 'B4', null
    ],
    bass: [
      'C2', 'C2', 'G2', 'C2', 'G#1', 'G#1', 'D#2', 'G#1',
      'A#1', 'A#1', 'F2', 'A#1', 'G1', 'G1', 'B1', 'G1',
      'G#1', 'G#1', 'D#2', 'G#1', 'D#2', 'D#2', 'C2', 'C2',
      'F2', 'F2', 'G2', 'G2', 'C2', 'C2', 'G1', 'B1'
    ],
    drums: 'K.H.S.K.K.H.S.H.K.K.S.K.K.S.S.S.'
  },
  boss: {
    bpm: 174,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    leadVol: 0.058,
    bassVol: 0.085,
    // Urgent Chromatic SNK Boss Shred!
    lead: [
      'E4', 'F4', 'E4', 'G4', 'F#4', 'E4', 'A#4', 'A4',
      'E4', 'F4', 'E4', 'C5', 'B4', null, 'A#4', null,
      'E5', 'D#5', 'D5', 'C#5', 'C5', 'B4', 'A#4', 'A4',
      'G4', 'F#4', 'F4', 'E4', 'A#4', null, 'B4', null
    ],
    bass: [
      'E2', 'F2', 'E2', 'E2', 'F#2', 'E2', 'G2', 'F#2',
      'E2', 'F2', 'E2', 'C2', 'B1', 'B1', 'A#1', 'A#1',
      'E2', 'E2', 'D#2', 'D2', 'C#2', 'C2', 'B1', 'A#1',
      'A1', 'G#1', 'G1', 'F#1', 'F1', 'F1', 'B1', 'B1'
    ],
    drums: 'K.S.K.S.K.K.S.K.K.S.K.S.K.S.S.S.'
  },
  shop: {
    bpm: 112,
    leadWave: 'triangle',
    bassWave: 'sine',
    leadVol: 0.055,
    bassVol: 0.075,
    // Chill Penang Kopitiam Night Lounge
    lead: [
      'G4', null, 'B4', 'D5', 'E5', null, 'D5', null,
      'C5', 'B4', 'A4', 'G4', 'A4', null, null, null,
      'F#4', null, 'A4', 'C5', 'D5', null, 'B4', null,
      'G4', null, 'A4', 'B4', 'G4', null, null, null
    ],
    bass: [
      'G2', null, 'D3', null, 'E2', null, 'B2', null,
      'C2', null, 'G2', null, 'D2', null, 'A2', null,
      'D2', null, 'A2', null, 'G2', null, 'D2', null,
      'C2', null, 'D2', null, 'G2', null, 'D2', null
    ],
    drums: 'K...H.S.K.H...S.K...H.S.K.H.S...'
  }
};

export class ArcadeBGM {
  constructor(sfxRef) {
    this.sfx = sfxRef;
    this.currentTrack = null;
    this.step = 0;
    this.stepTimer = 0;
    this.enabled = true;
  }

  play(trackName) {
    if (this.currentTrack === trackName) return;
    if (!TRACKS[trackName]) {
      this.currentTrack = null;
      return;
    }
    this.currentTrack = trackName;
    this.step = 0;
    this.stepTimer = 0;
  }

  stop() {
    this.currentTrack = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  update(dt) {
    if (!this.enabled || this.sfx.muted || !this.currentTrack) return;
    const ctx = this.sfx.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const tr = TRACKS[this.currentTrack];
    if (!tr) return;

    const stepDur = 60 / tr.bpm / 2; // 8th-note steps
    this.stepTimer += dt;
    while (this.stepTimer >= stepDur) {
      this.stepTimer -= stepDur;
      this.triggerStep(tr, this.step, stepDur);
      this.step = (this.step + 1) % tr.lead.length;
    }
  }

  triggerStep(tr, idx, stepDur) {
    const lNote = tr.lead[idx % tr.lead.length];
    if (lNote && NOTE_FREQ[lNote]) {
      const f = NOTE_FREQ[lNote];
      this.sfx.tone(tr.leadWave, f, f * 0.998, stepDur * 0.88, tr.leadVol);
    }

    const bNote = tr.bass[idx % tr.bass.length];
    if (bNote && NOTE_FREQ[bNote]) {
      const bf = NOTE_FREQ[bNote];
      this.sfx.tone(tr.bassWave, bf, bf, stepDur * 0.92, tr.bassVol);
    }

    const dChar = tr.drums[idx % tr.drums.length];
    if (dChar === 'K') {
      this.sfx.tone('sine', 135, 36, 0.085, 0.11);
    } else if (dChar === 'S') {
      this.sfx.noise(0.075, 0.075, 1800);
      this.sfx.tone('triangle', 210, 95, 0.06, 0.06);
    } else if (dChar === 'H') {
      this.sfx.noise(0.03, 0.032, 5200);
    }
  }
}
