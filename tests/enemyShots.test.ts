import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { EnemyShotPool, type ShotEvents, type ShotPullZone } from '../src/enemies/enemyShots';

function makeEvents() {
  const hits: number[] = [];
  let absorbed = 0;
  const events: ShotEvents = {
    onPlayerHit: (damage) => hits.push(damage),
    onAbsorbed: () => {
      absorbed++;
    },
  };
  return { events, hits, absorbed: () => absorbed };
}

describe('Spitter projectile pool', () => {
  it('moves slowly and deals 12 damage when it reaches the player', () => {
    const pool = new EnemyShotPool();
    const { events, hits } = makeEvents();
    const shot = pool.spawn(0, -2, 0, 1, CONFIG.enemies.spitter.projectileDamage, 1);
    expect(shot).not.toBeNull();
    expect(shot?.speed).toBe(CONFIG.enemies.spitter.projectileSpeed);
    expect(shot?.speed).toBeLessThan(CONFIG.player.maxSpeed);

    pool.update(0.05, { playerX: 0, playerZ: 0, playerRadius: CONFIG.player.hitRadius, pullZones: [] }, events);
    expect(shot?.active).toBe(true);
    expect(shot?.z).toBeGreaterThan(-2);
    expect(shot?.z).toBeLessThan(-1);
    expect(hits).toHaveLength(0);

    for (let i = 0; i < 20 && shot?.active; i++) {
      pool.update(0.05, { playerX: 0, playerZ: 0, playerRadius: CONFIG.player.hitRadius, pullZones: [] }, events);
    }
    expect(shot?.active).toBe(false);
    expect(hits).toEqual([CONFIG.enemies.spitter.projectileDamage]);
  });

  it('expires after its lifetime and recycles inactive slots', () => {
    const pool = new EnemyShotPool(1);
    const { events } = makeEvents();
    const world = { playerX: 50, playerZ: 50, playerRadius: 0.55, pullZones: [] };
    expect(pool.spawn(0, -10, 0, -1, 12)).not.toBeNull();
    expect(pool.spawn(0, -10, 0, -1, 12)).toBeNull();

    pool.update(CONFIG.enemies.spitter.projectileLifetime + 0.1, world, events);
    expect(pool.shots[0].active).toBe(false);
    expect(pool.spawn(0, -10, 0, -1, 12)).not.toBeNull();
  });

  it('is pulled toward and absorbed by an active Singularity', () => {
    const pool = new EnemyShotPool();
    const { events, hits, absorbed } = makeEvents();
    const shot = pool.spawn(0, -5, 0, -1, 12);
    expect(shot).not.toBeNull();
    const zone: ShotPullZone = {
      x: 0,
      z: 0,
      radius: CONFIG.magic.singularity.pullRadius,
      absorbRadius: CONFIG.magic.singularity.shotAbsorbRadius,
      pullSpeed: CONFIG.magic.singularity.shotPullSpeed,
    };
    const world = { playerX: 0, playerZ: 0, playerRadius: CONFIG.player.hitRadius, pullZones: [zone] };
    let startZ = shot?.z ?? 0;
    pool.update(0.05, world, events);
    expect(shot?.active).toBe(true);
    expect(shot?.z).toBeGreaterThan(startZ);

    for (let i = 0; i < 200 && shot?.active; i++) pool.update(0.05, world, events);
    expect(shot?.active).toBe(false);
    expect(absorbed()).toBe(1);
    expect(hits).toHaveLength(0);
  });
});
