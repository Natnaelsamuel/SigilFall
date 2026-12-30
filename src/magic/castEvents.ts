import { CONFIG } from '../config';
import type { PlayerState } from '../core/movement';
import { damageEnemy } from '../enemies/enemy';
import { easeInCubic, easeOutCubic, segment } from '../fx/easing';
import type { ActiveCast, CastRuntime } from './castState';
import { COMBO_NAMES } from './combos';
import { clampArena, freezeTargets, targetsInRadius } from './rules';

export function processCast(cast: ActiveCast, dt: number, player: PlayerState, runtime: CastRuntime): void {
  switch (cast.key) {
    case 'starfall':
      processStarfall(cast, runtime);
      break;
    case 'singularity':
      processSingularity(cast, dt, runtime);
      break;
    case 'stormstep':
      processStormstep(cast, player, runtime);
      break;
    case 'titanHand':
      processTitan(cast, runtime);
      break;
    case 'timeFracture':
      processTimeFracture(cast, runtime);
      break;
    case 'skybreak':
      processSkybreak(cast, runtime);
      break;
  }
}

function processStarfall(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.starfall;
  if (cast.impacted || cast.time < cfg.impactTime) return;
  cast.impacted = true;
  const damage = cfg.damage * cast.starfallMultiplier;
  for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, cfg.radius)) {
    runtime.dealDamage(dummy, damage, cast.x, cast.z, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(cast.x, cast.z, cfg.radius, damage,
    cast.starfallCombo ? COMBO_NAMES.stasisStar : undefined);
  if (cast.starfallMultiplier > 1) return;
  const sing = runtime.findSupernovaTarget(cast.x, cast.z);
  if (sing) runtime.triggerSupernova(sing);
}

function processSingularity(cast: ActiveCast, dt: number, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.singularity;
  if (cast.time >= cfg.pullStart && cast.time < cfg.burstTime) {
    const k = 1 - Math.exp(-cfg.pullStrength * dt);
    for (const dummy of runtime.dummies) {
      if (!dummy.alive || runtime.isFrozen(dummy)) continue;
      const dist = Math.hypot(dummy.x - cast.x, dummy.z - cast.z);
      if (dist > cfg.pullRadius || dist < 0.05) continue;
      const next = clampArena(dummy.x + (cast.x - dummy.x) * k, dummy.z + (cast.z - dummy.z) * k);
      dummy.x = next.x;
      dummy.z = next.z;
    }
  }
  if (cast.impacted || cast.time < cfg.burstTime) return;
  cast.impacted = true;
  const multiplier = cast.doubled ? CONFIG.magic.combos.singularityMultiplier : 1;
  for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, cfg.burstRadius)) {
    runtime.dealDamage(dummy, cfg.damage * multiplier, cast.x, cast.z, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(cast.x, cast.z, cfg.burstRadius, cfg.damage * multiplier,
    cast.doubled ? COMBO_NAMES.singularSlam : undefined);
}

function processStormstep(cast: ActiveCast, player: PlayerState, runtime: CastRuntime): void {
  if (!cast.impacted && cast.time >= CONFIG.magic.stormstep.windup) {
    cast.impacted = true;
    runtime.strikeBoss?.(cast);
  }
  while (cast.hitIndex < cast.targets.length && cast.time >= cast.hitTimes[cast.hitIndex]) {
    const target = cast.targets[cast.hitIndex];
    if (target.alive) {
      runtime.dealDamage(target, CONFIG.magic.stormstep.damage, cast.x, cast.z, cast.spell.tint);
    }
    cast.hitIndex++;
  }
  if (!cast.stormMoved && cast.time >= CONFIG.magic.stormstep.releaseEnd) {
    cast.stormMoved = true;
    const end = clampArena(cast.stormEndX, cast.stormEndZ);
    player.x = end.x;
    player.z = end.z;
    player.vx = 0;
    player.vz = 0;
  }
}

function processTitan(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.titanHand;
  if (cast.impacted || cast.time < cfg.slamTime) return;
  cast.impacted = true;
  if (cast.titanTarget && cast.titanTarget.alive) {
    runtime.dealDamage(cast.titanTarget, cfg.grabDamage, cast.x, cast.z, cast.spell.tint);
  }
  for (const dummy of targetsInRadius(runtime.dummies, cast.titanSlamX, cast.titanSlamZ, cfg.slamRadius)) {
    if (dummy === cast.titanTarget) continue;
    runtime.dealDamage(dummy, cfg.slamDamage, cast.titanSlamX, cast.titanSlamZ, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(cast.titanSlamX, cast.titanSlamZ, cfg.slamRadius, cfg.slamDamage);
}

function processTimeFracture(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.timeFracture;
  if (!cast.captured && cast.time >= cfg.freezeStart) {
    cast.captured = true;
    cast.frozenIds = freezeTargets(runtime.dummies, cast.x, cast.z, cfg.radius);
  }
  if (cast.shattered || cast.time < cfg.shatterTime) return;
  cast.shattered = true;
  for (const id of cast.frozenIds) {
    const dummy = runtime.dummies.find((entry) => entry.id === id);
    if (!dummy || !dummy.alive) continue;
    const stored = cast.storedDamage.get(id) ?? 0;
    if (stored > 0) {
      damageEnemy(dummy, stored * cfg.storedMultiplier, cast.x, cast.z, cast.spell.tint, {
        lifted: false,
        grabbed: false,
        timeFrozen: true,
      });
    }
  }
  cast.frozenIds = [];
}

function processSkybreak(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.skybreak;
  const lifted = cast.liftedIds
    .map((id) => runtime.dummies.find((dummy) => dummy.id === id))
    .filter((dummy): dummy is NonNullable<typeof dummy> => !!dummy && dummy.alive);
  if (cast.time >= cfg.liftStart && cast.time < cfg.peakTime) {
    const progress = easeOutCubic(segment(cast.time, cfg.liftStart, cfg.peakTime));
    for (const dummy of lifted) {
      if (runtime.isFrozen(dummy)) continue;
      const origin = cast.liftOrigins.get(dummy.id);
      if (origin) {
        dummy.x = origin.x + (cast.x - origin.x) * progress * 0.45;
        dummy.z = origin.z + (cast.z - origin.z) * progress * 0.45;
      }
      dummy.liftY = progress * cfg.liftHeight;
    }
  } else if (cast.time >= cfg.peakTime && cast.time < cfg.slamTime) {
    const slam = easeInCubic(segment(cast.time, cfg.peakTime, cfg.slamTime));
    for (const dummy of lifted) {
      dummy.liftY = cfg.liftHeight * (1 - slam);
    }
  } else if (!cast.liftedDone && cast.time >= cfg.slamTime) {
    cast.liftedDone = true;
    for (const dummy of lifted) dummy.liftY = 0;
    for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, cfg.slamRadius)) {
      runtime.dealDamage(dummy, cfg.damage, cast.x, cast.z, cast.spell.tint);
    }
    runtime.dealAreaDamage?.(cast.x, cast.z, cfg.slamRadius, cfg.damage);
  }
}
