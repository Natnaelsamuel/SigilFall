import { afterEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../src/core/input';

function lockMouse() {
  const canvas = new EventTarget();
  const doc = Object.assign(new EventTarget(), { pointerLockElement: canvas as EventTarget | null });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', doc);
  const input = new Input(canvas as HTMLElement);
  doc.dispatchEvent(new Event('pointerlockchange'));
  const move = (movementX: number, movementY: number) =>
    doc.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY }));
  const right = (type: 'mousedown' | 'mouseup') =>
    doc.dispatchEvent(Object.assign(new Event(type), { button: 2 }));
  return { input, doc, move, right };
}

describe('mouse look during sigil focus', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps full camera movement and every stroke sample through release', () => {
    const { input, move, right } = lockMouse();
    right('mousedown');
    move(18, -7);
    move(-3, 12);
    expect(input.isDrawing()).toBe(true);
    expect(input.consumeMouseDelta()).toEqual({ dx: 15, dy: 5 });
    move(2, 4);
    right('mouseup');
    move(5, -4);
    const samples: number[][] = [];
    input.drainStroke((x, y) => samples.push([x, y]));
    expect(samples).toEqual([[18, -7], [-3, 12], [2, 4]]);
    expect(input.consumeMouseDelta()).toEqual({ dx: 7, dy: 0 });
    expect(input.consumeMouseDelta()).toEqual({ dx: 0, dy: 0 });
    expect(input.hasStrokeSamples).toBe(false);
  });

  it('discards both streams when pointer lock is lost mid-stroke', () => {
    const { input, doc, move, right } = lockMouse();
    right('mousedown');
    move(13, -11);
    doc.pointerLockElement = null;
    doc.dispatchEvent(new Event('pointerlockchange'));
    move(15, 7);
    expect(input.isDrawing()).toBe(false);
    expect(input.hasStrokeSamples).toBe(false);
    expect(input.consumeMouseDelta()).toEqual({ dx: 0, dy: 0 });
  });
});
