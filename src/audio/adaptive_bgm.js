import { createDSPSynth } from './dsp_synth.js';

export const STEPS_PER_TRACK = 64;
export const HARMONY_COMBO_THRESHOLD = 8;
export const SOLO_COMBO_THRESHOLD = 20;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_ALIASES = {
  Db: 'C#',
  Eb: 'D#',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#'
};

export const NOTE_FREQ = buildFreqTable();

function buildFreqTable() {
  const table = {};
  for (let oct = 1; oct <= 7; oct++) {
    for (let i = 0; i < 12; i++) {
      const midi = (oct + 1) * 12 + i;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const sharpName = `${NOTE_NAMES[i]}${oct}`;
      table[sharpName] = freq;
    }
    for (const [flat, sharp] of Object.entries(FLAT_ALIASES)) {
      table[`${flat}${oct}`] = table[`${sharp}${oct}`];
    }
  }
  return table;
}

const CHORD_NOTES = {
  Em: ['E3', 'G3', 'B3', 'E4'],
  Em7: ['E3', 'G3', 'B3', 'D4'],
  G: ['G3', 'B3', 'D4', 'G4'],
  G7: ['G3', 'B3', 'D4', 'F4'],
  Gmaj7: ['G3', 'B3', 'D4', 'F#4'],
  Am: ['A3', 'C4', 'E4', 'A4'],
  Am7: ['A3', 'C4', 'E4', 'G4'],
  A: ['A3', 'C#4', 'E4', 'A4'],
  A7: ['A3', 'C#4', 'E4', 'G4'],
  Bm: ['B3', 'D4', 'F#4', 'B4'],
  Bm7: ['B3', 'D4', 'F#4', 'A4'],
  B7: ['B3', 'D#4', 'F#4', 'A4'],
  C: ['C3', 'E3', 'G3', 'C4'],
  Cmaj7: ['C3', 'E3', 'G3', 'B3'],
  Cm: ['C3', 'Eb3', 'G3', 'C4'],
  D: ['D3', 'F#3', 'A3', 'D4'],
  D7: ['D3', 'F#3', 'A3', 'C4'],
  Dm: ['D3', 'F3', 'A3', 'D4'],
  Eb: ['Eb3', 'G3', 'Bb3', 'Eb4'],
  E: ['E3', 'G#3', 'B3', 'E4'],
  E7: ['E3', 'G#3', 'B3', 'D4'],
  F: ['F3', 'A3', 'C4', 'F4'],
  Fm: ['F3', 'Ab3', 'C4', 'F4'],
  'F#m': ['F#3', 'A3', 'C#4', 'F#4'],
  'C#7': ['C#3', 'F3', 'G#3', 'B3'],
  Gm7: ['G3', 'Bb3', 'D4', 'F4'],
  Bb: ['Bb2', 'D3', 'F3', 'Bb3'],
  Ab: ['Ab2', 'C3', 'Eb3', 'Ab3']
};

export const CHORDS = Object.fromEntries(
  Object.entries(CHORD_NOTES).map(([name, notes]) => [
    name,
    notes.map((n) => NOTE_FREQ[n]).filter((f) => Number.isFinite(f))
  ])
);

function tokenizeBars(bars, trackId, laneName) {
  if (!Array.isArray(bars) || bars.length !== 4) {
    throw new Error(`Track ${trackId} lane ${laneName} must have 4 bars`);
  }
  const tokens = [];
  for (let b = 0; b < 4; b++) {
    const row = String(bars[b]).trim().split(/\s+/).filter(Boolean);
    if (row.length !== 16) {
      throw new Error(`Track ${trackId} lane ${laneName} bar ${b + 1} has ${row.length} steps (expected 16)`);
    }
    for (const tok of row) tokens.push(tok);
  }
  return tokens;
}

function compileMelodicLane(bars, trackId, laneName) {
  const tokens = tokenizeBars(bars, trackId, laneName);
  const compiled = new Array(STEPS_PER_TRACK).fill(null);
  for (let i = 0; i < STEPS_PER_TRACK; i++) {
    const tok = tokens[i];
    if (tok === '.' || tok === '-') continue;
    const freq = NOTE_FREQ[tok];
    if (!Number.isFinite(freq)) {
      throw new Error(`Track ${trackId} lane ${laneName} unknown note '${tok}' at step ${i}`);
    }
    let steps = 1;
    while (i + steps < STEPS_PER_TRACK && tokens[i + steps] === '-') {
      steps += 1;
    }
    compiled[i] = { note: tok, freq, steps };
  }
  return compiled;
}

function compileChordLane(bars, trackId, laneName) {
  const tokens = tokenizeBars(bars, trackId, laneName);
  const compiled = new Array(STEPS_PER_TRACK).fill(null);
  for (let i = 0; i < STEPS_PER_TRACK; i++) {
    const tok = tokens[i];
    if (tok === '.' || tok === '-') continue;
    const freqs = CHORDS[tok];
    if (!freqs || freqs.length === 0) {
      throw new Error(`Track ${trackId} lane ${laneName} unknown chord '${tok}' at step ${i}`);
    }
    let steps = 1;
    while (i + steps < STEPS_PER_TRACK && tokens[i + steps] === '-') {
      steps += 1;
    }
    compiled[i] = { chord: tok, freqs, steps };
  }
  return compiled;
}

function compileDrumLane(bars, trackId, laneName) {
  const tokens = tokenizeBars(bars, trackId, laneName);
  const validCodes = new Set(['K', 'S', 's', 'H', 'O', 'P', 'p', 'G', 'T', 'M']);
  return tokens.map((tok, i) => {
    if (tok === '.' || tok === '-') return null;
    const hits = tok.split('+');
    for (const h of hits) {
      if (!validCodes.has(h)) {
        throw new Error(`Track ${trackId} lane ${laneName} unknown perc '${h}' at step ${i}`);
      }
    }
    return hits;
  });
}

function compileTrack(id, def) {
  return {
    id,
    bpm: def.bpm,
    perc: def.perc,
    volumes: def.volumes,
    instruments: def.instruments,
    drums: compileDrumLane(def.drums, id, 'drums'),
    bass: compileMelodicLane(def.bass, id, 'bass'),
    pad: compileChordLane(def.pad, id, 'pad'),
    rhythm: def.rhythm ? compileMelodicLane(def.rhythm, id, 'rhythm') : null,
    lead: compileMelodicLane(def.lead, id, 'lead'),
    harmony: compileMelodicLane(def.harmony, id, 'harmony'),
    solo: compileMelodicLane(def.solo, id, 'solo'),
    soloHats: compileDrumLane(def.soloHats, id, 'soloHats')
  };
}

