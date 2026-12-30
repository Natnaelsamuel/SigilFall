import { CONFIG } from '../config';
import { damageEnemy, type DamageStatus } from '../enemies/enemy';
import type { DummyState } from '../enemies/dummy';

export interface Point2 {
  x: number;
  z: number;
}

export function clampArena(x: number, z: number, radius = CONFIG.arena.playRadius): Point2 {
  const dist = Math.hypot(x, z);
  if (dist <= radius || dist === 0) return { x, z };
  return { x: (x / dist) * radius, z: (z / dist) * radius };
}

export function targetsInRadius(
  dummies: DummyState[],
  x: number,
  z: number,
  radius: number,
): DummyState[] {
  return dummies.filter(
    (dummy) => dummy.alive && Math.hypot(dummy.x - x, dummy.z - z) <= radius + dummy.radius,
  );
}

export function damageArea(
  dummies: DummyState[],
  x: number,
  z: number,
  radius: number,
  amount: number,
  fromX: number,
  fromZ: number,
  tint: number,
  status?: DamageStatus,
): number {
  let total = 0;
  for (const dummy of targetsInRadius(dummies, x, z, radius)) {
    total += damageEnemy(dummy, amount, fromX, fromZ, tint, status);
  }
  return total;
}

export function selectStormstepTargets(
  dummies: DummyState[],
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  liftedIds: readonly number[],
  upgraded = false,
): { targets: DummyState[]; chained: boolean } {
  const liftedSet = new Set(liftedIds);
  const lifted = dummies.filter((dummy) => dummy.alive && liftedSet.has(dummy.id));
  if (lifted.length > 0) return { targets: lifted, chained: true };

  const cfg = CONFIG.magic.stormstep;
  const { corridor, maxTargets } = upgraded ? CONFIG.progression.talents.stormstep : cfg;
  const candidates: Array<{ dummy: DummyState; along: number }> = [];
  for (const dummy of dummies) {
    if (!dummy.alive) continue;
    const dx = dummy.x - originX;
    const dz = dummy.z - originZ;
    const along = dx * dirX + dz * dirZ;
    if (along < 0 || along > cfg.range) continue;
    const perp = Math.abs(dx * dirZ - dz * dirX);
    if (perp > corridor + dummy.radius) continue;
    candidates.push({ dummy, along });
  }
  candidates.sort((a, b) => a.along - b.along || a.dummy.id - b.dummy.id);
  return { targets: candidates.slice(0, maxTargets).map((entry) => entry.dummy), chained: false };
}

export function selectTitanTarget(dummies: DummyState[], aimX: number, aimZ: number): DummyState | null {
  const alive = dummies.filter((dummy) => dummy.alive);
  if (alive.length === 0) return null;
  alive.sort((a, b) => {
    if (b.maxHp !== a.maxHp) return b.maxHp - a.maxHp;
    const da = Math.hypot(a.x - aimX, a.z - aimZ);
    const db = Math.hypot(b.x - aimX, b.z - aimZ);
    if (da !== db) return da - db;
    return a.id - b.id;
  });
  return alive[0];
}

export interface TitanThrow {
  originX: number;
  originZ: number;
  yaw: number;
  dirX: number;
  dirZ: number;
  slamX: number;
  slamZ: number;
  combo: boolean;
}

function nearestOther(dummies: DummyState[], target: DummyState): DummyState | null {
  let best: DummyState | null = null;
  let bestDist = Infinity;
  for (const dummy of dummies) {
    if (!dummy.alive || dummy.id === target.id) continue;
    const dist = Math.hypot(dummy.x - target.x, dummy.z - target.z);
    if (dist < bestDist) {
      best = dummy;
      bestDist = dist;
    }
  }
  return best;
}

export function computeTitanThrow(
  dummies: DummyState[],
  target: DummyState | null,
  aimX: number,
  aimZ: number,
  aimDirX: number,
  aimDirZ: number,
  singularity: Point2 | null,
): TitanThrow {
  const cfg = CONFIG.magic.titanHand;
  let originX: number;
  let originZ: number;
  let dirX: number;
  let dirZ: number;
  let combo = false;

  if (target) {
    const other = nearestOther(dummies, target);
    let towardX = aimDirX;
    let towardZ = aimDirZ;
    if (singularity) {
      towardX = singularity.x - target.x;
      towardZ = singularity.z - target.z;
      combo = Math.hypot(towardX, towardZ) > 1e-4;
    } else if (other) {
      towardX = other.x - target.x;
      towardZ = other.z - target.z;
    }
    const len = Math.hypot(towardX, towardZ);
    if (len > 1e-4) {
      dirX = towardX / len;
      dirZ = towardZ / len;
    } else {
      const fallback = Math.hypot(aimDirX, aimDirZ) || 1;
      dirX = aimDirX / fallback;
      dirZ = aimDirZ / fallback;
    }
    originX = target.x - dirX * cfg.targetLocalZ;
    originZ = target.z - dirZ * cfg.targetLocalZ;
  } else {
    const fallback = Math.hypot(aimDirX, aimDirZ) || 1;
    dirX = aimDirX / fallback;
    dirZ = aimDirZ / fallback;
    originX = aimX;
    originZ = aimZ;
  }

  const origin = clampArena(originX, originZ);
  const slam = clampArena(
    origin.x + dirX * (cfg.targetLocalZ + cfg.slamReach),
    origin.z + dirZ * (cfg.targetLocalZ + cfg.slamReach),
  );
  return {
    originX: origin.x,
    originZ: origin.z,
    yaw: Math.atan2(dirX, dirZ),
    dirX,
    dirZ,
    slamX: slam.x,
    slamZ: slam.z,
    combo,
  };
}

export function freezeTargets(
  dummies: DummyState[],
  x: number,
  z: number,
  radius: number = CONFIG.magic.timeFracture.radius,
): number[] {
  return targetsInRadius(dummies, x, z, radius).map((dummy) => dummy.id);
}
