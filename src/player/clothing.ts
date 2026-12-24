import * as THREE from 'three';
import { createClothPiece } from './cloth';
import { latheEllipsoid, loftMesh, smoothTube } from './loft';
import type { MageMaterials } from './materials';
import type { ClothPiece, MageBones } from './rig';

function add(parent: THREE.Object3D, mesh: THREE.Mesh, meshes: THREE.Mesh[]): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  meshes.push(mesh);
  return mesh;
}

function runeRing(
  parent: THREE.Object3D,
  radius: number,
  tube: number,
  y: number,
  material: THREE.Material,
  meshes: THREE.Mesh[],
  x = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 24), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return add(parent, mesh, meshes);
}

function buildTorsoClothing(
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const hipsTunic = loftMesh(
    [
      { y: -0.14, rx: 0.13, rz: 0.1 },
      { y: -0.1, rx: 0.165, rz: 0.115 },
      { y: -0.04, rx: 0.185, rz: 0.127, z: -0.008 },
      { y: 0.02, rx: 0.183, rz: 0.126, z: -0.003 },
      { y: 0.08, rx: 0.17, rz: 0.118 },
      { y: 0.12, rx: 0.158, rz: 0.112 },
    ],
    mats.cloth,
    { radialSegments: 24, stepsPerSpan: 3, capLength: 0.02 },
  );
  add(bones.hips, hipsTunic, meshes);

  const abdomenTunic = loftMesh(
    [
      { y: -0.1, rx: 0.154, rz: 0.112 },
      { y: -0.02, rx: 0.146, rz: 0.106, z: 0.003 },
      { y: 0.05, rx: 0.152, rz: 0.11, z: 0.005 },
      { y: 0.13, rx: 0.166, rz: 0.12, z: 0.006 },
      { y: 0.21, rx: 0.186, rz: 0.13, z: 0.008 },
      { y: 0.25, rx: 0.192, rz: 0.133, z: 0.008 },
    ],
    mats.cloth,
    { radialSegments: 24, stepsPerSpan: 3, capLength: 0.02 },
  );
  add(bones.spine, abdomenTunic, meshes);

  const chestTunic = loftMesh(
    [
      { y: -0.14, rx: 0.184, rz: 0.126, z: 0.006 },
      { y: -0.06, rx: 0.196, rz: 0.134, z: 0.008 },
      { y: 0.02, rx: 0.204, rz: 0.141, z: 0.01 },
      { y: 0.1, rx: 0.209, rz: 0.144, z: 0.008 },
      { y: 0.17, rx: 0.198, rz: 0.136 },
      { y: 0.22, rx: 0.164, rz: 0.12, z: -0.005 },
      { y: 0.25, rx: 0.108, rz: 0.098, z: -0.008 },
    ],
    mats.cloth,
    { radialSegments: 24, stepsPerSpan: 3, capLength: 0.02 },
  );
  add(bones.chest, chestTunic, meshes);

  const cuirass = loftMesh(
    [
      { y: -0.02, rx: 0.208, rz: 0.144, z: 0.008 },
      { y: 0.03, rx: 0.214, rz: 0.148, z: 0.01 },
      { y: 0.09, rx: 0.216, rz: 0.149, z: 0.009 },
      { y: 0.14, rx: 0.208, rz: 0.143, z: 0.005 },
      { y: 0.18, rx: 0.19, rz: 0.132 },
    ],
    mats.metal,
    { radialSegments: 28, stepsPerSpan: 3, capStart: false, capEnd: false },
  );
  add(bones.chest, cuirass, meshes);

  const collar = loftMesh(
    [
      { y: 0.19, rx: 0.108, rz: 0.103, z: -0.005 },
      { y: 0.22, rx: 0.1, rz: 0.096, z: -0.004 },
      { y: 0.25, rx: 0.092, rz: 0.089, z: -0.003 },
      { y: 0.28, rx: 0.086, rz: 0.084, z: -0.002 },
    ],
    mats.metal,
    { radialSegments: 22, stepsPerSpan: 3, capStart: false, capEnd: false },
  );
  add(bones.chest, collar, meshes);
  runeRing(bones.chest, 0.087, 0.0055, 0.28, mats.rune, meshes, 0, -0.002);

  const chestLine = new THREE.Mesh(
    smoothTube(
      [
        new THREE.Vector3(0, 0.17, 0.137),
        new THREE.Vector3(0, 0.1, 0.15),
        new THREE.Vector3(0, 0.02, 0.152),
        new THREE.Vector3(0, -0.03, 0.145),
      ],
      0.006,
      18,
      6,
    ),
    mats.rune,
  );
  add(bones.chest, chestLine, meshes);

  const chestSigil = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 22), mats.rune);
  chestSigil.position.set(0, 0.075, 0.153);
  add(bones.chest, chestSigil, meshes);

  for (const side of [-1, 1]) {
    const branch = new THREE.Mesh(
      smoothTube(
        [
          new THREE.Vector3(0, 0.1, 0.151),
          new THREE.Vector3(side * 0.05, 0.13, 0.142),
          new THREE.Vector3(side * 0.1, 0.155, 0.122),
        ],
        0.004,
        12,
        6,
      ),
      mats.rune,
    );
    add(bones.chest, branch, meshes);
  }

  const belt = loftMesh(
    [
      { y: -0.025, rx: 0.16, rz: 0.12 },
      { y: 0.0, rx: 0.164, rz: 0.123 },
      { y: 0.035, rx: 0.164, rz: 0.123 },
      { y: 0.06, rx: 0.158, rz: 0.118 },
    ],
    mats.leather,
    { radialSegments: 24, stepsPerSpan: 2, capStart: false, capEnd: false },
  );
  add(bones.spine, belt, meshes);

  const buckle = new THREE.Mesh(latheEllipsoid(0.036, 0.03, 0.012, 16), mats.metal);
  buckle.position.set(0, 0.015, 0.132);
  add(bones.spine, buckle, meshes);
  const buckleGem = new THREE.Mesh(latheEllipsoid(0.016, 0.018, 0.01, 12), mats.rune);
  buckleGem.position.set(0, 0.015, 0.143);
  add(bones.spine, buckleGem, meshes);
}

