import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { createDummies, type DummyState } from '../src/enemies/dummy';
import { createArc, findArcHit, stepArc } from '../src/magic/arc';
import {
  findStarfallFracture,
  findSupernovaSingularity,
  findThrowSingularity,
  singularityBurstMultiplier,
  starfallComboMultiplier,
} from '../src/magic/combos';
import { createCooldowns, isReady, startCooldown, tickCooldowns } from '../src/magic/cooldowns';
import {
  computeTitanThrow,
  damageArea,
  freezeTargets,
  selectStormstepTargets,
  selectTitanTarget,
  targetsInRadius,
} from '../src/magic/rules';
import { SPELLS, spellByKey } from '../src/magic/spells';

function dummy(id: number, x: number, z: number, maxHp = 200): DummyState {
  return {
    id,
    x,
    z,
    radius: CONFIG.training.dummyRadius,
    hp: maxHp,
    maxHp,
    alive: true,
    respawnTimer: 0,
    hitFlash: 0,
    hitDirX: 0,
    hitDirZ: 0,
    hitTint: 0xffffff,
    liftY: 0,
  };
}

describe('Revision 2 spells and cooldowns', () => {
  it('maps the six sigils to the six spells with spec cooldowns', () => {
    expect(SPELLS.map((spell) => spell.name)).toEqual([
      'Starfall',
      'Singularity',
      'Stormstep',
      'Titan Hand',
      'Time Fracture',
      'Skybreak',
    ]);
    expect(SPELLS.map((spell) => spell.sigil)).toEqual([
      'triangle',
      'circle',
      'zigzag',
      'square',
      'v',
      'spiral',
    ]);
    expect(SPELLS.map((spell) => spell.cooldown)).toEqual([10, 12, 8, 10, 16, 9]);
    expect(spellByKey('skybreak').sigilName).toBe('Spiral');
  });

  it('starts, ticks and reports cooldowns independently', () => {
    const cooldowns = createCooldowns();
    expect(isReady(cooldowns, 'starfall')).toBe(true);
    startCooldown(cooldowns, 'starfall');
    startCooldown(cooldowns, 'stormstep');
    expect(isReady(cooldowns, 'starfall')).toBe(false);
    expect(cooldowns.starfall).toBe(CONFIG.magic.cooldowns.starfall);
    expect(cooldowns.stormstep).toBe(CONFIG.magic.cooldowns.stormstep);
    expect(isReady(cooldowns, 'skybreak')).toBe(true);
    tickCooldowns(cooldowns, 4.5);
    expect(cooldowns.starfall).toBeCloseTo(5.5);
    expect(cooldowns.stormstep).toBeCloseTo(3.5);
    tickCooldowns(cooldowns, 100);
    expect(cooldowns.starfall).toBe(0);
    expect(cooldowns.stormstep).toBe(0);
  });
});

describe('Arc', () => {
  it('fires forward, curves and expires after its lifetime', () => {
    const arc = createArc(0, 0, 0, -1, 1);
    const startHeading = arc.heading;
    stepArc(arc, 0.25, CONFIG.arena.playRadius);
    expect(arc.z).toBeLessThan(-5);
    expect(arc.heading).not.toBeCloseTo(startHeading);
    expect(arc.x).not.toBeCloseTo(0);
    expect(arc.alive).toBe(true);
    stepArc(arc, CONFIG.magic.arc.lifetime, CONFIG.arena.playRadius);
    expect(arc.alive).toBe(false);
  });

  it('hits an alive dummy inside the combined radius and ignores dead ones', () => {
    const arc = createArc(0, -6.2, 0, -1, 1);
    const dummies = createDummies();
    expect(findArcHit(arc, dummies)?.id).toBe(0);
    dummies[0].alive = false;
    expect(findArcHit(arc, dummies)).toBeNull();
    expect(CONFIG.magic.arc.damage).toBe(10);
  });
});

