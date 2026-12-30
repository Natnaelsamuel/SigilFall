import { CONFIG } from '../config';

export interface Zone {
  x: number;
  z: number;
}

export interface SingularityZone extends Zone {
  time: number;
  burstTime: number;
  supernova: boolean;
}

export interface FractureZone extends Zone {
  radius?: number;
  time: number;
  shatterTime: number;
  shattered: boolean;
}

export const COMBO_NAMES = {
  supernova: 'SUPERNOVA',
  chainTempest: 'CHAIN TEMPEST',
  singularSlam: 'SINGULAR SLAM',
  stasisStar: 'STASIS STAR',
} as const;

export function findSupernovaSingularity(
  x: number,
  z: number,
  singularities: readonly SingularityZone[],
): number {
  const radius = CONFIG.magic.singularity.pullRadius;
  return singularities.findIndex(
    (entry) =>
      !entry.supernova &&
      entry.time < entry.burstTime &&
      Math.hypot(x - entry.x, z - entry.z) <= radius,
  );
}

export function findStarfallFracture(
  x: number,
  z: number,
  fractures: readonly FractureZone[],
): number {
  const radius = CONFIG.magic.timeFracture.radius;
  return fractures.findIndex(
    (entry) =>
      !entry.shattered &&
      entry.time < entry.shatterTime &&
      Math.hypot(x - entry.x, z - entry.z) <= (entry.radius ?? radius),
  );
}

export function findThrowSingularity(
  x: number,
  z: number,
  singularities: readonly SingularityZone[],
): number {
  const cfg = CONFIG.magic.titanHand;
  return singularities.findIndex(
    (entry) =>
      !entry.supernova &&
      entry.time + cfg.slamTime < entry.burstTime &&
      Math.hypot(x - entry.x, z - entry.z) <= cfg.comboRange,
  );
}

export function starfallComboMultiplier(heldByFracture: boolean): number {
  return heldByFracture ? CONFIG.magic.combos.starfallMultiplier : 1;
}

export function singularityBurstMultiplier(doubled: boolean): number {
  return doubled ? CONFIG.magic.combos.singularityMultiplier : 1;
}
