import { CONFIG } from '../config';
import { damageDummy, type DummyState } from './dummy';

export type EnemyKind = 'husk' | 'spitter' | 'brute';
export type EnemyAttackPhase = 'none' | 'windup' | 'recover';

export interface EnemyState extends DummyState {
  kind: EnemyKind;
  speed: number;
  scale: number;
  facing: number;
  moving: boolean;
  attackPhase: EnemyAttackPhase;
  attackTimer: number;
  attackCooldown: number;
  grabbed: boolean;
  deadTimer: number;
}

export interface EnemyVisualSpec {
  scale: number;
  radius: number;
  tint: number;
  aura: number;
  glow: number;
}

export function enemyVisual(kind: EnemyKind): EnemyVisualSpec {
  const source = kind === 'husk' ? CONFIG.enemies.husk : kind === 'spitter' ? CONFIG.enemies.spitter : CONFIG.enemies.brute;
  return {
    scale: source.scale,
    radius: source.radius,
    tint: source.tint,
    aura: source.aura,
    glow: source.glow,
  };
}

export function enemySpawnStats(kind: EnemyKind): { hp: number; speed: number; scale: number; radius: number } {
  const source = kind === 'husk' ? CONFIG.enemies.husk : kind === 'spitter' ? CONFIG.enemies.spitter : CONFIG.enemies.brute;
  return { hp: source.hp, speed: source.speed, scale: source.scale, radius: source.radius };
}

export function createEnemy(kind: EnemyKind, id: number, x: number, z: number): EnemyState {
  const stats = enemySpawnStats(kind);
  return {
    id,
    x,
    z,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    alive: true,
    respawnTimer: 0,
    hitFlash: 0,
    hitDirX: 0,
    hitDirZ: 0,
    hitTint: 0xffffff,
    liftY: 0,
    kind,
    speed: stats.speed,
    scale: stats.scale,
    facing: Math.atan2(-x, -z),
    moving: false,
    attackPhase: 'none',
    attackTimer: 0,
    attackCooldown: 0,
    grabbed: false,
    deadTimer: 0,
  };
}

export function enemyKindOf(enemy: DummyState): EnemyKind | null {
  const kind = (enemy as Partial<EnemyState>).kind;
  return kind === 'husk' || kind === 'spitter' || kind === 'brute' ? kind : null;
}

export interface DamageStatus {
  lifted: boolean;
  grabbed: boolean;
  timeFrozen: boolean;
}

export function adjustEnemyDamage(enemy: DummyState, amount: number, status: DamageStatus): number {
  if (amount <= 0) return 0;
  if (enemyKindOf(enemy) !== 'brute') return amount;
  if (status.lifted || status.grabbed || status.timeFrozen) return amount;
  return amount * CONFIG.enemies.brute.damageReduction;
}

export function damageEnemy(
  enemy: DummyState,
  amount: number,
  fromX: number,
  fromZ: number,
  tint = 0xffffff,
  status: DamageStatus = { lifted: false, grabbed: false, timeFrozen: false },
): number {
  const adjusted = adjustEnemyDamage(enemy, amount, status);
  const dealt = damageDummy(enemy, adjusted, fromX, fromZ, tint);
  if (dealt > 0 && !enemy.alive && enemyKindOf(enemy)) {
    (enemy as EnemyState).deadTimer = CONFIG.enemies.deathDuration;
  }
  return dealt;
}