describe('spell targeting rules', () => {
  it('selects up to five enemies along the stormstep corridor', () => {
    const dummies = Array.from({ length: 7 }, (_, i) => dummy(i, 0, -3 - i * 1.2));
    dummies.push(dummy(99, 8, -3));
    const result = selectStormstepTargets(dummies, 0, 0, 0, -1, []);
    expect(result.chained).toBe(false);
    expect(result.targets).toHaveLength(5);
    expect(result.targets.map((entry) => entry.id)).toEqual([0, 1, 2, 3, 4]);
  });

  it('chains stormstep to every lifted enemy instead of the line cap', () => {
    const dummies = Array.from({ length: 7 }, (_, i) => dummy(i, i - 3, 5));
    const result = selectStormstepTargets(dummies, 0, 0, 0, -1, [1, 2, 3, 4, 5, 6]);
    expect(result.chained).toBe(true);
    expect(result.targets.map((entry) => entry.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('picks the biggest enemy, then the one nearest the aim point', () => {
    const dummies = [dummy(0, 0, -5, 100), dummy(1, 0, 0, 150), dummy(2, 2, 0, 150)];
    expect(selectTitanTarget(dummies, 2, 0)?.id).toBe(2);
    expect(selectTitanTarget(dummies, 0, 0)?.id).toBe(1);
  });

  it('throws the grabbed enemy toward the singularity and reaches it', () => {
    const dummies = [dummy(0, 0, -6), dummy(1, 6, 0)];
    const target = dummies[0];
    const throwInfo = computeTitanThrow(dummies, target, 0, -6, 0, -1, { x: 0, z: 0 });
    expect(throwInfo.combo).toBe(true);
    expect(throwInfo.slamX).toBeCloseTo(0);
    expect(throwInfo.slamZ).toBeCloseTo(-3.65, 1);
    expect(throwInfo.originX).toBeCloseTo(0);
    expect(throwInfo.originZ).toBeCloseTo(-6 - CONFIG.magic.titanHand.targetLocalZ);
  });

  it('applies area damage and freezes targets in radius', () => {
    const dummies = [dummy(0, 0, -6), dummy(1, 0, 6)];
    expect(targetsInRadius(dummies, 0, 0, 5)).toHaveLength(0);
    expect(targetsInRadius(dummies, 0, -6, 1)).toHaveLength(1);
    expect(damageArea(dummies, 0, -6, 2, 80, 0, 0, 0xff9a4a)).toBe(80);
    expect(dummies[0].hp).toBe(120);
    expect(freezeTargets(dummies, 0, 0, 6.5).sort()).toEqual([0, 1]);
  });
});

describe('combo rules', () => {
  it('detects Starfall into an active Singularity for Supernova', () => {
    const zones = [{ x: 0, z: 0, time: 1, burstTime: 3.3, supernova: false }];
    expect(findSupernovaSingularity(4, 0, zones)).toBe(0);
    expect(findSupernovaSingularity(9, 0, zones)).toBe(-1);
    expect(findSupernovaSingularity(4, 0, [{ ...zones[0], supernova: true }])).toBe(-1);
  });

  it('detects Starfall on a Time Fracture dome and the triple multiplier', () => {
    const fractures = [{ x: 0, z: 0, time: 0.2, shatterTime: 3.6, shattered: false }];
    expect(findStarfallFracture(4, 0, fractures)).toBe(0);
    expect(findStarfallFracture(5, 0, fractures)).toBe(-1);
    expect(findStarfallFracture(0, 0, [{ ...fractures[0], shattered: true }])).toBe(-1);
    expect(starfallComboMultiplier(true)).toBe(3);
    expect(starfallComboMultiplier(false)).toBe(1);
  });

  it('only allows Titan Hand to throw into a Singularity with enough time left', () => {
    const fresh = [{ x: 0, z: 0, time: 0.2, burstTime: 3.3, supernova: false }];
    const late = [{ x: 0, z: 0, time: 1.2, burstTime: 3.3, supernova: false }];
    expect(findThrowSingularity(6, 0, fresh)).toBe(0);
    expect(findThrowSingularity(6, 0, late)).toBe(-1);
    expect(findThrowSingularity(9, 0, fresh)).toBe(-1);
    expect(singularityBurstMultiplier(true)).toBe(2);
    expect(singularityBurstMultiplier(false)).toBe(1);
  });
});
