import type { EnemyKind } from '../enemies/enemy';
import type { AudioEngine, SpatialParams } from './audioEngine';
import { bell, noise, rand, tone } from './synth';

export function playFootstep(engine: AudioEngine): void {
  if (!engine.tryPlay('footstep', 160, 0.14)) return;
  const f = rand(140, 190);
  noise(engine, {
    color: 'pink',
    duration: 0.09,
    gain: 0.075,
    attack: 0.004,
    filter: { type: 'bandpass', freq: rand(300, 480), q: 1.1 },
    wet: 0.08,
  });
  tone(engine, { freq: f, endFreq: f * 0.55, duration: 0.11, gain: 0.045, attack: 0.004, wet: 0.05 });
}

export function playDash(engine: AudioEngine): void {
  if (!engine.tryPlay('dash', 90, 0.42)) return;
  // Heavy cloak/air tear with a low dark arcane gust (no cartoon upward whistle).
  noise(engine, {
    color: 'pink',
    duration: 0.34,
    gain: 0.22,
    attack: 0.012,
    filter: { type: 'bandpass', freq: rand(280, 420), endFreq: rand(780, 1050), q: 1.1 },
    wet: 0.28,
  });
  noise(engine, {
    color: 'white',
    duration: 0.2,
    gain: 0.09,
    attack: 0.008,
    filter: { type: 'bandpass', freq: rand(700, 950), endFreq: 320, q: 1.5 },
    wet: 0.22,
  });
  tone(engine, {
    freq: rand(120, 145),
    endFreq: 48,
    duration: 0.24,
    gain: 0.14,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 340, q: 0.9 },
    wet: 0.24,
  });
}

export function playAstralWakeArm(engine: AudioEngine): void {
  if (!engine.tryPlay('wakeArm', 60, 0.65)) return;
  // Low metallic rune ticks instead of bright fairy beeps.
  for (let i = 0; i < 3; i++) {
    const base = rand(180, 220) * (1 - i * 0.06);
    tone(engine, {
      freq: base,
      endFreq: base * 0.72,
      duration: 0.14,
      gain: 0.055,
      attack: 0.003,
      start: i * 0.14,
      type: 'sawtooth',
      filter: { type: 'lowpass', freq: 620, q: 2.0 },
      wet: 0.32,
    });
    noise(engine, {
      color: 'white',
      duration: 0.04,
      gain: 0.035,
      start: i * 0.14,
      filter: { type: 'bandpass', freq: 1100, q: 3 },
      wet: 0.22,
    });
  }
}

export function playAstralWakePop(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('wakePop', 40, 0.42)) return;
  noise(engine, {
    color: 'pink',
    duration: 0.28,
    gain: 0.18,
    attack: 0.003,
    filter: { type: 'lowpass', freq: 1400, endFreq: 220 },
    spatial,
    wet: 0.3,
  });
  tone(engine, {
    freq: rand(150, 190),
    endFreq: 42,
    duration: 0.3,
    gain: 0.22,
    type: 'sine',
    spatial,
    wet: 0.25,
  });
  tone(engine, {
    freq: rand(260, 320),
    endFreq: 75,
    duration: 0.18,
    gain: 0.075,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 680, q: 1.2 },
    spatial,
    wet: 0.28,
  });
}

