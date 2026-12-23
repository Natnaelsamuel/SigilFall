import * as THREE from 'three';

export interface FxVisual {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
}

export type FadeMaterial =
  | THREE.MeshBasicMaterial
  | THREE.MeshStandardMaterial
  | THREE.PointsMaterial
  | THREE.LineBasicMaterial;

export interface FadeEntry {
  material: FadeMaterial;
  base: number;
}

export interface SparkField {
  points: THREE.Points;
  positions: Float32Array;
  seeds: Float32Array;
}

let sharedGlow: THREE.CanvasTexture | null = null;

export function getGlowTexture(): THREE.CanvasTexture {
  if (sharedGlow) return sharedGlow;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.72)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  sharedGlow = new THREE.CanvasTexture(canvas);
  return sharedGlow;
}

export function additive(color: number, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function emissive(color: number, intensity = 2, roughness = 0.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness,
    metalness: 0,
    flatShading: true,
    transparent: true,
  });
}

export function createSparkField(count: number, color: number, size: number): SparkField {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seeds[i] = ((i * 0.6180339887) % 1) * Math.PI * 2;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color,
    size,
    map: getGlowTexture(),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, positions, seeds };
}

export function commitSparks(field: SparkField): void {
  const attribute = field.points.geometry.getAttribute('position');
  attribute.needsUpdate = true;
}

export function collectFade(group: THREE.Object3D): FadeEntry[] {
  const result: FadeEntry[] = [];
  const seen = new Set<THREE.Material>();
  group.traverse((obj) => {
    const holder = obj as THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
    if (!holder.material) return;
    const list = Array.isArray(holder.material) ? holder.material : [holder.material];
    for (const material of list) {
      if (seen.has(material)) continue;
      seen.add(material);
      if (
        material instanceof THREE.MeshBasicMaterial ||
        material instanceof THREE.MeshStandardMaterial ||
        material instanceof THREE.PointsMaterial ||
        material instanceof THREE.LineBasicMaterial
      ) {
        result.push({ material, base: material.opacity });
      }
    }
  });
  return result;
}

export function applyFade(entries: FadeEntry[], factor: number): void {
  for (const entry of entries) entry.material.opacity = entry.base * factor;
}

export function disposeGroup(group: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  group.traverse((obj) => {
    const holder = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (holder.geometry && !geometries.has(holder.geometry)) {
      geometries.add(holder.geometry);
      holder.geometry.dispose();
    }
    if (!holder.material) return;
    const list = Array.isArray(holder.material) ? holder.material : [holder.material];
    for (const material of list) {
      if (materials.has(material)) continue;
      materials.add(material);
      material.dispose();
    }
  });
}
