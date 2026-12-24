import * as THREE from 'three';
import { latheEllipsoid, loftMesh, smoothLathe, smoothTube } from './loft';
import type { MageMaterials } from './materials';
import { MAGE_PROPORTIONS as P } from './proportions';
import type { MageBones } from './rig';

function addMesh(
  parent: THREE.Object3D,
  mesh: THREE.Mesh,
  meshes: THREE.Mesh[],
): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  meshes.push(mesh);
  return mesh;
}

export function buildHead(
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const headGroup = new THREE.Group();
  headGroup.position.y = P.headCenterY - P.headBoneY;
  bones.head.add(headGroup);

  const skull = new THREE.Mesh(
    smoothLathe(
      [
        [0.018, -0.12],
        [0.042, -0.105],
        [0.06, -0.08],
        [0.072, -0.05],
        [0.08, -0.02],
        [0.084, 0.02],
        [0.083, 0.06],
        [0.07, 0.09],
        [0.045, 0.11],
        [0.015, 0.12],
      ],
      28,
      5,
    ),
    mats.skin,
  );
  skull.scale.set(0.95, 1, 1.15);
  addMesh(headGroup, skull, meshes);

  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(
      smoothTube(
        [
          new THREE.Vector3(side * 0.012, 0.03, 0.096),
          new THREE.Vector3(side * 0.032, 0.04, 0.095),
          new THREE.Vector3(side * 0.058, 0.032, 0.086),
        ],
        0.0075,
        12,
        8,
      ),
      mats.hair,
    );
    addMesh(headGroup, brow, meshes);

    const eye = new THREE.Mesh(latheEllipsoid(0.021, 0.0085, 0.0065, 14), mats.eye);
    eye.position.set(side * 0.032, 0.012, 0.094);
    eye.rotation.z = side * 0.15;
    headGroup.add(eye);
  }

  const nose = loftMesh(
    [
      { y: 0.028, rx: 0.009, rz: 0.008, z: 0.09 },
      { y: 0.012, rx: 0.011, rz: 0.012, z: 0.094 },
      { y: -0.008, rx: 0.014, rz: 0.016, z: 0.098 },
      { y: -0.026, rx: 0.017, rz: 0.02, z: 0.098 },
      { y: -0.038, rx: 0.021, rz: 0.018, z: 0.088 },
      { y: -0.046, rx: 0.018, rz: 0.012, z: 0.076 },
    ],
    mats.skin,
    { radialSegments: 12, stepsPerSpan: 3, capLength: 0.008 },
  );
  addMesh(headGroup, nose, meshes);

  const jaw = new THREE.Mesh(
    smoothTube(
      [
        new THREE.Vector3(-0.058, -0.045, 0.02),
        new THREE.Vector3(-0.05, -0.075, 0.055),
        new THREE.Vector3(-0.028, -0.095, 0.075),
        new THREE.Vector3(0, -0.102, 0.082),
        new THREE.Vector3(0.028, -0.095, 0.075),
        new THREE.Vector3(0.05, -0.075, 0.055),
        new THREE.Vector3(0.058, -0.045, 0.02),
      ],
      0.012,
      24,
      8,
    ),
    mats.skin,
  );
  addMesh(headGroup, jaw, meshes);

  const hair = new THREE.Mesh(
    smoothLathe(
      [
        [0.086, 0.025],
        [0.092, 0.045],
        [0.094, 0.07],
        [0.088, 0.095],
        [0.07, 0.115],
        [0.04, 0.127],
        [0.0005, 0.13],
      ],
      28,
      4,
    ),
    mats.hair,
  );
  hair.scale.set(0.98, 1, 1.15);
  hair.position.z = -0.008;
  hair.rotation.x = -0.18;
  addMesh(headGroup, hair, meshes);

  const strands: Array<{ points: Array<[number, number, number]>; radius: number }> = [
    {
      points: [
        [0, 0.108, 0.035],
        [0, 0.125, 0.0],
        [0, 0.112, -0.05],
        [0, 0.062, -0.09],
        [0, 0.0, -0.096],
      ],
      radius: 0.012,
    },
  ];
  for (const side of [-1, 1]) {
    strands.push(
      {
        points: [
          [side * 0.035, 0.105, 0.032],
          [side * 0.046, 0.12, -0.01],
          [side * 0.042, 0.102, -0.055],
          [side * 0.032, 0.052, -0.088],
          [side * 0.02, 0.0, -0.094],
        ],
        radius: 0.01,
      },
      {
        points: [
          [side * 0.068, 0.045, 0.03],
          [side * 0.08, 0.005, 0.012],
          [side * 0.072, -0.035, -0.018],
          [side * 0.056, -0.07, -0.03],
        ],
        radius: 0.009,
      },
    );
  }
  for (const strand of strands) {
    const mesh = new THREE.Mesh(
      smoothTube(
        strand.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        strand.radius,
        18,
        8,
      ),
      mats.hair,
    );
    addMesh(headGroup, mesh, meshes);
  }
}
