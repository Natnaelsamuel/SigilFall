import { easeInOutCubic, easeOutCubic } from '../fx/easing';
import type { SpellKey } from '../magic/types';

export interface ArmPose {
  shoulder: [number, number, number];
  elbow: [number, number, number];
  hand: [number, number, number];
}

export interface CastPose {
  left: ArmPose;
  right: ArmPose;
  spine: [number, number, number];
  chest: [number, number, number];
  head: [number, number, number];
}

export interface CastDefinition {
  key: SpellKey;
  duration: number;
  windup: CastPose;
  strike: CastPose;
}

export interface CastSample {
  pose: CastPose;
  weight: number;
  active: boolean;
}

function arm(
  shoulder: [number, number, number],
  elbow: [number, number, number],
  hand: [number, number, number] = [0, 0, 0],
): ArmPose {
  return { shoulder, elbow, hand };
}

function pose(
  left: ArmPose,
  right: ArmPose,
  spine: [number, number, number] = [0, 0, 0],
  chest: [number, number, number] = [0, 0, 0],
  head: [number, number, number] = [0, 0, 0],
): CastPose {
  return { left, right, spine, chest, head };
}

export const REST_CAST: CastPose = pose(
  arm([0, 0, -0.08], [-0.08, 0, 0]),
  arm([0, 0, 0.08], [-0.08, 0, 0]),
);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function lerpArm(a: ArmPose, b: ArmPose, t: number): ArmPose {
  return {
    shoulder: lerp3(a.shoulder, b.shoulder, t),
    elbow: lerp3(a.elbow, b.elbow, t),
    hand: lerp3(a.hand, b.hand, t),
  };
}

function lerpPose(a: CastPose, b: CastPose, t: number): CastPose {
  return {
    left: lerpArm(a.left, b.left, t),
    right: lerpArm(a.right, b.right, t),
    spine: lerp3(a.spine, b.spine, t),
    chest: lerp3(a.chest, b.chest, t),
    head: lerp3(a.head, b.head, t),
  };
}

export const CASTS: Record<SpellKey, CastDefinition> = {
  starfall: {
    key: 'starfall',
    duration: 0.95,
    windup: pose(
      arm([-0.5, 0, -0.25], [-1.0, 0, 0], [0, 0, 0]),
      arm([0.4, 0, 0.25], [-0.6, 0, 0], [0, 0, 0]),
      [-0.04, -0.08, 0],
      [-0.04, -0.08, 0],
      [0.08, 0.1, 0],
    ),
    strike: pose(
      arm([-0.6, 0, -0.25], [-1.1, 0, 0], [0, 0, 0]),
      arm([-2.4, 0, 0.15], [-0.15, 0, 0], [-0.2, 0, 0]),
      [-0.06, 0.08, 0],
      [-0.08, 0.08, 0],
      [-0.12, -0.1, 0],
    ),
  },
  singularity: {
    key: 'singularity',
    duration: 1.05,
    windup: pose(
      arm([-0.4, 0, -0.8], [-0.9, 0, 0], [0, 0, 0]),
      arm([-0.4, 0, 0.8], [-0.9, 0, 0], [0, 0, 0]),
      [-0.03, 0, 0],
      [-0.03, 0, 0],
      [0, 0, 0],
    ),
    strike: pose(
      arm([-1.25, 0, -0.15], [-0.75, 0, 0], [0, 0, 0]),
      arm([-1.25, 0, 0.15], [-0.75, 0, 0], [0, 0, 0]),
      [-0.08, 0, 0],
      [-0.1, 0, 0],
      [0.05, 0, 0],
    ),
  },
  stormstep: {
    key: 'stormstep',
    duration: 0.85,
    windup: pose(
      arm([0.7, 0, -0.25], [-0.5, 0, 0], [0, 0, 0]),
      arm([0.7, 0, 0.25], [-0.5, 0, 0], [0, 0, 0]),
      [0.1, -0.25, 0],
      [0.08, -0.25, 0],
      [-0.06, 0.2, 0],
    ),
    strike: pose(
      arm([-1.6, 0, -0.1], [-0.2, 0, 0], [0, 0, 0]),
      arm([-0.9, 0, 0.35], [-1.1, 0, 0], [0, 0, 0]),
      [-0.12, 0.3, 0],
      [-0.1, 0.3, 0],
      [0.08, -0.22, 0],
    ),
  },
  titanHand: {
    key: 'titanHand',
    duration: 1.15,
    windup: pose(
      arm([-2.6, 0, -0.25], [-0.4, 0, 0], [0, 0, 0]),
      arm([-2.6, 0, 0.25], [-0.4, 0, 0], [0, 0, 0]),
      [-0.14, 0, 0],
      [-0.12, 0, 0],
      [-0.12, 0, 0],
    ),
    strike: pose(
      arm([-0.9, 0, -0.3], [-0.2, 0, 0], [0.2, 0, 0]),
      arm([-0.9, 0, 0.3], [-0.2, 0, 0], [0.2, 0, 0]),
      [0.28, 0, 0],
      [0.3, 0, 0],
      [-0.1, 0, 0],
    ),
  },
  timeFracture: {
    key: 'timeFracture',
    duration: 1.1,
    windup: pose(
      arm([-0.7, 0, -0.3], [-1.2, 0, 0], [0, 0, 0]),
      arm([-0.7, 0, 0.3], [-1.2, 0, 0], [0, 0, 0]),
      [-0.04, 0.06, 0],
      [-0.04, 0.06, 0],
      [0, 0, 0],
    ),
    strike: pose(
      arm([-1, 0, -1.15], [-0.5, 0, 0], [0, 0, 0]),
      arm([-1, 0, 1.15], [-0.5, 0, 0], [0, 0, 0]),
      [-0.08, -0.06, 0],
      [-0.08, -0.06, 0],
      [0.02, 0, 0],
    ),
  },
  skybreak: {
    key: 'skybreak',
    duration: 1.05,
    windup: pose(
      arm([-0.5, 0, -0.4], [-1, 0, 0], [0, 0, 0]),
      arm([-0.5, 0, 0.4], [-1, 0, 0], [0, 0, 0]),
      [0.04, 0.08, 0],
      [0.04, 0.08, 0],
      [-0.04, 0, 0],
    ),
    strike: pose(
      arm([-2.1, 0, -0.55], [-0.3, 0, 0], [0, 0, 0]),
      arm([-2.1, 0, 0.55], [-0.3, 0, 0], [0, 0, 0]),
      [-0.1, -0.1, 0],
      [-0.12, -0.1, 0],
      [-0.16, 0, 0],
    ),
  },
};

export function castFor(key: SpellKey): CastDefinition {
  return CASTS[key];
}

export function evaluateCast(def: CastDefinition, time: number): CastSample {
  const t = time / def.duration;
  if (t >= 1) return { pose: REST_CAST, weight: 0, active: false };
  const weight =
    t < 0.18
      ? easeInOutCubic(t / 0.18)
      : t < 0.78
        ? 1
        : 1 - easeInOutCubic((t - 0.78) / 0.22);

  if (t < 0.28) {
    const k = easeInOutCubic(t / 0.28);
    return { pose: lerpPose(REST_CAST, def.windup, k), weight, active: true };
  }
  if (t < 0.55) {
    const k = easeOutCubic((t - 0.28) / 0.27);
    return { pose: lerpPose(def.windup, def.strike, k), weight, active: true };
  }
  if (t < 0.72) return { pose: def.strike, weight, active: true };
  const k = easeInOutCubic((t - 0.72) / 0.28);
  return { pose: lerpPose(def.strike, REST_CAST, k), weight, active: true };
}