function buildArmClothing(
  side: number,
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const shoulder = side < 0 ? bones.shoulderL : bones.shoulderR;
  const elbow = side < 0 ? bones.elbowL : bones.elbowR;
  const hand = side < 0 ? bones.handL : bones.handR;

  const sleeve = loftMesh(
    [
      { y: 0.04, rx: 0.063, rz: 0.066 },
      { y: 0.0, rx: 0.076, rz: 0.078 },
      { y: -0.06, rx: 0.07, rz: 0.072, x: side * 0.008 },
      { y: -0.14, rx: 0.063, rz: 0.066, x: side * 0.018 },
      { y: -0.23, rx: 0.055, rz: 0.058, x: side * 0.03 },
      { y: -0.29, rx: 0.05, rz: 0.052, x: side * 0.038 },
      { y: -0.32, rx: 0.051, rz: 0.053, x: side * 0.04 },
    ],
    mats.cloth,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.012 },
  );
  add(shoulder, sleeve, meshes);

  const pauldron = loftMesh(
    [
      { y: 0.0, rx: 0.08, rz: 0.085 },
      { y: 0.025, rx: 0.095, rz: 0.095 },
      { y: 0.06, rx: 0.092, rz: 0.092 },
      { y: 0.1, rx: 0.075, rz: 0.075 },
      { y: 0.13, rx: 0.05, rz: 0.05 },
      { y: 0.15, rx: 0.018, rz: 0.018 },
    ],
    mats.metal,
    { radialSegments: 20, stepsPerSpan: 3, capLength: 0.012 },
  );
  pauldron.rotation.z = -side * Math.PI * 0.5;
  pauldron.position.set(0, 0.02, 0);
  add(shoulder, pauldron, meshes);

  const lowerPauldron = loftMesh(
    [
      { y: 0.0, rx: 0.065, rz: 0.07 },
      { y: 0.02, rx: 0.078, rz: 0.078 },
      { y: 0.05, rx: 0.075, rz: 0.075 },
      { y: 0.08, rx: 0.06, rz: 0.06 },
      { y: 0.105, rx: 0.038, rz: 0.038 },
      { y: 0.12, rx: 0.014, rz: 0.014 },
    ],
    mats.metal,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.01 },
  );
  lowerPauldron.rotation.z = -side * (Math.PI * 0.5 + 0.28);
  lowerPauldron.position.set(0, -0.03, 0.025);
  add(shoulder, lowerPauldron, meshes);

  const shoulderGem = new THREE.Mesh(latheEllipsoid(0.022, 0.022, 0.012, 12), mats.rune);
  shoulderGem.position.set(side * 0.055, 0.03, 0.088);
  add(shoulder, shoulderGem, meshes);

  const forearmSleeve = loftMesh(
    [
      { y: 0.03, rx: 0.05, rz: 0.052 },
      { y: 0.0, rx: 0.053, rz: 0.055 },
      { y: -0.04, rx: 0.055, rz: 0.057, x: side * 0.002 },
      { y: -0.1, rx: 0.051, rz: 0.053, x: side * 0.006 },
      { y: -0.18, rx: 0.041, rz: 0.043, x: side * 0.011 },
      { y: -0.24, rx: 0.035, rz: 0.037, x: side * 0.014 },
      { y: -0.265, rx: 0.034, rz: 0.036, x: side * 0.015 },
    ],
    mats.cloth,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.01 },
  );
  add(elbow, forearmSleeve, meshes);

  const bracer = loftMesh(
    [
      { y: -0.045, rx: 0.058, rz: 0.06, x: side * 0.002 },
      { y: -0.08, rx: 0.058, rz: 0.06, x: side * 0.004 },
      { y: -0.14, rx: 0.05, rz: 0.052, x: side * 0.008 },
      { y: -0.21, rx: 0.042, rz: 0.044, x: side * 0.012 },
      { y: -0.245, rx: 0.038, rz: 0.04, x: side * 0.014 },
    ],
    mats.metal,
    { radialSegments: 20, stepsPerSpan: 3, capLength: 0.01 },
  );
  add(elbow, bracer, meshes);

  runeRing(elbow, 0.038, 0.005, -0.245, mats.rune, meshes, side * 0.014, 0);
  const bracerLine = new THREE.Mesh(
    smoothTube(
      [
        new THREE.Vector3(side * 0.003, -0.07, 0.061),
        new THREE.Vector3(side * 0.007, -0.14, 0.054),
        new THREE.Vector3(side * 0.012, -0.22, 0.044),
      ],
      0.004,
      12,
      6,
    ),
    mats.rune,
  );
  add(elbow, bracerLine, meshes);

  const cuff = loftMesh(
    [
      { y: 0.02, rx: 0.029, rz: 0.04 },
      { y: 0.0, rx: 0.03, rz: 0.042 },
      { y: -0.025, rx: 0.029, rz: 0.043 },
      { y: -0.045, rx: 0.026, rz: 0.041 },
    ],
    mats.leather,
    { radialSegments: 16, stepsPerSpan: 2, capLength: 0.008 },
  );
  add(hand, cuff, meshes);
}

