import * as THREE from 'three';
import { CONFIG } from '../config';
import type { PlayerState } from '../core/movement';
import { updateEnemies } from './ai';
import { createEnemy, type EnemyKind, type EnemyState } from './enemy';
import { EnemyShotPool, type ShotPullZone } from './enemyShots';
import { EnemyShotView } from './enemyShotView';
import { createEnemyView, type EnemyView } from './enemyView';
import { loadHarvestmanAsset } from './glbDummy';
import { WaveManager, waveSpawnPoint, type WaveEvents, type WaveSnapshot } from './waves';

export interface CombatStatusProvider {
  isFrozen(enemy: EnemyState): boolean;
  isGrabbed(enemy: EnemyState): boolean;
  pullZones(): readonly ShotPullZone[];
}

export interface CombatCallbacks {
  onPlayerHit(damage: number, sourceX: number, sourceZ: number): void;
  onWaveStarted(wave: number, totalWaves: number, enemyCount: number): void;
  onWaveCleared(wave: number, totalWaves: number): void;
  onAllWavesCleared(): void;
  onShotAbsorbed(x: number, z: number): void;
  onEnemyHit?(kind: EnemyKind, x: number, z: number): void;
  onEnemyDeath?(kind: EnemyKind, x: number, z: number): void;
  onSpitterShot?(x: number, z: number): void;
}

export class CombatField {
  readonly enemies: EnemyState[] = [];
  readonly waves = new WaveManager();
  private readonly shots = new EnemyShotPool();
  private readonly shotView: EnemyShotView;
  private readonly views = new Map<number, EnemyView>();
  private readonly lastHp = new Map<number, number>();
  private readonly waveEvents: WaveEvents;
  private nextId = 1;
  private spawnIndex = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly callbacks: CombatCallbacks,
    private readonly status: CombatStatusProvider,
  ) {
    this.shotView = new EnemyShotView(scene);
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      loadHarvestmanAsset().catch(() => undefined);
    }
    this.waveEvents = {
      onBanner: (wave, totalWaves, enemyCount) =>
        this.callbacks.onWaveStarted(wave, totalWaves, enemyCount),
      onSpawn: (kind) => this.spawnEnemy(kind),
      onCleared: (wave, totalWaves) => this.callbacks.onWaveCleared(wave, totalWaves),
      onComplete: () => this.callbacks.onAllWavesCleared(),
    };
  }

  get waveNumber(): number {
    return Math.max(1, this.waves.wave);
  }

  get totalWaves(): number {
    return this.waves.totalWaves;
  }

  snapshot(): WaveSnapshot {
    return this.waves.snapshot();
  }

  begin(): void {
    this.waves.start(this.waveEvents);
  }

  reset(): void {
    for (const view of this.views.values()) {
      this.scene.remove(view.group);
      view.dispose();
    }
    this.views.clear();
    this.lastHp.clear();
    this.enemies.length = 0;
    this.shots.reset();
    this.shotView.reset();
    this.waves.reset();
    this.nextId = 1;
    this.spawnIndex = 0;
  }

  dispose(): void {
    this.reset();
    this.shotView.dispose();
  }

  update(
    dt: number,
    elapsed: number,
    player: PlayerState,
    camera: THREE.Camera,
    showBars = true,
  ): void {
    const step = Math.max(0, dt);
    this.waves.update(step, () => this.countAlive(), this.waveEvents);

    const disabled = new Set<number>();
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (enemy.grabbed || this.status.isFrozen(enemy) || this.status.isGrabbed(enemy)) {
        disabled.add(enemy.id);
      }
    }

    updateEnemies(
      this.enemies,
      player.x,
      player.z,
      step,
      {
        onPlayerHit: (damage, source) => this.callbacks.onPlayerHit(damage, source.x, source.z),
        onSpitterShot: (shot) => {
          this.shots.spawn(shot.x, shot.z, shot.dirX, shot.dirZ, shot.damage, shot.sourceId);
          this.callbacks.onSpitterShot?.(shot.x, shot.z);
        },
      },
      disabled,
    );

    this.shots.update(
      step,
      {
        playerX: player.x,
        playerZ: player.z,
        playerRadius: CONFIG.player.hitRadius,
        pullZones: this.status.pullZones(),
      },
      {
        onPlayerHit: (damage, shot) => this.callbacks.onPlayerHit(damage, shot.x, shot.z),
        onAbsorbed: (shot) => this.callbacks.onShotAbsorbed(shot.x, shot.z),
      },
    );

    for (const enemy of this.enemies) {
      const previousHp = this.lastHp.get(enemy.id);
      if (previousHp !== undefined && enemy.hp < previousHp - 1e-4) {
        this.callbacks.onEnemyHit?.(enemy.kind, enemy.x, enemy.z);
        if (!enemy.alive) this.callbacks.onEnemyDeath?.(enemy.kind, enemy.x, enemy.z);
      }
      this.lastHp.set(enemy.id, enemy.hp);
      this.views.get(enemy.id)?.update(enemy, step, elapsed, camera, showBars);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.alive || enemy.deadTimer > 0) continue;
      const view = this.views.get(enemy.id);
      if (view) {
        this.scene.remove(view.group);
        view.dispose();
        this.views.delete(enemy.id);
      }
      this.lastHp.delete(enemy.id);
      this.enemies.splice(i, 1);
    }

    this.shotView.sync(this.shots.shots, elapsed);
  }

  /** Summons extra Husks near a target point (used by Hollow Magus Forbidden Passage). */
  summonHusks(count: number, x: number, z: number): void {
    const cap = 10;
    let alive = this.countAlive();
    for (let i = 0; i < count && alive < cap; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + this.spawnIndex * 0.7;
      const sx = x + Math.cos(a) * 2.2;
      const sz = z + Math.sin(a) * 2.2;
      const clampedR = CONFIG.arena.playRadius - 1.2;
      const d = Math.hypot(sx, sz);
      const px = d > clampedR ? (sx / d) * clampedR : sx;
      const pz = d > clampedR ? (sz / d) * clampedR : sz;
      const enemy = createEnemy('husk', this.nextId++, px, pz);
      this.enemies.push(enemy);
      this.lastHp.set(enemy.id, enemy.hp);
      const view = createEnemyView(enemy);
      this.views.set(enemy.id, view);
      this.scene.add(view.group);
      this.spawnIndex++;
      alive++;
    }
  }

  /** Clears enemy Spitter projectiles inside a radius (used by Aegis Pulse). */
  clearShotsInRadius(x: number, z: number, radius: number): number {
    let cleared = 0;
    const shots = this.shots.shots;
    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i];
      if (!shot.active) continue;
      if (Math.hypot(shot.x - x, shot.z - z) <= radius) {
        shot.active = false;
        this.callbacks.onShotAbsorbed(shot.x, shot.z);
        cleared++;
      }
    }
    return cleared;
  }

  private countAlive(): number {
    let count = 0;
    for (const enemy of this.enemies) if (enemy.alive) count++;
    return count;
  }

  private spawnEnemy(kind: EnemyKind): void {
    const point = waveSpawnPoint(this.spawnIndex++);
    const enemy = createEnemy(kind, this.nextId++, point.x, point.z);
    this.enemies.push(enemy);
    this.lastHp.set(enemy.id, enemy.hp);
    const view = createEnemyView(enemy);
    this.views.set(enemy.id, view);
    this.scene.add(view.group);
  }
}
