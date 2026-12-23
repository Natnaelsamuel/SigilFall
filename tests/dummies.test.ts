import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  createDummies,
  damageDummy,
  updateDummies,
} from '../src/enemies/dummy';

describe('training dummies', () => {
  it('places four dummies on the ring with one straight ahead', () => {
    const dummies = createDummies();
    expect(dummies).toHaveLength(CONFIG.training.dummyCount);
    expect(dummies[0].x).toBeCloseTo(0);
    expect(dummies[0].z).toBeCloseTo(-CONFIG.training.dummyRingRadius);
    for (const dummy of dummies) {
      expect(Math.hypot(dummy.x, dummy.z)).toBeCloseTo(CONFIG.training.dummyRingRadius, 5);
      expect(dummy.hp).toBe(CONFIG.training.dummyHealth);
      expect(dummy.alive).toBe(true);
    }
  });

  it('applies damage, records hit flash and knock direction', () => {
    const dummy = createDummies()[0];
    const dealt = damageDummy(dummy, 20, 0, dummy.z + 2, 0xff7b1f);
    expect(dealt).toBe(20);
    expect(dummy.hp).toBe(CONFIG.training.dummyHealth - 20);
    expect(dummy.hitFlash).toBeCloseTo(CONFIG.training.dummyHitFlash);
    expect(dummy.hitTint).toBe(0xff7b1f);
    expect(dummy.hitDirZ).toBeLessThan(0);
    expect(dummy.hitDirX).toBeCloseTo(0);
  });

  it('dies at zero health, ignores damage while dead and respawns', () => {
    const dummy = createDummies()[0];
    const dealt = damageDummy(dummy, dummy.maxHp + 50, 0, 0);
    expect(dealt).toBe(dummy.maxHp);
    expect(dummy.hp).toBe(0);
    expect(dummy.alive).toBe(false);
    expect(dummy.respawnTimer).toBeCloseTo(CONFIG.training.dummyRespawn);
    expect(damageDummy(dummy, 30, 0, 0)).toBe(0);

    updateDummies([dummy], CONFIG.training.dummyRespawn - 0.2);
    expect(dummy.alive).toBe(false);
    updateDummies([dummy], 0.3);
    expect(dummy.alive).toBe(true);
    expect(dummy.hp).toBe(dummy.maxHp);
    expect(dummy.respawnTimer).toBe(0);
  });

  it('decays the hit flash over time', () => {
    const dummy = createDummies()[0];
    damageDummy(dummy, 10, 0, 0);
    updateDummies([dummy], CONFIG.training.dummyHitFlash / 2);
    expect(dummy.hitFlash).toBeGreaterThan(0);
    updateDummies([dummy], CONFIG.training.dummyHitFlash);
    expect(dummy.hitFlash).toBe(0);
  });
});
