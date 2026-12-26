import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { createPlayerState, type PlayerState } from '../src/core/movement';
import { updateEnemies, type EnemyShotSpawn } from '../src/enemies/ai';
import {
  adjustEnemyDamage,
  createEnemy,
  damageEnemy,
  type EnemyState,
} from '../src/enemies/enemy';
import { SpellSystem, type SpellFeedback } from '../src/magic/spellSystem';

function runSpells(system: SpellSystem, player: PlayerState, seconds: number, dt = 0.05): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) system.update(dt, i * dt, player);
}

function setupSpells(enemies: EnemyState[]) {
  const feedback: SpellFeedback = {
    impact: () => {},
    rumble: () => {},
    combo: () => {},
    status: () => {},
  };
  const scene = new THREE.Scene();
  return new SpellSystem(scene, enemies, feedback, 1);
}

describe('enemy archetypes', () => {
  it('creates Husk, Spitter and Brute with spec health, speed and scale', () => {
    const husk = createEnemy('husk', 1, 0, -5);
    expect(husk.hp).toBe(40);
    expect(husk.maxHp).toBe(40);
    expect(husk.speed).toBeGreaterThan(CONFIG.enemies.spitter.speed);
    expect(husk.scale).toBe(0.85);

    const spitter = createEnemy('spitter', 2, 0, -10);
    expect(spitter.hp).toBe(30);
    expect(spitter.scale).toBe(0.95);

    const brute = createEnemy('brute', 3, 0, -12);
    expect(brute.hp).toBe(150);
    expect(brute.speed).toBeLessThan(CONFIG.enemies.husk.speed);
    expect(brute.scale).toBe(1.38);
    expect(brute.radius).toBeGreaterThan(husk.radius);
  });
});

describe('enemy damage rules', () => {
  it('gives Husks and Spitters full damage', () => {
    const husk = createEnemy('husk', 1, 0, 0);
    const spitter = createEnemy('spitter', 2, 0, 0);
    expect(damageEnemy(husk, 10, 0, 1, 0xffffff)).toBe(10);
    expect(husk.hp).toBe(30);
    expect(damageEnemy(spitter, 10, 0, 1, 0xffffff)).toBe(10);
    expect(spitter.hp).toBe(20);
  });

  it('halves damage on Brutes unless lifted, grabbed or time-frozen', () => {
    const brute = createEnemy('brute', 1, 0, 0);
    expect(adjustEnemyDamage(brute, 40, { lifted: false, grabbed: false, timeFrozen: false })).toBe(20);
    expect(adjustEnemyDamage(brute, 40, { lifted: true, grabbed: false, timeFrozen: false })).toBe(40);
    expect(adjustEnemyDamage(brute, 40, { lifted: false, grabbed: true, timeFrozen: false })).toBe(40);
    expect(adjustEnemyDamage(brute, 40, { lifted: false, grabbed: false, timeFrozen: true })).toBe(40);

    expect(damageEnemy(brute, 40, 0, 1)).toBe(20);
    expect(brute.hp).toBe(130);
    expect(damageEnemy(brute, 40, 0, 1, 0xffffff, { lifted: true, grabbed: false, timeFrozen: false })).toBe(40);
    expect(brute.hp).toBe(90);
  });

  it('marks dead enemies with a death timer and ignores further damage', () => {
    const husk = createEnemy('husk', 1, 0, 0);
    expect(damageEnemy(husk, 100, 0, 1)).toBe(40);
    expect(husk.alive).toBe(false);
    expect(husk.deadTimer).toBe(CONFIG.enemies.deathDuration);
    expect(damageEnemy(husk, 10, 0, 1)).toBe(0);
  });
});