const RAW_TRACKS = {
  title: {
    bpm: 134,
    perc: {
      kompangPitch: 168,
      gongPitch: 82.41,
      bellNotes: ['E5', 'B5', 'G5'],
      metallicFreq: 660,
      kickPunch: 1.18,
      snareTight: 1.05
    },
    volumes: {
      kick: 0.25,
      snare: 0.20,
      hat: 0.10,
      kompang: 0.17,
      gong: 0.22,
      bell: 0.13,
      metallic: 0.14,
      bass: 0.20,
      pad: 0.11,
      rhythm: 0.10,
      lead: 0.16,
      harmony: 0.14,
      solo: 0.16,
      soloHat: 0.09
    },
    instruments: {
      lead: 'brass',
      harmony: 'brass',
      solo: 'guitar',
      bassOpts: { modRatio: 2.0, slapDepth: 4.8, cutoff: 2600 },
      leadOpts: { reverbSend: 0.18, delaySend: 0.16 },
      harmonyOpts: { pan: -0.22, reverbSend: 0.18, delaySend: 0.14 },
      soloOpts: { drive: 2.1, cabFreq: 3100, pan: 0.2, heavy: true }
    },
    drums: [
      'K+G .   H   P   S   .   p   H   K   P   H   .   S   .   p   O',
      'K   .   H   P   S   .   p   H   K   P   K   .   S   p   S   O',
      'K+G .   H   P   S   .   p   H   K   P   H   .   S   .   p   O',
      'K   .   K   P   S   .   p   H   K   P   S   .   K+p S   S   O'
    ],
    bass: [
      'E2 . E3 E2 . B1 E2 . G2 . G3 G2 . D2 G2 .',
      'A2 . A3 A2 . E2 A2 . B2 . F#2 B2 . D#2 B1 .',
      'E2 . E3 E2 . B1 E2 . C2 . C3 C2 . G2 C2 .',
      'D2 . D3 D2 . A1 D2 . B1 . B2 B1 . F#2 B1 .'
    ],
    pad: [
      'Em - - - - - - - G - - - - - - -',
      'Am - - - - - - - B7 - - - - - - -',
      'Em - - - - - - - C - - - - - - -',
      'D - - - - - - - B7 - - - - - - -'
    ],
    rhythm: [
      'E2 - . E2 . . E2 . G2 - . G2 . . G2 .',
      'A2 - . A2 . . A2 . B2 - . B2 . . B2 .',
      'E2 - . E2 . . E2 . C2 - . C2 . . C2 .',
      'D2 - . D2 . . D2 . B1 - . B1 . B2 F#2 .'
    ],
    lead: [
      'E5 - - . G5 - A5 - B5 - - . A5 - G5 -',
      'A5 - G5 - E5 - D5 - F#5 - - - - - . .',
      'B5 - - . D6 - B5 - C6 - B5 - G5 - E5 -',
      'F#5 - A5 - D6 - F#5 - E5 - - - - - . .'
    ],
    harmony: [
      'B4 - . . D5 - E5 - G5 - - . F#5 - D5 -',
      'E5 - C5 - A4 - . . D#5 - F#5 - B4 - . .',
      'G5 - . . B5 - G5 - E5 - G5 - C5 - . .',
      'A5 - F#5 - A5 - D5 - B4 - D#5 - F#5 - B5 .'
    ],
    solo: [
      'E4 G4 B4 E5 G5 B5 E5 G4 B4 E5 G5 B5 D5 G4 B4 D5',
      'A4 C5 E5 A5 E5 C5 A4 E4 B4 D#5 F#5 B5 F#5 D#5 B4 F#4',
      'E5 G5 B5 E6 B5 G5 E5 B4 C5 E5 G5 C6 G5 E5 C5 G4',
      'D5 F#5 A5 D6 A5 F#5 D5 A4 B4 D#5 F#5 B5 E5 - . .'
    ],
    soloHats: [
      'H . H H H . H H H . H H H . H O',
      'H H H H H . H H H H H H H . H O',
      'H . H H H . H H H . H H H . H O',
      'H H H H H H H H H H H H H . H O'
    ]
  },

  stage1: {
    bpm: 152,
    perc: {
      kompangPitch: 174,
      gongPitch: 98,
      bellNotes: ['E5', 'G5', 'B5'],
      metallicFreq: 740,
      kickPunch: 1.22,
      snareTight: 1.12
    },
    volumes: {
      kick: 0.26,
      snare: 0.21,
      hat: 0.10,
      kompang: 0.19,
      gong: 0.18,
      bell: 0.12,
      metallic: 0.13,
      bass: 0.21,
      pad: 0.10,
      rhythm: 0.12,
      lead: 0.16,
      harmony: 0.14,
      solo: 0.17,
      soloHat: 0.09
    },
    instruments: {
      lead: 'lead',
      harmony: 'brass',
      solo: 'guitar',
      bassOpts: { modRatio: 2.0, slapDepth: 5.2, cutoff: 2700 },
      leadOpts: { modRatio: 3.0, vibratoRate: 6.0, vibratoDepth: 0.008 },
      harmonyOpts: { pan: -0.2, reverbSend: 0.16, delaySend: 0.12 },
      soloOpts: { drive: 2.35, cabFreq: 3200, pan: 0.18, heavy: true }
    },
    drums: [
      'K+G .   H   P   S   .   p   H   K   P   K   .   S   p   H   O',
      'K   .   H   P   S   .   p   K   K   P   H   p   S   .   S   O',
      'K   .   H   P   S   .   p   H   K   P   K   .   S   p   H   O',
      'K   P   K   p   S   .   P   H   K   p   S   .   K+P S   S   O'
    ],
    bass: [
      'E2 E2 E3 E2 . B1 E2 G2 G2 . D3 G2 . D2 G2 .',
      'A2 A2 E3 A2 . E2 A2 . B2 B2 F#2 B2 . F#2 B1 .',
      'E2 E2 E3 E2 . B1 E2 . D2 D2 A2 D2 . A1 D2 .',
      'C2 C2 G2 C2 . G1 C2 . B1 B1 F#2 B1 . B2 D#2 .'
    ],
    pad: [
      'Em - - - - - - - G - - - - - - -',
      'A - - - - - - - Bm - - - - - - -',
      'Em - - - - - - - D - - - - - - -',
      'C - - - - - - - B7 - - - - - - -'
    ],
    rhythm: [
      'E2 . E2 . E2 . . E2 G2 . G2 . G2 . . .',
      'A2 . A2 . A2 . . A2 B2 . B2 . B2 . . .',
      'E2 . E2 . E2 . . E2 D2 . D2 . D2 . . .',
      'C2 . C2 . C2 . . . B1 . B1 . B1 . D#2 .'
    ],
    lead: [
      'E5 . E5 G5 A5 - G5 E5 B5 - . A5 G5 E5 D5 .',
      'E5 . G5 A5 C#6 - B5 A5 B5 - - . F#5 - . .',
      'E5 . G5 B5 D6 - B5 A5 G5 A5 B5 G5 F#5 - D5 .',
      'E5 . G5 E5 C5 - G4 . B4 - D#5 - E5 - . .'
    ],
    harmony: [
      'B4 . . . E5 - D5 B4 G5 - . F#5 D5 B4 . .',
      'C#5 . E5 . A5 - G5 E5 F#5 - . . D5 - B4 .',
      'B4 . E5 G5 A5 - G5 F#5 D5 . F#5 D5 A4 - . .',
      'G4 . C5 E5 G5 - E5 C5 F#4 - B4 - B4 - . .'
    ],
    solo: [
      'E4 G4 A4 B4 D5 E5 G5 E5 B4 D5 E5 G5 A5 Bb5 B5 G5',
      'A5 G5 E5 C#5 A4 C#5 E5 A5 B5 A5 F#5 D5 B4 D5 F#5 B5',
      'E5 G5 B5 E6 D6 B5 G5 E5 D5 F#5 A5 D6 A5 F#5 D5 A4',
      'C5 E5 G5 C6 G5 E5 C5 G4 B4 D#5 F#5 B5 E5 - . .'
    ],
    soloHats: [
      'H H H H H H H H H H H H H H H O',
      'H H H H H H H O H H H H H H H O',
      'H H H H H H H H H H H H H H H O',
      'H H H H H H H O H H H H H H H O'
    ]
  },

  stage2: {
    bpm: 142,
    perc: {
      kompangPitch: 152,
      gongPitch: 73.42,
      bellNotes: ['D5', 'F5', 'G5', 'A5', 'C6', 'D6'],
      metallicFreq: 880,
      kickPunch: 1.24,
      snareTight: 0.96
    },
    volumes: {
      kick: 0.25,
      snare: 0.19,
      hat: 0.09,
      kompang: 0.20,
      gong: 0.25,
      bell: 0.16,
      metallic: 0.13,
      bass: 0.20,
      pad: 0.11,
      rhythm: 0,
      lead: 0.16,
      harmony: 0.14,
      solo: 0.16,
      soloHat: 0.09
    },
    instruments: {
      lead: 'lead',
      harmony: 'brass',
      solo: 'guitar',
      bassOpts: { modRatio: 1.5, slapDepth: 4.0, cutoff: 2100 },
      leadOpts: { modRatio: 2.0, vibratoRate: 5.4, vibratoDepth: 0.011, warm: true },
      harmonyOpts: { pan: -0.18, reverbSend: 0.24, delaySend: 0.14 },
      soloOpts: { drive: 2.0, cabFreq: 2900, pan: 0.18, heavy: true }
    },
    drums: [
      'K+G .   P   p   S   T   P   p   K   P   .   T   S   p   P   O',
      'K   .   P   p   S   .   P+T p   K   P   K   .   S+G p   K   p',
      'K+G .   P   p   S   T   P   p   K   P   .   T   S   p   P   O',
      'K   P   K   T   S   .   P   p   K   P   S   p   K+G S   T   .'
    ],
    bass: [
      'D2 . D2 A2 D2 . A1 D2 F2 . F2 C2 F2 . C2 .',
      'C2 . C2 G2 C2 . G1 C2 D2 . A2 D2 . A1 D2 .',
      'Bb1 . Bb1 F2 Bb1 . F1 Bb1 C2 . G2 C2 . G1 C2 .',
      'G2 . G2 D2 G2 . D2 . A1 . A2 E2 A1 . C2 .'
    ],
    pad: [
      'Dm - - - - - - - F - - - - - - -',
      'C - - - - - - - Dm - - - - - - -',
      'Bb - - - - - - - C - - - - - - -',
      'Gm7 - - - - - - - A7 - - - - - - -'
    ],
    lead: [
      'D5 - . F5 G5 - A5 - C6 - A5 G5 F5 - D5 .',
      'G5 - F5 D5 C5 - D5 . D5 - F5 G5 A5 - . .',
      'D6 - . C6 A5 - G5 - C6 - A5 G5 F5 - D5 .',
      'G5 - F5 D5 C5 - A4 . D5 - - - - - . .'
    ],
    harmony: [
      'A4 - . D5 D5 - F5 - A5 - F5 D5 C5 - A4 .',
      'E5 - C5 A4 G4 - A4 . F5 - A5 - D5 - . .',
      'F5 - . G5 F5 - D5 - G5 - E5 C5 D5 - A4 .',
      'D5 - Bb4 G4 A4 - E4 . F#4 - A4 - D5 - . .'
    ],
    solo: [
      'D5 F5 G5 A5 C6 D6 C6 A5 F5 G5 A5 C6 D6 F6 D6 C6',
      'C5 E5 G5 C6 G5 E5 C5 G4 D5 F5 A5 D6 A5 F5 D5 A4',
      'Bb4 D5 F5 Bb5 D6 Bb5 F5 D5 C5 E5 G5 C6 E6 C6 G5 E5',
      'G4 Bb4 D5 G5 F5 D5 Bb4 G4 A4 C#5 E5 A5 D6 - . .'
    ],
    soloHats: [
      'H p H H H p H H H p H H H p H O',
      'H H H p H H H O H H H p H H H O',
      'H p H H H p H H H p H H H p H O',
      'H H H p H H H O H H H p H H H O'
    ]
  },

  stage3: {
    bpm: 158,
    perc: {
      kompangPitch: 192,
      gongPitch: 92.5,
      bellNotes: ['F#5', 'C#6', 'E6'],
      metallicFreq: 980,
      kickPunch: 1.28,
      snareTight: 1.25
    },
    volumes: {
      kick: 0.26,
      snare: 0.21,
      hat: 0.11,
      kompang: 0.15,
      gong: 0.16,
      bell: 0.11,
      metallic: 0.15,
      bass: 0.21,
      pad: 0.10,
      rhythm: 0,
      lead: 0.15,
      harmony: 0.14,
      solo: 0.15,
      soloHat: 0.10
    },
    instruments: {
      lead: 'lead',
      harmony: 'guitar',
      solo: 'fm_arp',
      bassOpts: { modRatio: 2.0, slapDepth: 5.5, cutoff: 3000 },
      leadOpts: { modRatio: 3.5, vibratoRate: 6.4, vibratoDepth: 0.006, delaySend: 0.26 },
      harmonyOpts: { drive: 1.9, cabFreq: 2650, pan: -0.22, heavy: false },
      soloOpts: { modRatio: 4.0, vibratoDepth: 0.003, pan: 0.24, delaySend: 0.28 }
    },
    drums: [
      'K+M .   H   O   K+S .   H   P   K   .   H   M   K+S .   p   O',
      'K   .   H   P   K+S .   H   O   K   .   K   M   K+S p   S   O',
      'K+G .   H   O   K+S .   H   P   K   .   H   M   K+S .   p   O',
      'K   P   K   M   K+S .   H   O   K   K   S   M   K+S S   M   O'
    ],
    bass: [
      'F#2 F#3 F#2 F#3 F#2 F#3 F#2 F#3 E2 E3 E2 E3 E2 E3 E2 E3',
      'D2 D3 D2 D3 D2 D3 D2 D3 C#2 C#3 C#2 C#3 F2 C#3 C#2 F2',
      'F#2 F#3 F#2 F#3 F#2 F#3 F#2 F#3 D2 D3 D2 D3 D2 D3 D2 D3',
      'B1 B2 B1 B2 B1 B2 B1 B2 C#2 C#3 C#2 C#3 G#2 C#3 F2 C#2'
    ],
    pad: [
      'F#m - - - - - - - E - - - - - - -',
      'D - - - - - - - C#7 - - - - - - -',
      'F#m - - - - - - - D - - - - - - -',
      'Bm7 - - - - - - - C#7 - - - - - - -'
    ],
    lead: [
      'F#4 A4 C#5 F#5 E5 C#5 B4 A4 G#4 B4 E5 G#5 F#5 E5 C#5 B4',
      'F#4 A4 D5 F#5 E5 - C#5 . B4 C#5 F5 G#5 F5 - C#5 .',
      'F#4 A4 C#5 F#5 G#5 F#5 E5 C#5 D5 F#5 A5 D6 C#6 A5 F#5 D5',
      'B4 D5 F#5 B5 A5 F#5 D5 B4 C#5 F5 G#5 C#6 G#5 F5 C#5 .'
    ],
    harmony: [
      'F#2 . F#2 . F#2 A2 C#3 F#2 E2 . E2 . E2 G#2 B2 E2',
      'D2 . D2 . D2 F#2 A2 D2 C#2 . C#2 . F2 G#2 C#3 .',
      'F#2 . F#2 . F#2 A2 C#3 F#2 D2 . D2 . D2 F#2 A2 D2',
      'B1 . B1 . B1 D2 F#2 B1 C#2 . C#2 G#2 C#3 B2 G#2 F2'
    ],
    solo: [
      'F#5 A5 C#6 F#6 C#6 A5 F#5 C#5 E5 G#5 B5 E6 B5 G#5 E5 B4',
      'D5 F#5 A5 D6 A5 F#5 D5 A4 C#5 F5 G#5 C#6 G#5 F5 C#5 G#4',
      'F#5 A5 C#6 F#6 A6 F#6 C#6 A5 D5 F#5 A5 D6 F#6 D6 A5 F#5',
      'B4 D5 F#5 B5 D6 B5 F#5 D5 C#5 F5 G#5 C#6 F6 C#6 G#5 F5'
    ],
    soloHats: [
      'H H H M H H H H H H H M H H H O',
      'H H H H H H H M H H H H H H H O',
      'H H H M H H H H H H H M H H H O',
      'H H H H H H H M H H H M H H H O'
    ]
  },

  stage4: {
    bpm: 154,
    perc: {
      kompangPitch: 162,
      gongPitch: 82.41,
      bellNotes: ['A5', 'C6', 'E6'],
      metallicFreq: 780,
      kickPunch: 1.30,
      snareTight: 1.15
    },
    volumes: {
      kick: 0.27,
      snare: 0.21,
      hat: 0.10,
      kompang: 0.17,
      gong: 0.21,
      bell: 0.12,
      metallic: 0.14,
      bass: 0.21,
      pad: 0.10,
      rhythm: 0.12,
      lead: 0.16,
      harmony: 0.14,
      solo: 0.17,
      soloHat: 0.10
    },
    instruments: {
      lead: 'lead',
      harmony: 'brass',
      solo: 'guitar',
      bassOpts: { modRatio: 2.0, slapDepth: 5.0, cutoff: 2500 },
      leadOpts: { modRatio: 2.5, vibratoRate: 5.8, vibratoDepth: 0.008 },
      harmonyOpts: { pan: -0.2, reverbSend: 0.18, delaySend: 0.14 },
      soloOpts: { drive: 2.4, cabFreq: 3250, pan: 0.2, heavy: true }
    },
    drums: [
      'K+G K   K   P   S   K   K   H   K   K   K   P   S   .   p   O',
      'K   K   K   P   S   K   K   H   K   K   K   P   S   p   S   O',
      'K+G K   K   P   S   K   K   H   K   K   K   P   S   .   p   O',
      'K   K   K   P   S   K   K   K   K   K   S   p   K+S S   O   .'
    ],
    bass: [
      'A2 A2 A2 E2 A2 A2 E2 A2 G2 G2 G2 D2 G2 G2 D2 G2',
      'F2 F2 F2 C2 F2 F2 C2 F2 E2 E2 E2 B1 E2 G#2 B2 E2',
      'A2 A2 A2 E2 A2 A2 E2 A2 F2 F2 F2 C2 F2 F2 C2 F2',
      'D2 D2 D2 A1 D2 D2 A1 D2 E2 E2 B1 E2 G#2 B2 E2 .'
    ],
    pad: [
      'Am - - - - - - - G - - - - - - -',
      'F - - - - - - - E7 - - - - - - -',
      'Am - - - - - - - F - - - - - - -',
      'Dm - - - - - - - E7 - - - - - - -'
    ],
    rhythm: [
      'A1 A1 A1 . A1 A1 A1 . G1 G1 G1 . G1 G1 G1 .',
      'F1 F1 F1 . F1 F1 F1 . E1 E1 E1 . E2 B1 G#1 .',
      'A1 A1 A1 . A1 A1 A1 . F1 F1 F1 . F1 F1 F1 .',
      'D2 D2 D2 . D2 D2 D2 . E1 E1 E1 . E2 B1 E1 .'
    ],
    lead: [
      'A4 - . A4 B4 - C5 - B4 - A4 G4 A4 - E4 .',
      'F4 - . A4 C5 - A4 - G#4 - B4 - E5 - . .',
      'A5 - . G5 E5 - C5 - F5 - E5 C5 A4 - C5 .',
      'D5 - F5 - E5 - D5 C5 B4 - G#4 - A4 - . .'
    ],
    harmony: [
      'E5 - . E5 G5 - A5 - G5 - E5 D5 E5 - C5 .',
      'C5 - . F5 A5 - F5 - E5 - G#5 - B5 - . .',
      'C6 - . B5 A5 - E5 - A5 - G5 E5 C5 - E5 .',
      'F5 - A5 - G#5 - F5 E5 D5 - E5 - E5 - . .'
    ],
    solo: [
      'A4 C5 E5 A5 C6 A5 E5 C5 G4 B4 D5 G5 B5 G5 D5 B4',
      'F4 A4 C5 F5 A5 F5 C5 A4 E4 G#4 B4 E5 G#5 B5 E6 .',
      'A5 E5 C5 A4 A5 E5 C5 A4 F5 C5 A4 F4 F5 C5 A4 F4',
      'D5 F5 A5 D6 F6 D6 A5 F5 E5 G#5 B5 E6 A5 - . .'
    ],
    soloHats: [
      'H H H H H H H H H H H H H H H O',
      'H H H H H H H O H H H H H H H O',
      'H H H H H H H H H H H H H H H O',
      'H H H H H H H O H H H H H H H O'
    ]
  },

  stage5: {
    bpm: 164,
    perc: {
      kompangPitch: 158,
      gongPitch: 65.41,
      bellNotes: ['C5', 'Eb5', 'G5', 'Bb5', 'C6'],
      metallicFreq: 860,
      kickPunch: 1.35,
      snareTight: 1.18
    },
    volumes: {
      kick: 0.27,
      snare: 0.22,
      hat: 0.10,
      kompang: 0.20,
      gong: 0.24,
      bell: 0.14,
      metallic: 0.15,
      bass: 0.21,
      pad: 0.11,
      rhythm: 0.12,
      lead: 0.16,
      harmony: 0.15,
      solo: 0.17,
      soloHat: 0.10
    },
    instruments: {
      lead: 'lead',
      harmony: 'brass',
      solo: 'guitar',
      bassOpts: { modRatio: 2.0, slapDepth: 5.4, cutoff: 2650 },
      leadOpts: { modRatio: 3.0, vibratoRate: 6.2, vibratoDepth: 0.009, delaySend: 0.22 },
      harmonyOpts: { pan: -0.2, reverbSend: 0.22, delaySend: 0.14 },
      soloOpts: { drive: 2.55, cabFreq: 3350, pan: 0.2, heavy: true }
    },
    drums: [
      'K+G K   H   P   S   K   p   T   K   K   P   H   S   p   K   O',
      'K   K   H   P   S   K   p   H   K   P   K   M   S   K   S   O',
      'K+G K   H   P   S   K   p   T   K   K   P   H   S   p   K   O',
      'K   P   K   K   S   K   p   M   K   K   S   P   K+G S   S   O'
    ],
    bass: [
      'C2 C2 G2 C2 . G1 C2 . Ab1 Ab1 Eb2 Ab1 . Eb2 Ab1 .',
      'Bb1 Bb1 F2 Bb1 . F1 Bb1 . G1 G1 D2 G1 . B1 G1 .',
      'Ab1 Ab1 Eb2 Ab1 . Eb2 Ab1 . Eb2 Eb2 Bb2 Eb2 . Bb1 Eb2 .',
      'F2 F2 C2 F2 . C2 F2 . G1 G1 D2 G1 B1 D2 G2 .'
    ],
    pad: [
      'Cm - - - - - - - Ab - - - - - - -',
      'Bb - - - - - - - G7 - - - - - - -',
      'Ab - - - - - - - Eb - - - - - - -',
      'Fm - - - - - - - G7 - - - - - - -'
    ],
    rhythm: [
      'C2 . C2 C2 . G1 C2 . Ab1 . Ab1 Ab1 . Eb1 Ab1 .',
      'Bb1 . Bb1 Bb1 . F1 Bb1 . G1 . G1 G1 . B1 G1 .',
      'Ab1 . Ab1 Ab1 . Eb1 Ab1 . Eb2 . Eb2 Eb2 . Bb1 Eb2 .',
      'F2 . F2 F2 . C2 F2 . G1 . G1 B1 D2 G2 B1 .'
    ],
    lead: [
      'C5 - . Eb5 F5 - G5 - Ab5 - G5 F5 Eb5 - C5 .',
      'D5 - Eb5 F5 G5 - D5 . B4 - D5 G5 F5 - D5 .',
      'Ab5 - . G5 F5 - Eb5 - G5 - F5 Eb5 D5 - C5 .',
      'F5 - Eb5 D5 C5 - D5 . B4 - D5 G5 C6 - . .'
    ],
    harmony: [
      'G4 - . C5 D5 - Eb5 - F5 - Eb5 D5 C5 - G4 .',
      'Bb4 - C5 D5 Eb5 - B4 . G4 - B4 D5 D5 - B4 .',
      'Eb5 - . Eb5 D5 - Bb4 - Eb5 - D5 C5 B4 - G4 .',
      'C5 - Bb4 Ab4 G4 - Bb4 . G4 - B4 D5 G5 - . .'
    ],
    solo: [
      'C5 D5 Eb5 G5 C6 G5 Eb5 C5 Ab4 C5 Eb5 Ab5 C6 Ab5 Eb5 C5',
      'Bb4 D5 F5 Bb5 D6 Bb5 F5 D5 G4 B4 D5 G5 B5 D6 G6 .',
      'Ab5 Eb5 C5 Ab4 Ab5 Eb5 C5 Ab4 Eb5 G5 Bb5 Eb6 Bb5 G5 Eb5 Bb4',
      'F5 Ab5 C6 F6 Eb6 C6 Ab5 F5 G5 B5 D6 G6 C6 - . .'
    ],
    soloHats: [
      'H H H H H H H H H H H H H H H O',
      'H H H H H H H M H H H H H H H O',
      'H H H H H H H H H H H H H H H O',
      'H H H H H H H M H H H M H H H O'
    ]
  },

  shop: {
    bpm: 112,
    perc: {
      kompangPitch: 146,
      gongPitch: 98,
      bellNotes: ['B5', 'D6', 'F#5'],
      metallicFreq: 540,
      kickPunch: 0.85,
      snareTight: 1.5
    },
    volumes: {
      kick: 0.17,
      snare: 0.12,
      hat: 0.08,
      kompang: 0.12,
      gong: 0.14,
      bell: 0.10,
      metallic: 0.08,
      bass: 0.18,
      pad: 0.12,
      rhythm: 0,
      lead: 0.14,
      harmony: 0.11,
      solo: 0.12,
      soloHat: 0.07
    },
    instruments: {
      lead: 'lead',
      harmony: 'brass',
      solo: 'fm_arp',
      bassOpts: { modRatio: 1.0, slapDepth: 2.2, cutoff: 1450 },
      leadOpts: { modRatio: 2.0, vibratoRate: 4.5, vibratoDepth: 0.005, warm: true, reverbSend: 0.24, delaySend: 0.16 },
      harmonyOpts: { pan: -0.22, reverbSend: 0.24, delaySend: 0.14 },
      soloOpts: { modRatio: 2.0, warm: true, pan: 0.22, reverbSend: 0.24, delaySend: 0.22 }
    },
    drums: [
      'K   .   H   .   s   .   H   P   K   .   H   .   s   .   O   .',
      'K   .   H   P   s   .   H   .   K   .   s   T   s   .   H   .',
      'K   .   H   .   s   .   H   P   K   .   H   .   s   .   O   .',
      'K   .   H   .   s   P   H   .   K   .   s   .   s   p   H   .'
    ],
    bass: [
      'G2 . . B2 D3 . . . E2 . . G2 B2 . D3 .',
      'A2 . . C3 E3 . . . D2 . . F#2 A2 . C3 .',
      'B2 . . D3 F#3 . . . E2 . . G2 B2 . . .',
      'C2 . . E2 G2 . B2 . D2 . . F#2 A2 . D2 .'
    ],
    pad: [
      'Gmaj7 - - - - - - - Em7 - - - - - - -',
      'Am7 - - - - - - - D7 - - - - - - -',
      'Bm7 - - - - - - - Em7 - - - - - - -',
      'Cmaj7 - - - - - - - D7 - - - - - - -'
    ],
    lead: [
      'B4 - . D5 E5 - D5 . G5 - F#5 E5 D5 - B4 .',
      'C5 - . E5 G5 - E5 . F#5 - A4 C5 D5 - . .',
      'D5 - . F#5 A5 - F#5 . G5 - E5 B4 D5 - . .',
      'E5 - . G5 F#5 - D5 . B4 - A4 - G4 - . .'
    ],
    harmony: [
      'G4 - . B4 B4 - G4 . B4 - A4 G4 F#4 - G4 .',
      'E4 - . G4 C5 - G4 . A4 - F#4 A4 C5 - . .',
      'F#4 - . A4 D5 - A4 . B4 - G4 E4 G4 - . .',
      'G4 - . B4 A4 - F#4 . D4 - C4 - B3 - . .'
    ],
    solo: [
      'G4 B4 D5 F#5 D5 B4 G4 . E4 G4 B4 D5 B4 G4 E4 .',
      'A4 C5 E5 G5 E5 C5 A4 . D4 F#4 A4 C5 D5 F#5 A5 .',
      'B4 D5 F#5 A5 F#5 D5 B4 . E4 G4 B4 D5 G5 E5 B4 .',
      'C5 E5 G5 B5 G5 E5 C5 . D5 F#5 A5 C6 B5 G5 D5 .'
    ],
    soloHats: [
      'H . H H . H H . H . H H . H H O',
      'H . H H . H H . H . H H . H H .',
      'H . H H . H H . H . H H . H H O',
      'H . H H . H H . H . H H . H H .'
    ]
  },

  boss: {
    bpm: 172,
    perc: {
      kompangPitch: 172,
      gongPitch: 61.74,
      bellNotes: ['E5', 'F5', 'Bb5', 'B5'],
      metallicFreq: 920,
      kickPunch: 1.35,
      snareTight: 1.2
    },
    volumes: {
      kick: 0.28,
      snare: 0.22,
      hat: 0.10,
      kompang: 0.18,
      gong: 0.23,
      bell: 0.13,
      metallic: 0.16,
      bass: 0.22,
      pad: 0.11,
      rhythm: 0.13,
      lead: 0.16,
      harmony: 0.15,
      solo: 0.18,
      soloHat: 0.10
    },
    instruments: {
      lead: 'lead',
      harmony: 'brass',
      solo: 'guitar',
      bassOpts: { modRatio: 2.0, slapDepth: 6.0, cutoff: 2950 },
      leadOpts: { modRatio: 3.5, vibratoRate: 7.0, vibratoDepth: 0.01, delaySend: 0.18 },
      harmonyOpts: { pan: -0.22, reverbSend: 0.18, delaySend: 0.14 },
      soloOpts: { drive: 2.5, cabFreq: 3450, pan: 0.2, heavy: true }
    },
    drums: [
      'K+G K   S   P   K   K   S   M   K   K   S   p   K   S   S   O',
      'K   K   S   P   K   K   S   K   K   M   S   p   K+S S   S   O',
      'K+G K   S   P   K   K   S   M   K   K   S   p   K   S   S   O',
      'K   M   S   K   K   S   S   M   K   K   S   K   K+G S   S   O'
    ],
    bass: [
      'E2 F2 E2 E2 F#2 E2 G2 F#2 E2 F2 E2 E2 Bb2 A2 G2 F2',
      'E2 F2 E2 C2 B1 B1 Bb1 Bb1 B1 C2 D#2 F#2 B2 A2 F#2 D#2',
      'C2 C2 G2 C2 C2 Eb2 G2 C2 B1 B1 F#2 B1 D#2 F#2 B2 .',
      'F2 F2 C2 F2 F2 E2 D2 C2 B1 B1 F#2 B1 B1 F#2 B1 .'
    ],
    pad: [
      'Em - - - - - - - F - - - - - - -',
      'Em - - - - - - - B7 - - - - - - -',
      'Cm - - - - - - - B7 - - - - - - -',
      'F - - - - - - - B7 - - - - - - -'
    ],
    rhythm: [
      'E2 F2 E2 . F#2 E2 G2 . E2 F2 E2 . Bb2 A2 G2 .',
      'E2 F2 E2 . B1 B1 Bb1 . B1 C2 D#2 . B1 D#2 F#2 .',
      'C2 . C2 C2 Eb2 . C2 . B1 . B1 B1 D#2 . B1 .',
      'F2 . F2 F2 E2 D2 C2 . B1 . B1 B1 B1 D#2 F#2 .'
    ],
    lead: [
      'E4 F4 E4 G4 F#4 E4 Bb4 A4 E4 F4 E4 C5 B4 . Bb4 .',
      'E5 D#5 D5 C#5 C5 B4 Bb4 A4 G4 F#4 F4 E4 B4 - . .',
      'C5 Eb5 G5 C6 Bb5 G5 Eb5 C5 B4 D#5 F#5 B5 A5 F#5 D#5 B4',
      'F5 E5 D5 C5 Bb4 A4 G4 F4 B4 - D#5 - E5 - . .'
    ],
    harmony: [
      'B4 C5 B4 D5 C5 B4 E5 D5 B4 C5 B4 G5 F#5 . E5 .',
      'G5 F#5 F5 E5 D#5 D5 C#5 C5 B4 A4 G#4 G4 F#4 - . .',
      'G5 Bb5 C6 Eb6 D6 C6 Bb5 G5 F#5 A5 B5 D#6 C6 B5 A5 F#5',
      'A5 G5 F5 E5 D5 C5 Bb4 A4 F#5 - B5 - B5 - . .'
    ],
    solo: [
      'E5 F5 G#5 B5 E6 B5 G#5 F5 E5 F5 G#5 B5 D6 C6 B5 A5',
      'E6 D#6 D6 C#6 C6 B5 Bb5 A5 G#5 B5 D#6 F#6 B5 F#5 D#5 B4',
      'C5 Eb5 G5 C6 Eb6 C6 G5 Eb5 B4 D#5 F#5 B5 D#6 B5 F#5 D#5',
      'F5 A5 C6 F6 E6 D6 C6 Bb5 B5 D#5 F#5 B5 E6 - . .'
    ],
    soloHats: [
      'H H H H H H H M H H H H H H H O',
      'H H H M H H H H H H H M H H H O',
      'H H H H H H H M H H H H H H H O',
      'H H H M H H H M H H H M H H H O'
    ]
  }
};

