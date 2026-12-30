import type { DummyState } from '../enemies/dummy';
import type { LabEffectHandle } from '../fx/lab/labTypes';
import { NO_TALENTS, type SpellTalents } from '../progression/profile';
import type { SpellDefinition } from './spells';
import type { SpellKey } from './types';

export interface SpellFeedback {
  impact(strength: number, x: number, y: number, z: number): void;
  rumble(strength: number): void;
  combo(name: string): void;
  status(text: string): void;
}

export interface ActiveCast {
  spell: SpellDefinition;
  talents: SpellTalents;
  key: SpellKey;
  x: number;
  z: number;
  yaw: number;
  scale: number;
  time: number;
  handle: LabEffectHandle;
  dead: boolean;
  impacted: boolean;
  echoed: boolean;
  holdFracture: ActiveCast | null;
  holdAt: number;
  starfallMultiplier: number;
  starfallCombo: boolean;
  doubled: boolean;
  supernova: boolean;
  targets: DummyState[];
  hitTimes: number[];
  hitIndex: number;
  stormEndX: number;
  stormEndZ: number;
  stormMoved: boolean;
  stormStartX: number;
  stormStartZ: number;
  chained: boolean;
  titanTarget: DummyState | null;
  titanSlamX: number;
  titanSlamZ: number;
  frozenIds: number[];
  storedDamage: Map<number, number>;
  captured: boolean;
  shattered: boolean;
  liftedIds: number[];
  liftOrigins: Map<number, { x: number; z: number }>;
  liftedDone: boolean;
}

export interface Transient {
  handle: LabEffectHandle;
  time: number;
  duration: number;
}

export interface CastRuntime {
  readonly casts: readonly ActiveCast[];
  readonly dummies: DummyState[];
  readonly feedback: SpellFeedback;
  readonly pixelRatio: number;
  isFrozen(dummy: DummyState): boolean;
  dealDamage(dummy: DummyState, amount: number, fromX: number, fromZ: number, tint: number): number;
  dealAreaDamage?(x: number, z: number, radius: number, amount: number, combo?: string): void;
  strikeBoss?(cast: ActiveCast): void;
  addTransient(handle: LabEffectHandle, duration: number, x: number, z: number): void;
  findFractureCast(x: number, z: number): ActiveCast | null;
  findSupernovaTarget(x: number, z: number): ActiveCast | null;
  findThrowSingularity(target: DummyState): ActiveCast | null;
  collectLiftedIds(): number[];
  triggerSupernova(sing: ActiveCast): void;
}

export function baseCast(
  spell: SpellDefinition,
  x: number,
  z: number,
  yaw: number,
  scale: number,
  handle: LabEffectHandle,
): ActiveCast {
  return {
    spell,
    talents: NO_TALENTS,
    key: spell.key,
    x,
    z,
    yaw,
    scale,
    time: 0,
    handle,
    dead: false,
    impacted: false,
    echoed: false,
    holdFracture: null,
    holdAt: 0,
    starfallMultiplier: 1,
    starfallCombo: false,
    doubled: false,
    supernova: false,
    targets: [],
    hitTimes: [],
    hitIndex: 0,
    stormEndX: x,
    stormEndZ: z,
    stormMoved: false,
    stormStartX: x,
    stormStartZ: z,
    chained: false,
    titanTarget: null,
    titanSlamX: x,
    titanSlamZ: z,
    frozenIds: [],
    storedDamage: new Map(),
    captured: false,
    shattered: false,
    liftedIds: [],
    liftOrigins: new Map(),
    liftedDone: false,
  };
}
