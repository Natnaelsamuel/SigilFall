import * as THREE from 'three';
import { createDummies, damageDummy, updateDummies, type DummyState } from './dummy';
import { createDummyView, type DummyView } from './dummyView';

export class DummyField {
  readonly dummies: DummyState[];
  private readonly views = new Map<number, DummyView>();

  constructor(scene: THREE.Scene) {
    this.dummies = createDummies();
    for (const dummy of this.dummies) {
      const view = createDummyView(dummy);
      this.views.set(dummy.id, view);
      scene.add(view.group);
    }
  }

  damage(
    dummy: DummyState,
    amount: number,
    sourceX: number,
    sourceZ: number,
    tint: number,
  ): number {
    return damageDummy(dummy, amount, sourceX, sourceZ, tint);
  }

  update(dt: number, elapsed: number, camera: THREE.Camera, showBars = true): void {
    updateDummies(this.dummies, dt);
    for (const dummy of this.dummies) {
      this.views.get(dummy.id)?.update(dummy, dt, elapsed, camera, showBars);
    }
  }
}
