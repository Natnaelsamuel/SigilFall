import * as THREE from 'three';
import { loftMesh } from './loft';
import type { MageMaterials } from './materials';
import type { MageBones } from './rig';

function addLimb(
  parent: THREE.Object3D,
  mesh: THREE.Mesh,
  meshes: THREE.Mesh[],
): void {
  parent.add(mesh);
  meshes.push(mesh);
}

function buildArm(
  side: number,
  shoulder: THREE.Group,
  elbow: THREE.Group,
  hand: THREE.Group,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const upper = loftMesh(
    [
      { y: 0.04, rx: 0.055, rz: 0.058 },
      { y: 0.0, rx: 0.068, rz: 0.07 },
      { y: -0.06, rx: 0.062, rz: 0.064, x: side * 0.008 },
      { y: -0.14, rx: 0.055, rz: 0.058, x: side * 0.018 },
      { y: -0.23, rx: 0.047, rz: 0.05, x: side * 0.03 },
      { y: -0.29, rx: 0.042, rz: 0.044, x: side * 0.038 },
      { y: -0.32, rx: 0.043, rz: 0.045, x: side * 0.04 },
    ],
    mats.skin,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.025 },
  );
  addLimb(shoulder, upper, meshes);

  const forearm = loftMesh(
    [
      { y: 0.03, rx: 0.043, rz: 0.045 },
      { y: 0.0, rx: 0.046, rz: 0.048 },
      { y: -0.04, rx: 0.048, rz: 0.05, x: side * 0.002 },
      { y: -0.1, rx: 0.044, rz: 0.046, x: side * 0.006 },
      { y: -0.18, rx: 0.034, rz: 0.036, x: side * 0.011 },
      { y: -0.24, rx: 0.028, rz: 0.03, x: side * 0.014 },
      { y: -0.265, rx: 0.027, rz: 0.029, x: side * 0.015 },
    ],
    mats.skin,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.02 },
  );
  addLimb(elbow, forearm, meshes);

  const palm = loftMesh(
    [
      { y: 0.015, rx: 0.022, rz: 0.03 },
      { y: 0.0, rx: 0.024, rz: 0.036 },
      { y: -0.03, rx: 0.026, rz: 0.042 },
      { y: -0.07, rx: 0.025, rz: 0.044 },
      { y: -0.1, rx: 0.022, rz: 0.043 },
      { y: -0.115, rx: 0.02, rz: 0.04 },
    ],
    mats.skin,
    { radialSegments: 16, stepsPerSpan: 3, capLength: 0.012 },
  );
  addLimb(hand, palm, meshes);

  const fingerZ = [0.03, 0.01, -0.01, -0.03];
  const fingerLength = [0.075, 0.085, 0.078, 0.062];
  for (let i = 0; i < fingerZ.length; i++) {
    const length = fingerLength[i];
    const finger = loftMesh(
      [
        { y: 0.01, rx: 0.0095, rz: 0.0095, z: fingerZ[i] },
        { y: -length * 0.45, rx: 0.009, rz: 0.009, z: fingerZ[i], x: -side * 0.003 },
        { y: -length * 0.85, rx: 0.008, rz: 0.008, z: fingerZ[i], x: -side * 0.006 },
        { y: -length, rx: 0.007, rz: 0.007, z: fingerZ[i], x: -side * 0.007 },
      ],
      mats.skin,
      { radialSegments: 10, stepsPerSpan: 2, capLength: 0.006 },
    );
    finger.position.y = -0.105;
    addLimb(hand, finger, meshes);
  }

  const thumb = loftMesh(
    [
      { y: 0.015, rx: 0.011, rz: 0.012, x: -side * 0.005, z: 0.038 },
      { y: -0.01, rx: 0.011, rz: 0.012, x: -side * 0.012, z: 0.043 },
      { y: -0.04, rx: 0.01, rz: 0.011, x: -side * 0.02, z: 0.048 },
      { y: -0.065, rx: 0.008, rz: 0.009, x: -side * 0.026, z: 0.05 },
    ],
    mats.skin,
    { radialSegments: 10, stepsPerSpan: 2, capLength: 0.007 },
  );
  thumb.position.set(0, -0.035, 0);
  addLimb(hand, thumb, meshes);
}

function buildLeg(
  thigh: THREE.Group,
  knee: THREE.Group,
  foot: THREE.Group,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const thighMesh = loftMesh(
    [
      { y: 0.05, rx: 0.078, rz: 0.084 },
      { y: 0.0, rx: 0.086, rz: 0.092 },
      { y: -0.06, rx: 0.084, rz: 0.09 },
      { y: -0.16, rx: 0.076, rz: 0.082 },
      { y: -0.27, rx: 0.064, rz: 0.068 },
      { y: -0.37, rx: 0.054, rz: 0.057 },
      { y: -0.43, rx: 0.05, rz: 0.052 },
      { y: -0.45, rx: 0.052, rz: 0.054 },
    ],
    mats.skin,
    { radialSegments: 20, stepsPerSpan: 3, capLength: 0.028 },
  );
  addLimb(thigh, thighMesh, meshes);

  const shin = loftMesh(
    [
      { y: 0.03, rx: 0.05, rz: 0.052 },
      { y: 0.0, rx: 0.052, rz: 0.055 },
      { y: -0.05, rx: 0.053, rz: 0.058 },
      { y: -0.13, rx: 0.057, rz: 0.065, z: -0.008 },
      { y: -0.22, rx: 0.048, rz: 0.054, z: -0.004 },
      { y: -0.32, rx: 0.036, rz: 0.039 },
      { y: -0.4, rx: 0.029, rz: 0.031 },
      { y: -0.425, rx: 0.028, rz: 0.03 },
    ],
    mats.skin,
    { radialSegments: 20, stepsPerSpan: 3, capLength: 0.02 },
  );
  addLimb(knee, shin, meshes);

  const footMesh = loftMesh(
    [
      { y: -0.05, rx: 0.026, rz: 0.03, z: 0.036 },
      { y: -0.02, rx: 0.033, rz: 0.036, z: 0.038 },
      { y: 0.03, rx: 0.039, rz: 0.04, z: 0.04 },
      { y: 0.1, rx: 0.044, rz: 0.036, z: 0.036 },
      { y: 0.17, rx: 0.046, rz: 0.027, z: 0.027 },
      { y: 0.215, rx: 0.04, rz: 0.019, z: 0.019 },
      { y: 0.23, rx: 0.028, rz: 0.014, z: 0.014 },
    ],
    mats.skin,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.012 },
  );
  footMesh.rotation.x = Math.PI / 2;
  addLimb(foot, footMesh, meshes);
}

export function buildLimbs(
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  buildArm(-1, bones.shoulderL, bones.elbowL, bones.handL, mats, meshes);
  buildArm(1, bones.shoulderR, bones.elbowR, bones.handR, mats, meshes);
  buildLeg(bones.thighL, bones.kneeL, bones.footL, mats, meshes);
  buildLeg(bones.thighR, bones.kneeR, bones.footR, mats, meshes);
}
