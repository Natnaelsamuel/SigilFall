import { CONFIG } from '../config';

export interface EnemyShot {
  active: boolean;
  x: number;
  z: number;
  y: number;
  dirX: number;
  dirZ: number;
  speed: number;
  damage: number;
  radius: number;
  age: number;
  lifetime: number;
  sourceId: number;
}

export interface ShotPullZone {
  x: number;
  z: number;
  radius: number;
  absorbRadius: number;
  pullSpeed: number;
}

export interface ShotWorld {
  playerX: number;
  playerZ: number;
  playerRadius: number;
  pullZones: readonly ShotPullZone[];
}

export interface ShotEvents {
  onPlayerHit(damage: number, shot: EnemyShot): void;
  onAbsorbed(shot: EnemyShot): void;
}

export class EnemyShotPool {
  readonly shots: EnemyShot[];

  constructor(capacity: number = CONFIG.enemies.spitter.projectileMaxActive) {
    this.shots = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      z: 0,
      y: CONFIG.enemies.spitter.projectileHeight,
      dirX: 0,
      dirZ: 1,
      speed: 0,
      damage: 0,
      radius: CONFIG.enemies.spitter.projectileRadius,
      age: 0,
      lifetime: 0,
      sourceId: 0,
    }));
  }

  spawn(x: number, z: number, dirX: number, dirZ: number, damage: number, sourceId = 0): EnemyShot | null {
    const slot = this.shots.find((shot) => !shot.active);
    if (!slot) return null;
    const cfg = CONFIG.enemies.spitter;
    const len = Math.hypot(dirX, dirZ) || 1;
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.y = cfg.projectileHeight;
    slot.dirX = dirX / len;
    slot.dirZ = dirZ / len;
    slot.speed = cfg.projectileSpeed;
    slot.damage = damage;
    slot.radius = cfg.projectileRadius;
    slot.age = 0;
    slot.lifetime = cfg.projectileLifetime;
    slot.sourceId = sourceId;
    return slot;
  }

  reset(): void {
    for (const shot of this.shots) shot.active = false;
  }

  update(dt: number, world: ShotWorld, events: ShotEvents): void {
    const step = Math.max(0, dt);
    if (step <= 0) return;

    for (const shot of this.shots) {
      if (!shot.active) continue;
      shot.age += step;
      if (shot.age >= shot.lifetime) {
        shot.active = false;
        continue;
      }

      let absorbed = false;
      for (const zone of world.pullZones) {
        const dx = zone.x - shot.x;
        const dz = zone.z - shot.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= zone.absorbRadius) {
          shot.active = false;
          events.onAbsorbed(shot);
          absorbed = true;
          break;
        }
        if (dist < zone.radius && dist > 1e-4 && zone.pullSpeed > 0) {
          const pull = Math.min(dist, zone.pullSpeed * step);
          shot.x += (dx / dist) * pull;
          shot.z += (dz / dist) * pull;
        }
      }
      if (absorbed) continue;

      shot.x += shot.dirX * shot.speed * step;
      shot.z += shot.dirZ * shot.speed * step;
      if (Math.hypot(shot.x, shot.z) > CONFIG.arena.playRadius + 2) {
        shot.active = false;
        continue;
      }

      const playerDist = Math.hypot(world.playerX - shot.x, world.playerZ - shot.z);
      if (playerDist <= shot.radius + world.playerRadius) {
        shot.active = false;
        events.onPlayerHit(shot.damage, shot);
      }
    }
  }
}
