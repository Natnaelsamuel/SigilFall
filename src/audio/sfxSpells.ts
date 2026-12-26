import type { SpellKey } from '../magic/types';
import type { AudioEngine, SpatialParams } from './audioEngine';
import { bell, noise, rand, tone } from './synth';

export function playSpellCast(engine: AudioEngine, key: SpellKey): void {
  if (!engine.tryPlay(`cast_${key}`, 120, 3.6)) return;
  switch (key) {
    case 'starfall':
      tone(engine, {
        freq: rand(1700, 2000),
        endFreq: rand(260, 340),
        duration: 1.55,
        gain: 0.05,
        attack: 0.08,
        wet: 0.45,
      });
      noise(engine, {
        color: 'white',
        duration: 1.5,
        gain: 0.05,
        attack: 0.1,
        filter: { type: 'bandpass', freq: 2000, endFreq: 500, q: 3 },
        wet: 0.35,
      });
      noise(engine, {
        color: 'pink',
        duration: 1.5,
        gain: 0.06,
        attack: 0.3,
        filter: { type: 'lowpass', freq: 220, q: 0.8 },
        wet: 0.25,
      });
      break;
    case 'singularity':
      tone(engine, { freq: 48, endFreq: 34, duration: 3.2, gain: 0.12, attack: 0.2, wet: 0.3 });
      tone(engine, {
        freq: 72,
        endFreq: 60,
        duration: 3.2,
        gain: 0.04,
        type: 'sawtooth',
        filter: { type: 'lowpass', freq: 240, q: 1 },
        wet: 0.35,
      });
      noise(engine, {
        color: 'white',
        duration: 3.1,
        gain: 0.045,
        attack: 0.5,
        filter: { type: 'bandpass', freq: 600, endFreq: 1800, q: 4 },
        wet: 0.45,
      });
      tone(engine, { freq: 220, endFreq: 330, duration: 3.0, gain: 0.028, attack: 0.5, wet: 0.5 });
      break;
    case 'stormstep':
      noise(engine, {
        color: 'white',
        duration: 0.12,
        gain: 0.17,
        attack: 0.002,
        filter: { type: 'bandpass', freq: 1800, endFreq: 400, q: 0.8 },
        wet: 0.25,
      });
      tone(engine, { freq: 180, endFreq: 60, duration: 0.18, gain: 0.11, type: 'sawtooth', wet: 0.2 });
      for (let i = 0; i < 3; i++) {
        noise(engine, {
          color: 'white',
          duration: 0.06,
          gain: 0.055,
          start: 0.02 + i * 0.05,
          filter: { type: 'highpass', freq: 3000 },
          wet: 0.2,
        });
      }
      tone(engine, { freq: 900, endFreq: 2400, duration: 0.25, gain: 0.045, type: 'triangle', wet: 0.3 });
      break;
    case 'titanHand':
      noise(engine, {
        color: 'pink',
        duration: 2.25,
        gain: 0.12,
        attack: 0.6,
        filter: { type: 'lowpass', freq: 90, endFreq: 180, q: 0.8 },
        wet: 0.25,
      });
      tone(engine, { freq: 38, endFreq: 55, duration: 2.2, gain: 0.11, attack: 0.5, wet: 0.25 });
      tone(engine, {
        freq: 55,
        endFreq: 70,
        duration: 2.1,
        gain: 0.035,
        type: 'sawtooth',
        filter: { type: 'lowpass', freq: 180, q: 0.8 },
        wet: 0.3,
      });
      for (let i = 0; i < 3; i++) {
        noise(engine, {
          color: 'white',
          duration: 0.08,
          gain: 0.04,
          start: 0.4 + i * 0.5,
          filter: { type: 'highpass', freq: 1800 },
          wet: 0.2,
        });
      }
      break;
    case 'timeFracture':
      bell(engine, { freq: 880, duration: 1.2, gain: 0.075, partials: [1, 1.5, 2.4, 3.2], wet: 0.5 });
      tone(engine, { freq: 1320, duration: 0.9, gain: 0.028, attack: 0.01, wet: 0.5 });
      for (let i = 0; i < 7; i++) {
        tone(engine, {
          freq: i % 2 === 0 ? 1800 : 2200,
          duration: 0.06,
          gain: 0.026,
          start: i * 0.5,
          type: 'triangle',
          wet: 0.45,
        });
      }
      tone(engine, { freq: 440, duration: 3.5, gain: 0.022, attack: 0.3, wet: 0.5 });
      break;
    case 'skybreak':
      noise(engine, {
        color: 'pink',
        duration: 2.6,
        gain: 0.095,
        attack: 0.5,
        filter: { type: 'bandpass', freq: 220, endFreq: 1800, q: 1.2 },
        wet: 0.35,
      });
      noise(engine, {
        color: 'white',
        duration: 2.5,
        gain: 0.035,
        attack: 0.5,
        filter: { type: 'highpass', freq: 600 },
        wet: 0.3,
      });
      tone(engine, { freq: 110, endFreq: 330, duration: 2.4, gain: 0.048, attack: 0.3, wet: 0.4 });
      tone(engine, { freq: 220, endFreq: 660, duration: 2.2, gain: 0.024, type: 'triangle', attack: 0.3, wet: 0.4 });
      break;
  }
}

