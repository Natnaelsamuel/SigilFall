import { CONFIG } from '../config';
import type { EnemyKind } from './enemy';

export interface WaveDefinition {
  husks: number;
  spitters: number;
  brutes: number;
}

export type WavePhase = 'idle' | 'banner' | 'spawning' | 'fighting' | 'cleared' | 'complete';

export interface WaveEvents {
  onBanner(wave: number, totalWaves: number, enemyCount: number): void;
  onSpawn(kind: EnemyKind): void;
  onCleared(wave: number, totalWaves: number): void;
  onComplete(): void;
}

export interface WaveSnapshot {
  wave: number;
  totalWaves: number;
  phase: WavePhase;
  enemyCount: number;
  remaining: number;
}

export function expandWave(definition: WaveDefinition): EnemyKind[] {
  const queue: EnemyKind[] = [];
  for (let i = 0; i < definition.husks; i++) queue.push('husk');
  for (let i = 0; i < definition.spitters; i++) queue.push('spitter');
  for (let i = 0; i < definition.brutes; i++) queue.push('brute');
  return queue;
}

export function waveSpawnPoint(seed: number): { x: number; z: number } {
  const angle = -Math.PI / 2 + seed * CONFIG.enemies.wave.spawnSpread;
  const jitter = 0.88 + 0.12 * (((seed * 37) % 11) / 10);
  const radius = CONFIG.enemies.spawnRadius * jitter;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
}

export class WaveManager {
  wave = 0;
  phase: WavePhase = 'idle';
  private timer = 0;
  private queue: EnemyKind[] = [];
  private spawnTimer = 0;
  private totalEnemies = 0;
  private aliveEnemies = 0;

  get totalWaves(): number {
    return CONFIG.enemies.waves.length;
  }

  get remaining(): number {
    return this.queue.length + Math.max(0, this.aliveEnemies);
  }

  get enemyCount(): number {
    return this.totalEnemies;
  }

  start(events: WaveEvents): void {
    this.reset();
    this.beginWave(1, events);
  }

  reset(): void {
    this.wave = 0;
    this.phase = 'idle';
    this.timer = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.totalEnemies = 0;
    this.aliveEnemies = 0;
  }

  snapshot(): WaveSnapshot {
    return {
      wave: Math.max(1, this.wave),
      totalWaves: this.totalWaves,
      phase: this.phase,
      enemyCount: this.totalEnemies,
      remaining: this.wave === 0 ? 0 : this.remaining,
    };
  }

  update(dt: number, getAlive: () => number, events: WaveEvents): void {
    const step = Math.max(0, dt);
    this.aliveEnemies = Math.max(0, getAlive());

    switch (this.phase) {
      case 'banner':
        this.timer -= step;
        if (this.timer <= 0) {
          this.phase = 'spawning';
          this.spawnTimer = 0;
        }
        break;
      case 'spawning':
        this.spawnTimer -= step;
        while (this.queue.length > 0 && this.spawnTimer <= 0) {
          const kind = this.queue.shift();
          if (kind) events.onSpawn(kind);
          this.spawnTimer += CONFIG.enemies.wave.spawnInterval;
        }
        this.aliveEnemies = Math.max(0, getAlive());
        if (this.queue.length === 0) this.phase = 'fighting';
        break;
      case 'fighting':
        if (this.queue.length === 0 && getAlive() <= 0) {
          events.onCleared(this.wave, this.totalWaves);
          if (this.wave >= this.totalWaves) {
            this.phase = 'complete';
            events.onComplete();
          } else {
            this.phase = 'cleared';
            this.timer = CONFIG.enemies.wave.intermission;
          }
        }
        break;
      case 'cleared':
        this.timer -= step;
        if (this.timer <= 0) this.beginWave(this.wave + 1, events);
        break;
      case 'idle':
      case 'complete':
        break;
    }

    this.aliveEnemies = Math.max(0, getAlive());
  }

  private beginWave(wave: number, events: WaveEvents): void {
    this.wave = wave;
    this.queue = expandWave(CONFIG.enemies.waves[wave - 1]);
    this.totalEnemies = this.queue.length;
    this.aliveEnemies = 0;
    this.phase = 'banner';
    this.timer = CONFIG.enemies.wave.bannerDuration;
    this.spawnTimer = 0;
    events.onBanner(wave, this.totalWaves, this.totalEnemies);
  }
}
