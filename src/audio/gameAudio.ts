import { Ambience, type AmbienceMood } from './ambience';
import { AudioControls } from './audioControls';
import { AudioEngine, type SpatialParams } from './audioEngine';
import { Sfx } from './sfx';

export class GameAudio {
  readonly engine = new AudioEngine();
  readonly sfx: Sfx;
  readonly ambience: Ambience;
  private listenerX = 0;
  private listenerZ = 0;
  private listenerYaw = 0;
  private mood: AmbienceMood = 'menu';
  private paused = false;
  private ambienceStarted = false;

  constructor() {
    this.sfx = new Sfx(this.engine);
    this.ambience = new Ambience(this.engine);
    new AudioControls(this.engine);
    this.bindUnlock();
  }

  private bindUnlock(): void {
    if (typeof window === 'undefined') return;
    const unlock = (): void => this.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerlockchange', unlock);
  }

  /** Creates/resumes the AudioContext and starts the ambience bed; safe to call repeatedly. */
  setPaused(value: boolean): void {
    if (value === this.paused) return;
    this.paused = value;
    if (value) this.engine.ctx?.suspend().catch(() => {});
    else this.unlock();
  }

  unlock(): void {
    if (this.paused || !this.engine.unlock()) return;
    if (this.engine.ctx && !this.ambienceStarted) {
      this.ambienceStarted = true;
      this.ambience.start();
      this.ambience.setMood(this.mood);
    }
  }

  toggleMute(): boolean {
    const muted = this.engine.toggleMute();
    if (muted) this.sfx.sigilStrokeHum(false);
    return muted;
  }

  setMood(mood: AmbienceMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.ambience.setMood(mood);
  }

  updateListener(x: number, z: number, yaw: number): void {
    this.listenerX = x;
    this.listenerZ = z;
    this.listenerYaw = yaw;
  }

  spatial(x: number, z: number): SpatialParams {
    return this.engine.panFromWorld(x, z, this.listenerX, this.listenerZ, this.listenerYaw);
  }

  reset(): void {
    this.sfx.reset();
  }
}
