import * as THREE from 'three';
import { CONFIG } from '../config';
import { SIGILS, type ElementId } from '../magic/sigils';
import type { BoltProjectile, NovaCast, WallBarrier } from '../magic/spells';
import { createBoltVisual } from './boltFx';
import { disposeGroup, type FxVisual } from './fxUtils';
import { createImpactVisual } from './impactFx';
import { createNovaVisual } from './novaFx';
import { createWallVisual } from './wallFx';

export interface ImpactPoint {
  x: number;
  y: number;
  z: number;
}

interface LightSlot {
  light: THREE.PointLight;
  owner: number;
}

interface BoltEntry {
  element: ElementId;
  projectile: BoltProjectile;
  visual: FxVisual;
  light: LightSlot | null;
}

interface TimedEntry {
  visual: FxVisual;
  time: number;
  duration: number;
  light: LightSlot | null;
  lightBase: number;
  x: number;
  y: number;
  z: number;
}

interface WallEntry {
  id: number;
  visual: FxVisual;
  light: LightSlot | null;
  x: number;
  y: number;
  z: number;
}

const BOLT_LIGHT = 26;
const NOVA_LIGHT = 58;
const WALL_LIGHT = 30;
const IMPACT_LIGHT = 20;
let nextOwner = 1;

export class SpellFx {
  private readonly bolts = new Map<number, BoltEntry>();
  private readonly timed: TimedEntry[] = [];
  private readonly walls = new Map<number, WallEntry>();
  private readonly lightSlots: LightSlot[] = [];

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < CONFIG.fx.maxLights; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 18, 2);
      light.position.set(0, -100, 0);
      scene.add(light);
      this.lightSlots.push({ light, owner: 0 });
    }
  }

  private acquireLight(color: number, intensity: number): LightSlot | null {
    const slot = this.lightSlots.find((candidate) => candidate.owner === 0);
    if (!slot) return null;
    slot.owner = nextOwner++;
    slot.light.color.setHex(color);
    slot.light.intensity = intensity;
    return slot;
  }

  private releaseLight(slot: LightSlot | null): void {
    if (!slot) return;
    slot.owner = 0;
    slot.light.intensity = 0;
    slot.light.position.set(0, -100, 0);
  }

  addBolt(projectile: BoltProjectile): void {
    const visual = createBoltVisual(projectile.element);
    visual.group.position.set(projectile.x, projectile.y, projectile.z);
    visual.group.rotation.y = Math.atan2(projectile.dirX, projectile.dirZ);
    this.scene.add(visual.group);
    const light = this.acquireLight(SIGILS[projectile.element].color, BOLT_LIGHT);
    this.bolts.set(projectile.id, { element: projectile.element, projectile, visual, light });
  }

  endBolt(id: number, impact: ImpactPoint | null): void {
    const entry = this.bolts.get(id);
    if (!entry) return;
    this.scene.remove(entry.visual.group);
    disposeGroup(entry.visual.group);
    this.releaseLight(entry.light);
    this.bolts.delete(id);
    if (impact) this.spawnImpact(entry.element, impact.x, impact.y, impact.z);
  }

  spawnNova(nova: NovaCast): void {
    const visual = createNovaVisual(nova.element);
    visual.group.position.set(nova.x, 0, nova.z);
    this.scene.add(visual.group);
    const light = this.acquireLight(SIGILS[nova.element].color, NOVA_LIGHT);
    this.timed.push({
      visual,
      time: 0,
      duration: CONFIG.spells.nova.visualDuration,
      light,
      lightBase: NOVA_LIGHT,
      x: nova.x,
      y: 1.8,
      z: nova.z,
    });
  }

  addWall(wall: WallBarrier): void {
    const visual = createWallVisual(wall.element);
    visual.group.position.set(wall.x, 0, wall.z);
    visual.group.rotation.y = Math.atan2(wall.nx, wall.nz);
    this.scene.add(visual.group);
    const light = this.acquireLight(SIGILS[wall.element].color, WALL_LIGHT);
    this.walls.set(wall.id, {
      id: wall.id,
      visual,
      light,
      x: wall.x,
      y: 1.5,
      z: wall.z,
    });
  }

  removeWall(id: number): void {
    const entry = this.walls.get(id);
    if (!entry) return;
    this.scene.remove(entry.visual.group);
    disposeGroup(entry.visual.group);
    this.releaseLight(entry.light);
    this.walls.delete(id);
  }

  spawnImpact(element: ElementId, x: number, y: number, z: number, scale = 1): void {
    const visual = createImpactVisual(element, scale);
    visual.group.position.set(x, y, z);
    this.scene.add(visual.group);
    const light = this.acquireLight(SIGILS[element].color, IMPACT_LIGHT);
    this.timed.push({
      visual,
      time: 0,
      duration: CONFIG.fx.impactDuration,
      light,
      lightBase: IMPACT_LIGHT,
      x,
      y,
      z,
    });
  }

  update(dt: number, elapsed: number): void {
    const step = Math.max(0, dt);
    for (const entry of this.bolts.values()) {
      const { projectile, visual, light } = entry;
      visual.group.position.set(projectile.x, projectile.y, projectile.z);
      visual.update(step, elapsed);
      if (light) {
        light.light.position.set(projectile.x, projectile.y, projectile.z);
        light.light.intensity = BOLT_LIGHT * (0.85 + 0.15 * Math.sin(elapsed * 24));
      }
    }

    for (let i = this.timed.length - 1; i >= 0; i--) {
      const entry = this.timed[i];
      entry.time += step;
      entry.visual.update(step, elapsed);
      const remaining = Math.max(0, 1 - entry.time / entry.duration);
      if (entry.light) {
        entry.light.light.position.set(entry.x, entry.y, entry.z);
        entry.light.light.intensity = entry.lightBase * remaining * remaining;
      }
      if (entry.time >= entry.duration) {
        this.scene.remove(entry.visual.group);
        disposeGroup(entry.visual.group);
        this.releaseLight(entry.light);
        this.timed.splice(i, 1);
      }
    }

    for (const entry of this.walls.values()) {
      entry.visual.update(step, elapsed);
      if (entry.light) {
        entry.light.light.position.set(entry.x, entry.y, entry.z);
        const pulse = 0.82 + 0.18 * Math.sin(elapsed * 5 + entry.id * 1.7);
        entry.light.light.intensity = WALL_LIGHT * pulse;
      }
    }
  }
}
