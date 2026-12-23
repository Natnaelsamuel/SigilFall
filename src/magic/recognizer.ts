import { CONFIG } from '../config';
import { SIGILS, SIGIL_ORDER, type ElementId, type Point } from './sigils';

export interface RecognitionResult {
  element: ElementId | null;
  score: number;
}

interface PreparedTemplate {
  id: ElementId;
  closed: boolean;
  symmetryDeg: number;
  points: Point[];
}

const N = CONFIG.magic.resamplePoints;
const MAX_ROTATION = (CONFIG.magic.rotationRangeDeg * Math.PI) / 180;
const SCORE_NORM = Math.SQRT2;

export function resample(points: readonly Point[], count: number): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: count }, () => ({ ...points[0] }));
  }

  const cumulative: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    const step = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumulative.push(cumulative[i - 1] + step);
  }
  const total = cumulative[cumulative.length - 1];
  if (total <= 1e-9) {
    return Array.from({ length: count }, () => ({ ...points[0] }));
  }

  const out: Point[] = [];
  let segment = 1;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / (count - 1);
    while (segment < points.length - 1 && cumulative[segment] < target) segment++;
    const a = points[segment - 1];
    const b = points[segment];
    const segLength = cumulative[segment] - cumulative[segment - 1];
    const t = segLength > 1e-9 ? (target - cumulative[segment - 1]) / segLength : 0;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return out;
}

function normalize(points: Point[]): Point[] {
  const count = points.length;
  let cx = 0;
  let cy = 0;
  for (const p of points) {
    cx += p.x;
    cy += p.y;
  }
  cx /= count;
  cy /= count;

  let rms = 0;
  for (const p of points) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    rms += dx * dx + dy * dy;
  }
  rms = Math.sqrt(rms / count);
  const scale = rms > 1e-9 ? 1 / rms : 1;

  return points.map((p) => ({ x: (p.x - cx) * scale, y: (p.y - cy) * scale }));
}

interface TemplateMatch {
  score: number;
  angle: number;
}

function matchScore(candidate: Point[], template: PreparedTemplate): TemplateMatch {
  let best: TemplateMatch = { score: 0, angle: 0 };
  const directions = [candidate, candidate.slice().reverse()];
  const shifts = template.closed ? N : 1;

  for (const sequence of directions) {
    for (let shift = 0; shift < shifts; shift++) {
      let dot = 0;
      let cross = 0;
      for (let i = 0; i < N; i++) {
        const c = sequence[(i + shift) % N];
        const t = template.points[i];
        dot += c.x * t.x + c.y * t.y;
        cross += c.x * t.y - c.y * t.x;
      }

      const angle = Math.atan2(cross, dot);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      let sum = 0;
      for (let i = 0; i < N; i++) {
        const c = sequence[(i + shift) % N];
        const rx = c.x * cos - c.y * sin;
        const ry = c.x * sin + c.y * cos;
        const t = template.points[i];
        sum += Math.hypot(rx - t.x, ry - t.y);
      }

      const score = Math.max(0, 1 - sum / N / SCORE_NORM);
      if (score > best.score) best = { score, angle };
    }
  }
  return best;
}

const TEMPLATES: PreparedTemplate[] = SIGIL_ORDER.map((id) => {
  const def = SIGILS[id];
  return {
    id,
    closed: def.closed,
    symmetryDeg: def.symmetryDeg,
    points: normalize(resample(def.points, N)),
  };
});

function reduceSymmetry(angle: number, symmetryDeg: number): number {
  if (symmetryDeg <= 0) return 0;
  const symmetry = (symmetryDeg * Math.PI) / 180;
  let reduced = ((angle % symmetry) + symmetry) % symmetry;
  if (reduced > symmetry / 2) reduced -= symmetry;
  return reduced;
}

export function recognizeSigil(points: readonly Point[]): RecognitionResult {
  if (points.length < 2) return { element: null, score: 0 };

  let pathLength = 0;
  for (let i = 1; i < points.length; i++) {
    pathLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  if (pathLength <= 1e-6) return { element: null, score: 0 };

  const candidate = normalize(resample(points, N));
  let bestId: ElementId = SIGIL_ORDER[0];
  let bestScore = 0;
  let bestAngle = 0;
  let bestSymmetry = 360;

  for (const template of TEMPLATES) {
    const match = matchScore(candidate, template);
    if (match.score > bestScore) {
      bestScore = match.score;
      bestAngle = match.angle;
      bestId = template.id;
      bestSymmetry = template.symmetryDeg;
    }
  }

  const reducedAngle = reduceSymmetry(bestAngle, bestSymmetry);
  if (bestScore < CONFIG.magic.fizzleScore || Math.abs(reducedAngle) > MAX_ROTATION) {
    return { element: null, score: bestScore };
  }
  return { element: bestId, score: bestScore };
}
