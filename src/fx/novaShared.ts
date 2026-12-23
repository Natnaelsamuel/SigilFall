import * as THREE from 'three';
import { additive } from './fxUtils';

export type NovaAnimate = (p: number, elapsed: number) => void;

export function flatRing(color: number, inner: number, outer: number, opacity: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64), additive(color, opacity));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.06;
  return mesh;
}