export function playAegisPulse(engine: AudioEngine, parriedCount: number): void {
  if (!engine.tryPlay('aegis', 120, 1.8)) return;
  // Deep bronze cathedral parry toll + dark air shockwave.
  bell(engine, { freq: 110, duration: 1.65, gain: 0.16, partials: [1, 1.5, 2.01, 2.98, 4.18], wet: 0.55 });
  tone(engine, { freq: 82.4, endFreq: 38, duration: 0.85, gain: 0.18, type: 'sawtooth', filter: { type: 'lowpass', freq: 280 }, wet: 0.35 });
  noise(engine, {
    color: 'pink',
    duration: 0.6,
    gain: 0.14,
    attack: 0.008,
    filter: { type: 'lowpass', freq: 950, endFreq: 180 },
    wet: 0.35,
  });
  if (parriedCount > 0) {
    noise(engine, {
      color: 'white',
      duration: 0.32,
      gain: 0.12,
      attack: 0.002,
      filter: { type: 'bandpass', freq: 1650, endFreq: 520, q: 1.2 },
      wet: 0.4,
    });
    bell(engine, { freq: 164.8, duration: 1.1, gain: 0.09, partials: [1, 2.4, 3.8], wet: 0.5 });
  }
}

export function playPlayerHit(engine: AudioEngine): void {
  if (!engine.tryPlay('playerHit', 110, 0.6)) return;
  tone(engine, { freq: 130, endFreq: 48, duration: 0.28, gain: 0.2, wet: 0.15 });
  noise(engine, {
    color: 'pink',
    duration: 0.18,
    gain: 0.13,
    attack: 0.002,
    filter: { type: 'lowpass', freq: 700, endFreq: 180 },
    wet: 0.1,
  });
  tone(engine, {
    freq: 233,
    endFreq: 196,
    duration: 0.45,
    gain: 0.048,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 520, q: 0.8 },
    wet: 0.25,
  });
  tone(engine, { freq: 246, endFreq: 207, duration: 0.45, gain: 0.042, type: 'triangle', wet: 0.25 });
}

export function playPlayerDeath(engine: AudioEngine): void {
  if (!engine.tryPlay('playerDeath', 500, 3.2)) return;
  const notes = [146.8, 123.5, 98, 73.4];
  for (let i = 0; i < notes.length; i++) {
    bell(engine, {
      freq: notes[i],
      start: i * 0.55,
      duration: 1.8,
      gain: 0.12 - i * 0.015,
      partials: [1, 2.0, 2.96, 4.2],
      wet: 0.5,
    });
  }
  noise(engine, {
    color: 'pink',
    duration: 2.8,
    gain: 0.11,
    attack: 0.4,
    filter: { type: 'lowpass', freq: 700, endFreq: 180, q: 0.6 },
    wet: 0.4,
  });
  tone(engine, { freq: 55, endFreq: 32, duration: 2.6, gain: 0.11, attack: 0.05, wet: 0.2 });
}

export function playArcFire(engine: AudioEngine, empowered: boolean): void {
  const id = empowered ? 'arcFireEmp' : 'arcFire';
  if (!engine.tryPlay(id, 45, empowered ? 0.55 : 0.32)) return;
  // Gritty low-mid arcane lash (no raw square laser pew-pew).
  noise(engine, {
    color: 'pink',
    duration: empowered ? 0.24 : 0.16,
    gain: empowered ? 0.2 : 0.14,
    attack: 0.003,
    filter: { type: 'bandpass', freq: rand(680, 920), endFreq: rand(220, 340), q: 1.2 },
    wet: 0.28,
  });
  tone(engine, {
    freq: rand(230, 290),
    endFreq: rand(75, 105),
    duration: empowered ? 0.26 : 0.17,
    gain: empowered ? 0.14 : 0.095,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: empowered ? 980 : 620, q: 1.4 },
    wet: 0.26,
  });
  if (empowered) {
    bell(engine, { freq: 146.8, duration: 0.9, gain: 0.11, partials: [1, 1.5, 2.02, 2.98], wet: 0.48 });
    tone(engine, { freq: 73.4, endFreq: 38, duration: 0.38, gain: 0.15, wet: 0.25 });
  }
}

