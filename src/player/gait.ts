import { AnimationClip, AnimationMixer, LoopOnce, MathUtils, type AnimationAction, type Object3D } from 'three';
import { CONFIG } from '../config';
import { buildRunCycle } from './runCycle';

const lower = /^(Hips|Thigh[LR]|Shin[LR]|Foot[LR]|Toe[LR])\./;

// Independent layers keep the feet moving through casts and hit reactions.
export class Gait {
  private readonly mixer: AnimationMixer;
  private readonly legs: AnimationAction[];
  private readonly torso: AnimationAction[];
  private readonly dash: AnimationAction;
  private readonly gestures = new Map<string, AnimationAction>();
  private gesture: AnimationAction | null = null;
  private dashWeight = 0;
  private motion = 0;
  private phase = 0;

  constructor(model: Object3D, clips: AnimationClip[]) {
    this.mixer = new AnimationMixer(model);
    const layer = (clip: AnimationClip, legs: boolean) => this.mixer.clipAction(
      new AnimationClip(clip.name, clip.duration, clip.tracks.filter(t => lower.test(t.name) === legs)),
    );
    const base = [clips.find(c => c.name === 'Idle')!, buildRunCycle(model)];
    this.legs = base.map(clip => layer(clip, true).play());
    this.torso = base.map(clip => layer(clip, false).play());
    this.dash = this.mixer.clipAction(clips.find(c => c.name === 'Dash')!).play();
    for (const clip of clips) {
      if (clip.name === 'Hit' || clip.name.startsWith('Cast_')) {
        this.gestures.set(clip.name, layer(clip, false).setLoop(LoopOnce, 1));
      }
    }
  }

  reset(): void {
    this.gesture?.stop();
    this.gesture = null;
    this.dashWeight = this.motion = this.phase = 0;
    this.dash.time = 0;
  }

  play(name: string): number {
    this.gesture?.stop();
    this.gesture = this.gestures.get(name) ?? null;
    this.gesture?.reset().play();
    return this.gesture?.getClip().duration ?? 1;
  }

  update(speed: number, dashing: boolean, dt: number): void {
    const pace = Math.min(1, speed / CONFIG.player.maxSpeed);
    this.motion = MathUtils.damp(this.motion, MathUtils.smoothstep(pace, 0, 0.85), 24, dt);
    this.dashWeight = MathUtils.damp(this.dashWeight, dashing ? 1 : 0, 32, dt);
    if (dashing) {
      this.gesture?.stop();
      this.gesture = null;
    } else {
      this.phase = (this.phase + dt * speed / CONFIG.player.strideLength) % 1;
    }
    let gestureWeight = 0;
    if (this.gesture) {
      const next = this.gesture.time + dt;
      const left = this.gesture.getClip().duration - next;
      gestureWeight = MathUtils.smoothstep(next, 0, 0.09) * MathUtils.smoothstep(left, 0, 0.15);
      this.gesture.setEffectiveWeight(gestureWeight * (1 - this.dashWeight));
      if (left <= 0) this.gesture = null;
    }
    this.dash.setEffectiveWeight(this.dashWeight);
    if (!dashing && this.dashWeight < 0.01) this.dash.time = 0;
    for (const layer of [this.legs, this.torso]) {
      const weight = (1 - this.dashWeight) * (layer === this.torso ? 1 - gestureWeight : 1);
      layer[0].setEffectiveWeight(weight * (1 - this.motion));
      layer[1].setEffectiveWeight(weight * this.motion);
      layer[1].timeScale = 0;
      layer[1].time = this.phase;
    }
    this.mixer.update(dt);
  }
}
