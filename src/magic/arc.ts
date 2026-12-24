import { CONFIG } from '../config';
import type { DummyState } from '../enemies/dummy';

export interface ArcProjectile {
  x: number;
  z: number;
  heading: number;
  age: number;
  alive: boolean;
  curveSign: number;
}

export function createArc(x: number, z: number, dirX: number, dirZ: number, curveSign = 1): ArcProjectile {
  const len = Math.hypot(dirX, dirZ) || 1;
  return {
    x,
    z,
    heading: Math.atan2(dirX / len, dirZ / len),
    age: 0,
    alive: true,
    curveSign: curveSign >= 0 ? 1 : -1,
  };
}

export function stepArc(arc: ArcProjectile, dt: number, playRadius: number): void {
  if (!arc.alive) return;
  const cfg = CONFIG.magic.arc;
  const step = Math.max(0, dt);
  arc.age += step;
  arc.heading += cfg.curveRate * arc.curveSign * step;
  arc.x += Math.sin(arc.heading) * cfg.speed * step;
  arc.z += Math.cos(arc.heading) * cfg.speed * step;
  if (arc.age >= cfg.lifetime || Math.hypot(arc.x, arc.z) > playRadius + 1.2) arc.alive = false;
}

export function findArcHit(arc: ArcProjectile, dummies: DummyState[]): DummyState | null {
  if (!arc.alive) return null;
  const radius = CONFIG.magic.arc.radius;
  let best: DummyState | null = null;
  let bestDist = Infinity;
  for (const dummy of dummies) {
    if (!dummy.alive) continue;
    const dist = Math.hypot(dummy.x - arc.x, dummy.z - arc.z);
    if (dist <= radius + dummy.radius && dist < bestDist) {
      best = dummy;
      bestDist = dist;
    }
  }
  return best;
}
