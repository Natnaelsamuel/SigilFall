import * as THREE from 'three';
import type { ClothPiece } from './rig';

export interface ClothPanelOptions {
  widthTop: number;
  widthBottom: number;
  height: number;
  curve: number;
  segmentsX?: number;
  segmentsY?: number;
  material: THREE.Material;
  parent: THREE.Object3D;
  position: [number, number, number];
  rotationY: number;
  phase: number;
  trail: number;
  lift: number;
}

export function createClothPiece(options: ClothPanelOptions): ClothPiece {
  const segX = options.segmentsX ?? 6;
  const segY = options.segmentsY ?? 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const width = options.widthTop + (options.widthBottom - options.widthTop) * v;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX - 0.5;
      const x = u * width;
      const y = -v * options.height;
      const z = -Math.abs(options.curve) * Math.pow(u * 2, 2) * (0.4 + 0.6 * v);
      positions.push(x, y, z);
    }
  }

  const row = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, options.material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.set(...options.position);
  mesh.rotation.y = options.rotationY;
  mesh.userData.noGhost = true;
  options.parent.add(mesh);

  return {
    mesh,
    base: new Float32Array(positions),
    width: options.widthBottom,
    height: options.height,
    windX: Math.sin(options.rotationY),
    windZ: -Math.cos(options.rotationY),
    phase: options.phase,
    trail: options.trail,
    lift: options.lift,
  };
}

export function updateCloth(
  cloth: ClothPiece[],
  elapsed: number,
  motion: number,
  dash: number,
  stride: number,
): void {
  for (const piece of cloth) {
    const attribute = piece.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const base = piece.base;
    const halfWidth = piece.width * 0.5;
    const motionAmount = motion + dash * 0.6;

    for (let i = 0; i < attribute.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const v = Math.min(1, Math.max(0, -by / piece.height));
      const u = bx / halfWidth;
      const sway =
        Math.sin(elapsed * 1.9 + piece.phase + v * 2.6 + u * 0.9) * 0.022 * v * (0.5 + motion * 0.7);
      const flutter =
        Math.sin(elapsed * 4.6 + piece.phase * 1.7 + v * 5.5 + u * 2.1) *
        0.011 *
        v *
        (0.4 + motion + Math.abs(Math.sin(stride)) * 0.4);
      const wind = motionAmount * piece.trail * v * v;
      const y = by + piece.lift * motion * v * v;
      attribute.setXYZ(
        i,
        bx + piece.windX * wind,
        y,
        bz + piece.windZ * wind + sway + flutter,
      );
    }
    attribute.needsUpdate = true;
    piece.mesh.geometry.computeVertexNormals();
  }
}
