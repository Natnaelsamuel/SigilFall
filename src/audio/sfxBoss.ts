import type { AudioEngine, SpatialParams } from './audioEngine';
import { bell, noise, rand, tone } from './synth';

export function playBossAwaken(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossAwaken', 500, 4.0)) return;
  bell(engine, {
    freq: 73.4,
    duration: 3.2,
    gain: 0.15,
    partials: [1, 2.0, 2.98, 4.15, 5.6],
    spatial,
    wet: 0.6,
  });
  bell(engine, { freq: 110, start: 0.7, duration: 2.6, gain: 0.075, spatial, wet: 0.55 });
  const choir = [146.8, 174.6, 220];
  for (let i = 0; i < choir.length; i++) {
    tone(engine, {
      freq: choir[i],
      duration: 3.0,
      gain: 0.045,
      start: 0.4 + i * 0.12,
      attack: 0.8,
      type: 'sawtooth',
      filter: { type: 'lowpass', freq: 520, q: 0.9 },
      spatial,
      wet: 0.6,
    });
  }
  tone(engine, { freq: 36.7, duration: 3.5, gain: 0.11, attack: 0.5, spatial, wet: 0.3 });
}

export function playBossShieldBounce(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossShieldBounce', 90, 0.55)) return;
  // Hollow iron/ward deflection thud instead of bright ping.
  bell(engine, { freq: 185, duration: 0.65, gain: 0.095, partials: [1, 1.41, 2.38, 3.6], spatial, wet: 0.48 });
  noise(engine, {
    color: 'pink',
    duration: 0.14,
    gain: 0.075,
    filter: { type: 'bandpass', freq: 780, endFreq: 260, q: 1.8 },
    spatial,
    wet: 0.35,
  });
}

export function playBossShieldShatter(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossShieldShatter', 200, 2.5)) return;
  noise(engine, {
    color: 'white',
    duration: 0.6,
    gain: 0.2,
    attack: 0.002,
    filter: { type: 'highpass', freq: 1600 },
    spatial,
    wet: 0.4,
  });
  noise(engine, {
    color: 'pink',
    duration: 0.8,
    gain: 0.15,
    attack: 0.004,
    filter: { type: 'bandpass', freq: 1200, endFreq: 220, q: 1.2 },
    spatial,
    wet: 0.35,
  });
  for (let i = 0; i < 6; i++) {
    tone(engine, {
      freq: rand(1200, 4200),
      duration: 0.22,
      gain: 0.032,
      start: i * 0.035,
      type: 'triangle',
      spatial,
      wet: 0.4,
    });
  }
  tone(engine, {
    freq: 90,
    endFreq: 34,
    duration: 1.6,
    gain: 0.17,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 280, q: 0.8 },
    spatial,
    wet: 0.35,
  });
  tone(engine, { freq: 60, endFreq: 25, duration: 1.5, gain: 0.15, spatial, wet: 0.25 });
}

export function playBossShieldReform(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossShieldReform', 200, 1.7)) return;
  tone(engine, { freq: 392, endFreq: 784, duration: 1.1, gain: 0.055, attack: 0.7, spatial, wet: 0.5 });
  tone(engine, {
    freq: 587,
    endFreq: 1174,
    duration: 1.0,
    gain: 0.028,
    attack: 0.6,
    type: 'triangle',
    spatial,
    wet: 0.5,
  });
  noise(engine, {
    color: 'white',
    duration: 1.0,
    gain: 0.045,
    attack: 0.6,
    filter: { type: 'bandpass', freq: 400, endFreq: 2400, q: 2 },
    spatial,
    wet: 0.4,
  });
  bell(engine, { freq: 784, start: 0.75, duration: 1.0, gain: 0.045, spatial, wet: 0.5 });
}

export function playBossCastStaff(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossCastStaff', 150, 1.6)) return;
  noise(engine, {
    color: 'white',
    duration: 0.25,
    gain: 0.13,
    attack: 0.003,
    filter: { type: 'bandpass', freq: 1200, endFreq: 280, q: 1.5 },
    spatial,
    wet: 0.3,
  });
  tone(engine, {
    freq: 70,
    endFreq: 140,
    duration: 0.9,
    gain: 0.085,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 300, q: 0.8 },
    spatial,
    wet: 0.35,
  });
  noise(engine, {
    color: 'pink',
    duration: 1.1,
    gain: 0.095,
    attack: 0.2,
    filter: { type: 'bandpass', freq: 180, endFreq: 900, q: 1.2 },
    spatial,
    wet: 0.35,
  });
  tone(engine, { freq: 55, endFreq: 110, duration: 1.0, gain: 0.075, spatial, wet: 0.3 });
  noise(engine, {
    color: 'white',
    duration: 0.12,
    gain: 0.055,
    start: 0.15,
    filter: { type: 'highpass', freq: 1800 },
    spatial,
    wet: 0.25,
  });
}

export function playBossCastSkulls(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossCastSkulls', 150, 1.8)) return;
  const notes = [440, 466.16, 554.37, 659.25];
  for (let i = 0; i < notes.length; i++) {
    tone(engine, {
      freq: notes[i],
      duration: 1.5,
      gain: 0.032,
      start: i * 0.08,
      attack: 0.15,
      type: i % 2 === 0 ? 'sine' : 'triangle',
      filter: { type: 'lowpass', freq: 1400, q: 1.2 },
      spatial,
      wet: 0.55,
    });
  }
  noise(engine, {
    color: 'pink',
    duration: 1.3,
    gain: 0.045,
    attack: 0.2,
    filter: { type: 'bandpass', freq: 1800, endFreq: 900, q: 3 },
    spatial,
    wet: 0.45,
  });
  tone(engine, { freq: 880, endFreq: 1100, duration: 1.0, gain: 0.022, attack: 0.1, spatial, wet: 0.5 });
}

