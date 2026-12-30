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
  private readonly pool: ArcView[][] = [[], []];
  private readonly boltLight: THREE.PointLight;
  private shotIndex = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly onHit: (arc: ArcProjectile, dummy: DummyState) => void,
    private readonly onImpact: (x: number, z: number) => void,
    private readonly onExtraHit?: (arc: ArcProjectile) => boolean,
  ) {
    // One persistent pooled light avoids Three.js shader recompiles when firing bolts.
    this.boltLight = new THREE.PointLight(0x9fe8ff, 0, 12, 2);
    this.boltLight.position.set(0, 1.55, 0);
    this.scene.add(this.boltLight);
  }

  fire(x: number, z: number, dirX: number, dirZ: number): boolean {
    const cfg = CONFIG.magic.arc;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    while (this.active.length >= cfg.maxActive) {
      this.recycle(this.active.shift()!);
    }
    const curveSign = this.shotIndex % 2 === 0 ? 1 : -1;
    // Every 3rd Arc fires a supercharged golden-cyan Resonance Bolt!
    const empowered = this.shotIndex % 3 === 2;
    this.shotIndex++;
    const arc = createArc(
      x + nx * cfg.spawnOffset,
      z + nz * cfg.spawnOffset,
      nx,
      nz,
      curveSign,
      empowered,
    );
    const view = this.pool[Number(empowered)].pop() ?? new ArcView(empowered);
    this.scene.add(view.group);
    view.sync(arc, 0);
    this.active.push({ arc, view });
    return empowered;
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
        } else if (this.onExtraHit?.(entry.arc)) {
          this.onImpact(entry.arc.x, entry.arc.z);
          entry.arc.alive = false;
        }
      }
      if (entry.arc.alive) {
        entry.view.sync(entry.arc, elapsed);
      } else {
        this.recycle(entry);
        this.active.splice(i, 1);
      }
    }
    const lead = this.active[this.active.length - 1];
    if (lead) {
      this.boltLight.position.set(lead.arc.x, 1.55, lead.arc.z);
      this.boltLight.color.setHex(lead.arc.empowered ? 0xffcf6e : 0x9fe8ff);
      this.boltLight.intensity = lead.arc.empowered ? 16 : 9;
    } else {
      this.boltLight.intensity = 0;
    }
  }

  private recycle({ arc, view }: ActiveArc): void {
    view.group.removeFromParent();
    this.pool[arc.empowered ? 1 : 0].push(view);
  }

  reset(): void {
    for (const entry of this.active) this.recycle(entry);
    this.active.length = 0;
    this.boltLight.intensity = 0;
    this.shotIndex = 0;
  }

  dispose(): void {
    for (const views of this.pool) {
      for (const view of views) view.dispose();
      views.length = 0;
    }
    for (const entry of this.active) entry.view.dispose();
    this.active.length = 0;
    this.scene.remove(this.boltLight);
  }
}
