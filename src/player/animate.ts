import * as THREE from 'three';
import { easeInOutCubic } from '../fx/easing';
import type { ArmPose, CastPose } from './cast';
import { updateCloth } from './cloth';
import { MAGE_PROPORTIONS as P } from './proportions';
import type { MageRig } from './rig';

export interface MageAnimState {
  motion: number;
  dash: number;
  idle: number;
  stride: number;
  castPose: CastPose | null;
  castWeight: number;
  hitWeight: number;
}

interface LegPose {
  thigh: number;
  knee: number;
  foot: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function dampRotation(
  object: THREE.Object3D,
  target: [number, number, number],
  rate: number,
  dt: number,
): void {
  object.rotation.x = THREE.MathUtils.damp(object.rotation.x, target[0], rate, dt);
  object.rotation.y = THREE.MathUtils.damp(object.rotation.y, target[1], rate, dt);
  object.rotation.z = THREE.MathUtils.damp(object.rotation.z, target[2], rate, dt);
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function blendArm(
  base: { shoulder: [number, number, number]; elbow: [number, number, number]; hand: [number, number, number] },
  pose: ArmPose,
  weight: number,
): { shoulder: [number, number, number]; elbow: [number, number, number]; hand: [number, number, number] } {
  return {
    shoulder: lerp3(base.shoulder, pose.shoulder, weight),
    elbow: lerp3(base.elbow, pose.elbow, weight),
    hand: lerp3(base.hand, pose.hand, weight),
  };
}

function solveLeg(zTarget: number, ankleY: number, hipJointY: number, toePitch: number): LegPose {
  const l1 = P.thighLength;
  const l2 = P.shinLength;
  let y = ankleY - hipJointY;
  let z = zTarget;
  let d = Math.hypot(y, z);
  const maxD = (l1 + l2) * 0.998;
  const minD = Math.abs(l1 - l2) + 0.02;
  if (d > maxD) {
    const s = maxD / d;
    y *= s;
    z *= s;
    d = maxD;
  } else if (d < minD) {
    const s = minD / Math.max(d, 0.0001);
    y *= s;
    z *= s;
    d = minD;
  }
  const phi = Math.atan2(-z, -y);
  const beta = Math.acos(clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1));
  const knee = Math.acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
  const thigh = phi - beta;
  const foot = -(thigh + knee) + toePitch;
  return { thigh, knee, foot };
}

function footTargets(
  phase: number,
  gait: number,
  duty: number,
  frontZ: number,
  backZ: number,
  liftHeight: number,
  side: number,
  dash: number,
  hit: number,
): { z: number; ankleY: number; toePitch: number } {
  const p = ((phase % 1) + 1) % 1;
  let z: number;
  let ankleY = P.ankleY;
  let toePitch: number;

  if (p < duty) {
    const u = p / duty;
    z = frontZ + (backZ - frontZ) * u;
    ankleY += Math.pow(u, 3) * 0.025 * gait;
    toePitch = (-0.1 * (1 - u) + 0.34 * Math.pow(u, 3)) * gait;
  } else {
    const u = (p - duty) / (1 - duty);
    const e = easeInOutCubic(u);
    z = backZ + (frontZ - backZ) * e;
    const lift = Math.sin(Math.PI * u);
    ankleY += liftHeight * Math.pow(lift, 0.85);
    toePitch = (-0.1 + 0.44 * (1 - easeInOutCubic(u))) * gait;
  }

  z += dash * (side < 0 ? 0.12 : -0.12);
  ankleY += dash * (side < 0 ? 0.02 : 0.08);
  z += hit * (side < 0 ? 0.06 : -0.06);
  ankleY += hit * 0.015;
  return { z, ankleY, toePitch };
}

export function animateMage(
  rig: MageRig,
  state: MageAnimState,
  dt: number,
  elapsed: number,
): void {
  const { motion, dash, idle, stride, castPose, castWeight, hitWeight } = state;
  const step = Math.max(0, dt);
  const gait = Math.min(motion, 1);
  const breathA = Math.sin(elapsed * 1.25);
  const breathB = Math.sin(elapsed * 0.72 + 1.1);
  const armSwing = Math.sin(stride - 0.22) * gait;
  const armSwingLag = Math.sin(stride - 0.48) * gait;

  rig.visual.position.y = THREE.MathUtils.damp(rig.visual.position.y, 0, 12, step);
  rig.visual.position.z = THREE.MathUtils.damp(rig.visual.position.z, -hitWeight * 0.04, 12, step);
  rig.visual.rotation.x = THREE.MathUtils.damp(rig.visual.rotation.x, dash * 0.04, 10, step);
  rig.visual.rotation.z = THREE.MathUtils.damp(rig.visual.rotation.z, 0, 10, step);

  const castSpine = castPose?.spine ?? [0, 0, 0];
  const castChest = castPose?.chest ?? [0, 0, 0];
  const castHead = castPose?.head ?? [0, 0, 0];

  const crouch =
    0.006 * idle + 0.085 * gait + 0.045 * dash + 0.02 * castWeight + 0.03 * hitWeight;
  const pelvisBob = -0.016 * gait * Math.cos(stride * 2);
  rig.bones.hips.position.y = P.hipsBoneY - crouch + pelvisBob;
  const hipJointY = rig.bones.hips.position.y + (P.hipJointY - P.hipsBoneY);

  const hipsTarget: [number, number, number] = [
    gait * 0.02 + dash * 0.03 - hitWeight * 0.03,
    gait * 0.12 * Math.sin(stride) + hitWeight * 0.06,
    idle * 0.015 * Math.sin(elapsed * 0.55) +
      gait * 0.03 * Math.sin(stride + Math.PI * 0.5) +
      hitWeight * 0.08,
  ];
  const spineTarget: [number, number, number] = [
    idle * (0.014 * breathA + 0.006 * breathB) +
      gait * 0.09 +
      dash * 0.18 -
      hitWeight * 0.18 +
      castSpine[0] * castWeight,
    -gait * 0.05 * Math.sin(stride - 0.12) + castSpine[1] * castWeight + hitWeight * 0.12,
    -idle * 0.006 * Math.sin(elapsed * 0.55) +
      -gait * 0.025 * Math.sin(stride + Math.PI * 0.5) +
      castSpine[2] * castWeight,
  ];
  const chestTarget: [number, number, number] = [
    idle * (0.018 * Math.sin(elapsed * 1.25 + 0.35) + 0.006 * breathB) +
      gait * 0.11 +
      dash * 0.16 -
      hitWeight * 0.12 +
      castChest[0] * castWeight,
    -gait * 0.17 * Math.sin(stride - 0.12) + castChest[1] * castWeight,
    -idle * 0.005 * Math.sin(elapsed * 0.55) +
      -gait * 0.018 * Math.sin(stride + Math.PI * 0.5) +
      castChest[2] * castWeight,
  ];

  dampRotation(rig.bones.hips, hipsTarget, 18, step);
  dampRotation(rig.bones.spine, spineTarget, 20, step);
  dampRotation(rig.bones.chest, chestTarget, 20, step);

  const totalLean = hipsTarget[0] + spineTarget[0] + chestTarget[0];
  const totalYaw = hipsTarget[1] + spineTarget[1] + chestTarget[1];
  const totalRoll = hipsTarget[2] + spineTarget[2] + chestTarget[2];
  const headCounter: [number, number, number] = [
    -totalLean * 0.55 +
      idle * (0.022 * Math.sin(elapsed * 1.1) + 0.01 * Math.sin(elapsed * 0.63 + 1.7)) -
      hitWeight * 0.18 +
      castHead[0] * castWeight,
    -totalYaw * 0.65 +
      idle * (0.075 * Math.sin(elapsed * 0.72) + 0.025 * Math.sin(elapsed * 1.13 + 0.6)) +
      castHead[1] * castWeight +
      hitWeight * 0.15,
    -totalRoll * 0.5 + castHead[2] * castWeight,
  ];
  dampRotation(
    rig.bones.neck,
    [headCounter[0] * 0.3, headCounter[1] * 0.3, headCounter[2] * 0.3],
    16,
    step,
  );
  dampRotation(
    rig.bones.head,
    [headCounter[0] * 0.7, headCounter[1] * 0.7, headCounter[2] * 0.7],
    14,
    step,
  );

  for (const side of [-1, 1]) {
    const isLeft = side < 0;
    const shoulderBone = isLeft ? rig.bones.shoulderL : rig.bones.shoulderR;
    const elbowBone = isLeft ? rig.bones.elbowL : rig.bones.elbowR;
    const handBone = isLeft ? rig.bones.handL : rig.bones.handR;
    const armPhase = isLeft ? 0 : Math.PI;
    const runSwing = isLeft ? armSwing : -armSwing;
    const elbowSwing = isLeft ? armSwingLag : -armSwingLag;

    let shoulder: [number, number, number] = [
      idle * Math.sin(elapsed * 1.25 + armPhase) * 0.026 +
        runSwing * 0.68 * (1 - dash * 0.8) +
        dash * 0.9 -
        hitWeight * 0.32,
      idle * Math.sin(elapsed * 0.9 + armPhase + 0.8) * 0.02,
      side * (0.09 + 0.03 * gait) +
        idle * Math.sin(elapsed * 1.25 + 0.4) * 0.018 +
        dash * side * 0.14,
    ];
    let elbow: [number, number, number] = [
      -0.12 - gait * 0.75 + elbowSwing * 0.18 - dash * 0.24 - hitWeight * 0.45,
      0,
      0,
    ];
    let hand: [number, number, number] = [
      -gait * 0.06 + elbowSwing * 0.12 - hitWeight * 0.12,
      0,
      idle * Math.sin(elapsed * 1.1 + armPhase + 0.5) * 0.025,
    ];

    if (castPose) {
      const pose = isLeft ? castPose.left : castPose.right;
      const blended = blendArm({ shoulder, elbow, hand }, pose, castWeight);
      shoulder = blended.shoulder;
      elbow = blended.elbow;
      hand = blended.hand;
    }

    dampRotation(shoulderBone, shoulder, 20, step);
    dampRotation(elbowBone, elbow, 22, step);
    dampRotation(handBone, hand, 22, step);
  }

  const duty = 0.36 - 0.04 * gait;
  const frontZ = 0.32 * gait;
  const backZ = -0.35 * gait;
  const liftHeight = 0.18 * gait;
  const cycle = stride / (Math.PI * 2);

  for (const side of [-1, 1]) {
    const isLeft = side < 0;
    const thighBone = isLeft ? rig.bones.thighL : rig.bones.thighR;
    const kneeBone = isLeft ? rig.bones.kneeL : rig.bones.kneeR;
    const footBone = isLeft ? rig.bones.footL : rig.bones.footR;
    const target = footTargets(
      cycle + (isLeft ? 0 : 0.5),
      gait,
      duty,
      frontZ,
      backZ,
      liftHeight,
      side,
      dash,
      hitWeight,
    );
    const leg = solveLeg(target.z, target.ankleY, hipJointY, target.toePitch);
    thighBone.rotation.set(leg.thigh, 0, 0);
    kneeBone.rotation.set(leg.knee, 0, 0);
    footBone.rotation.set(leg.foot, side * 0.07, 0);
  }

  updateCloth(rig.cloth, elapsed, motion + hitWeight * 0.35, dash, stride);

  rig.materials.rune.emissiveIntensity =
    2.6 + Math.sin(elapsed * 2.2) * 0.3 + castWeight * 1.8 + hitWeight * 0.6;

  const glow = rig.castGlow;
  if (castWeight > 0.02) {
    glow.group.visible = true;
    glow.ring.rotation.z += step * 8;
    const scale = 0.85 + Math.sin(elapsed * 14) * 0.06 + castWeight * 0.25;
    glow.group.scale.setScalar(scale);
    glow.material.opacity = Math.min(1, castWeight * 0.9);
    glow.light.intensity = castWeight * 3.5;
  } else {
    glow.group.visible = false;
    glow.light.intensity = 0;
  }
}