export const TRACK_NAMES = Object.freeze(Object.keys(RAW_TRACKS));

export const TRACKS = Object.fromEntries(
  TRACK_NAMES.map((id) => [id, compileTrack(id, RAW_TRACKS[id])])
);

function clampUnit(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
}

function approachStem(current, target, dt, tauUp = 0.28, tauDown = 0.45) {
  if (Math.abs(target - current) < 0.002) return target;
  const tau = target > current ? tauUp : tauDown;
  const alpha = 1 - Math.exp(-dt / tau);
  const next = current + (target - current) * alpha;
  return Math.abs(target - next) < 0.002 ? target : clampUnit(next);
}

export class AdaptiveBGM {
  constructor(sfxRef = null, synth = null) {
    this.sfx = sfxRef || null;
    if (synth) {
      this.synth = synth;
    } else if (this.sfx && this.sfx.synth) {
      this.synth = this.sfx.synth;
    } else {
      this.synth = createDSPSynth({ audioContext: this.sfx?.ctx || null });
    }
    if (this.sfx && !this.sfx.synth) {
      this.sfx.synth = this.synth;
    }

    this.currentTrack = null;
    this.step = 0;
    this.stepTimer = 0;
    this.enabled = true;
    this._bellCursor = 0;
    this._lastSfxMuted = Boolean(this.sfx?.muted);

    this.stems = {
      base: 1.0,
      lead: 1.0,
      harmony: 0.0,
      solo: 0.0
    };
    this.targetStems = {
      base: 1.0,
      lead: 1.0,
      harmony: 0.0,
      solo: 0.0
    };
    this.adaptiveState = {
      combo: 0,
      overheat: false,
      bossPhase: 0,
      paused: false,
      criticalHp: false
    };
    this.muffled = false;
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
    this._bellCursor = 0;
  }