function buildLegClothing(
  side: number,
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): void {
  const thigh = side < 0 ? bones.thighL : bones.thighR;
  const knee = side < 0 ? bones.kneeL : bones.kneeR;
  const foot = side < 0 ? bones.footL : bones.footR;

  const trousers = loftMesh(
    [
      { y: 0.04, rx: 0.086, rz: 0.092 },
      { y: 0.0, rx: 0.094, rz: 0.1 },
      { y: -0.06, rx: 0.092, rz: 0.098 },
      { y: -0.16, rx: 0.084, rz: 0.09 },
      { y: -0.27, rx: 0.072, rz: 0.076 },
      { y: -0.37, rx: 0.062, rz: 0.065 },
      { y: -0.43, rx: 0.058, rz: 0.06 },
      { y: -0.45, rx: 0.06, rz: 0.062 },
    ],
    mats.cloth,
    { radialSegments: 20, stepsPerSpan: 3, capLength: 0.014 },
  );
  add(thigh, trousers, meshes);

  const shinTrousers = loftMesh(
    [
      { y: 0.02, rx: 0.056, rz: 0.058 },
      { y: 0.0, rx: 0.058, rz: 0.061 },
      { y: -0.05, rx: 0.059, rz: 0.064 },
      { y: -0.13, rx: 0.063, rz: 0.071, z: -0.008 },
      { y: -0.22, rx: 0.054, rz: 0.06, z: -0.004 },
      { y: -0.32, rx: 0.042, rz: 0.045 },
      { y: -0.4, rx: 0.035, rz: 0.037 },
      { y: -0.425, rx: 0.034, rz: 0.036 },
    ],
    mats.cloth,
    { radialSegments: 20, stepsPerSpan: 3, capLength: 0.012 },
  );
  add(knee, shinTrousers, meshes);

  const greave = loftMesh(
    [
      { y: -0.045, rx: 0.063, rz: 0.065 },
      { y: -0.08, rx: 0.065, rz: 0.069 },
      { y: -0.13, rx: 0.069, rz: 0.077, z: -0.008 },
      { y: -0.2, rx: 0.063, rz: 0.07, z: -0.005 },
      { y: -0.28, rx: 0.051, rz: 0.055 },
      { y: -0.35, rx: 0.043, rz: 0.046 },
      { y: -0.385, rx: 0.042, rz: 0.044 },
    ],
    mats.metal,
    { radialSegments: 22, stepsPerSpan: 3, capLength: 0.012 },
  );
  add(knee, greave, meshes);

  const kneeCap = new THREE.Mesh(latheEllipsoid(0.062, 0.068, 0.036, 16), mats.metal);
  kneeCap.position.set(0, -0.005, 0.05);
  add(knee, kneeCap, meshes);

  const greaveLine = new THREE.Mesh(
    smoothTube(
      [
        new THREE.Vector3(0, -0.075, 0.07),
        new THREE.Vector3(0, -0.15, 0.081),
        new THREE.Vector3(0, -0.26, 0.062),
        new THREE.Vector3(0, -0.35, 0.047),
      ],
      0.0045,
      16,
      6,
    ),
    mats.rune,
  );
  add(knee, greaveLine, meshes);

  const boot = loftMesh(
    [
      { y: -0.06, rx: 0.034, rz: 0.036, z: 0.036 },
      { y: -0.02, rx: 0.041, rz: 0.043, z: 0.039 },
      { y: 0.03, rx: 0.047, rz: 0.046, z: 0.04 },
      { y: 0.1, rx: 0.052, rz: 0.042, z: 0.036 },
      { y: 0.17, rx: 0.054, rz: 0.033, z: 0.027 },
      { y: 0.215, rx: 0.048, rz: 0.025, z: 0.019 },
      { y: 0.235, rx: 0.036, rz: 0.02, z: 0.014 },
    ],
    mats.leather,
    { radialSegments: 18, stepsPerSpan: 3, capLength: 0.012 },
  );
  boot.rotation.x = Math.PI / 2;
  add(foot, boot, meshes);

  const toeCap = loftMesh(
    [
      { y: 0.16, rx: 0.05, rz: 0.03, z: 0.027 },
      { y: 0.195, rx: 0.053, rz: 0.026, z: 0.023 },
      { y: 0.225, rx: 0.048, rz: 0.02, z: 0.017 },
      { y: 0.245, rx: 0.034, rz: 0.016, z: 0.013 },
    ],
    mats.metal,
    { radialSegments: 16, stepsPerSpan: 3, capLength: 0.008 },
  );
  toeCap.rotation.x = Math.PI / 2;
  add(foot, toeCap, meshes);
}

