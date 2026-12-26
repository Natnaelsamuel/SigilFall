import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CONFIG } from '../config';
import type { PlayerState } from '../core/movement';
import { spellByKey } from '../magic/spells';
import type { SpellKey } from '../magic/types';
import type { CastGlowRig, MageBones } from './rig';

const CAST_CLIP_BY_SPELL: Record<SpellKey, string> = {
  starfall: 'Cast_Starfall',
  singularity: 'Cast_Singularity',
  stormstep: 'Cast_Stormstep',
  titanHand: 'Cast_TitanHand',
  timeFracture: 'Cast_TimeFracture',
  skybreak: 'Cast_Skybreak',
};

const BONE_MAP: Array<[keyof MageBones, string]> = [
  ['hips', 'Hips'],
  ['spine', 'Spine'],
  ['chest', 'Chest'],
  ['neck', 'Neck'],
  ['head', 'Head'],
  ['shoulderL', 'ShoulderL'],
  ['elbowL', 'ForearmL'],
  ['handL', 'HandL'],
  ['shoulderR', 'ShoulderR'],
  ['elbowR', 'ForearmR'],
  ['handR', 'HandR'],
  ['thighL', 'ThighL'],
  ['kneeL', 'ShinL'],
  ['footL', 'FootL'],
  ['thighR', 'ThighR'],
  ['kneeR', 'ShinR'],
  ['footR', 'FootR'],
];

function findBone(root: THREE.Object3D, gltfName: string): THREE.Object3D | null {
  const candidates = [
    gltfName,
    gltfName.replace(/([LR])$/, '.$1'),
    gltfName.replace(/([LR])$/, '_$1'),
  ];
  for (const name of candidates) {
    const found = root.getObjectByName(name);
    if (found) return found;
  }
  return null;
}

export interface GlbMageController {
  group: THREE.Group;
  bones: Partial<MageBones>;
  meshes: THREE.Mesh[];
  castGlow: CastGlowRig;
  sync(state: PlayerState, dt: number, elapsed: number): void;
  playCast(key: SpellKey): void;
  playHit(): void;
}

function buildCastGlow(target: THREE.Object3D): CastGlowRig {
  const group = new THREE.Group();
  group.position.set(0, 0.08, 0.04);
  group.visible = false;
  target.add(group);

  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x6fe8ff).multiplyScalar(2.4),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.007, 6, 24), material);
  group.add(ring);

  const light = new THREE.PointLight(0x6fe8ff, 0, 2.6, 2);
  light.position.set(0, 0, 0.06);
  group.add(light);

  return { group, ring, material, light };
}

export function loadGlbMage(
  url: string,
  envMap: THREE.Texture | null,
  onLoaded: (controller: GlbMageController) => void,
  onError?: (err: unknown) => void,
): void {
  const loader = new GLTFLoader();
  loader.load(
    url,
    (gltf: GLTF) => {
      const model = gltf.scene;
      model.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const std = mat as THREE.MeshStandardMaterial;
          if (!std.isMeshStandardMaterial) continue;
          if (envMap) {
            std.envMap = envMap;
            std.envMapIntensity = std.metalness > 0.5 ? 1.15 : 0.7;
          }
          if (std.name.includes('CyanGlow')) {
            std.emissiveIntensity = 1.9;
            std.toneMapped = false;
          }
          std.needsUpdate = true;
        }
      });

      const bones: Partial<MageBones> = {};
      for (const [key, name] of BONE_MAP) {
        const b = findBone(model, name);
        if (b) bones[key] = b as THREE.Group;
      }

      const meshes: THREE.Mesh[] = [];
      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh);
      });

      const handR = bones.handR ?? model;
      const castGlow = buildCastGlow(handR);

      const mixer = new THREE.AnimationMixer(model);
      const actions = new Map<string, THREE.AnimationAction>();
      for (const clip of gltf.animations) {
        const action = mixer.clipAction(clip);
        const looping = clip.name === 'Idle' || clip.name === 'Run' || clip.name === 'Dash';
        action.setLoop(looping ? THREE.LoopRepeat : THREE.LoopOnce, looping ? Infinity : 1);
        action.clampWhenFinished = false;
        actions.set(clip.name, action);
      }

      let currentName = 'Idle';
      let currentAction = actions.get('Idle') ?? null;
      let oneShotTimer = 0;
      let castGlowTimer = 0;
      let castGlowDuration = 1;
      if (currentAction) currentAction.play();

      const switchTo = (name: string, fade = 0.16, reset = false): void => {
        if (currentName === name && !reset) return;
        const next = actions.get(name);
        if (!next) return;
        if (reset) {
          next.reset();
        } else {
          next.reset().setEffectiveWeight(1);
        }
        next.play();
        if (currentAction && currentAction !== next) {
          currentAction.crossFadeTo(next, fade, false);
        }
        currentName = name;
        currentAction = next;
      };

      const controller: GlbMageController = {
        group: model,
        bones,
        meshes,
        castGlow,
        sync(state: PlayerState, dt: number, elapsed: number): void {
          const step = Math.max(0, dt);
          const speed = Math.hypot(state.vx, state.vz);
          const dashing = state.dashTime > 0;

          if (oneShotTimer > 0) {
            oneShotTimer = Math.max(0, oneShotTimer - step);
            if (dashing) {
              oneShotTimer = 0;
            }
          }

          if (dashing) {
            switchTo('Dash', 0.06);
          } else if (oneShotTimer <= 0) {
            if (speed > 0.35) {
              switchTo('Run', 0.09);
              const runAct = actions.get('Run');
              if (runAct) {
                // Match stride cadence to 6.8 m/s ground speed so feet never skate!
                runAct.timeScale = Math.max(0.75, Math.min(1.65, (speed / CONFIG.player.maxSpeed) * 1.25));
              }
            } else {
              switchTo('Idle', 0.14);
            }
          }

          if (castGlowTimer > 0) {
            castGlowTimer = Math.max(0, castGlowTimer - step);
            const t = 1 - castGlowTimer / castGlowDuration;
            const env = Math.sin(Math.min(1, t) * Math.PI);
            castGlow.group.visible = true;
            castGlow.ring.rotation.z = elapsed * 4.5;
            castGlow.ring.scale.setScalar(0.65 + env * 0.75);
            castGlow.material.opacity = env * 0.92;
            castGlow.light.intensity = env * 3.4;
          } else {
            castGlow.group.visible = false;
            castGlow.light.intensity = 0;
          }

          mixer.update(step);
        },
        playCast(key: SpellKey): void {
          const clipName = CAST_CLIP_BY_SPELL[key] ?? 'Cast_Starfall';
          const clip = gltf.animations.find((c) => c.name === clipName);
          const dur = clip ? clip.duration : 1.0;
          oneShotTimer = dur * 0.92;
          castGlowDuration = dur;
          castGlowTimer = dur;
          const spell = spellByKey(key);
          castGlow.material.color.copy(new THREE.Color(spell.tint).multiplyScalar(2.6));
          castGlow.light.color.set(spell.tint);
          switchTo(clipName, 0.1, true);
        },
        playHit(): void {
          const clip = gltf.animations.find((c) => c.name === 'Hit');
          oneShotTimer = clip ? clip.duration * 0.92 : 0.48;
          switchTo('Hit', 0.06, true);
        },
      };

      onLoaded(controller);
    },
    undefined,
    (err) => {
      if (onError) onError(err);
    },
  );
}
