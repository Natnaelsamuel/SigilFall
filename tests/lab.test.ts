import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { LAB_EFFECTS } from '../src/fx/lab/labEffects';

describe('VFX lab effects', () => {
  it('defines the six Revision 2 spells in key order', () => {
    expect(LAB_EFFECTS).toHaveLength(6);
    expect(LAB_EFFECTS.map((effect) => effect.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(LAB_EFFECTS.map((effect) => effect.name)).toEqual([
      'Starfall',
      'Singularity',
      'Stormstep',
      'Titan Hand',
      'Time Fracture',
      'Skybreak',
    ]);
    expect(LAB_EFFECTS.map((effect) => effect.sigil)).toEqual([
      'Triangle',
      'Circle',
      'Zigzag',
      'Square',
      'V shape',
      'Spiral',
    ]);
  });

  it('has lab speed options and HDR post settings in config', () => {
    expect(CONFIG.lab.speeds[0]).toBeGreaterThan(0);
    expect(CONFIG.lab.speeds[0]).toBeLessThan(1);
    expect(CONFIG.lab.speeds).toContain(1);
    expect(CONFIG.graphics.bloomIntensity).toBeGreaterThan(0);
    expect(CONFIG.graphics.bloomThreshold).toBeGreaterThan(0);
    expect(CONFIG.graphics.vignetteDarkness).toBeGreaterThan(0);
    expect(CONFIG.graphics.chromaticImpact).toBeGreaterThan(0);
  });

  it('builds and updates each effect, then disposes it', () => {
    let impacts = 0;
    const ctx = {
      pixelRatio: 1,
      impact: () => {
        impacts++;
      },
      rumble: () => {},
    };
    for (const effect of LAB_EFFECTS) {
      expect(effect.duration).toBeGreaterThan(0.5);
      const handle = effect.create(ctx);
      expect(handle.group.children.length).toBeGreaterThan(0);
      handle.update(0, 0.016);
      handle.update(effect.duration * 0.5, 0.016);
      handle.update(effect.duration, 0.016);
      handle.dispose();
    }
    expect(impacts).toBeGreaterThanOrEqual(LAB_EFFECTS.length);
  });
});