export function playSpellImpact(engine: AudioEngine, key: SpellKey, spatial?: SpatialParams): void {
  if (!engine.tryPlay(`impact_${key}`, 80, 2.6)) return;
  switch (key) {
    case 'starfall':
      tone(engine, { freq: 110, endFreq: 28, duration: 1.6, gain: 0.32, attack: 0.005, spatial, wet: 0.2 });
      noise(engine, {
        color: 'pink',
        duration: 1.3,
        gain: 0.23,
        attack: 0.003,
        filter: { type: 'lowpass', freq: 900, endFreq: 120 },
        spatial,
        wet: 0.3,
      });
      noise(engine, {
        color: 'white',
        duration: 0.4,
        gain: 0.11,
        filter: { type: 'bandpass', freq: 2000, endFreq: 400, q: 1 },
        spatial,
        wet: 0.25,
      });
      noise(engine, {
        color: 'pink',
        duration: 2.2,
        gain: 0.11,
        attack: 0.05,
        filter: { type: 'lowpass', freq: 140, q: 0.7 },
        spatial,
        wet: 0.3,
      });
      break;
    case 'singularity':
      tone(engine, { freq: 90, endFreq: 30, duration: 0.8, gain: 0.25, attack: 0.004, spatial, wet: 0.25 });
      noise(engine, {
        color: 'white',
        duration: 0.6,
        gain: 0.15,
        filter: { type: 'bandpass', freq: 1800, endFreq: 180, q: 1.5 },
        spatial,
        wet: 0.3,
      });
      tone(engine, {
        freq: 55,
        endFreq: 24,
        duration: 1.0,
        gain: 0.095,
        type: 'sawtooth',
        filter: { type: 'lowpass', freq: 200, q: 0.8 },
        spatial,
        wet: 0.3,
      });
      noise(engine, {
        color: 'pink',
        duration: 0.35,
        gain: 0.075,
        filter: { type: 'bandpass', freq: 180, endFreq: 1400, q: 1.8 },
        spatial,
        wet: 0.3,
      });
      break;
    case 'titanHand':
      tone(engine, { freq: 130, endFreq: 26, duration: 1.5, gain: 0.36, attack: 0.004, spatial, wet: 0.25 });
      noise(engine, {
        color: 'pink',
        duration: 1.2,
        gain: 0.22,
        attack: 0.004,
        filter: { type: 'lowpass', freq: 700, endFreq: 90 },
        spatial,
        wet: 0.3,
      });
      noise(engine, {
        color: 'white',
        duration: 0.3,
        gain: 0.11,
        filter: { type: 'bandpass', freq: 1600, endFreq: 300, q: 1 },
        spatial,
        wet: 0.25,
      });
      noise(engine, {
        color: 'white',
        duration: 0.25,
        gain: 0.07,
        filter: { type: 'highpass', freq: 900 },
        spatial,
        wet: 0.2,
      });
      break;
    case 'timeFracture':
      noise(engine, {
        color: 'white',
        duration: 0.5,
        gain: 0.16,
        attack: 0.002,
        filter: { type: 'highpass', freq: 2200 },
        spatial,
        wet: 0.35,
      });
      bell(engine, {
        freq: 1046.5,
        duration: 1.0,
        gain: 0.075,
        partials: [1, 1.48, 2.1, 2.9, 4.3],
        spatial,
        wet: 0.5,
      });
      tone(engine, { freq: 1568, endFreq: 392, duration: 0.35, gain: 0.045, spatial, wet: 0.4 });
      tone(engine, { freq: 80, endFreq: 35, duration: 0.6, gain: 0.13, spatial, wet: 0.25 });
      for (let i = 0; i < 4; i++) {
        tone(engine, {
          freq: rand(1400, 3600),
          duration: 0.18,
          gain: 0.03,
          start: i * 0.035,
          spatial,
          wet: 0.4,
        });
      }
      break;
    case 'skybreak':
      tone(engine, { freq: 140, endFreq: 30, duration: 1.2, gain: 0.28, attack: 0.004, spatial, wet: 0.25 });
      noise(engine, {
        color: 'pink',
        duration: 1.0,
        gain: 0.19,
        attack: 0.004,
        filter: { type: 'lowpass', freq: 1200, endFreq: 140 },
        spatial,
        wet: 0.3,
      });
      noise(engine, {
        color: 'white',
        duration: 0.3,
        gain: 0.095,
        filter: { type: 'bandpass', freq: 1400, endFreq: 300, q: 1 },
        spatial,
        wet: 0.25,
      });
      break;
    case 'stormstep':
      playStormHit(engine, spatial);
      break;
  }
}

