import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { recognizeStroke, matchStroke } from '../src/magic/recognizer';
import { SIGIL_TEMPLATES } from '../src/magic/templates';
import type { StrokePoint } from '../src/magic/types';

function densify(points: StrokePoint[], perSegment = 8): StrokePoint[] {
  const out: StrokePoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    for (let s = 0; s < perSegment; s++) {
      const t = s / perSegment;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  out.push({ ...points[points.length - 1] });
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function transform(points: StrokePoint[], angle: number, scale: number, tx: number, ty: number, jitter: number, rng: () => number): StrokePoint[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return points.map((p) => {
    const x = (p.x * cos - p.y * sin) * scale + tx + (rng() * 2 - 1) * jitter;
    const y = (p.x * sin + p.y * cos) * scale + ty + (rng() * 2 - 1) * jitter;
    return { x, y };
  });
}

describe('sigil recognizer', () => {
  it('recognizes every sigil at least 8 times out of 10 with rotation, scale and jitter', () => {
    const rng = mulberry32(0x51a1fa11);
    for (const template of SIGIL_TEMPLATES) {
      const base = densify(template.raw);
      let hits = 0;
      for (let trial = 0; trial < 10; trial++) {
        let angle: number;
        if (template.symmetryDeg < 0) {
          angle = (rng() * 2 - 1) * Math.PI;
        } else if (template.symmetryDeg > 0) {
          const steps = Math.round(360 / template.symmetryDeg);
          const step = Math.floor(rng() * steps) * template.symmetryDeg;
          angle = (step * Math.PI) / 180 + ((rng() * 2 - 1) * 20 * Math.PI) / 180;
        } else {
          angle = ((rng() * 2 - 1) * 20 * Math.PI) / 180;
        }
        const scale = 55 + rng() * 120;
        const tx = 220 + rng() * 420;
        const ty = 180 + rng() * 360;
        const stroke = transform(base, angle, scale, tx, ty, scale * 0.012, rng);
        const result = recognizeStroke(stroke);
        if (result && result.spellKey === template.spellKey) hits++;
      }
      expect(hits, `${template.name} recognized ${hits}/10`).toBeGreaterThanOrEqual(8);
    }
  });

  it('accepts reversed and mirrored strokes for the open shapes', () => {
    const rng = mulberry32(99);
    for (const sigil of ['zigzag', 'v', 'spiral'] as const) {
      const template = SIGIL_TEMPLATES.find((entry) => entry.sigil === sigil);
      if (!template) throw new Error(`Missing template ${sigil}`);
      const base = densify(template.raw, 6);
      const reversed = base.slice().reverse();
      const mirrored = reversed.map((p) => ({ x: -p.x, y: p.y }));
      const stroke = transform(mirrored, 0.12, 110, 500, 400, 1.2, rng);
      const result = recognizeStroke(stroke);
      expect(result?.sigil).toBe(sigil);
    }
  });

  it('fizzles empty, dot, straight line and badly rotated strokes', () => {
    expect(recognizeStroke([])).toBeNull();
    expect(recognizeStroke([{ x: 10, y: 10 }])).toBeNull();
    expect(recognizeStroke([{ x: 0, y: 0 }, { x: 100, y: 0 }])).toBeNull();

    const zigzag = SIGIL_TEMPLATES.find((entry) => entry.sigil === 'zigzag');
    const v = SIGIL_TEMPLATES.find((entry) => entry.sigil === 'v');
    if (!zigzag || !v) throw new Error('Missing templates');
    const rng = mulberry32(7);
    const rotatedZigzag = transform(densify(zigzag.raw), (70 * Math.PI) / 180, 110, 500, 400, 1, rng);
    expect(recognizeStroke(rotatedZigzag)).toBeNull();
    const upsideDownV = transform(densify(v.raw), Math.PI, 110, 500, 400, 1, rng);
    expect(recognizeStroke(upsideDownV)).toBeNull();
  });

  it('reports a score at or above the fizzle threshold for accepted strokes', () => {
    const triangle = SIGIL_TEMPLATES.find((entry) => entry.sigil === 'triangle');
    if (!triangle) throw new Error('Missing triangle');
    const stroke = densify(triangle.raw, 8).map((p) => ({ x: p.x * 100 + 400, y: p.y * 100 + 300 }));
    const match = matchStroke(stroke);
    expect(match).not.toBeNull();
    expect(match?.accepted).toBe(true);
    expect(match?.score).toBeGreaterThanOrEqual(CONFIG.magic.fizzleScore);
    expect(match?.sigil).toBe('triangle');
  });
});