export function playBossCastCage(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossCastCage', 150, 1.4)) return;
  noise(engine, {
    color: 'white',
    duration: 0.45,
    gain: 0.075,
    attack: 0.05,
    filter: { type: 'bandpass', freq: 500, endFreq: 2600, q: 1.4 },
    spatial,
    wet: 0.25,
  });
  noise(engine, {
    color: 'pink',
    duration: 0.35,
    gain: 0.055,
    filter: { type: 'lowpass', freq: 900, endFreq: 300, q: 0.8 },
    spatial,
    wet: 0.2,
  });
  tone(engine, { freq: 65, endFreq: 42, duration: 0.9, gain: 0.13, spatial, wet: 0.3 });
  tone(engine, { freq: 130, endFreq: 98, duration: 0.7, gain: 0.055, type: 'triangle', spatial, wet: 0.3 });
}

export function playBossBeamCharge(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossBeamCharge', 200, 1.2)) return;
  tone(engine, {
    freq: 42,
    endFreq: 130,
    duration: 1.05,
    gain: 0.11,
    attack: 0.15,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 500, endFreq: 1600, q: 2 },
    spatial,
    wet: 0.3,
  });
  tone(engine, { freq: 84, endFreq: 260, duration: 1.05, gain: 0.045, attack: 0.15, type: 'sawtooth', spatial, wet: 0.25 });
  noise(engine, {
    color: 'white',
    duration: 1.05,
    gain: 0.075,
    attack: 0.2,
    filter: { type: 'bandpass', freq: 300, endFreq: 1800, q: 3 },
    spatial,
    wet: 0.3,
  });
  tone(engine, { freq: 60, endFreq: 180, duration: 1.0, gain: 0.035, attack: 0.15, type: 'square', spatial, wet: 0.25 });
}

export function playBossBeamSweep(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('bossBeamSweep', 150, 1.8)) return;
  noise(engine, {
    color: 'white',
    duration: 1.5,
    gain: 0.15,
    attack: 0.02,
    filter: { type: 'bandpass', freq: 2200, endFreq: 700, q: 2 },
    spatial,
    wet: 0.3,
  });
  tone(engine, {
    freq: 160,
    endFreq: 80,
    duration: 1.5,
    gain: 0.09,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 900, q: 0.9 },
    spatial,
    wet: 0.25,
  });
  tone(engine, { freq: 320, endFreq: 150, duration: 1.4, gain: 0.035, type: 'square', spatial, wet: 0.25 });
  for (let i = 0; i < 5; i++) {
    noise(engine, {
      color: 'white',
      duration: 0.07,
      gain: 0.045,
      start: i * 0.22,
      filter: { type: 'highpass', freq: 3000 },
      spatial,
      wet: 0.2,
    });
  }
}

export function playBossPhase2Eclipse(engine: AudioEngine): void {
  if (!engine.tryPlay('bossPhase2Eclipse', 500, 3.5)) return;
  bell(engine, { freq: 73.4, duration: 3.0, gain: 0.15, partials: [1, 2.0, 2.98, 4.15, 5.6], wet: 0.6 });
  bell(engine, { freq: 110, start: 0.3, duration: 2.5, gain: 0.09, wet: 0.55 });
  tone(engine, { freq: 220, endFreq: 40, duration: 2.6, gain: 0.11, attack: 0.2, wet: 0.4 });
  tone(engine, {
    freq: 110,
    endFreq: 30,
    duration: 2.4,
    gain: 0.055,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 350, q: 0.8 },
    wet: 0.4,
  });
  noise(engine, {
    color: 'pink',
    duration: 2.0,
    gain: 0.085,
    attack: 0.2,
    filter: { type: 'bandpass', freq: 1400, endFreq: 200, q: 1.2 },
    wet: 0.4,
  });
  const cluster = [174.6, 207.65, 261.6];
  for (let i = 0; i < cluster.length; i++) {
    tone(engine, {
      freq: cluster[i],
      duration: 2.8,
      gain: 0.028,
      start: 0.2 + i * 0.08,
      attack: 0.4,
      type: 'sine',
      wet: 0.6,
    });
  }
}

export function playBossVictory(engine: AudioEngine): void {
  if (!engine.tryPlay('bossVictory', 500, 4.5)) return;
  // Deep solemn gothic D-minor cathedral resolution (no bright major chord!).
  const chord = [73.4, 110, 146.8, 174.6, 220];
  for (let i = 0; i < chord.length; i++) {
    tone(engine, {
      freq: chord[i],
      duration: 4.0,
      gain: 0.042,
      start: i * 0.12,
      attack: 0.35,
      type: 'sawtooth',
      filter: { type: 'lowpass', freq: 440, q: 0.9 },
      wet: 0.65,
    });
  }
  bell(engine, { freq: 146.8, duration: 3.8, gain: 0.13, partials: [1, 2.0, 2.98, 4.15, 5.6], wet: 0.62 });
  bell(engine, { freq: 110, start: 0.55, duration: 3.2, gain: 0.08, wet: 0.6 });
  noise(engine, {
    color: 'pink',
    duration: 3.2,
    gain: 0.05,
    attack: 0.7,
    filter: { type: 'lowpass', freq: 680, endFreq: 160, q: 0.7 },
    wet: 0.48,
  });
}
