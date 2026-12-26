import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import type { EnemyKind } from '../src/enemies/enemy';
import { expandWave, WaveManager, waveSpawnPoint, type WaveEvents } from '../src/enemies/waves';

function createHarness() {
  const manager = new WaveManager();
  const banners: Array<{ wave: number; total: number; count: number }> = [];
  const cleared: Array<{ wave: number; total: number }> = [];
  const spawned: EnemyKind[] = [];
  const alive: boolean[] = [];
  let completed = 0;
  const events: WaveEvents = {
    onBanner: (wave, total, count) => banners.push({ wave, total, count }),
    onSpawn: (kind) => {
      spawned.push(kind);
      alive.push(true);
    },
    onCleared: (wave, total) => cleared.push({ wave, total }),
    onComplete: () => {
      completed++;
    },
  };
  const countAlive = (): number => alive.filter(Boolean).length;
  return { manager, events, banners, cleared, spawned, alive, countAlive, completed: () => completed };
}

function advanceToFighting(harness: ReturnType<typeof createHarness>): void {
  let guard = 0;
  while (harness.manager.phase !== 'fighting' && guard++ < 500) {
    harness.manager.update(0.05, harness.countAlive, harness.events);
  }
  expect(harness.manager.phase).toBe('fighting');
}

describe('wave definitions', () => {
  it('matches the spec counts for waves 1-5', () => {
    const waves = CONFIG.enemies.waves;
    expect(waves).toHaveLength(5);
    expect(waves.map((wave) => expandWave(wave).length)).toEqual([5, 8, 5, 12, 11]);
    expect(expandWave(waves[0]).filter((kind) => kind === 'husk')).toHaveLength(5);
    expect(expandWave(waves[1]).filter((kind) => kind === 'spitter')).toHaveLength(2);
    expect(expandWave(waves[2]).filter((kind) => kind === 'brute')).toHaveLength(1);
    expect(expandWave(waves[4]).filter((kind) => kind === 'brute')).toHaveLength(2);
  });

  it('places spawn points inside the playable arena', () => {
    for (let seed = 0; seed < 40; seed++) {
      const point = waveSpawnPoint(seed);
      const dist = Math.hypot(point.x, point.z);
      expect(dist).toBeGreaterThan(0);
      expect(dist).toBeLessThanOrEqual(CONFIG.arena.playRadius);
    }
  });
});

describe('WaveManager', () => {
  it('runs waves 1-5 in order, waits for every enemy to die and then completes', () => {
    const harness = createHarness();
    harness.manager.start(harness.events);
    expect(harness.manager.wave).toBe(1);
    expect(harness.manager.phase).toBe('banner');
    expect(harness.banners).toEqual([{ wave: 1, total: 5, count: 5 }]);

    const waveSizes = [5, 8, 5, 12, 11];
    for (let index = 0; index < waveSizes.length; index++) {
      advanceToFighting(harness);
      const expectedTotal = waveSizes.slice(0, index + 1).reduce((sum, size) => sum + size, 0);
      expect(harness.spawned).toHaveLength(expectedTotal);
      expect(harness.manager.remaining).toBe(waveSizes[index]);

      // Wave does not clear while an enemy is still alive.
      harness.manager.update(0.05, harness.countAlive, harness.events);
      expect(harness.cleared).toHaveLength(index);

      for (let i = 0; i < harness.alive.length; i++) harness.alive[i] = false;
      harness.manager.update(0.05, harness.countAlive, harness.events);
      expect(harness.cleared[index]).toEqual({ wave: index + 1, total: 5 });

      if (index < waveSizes.length - 1) {
        expect(harness.manager.phase).toBe('cleared');
        let guard = 0;
        while (harness.manager.wave === index + 1 && guard++ < 200) {
          harness.manager.update(0.05, harness.countAlive, harness.events);
        }
        expect(harness.manager.wave).toBe(index + 2);
      }
    }

    expect(harness.manager.phase).toBe('complete');
    expect(harness.completed()).toBe(1);
    expect(harness.banners.map((entry) => entry.wave)).toEqual([1, 2, 3, 4, 5]);

    const spawnedBefore = harness.spawned.length;
    for (let i = 0; i < 100; i++) harness.manager.update(0.05, harness.countAlive, harness.events);
    expect(harness.spawned.length).toBe(spawnedBefore);
    expect(harness.completed()).toBe(1);
  });

  it('reports remaining enemies while spawning and resets back to idle', () => {
    const harness = createHarness();
    harness.manager.start(harness.events);
    harness.manager.update(CONFIG.enemies.wave.bannerDuration + 0.01, harness.countAlive, harness.events);
    harness.manager.update(0.01, harness.countAlive, harness.events);
    expect(harness.spawned.length).toBeGreaterThanOrEqual(1);
    expect(harness.manager.remaining).toBe(5);

    harness.manager.reset();
    expect(harness.manager.wave).toBe(0);
    expect(harness.manager.phase).toBe('idle');
    expect(harness.manager.remaining).toBe(0);

    harness.manager.start(harness.events);
    expect(harness.manager.wave).toBe(1);
    expect(harness.manager.phase).toBe('banner');
    expect(harness.banners.at(-1)).toEqual({ wave: 1, total: 5, count: 5 });
  });
});
