import type { AudioEngine } from './audioEngine';
import { bell, noise, rand, tone } from './synth';

export type AmbienceMood = 'menu' | 'combat' | 'boss' | 'eclipse';

const MOOD_GAIN: Record<AmbienceMood, number> = {
  menu: 0.6,
  combat: 0.62,
  boss: 0.85,
  eclipse: 0.95,
};

export class Ambience {
  private started = false;
  private mood: AmbienceMood = 'menu';
  private buses: Record<AmbienceMood, GainNode> | null = null;
  private crackleBus: GainNode | null = null;
  private timer: number | null = null;
  private nextEvent = 0;
  private step = 0;

  constructor(private readonly engine: AudioEngine) {}

  setMood(mood: AmbienceMood): void {
    this.mood = mood;
    const ctx = this.engine.ctx;
    const buses = this.buses;
    if (!ctx || !buses) return;
    const now = ctx.currentTime;
    for (const key of Object.keys(buses) as AmbienceMood[]) {
      const target = key === mood ? MOOD_GAIN[key] : 0.0001;
      try {
        buses[key].gain.setTargetAtTime(target, now, 0.9);
      } catch {
        // Ignore automation failures on a closed context.
      }
    }
  }

  start(): void {
    const engine = this.engine;
    const ctx = engine.ctx;
    if (this.started || !ctx || !engine.ambienceGain) return;
    this.started = true;
    try {
      const out = engine.ambienceGain;
      if (engine.reverbInput) {
        const send = ctx.createGain();
        send.gain.value = 0.22;
        out.connect(send);
        send.connect(engine.reverbInput);
        if (engine.musicGain) {
          const musicSend = ctx.createGain();
          musicSend.gain.value = 0.28;
          engine.musicGain.connect(musicSend);
          musicSend.connect(engine.reverbInput);
        }
      }

      const buses = {} as Record<AmbienceMood, GainNode>;
      const moods: AmbienceMood[] = ['menu', 'combat', 'boss', 'eclipse'];
      for (const key of moods) {
        const gain = ctx.createGain();
        gain.gain.value = key === this.mood ? MOOD_GAIN[key] : 0.0001;
        const isMusicMood = key === 'boss' || key === 'eclipse';
        gain.connect(isMusicMood && engine.musicGain ? engine.musicGain : out);
        buses[key] = gain;
      }
      this.buses = buses;

      const crackle = ctx.createGain();
      crackle.gain.value = 1;
      crackle.connect(out);
      this.crackleBus = crackle;

      // Common night wind through stone arches.
      const wind = ctx.createBufferSource();
      wind.buffer = engine.pinkNoise;
      wind.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 380;
      windFilter.Q.value = 0.7;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.16;
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(out);
      const windLfo = ctx.createOscillator();
      windLfo.frequency.value = 0.07;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 0.06;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windGain.gain);
      wind.start();
      windLfo.start();

      const air = ctx.createBufferSource();
      air.buffer = engine.whiteNoise;
      air.loop = true;
      air.playbackRate.value = 0.7;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'highpass';
      airFilter.frequency.value = 1800;
      const airGain = ctx.createGain();
      airGain.gain.value = 0.018;
      air.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(out);
      air.start();

      this.drone(buses.menu, [55, 82.5], 'sine', 0.08);
      this.drone(buses.menu, [110, 164.8], 'triangle', 0.018);

      this.drone(buses.combat, [49, 73.4], 'sine', 0.07);
      this.pulse(buses.combat, 1.25, 0.04);

      this.drone(buses.boss, [73.4, 110, 146.8, 174.6], 'sawtooth', 0.02, 420);
      this.drone(buses.boss, [146.8, 220, 293.66], 'triangle', 0.03);

      this.drone(buses.eclipse, [36.7, 55, 73.4], 'sine', 0.1);
      this.drone(buses.eclipse, [73.4, 110, 146.8, 207.65], 'sawtooth', 0.026, 480);
      this.drone(buses.eclipse, [220, 261.6, 329.6], 'triangle', 0.024);
      this.pulse(buses.eclipse, 1.9, 0.06);

      this.nextEvent = ctx.currentTime + 0.4;
      if (typeof window !== 'undefined') {
        this.timer = window.setInterval(() => this.schedule(), 350);
      }
    } catch {
      // Leave ambience silent if the audio graph cannot be built.
    }
  }

  private drone(
    bus: GainNode,
    freqs: readonly number[],
    type: OscillatorType,
    gainValue: number,
    lowpass?: number,
  ): void {
    const ctx = this.engine.ctx;
    if (!ctx) return;
    try {
      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      let input: AudioNode = gain;
      if (lowpass !== undefined) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowpass;
        filter.Q.value = 0.8;
        filter.connect(gain);
        input = filter;
      }
      gain.connect(bus);
      for (let i = 0; i < freqs.length; i++) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freqs[i];
        osc.detune.value = (i - (freqs.length - 1) / 2) * 5;
        osc.connect(input);
        osc.start();
      }
    } catch {
      // Ignore partial graph failures.
    }
  }

  private pulse(bus: GainNode, rate: number, depth: number): void {
    const ctx = this.engine.ctx;
    if (!ctx) return;
    try {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = 52;
      const pulseGain = ctx.createGain();
      pulseGain.gain.value = depth;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = rate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = depth;
      lfo.connect(lfoGain);
      lfoGain.connect(pulseGain.gain);
      sub.connect(pulseGain);
      pulseGain.connect(bus);
      sub.start();
      lfo.start();
    } catch {
      // Ignore partial graph failures.
    }
  }

  private schedule(): void {
    const ctx = this.engine.ctx;
    const buses = this.buses;
    if (!ctx || !buses) return;
    if (ctx.state !== 'running') {
      this.nextEvent = ctx.currentTime + 0.2;
      return;
    }
    if (this.nextEvent < ctx.currentTime) this.nextEvent = ctx.currentTime + 0.05;
    const horizon = ctx.currentTime + 1.2;
    let guard = 0;

    while (this.nextEvent < horizon && guard++ < 8) {
      const start = Math.max(0, this.nextEvent - ctx.currentTime);
      this.step++;
      switch (this.mood) {
        case 'menu':
          if (Math.random() < 0.55) {
            bell(this.engine, {
              freq: Math.random() < 0.5 ? 110 : 146.8,
              duration: 3.6,
              gain: 0.032,
              partials: [1, 2.0, 2.98, 4.2],
              start,
              destination: buses.menu,
            });
          }
          this.nextEvent += rand(4.5, 8.5);
          break;
        case 'combat':
          tone(this.engine, {
            freq: 52,
            endFreq: 38,
            duration: 0.35,
            gain: 0.065,
            attack: 0.02,
            start,
            destination: buses.combat,
          });
          if (this.step % 5 === 0) {
            tone(this.engine, {
              freq: rand(220, 260),
              endFreq: rand(160, 190),
              duration: 1.1,
              gain: 0.018,
              attack: 0.2,
              type: 'triangle',
              start,
              destination: buses.combat,
            });
          }
          this.nextEvent += 0.82;
          break;
        case 'boss':
          if (this.step % 2 === 0) {
            const chord = [146.8, 174.6, 220];
            for (let i = 0; i < chord.length; i++) {
              tone(this.engine, {
                freq: chord[i],
                duration: 3.4,
                gain: 0.026,
                attack: 0.7,
                start,
                type: 'sawtooth',
                filter: { type: 'lowpass', freq: 520, q: 0.9 },
                destination: buses.boss,
              });
            }
          }
          this.nextEvent += rand(1.7, 2.4);
          break;
        case 'eclipse':
          tone(this.engine, {
            freq: 48,
            endFreq: 34,
            duration: 0.42,
            gain: 0.085,
            attack: 0.02,
            start,
            destination: buses.eclipse,
          });
          if (this.step % 6 === 0) {
            const cluster = [130.8, 155.6, 196, 261.6];
            for (let i = 0; i < cluster.length; i++) {
              tone(this.engine, {
                freq: cluster[i],
                duration: 2.8,
                gain: 0.022,
                attack: 0.6,
                start,
                type: 'sawtooth',
                filter: { type: 'lowpass', freq: 460, q: 0.9 },
                destination: buses.eclipse,
              });
            }
          }
          this.nextEvent += 0.55;
          break;
      }

      if (this.crackleBus && Math.random() < 0.4) {
        const count = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < count; i++) {
          noise(this.engine, {
            color: 'white',
            duration: rand(0.015, 0.04),
            gain: rand(0.012, 0.028),
            start: start + rand(0, 0.7),
            filter: { type: 'bandpass', freq: rand(1800, 3600), q: 2.5 },
            destination: this.crackleBus,
          });
        }
      }
    }
  }

  dispose(): void {
    if (this.timer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.started = false;
    this.buses = null;
    this.crackleBus = null;
  }
}
