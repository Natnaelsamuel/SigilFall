import * as THREE from 'three';
import { CONFIG } from '../config';
import type { PlayerState } from '../core/movement';
import { damageEnemy } from '../enemies/enemy';
import type { ShotPullZone } from '../enemies/enemyShots';
import type { DummyState } from '../enemies/dummy';
import type { LabEffectContext, LabEffectHandle } from '../fx/lab/labTypes';
import { SpellLights } from '../fx/spellLights';
import { talentsFor, type Profile } from '../progression/profile';
import { directionTo } from './aim';
import { EffectPool } from './effectPool';
import { ArcSystem } from './arcSystem';
import {
  configureSkybreak,
  configureStarfall,
  configureStormstep,
  configureTitan,
  computeStormstepPlacement,
  performSupernova,
  prepareTitan,
  singularityZones,
  updateStarfallHold,
} from './castSetup';
import { processCast } from './castEvents';
import {
  baseCast,
  type ActiveCast,
  type CastRuntime,
  type SpellFeedback,
  type Transient,
} from './castState';
import {
  COMBO_NAMES,
  findStarfallFracture,
  findSupernovaSingularity,
  findThrowSingularity,
  type FractureZone,
} from './combos';
import { createCooldowns, isReady, startCooldown, tickCooldowns, type CooldownMap } from './cooldowns';
import { clampArena } from './rules';
import { spellByKey, spellBySigil, type SpellDefinition } from './spells';
import type { SigilId, SpellKey } from './types';

export type { SpellFeedback } from './castState';

export interface SpellSoundHooks {
  cast?(key: SpellKey): void;
  impact?(key: SpellKey, x: number, z: number): void;
  freeze?(x: number, z: number): void;
  stormHit?(x: number, z: number): void;
  arcFire?(empowered: boolean): void;
  arcHit?(empowered: boolean, x: number, z: number): void;
}

export interface SpellBossTarget {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly alive: boolean;
  readonly awakened: boolean;
  breakShieldByCombo(name: string): void;
  takeDamage(amount: number): number;
}