export function playStormHit(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('stormHit', 45, 0.3)) return;
  noise(engine, {
    color: 'white',
    duration: 0.1,
    gain: 0.095,
    attack: 0.002,
    filter: { type: 'bandpass', freq: 2400, endFreq: 900, q: 1.2 },
    spatial,
    wet: 0.25,
  });
  tone(engine, {
    freq: rand(1400, 1800),
    endFreq: rand(300, 450),
    duration: 0.14,
    gain: 0.065,
    type: 'sawtooth',
    spatial,
    wet: 0.2,
  });
  noise(engine, {
    color: 'white',
    duration: 0.06,
    gain: 0.045,
    filter: { type: 'highpass', freq: 3500 },
    spatial,
    wet: 0.2,
  });
}

export function playTimeFreeze(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('timeFreeze', 150, 1.0)) return;
  bell(engine, { freq: 1174.7, duration: 1.0, gain: 0.055, partials: [1, 2.0, 2.9], spatial, wet: 0.5 });
  tone(engine, { freq: 880, endFreq: 660, duration: 0.5, gain: 0.035, spatial, wet: 0.45 });
  noise(engine, {
    color: 'white',
    duration: 0.25,
    gain: 0.035,
    filter: { type: 'highpass', freq: 3000 },
    spatial,
    wet: 0.4,
  });
}