export function playArcHit(engine: AudioEngine, empowered: boolean, spatial?: SpatialParams): void {
  const id = empowered ? 'arcHitEmp' : 'arcHit';
  if (!engine.tryPlay(id, 55, empowered ? 0.45 : 0.28)) return;
  tone(engine, {
    freq: empowered ? 165 : rand(140, 180),
    endFreq: 48,
    duration: empowered ? 0.24 : 0.14,
    gain: empowered ? 0.16 : 0.11,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: empowered ? 540 : 380 },
    spatial,
    wet: 0.24,
  });
  noise(engine, {
    color: 'pink',
    duration: 0.12,
    gain: 0.11,
    filter: { type: 'bandpass', freq: 620, endFreq: 190, q: 1.1 },
    spatial,
    wet: 0.2,
  });
  if (empowered) {
    bell(engine, { freq: 196, duration: 0.75, gain: 0.08, partials: [1, 2.01, 3.1], spatial, wet: 0.45 });
  }
}

export function playSigilSlowEnter(engine: AudioEngine): void {
  if (!engine.tryPlay('sigilSlowEnter', 140, 0.9)) return;
  noise(engine, {
    color: 'pink',
    duration: 0.7,
    gain: 0.075,
    attack: 0.12,
    filter: { type: 'lowpass', freq: 1600, endFreq: 260, q: 1.2 },
    wet: 0.35,
  });
  tone(engine, { freq: 392, endFreq: 196, duration: 0.75, gain: 0.05, attack: 0.08, wet: 0.4 });
  tone(engine, { freq: 587, endFreq: 294, duration: 0.75, gain: 0.028, type: 'triangle', attack: 0.08, wet: 0.4 });
}

export function playSigilSlowExit(engine: AudioEngine): void {
  if (!engine.tryPlay('sigilSlowExit', 140, 0.7)) return;
  noise(engine, {
    color: 'pink',
    duration: 0.55,
    gain: 0.065,
    attack: 0.05,
    filter: { type: 'bandpass', freq: 300, endFreq: 1800, q: 1 },
    wet: 0.3,
  });
  tone(engine, { freq: 196, endFreq: 392, duration: 0.55, gain: 0.048, attack: 0.06, wet: 0.35 });
  tone(engine, { freq: 294, endFreq: 587, duration: 0.5, gain: 0.026, type: 'triangle', attack: 0.06, wet: 0.35 });
}

export function playSigilFizzle(engine: AudioEngine): void {
  if (!engine.tryPlay('fizzle', 150, 0.3)) return;
  noise(engine, {
    color: 'pink',
    duration: 0.22,
    gain: 0.085,
    attack: 0.004,
    filter: { type: 'lowpass', freq: 650, endFreq: 220, q: 0.7 },
    wet: 0.15,
  });
  tone(engine, { freq: 180, endFreq: 110, duration: 0.2, gain: 0.055, type: 'triangle', wet: 0.2 });
}

export function playEnemyHit(engine: AudioEngine, kind: EnemyKind, spatial?: SpatialParams): void {
  if (!engine.tryPlay(`enemyHit_${kind}`, 60, 0.35)) return;
  const heavy = kind === 'brute';
  noise(engine, {
    color: 'pink',
    duration: heavy ? 0.16 : 0.1,
    gain: heavy ? 0.14 : 0.1,
    attack: 0.002,
    filter: {
      type: 'bandpass',
      freq: heavy ? 320 : rand(520, 760),
      endFreq: heavy ? 140 : 240,
      q: 1.0,
    },
    spatial,
    wet: 0.16,
  });
  tone(engine, {
    freq: heavy ? 110 : rand(170, 230),
    endFreq: heavy ? 48 : 80,
    duration: heavy ? 0.24 : 0.14,
    gain: heavy ? 0.15 : 0.085,
    type: heavy ? 'sawtooth' : 'triangle',
    filter: heavy ? { type: 'lowpass', freq: 420, q: 0.8 } : undefined,
    spatial,
    wet: 0.15,
  });
  if (heavy) {
    bell(engine, { freq: 98, duration: 0.3, gain: 0.045, partials: [1, 2.4, 3.6], spatial, wet: 0.2 });
  }
}

