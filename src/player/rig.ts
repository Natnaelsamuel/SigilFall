import * as THREE from 'three';
import type { MageMaterials } from './materials';

export interface MageBones {
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  handL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  handR: THREE.Group;
  thighL: THREE.Group;
  kneeL: THREE.Group;
  footL: THREE.Group;
  thighR: THREE.Group;
  kneeR: THREE.Group;
  footR: THREE.Group;
}

export interface ClothPiece {
  mesh: THREE.Mesh;
  base: Float32Array;
  width: number;
  height: number;
  windX: number;
  windZ: number;
  phase: number;
  trail: number;
  lift: number;
}

export interface CastGlowRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
}

export interface MageRig {
  root: THREE.Group;
  visual: THREE.Group;
  bones: MageBones;
  materials: MageMaterials;
  meshes: THREE.Mesh[];
  cloth: ClothPiece[];
  castGlow: CastGlowRig;
}
