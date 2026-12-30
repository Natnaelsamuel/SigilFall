import { CONFIG } from '../config';
import type { SpellKey } from './types';

export type CooldownMap = Record<SpellKey, number>;

export function createCooldowns(): CooldownMap {
  return {
    starfall: 0,
    singularity: 0,
    stormstep: 0,
    titanHand: 0,
    timeFracture: 0,
    skybreak: 0,
  };
}

export function tickCooldowns(map: CooldownMap, dt: number): void {
  const step = Math.max(0, dt);
  for (const key of Object.keys(map) as SpellKey[]) {
    map[key] = Math.max(0, map[key] - step);
  }
}

export function isReady(map: CooldownMap, key: SpellKey): boolean {
  return map[key] <= 0;
}

export function startCooldown(map: CooldownMap, key: SpellKey, totals: CooldownMap = CONFIG.magic.cooldowns): void {
  map[key] = totals[key];
}

export function cooldownRatio(map: CooldownMap, key: SpellKey, totals: CooldownMap = CONFIG.magic.cooldowns): number {
  const total = totals[key];
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - map[key] / total));
}