function buildCoat(bones: MageBones, mats: MageMaterials): ClothPiece[] {
  const pieces: ClothPiece[] = [];
  const addPanel = (
    front: boolean,
    widthTop: number,
    widthBottom: number,
    height: number,
    x: number,
    z: number,
    rotationY: number,
    phase: number,
    trail: number,
  ): void => {
    pieces.push(
      createClothPiece({
        widthTop,
        widthBottom,
        height,
        curve: 0.035,
        material: mats.cloth,
        parent: bones.hips,
        position: [x, 0.06, z],
        rotationY,
        phase,
        trail,
        lift: front ? 0.04 : 0.06,
      }),
    );
  };

  for (const side of [-1, 1]) {
    addPanel(true, 0.12, 0.18, 0.42, side * 0.085, 0.108, side * 0.18, side * 0.7, 0.9);
    addPanel(
      false,
      0.13,
      0.2,
      0.55,
      side * 0.085,
      -0.108,
      Math.PI - side * 0.18,
      side * 1.3 + 0.6,
      1.1,
    );
    addPanel(
      true,
      0.12,
      0.19,
      0.48,
      side * 0.16,
      0.0,
      side * Math.PI * 0.5,
      side * 2.1 + 0.3,
      1.0,
    );
  }
  return pieces;
}

function buildCape(
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): ClothPiece[] {
  const pieces: ClothPiece[] = [];
  for (const side of [-1, 1]) {
    pieces.push(
      createClothPiece({
        widthTop: 0.18,
        widthBottom: 0.28,
        height: 0.46,
        curve: 0.035,
        material: mats.cloth,
        parent: bones.chest,
        position: [side * 0.095, 0.15, -0.135],
        rotationY: Math.PI - side * 0.12,
        phase: side * 1.4 + 2.2,
        trail: 1.0,
        lift: 0.05,
      }),
    );

    const clasp = new THREE.Mesh(latheEllipsoid(0.036, 0.034, 0.02, 14), mats.metal);
    clasp.position.set(side * 0.155, 0.165, -0.12);
    add(bones.chest, clasp, meshes);
    const gem = new THREE.Mesh(latheEllipsoid(0.016, 0.016, 0.012, 12), mats.rune);
    gem.position.set(side * 0.155, 0.165, -0.098);
    add(bones.chest, gem, meshes);
  }
  return pieces;
}

export function buildClothing(
  bones: MageBones,
  mats: MageMaterials,
  meshes: THREE.Mesh[],
): ClothPiece[] {
  buildTorsoClothing(bones, mats, meshes);
  buildArmClothing(-1, bones, mats, meshes);
  buildArmClothing(1, bones, mats, meshes);
  buildLegClothing(-1, bones, mats, meshes);
  buildLegClothing(1, bones, mats, meshes);
  const coat = buildCoat(bones, mats);
  const cape = buildCape(bones, mats, meshes);
  return [...coat, ...cape];
}