describe('enemy AI', () => {
  it('Husk chases, telegraphs its swipe and hits for 10 after windup', () => {
    const husk = createEnemy('husk', 1, 0, -6);
    const player = { x: 0, z: 0 };
    let hits = 0;
    let damage = 0;
    const callbacks = {
      onPlayerHit: (amount: number) => {
        hits++;
        damage = amount;
      },
      onSpitterShot: () => {},
    };
    const startDist = Math.hypot(husk.x - player.x, husk.z - player.z);
    for (let i = 0; i < 20; i++) updateEnemies([husk], player.x, player.z, 0.05, callbacks);
    expect(Math.hypot(husk.x - player.x, husk.z - player.z)).toBeLessThan(startDist);
    expect(hits).toBe(0);

    const close = createEnemy('husk', 2, 0, -1.5);
    updateEnemies([close], 0, 0, 0.016, callbacks);
    expect(close.attackPhase).toBe('windup');
    for (let i = 0; i < 9; i++) updateEnemies([close], 0, 0, 0.05, callbacks);
    expect(hits).toBe(0);
    updateEnemies([close], 0, 0, 0.1, callbacks);
    expect(hits).toBe(1);
    expect(damage).toBe(CONFIG.enemies.husk.meleeDamage);
  });

  it('Husk swipe misses if the player dodges out of range during the telegraph', () => {
    const husk = createEnemy('husk', 1, 0, -1.5);
    let hits = 0;
    const callbacks = {
      onPlayerHit: () => {
        hits++;
      },
      onSpitterShot: () => {},
    };
    updateEnemies([husk], 0, 0, 0.016, callbacks);
    expect(husk.attackPhase).toBe('windup');
    for (let i = 0; i < 12; i++) updateEnemies([husk], 0, 8, 0.05, callbacks);
    expect(hits).toBe(0);
    expect(husk.attackPhase).toBe('recover');
  });

  it('Spitter keeps about 10 m away and fires slow orbs with a windup', () => {
    const shots: EnemyShotSpawn[] = [];
    const callbacks = { onPlayerHit: () => {}, onSpitterShot: (shot: EnemyShotSpawn) => shots.push(shot) };

    const far = createEnemy('spitter', 1, 0, -15);
    const farStart = Math.hypot(far.x, far.z);
    updateEnemies([far], 0, 0, 1, callbacks);
    expect(Math.hypot(far.x, far.z)).toBeLessThan(farStart);

    const near = createEnemy('spitter', 2, 0, -3);
    updateEnemies([near], 0, 0, 0.5, callbacks);
    expect(Math.hypot(near.x, near.z)).toBeGreaterThan(3);

    const shooter = createEnemy('spitter', 3, 0, -10);
    updateEnemies([shooter], 0, 0, 0.016, callbacks);
    expect(shooter.attackPhase).toBe('windup');
    expect(shots).toHaveLength(0);
    for (let i = 0; i < 12; i++) updateEnemies([shooter], 0, 0, 0.05, callbacks);
    expect(shots).toHaveLength(0);
    updateEnemies([shooter], 0, 0, 0.1, callbacks);
    expect(shots).toHaveLength(1);
    expect(shots[0].damage).toBe(CONFIG.enemies.spitter.projectileDamage);
    expect(shots[0].speed).toBe(CONFIG.enemies.spitter.projectileSpeed);
    expect(shots[0].speed).toBeLessThan(CONFIG.player.maxSpeed);
  });

  it('Brute telegraphs a slow 25-damage slam and pauses when disabled or lifted', () => {
    const brute = createEnemy('brute', 1, 0, -2.5);
    let hits = 0;
    let damage = 0;
    const callbacks = {
      onPlayerHit: (amount: number) => {
        hits++;
        damage = amount;
      },
      onSpitterShot: () => {},
    };
    updateEnemies([brute], 0, 0, 0.016, callbacks);
    expect(brute.attackPhase).toBe('windup');
    for (let i = 0; i < 18; i++) updateEnemies([brute], 0, 0, 0.05, callbacks);
    expect(hits).toBe(0);
    for (let i = 0; i < 3; i++) updateEnemies([brute], 0, 0, 0.05, callbacks);
    expect(hits).toBe(1);
    expect(damage).toBe(CONFIG.enemies.brute.slamDamage);

    const frozen = createEnemy('brute', 2, 0, -6);
    for (let i = 0; i < 10; i++) updateEnemies([frozen], 0, 0, 0.1, callbacks, new Set([frozen.id]));
    expect(frozen.z).toBeCloseTo(-6);
    expect(frozen.attackPhase).toBe('none');

    const lifted = createEnemy('brute', 3, 0, -6);
    lifted.liftY = 1.5;
    for (let i = 0; i < 10; i++) updateEnemies([lifted], 0, 0, 0.1, callbacks);
    expect(lifted.z).toBeCloseTo(-6);
  });
});

describe('SpellSystem brute rules', () => {
  it('applies 50% damage to Brutes from spells unless lifted, grabbed or frozen', () => {
    const brute = createEnemy('brute', 1, 0, -6);
    const system = setupSpells([brute]);
    const player = createPlayerState();

    system.cast('starfall', 0, -6, player);
    runSpells(system, player, 1.7);
    expect(brute.hp).toBe(110);
    system.dispose();
  });

  it('deals full Titan Hand grab damage and Skybreak slam damage to a Brute', () => {
    const titanBrute = createEnemy('brute', 1, 0, -6);
    const titan = setupSpells([titanBrute]);
    const player = createPlayerState();
    titan.cast('titanHand', 0, -6, player);
    expect(titan.isGrabbed(titanBrute)).toBe(true);
    runSpells(titan, player, 2.4);
    expect(titanBrute.hp).toBe(80);
    titan.dispose();

    const skyBrute = createEnemy('brute', 2, 0, -6);
    const sky = setupSpells([skyBrute]);
    sky.cast('skybreak', 0, -6, player);
    runSpells(sky, player, 3.1);
    expect(skyBrute.hp).toBe(105);
    sky.dispose();
  });

  it('stores full damage on a time-frozen Brute and doubles it on shatter', () => {
    const brute = createEnemy('brute', 1, 0, -6);
    const system = setupSpells([brute]);
    const player = createPlayerState();
    system.cast('timeFracture', 0, -6, player);
    runSpells(system, player, 1.0);
    expect(system.isFrozen(brute)).toBe(true);
    expect(system.dealDamage(brute, 30, 0, 0, 0xffffff)).toBe(0);
    expect(brute.hp).toBe(150);
    runSpells(system, player, 2.7);
    expect(brute.hp).toBe(90);
    system.dispose();
  });
});
