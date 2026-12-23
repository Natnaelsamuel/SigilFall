import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { recognizeSigil, resample } from '../src/magic/recognizer';
import { SIGILS, SIGIL_ORDER, type Point, type SigilDefinition } from '../src/magic/sigils';

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function densify(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    for (let j = 0; j < 24; j++) {
      const t = j / 24;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  out.push({ ...points[points.length - 1] });
  return out;
}

function rotate(p: Point, angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

function makeSample(def: SigilDefinition, rand: () => number): Point[] {
  const dense = densify(def.points);
  const loop = def.closed ? dense.slice(0, -1) : dense;
  let stroke = loop.slice();

  if (rand() < 0.5) stroke.reverse();
  if (def.closed) {
    const offset = Math.floor(rand() * stroke.length);
    stroke = [...stroke.slice(offset), ...stroke.slice(0, offset)];
  }

  const scale = 150 + rand() * 260;
  const aspectX = 1 + (rand() - 0.5) * 0.12;
  const aspectY = 1 + (rand() - 0.5) * 0.12;
  const angle = (((rand() - 0.5) * CONFIG.magic.rotationRangeDeg * 1.6) / 2) * (Math.PI / 180);
  const tx = 320 + rand() * 640;
  const ty = 220 + rand() * 420;
  const jitter = scale * 0.01;

  const points = stroke.map((p) => {
    const jx = (rand() + rand() - 1) * jitter;
    const jy = (rand() + rand() - 1) * jitter;
    const scaled = { x: p.x * scale * aspectX + jx, y: p.y * scale * aspectY + jy };
    const r = rotate(scaled, angle);
    return { x: r.x + tx, y: r.y + ty };
  });
  if (def.closed) points.push({ ...points[0] });

  return points.filter((_, i) => i === 0 || i === points.length - 1 || rand() > 0.2);
}

function rotateStroke(points: readonly Point[], degrees: number): Point[] {
  const angle = (degrees * Math.PI) / 180;
  return points.map((p) => rotate(p, angle));
}

describe('sigil recognition rate', () => {
  it('recognizes each sigil at least 8 times out of 10', () => {
    const rand = makeRng(0x51c11fa1);
    for (const id of SIGIL_ORDER) {
      let hits = 0;
      for (let i = 0; i < 10; i++) {
        const result = recognizeSigil(makeSample(SIGILS[id], rand));
        if (result.element === id) hits++;
      }
      expect(hits, `${id} recognized ${hits}/10`).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('recognizer behavior', () => {
  it('matches every clean template near perfectly', () => {
    for (const id of SIGIL_ORDER) {
      const result = recognizeSigil(SIGILS[id].points);
      expect(result.element).toBe(id);
      expect(result.score).toBeGreaterThan(0.95);
    }
  });

  it('accepts rotation up to 30 degrees and rejects larger rotations', () => {
    for (const id of SIGIL_ORDER) {
      for (const degrees of [-28, 28]) {
        expect(recognizeSigil(rotateStroke(SIGILS[id].points, degrees)).element).toBe(id);
      }
    }
    expect(recognizeSigil(rotateStroke(SIGILS.storm.points, 45)).element).toBeNull();
    expect(recognizeSigil(rotateStroke(SIGILS.storm.points, 90)).element).toBeNull();
    expect(recognizeSigil(rotateStroke(SIGILS.fire.points, 45)).element).toBeNull();
    expect(recognizeSigil(rotateStroke(SIGILS.stone.points, 45)).element).toBeNull();
  });

  it('handles reversed strokes and different starting corners', () => {
    for (const id of SIGIL_ORDER) {
      const reversed = [...SIGILS[id].points].reverse();
      expect(recognizeSigil(reversed).element).toBe(id);
    }
    const loop = densify(SIGILS.stone.points).slice(0, -1);
    const offset = Math.floor(loop.length / 4);
    const shifted = [...loop.slice(offset), ...loop.slice(0, offset)];
    shifted.push({ ...shifted[0] });
    expect(recognizeSigil(shifted).element).toBe('stone');
  });

  it('is invariant to scale and translation', () => {
    const small = SIGILS.fire.points.map((p) => ({ x: p.x * 40 + 500, y: p.y * 40 - 120 }));
    const large = SIGILS.stone.points.map((p) => ({ x: p.x * 800 - 200, y: p.y * 800 + 300 }));
    expect(recognizeSigil(small).element).toBe('fire');
    expect(recognizeSigil(large).element).toBe('stone');
  });

  it('fizzles on empty, tiny and straight-line strokes', () => {
    expect(recognizeSigil([]).element).toBeNull();
    expect(recognizeSigil([{ x: 0, y: 0 }]).element).toBeNull();
    expect(recognizeSigil([{ x: 0, y: 0 }, { x: 0, y: 0 }]).element).toBeNull();
    const line = Array.from({ length: 20 }, (_, i) => ({ x: i * 12, y: i * 3 }));
    const result = recognizeSigil(line);
    expect(result.element).toBeNull();
    expect(result.score).toBeLessThan(CONFIG.magic.fizzleScore);
  });

  it('fizzles on a random scribble', () => {
    const rand = makeRng(4242);
    const scribble: Point[] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < 40; i++) {
      x += (rand() - 0.5) * 60;
      y += (rand() - 0.5) * 60;
      scribble.push({ x, y });
    }
    expect(recognizeSigil(scribble).element).toBeNull();
  });
});

describe('resample', () => {
  it('returns the requested number of evenly spaced points', () => {
    const out = resample([{ x: 0, y: 0 }, { x: 100, y: 0 }], 11);
    expect(out).toHaveLength(11);
    expect(out[0].x).toBeCloseTo(0);
    expect(out[5].x).toBeCloseTo(50);
    expect(out[10].x).toBeCloseTo(100);
  });
});
