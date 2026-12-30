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

function aftershock(
  cast: ActiveCast, runtime: CastRuntime, time: number, x: number, z: number, radius: number, damage: number,
): void {
  if (!cast.talents.mastery || cast.echoed || cast.time < time) return;
  cast.echoed = true;
  for (const dummy of targetsInRadius(runtime.dummies, x, z, radius)) {
    runtime.dealDamage(dummy, damage, x, z, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(x, z, radius, damage);
  runtime.feedback.impact(0.65, x, 0.35, z);
}

function processStarfall(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.starfall;
  const upgrade = CONFIG.progression.talents.starfall;
  const radius = cfg.radius * cast.scale;
  if (cast.time < cfg.impactTime) return;
  if (cast.impacted) {
    aftershock(cast, runtime, cfg.impactTime + upgrade.echoDelay, cast.x, cast.z, radius, upgrade.echoDamage);
    return;
  }
  cast.impacted = true;
  const damage = (cast.talents.power ? upgrade.damage : cfg.damage) * cast.starfallMultiplier;
  for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, radius)) {
    runtime.dealDamage(dummy, damage, cast.x, cast.z, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(cast.x, cast.z, radius, damage,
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
  const damage = (cast.talents.power ? CONFIG.progression.talents.singularity.damage : cfg.damage) * multiplier;
  for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, cfg.burstRadius)) {
    runtime.dealDamage(dummy, damage, cast.x, cast.z, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(cast.x, cast.z, cfg.burstRadius, damage,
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
      const stats = cast.talents.power ? CONFIG.progression.talents.stormstep : CONFIG.magic.stormstep;
      runtime.dealDamage(target, stats.damage, cast.x, cast.z, cast.spell.tint);
    }
    cast.hitIndex++;
  }
  if (!cast.stormMoved && cast.time >= CONFIG.magic.stormstep.releaseEnd) {
    cast.stormMoved = true;
    if (cast.talents.mastery) player.dashCooldown = 0;
    const end = clampArena(cast.stormEndX, cast.stormEndZ);
    player.x = end.x;
    player.z = end.z;
    player.vx = 0;
    player.vz = 0;
  }
}

function processTitan(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.titanHand;
  const upgrade = CONFIG.progression.talents.titanHand;
  const radius = cast.talents.reach ? upgrade.slamRadius : cfg.slamRadius;
  if (cast.time < cfg.slamTime) return;
  if (cast.impacted) {
    aftershock(cast, runtime, cfg.slamTime + upgrade.aftershockDelay,
      cast.titanSlamX, cast.titanSlamZ, radius, upgrade.aftershockDamage);
    return;
  }
  cast.impacted = true;
  if (cast.titanTarget && cast.titanTarget.alive) {
    const damage = cast.talents.power ? upgrade.grabDamage : cfg.grabDamage;
    runtime.dealDamage(cast.titanTarget, damage, cast.x, cast.z, cast.spell.tint);
  }
  for (const dummy of targetsInRadius(runtime.dummies, cast.titanSlamX, cast.titanSlamZ, radius)) {
    if (dummy === cast.titanTarget) continue;
    runtime.dealDamage(dummy, cfg.slamDamage, cast.titanSlamX, cast.titanSlamZ, cast.spell.tint);
  }
  runtime.dealAreaDamage?.(cast.titanSlamX, cast.titanSlamZ, radius, cfg.slamDamage);
}

function processTimeFracture(cast: ActiveCast, runtime: CastRuntime): void {
  const cfg = CONFIG.magic.timeFracture;
  if (!cast.captured && cast.time >= cfg.freezeStart) {
    cast.captured = true;
    cast.frozenIds = freezeTargets(runtime.dummies, cast.x, cast.z, cfg.radius * cast.scale);
  }
  if (cast.shattered || cast.time < cfg.shatterTime) return;
  cast.shattered = true;
  const upgrade = CONFIG.progression.talents.timeFracture;
  const multiplier = cast.talents.power ? upgrade.storedMultiplier : cfg.storedMultiplier;
  for (const id of cast.frozenIds) {
    const dummy = runtime.dummies.find((entry) => entry.id === id);
    if (!dummy || !dummy.alive) continue;
    const stored = cast.storedDamage.get(id) ?? 0;
    const damage = stored * multiplier + (cast.talents.mastery ? upgrade.shatterDamage : 0);
    if (damage > 0) {
      damageEnemy(dummy, damage, cast.x, cast.z, cast.spell.tint, {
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
  const upgrade = CONFIG.progression.talents.skybreak;
  const lifted = cast.liftedIds
    .map((id) => runtime.dummies.find((dummy) => dummy.id === id))
    .filter((dummy): dummy is NonNullable<typeof dummy> => !!dummy && dummy.alive);
  if (cast.talents.mastery && !cast.impacted && cast.time >= cfg.liftStart) {
    cast.impacted = true;
    for (const dummy of lifted) runtime.dealDamage(dummy, upgrade.liftDamage, cast.x, cast.z, cast.spell.tint);
    runtime.dealAreaDamage?.(cast.x, cast.z, cfg.liftRadius * cast.scale, upgrade.liftDamage);
    runtime.feedback.impact(0.45, cast.x, 0.5, cast.z);
  }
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
    const damage = cast.talents.power ? upgrade.damage : cfg.damage;
    const radius = cfg.slamRadius * cast.scale;
    for (const dummy of targetsInRadius(runtime.dummies, cast.x, cast.z, radius)) {
      runtime.dealDamage(dummy, damage, cast.x, cast.z, cast.spell.tint);
    }
    runtime.dealAreaDamage?.(cast.x, cast.z, radius, damage);
  }
}