export class SpellSystem implements CastRuntime {
  readonly cooldowns: CooldownMap = createCooldowns();
  readonly cooldownTotals: CooldownMap = { ...CONFIG.magic.cooldowns };
  private clearedWaves = 0;
  private profile: Profile = { xp: 0, learned: [] };
  readonly casts: ActiveCast[] = [];
  readonly dummies: DummyState[];
  readonly feedback: SpellFeedback;
  private readonly transients: Transient[] = [];
  readonly effects = new EffectPool();
  readonly lights: SpellLights;
  private readonly arcs: ArcSystem;
  private boss: SpellBossTarget | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    dummies: DummyState[],
    feedback: SpellFeedback,
    readonly pixelRatio: number,
    private readonly sounds?: SpellSoundHooks,
  ) {
    this.lights = new SpellLights(scene);
    this.dummies = dummies;
    this.feedback = feedback;
    this.arcs = new ArcSystem(
      scene,
      (arc, dummy) => {
        const dmg = CONFIG.magic.arc.damage * (arc.empowered ? 2.4 : 1);
        const tint = arc.empowered ? 0xffd275 : 0xbfe9ff;
        this.dealDamage(dummy, dmg, arc.x, arc.z, tint);
        this.sounds?.arcHit?.(arc.empowered === true, arc.x, arc.z);
        if (arc.empowered) this.feedback.status('RESONANCE BOLT');
      },
      (x, z) => this.feedback.impact(0.32, x, 1.35, z),
      (arc) => {
        if (!this.boss?.awakened || !this.boss.alive) return false;
        const hitR = this.boss.radius + (arc.empowered ? 0.85 : 0.45);
        if (Math.hypot(arc.x - this.boss.x, arc.z - this.boss.z) > hitR) return false;
        const dmg = CONFIG.magic.arc.damage * (arc.empowered ? 2.4 : 1);
        this.boss.takeDamage(dmg);
        this.sounds?.arcHit?.(arc.empowered === true, arc.x, arc.z);
        if (arc.empowered) this.feedback.status('RESONANCE BOLT');
        return true;
      },
    );
  }

  setBoss(boss: SpellBossTarget | null): void {
    this.boss = boss;
  }

  setProfile(profile: Profile): void {
    this.profile = profile;
  }

  get cooldownBonus(): number {
    return this.clearedWaves * CONFIG.progression.cooldownPercentPerWave;
  }

  onWaveCleared(wave: number): void {
    if (wave <= this.clearedWaves || wave > CONFIG.enemies.waves.length) return;
    this.clearedWaves = wave;
    for (const key of Object.keys(this.cooldowns) as SpellKey[]) {
      const duration = CONFIG.magic.cooldowns[key] * (1 - this.cooldownBonus / 100);
      this.cooldowns[key] *= duration / this.cooldownTotals[key];
      this.cooldownTotals[key] = duration;
    }
  }

  // Combo notifications can precede their impacts by seconds. Only an actual
  // hit opens the shield, and the breaking hit counts in the damage window.
  dealAreaDamage(x: number, z: number, radius: number, amount: number, combo?: string): void {
    if (!this.boss?.awakened || !this.boss.alive || amount <= 0) return;
    if (Math.hypot(this.boss.x - x, this.boss.z - z) <= radius + this.boss.radius) {
      if (combo) this.boss.breakShieldByCombo(combo);
      this.boss.takeDamage(amount);
    }
  }

  strikeBoss(cast: ActiveCast): void {
    if (!this.boss?.awakened || !this.boss.alive) return;
    const dx = cast.stormEndX - cast.stormStartX;
    const dz = cast.stormEndZ - cast.stormStartZ;
    const dot = (this.boss.x - cast.stormStartX) * dx + (this.boss.z - cast.stormStartZ) * dz;
    const t = THREE.MathUtils.clamp(dot / Math.max(0.001, dx * dx + dz * dz), 0, 1);
    const cfg = CONFIG.magic.stormstep;
    const improved = CONFIG.progression.talents.stormstep;
    this.dealAreaDamage(cast.stormStartX + dx * t, cast.stormStartZ + dz * t,
      cast.talents.reach ? improved.corridor : cfg.corridor,
      cast.talents.power ? improved.damage : cfg.damage, cast.chained ? COMBO_NAMES.chainTempest : undefined);
  }

  fireArc(aimX: number, aimZ: number, player: PlayerState): void {
    const dir = directionTo(player.x, player.z, aimX, aimZ, Math.sin(player.facing), Math.cos(player.facing));
    player.facing = Math.atan2(dir.x, dir.z);
    const empowered = this.arcs.fire(player.x, player.z, dir.x, dir.z);
    this.sounds?.arcFire?.(empowered);
  }

  castBySigil(sigil: SigilId, aimX: number, aimZ: number, player: PlayerState): boolean {
    return this.cast(spellBySigil(sigil).key, aimX, aimZ, player);
  }

  cast(key: SpellKey, aimX: number, aimZ: number, player: PlayerState): boolean {
    const spell = spellByKey(key);
    if (!isReady(this.cooldowns, key)) {
      this.feedback.status(`${spell.name} cooling · ${this.cooldowns[key].toFixed(1)}s`);
      return false;
    }
    const aim = clampArena(aimX, aimZ);
    const dir = directionTo(player.x, player.z, aim.x, aim.z, Math.sin(player.facing), Math.cos(player.facing));
    player.facing = Math.atan2(dir.x, dir.z);
    switch (key) {
      case 'starfall':
        configureStarfall(this.spawn(spell, aim.x, aim.z, 0, 1), this);
        break;
      case 'singularity':
        this.spawn(spell, aim.x, aim.z, 0, 1);
        break;
      case 'stormstep': {
        const place = computeStormstepPlacement(player.x, player.z, aim.x, aim.z, dir.x, dir.z);
        const cast = this.spawn(spell, place.x, place.z, place.yaw, place.scale);
        configureStormstep(cast, aim.x, aim.z, dir, player, this);
        break;
      }
      case 'titanHand': {
        const prep = prepareTitan(aim.x, aim.z, dir, this);
        const cast = this.spawn(spell, prep.throwInfo.originX, prep.throwInfo.originZ, prep.throwInfo.yaw, 1);
        configureTitan(cast, prep, this);
        break;
      }
      case 'timeFracture':
        this.spawn(spell, aim.x, aim.z, 0, 1);
        break;
      case 'skybreak':
        configureSkybreak(this.spawn(spell, aim.x, aim.z, 0, 1), this);
        break;
    }
    startCooldown(this.cooldowns, key, this.cooldownTotals);
    this.feedback.status(spell.name);
    this.sounds?.cast?.(key);
    return true;
  }

  update(dt: number, elapsed: number, player: PlayerState): void {
    tickCooldowns(this.cooldowns, dt);
    this.arcs.update(dt, elapsed, this.dummies);
    for (let i = this.transients.length - 1; i >= 0; i--) {
      const entry = this.transients[i];
      entry.time += dt;
      entry.handle.update(entry.time, dt);
      if (entry.time >= entry.duration) {
        this.lights.release(entry.handle.group);
        entry.handle.dispose();
        this.transients.splice(i, 1);
      }
    }
    for (const cast of this.casts) {
      if (cast.dead) continue;
      updateStarfallHold(cast, this);
      if (cast.key === 'starfall' && cast.holdFracture?.shattered) cast.holdFracture = null;
      const advance = !(cast.key === 'starfall' && cast.holdFracture && cast.time >= cast.holdAt);
      if (advance) {
        cast.time += dt;
        if (cast.key === 'starfall' && cast.holdFracture && cast.time > cast.holdAt) cast.time = cast.holdAt;
      }
      const wasImpacted = cast.impacted;
      const wasCaptured = cast.captured;
      const wasShattered = cast.shattered;
      const wasLiftedDone = cast.liftedDone;
      const hitIndexBefore = cast.hitIndex;
      processCast(cast, dt, player, this);
      if (cast.key === 'stormstep' && cast.hitIndex > hitIndexBefore) {
        const hits = cast.hitIndex - hitIndexBefore;
        for (let h = 0; h < hits; h++) this.sounds?.stormHit?.(cast.x, cast.z);
      }
      if (cast.key === 'timeFracture' && cast.captured && !wasCaptured) {
        this.sounds?.freeze?.(cast.x, cast.z);
      }
      if (cast.key === 'timeFracture' && cast.shattered && !wasShattered) {
        this.sounds?.impact?.(cast.key, cast.x, cast.z);
      } else if (cast.key !== 'timeFracture' && cast.impacted && !wasImpacted) {
        this.sounds?.impact?.(cast.key, cast.x, cast.z);
      }
      if (cast.key === 'skybreak' && cast.liftedDone && !wasLiftedDone) {
        this.sounds?.impact?.(cast.key, cast.x, cast.z);
      }
      if (cast.time >= cast.spell.effect.duration) cast.dead = true;
      if (!cast.dead) cast.handle.update(cast.time, advance ? dt : 0);
    }
    for (let i = this.casts.length - 1; i >= 0; i--) {
      if (!this.casts[i].dead) continue;
      this.disposeCast(this.casts[i]);
      this.casts.splice(i, 1);
    }
  }

  reset(): void {
    for (const cast of this.casts) this.disposeCast(cast);
    this.casts.length = 0;
    for (const entry of this.transients) {
      this.lights.release(entry.handle.group);
      entry.handle.dispose();
    }
    this.transients.length = 0;
    Object.assign(this.cooldowns, createCooldowns());
    Object.assign(this.cooldownTotals, CONFIG.magic.cooldowns);
    this.clearedWaves = 0;
    this.arcs.reset();
  }

  dispose(): void {
    this.reset();
    this.arcs.dispose();
    this.lights.dispose();
    this.effects.dispose();
  }

  isFrozen(dummy: DummyState): boolean {
    return this.casts.some(
      (cast) => cast.key === 'timeFracture' && !cast.shattered && cast.frozenIds.includes(dummy.id),
    );
  }

  isGrabbed(dummy: DummyState): boolean {
    const grace = CONFIG.magic.titanHand.grabGrace;
    return this.casts.some(
      (cast) =>
        cast.key === 'titanHand' &&
        cast.titanTarget === dummy &&
        cast.time < CONFIG.magic.titanHand.slamTime + grace,
    );
  }

  getSingularityPullZones(): ShotPullZone[] {
    const cfg = CONFIG.magic.singularity;
    const zones: ShotPullZone[] = [];
    for (const cast of this.casts) {
      if (cast.key !== 'singularity' || cast.supernova) continue;
      if (cast.time >= cfg.pullStart && cast.time < cfg.burstTime) {
        const shots = cast.talents.reach ? CONFIG.progression.talents.singularity : cfg;
        zones.push({
          x: cast.x,
          z: cast.z,
          radius: cfg.pullRadius,
          absorbRadius: shots.shotAbsorbRadius,
          pullSpeed: shots.shotPullSpeed,
        });
      } else if (cast.time >= cfg.burstTime && cast.time < cfg.burstTime + cfg.shotBurstWindow) {
        zones.push({
          x: cast.x,
          z: cast.z,
          radius: cfg.burstRadius,
          absorbRadius: cfg.burstRadius,
          pullSpeed: 0,
        });
      }
    }
    return zones;
  }

  dealDamage(dummy: DummyState, amount: number, fromX: number, fromZ: number, tint: number): number {
    if (!dummy.alive || amount <= 0) return 0;
    for (const cast of this.casts) {
      if (cast.key !== 'timeFracture' || cast.shattered) continue;
      if (!cast.frozenIds.includes(dummy.id)) continue;
      cast.storedDamage.set(dummy.id, (cast.storedDamage.get(dummy.id) ?? 0) + amount);
      dummy.hitFlash = CONFIG.training.dummyHitFlash;
      dummy.hitTint = tint;
      return 0;
    }
    return damageEnemy(dummy, amount, fromX, fromZ, tint, {
      lifted: dummy.liftY > 0.05 || this.isLiftedByCast(dummy),
      grabbed: this.isGrabbed(dummy),
      timeFrozen: false,
    });
  }

  private isLiftedByCast(dummy: DummyState): boolean {
    const liftStart = CONFIG.magic.skybreak.liftStart;
    return this.casts.some(
      (cast) =>
        cast.key === 'skybreak' &&
        cast.time >= liftStart &&
        cast.liftedIds.includes(dummy.id),
    );
  }

  addTransient(handle: LabEffectHandle, duration: number, x: number, z: number): void {
    handle.group.position.set(x, 0, z);
    this.lights.track(handle.group);
    this.scene.add(handle.group);
    this.transients.push({ handle, time: 0, duration });
  }

  findFractureCast(x: number, z: number): ActiveCast | null {
    const fractures = this.casts.filter((cast) => cast.key === 'timeFracture' && !cast.shattered);
    const zones: FractureZone[] = fractures.map((cast) => ({
      x: cast.x,
      z: cast.z,
      radius: CONFIG.magic.timeFracture.radius * cast.scale,
      time: cast.time,
      shatterTime: CONFIG.magic.timeFracture.shatterTime,
      shattered: cast.shattered,
    }));
    const index = findStarfallFracture(x, z, zones);
    return index >= 0 ? fractures[index] : null;
  }

  findSupernovaTarget(x: number, z: number): ActiveCast | null {
    const singularities = this.casts.filter((cast) => cast.key === 'singularity');
    const index = findSupernovaSingularity(x, z, singularityZones(this.casts));
    return index >= 0 ? singularities[index] ?? null : null;
  }

  findThrowSingularity(target: DummyState): ActiveCast | null {
    const singularities = this.casts.filter((cast) => cast.key === 'singularity');
    const index = findThrowSingularity(target.x, target.z, singularityZones(this.casts));
    return index >= 0 ? singularities[index] ?? null : null;
  }

  collectLiftedIds(): number[] {
    const ids: number[] = [];
    const cfg = CONFIG.magic.skybreak;
    for (const cast of this.casts) {
      if (cast.key !== 'skybreak' || cast.liftedDone) continue;
      if (cast.time < cfg.liftStart || cast.time >= cfg.slamTime) continue;
      ids.push(...cast.liftedIds);
    }
    return ids;
  }

  triggerSupernova(sing: ActiveCast): void {
    performSupernova(sing, this);
  }

  private spawn(spell: SpellDefinition, x: number, z: number, yaw: number, scale: number): ActiveCast {
    // Freeze choices at cast time so learning mid-flight only affects future spells.
    const talents = talentsFor(this.profile, spell.key);
    if (talents.reach) {
      const upgrades = CONFIG.progression.talents;
      if (spell.key === 'starfall') scale = upgrades.starfall.radius / CONFIG.magic.starfall.radius;
      if (spell.key === 'timeFracture') scale = upgrades.timeFracture.radius / CONFIG.magic.timeFracture.radius;
      if (spell.key === 'skybreak') scale = upgrades.skybreak.radiusScale;
    }
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const ctx: LabEffectContext = {
      pixelRatio: this.pixelRatio,
      impact: (strength, lx = 0, ly = 1.2, lz = 0) => {
        const wx = x + scale * (cos * lx + sin * lz);
        const wz = z + scale * (-sin * lx + cos * lz);
        this.feedback.impact(strength, wx, ly, wz);
      },
      rumble: (strength) => this.feedback.rumble(strength),
    };
    const handle = this.effects.acquire(spell, ctx);
    handle.group.position.set(x, 0, z);
    handle.group.rotation.y = yaw;
    handle.group.scale.set(scale, 1, scale);
    this.lights.track(handle.group);
    this.scene.add(handle.group);
    handle.update(0, 0);
    const cast = baseCast(spell, x, z, yaw, scale, handle);
    cast.talents = talents;
    this.casts.push(cast);
    return cast;
  }

  private disposeCast(cast: ActiveCast): void {
    if (cast.key === 'skybreak' && !cast.liftedDone) {
      for (const id of cast.liftedIds) {
        const dummy = this.dummies.find((entry) => entry.id === id);
        if (dummy) dummy.liftY = 0;
      }
    }
    this.lights.release(cast.handle.group);
    this.effects.release(cast.key, cast.handle);
  }
}
