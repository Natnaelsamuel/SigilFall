import { CONFIG } from '../config';
import { FORMS, type FormId } from './forms';
import type { LoadoutState } from './loadout';
import type { ElementId } from './sigils';

export interface BoltProjectile {
  id: number;
  element: ElementId;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  age: number;
  maxAge: number;
  radius: number;
  damage: number;
  alive: boolean;
}

export interface NovaCast {
  element: ElementId;
  x: number;
  z: number;
  radius: number;
  damage: number;
}

export interface WallBarrier {
  id: number;
  element: ElementId;
  x: number;
  z: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  halfLength: number;
  thickness: number;
  height: number;
  age: number;
  duration: number;
  alive: boolean;
}

export type CastFailure = 'no-element' | 'no-mana';

export interface CastAttempt {
  ok: boolean;
  reason: CastFailure | null;
  form: FormId;
  element: ElementId | null;
  mana: number;
}

export function attemptCast(state: LoadoutState): CastAttempt {
  const form = state.form;
  const def = FORMS[form];
  if (state.armed === null) {
    return { ok: false, reason: 'no-element', form, element: null, mana: state.mana };
  }
  if (state.mana < def.manaCost) {
    return { ok: false, reason: 'no-mana', form, element: null, mana: state.mana };
  }
  state.mana -= def.manaCost;
  return { ok: true, reason: null, form, element: state.armed, mana: state.mana };
}

export function regenMana(state: LoadoutState, dt: number): number {
  const { max, regenPerSecond } = CONFIG.mana;
  state.mana = Math.min(max, state.mana + regenPerSecond * Math.max(0, dt));
  return state.mana;
}

export function createBolt(
  id: number,
  element: ElementId,
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
): BoltProjectile {
  const config = CONFIG.spells.bolt;
  const length = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / length;
  const nz = dirZ / length;
  return {
    id,
    element,
    x: x + nx * config.spawnOffset,
    y: config.height,
    z: z + nz * config.spawnOffset,
    dirX: nx,
    dirZ: nz,
    speed: config.speed,
    age: 0,
    maxAge: config.lifetime,
    radius: config.radius,
    damage: config.damage,
    alive: true,
  };
}

export function updateBolt(bolt: BoltProjectile, dt: number): void {
  if (!bolt.alive) return;
  const step = Math.max(0, dt);
  bolt.x += bolt.dirX * bolt.speed * step;
  bolt.z += bolt.dirZ * bolt.speed * step;
  bolt.age += step;
  if (bolt.age >= bolt.maxAge) {
    bolt.alive = false;
    return;
  }
  const limit = CONFIG.arena.floorRadius + 2;
  if (Math.hypot(bolt.x, bolt.z) > limit) bolt.alive = false;
}

export function createNova(element: ElementId, x: number, z: number): NovaCast {
  const config = CONFIG.spells.nova;
  return { element, x, z, radius: config.radius, damage: config.damage };
}

export function createWall(
  id: number,
  element: ElementId,
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
): WallBarrier {
  const config = CONFIG.spells.wall;
  const length = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / length;
  const nz = dirZ / length;
  let cx = x + nx * config.distance;
  let cz = z + nz * config.distance;
  const maxCenter = CONFIG.arena.playRadius - 1;
  const centerDist = Math.hypot(cx, cz);
  if (centerDist > maxCenter) {
    cx = (cx / centerDist) * maxCenter;
    cz = (cz / centerDist) * maxCenter;
  }
  return {
    id,
    element,
    x: cx,
    z: cz,
    nx,
    nz,
    tx: -nz,
    tz: nx,
    halfLength: config.length / 2,
    thickness: config.thickness,
    height: config.height,
    age: 0,
    duration: config.duration,
    alive: true,
  };
}

export function updateWall(wall: WallBarrier, dt: number): void {
  if (!wall.alive) return;
  wall.age += Math.max(0, dt);
  if (wall.age >= wall.duration) wall.alive = false;
}

export function pointInWall(wall: WallBarrier, x: number, z: number, radius = 0): boolean {
  if (!wall.alive) return false;
  const rx = x - wall.x;
  const rz = z - wall.z;
  const along = rx * wall.tx + rz * wall.tz;
  const normal = rx * wall.nx + rz * wall.nz;
  return (
    Math.abs(along) <= wall.halfLength + radius &&
    Math.abs(normal) <= wall.thickness / 2 + radius
  );
}

export function pointHitsTarget(
  px: number,
  pz: number,
  radius: number,
  tx: number,
  tz: number,
  targetRadius: number,
): boolean {
  const reach = radius + targetRadius;
  const dx = px - tx;
  const dz = pz - tz;
  return dx * dx + dz * dz <= reach * reach;
}

export function novaHitsTarget(
  nova: NovaCast,
  tx: number,
  tz: number,
  targetRadius: number,
): boolean {
  return pointHitsTarget(nova.x, nova.z, nova.radius, tx, tz, targetRadius);
}
