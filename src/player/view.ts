import * as THREE from 'three';
import { CONFIG } from '../config';
import type { PlayerState } from '../core/movement';
import { easeInOutCubic, easeOutCubic } from '../fx/easing';
import { spellByKey } from '../magic/spells';
import type { SpellKey } from '../magic/types';
import { AfterimageSystem } from './afterimage';
import { animateMage } from './animate';
import { createMageRig } from './build';
import { castFor, evaluateCast, type CastDefinition, type CastPose } from './cast';
import { loadGlbMage, type GlbMageController } from './glbPlayer';
import { createMageEnvMap } from './materials';
import type { MageRig } from './rig';

export interface PlayerView {
  group: THREE.Group;
  rig: MageRig;
  sync(state: PlayerState, dt: number, elapsed: number): void;
  playCast(key: SpellKey): void;
  playHit(): void;
  reset(): void;
}

const HIT_DURATION = 0.46;

export function createPlayerView(
  renderer?: THREE.WebGLRenderer,
  scene?: THREE.Scene,
): PlayerView {
  const envMap = renderer ? createMageEnvMap(renderer) : null;
  const rig = createMageRig(envMap);
  const afterimage = new AfterimageSystem(scene ?? null);

  let glb: GlbMageController | null = null;
  let cast: { def: CastDefinition; time: number } | null = null;
  let hitTime = -1;
  let stride = 0;
  let motion = 0;
  let dashBlend = 0;
  let idle = 1;

  // In browser runtime, load the optimized rigged/animated GLB wizard and swap it in.
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    loadGlbMage(
      './models/mage.glb',
      envMap,
      (controller) => {
        glb = controller;
        rig.visual.visible = false;
        rig.root.add(controller.group);
        Object.assign(rig.bones, controller.bones);
        rig.castGlow = controller.castGlow;
      },
      (err) => {
        console.warn('Could not load mage.glb, keeping procedural fallback:', err);
      },
    );
  }

  return {
    group: rig.root,
    rig,
    sync(state: PlayerState, dt: number, elapsed: number): void {
      const step = Math.max(0, dt);
      const dashing = state.dashTime > 0;
      rig.root.position.set(state.x, 0, state.z);
      rig.root.rotation.y = state.facing;

      if (glb) {
        glb.sync(state, step, elapsed);
        if (dashing) rig.root.updateMatrixWorld(true);
        afterimage.update(step, dashing, glb.meshes);
        return;
      }

      const speed = Math.hypot(state.vx, state.vz);
      const targetMotion = Math.min(1.5, speed / CONFIG.player.maxSpeed);
      motion = THREE.MathUtils.damp(motion, targetMotion, 5.5, step);
      dashBlend = THREE.MathUtils.damp(dashBlend, dashing ? 1 : 0, 14, step);
      const moving = speed > 0.35 && !dashing;
      idle = THREE.MathUtils.damp(idle, moving || dashing ? 0 : 1, 3.5, step);
      stride += step * Math.PI * 2 * (1.55 + Math.min(motion, 1) * 1.2);

      let castPose: CastPose | null = null;
      let castWeight = 0;
      if (cast) {
        cast.time += step;
        const sample = evaluateCast(cast.def, cast.time);
        if (!sample.active) cast = null;
        else {
          castPose = sample.pose;
          castWeight = sample.weight;
        }
      }

      let hitWeight = 0;
      if (hitTime >= 0) {
        hitTime += step;
        if (hitTime >= HIT_DURATION) {
          hitTime = -1;
        } else {
          const t = hitTime / HIT_DURATION;
          hitWeight =
            t < 0.18
              ? easeOutCubic(t / 0.18)
              : 1 - easeInOutCubic((t - 0.18) / 0.82);
        }
      }

      animateMage(
        rig,
        { motion, dash: dashBlend, idle, stride, castPose, castWeight, hitWeight },
        step,
        elapsed,
      );

      if (dashing) rig.root.updateMatrixWorld(true);
      afterimage.update(step, dashing, rig.meshes);
    },
    playCast(key: SpellKey): void {
      if (glb) {
        glb.playCast(key);
        return;
      }
      cast = { def: castFor(key), time: 0 };
      const spell = spellByKey(key);
      rig.castGlow.material.color.copy(new THREE.Color(spell.tint).multiplyScalar(2.6));
      rig.castGlow.light.color.set(spell.tint);
    },
    reset(): void {
      glb?.reset();
      afterimage.reset();
      hitTime = -1;
      cast = null;
      idle = 1;
      motion = dashBlend = stride = 0;
    },
    playHit(): void {
      if (glb) {
        glb.playHit();
        return;
      }
      hitTime = 0;
    },
  };
}
