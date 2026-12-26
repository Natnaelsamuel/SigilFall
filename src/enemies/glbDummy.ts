import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

let cachedPromise: Promise<GLTF> | null = null;

/**
 * Loads harvestman.glb once and shares its geometry/textures across all enemy instances
 * for minimal GTX 1650 VRAM usage.
 */
export function loadHarvestmanAsset(): Promise<GLTF> {
  if (!cachedPromise) {
    const loader = new GLTFLoader();
    cachedPromise = new Promise<GLTF>((resolve, reject) => {
      loader.load(
        './models/harvestman.glb',
        (gltf) => resolve(gltf),
        undefined,
        (err) => reject(err),
      );
    });
  }
  return cachedPromise;
}

export interface HarvestmanInstance {
  root: THREE.Object3D;
  material: THREE.MeshStandardMaterial | null;
  play(name: 'Idle' | 'Walk' | 'Hit' | 'Lift' | 'Death', fade?: number, forceReset?: boolean): void;
  update(dt: number): void;
}

export interface HarvestmanSpawnOptions {
  tint?: number;
  emissive?: number;
  emissiveIntensity?: number;
}

export function spawnHarvestmanInstance(
  gltf: GLTF,
  seedIndex = 0,
  options: HarvestmanSpawnOptions = {},
): HarvestmanInstance {
  const root = cloneSkinned(gltf.scene);
  let ownedMat: THREE.MeshStandardMaterial | null = null;

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat && mat.isMeshStandardMaterial) {
      if (!ownedMat) {
        ownedMat = mat.clone();
        ownedMat.normalScale.set(1.35, 1.35);
        // Grounded dark-fantasy PBR sheen so creatures don't look glossy/washed out.
        ownedMat.envMapIntensity = 0.42;
        ownedMat.metalness = Math.min(ownedMat.metalness, 0.05);
      }
      mesh.material = ownedMat;
    }
  });

  const mat = ownedMat as THREE.MeshStandardMaterial | null;
  if (mat) {
    if (options.tint !== undefined) mat.color.multiply(new THREE.Color(options.tint));
    if (options.emissive !== undefined) {
      mat.emissive.setHex(options.emissive);
      mat.emissiveIntensity = options.emissiveIntensity ?? 0;
    }
  }

  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of gltf.animations) {
    const act = mixer.clipAction(clip);
    const loops = clip.name === 'Idle' || clip.name === 'Walk' || clip.name === 'Lift';
    act.setLoop(loops ? THREE.LoopRepeat : THREE.LoopOnce, loops ? Infinity : 1);
    act.clampWhenFinished = clip.name === 'Death';
    actions.set(clip.name, act);
  }

  let currentName: string = 'Idle';
  let current = actions.get('Idle') ?? null;
  if (current) {
    current.play();
    // Stagger each enemy's idle phase so they never sway in robotic unison.
    current.time = (seedIndex * 0.62) % Math.max(0.1, current.getClip().duration);
  }

  const play = (
    name: 'Idle' | 'Walk' | 'Hit' | 'Lift' | 'Death',
    fade = 0.16,
    forceReset = false,
  ): void => {
    if (currentName === name && !forceReset) return;
    const next = actions.get(name);
    if (!next) return;
    next.reset().setEffectiveWeight(1).play();
    if (current && current !== next) {
      current.crossFadeTo(next, fade, false);
    }
    currentName = name;
    current = next;
  };

  return {
    root,
    material: ownedMat,
    play,
    update(dt: number): void {
      mixer.update(Math.max(0, dt));
    },
  };
}