  stop() {
    this.currentTrack = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  setAdaptiveState({
    combo = 0,
    overheat = false,
    bossPhase = 0,
    paused = false,
    criticalHp = false
  } = {}) {
    const safeCombo = Number.isFinite(Number(combo)) ? Math.max(0, Number(combo)) : 0;
    const safeOverheat = Boolean(overheat);
    const safeBossPhase = Number.isFinite(Number(bossPhase)) ? Math.max(0, Number(bossPhase)) : 0;
    const safePaused = Boolean(paused);
    const safeCriticalHp = Boolean(criticalHp);

    this.adaptiveState = {
      combo: safeCombo,
      overheat: safeOverheat,
      bossPhase: safeBossPhase,
      paused: safePaused,
      criticalHp: safeCriticalHp
    };

    const harmonyActive =
      safeCombo >= HARMONY_COMBO_THRESHOLD || safeOverheat || safeBossPhase >= 2;
    const soloActive =
      safeOverheat || safeCombo >= SOLO_COMBO_THRESHOLD || safeBossPhase >= 2;

    this.targetStems.base = 1.0;
    this.targetStems.lead = 1.0;
    this.targetStems.harmony = harmonyActive ? 1.0 : 0.0;
    this.targetStems.solo = soloActive ? 1.0 : 0.0;

    const nextMuffled = safePaused || safeCriticalHp;
    this.muffled = nextMuffled;
    if (this.synth && this.synth.muffled !== nextMuffled) {
      this.synth.setMuffled(nextMuffled);
    }
  }

  getCurrentBpm() {
    if (!this.currentTrack || !TRACKS[this.currentTrack]) return 0;
    const baseBpm = TRACKS[this.currentTrack].bpm;
    if (this.currentTrack === 'boss') {
      if (this.adaptiveState.bossPhase >= 3) return baseBpm + 18;
      if (this.adaptiveState.bossPhase >= 2) return baseBpm + 10;
    }
    return baseBpm;
  }

  getAdaptiveStatus() {
    return {
      currentTrack: this.currentTrack,
      step: this.step,
      bpm: this.getCurrentBpm(),
      stems: {
        base: this.stems.base,
        lead: this.stems.lead,
        harmony: this.stems.harmony,
        solo: this.stems.solo
      },
      muffled: this.muffled
    };
  }

  _smoothStems(dt) {
    this.stems.base = approachStem(this.stems.base, this.targetStems.base, dt);
    this.stems.lead = approachStem(this.stems.lead, this.targetStems.lead, dt);
    this.stems.harmony = approachStem(this.stems.harmony, this.targetStems.harmony, dt);
    this.stems.solo = approachStem(this.stems.solo, this.targetStems.solo, dt);
  }

  _ensureRunningSynth() {
    if (!this.synth) return false;
    if (this.synth.isReady()) {
      if (this.sfx && !this.sfx.ctx) {
        this.sfx.ctx = this.synth.ctx;
      }
      if (this.synth.muffled !== this.muffled) {
        this.synth.setMuffled(this.muffled);
      }
      return this.synth.ctx.state === 'running';
    }
    const candidateCtx = this.sfx?.ctx || this.synth._providedCtx || null;
    if (!candidateCtx || candidateCtx.state !== 'running') {
      return false;
    }
    const initialized = this.synth.init(candidateCtx);
    if (!initialized) return false;
    if (this.sfx && this.sfx.muted !== this.synth.muted) {
      this.synth.setMuted(Boolean(this.sfx.muted));
    }
    if (this.synth.muffled !== this.muffled) {
      this.synth.setMuffled(this.muffled);
    }
    return this.synth.isReady() && this.synth.ctx.state === 'running';
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this._smoothStems(dt);

    if (!this.enabled || !this.currentTrack) return;
    const tr = TRACKS[this.currentTrack];
    if (!tr) return;

    if (this.sfx) {
      const sfxMuted = Boolean(this.sfx.muted);
      if (sfxMuted !== this._lastSfxMuted) {
        this._lastSfxMuted = sfxMuted;
        this.synth.setMuted(sfxMuted);
      }
    }
    if (this.synth.muted || this.sfx?.muted) return;

    if (!this._ensureRunningSynth()) return;

    const bpm = this.getCurrentBpm();
    const stepDur = 60 / bpm / 4;
    this.stepTimer = Math.min(this.stepTimer + dt, stepDur * 16);
    while (this.stepTimer >= stepDur) {
      this.stepTimer -= stepDur;
      this.triggerStep(tr, this.step, stepDur);
      this.step = (this.step + 1) % STEPS_PER_TRACK;
    }
  }

  _triggerDrumHits(hits, tr, weight, isSoloLayer) {
    if (!hits || weight < 0.015) return;
    const v = tr.volumes;
    const perc = tr.perc;
    const bossEscalated = tr.id === 'boss' && this.adaptiveState.bossPhase >= 2;
    const kickPunch = bossEscalated ? perc.kickPunch + 0.16 : perc.kickPunch;

    for (const hit of hits) {
      if (hit === 'K') {
        this.synth.playKick(v.kick * weight, 0, kickPunch);
      } else if (hit === 'S') {
        this.synth.playSnare(v.snare * weight, 0, perc.snareTight);
      } else if (hit === 's') {
        this.synth.playSnare(v.snare * 0.55 * weight, 0, perc.snareTight * 1.25);
      } else if (hit === 'H') {
        const hatVol = isSoloLayer ? v.soloHat : v.hat;
        this.synth.playHiHat(false, hatVol * weight, 0);
      } else if (hit === 'O') {
        const hatVol = isSoloLayer ? v.soloHat * 1.1 : v.hat * 1.15;
        this.synth.playHiHat(true, hatVol * weight, 0);
      } else if (hit === 'P') {
        this.synth.playKompang(perc.kompangPitch, v.kompang * weight, 0, {
          slap: false,
          pan: -0.18
        });
      } else if (hit === 'p') {
        this.synth.playKompang(perc.kompangPitch * 1.28, v.kompang * 0.9 * weight, 0, {
          slap: true,
          pan: 0.18
        });
      } else if (hit === 'G') {
        this.synth.playGong(perc.gongPitch, 1.15, v.gong * weight, 0);
      } else if (hit === 'T') {
        const bellNotes = perc.bellNotes || ['A5'];
        const noteName = bellNotes[this._bellCursor % bellNotes.length];
        this._bellCursor += 1;
        const freq = NOTE_FREQ[noteName] || 880;
        this.synth.playTempleBell(freq, 0.72, v.bell * weight, 0, { pan: 0.22 });
      } else if (hit === 'M') {
        this.synth.playFMMetallicPerc(perc.metallicFreq, 0.18, v.metallic * weight, 0, {
          pan: -0.22
        });
      }
    }
  }

  _triggerMelodicEvent(ev, instrument, vol, stepDur, opts) {
    if (!ev || vol < 0.015) return;
    const dur = Math.max(0.04, stepDur * (ev.steps * 0.94));
    if (instrument === 'brass') {
      this.synth.playFMBrassStab(ev.freq, dur, vol, 0, opts);
    } else if (instrument === 'guitar') {
      this.synth.playDistortedGuitar(ev.freq, dur, vol, 0, opts);
    } else {
      this.synth.playFMLead(ev.freq, dur, vol, 0, opts);
    }
  }

  triggerStep(tr, idx, stepDur) {
    const stepIdx = idx % STEPS_PER_TRACK;
    const v = tr.volumes;
    const inst = tr.instruments;
    const bossPhase = this.adaptiveState.bossPhase;
    const bossEscalated = tr.id === 'boss' && bossPhase >= 2;

    const baseWeight = this.stems.base;
    if (baseWeight >= 0.015) {
      this._triggerDrumHits(tr.drums[stepIdx], tr, baseWeight, false);

      const bassEv = tr.bass[stepIdx];
      if (bassEv) {
        const bassDur = Math.max(0.05, stepDur * (bassEv.steps * 0.9));
        this.synth.playFMSlapBass(bassEv.freq, bassDur, v.bass * baseWeight, 0, inst.bassOpts);
      }

      const padEv = tr.pad[stepIdx];
      if (padEv) {
        const padDur = Math.max(0.12, stepDur * (padEv.steps * 0.94));
        this.synth.playFMChordPad(padEv.freqs, padDur, v.pad * baseWeight, 0);
      }

      if (tr.rhythm && v.rhythm > 0) {
        const rhyEv = tr.rhythm[stepIdx];
        if (rhyEv) {
          const rhyDur = Math.max(0.045, stepDur * (rhyEv.steps * 0.85));
          this.synth.playDistortedGuitar(rhyEv.freq, rhyDur, v.rhythm * baseWeight, 0, {
            heavy: bossEscalated,
            drive: bossEscalated ? 2.1 : 1.5,
            cabFreq: 2400,
            pan: -0.22
          });
        }
      }
    }

    const leadWeight = this.stems.lead;
    if (leadWeight >= 0.015) {
      this._triggerMelodicEvent(
        tr.lead[stepIdx],
        inst.lead,
        v.lead * leadWeight,
        stepDur,
        inst.leadOpts
      );
    }

    const harmWeight = this.stems.harmony;
    if (harmWeight >= 0.015) {
      this._triggerMelodicEvent(
        tr.harmony[stepIdx],
        inst.harmony,
        v.harmony * harmWeight,
        stepDur,
        inst.harmonyOpts
      );
    }

    const soloWeight = this.stems.solo;
    if (soloWeight >= 0.015) {
      const soloOpts = bossPhase >= 3 && inst.solo === 'guitar'
        ? { ...inst.soloOpts, drive: 2.85, cabFreq: 3650 }
        : inst.soloOpts;
      this._triggerMelodicEvent(
        tr.solo[stepIdx],
        inst.solo,
        v.solo * soloWeight,
        stepDur,
        soloOpts
      );
      this._triggerDrumHits(tr.soloHats[stepIdx], tr, soloWeight, true);
    }
  }
}
