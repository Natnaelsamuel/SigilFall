import { Scene } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { createPlayerState } from '../src/core/movement';
import { createDummy } from '../src/enemies/dummy';
import { SpellSystem } from '../src/magic/spellSystem';
import type { SpellKey } from '../src/magic/types';
import { learn, TALENTS, type Profile } from '../src/progression/profile';

let system: SpellSystem;

function setup(spell?: SpellKey) {
  const player = createPlayerState();
  const targets = [createDummy(1, 0, -6.2)];
  const combos: string[] = [];
  system = new SpellSystem(new Scene(), targets, {
    impact() {}, status() {}, rumble() {}, combo: name => combos.push(name),
  }, 1);
  const master = (key: SpellKey) => {
    let profile: Profile = { xp: 130, learned: [] };
    for (const talent of TALENTS) profile = learn(profile, key, talent);
    system.setProfile(profile);
  };
  if (spell) master(spell);
  const advance = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) system.update(.05, i / 20, player);
  };
  return { targets, player, combos, master, advance };
}

afterEach(() => system.dispose());

describe('Magic tree in combat', () => {
  it('applies Starfall upgrades to future sigil casts, once per hit, across restarts', () => {
    const { targets, player, master, advance } = setup();
    system.cast('starfall', 0, 0, player);
    master('starfall');
    advance(3);
    expect(targets[0].hp).toBe(200);
    system.reset();
    system.castBySigil('triangle', 0, 0, player);
    advance(1.8);
    expect(targets[0].hp).toBe(95);
    advance(3);
    expect(targets[0].hp).toBe(55);
  });

  it('lets the upgraded Supernova break a shield and deal its bonus on that hit', () => {
    const { player, advance } = setup('singularity');
    const hits: (number | string)[] = [];
    system.setBoss({
      alive: true, awakened: true, radius: 2, x: 0, z: -12,
      breakShieldByCombo: name => hits.push(name), takeDamage: damage => hits.push(damage),
    });
    system.cast('singularity', 0, 0, player);
    system.cast('starfall', 0, 0, player);
    advance(2);
    expect(hits).toEqual(['SUPERNOVA', 180]);
  });

  it('enhances projectile absorption and the ordinary Singularity burst', () => {
    const { targets, player, advance } = setup('singularity');
    system.cast('singularity', 0, 0, player);
    advance(1);
    expect(system.getSingularityPullZones()[0]).toMatchObject({ absorbRadius: 2.5, pullSpeed: 18 });
    advance(2.5);
    expect(targets[0].hp).toBe(120);
  });

  it('widens Stormstep, raises the target cap and refunds dash on landing', () => {
    const { targets, player, advance } = setup('stormstep');
    targets.splice(0, 1, ...Array.from({ length: 9 }, (_, i) => createDummy(i, 3.9, -i - 2)));
    player.dashCooldown = 1;
    system.cast('stormstep', 0, -15, player);
    advance(1.4);
    expect(player.dashCooldown).toBe(1);
    advance(0.2);
    expect(player.dashCooldown).toBe(0);
    expect(targets.filter(t => t.hp === 150)).toHaveLength(8);
    expect(targets[8].hp).toBe(200);
  });

  it('enhances the Titan grab and hits the edge of the enlarged slam twice', () => {
    const { targets, player, advance } = setup('titanHand');
    targets.push(createDummy(2, 8.4, -6.2));
    system.cast('titanHand', 0, -6.2, player);
    advance(2.5);
    expect(targets.map(t => t.hp)).toEqual([90, 155]);
    advance(1);
    expect(targets.map(t => t.hp)).toEqual([45, 110]);
  });

  it('triples stored damage, adds shatter damage and widens the Stasis Star combo', () => {
    const { targets, player, advance, combos } = setup('timeFracture');
    targets.push(createDummy(2, 1, 0));
    system.cast('timeFracture', 0, 0, player);
    advance(1);
    expect(system.isFrozen(targets[0])).toBe(true);
    system.dealDamage(targets[0], 10, 0, 0, 0xffffff);
    advance(2.8);
    expect(targets.map(t => t.hp)).toEqual([130, 160]);
    system.reset();
    system.cast('timeFracture', 0, 0, player);
    system.cast('starfall', 0, -5.9, player);
    expect(combos).toEqual(['STASIS STAR']);
  });

  it('damages distant targets on Skybreak ascent and impact', () => {
    const { targets, player, advance } = setup('skybreak');
    system.cast('skybreak', 0, 0, player);
    advance(1.5);
    expect(targets[0].liftY).toBeGreaterThan(0);
    expect(targets[0].hp).toBe(170);
    advance(2);
    expect(targets[0].hp).toBe(100);
  });

  it('preserves cooldown fractions on wave clear and removes the run bonus on reset', () => {
    const { player, advance } = setup();
    system.cast('starfall', 0, 0, player);
    advance(5);
    system.onWaveCleared(1);
    system.onWaveCleared(1);
    expect(system.cooldowns.starfall).toBeCloseTo(4.8);
    expect(system.cooldownBonus).toBe(4);
    system.onWaveCleared(5);
    system.cast('titanHand', 0, 0, player);
    expect(system.cooldowns.titanHand).toBe(8);
    expect(system.cooldowns.starfall).toBeCloseTo(4);
    system.reset();
    expect(system.cooldownBonus).toBe(0);
    expect(system.cooldownTotals.starfall).toBe(10);
    expect(system.cooldowns.starfall).toBe(0);
  });
});
