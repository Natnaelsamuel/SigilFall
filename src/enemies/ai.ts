import { CONFIG } from '../config';
import type { EnemyKind, EnemyState } from './enemy';

export interface EnemyShotSpawn {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  damage: number;
  speed: number;
  sourceId: number;
}

export interface EnemyAICallbacks {
  onPlayerHit(damage: number, source: EnemyState): void;
  onSpitterShot(shot: EnemyShotSpawn): void;
}

export function updateEnemies(
  enemies: EnemyState[],
  playerX: number,
  playerZ: number,
  dt: number,
  callbacks: EnemyAICallbacks,
  disabledIds?: ReadonlySet<number>,
): void {
  const step = Math.max(0, dt);

  for (const enemy of enemies) {
    enemy.hitFlash = Math.max(0, enemy.hitFlash - step);
    if (!enemy.alive) {
      enemy.deadTimer = Math.max(0, enemy.deadTimer - step);
      enemy.moving = false;
      continue;
    }

    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - step);
    if (enemy.liftY > 0.08 || enemy.grabbed || disabledIds?.has(enemy.id)) {
      enemy.moving = false;
      continue;
    }

    const dx = playerX - enemy.x;
    const dz = playerZ - enemy.z;
    const dist = Math.hypot(dx, dz);
    const safeDist = dist > 1e-4 ? dist : 1e-4;
    const dirX = dx / safeDist;
    const dirZ = dz / safeDist;
    enemy.facing = Math.atan2(dirX, dirZ);

    if (enemy.attackPhase === 'windup') {
      enemy.attackTimer -= step;
      enemy.moving = false;
      if (enemy.attackTimer <= 0) {
        releaseAttack(enemy, playerX, playerZ, callbacks);
        enemy.attackPhase = 'recover';
        enemy.attackTimer = recoverFor(enemy.kind);
      }
      continue;
    }

    if (enemy.attackPhase === 'recover') {
      enemy.attackTimer -= step;
      enemy.moving = false;
      if (enemy.attackTimer <= 0) enemy.attackPhase = 'none';
      continue;
    }

    enemy.moving = false;
    switch (enemy.kind) {
      case 'husk': {
        const cfg = CONFIG.enemies.husk;
        if (dist <= cfg.meleeRange) {
          if (enemy.attackCooldown <= 0) {
            enemy.attackPhase = 'windup';
            enemy.attackTimer = cfg.meleeWindup;
          }
        } else {
          moveEnemy(enemy, dirX, dirZ, enemy.speed, step);
        }
        break;
      }
      case 'brute': {
        const cfg = CONFIG.enemies.brute;
        if (dist <= cfg.slamRange) {
          if (enemy.attackCooldown <= 0) {
            enemy.attackPhase = 'windup';
            enemy.attackTimer = cfg.slamWindup;
          }
        } else {
          moveEnemy(enemy, dirX, dirZ, enemy.speed, step);
        }
        break;
      }
      case 'spitter': {
        const cfg = CONFIG.enemies.spitter;
        const inner = cfg.preferredRange - cfg.rangeBand;
        const outer = cfg.preferredRange + cfg.rangeBand;
        if (dist > outer) {
          moveEnemy(enemy, dirX, dirZ, enemy.speed, step);
        } else if (dist < inner) {
          moveEnemy(enemy, -dirX, -dirZ, enemy.speed * 0.9, step);
        } else {
          const side = enemy.id % 2 === 0 ? 1 : -1;
          moveEnemy(enemy, -dirZ * side, dirX * side, enemy.speed * 0.45, step);
        }
        if (enemy.attackCooldown <= 0 && dist <= cfg.shootRange && dist > 1.5) {
          enemy.attackPhase = 'windup';
          enemy.attackTimer = cfg.shootWindup;
          enemy.moving = false;
        }
        break;
      }
    }
  }

  separateEnemies(enemies, step);
}

function recoverFor(kind: EnemyKind): number {
  if (kind === 'husk') return CONFIG.enemies.husk.meleeRecover;
  if (kind === 'spitter') return CONFIG.enemies.spitter.shootRecover;
  return CONFIG.enemies.brute.slamRecover;
}

function releaseAttack(
  enemy: EnemyState,
  playerX: number,
  playerZ: number,
  callbacks: EnemyAICallbacks,
): void {
  const dx = playerX - enemy.x;
  const dz = playerZ - enemy.z;
  const distance = Math.hypot(dx, dz);
  const dirX = distance > 1e-4 ? dx / distance : Math.sin(enemy.facing);
  const dirZ = distance > 1e-4 ? dz / distance : Math.cos(enemy.facing);

  if (enemy.kind === 'husk') {
    const cfg = CONFIG.enemies.husk;
    if (distance <= cfg.meleeRange * 1.25) callbacks.onPlayerHit(cfg.meleeDamage, enemy);
    enemy.attackCooldown = cfg.meleeCooldown;
  } else if (enemy.kind === 'brute') {
    const cfg = CONFIG.enemies.brute;
    if (distance <= cfg.slamRange * 1.15) callbacks.onPlayerHit(cfg.slamDamage, enemy);
    enemy.attackCooldown = cfg.slamCooldown;
  } else {
    const cfg = CONFIG.enemies.spitter;
    callbacks.onSpitterShot({
      x: enemy.x + dirX * 0.6,
      z: enemy.z + dirZ * 0.6,
      dirX,
      dirZ,
      damage: cfg.projectileDamage,
      speed: cfg.projectileSpeed,
      sourceId: enemy.id,
    });
    enemy.attackCooldown = cfg.shootInterval;
  }
}

function moveEnemy(enemy: EnemyState, dirX: number, dirZ: number, speed: number, step: number): void {
  if (step <= 0) return;
  enemy.x += dirX * speed * step;
  enemy.z += dirZ * speed * step;
  clampEnemy(enemy);
  enemy.moving = true;
}

function clampEnemy(enemy: EnemyState): void {
  const limit = CONFIG.arena.playRadius - enemy.radius * 0.25;
  const dist = Math.hypot(enemy.x, enemy.z);
  if (dist > limit && dist > 0) {
    enemy.x = (enemy.x / dist) * limit;
    enemy.z = (enemy.z / dist) * limit;
  }
}

function separateEnemies(enemies: EnemyState[], step: number): void {
  if (step <= 0) return;
  const k = Math.min(1, CONFIG.enemies.separationStrength * step);
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!a.alive || a.liftY > 0.08 || a.grabbed) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (!b.alive || b.liftY > 0.08 || b.grabbed) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minDist = (a.radius + b.radius) * 0.9;
      if (dist >= minDist) continue;
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      const push = (minDist - dist) * k * 0.5;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
      clampEnemy(a);
      clampEnemy(b);
    }
  }
}
