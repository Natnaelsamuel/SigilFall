import { CONFIG } from '../config';
import { SIGIL_TEMPLATES, type SigilTemplate } from './templates';
import type { RecognitionMatch, StrokeMatch, StrokePoint } from './types';

interface Variant {
  x: Float64Array;
  y: Float64Array;
}

interface PreparedTemplate {
  template: SigilTemplate;
  variants: Variant[];
}

const N = CONFIG.magic.sampleCount;
const SQRT2 = Math.SQRT2;

function distance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function isDegenerate(points: StrokePoint[]): boolean {
  if (points.length < 2) return true;
  let path = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    if (i > 0) path += distance(points[i - 1], p);
  }
  if (path < 1e-6) return true;
  if (Math.hypot(maxX - minX, maxY - minY) < 1e-6) return true;

  const start = points[0];
  const end = points[points.length - 1];
  const chord = distance(start, end);
  if (chord > path * 0.5) {
    const nx = -(end.y - start.y) / chord;
    const ny = (end.x - start.x) / chord;
    let maxDev = 0;
    for (const p of points) {
      maxDev = Math.max(maxDev, Math.abs((p.x - start.x) * nx + (p.y - start.y) * ny));
    }
    if (maxDev < path * 0.04) return true;
  }
  return false;
}

function totalLength(points: StrokePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

function resample(points: StrokePoint[], count: number): StrokePoint[] {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  if (total < 1e-9) return Array.from({ length: count }, () => ({ ...points[0] }));

  const interval = total / (count - 1);
  const out: StrokePoint[] = [{ ...points[0] }];
  let accum = 0;
  let prev = points[0];
  let i = 1;
  while (i < points.length && out.length < count) {
    const cur = points[i];
    const d = distance(prev, cur);
    if (d > 1e-9 && accum + d >= interval) {
      const t = (interval - accum) / d;
      const p = { x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t };
      out.push(p);
      prev = p;
      accum = 0;
    } else {
      accum += d;
      prev = cur;
      i++;
    }
  }
  while (out.length < count) out.push({ ...points[points.length - 1] });
  return out;
}

function normalize(points: StrokePoint[]): Variant | null {
  let cx = 0;
  let cy = 0;
  for (const p of points) {
    cx += p.x;
    cy += p.y;
  }
  cx /= points.length;
  cy /= points.length;

  let sum = 0;
  const centered = points.map((p) => {
    const x = p.x - cx;
    const y = p.y - cy;
    sum += x * x + y * y;
    return { x, y };
  });
  const rms = Math.sqrt(sum / points.length);
  if (rms < 1e-9) return null;

  const x = new Float64Array(points.length);
  const y = new Float64Array(points.length);
  for (let i = 0; i < centered.length; i++) {
    x[i] = centered[i].x / rms;
    y[i] = centered[i].y / rms;
  }
  return { x, y };
}

function transform(raw: StrokePoint[], mirror: boolean, reverse: boolean): Variant | null {
  let source = raw.map((p) => ({ x: mirror ? -p.x : p.x, y: p.y }));
  if (reverse) source = source.slice().reverse();
  return normalize(resample(source, N));
}

function prepareTemplate(template: SigilTemplate): PreparedTemplate | null {
  const variants: Variant[] = [];
  for (const mirror of [false, true]) {
    for (const reverse of [false, true]) {
      const variant = transform(template.raw, mirror, reverse);
      if (variant) variants.push(variant);
    }
  }
  return variants.length > 0 ? { template, variants } : null;
}

const PREPARED: readonly PreparedTemplate[] = SIGIL_TEMPLATES.map(prepareTemplate).filter(
  (entry): entry is PreparedTemplate => entry !== null,
);

function isRotationAllowed(angleRad: number, symmetryDeg: number): boolean {
  if (symmetryDeg < 0) return true;
  const range = CONFIG.magic.rotationRangeDeg;
  let deg = ((angleRad * 180) / Math.PI) % 360;
  if (deg < 0) deg += 360;
  if (symmetryDeg > 0) {
    const rem = deg % symmetryDeg;
    return Math.min(rem, symmetryDeg - rem) <= range + 1e-6;
  }
  return Math.min(deg, 360 - deg) <= range + 1e-6;
}

function matchVariant(stroke: Variant, variant: Variant, closed: boolean, template: SigilTemplate): number {
  const shifts = closed ? N : 1;
  let best = -1;
  for (let shift = 0; shift < shifts; shift++) {
    let dot = 0;
    let cross = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + shift) % N;
      const sx = stroke.x[i];
      const sy = stroke.y[i];
      const tx = variant.x[j];
      const ty = variant.y[j];
      dot += sx * tx + sy * ty;
      cross += sx * ty - sy * tx;
    }
    const angle = Math.atan2(-cross, dot);
    if (!isRotationAllowed(angle, template.symmetryDeg)) continue;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + shift) % N;
      const tx = variant.x[j];
      const ty = variant.y[j];
      const rx = cos * tx - sin * ty;
      const ry = sin * tx + cos * ty;
      sum += Math.hypot(stroke.x[i] - rx, stroke.y[i] - ry);
    }
    const score = 1 - sum / N / SQRT2;
    if (score > best) best = score;
  }
  return best;
}

export function matchStroke(points: StrokePoint[]): StrokeMatch | null {
  if (isDegenerate(points)) return null;
  const stroke = normalize(resample(points, N));
  if (!stroke) return null;
  const path = totalLength(points);
  const closure = path > 0 ? distance(points[0], points[points.length - 1]) / path : 0;

  let best: StrokeMatch | null = null;
  for (const prepared of PREPARED) {
    if (prepared.template.closed && closure > 0.3) continue;
    let bestScore = -1;
    for (const variant of prepared.variants) {
      const score = matchVariant(stroke, variant, prepared.template.closed, prepared.template);
      if (score > bestScore) bestScore = score;
    }
    if (bestScore > -1 && (best === null || bestScore > best.score)) {
      best = {
        sigil: prepared.template.sigil,
        spellKey: prepared.template.spellKey,
        score: bestScore,
        accepted: bestScore >= CONFIG.magic.fizzleScore,
      };
    }
  }
  return best;
}

export function recognizeStroke(points: StrokePoint[]): RecognitionMatch | null {
  const match = matchStroke(points);
  if (!match || !match.accepted) return null;
  return { sigil: match.sigil, spellKey: match.spellKey, score: match.score };
}