export function playEnemyDeath(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('enemyDeath', 65, 0.9)) return;
  noise(engine, {
    color: 'pink',
    duration: 0.55,
    gain: 0.12,
    attack: 0.01,
    filter: { type: 'bandpass', freq: rand(300, 420), endFreq: 120, q: 0.9 },
    spatial,
    wet: 0.25,
  });
  tone(engine, {
    freq: rand(130, 170),
    endFreq: 42,
    duration: 0.6,
    gain: 0.13,
    type: 'sawtooth',
    filter: { type: 'lowpass', freq: 380, q: 0.7 },
    spatial,
    wet: 0.2,
  });
  noise(engine, {
    color: 'white',
    duration: 0.18,
    gain: 0.045,
    filter: { type: 'highpass', freq: 2000 },
    spatial,
    wet: 0.15,
  });
}

export function playSpitterShoot(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('spitterShoot', 80, 0.5)) return;
  noise(engine, {
    color: 'pink',
    duration: 0.35,
    gain: 0.085,
    attack: 0.03,
    filter: { type: 'bandpass', freq: rand(900, 1300), endFreq: 380, q: 2.2 },
    spatial,
    wet: 0.25,
  });
  tone(engine, {
    freq: rand(280, 340),
    endFreq: rand(110, 140),
    duration: 0.22,
    gain: 0.085,
    type: 'triangle',
    spatial,
    wet: 0.25,
  });
  noise(engine, {
    color: 'white',
    duration: 0.07,
    gain: 0.045,
    attack: 0.002,
    filter: { type: 'bandpass', freq: 1600, q: 2 },
    spatial,
    wet: 0.15,
  });
}

export function playShotAbsorbed(engine: AudioEngine, spatial?: SpatialParams): void {
  if (!engine.tryPlay('shotAbsorbed', 35, 0.25)) return;
  // Subtle dark gravity gulp instead of upward cartoon bloop.
  tone(engine, { freq: 110, endFreq: 48, duration: 0.18, gain: 0.075, attack: 0.01, spatial, wet: 0.28 });
  noise(engine, {
    color: 'pink',
    duration: 0.14,
    gain: 0.055,
    attack: 0.01,
    filter: { type: 'lowpass', freq: 480, endFreq: 140, q: 1.5 },
    spatial,
    wet: 0.25,
  });
}

export function playWaveStart(engine: AudioEngine): void {
  if (!engine.tryPlay('waveStart', 400, 2.5)) return;
  bell(engine, { freq: 98, duration: 2.0, gain: 0.13, partials: [1, 2.0, 2.98, 4.1, 5.4], wet: 0.55 });
  tone(engine, {
    freq: 73.4,
    duration: 1.8,
    gain: 0.085,
    type: 'sawtooth',
    attack: 0.25,
    filter: { type: 'lowpass', freq: 260, q: 1 },
    wet: 0.5,
  });
  tone(engine, { freq: 146.8, duration: 1.6, gain: 0.055, type: 'triangle', attack: 0.3, wet: 0.5 });
}

export function playWaveClear(engine: AudioEngine): void {
  if (!engine.tryPlay('waveClear', 400, 2.8)) return;
  // Somber gothic D-minor fifth toll (no cheerful mobile-game fanfare!).
  const chord = [73.4, 110, 146.8, 174.6];
  for (let i = 0; i < chord.length; i++) {
    tone(engine, {
      freq: chord[i],
      duration: 2.3,
      gain: 0.052,
      start: i * 0.14,
      attack: 0.12,
      type: 'sawtooth',
      filter: { type: 'lowpass', freq: 420, q: 0.9 },
      wet: 0.62,
    });
  }
  bell(engine, { freq: 146.8, start: 0.22, duration: 2.4, gain: 0.1, partials: [1, 2.0, 2.98, 4.18], wet: 0.6 });
}
