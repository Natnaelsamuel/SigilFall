import * as THREE from 'three';
import { disposeGroup } from './lab/labCommon';
import type { LabEffectHandle } from './lab/labTypes';

export interface BoltPoint {
  x: number;
  y: number;
  z: number;
}

export function createChainBolts(
  origin: BoltPoint,
  targets: BoltPoint[],
  duration = 0.65,
): LabEffectHandle {
  const group = new THREE.Group();
  const perBolt = 10;
  const positions = new Float32Array(targets.length * perBolt * 2 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color().setRGB(0.62, 1.9, 2.9),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  group.add(lines);

  const point = (target: BoltPoint, bolt: number, j: number, time: number): BoltPoint => {
    const t = j / perBolt;
    const edge = Math.sin(t * Math.PI);
    const seed = bolt * 3.7 + j * 5.3;
    return {
      x: origin.x + (target.x - origin.x) * t + Math.sin(seed + time * 42) * 0.34 * edge,
      y: origin.y + (target.y - origin.y) * t + Math.cos(seed * 1.4 + time * 37) * 0.3 * edge,
      z: origin.z + (target.z - origin.z) * t + Math.sin(seed * 0.8 + time * 33) * 0.34 * edge,
    };
  };

  const write = (time: number): void => {
    let index = 0;
    targets.forEach((target, bolt) => {
      let prev = point(target, bolt, 0, time);
      for (let j = 1; j <= perBolt; j++) {
        const cur = point(target, bolt, j, time);
        positions[index++] = prev.x;
        positions[index++] = prev.y;
        positions[index++] = prev.z;
        positions[index++] = cur.x;
        positions[index++] = cur.y;
        positions[index++] = cur.z;
        prev = cur;
      }
    });
    geometry.getAttribute('position').needsUpdate = true;
  };

  write(0);
  return {
    group,
    update(time: number): void {
      write(time);
      const fade = Math.max(0, 1 - time / duration);
      material.opacity = fade * (0.7 + 0.3 * Math.sin(time * 48));
    },
    dispose(): void {
      group.removeFromParent();
      disposeGroup(group);
    },
  };
}
