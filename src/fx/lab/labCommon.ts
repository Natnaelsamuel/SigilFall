import * as THREE from 'three';
import { createParticles, type ParticleField } from '../particles';
import type { LabEffectContext } from './labTypes';

export function disposeGroup(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const holder = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (holder.geometry) geometries.add(holder.geometry);
    if (!holder.material) return;
    const list = Array.isArray(holder.material) ? holder.material : [holder.material];
    for (const material of list) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}

export function makeRibbon(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  tubularSegments = 72,
  radialSegments = 6,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return new THREE.Mesh(geometry, material);
}

export function makeParticles(
  ctx: LabEffectContext,
  count: number,
  colorA: number,
  colorB: number,
  sizeMin: number,
  sizeMax: number,
  intensity = 2.6,
): ParticleField {
  return createParticles(count, colorA, colorB, sizeMin, sizeMax, {
    pixelRatio: ctx.pixelRatio,
    intensity,
  });
}

export function setUniform(material: THREE.ShaderMaterial, name: string, value: number): void {
  material.uniforms[name].value = value;
}

export function addLight(
  group: THREE.Group,
  color: number,
  intensity: number,
  distance = 18,
): THREE.PointLight {
  const light = new THREE.PointLight(color, intensity, distance, 2);
  group.add(light);
  return light;
}
