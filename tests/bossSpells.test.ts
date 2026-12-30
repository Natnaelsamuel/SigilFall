import { Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { createPlayerState } from '../src/core/movement';
import { createDummies } from '../src/enemies/dummy';
import { SpellSystem } from '../src/magic/spellSystem';

function setup(x: number, z: number) {
  const player = createPlayerState();
  const noop = () => {};
  const combos: string[] = [];
  const system = new SpellSystem(new Scene(), createDummies(), {
    impact: noop, combo: name => combos.push(name), rumble: noop, status: noop,
  }, 1);
  const boss = {
    x, z, alive: true, awakened: true, radius: 2.1, hp: 800, brokenBy: '',
    breakShieldByCombo(name: string) { this.brokenBy = name; },
    takeDamage(amount: number) {
      if (!this.brokenBy) return 0;
      this.hp -= amount;
      return amount;
    },
  };
  system.setBoss(boss);
  const advance = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) system.update(0.05, i / 20, player);
  };
  return { boss, system, player, combos, advance };
}

describe('Hollow Magus combo impacts', () => {
  it('does not wake a dormant boss even if a Supernova reaches it', () => {
    const { system, boss, player, advance } = setup(0, -11.5);
    boss.awakened = false;
    system.cast('singularity', 0, 0, player);
    system.cast('starfall', 0, 0, player);
    advance(2);
    expect(boss.brokenBy).toBe('');
    expect(boss.hp).toBe(800);
    system.dispose();
  });

  it('does not break the shield for an announced combo outside the hit area', () => {
    const { system, boss, player, combos, advance } = setup(0, -11.5);
    system.cast('timeFracture', 0, 8, player);
    system.cast('starfall', 0, 8, player);
    expect(combos).toContain('STASIS STAR');
    advance(5);
    expect(boss.brokenBy).toBe('');
    expect(boss.hp).toBe(800);
    system.dispose();
  });

  it('waits until a held meteor actually hits and includes its damage', () => {
    const { system, boss, player, advance } = setup(0, -11.5);
    system.cast('timeFracture', 0, -11, player);
    system.cast('starfall', 0, -11, player);
    advance(3.6);
    expect(boss.brokenBy).toBe('');
    advance(1);
    expect(boss.brokenBy).toBe('STASIS STAR');
    expect(boss.hp).toBe(560);
    system.dispose();
  });

  it('counts the Supernova burst and the doubled Singular Slam burst', () => {
    for (const spell of ['starfall', 'titanHand'] as const) {
      const { system, boss, player, advance } = setup(0, -6);
      system.cast('singularity', 0, 0, player);
      system.cast(spell, 0, -6.2, player);
      advance(3.5);
      expect(boss.brokenBy).toBe(spell === 'starfall' ? 'SUPERNOVA' : 'SINGULAR SLAM');
      expect(boss.hp).toBe(spell === 'starfall' ? 680 : 690);
      system.dispose();
    }
  });

  it('requires Chain Tempest to cross the boss', () => {
    for (const x of [0, 12]) {
      const { system, boss, player, advance } = setup(x, -8);
      system.cast('skybreak', 0, -6.2, player);
      advance(1.5);
      system.cast('stormstep', 0, -11, player);
      advance(1);
      expect(boss.brokenBy).toBe(x === 0 ? 'CHAIN TEMPEST' : '');
      expect(boss.hp).toBe(x === 0 ? 765 : 800);
      system.dispose();
    }
  });

  it('replays a recycled effect at the new target with a fresh impact callback', () => {
    const { system, player, advance } = setup(0, -11.5);
    const impacts: number[] = [];
    system.feedback.impact = (_s, x) => impacts.push(x);
    system.cast('starfall', 5, 0, player);
    const handle = system.casts[0].handle;
    advance(11);
    system.cast('starfall', -5, 0, player);
    expect(system.casts[0].handle).toBe(handle);
    advance(2);
    expect(impacts).toEqual([5, -5]);
    system.dispose();
  });
});
