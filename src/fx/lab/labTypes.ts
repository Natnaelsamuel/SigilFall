import type * as THREE from 'three';

export interface LabEffectContext {
  pixelRatio: number;
  impact(strength: number, x?: number, y?: number, z?: number): void;
  rumble(strength: number): void;
}

export interface LabEffectHandle {
  group: THREE.Group;
  update(time: number, dt: number): void;
  dispose(): void;
}

export interface LabEffectDefinition {
  id: number;
  name: string;
  sigil: string;
  blurb: string;
  accent: string;
  duration: number;
  create(ctx: LabEffectContext): LabEffectHandle;
}
