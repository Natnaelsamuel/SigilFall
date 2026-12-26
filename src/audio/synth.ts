import type { AudioEngine, SpatialParams } from './audioEngine';

export interface FilterOptions {
  type: BiquadFilterType;
  freq: number;
  endFreq?: number;
  q?: number;
}

export interface ToneOptions {
  freq: number;
  endFreq?: number;
  type?: OscillatorType;
  start?: number;
  duration: number;
  gain: number;
  attack?: number;
  detune?: number;
  filter?: FilterOptions;
  spatial?: SpatialParams;
  wet?: number;
  destination?: AudioNode;
}

export interface NoiseOptions {
  color?: 'white' | 'pink';
  start?: number;
  duration: number;
  gain: number;
  attack?: number;
  rate?: number;
  filter?: FilterOptions;
  spatial?: SpatialParams;
  wet?: number;
  destination?: AudioNode;
}

function applyFilter(ctx: AudioContext, source: AudioNode, filter: FilterOptions, t0: number, duration: number): AudioNode {
  const node = ctx.createBiquadFilter();
  node.type = filter.type;
  node.frequency.setValueAtTime(Math.max(20, filter.freq), t0);
  if (filter.endFreq !== undefined) {
    node.frequency.exponentialRampToValueAtTime(Math.max(20, filter.endFreq), t0 + duration);
  }
  if (filter.q !== undefined) node.Q.value = filter.q;
  source.connect(node);
  return node;
}

export function tone(engine: AudioEngine, options: ToneOptions): void {
  const ctx = engine.ctx;
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + Math.max(0, options.start ?? 0);
    const duration = Math.max(0.02, options.duration);
    const attack = Math.min(Math.max(0.001, options.attack ?? 0.005), duration * 0.5);

    const osc = ctx.createOscillator();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(1, options.freq), t0);
    if (options.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFreq), t0 + duration);
    }
    if (options.detune) osc.detune.value = options.detune;

    let node: AudioNode = osc;
    if (options.filter) node = applyFilter(ctx, node, options.filter, t0, duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, options.gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    node.connect(env);

    if (options.destination) env.connect(options.destination);
    else engine.route(env, options.spatial, options.wet ?? 0.18);

    osc.start(t0);
    osc.stop(t0 + duration + 0.06);
  } catch {
    // Never let a blocked or closed context interrupt gameplay.
  }
}

export function noise(engine: AudioEngine, options: NoiseOptions): void {
  const ctx = engine.ctx;
  if (!ctx) return;
  const buffer = options.color === 'pink' ? engine.pinkNoise : engine.whiteNoise;
  if (!buffer) return;
  try {
    const t0 = ctx.currentTime + Math.max(0, options.start ?? 0);
    const duration = Math.max(0.02, options.duration);
    const attack = Math.min(Math.max(0.001, options.attack ?? 0.004), duration * 0.5);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = options.rate ?? 1;
    let node: AudioNode = source;
    if (options.filter) node = applyFilter(ctx, node, options.filter, t0, duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, options.gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    node.connect(env);

    if (options.destination) env.connect(options.destination);
    else engine.route(env, options.spatial, options.wet ?? 0.18);

    const offset = Math.random() * Math.max(0.01, buffer.duration - 0.15);
    source.start(t0, offset);
    source.stop(t0 + duration + 0.06);
  } catch {
    // Ignore synthesis errors on suspended/closed contexts.
  }
}

export interface BellOptions {
  freq: number;
  start?: number;
  duration: number;
  gain: number;
  partials?: readonly number[];
  spatial?: SpatialParams;
  wet?: number;
  destination?: AudioNode;
}

export function bell(engine: AudioEngine, options: BellOptions): void {
  const partials = options.partials ?? [1, 2.01, 2.98, 4.16];
  const start = options.start ?? 0;
  for (let i = 0; i < partials.length; i++) {
    const ratio = partials[i];
    const weight = i === 0 ? 1 : 0.42 / (i + 0.5);
    tone(engine, {
      freq: options.freq * ratio,
      duration: options.duration * (1 - i * 0.08),
      gain: options.gain * weight,
      attack: 0.006 + i * 0.002,
      start: start + i * 0.004,
      type: i % 2 === 0 ? 'sine' : 'triangle',
      spatial: options.spatial,
      wet: options.wet ?? 0.35,
      destination: options.destination,
    });
  }
}

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
