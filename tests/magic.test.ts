import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { armDirectKey, armElement, armFromStroke, createLoadout } from '../src/magic/loadout';
import { recognizeSigil } from '../src/magic/recognizer';
import { SIGILS } from '../src/magic/sigils';
import { StrokeBuilder } from '../src/magic/stroke';
import { createTimeScale, scaleDt, timeScaleFor, updateTimeScale } from '../src/magic/time';

describe('slow time', () => {
  it('targets 25% only while drawing', () => {
    expect(timeScaleFor(false)).toBe(1);
    expect(timeScaleFor(true)).toBe(CONFIG.magic.slowTimeScale);
    expect(timeScaleFor(true)).toBe(0.25);
    expect(scaleDt(1 / 60, true)).toBeCloseTo(1 / 240, 8);
    expect(scaleDt(1 / 60, false)).toBeCloseTo(1 / 60, 8);
  });

  it('eases into slow time and smoothly recovers on release', () => {
    const state = createTimeScale();
    expect(state.scale).toBe(1);

    const first = updateTimeScale(state, true, 1 / 60);
    expect(first).toBeGreaterThan(CONFIG.magic.slowTimeScale);
    expect(first).toBeLessThan(1);

    for (let i = 0; i < 50; i++) updateTimeScale(state, true, 1 / 60);
    expect(state.scale).toBeCloseTo(CONFIG.magic.slowTimeScale, 2);

    const released = updateTimeScale(state, false, 1 / 60);
    expect(released).toBeGreaterThan(CONFIG.magic.slowTimeScale);
    expect(released).toBeLessThan(1);

    for (let i = 0; i < 50; i++) updateTimeScale(state, false, 1 / 60);
    expect(state.scale).toBeCloseTo(1, 2);
  });
});

describe('stroke builder', () => {
  it('accumulates deltas and filters micro-movement', () => {
    const builder = new StrokeBuilder();
    builder.addDelta(99, 99);
    expect(builder.snapshot()).toHaveLength(0);

    builder.begin();
    builder.addDelta(10, 0);
    builder.addDelta(1.5, 0);
    builder.addDelta(1, 0);

    const points = builder.snapshot();
    expect(points).toHaveLength(3);
    expect(points[0]).toEqual({ x: 0, y: 0 });
    expect(points[1]).toEqual({ x: 10, y: 0 });
    expect(points[2]).toEqual({ x: 12.5, y: 0 });
  });

  it('returns the stroke on end and clears it on cancel', () => {
    const builder = new StrokeBuilder();
    builder.begin();
    builder.addDelta(10, 5);
    const finished = builder.end();
    expect(finished.length).toBeGreaterThan(1);
    expect(builder.active).toBe(false);
    expect(builder.snapshot()).toHaveLength(0);

    builder.begin();
    builder.addDelta(50, 50);
    builder.cancel();
    expect(builder.active).toBe(false);
    expect(builder.snapshot()).toHaveLength(0);
  });

  it('feeds a drawn square through recognition and arms stone', () => {
    const path = SIGILS.stone.points;
    const builder = new StrokeBuilder();
    builder.begin();
    for (let i = 1; i < path.length; i++) {
      builder.addDelta((path[i].x - path[i - 1].x) * 300, (path[i].y - path[i - 1].y) * 300);
    }
    const result = recognizeSigil(builder.end());
    expect(result.element).toBe('stone');

    const loadout = createLoadout();
    const outcome = armFromStroke(loadout, result);
    expect(outcome.fizzled).toBe(false);
    expect(outcome.armed).toBe('stone');
  });
});

describe('element arming', () => {
  it('arms the four elements directly with Z, X, C and V', () => {
    const loadout = createLoadout();
    expect(loadout.armed).toBeNull();
    expect(armDirectKey(loadout, 'KeyZ')).toBe('fire');
    expect(loadout.armed).toBe('fire');
    expect(armDirectKey(loadout, 'KeyX')).toBe('frost');
    expect(armDirectKey(loadout, 'KeyC')).toBe('storm');
    expect(armDirectKey(loadout, 'KeyV')).toBe('stone');
    expect(armDirectKey(loadout, 'KeyQ')).toBeNull();
    expect(loadout.armed).toBe('stone');
  });

  it('arms the recognized element on a successful stroke', () => {
    const loadout = createLoadout();
    armElement(loadout, 'fire');
    const outcome = armFromStroke(loadout, { element: 'storm', score: 0.91 });
    expect(outcome.fizzled).toBe(false);
    expect(outcome.changed).toBe(true);
    expect(outcome.armed).toBe('storm');
    expect(loadout.armed).toBe('storm');
  });

  it('keeps the armed element and costs nothing on a fizzle', () => {
    const loadout = createLoadout();
    armElement(loadout, 'frost');
    const outcome = armFromStroke(loadout, { element: null, score: 0.4 });
    expect(outcome.fizzled).toBe(true);
    expect(outcome.changed).toBe(false);
    expect(outcome.armed).toBe('frost');
    expect(outcome.score).toBeCloseTo(0.4);
    expect(loadout.armed).toBe('frost');
  });
});
