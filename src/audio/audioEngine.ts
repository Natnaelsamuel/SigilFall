const STORAGE_VOLUME = 'sigilfall.audioVolume';
const STORAGE_MUTED = 'sigilfall.audioMuted';
const DEFAULT_VOLUME = 0.72;
const MAX_VOICES = 48;

export interface SpatialParams {
  pan: number;
  gain: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function readNumber(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? clamp01(value) : fallback;
  } catch {
    return fallback;
  }
}

function readBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === '1' || raw === 'true';
  } catch {
    return fallback;
  }
}

function writeSetting(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private mode; audio still works in-memory.
  }
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  sfxGain: GainNode | null = null;
  musicGain: GainNode | null = null;
  ambienceGain: GainNode | null = null;
  reverbInput: GainNode | null = null;
  whiteNoise: AudioBuffer | null = null;
  pinkNoise: AudioBuffer | null = null;
  volume = DEFAULT_VOLUME;
  muted = false;

  private atmosphere: BiquadFilterNode | null = null;
  private readonly lastPlayed = new Map<string, number>();
  private readonly voiceEnds: number[] = [];
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.volume = readNumber(STORAGE_VOLUME, DEFAULT_VOLUME);
    this.muted = readBool(STORAGE_MUTED, false);
  }

  get running(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  unlock(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return false;
        this.ctx = new Ctor();
        this.buildGraph(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        const resumed = this.ctx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => undefined);
      }
      return true;
    } catch {
      return false;
    }
  }

  setFocus(active: boolean): void {
    if (!this.ctx || !this.atmosphere) return;
    // Keep combat cues and the sigil hum clear above the muffled world.
    const now = this.ctx.currentTime;
    const frequency = this.atmosphere.frequency;
    frequency.cancelScheduledValues(now);
    frequency.setTargetAtTime(active ? 480 : 20000, now, active ? 0.055 : 0.08);
  }

  private buildGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.25;
    master.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = master;

    const sfx = ctx.createGain();
    sfx.gain.value = 0.85;
    sfx.connect(master);
    this.sfxGain = sfx;

    this.atmosphere = ctx.createBiquadFilter();
    this.atmosphere.type = 'lowpass';
    this.atmosphere.frequency.value = 20000;
    this.atmosphere.Q.value = -3;
    this.atmosphere.connect(master);

    const music = ctx.createGain();
    music.gain.value = 0.55;
    music.connect(this.atmosphere);
    this.musicGain = music;

    const ambience = ctx.createGain();
    ambience.gain.value = 0.6;
    ambience.connect(this.atmosphere);
    this.ambienceGain = ambience;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createImpulse(ctx, 2.8);
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1850;
    const wet = ctx.createGain();
    wet.gain.value = 0.44;
    const reverbInput = ctx.createGain();
    reverbInput.gain.value = 1;
    reverbInput.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(wet);
    wet.connect(master);
    this.reverbInput = reverbInput;

    this.whiteNoise = this.createWhiteNoise(ctx, 2);
    this.pinkNoise = this.createPinkNoise(ctx, 2);
  }

  private createWhiteNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.65;
    return buffer;
  }

  private createPinkNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.1;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private createImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let smoothed = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const decay = Math.pow(1 - t, 2.6);
        const white = Math.random() * 2 - 1;
        smoothed = smoothed * 0.72 + white * 0.28;
        const early = i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1;
        data[i] = smoothed * decay * early * 0.85;
      }
    }
    return buffer;
  }

  /** Rate-limits a sound ID and caps simultaneous voices to keep combat smooth. */
  tryPlay(id: string, minGapMs = 40, duration = 0.4): boolean {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted) return false;
    const now = ctx.currentTime;
    const last = this.lastPlayed.get(id);
    if (last !== undefined && (now - last) * 1000 < minGapMs) return false;

    let write = 0;
    for (let i = 0; i < this.voiceEnds.length; i++) {
      if (this.voiceEnds[i] > now) this.voiceEnds[write++] = this.voiceEnds[i];
    }
    this.voiceEnds.length = write;
    if (this.voiceEnds.length >= MAX_VOICES) return false;

    this.lastPlayed.set(id, now);
    this.voiceEnds.push(now + Math.max(0.05, duration));
    return true;
  }

  /** Routes a synth envelope to the SFX bus with optional pan/attenuation and reverb send. */
  route(node: AudioNode, spatial?: SpatialParams, wet = 0.18): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const out = ctx.createGain();
    out.gain.value = spatial ? Math.max(0.06, Math.min(1.15, spatial.gain)) : 1;
    node.connect(out);
    if (spatial && Math.abs(spatial.pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, spatial.pan));
      out.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      out.connect(this.sfxGain);
    }
    if (wet > 0 && this.reverbInput) {
      const send = ctx.createGain();
      send.gain.value = wet;
      out.connect(send);
      send.connect(this.reverbInput);
    }
  }

  /** Lightweight directional pan and distance rolloff relative to the camera yaw. */
  panFromWorld(
    x: number,
    z: number,
    listenerX: number,
    listenerZ: number,
    listenerYaw: number,
  ): SpatialParams {
    const dx = x - listenerX;
    const dz = z - listenerZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return { pan: 0, gain: 1 };
    const rightX = Math.cos(listenerYaw);
    const rightZ = -Math.sin(listenerYaw);
    const pan = Math.max(-1, Math.min(1, ((dx * rightX + dz * rightZ) / Math.max(dist, 1.5)) * 0.85));
    const gain = Math.max(0.12, 1 / (1 + dist * 0.075));
    return { pan, gain };
  }

  setVolume(value: number): void {
    this.volume = clamp01(value);
    writeSetting(STORAGE_VOLUME, String(this.volume));
    this.applyMasterGain();
    this.notify();
  }

  setMuted(value: boolean): void {
    this.muted = value;
    writeSetting(STORAGE_MUTED, value ? '1' : '0');
    this.applyMasterGain();
    this.notify();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private applyMasterGain(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const target = this.muted ? 0 : this.volume;
    try {
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.035);
    } catch {
      master.gain.value = target;
    }
  }
}
