import { CONFIG } from '../config';

export class WorldTime {
  elapsed = 0;
  scale = 1;

  get focus(): number {
    return (1 - this.scale) / (1 - CONFIG.magic.slowFactor);
  }

  tick(dt: number, drawing: boolean, paused: boolean): number {
    if (paused) {
      this.scale = 1;
      return 0;
    }
    const { slowFactor, slowEnter, slowExit } = CONFIG.magic;
    const target = drawing ? slowFactor : 1;
    const rate = drawing ? slowEnter : slowExit;
    // Integrate the transition over the frame for consistent short strokes.
    const delta = this.scale - target;
    const decay = Math.exp(-rate * dt);
    const step = target * dt + delta * (1 - decay) / rate;
    this.scale = Math.abs(delta * decay) < 0.001 ? target : target + delta * decay;
    this.elapsed += step;
    return step;
  }
}
