import * as THREE from 'three';
import { loftMesh, smoothTube } from './loft';
import type { MageMaterials } from './materials';
import type { MageBones } from './rig';

export function buildTorso(
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const pelvis = loftMesh(
    [
      { y: -0.14, rx: 0.115, rz: 0.085 },
      { y: -0.1, rx: 0.15, rz: 0.1, z: -0.005 },
      { y: -0.04, rx: 0.17, rz: 0.112, z: -0.01 },
      { y: 0.02, rx: 0.168, rz: 0.112, z: -0.005 },
      { y: 0.08, rx: 0.155, rz: 0.103 },
      { y: 0.12, rx: 0.142, rz: 0.098, z: 0.005 },
    ],
    mats.skin,
    { radialSegments: 22, stepsPerSpan: 3, capLength: 0.035 },
  );
  bones.hips.add(pelvis);
  meshes.push(pelvis);

  const abdomen = loftMesh(
    [
      { y: -0.1, rx: 0.14, rz: 0.098 },
      { y: -0.02, rx: 0.132, rz: 0.092, z: 0.003 },
      { y: 0.05, rx: 0.138, rz: 0.095, z: 0.005 },
      { y: 0.13, rx: 0.152, rz: 0.105, z: 0.006 },
      { y: 0.21, rx: 0.172, rz: 0.115, z: 0.008 },
      { y: 0.25, rx: 0.178, rz: 0.118, z: 0.008 },
    ],
    mats.skin,
    { radialSegments: 22, stepsPerSpan: 3, capLength: 0.03 },
  );
  bones.spine.add(abdomen);
  meshes.push(abdomen);

  const chest = loftMesh(
    [
      { y: -0.13, rx: 0.17, rz: 0.112, z: 0.006 },
      { y: -0.06, rx: 0.182, rz: 0.12, z: 0.008 },
      { y: 0.02, rx: 0.19, rz: 0.127, z: 0.01 },
      { y: 0.1, rx: 0.195, rz: 0.13, z: 0.008 },
      { y: 0.17, rx: 0.185, rz: 0.122 },
      { y: 0.22, rx: 0.15, rz: 0.105, z: -0.005 },
      { y: 0.25, rx: 0.095, rz: 0.085, z: -0.008 },
    ],
    mats.skin,
    { radialSegments: 24, stepsPerSpan: 3, capLength: 0.035 },
  );
  bones.chest.add(chest);
  meshes.push(chest);

  const neck = loftMesh(
    [
      { y: -0.03, rx: 0.06, rz: 0.06, z: -0.005 },
      { y: 0.0, rx: 0.055, rz: 0.056, z: -0.002 },
      { y: 0.04, rx: 0.052, rz: 0.054 },
      { y: 0.08, rx: 0.054, rz: 0.056, z: 0.002 },
      { y: 0.11, rx: 0.058, rz: 0.06, z: 0.002 },
    ],
    mats.skin,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.015 },
  );
  bones.neck.add(neck);
  meshes.push(neck);

  for (const side of [-1, 1]) {
    const clavicle = new THREE.Mesh(
      smoothTube(
        [
          new THREE.Vector3(side * 0.03, 0.16, 0.1),
          new THREE.Vector3(side * 0.11, 0.17, 0.09),
          new THREE.Vector3(side * 0.185, 0.13, 0.02),
        ],
        0.011,
        14,
        8,
      ),
      mats.skin,
    );
    clavicle.castShadow = true;
    bones.chest.add(clavicle);
    meshes.push(clavicle);
  }
}
