import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createPlayerState, type PlayerState } from '../src/core/movement';
import { createDummies } from '../src/enemies/dummy';
import { SpellSystem, type SpellFeedback } from '../src/magic/spellSystem';

function setup() {
  const scene = new THREE.Scene();
  const dummies = createDummies();
  const combos: string[] = [];
  const statuses: string[] = [];
  let impacts = 0;
  const feedback: SpellFeedback = {
    impact: () => {
      impacts++;
    },
    rumble: () => {},
    combo: (name) => combos.push(name),
    status: (text) => statuses.push(text),
  };
  const system = new SpellSystem(scene, dummies, feedback, 1);
  const player = createPlayerState();
  return { dummies, combos, statuses, system, player, impacts: () => impacts };
}

function run(system: SpellSystem, player: PlayerState, seconds: number, dt = 0.05): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) system.update(dt, i * dt, player);
}

describe('SpellSystem integration', () => {
  it('fires Arc on click for 10 damage and enforces per-spell cooldowns', () => {
    const { dummies, system, player, statuses } = setup();
    system.fireArc(0, -6.2, player);
    run(system, player, 0.8, 0.02);
    expect(dummies[0].hp).toBe(190);

    expect(system.cast('starfall', 0, -6.2, player)).toBe(true);
    expect(system.cooldowns.starfall).toBe(10);
    expect(system.cast('starfall', 0, -6.2, player)).toBe(false);
    expect(system.cooldowns.starfall).toBe(10);
    expect(statuses.some((text) => text.includes('cooling'))).toBe(true);
    system.dispose();
  });

  it('deals 80 Starfall damage inside its radius', () => {
    const { dummies, combos, system, player } = setup();
    system.cast('starfall', 0, -6.2, player);
    run(system, player, 1.7);
    expect(dummies[0].hp).toBe(120);
    expect(dummies[1].hp).toBe(200);
    expect(combos).toEqual([]);
    system.dispose();
  });

  it('turns Starfall into a Singularity into an arena-wide Supernova', () => {
    const { dummies, combos, system, player } = setup();
    system.cast('singularity', 0, 0, player);
    system.cast('starfall', 0, -7.0, player);
    run(system, player, 1.7);
    expect(combos).toContain('SUPERNOVA');
    for (const dummy of dummies) expect(dummy.hp).toBe(80);
    system.dispose();
  });

  it('stores damage inside Time Fracture, doubles it on shatter and triples held Starfall', () => {
    const { dummies, system, player } = setup();
    for (const dummy of dummies) {
      dummy.hp = 1000;
      dummy.maxHp = 1000;
    }
    system.cast('timeFracture', 0, -6.2, player);
    run(system, player, 1.0);
    system.dealDamage(dummies[0], 30, 0, 0, 0xffffff);
    expect(dummies[0].hp).toBe(1000);
    run(system, player, 2.7);
    expect(dummies[0].hp).toBe(940);

    const second = setup();
    for (const dummy of second.dummies) {
      dummy.hp = 1000;
      dummy.maxHp = 1000;
    }
    second.system.cast('timeFracture', 0, -6.2, second.player);
    second.system.cast('starfall', 0, -6.2, second.player);
    expect(second.combos).toContain('STASIS STAR');
    run(second.system, second.player, 2.0);
    expect(second.dummies[0].hp).toBe(1000);
    run(second.system, second.player, 2.4);
    expect(second.dummies[0].hp).toBe(760);
    system.dispose();
    second.system.dispose();
  });

  it('chains Stormstep to every enemy lifted by Skybreak', () => {
    const { dummies, combos, system, player } = setup();
    system.cast('skybreak', 0, -6.2, player);
    run(system, player, 1.5);
    expect(dummies[0].liftY).toBeGreaterThan(1);
    system.cast('stormstep', 0, -6.2, player);
    expect(combos).toContain('CHAIN TEMPEST');
    run(system, player, 0.7);
    expect(dummies[0].hp).toBe(165);
    system.dispose();
  });

  it('doubles a Singularity burst when Titan Hand throws an enemy into it', () => {
    const { dummies, combos, system, player } = setup();
    system.cast('singularity', 0, 0, player);
    system.cast('titanHand', 0, -6.2, player);
    expect(combos).toContain('SINGULAR SLAM');
    run(system, player, 3.4);
    expect(dummies[0].hp).toBe(20);
    for (let i = 1; i < dummies.length; i++) expect(dummies[i].hp).toBe(45);
    system.dispose();
  });
});
