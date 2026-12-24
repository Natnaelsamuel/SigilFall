import * as THREE from 'three';
import { CONFIG } from '../config';
import { ArcView } from '../fx/arcView';
import type { DummyState } from '../enemies/dummy';
import { createArc, findArcHit, stepArc, type ArcProjectile } from './arc';

interface ActiveArc {
  arc: ArcProjectile;
  view: ArcView;
}

export class ArcSystem {
  private readonly active: ActiveArc[] = [];
  private shotIndex = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly onHit: (arc: ArcProjectile, dummy: DummyState) => void,
    private readonly onImpact: (x: number, z: number) => void,
  ) {}

  fire(x: number, z: number, dirX: number, dirZ: number): void {
    const cfg = CONFIG.magic.arc;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    while (this.active.length >= cfg.maxActive) {
      this.active.shift()?.view.dispose();
    }
    const curveSign = this.shotIndex % 2 === 0 ? 1 : -1;
    this.shotIndex++;
    const arc = createArc(x + nx * cfg.spawnOffset, z + nz * cfg.spawnOffset, nx, nz, curveSign);
    const view = new ArcView();
    this.scene.add(view.group);
    view.sync(arc, 0);
    this.active.push({ arc, view });
  }

  update(dt: number, elapsed: number, dummies: DummyState[]): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const entry = this.active[i];
      stepArc(entry.arc, dt, CONFIG.arena.playRadius);
      if (entry.arc.alive) {
        const hit = findArcHit(entry.arc, dummies);
        if (hit) {
          this.onHit(entry.arc, hit);
          this.onImpact(entry.arc.x, entry.arc.z);
          entry.arc.alive = false;
        }
      }
      if (entry.arc.alive) {
        entry.view.sync(entry.arc, elapsed);
      } else {
        entry.view.dispose();
        this.active.splice(i, 1);
      }
    }
  }

  dispose(): void {
    for (const entry of this.active) entry.view.dispose();
    this.active.length = 0;
  }
}
