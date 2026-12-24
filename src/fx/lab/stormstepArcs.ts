import { lerp } from '../easing';

export function writeArcs(
  data: Float32Array,
  arcCount: number,
  segments: number,
  time: number,
  inner: number,
  outer: number,
  height: number,
  seed: number,
): void {
  let cursor = 0;
  for (let a = 0; a < arcCount; a++) {
    const baseAngle = (a / arcCount) * Math.PI * 2 + seed;
    let px = Math.cos(baseAngle) * inner;
    let py = Math.sin(seed + a * 1.3) * height * 0.25;
    let pz = Math.sin(baseAngle) * inner;
    for (let s = 1; s <= segments; s++) {
      const t = s / segments;
      const phase = time * 38 + a * 5.1 + s * 9.7 + seed;
      const radius = lerp(inner, outer, t);
      const nx = Math.cos(baseAngle) * radius + Math.sin(phase) * 0.16 * t;
      const ny = Math.sin(baseAngle * 2 + phase * 0.4) * height * t + Math.sin(phase * 1.1) * 0.12 * t;
      const nz = Math.sin(baseAngle) * radius + Math.cos(phase * 0.8) * 0.16 * t;
      data[cursor++] = px;
      data[cursor++] = py;
      data[cursor++] = pz;
      data[cursor++] = nx;
      data[cursor++] = ny;
      data[cursor++] = nz;
      px = nx;
      py = ny;
      pz = nz;
    }
  }
}
