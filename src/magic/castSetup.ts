import { CONFIG } from '../config';
import type { PlayerState } from '../core/movement';
import { createChainBolts } from '../fx/chainBolts';
import { STRIKE_FRACTIONS, hitTimeFor } from '../fx/lab/stormstepShared';
import { createSupernova, SUPERNOVA_DURATION } from '../fx/supernova';
import type { DummyState } from '../enemies/dummy';
import { COMBO_NAMES, type SingularityZone } from './combos';
import { computeTitanThrow, selectStormstepTargets, selectTitanTarget, targetsInRadius } from './rules';
import type { TitanThrow } from './rules';
import type { ActiveCast, CastRuntime } from './castState';

export interface StormstepPlacement {
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

export function computeStormstepPlacement(
  playerX: number,
  playerZ: number,
  aimX: number,
  aimZ: number,
  dirX: number,
  dirZ: number,
): StormstepPlacement {
  const cfg = CONFIG.magic.stormstep;
  const yaw = Math.atan2(-dirZ, dirX);
  const dist = Math.hypot(aimX - playerX, aimZ - playerZ);
  const scale = Math.max(0.35, Math.min(1.3, dist / cfg.pathLength));
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const sx = scale * cfg.pathStartX;
  const sz = scale * cfg.pathStartZ;
  return {
    x: playerX - (cos * sx + sin * sz),
    z: playerZ - (-sin * sx + cos * sz),
    yaw,
    scale,
  };
}

export function configureStarfall(cast: ActiveCast, runtime: CastRuntime): void {
  const fracture = runtime.findFractureCast(cast.x, cast.z);
  if (!fracture) return;
  cast.holdFracture = fracture;
  cast.holdAt = CONFIG.magic.starfall.holdTime;
  cast.starfallMultiplier = CONFIG.magic.combos.starfallMultiplier;
  cast.starfallCombo = true;
  runtime.feedback.combo(COMBO_NAMES.stasisStar);
}

export function configureStormstep(
  cast: ActiveCast,
  aimX: number,
  aimZ: number,
  dir: { x: number; z: number },
  player: PlayerState,
  runtime: CastRuntime,
): void {
  const liftedIds = runtime.collectLiftedIds();
  const { targets, chained } = selectStormstepTargets(
    runtime.dummies,
    player.x,
    player.z,
    dir.x,
    dir.z,
    liftedIds,
    cast.talents.reach,
  );
  cast.targets = targets;
  cast.stormStartX = player.x;
  cast.stormStartZ = player.z;
  cast.chained = chained;
  cast.hitTimes = targets.map((_, i) =>
    hitTimeFor(STRIKE_FRACTIONS[Math.min(i, STRIKE_FRACTIONS.length - 1)]),
  );
  cast.stormEndX = aimX;
  cast.stormEndZ = aimZ;
  if (!chained) return;
  const origin = { x: player.x, y: 1.35, z: player.z };
  const points = targets.map((dummy) => ({ x: dummy.x, y: 1.4 + dummy.liftY, z: dummy.z }));
  runtime.addTransient(createChainBolts(origin, points), 0.8, 0, 0);
  runtime.feedback.combo(COMBO_NAMES.chainTempest);
}

export interface TitanPrep {
  target: DummyState | null;
  throwInfo: TitanThrow;
  sing: ActiveCast | null;
}

export function prepareTitan(
  aimX: number,
  aimZ: number,
  dir: { x: number; z: number },
  runtime: CastRuntime,
): TitanPrep {
  const target = selectTitanTarget(runtime.dummies, aimX, aimZ);
  const sing = target ? runtime.findThrowSingularity(target) : null;
  const throwInfo = computeTitanThrow(
    runtime.dummies,
    target,
    aimX,
    aimZ,
    dir.x,
    dir.z,
    sing ? { x: sing.x, z: sing.z } : null,
  );
  return { target, throwInfo, sing };
}

export function configureTitan(cast: ActiveCast, prep: TitanPrep, runtime: CastRuntime): void {
  cast.titanTarget = prep.target;
  cast.titanSlamX = prep.throwInfo.slamX;
  cast.titanSlamZ = prep.throwInfo.slamZ;
  if (!prep.throwInfo.combo || !prep.sing) return;
  prep.sing.doubled = true;
  runtime.feedback.combo(COMBO_NAMES.singularSlam);
}

export function configureSkybreak(cast: ActiveCast, runtime: CastRuntime): void {
  const radius = CONFIG.magic.skybreak.liftRadius * cast.scale;
  for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, radius)) {
    if (runtime.isFrozen(dummy)) continue;
    cast.liftedIds.push(dummy.id);
    cast.liftOrigins.set(dummy.id, { x: dummy.x, z: dummy.z });
  }
}

export function updateStarfallHold(cast: ActiveCast, runtime: CastRuntime): void {
  if (cast.key !== 'starfall' || cast.starfallCombo || cast.time >= CONFIG.magic.starfall.impactTime) return;
  const fracture = runtime.findFractureCast(cast.x, cast.z);
  if (!fracture) return;
  cast.holdFracture = fracture;
  cast.holdAt = Math.min(
    CONFIG.magic.starfall.impactTime - 0.01,
    Math.max(cast.time, CONFIG.magic.starfall.holdTime),
  );
  cast.starfallMultiplier = CONFIG.magic.combos.starfallMultiplier;
  cast.starfallCombo = true;
  runtime.feedback.combo(COMBO_NAMES.stasisStar);
}

export function singularityZones(casts: readonly ActiveCast[]): SingularityZone[] {
  return casts
    .filter((cast) => cast.key === 'singularity')
    .map((cast) => ({
      x: cast.x,
      z: cast.z,
      time: cast.time,
      burstTime: CONFIG.magic.singularity.burstTime,
      supernova: cast.supernova,
    }));
}

export function performSupernova(sing: ActiveCast, runtime: CastRuntime): void {
  sing.supernova = true;
  sing.dead = true;
  const cfg = CONFIG.magic.combos;
  const damage = sing.talents.mastery ? CONFIG.progression.talents.singularity.supernovaDamage : cfg.supernovaDamage;
  const handle = createSupernova(cfg.supernovaRadius, runtime.pixelRatio);
  runtime.addTransient(handle, SUPERNOVA_DURATION, sing.x, sing.z);
  for (const dummy of runtime.dummies) {
    runtime.dealDamage(dummy, damage, sing.x, sing.z, 0xffd27a);
  }
  runtime.dealAreaDamage?.(sing.x, sing.z, cfg.supernovaRadius, damage, COMBO_NAMES.supernova);
  runtime.feedback.combo(COMBO_NAMES.supernova);
  runtime.feedback.impact(3.0, sing.x, 2, sing.z);
}
