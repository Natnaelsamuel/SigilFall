import * as THREE from 'three';
import { MAGE_PROPORTIONS as P } from './proportions';
import type { MageBones } from './rig';

function bone(parent: THREE.Object3D, x: number, y: number, z = 0): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

export function buildSkeleton(visual: THREE.Group): MageBones {
  const hips = bone(visual, 0, P.hipsBoneY);
  const spine = bone(hips, 0, P.spineY - P.hipsBoneY);
  const chest = bone(spine, 0, P.chestY - P.spineY);
  const neck = bone(chest, 0, P.neckY - P.chestY);
  const head = bone(neck, 0, P.headBoneY - P.neckY);

  const shoulderL = bone(chest, -P.shoulderHalfWidth, P.shoulderY - P.chestY);
  const elbowL = bone(shoulderL, -0.04, -P.upperArmLength);
  const handL = bone(elbowL, -0.015, -P.forearmLength);

  const shoulderR = bone(chest, P.shoulderHalfWidth, P.shoulderY - P.chestY);
  const elbowR = bone(shoulderR, 0.04, -P.upperArmLength);
  const handR = bone(elbowR, 0.015, -P.forearmLength);

  const thighL = bone(hips, -P.hipHalfWidth, P.hipJointY - P.hipsBoneY);
  const kneeL = bone(thighL, 0, -P.thighLength);
  const footL = bone(kneeL, 0, -P.shinLength);

  const thighR = bone(hips, P.hipHalfWidth, P.hipJointY - P.hipsBoneY);
  const kneeR = bone(thighR, 0, -P.thighLength);
  const footR = bone(kneeR, 0, -P.shinLength);

  return {
    hips,
    spine,
    chest,
    neck,
    head,
    shoulderL,
    elbowL,
    handL,
    shoulderR,
    elbowR,
    handR,
    thighL,
    kneeL,
    footL,
    thighR,
    kneeR,
    footR,
  };
}
