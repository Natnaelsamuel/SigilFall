import { describe, expect, it } from 'vitest';
import {
  clamp01,
  easeInCubic,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  easeOutQuart,
  lerp,
  pulseWindow,
  segment,
} from '../src/fx/easing';

describe('easing curves', () => {
  it('clamps inputs to 0..1', () => {
    expect(clamp01(-2)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(segment(0.5, 0, 1)).toBeCloseTo(0.5);
    expect(segment(2, 0, 1)).toBe(1);
    expect(segment(0.5, 1, 1)).toBe(0);
  });

  it('starts and ends at the expected values', () => {
    for (const ease of [easeInCubic, easeOutCubic, easeInOutCubic, easeOutQuart, easeInQuad, easeOutExpo]) {
      expect(ease(0)).toBeCloseTo(0, 6);
      expect(ease(1)).toBeCloseTo(1, 6);
    }
    expect(easeOutBack(0)).toBeCloseTo(0, 6);
    expect(easeOutBack(1)).toBeCloseTo(1, 6);
    expect(easeOutBack(0.7)).toBeGreaterThan(1);
  });

  it('is monotonic for standard curves', () => {
    const curves = [easeInCubic, easeOutCubic, easeInOutCubic, easeOutQuart, easeInQuad, easeOutExpo];
    for (const ease of curves) {
      let previous = ease(0);
      for (let i = 1; i <= 40; i++) {
        const value = ease(i / 40);
        expect(value).toBeGreaterThanOrEqual(previous - 1e-9);
        previous = value;
      }
    }
  });

  it('pulses up and back down within a window', () => {
    expect(pulseWindow(0, 0.2, 0.5, 0.8)).toBe(0);
    expect(pulseWindow(0.9, 0.2, 0.5, 0.8)).toBe(0);
    expect(pulseWindow(0.2, 0.2, 0.5, 0.8)).toBe(0);
    expect(pulseWindow(0.5, 0.2, 0.5, 0.8)).toBeCloseTo(1);
    expect(pulseWindow(0.35, 0.2, 0.5, 0.8)).toBeGreaterThan(0);
    expect(pulseWindow(0.65, 0.2, 0.5, 0.8)).toBeGreaterThan(0);
    expect(pulseWindow(0.65, 0.2, 0.5, 0.8)).toBeLessThan(1);
  });
});
