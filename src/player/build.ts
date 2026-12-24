import * as THREE from 'three';
import { buildClothing } from './clothing';
import { buildHead } from './head';
import { buildLimbs } from './limbs';
import { createMageMaterials } from './materials';
import type { CastGlowRig, MageRig } from './rig';
import { buildSkeleton } from './skeleton';
import { buildTorso } from './torso';

function buildCastGlow(hand: THREE.Group): CastGlowRig {
  const group = new THREE.Group();
  group.position.set(0, -0.09, 0.075);
  group.visible = false;
  hand.add(group);

  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x6fe8ff).multiplyScalar(2.6),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 24), material);
  group.add(ring);

  const light = new THREE.PointLight(0x6fe8ff, 0, 2.4, 2);
  light.position.set(0, 0, 0.05);
  group.add(light);

  return { group, ring, material, light };
}

export function createMageRig(envMap?: THREE.Texture | null): MageRig {
  const materials = createMageMaterials(envMap);
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  const visual = new THREE.Group();
  root.add(visual);

  const bones = buildSkeleton(visual);
  const meshes: THREE.Mesh[] = [];
  buildTorso(bones, materials, meshes);
  buildHead(bones, materials, meshes);
  buildLimbs(bones, materials, meshes);
  const cloth = buildClothing(bones, materials, meshes);
  const castGlow = buildCastGlow(bones.handR);

  return { root, visual, bones, materials, meshes, cloth, castGlow };
}
