import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { FORMS, FORM_KEYS } from '../src/magic/forms';
import { armElement, armForm, armFormKey, createLoadout } from '../src/magic/loadout';
import {
  attemptCast,
  createBolt,
  createNova,
  createWall,
  novaHitsTarget,
  pointHitsTarget,
  pointInWall,
  regenMana,
  updateBolt,
  updateWall,
} from '../src/magic/spells';

describe('forms and mana', () => {
  it('matches the spec balance numbers', () => {
    expect(CONFIG.mana.max).toBe(100);
    expect(CONFIG.mana.regenPerSecond).toBe(15);
    expect(FORMS.bolt.manaCost).toBe(10);
    expect(FORMS.nova.manaCost).toBe(35);
    expect(FORMS.wall.manaCost).toBe(25);
    expect(CONFIG.spells.bolt.damage).toBe(20);
    expect(CONFIG.spells.nova.damage).toBe(30);
    expect(CONFIG.spells.nova.radius).toBe(6);
    expect(CONFIG.spells.wall.length).toBe(6);
    expect(CONFIG.spells.wall.duration).toBe(5);
  });

  it('arms forms with 1, 2 and 3', () => {
    const loadout = createLoadout();
    expect(loadout.form).toBe('bolt');
    expect(loadout.mana).toBe(100);
    expect(armFormKey(loadout, 'Digit2')).toBe('nova');
    expect(loadout.form).toBe('nova');
    expect(armFormKey(loadout, 'Digit3')).toBe('wall');
    expect(armFormKey(loadout, 'Digit1')).toBe('bolt');
    expect(armFormKey(loadout, 'KeyQ')).toBeNull();
    expect(armForm(loadout, 'nova')).toBe(true);
    expect(armForm(loadout, 'nova')).toBe(false);
    expect(FORM_KEYS.Digit3).toBe('wall');
  });

  it('refuses to cast without an element and costs nothing', () => {
    const loadout = createLoadout();
    const before = loadout.mana;
    const result = attemptCast(loadout);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('no-element');
    expect(loadout.mana).toBe(before);
  });

  it('spends the form mana cost and refuses when mana is short', () => {
    const loadout = createLoadout();
    armElement(loadout, 'fire');
    expect(attemptCast(loadout).ok).toBe(true);
    expect(loadout.mana).toBe(90);

    armForm(loadout, 'nova');
    expect(attemptCast(loadout).ok).toBe(true);
    expect(loadout.mana).toBe(55);

    armForm(loadout, 'wall');
    expect(attemptCast(loadout).ok).toBe(true);
    expect(loadout.mana).toBe(30);

    armForm(loadout, 'nova');
    const failed = attemptCast(loadout);
    expect(failed.ok).toBe(false);
    expect(failed.reason).toBe('no-mana');
    expect(loadout.mana).toBe(30);

    loadout.mana = 35;
    const exact = attemptCast(loadout);
    expect(exact.ok).toBe(true);
    expect(loadout.mana).toBe(0);
  });

  it('refills mana at 15 per second and clamps to 100', () => {
    const loadout = createLoadout();
    loadout.mana = 0;
    regenMana(loadout, 1);
    expect(loadout.mana).toBeCloseTo(15, 6);
    regenMana(loadout, -1);
    expect(loadout.mana).toBeCloseTo(15, 6);
    regenMana(loadout, 10);
    expect(loadout.mana).toBe(100);
  });
});

describe('bolt projectile', () => {
  it('spawns in front of the caster with the projectile stats', () => {
    const bolt = createBolt(1, 'fire', 0, 0, 0, -2);
    expect(bolt.element).toBe('fire');
    expect(bolt.x).toBeCloseTo(0);
    expect(bolt.z).toBeCloseTo(-CONFIG.spells.bolt.spawnOffset);
    expect(bolt.dirZ).toBeCloseTo(-1);
    expect(bolt.y).toBeCloseTo(CONFIG.spells.bolt.height);
    expect(bolt.damage).toBe(20);
    expect(bolt.alive).toBe(true);
  });

  it('travels fast, hits targets along the line and expires', () => {
    const bolt = createBolt(2, 'frost', 0, 0, 0, -1);
    const startZ = bolt.z;
    updateBolt(bolt, 0.1);
    expect(bolt.z).toBeCloseTo(startZ - CONFIG.spells.bolt.speed * 0.1, 5);
    expect(pointHitsTarget(bolt.x, bolt.z, bolt.radius, 0, bolt.z, 0.55)).toBe(true);
    expect(pointHitsTarget(bolt.x, bolt.z, bolt.radius, 4, bolt.z, 0.55)).toBe(false);

    updateBolt(bolt, CONFIG.spells.bolt.lifetime + 0.1);
    expect(bolt.alive).toBe(false);
    updateBolt(bolt, 1);
    expect(bolt.alive).toBe(false);
  });

  it('expires when it leaves the arena', () => {
    const bolt = createBolt(3, 'storm', 0, 0, 1, 0);
    bolt.age = 0;
    updateBolt(bolt, 2);
    expect(bolt.alive).toBe(false);
  });
});

describe('nova', () => {
  it('covers a 6 metre ring at 30 damage', () => {
    const nova = createNova('fire', 2, 3);
    expect(nova.damage).toBe(30);
    expect(nova.radius).toBe(6);
    expect(novaHitsTarget(nova, 2, 3 - 5.9, 0.55)).toBe(true);
    expect(novaHitsTarget(nova, 2, 3 - 6.7, 0.55)).toBe(false);
  });
});

describe('wall barrier', () => {
  it('places a 6 m barrier in front of the caster and blocks a band', () => {
    const wall = createWall(4, 'stone', 0, 0, 0, -1);
    expect(wall.nx).toBeCloseTo(0);
    expect(wall.nz).toBeCloseTo(-1);
    expect(wall.x).toBeCloseTo(0);
    expect(wall.z).toBeCloseTo(-CONFIG.spells.wall.distance);
    expect(wall.halfLength).toBe(3);
    expect(wall.thickness).toBeCloseTo(0.55);
    expect(wall.height).toBe(2.8);
    expect(wall.duration).toBe(5);

    expect(pointInWall(wall, 2.5, wall.z, 0)).toBe(true);
    expect(pointInWall(wall, 3.2, wall.z, 0)).toBe(false);
    expect(pointInWall(wall, 0, wall.z + 0.2, 0)).toBe(true);
    expect(pointInWall(wall, 0, wall.z + 0.5, 0)).toBe(false);
    expect(pointInWall(wall, 0, wall.z + 0.5, 0.3)).toBe(true);
  });

  it('clamps near the arena edge and expires after 5 seconds', () => {
    const wall = createWall(5, 'frost', CONFIG.arena.playRadius - 0.5, 0, 1, 0);
    expect(Math.hypot(wall.x, wall.z)).toBeLessThanOrEqual(CONFIG.arena.playRadius - 1 + 1e-6);

    updateWall(wall, 4.9);
    expect(wall.alive).toBe(true);
    updateWall(wall, 0.2);
    expect(wall.alive).toBe(false);
    expect(pointInWall(wall, wall.x, wall.z, 0)).toBe(false);
  });
});