export function playCombo(engine: AudioEngine, name: string): void {
  const key = name.toUpperCase();
  if (key === 'SUPERNOVA') {
    if (!engine.tryPlay('combo_supernova', 300, 3.2)) return;
    tone(engine, { freq: 68, endFreq: 20, duration: 2.5, gain: 0.4, attack: 0.004, wet: 0.35 });
    tone(engine, { freq: 110, endFreq: 36, duration: 1.6, gain: 0.2, type: 'sawtooth', filter: { type: 'lowpass', freq: 300 }, wet: 0.3 });
    noise(engine, {
      color: 'pink',
      duration: 2.1,
      gain: 0.28,
      attack: 0.004,
      filter: { type: 'lowpass', freq: 1100, endFreq: 90 },
      wet: 0.42,
    });
    // Dark brooding D-minor organ chord instead of bright major octave chime.
    const chord = [73.4, 110, 146.8, 174.6, 220];
    for (let i = 0; i < chord.length; i++) {
      tone(engine, {
        freq: chord[i],
        duration: 2.8,
        gain: 0.036,
        start: 0.08 + i * 0.04,
        attack: 0.1,
        type: 'sawtooth',
        filter: { type: 'lowpass', freq: 440, q: 0.9 },
        wet: 0.62,
      });
    }
    bell(engine, { freq: 146.8, duration: 2.6, gain: 0.11, partials: [1, 2.0, 2.98, 4.18], wet: 0.6 });
    return;
  }
  if (key === 'CHAIN TEMPEST') {
    if (!engine.tryPlay('combo_chainTempest', 200, 1.5)) return;
    // Gritty storm thunder cracks instead of a bright C-major 8-bit arpeggio.
    for (let i = 0; i < 6; i++) {
      const start = i * 0.085;
      noise(engine, {
        color: 'white',
        duration: 0.09,
        gain: 0.11,
        start,
        filter: { type: 'bandpass', freq: rand(900, 1700), endFreq: 260, q: 1.0 },
        wet: 0.3,
      });
      tone(engine, {
        freq: rand(140, 220),
        endFreq: 48,
        duration: 0.18,
        gain: 0.085,
        start,
        type: 'sawtooth',
        filter: { type: 'lowpass', freq: 480 },
        wet: 0.32,
      });
    }
    noise(engine, {
      color: 'pink',
      duration: 1.2,
      gain: 0.14,
      attack: 0.03,
      filter: { type: 'lowpass', freq: 260, q: 0.8 },
      wet: 0.35,
    });
    return;
  }
  if (key === 'SINGULAR SLAM') {
    if (!engine.tryPlay('combo_singularSlam', 200, 2.0)) return;
    tone(engine, { freq: 140, endFreq: 24, duration: 1.4, gain: 0.3, attack: 0.004, wet: 0.3 });
    tone(engine, { freq: 30, endFreq: 80, duration: 0.4, gain: 0.17, start: 0.5, wet: 0.25 });
    noise(engine, {
      color: 'pink',
      duration: 0.9,
      gain: 0.19,
      attack: 0.004,
      filter: { type: 'bandpass', freq: 900, endFreq: 120, q: 1 },
      wet: 0.3,
    });
    noise(engine, {
      color: 'white',
      duration: 0.2,
      gain: 0.095,
      filter: { type: 'highpass', freq: 1800 },
      wet: 0.25,
    });
    tone(engine, {
      freq: 80,
      endFreq: 35,
      duration: 0.8,
      gain: 0.095,
      type: 'sawtooth',
      filter: { type: 'lowpass', freq: 240, q: 0.8 },
      wet: 0.3,
    });
    return;
  }
  if (key === 'STASIS STAR') {
    if (!engine.tryPlay('combo_stasisStar', 250, 2.8)) return;
    bell(engine, {
      freq: 880,
      duration: 2.2,
      gain: 0.095,
      partials: [1, 1.5, 2.4, 3.2, 4.5],
      wet: 0.55,
    });
    tone(engine, { freq: 1320, duration: 1.6, gain: 0.036, wet: 0.5 });
    tone(engine, { freq: 110, endFreq: 32, duration: 1.4, gain: 0.25, start: 0.9, wet: 0.3 });
    noise(engine, {
      color: 'pink',
      duration: 1.0,
      gain: 0.15,
      start: 0.9,
      filter: { type: 'lowpass', freq: 800, endFreq: 120 },
      wet: 0.3,
    });
    noise(engine, {
      color: 'white',
      duration: 0.3,
      gain: 0.075,
      start: 0.9,
      filter: { type: 'bandpass', freq: 1600, endFreq: 300, q: 1 },
      wet: 0.25,
    });
    return;
  }
  if (!engine.tryPlay('combo_generic', 250, 1.2)) return;
  bell(engine, { freq: 440, duration: 1.2, gain: 0.08, wet: 0.45 });
}
