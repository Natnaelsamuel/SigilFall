import * as THREE from 'three';
import { CONFIG } from '../config';
import { enemyVisual, type EnemyState } from './enemy';
import { loadHarvestmanAsset, spawnHarvestmanInstance, type HarvestmanInstance } from './glbDummy';

const auraGeometry = new THREE.RingGeometry(0.62, 0.82, 32);
auraGeometry.rotateX(-Math.PI / 2);
const eyeGeometry = new THREE.SphereGeometry(0.045, 6, 6);
const fallbackBodyGeometry = new THREE.CylinderGeometry(0.3, 0.46, 1.8, 7);
const fallbackHeadGeometry = new THREE.IcosahedronGeometry(0.26, 0);
const shadowGeometry = new THREE.PlaneGeometry(1.85, 1.85);
shadowGeometry.rotateX(-Math.PI / 2);
let sharedShadowTexture: THREE.CanvasTexture | null = null;

function getSharedShadowTexture(): THREE.CanvasTexture {
  if (!sharedShadowTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    sharedShadowTexture = new THREE.CanvasTexture(canvas);
  }
  return sharedShadowTexture;
}
const barBgGeometry = new THREE.PlaneGeometry(1.2, 0.14);
const barFillGeometry = new THREE.PlaneGeometry(1.12, 0.08);
barFillGeometry.translate(0.56, 0, 0);
const WARN_COLOR = new THREE.Color(0xffd27a);
const LOW_HEALTH_COLOR = new THREE.Color(0xff6a4a);
const HIT_FLASH_DURATION = CONFIG.training.dummyHitFlash;
const SINK_TIME = 0.55;

export interface EnemyView {
  ready: Promise<void>;
  group: THREE.Group;
  update(enemy: EnemyState, dt: number, elapsed: number, camera: THREE.Camera, showBars?: boolean): void;
  dispose(): void;
}

export function createEnemyView(enemy: EnemyState): EnemyView {
  const visual = enemyVisual(enemy.kind);
  const group = new THREE.Group();
  group.position.set(enemy.x, 0, enemy.z);
  group.rotation.y = enemy.facing;

  const tilt = new THREE.Group();
  const figure = new THREE.Group();
  figure.scale.setScalar(visual.scale);
  tilt.add(figure);
  group.add(tilt);

  const glowColor = new THREE.Color(visual.glow);
  const auraMaterial = new THREE.MeshBasicMaterial({
    color: visual.aura,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const aura = new THREE.Mesh(auraGeometry, auraMaterial);
  aura.position.y = 0.03;
  aura.scale.setScalar(visual.scale * 0.92);
  group.add(aura);

  // Shared contact shadow geometry/texture avoids mid-combat GPU texture uploads.
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getSharedShadowTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shadowDisc = new THREE.Mesh(shadowGeometry, shadowMat);
  shadowDisc.position.y = 0.022;
  shadowDisc.scale.setScalar(visual.scale);
  group.add(shadowDisc);

  const eyeMaterial = new THREE.MeshBasicMaterial({
    color: glowColor.clone().multiplyScalar(2.2),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    eye.position.set(side * 0.085, 2.1, 0.2);
    eyes.add(eye);
  }
  figure.add(eyes);

  const fallbackMaterial = new THREE.MeshStandardMaterial({
    color: visual.tint,
    roughness: 0.72,
    metalness: 0.12,
    emissive: visual.glow,
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const fallback = new THREE.Group();
  const fallbackBody = new THREE.Mesh(fallbackBodyGeometry, fallbackMaterial);
  fallbackBody.position.y = 0.95;
  fallbackBody.castShadow = true;
  fallback.add(fallbackBody);
  const fallbackHead = new THREE.Mesh(fallbackHeadGeometry, fallbackMaterial);
  fallbackHead.position.y = 2.05;
  fallbackHead.castShadow = true;
  fallback.add(fallbackHead);
  figure.add(fallback);

  const barGroup = new THREE.Group();
  barGroup.position.y = 2.52 * visual.scale + 0.55;
  group.add(barGroup);
  const barBgMaterial = new THREE.MeshBasicMaterial({
    color: 0x08101e,
    transparent: true,
    opacity: 0.8,
    depthTest: false,
    depthWrite: false,
  });
  const barBg = new THREE.Mesh(barBgGeometry, barBgMaterial);
  barBg.renderOrder = 10;
  barGroup.add(barBg);
  const barFillMaterial = new THREE.MeshBasicMaterial({
    color: visual.aura,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
  });
  const barFill = new THREE.Mesh(barFillGeometry, barFillMaterial);
  barFill.position.set(-0.56, 0, 0.002);
  barFill.renderOrder = 11;
  barGroup.add(barFill);

  const tint = new THREE.Color();
  const eyeColor = new THREE.Color();
  const barWorld = new THREE.Vector3();
  const toBar = new THREE.Vector3();
  const forward = new THREE.Vector3();

  let harvestman: HarvestmanInstance | null = null;
  let wasAlive = true;
  let prevHitFlash = enemy.hitFlash;
  let hitAnimTimer = 0;

  let disposed = false;
  let ready = Promise.resolve();
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    ready = loadHarvestmanAsset()
      .then((gltf) => {
        if (disposed) return;
        harvestman = spawnHarvestmanInstance(gltf, enemy.id, {
          tint: visual.tint,
          emissive: visual.glow,
          emissiveIntensity: 0,
        });
        fallback.visible = false;
        // Hide glowing cartoon eye spheres so the Harvestman's real hollow face reads clearly.
        eyes.visible = false;
        figure.add(harvestman.root);
      })
      .catch((err) => {
        console.warn('Could not load harvestman.glb, keeping fallback enemy:', err);
      });
  }

  return {
    ready,
    group,
    update(state, dt, elapsed, camera, showBars = true) {
      const step = Math.max(0, dt);
      const flash = state.hitFlash > 0 ? Math.min(1, state.hitFlash / HIT_FLASH_DURATION) : 0;
      const windup = state.alive && state.attackPhase === 'windup' ? 0.5 + 0.5 * Math.sin(elapsed * 28) : 0;
      const push = flash * 0.12;
      group.position.set(
        state.x + state.hitDirX * push,
        state.liftY,
        state.z + state.hitDirZ * push,
      );
      group.rotation.y = state.facing;
      tilt.rotation.x = THREE.MathUtils.damp(tilt.rotation.x, state.hitDirZ * flash * 0.22, 14, step);
      tilt.rotation.z = THREE.MathUtils.damp(tilt.rotation.z, -state.hitDirX * flash * 0.22, 14, step);

      tint.setHex(state.hitTint);

      if (harvestman) {
        const justHit = state.hitFlash > prevHitFlash + 0.01;
        prevHitFlash = state.hitFlash;
        if (!state.alive) {
          if (wasAlive) {
            wasAlive = false;
            hitAnimTimer = 0;
            harvestman.play('Death', 0.08, true);
          }
          const sink = state.deadTimer < SINK_TIME ? (SINK_TIME - state.deadTimer) / SINK_TIME : 0;
          figure.position.y = -sink * 1.1;
          figure.scale.setScalar(Math.max(0.001, state.scale * (1 - sink * 0.28)));
        } else {
          if (!wasAlive) {
            wasAlive = true;
            harvestman.play('Idle', 0.2, true);
          }
          figure.position.y = THREE.MathUtils.damp(figure.position.y, 0, 12, step);
          figure.scale.setScalar(THREE.MathUtils.damp(figure.scale.x, state.scale, 10, step));
          if (state.liftY > 0.12) {
            figure.rotation.y += step * 2.2;
            harvestman.play('Lift', 0.12);
          } else {
            figure.rotation.y = THREE.MathUtils.damp(figure.rotation.y, 0, 12, step);
            if (justHit) {
              hitAnimTimer = 0.42;
              harvestman.play('Hit', 0.06, true);
            } else if (hitAnimTimer > 0) {
              hitAnimTimer = Math.max(0, hitAnimTimer - step);
              if (hitAnimTimer <= 0) harvestman.play(state.moving ? 'Walk' : 'Idle', 0.16);
            } else {
              harvestman.play(state.moving ? 'Walk' : 'Idle', 0.18);
            }
          }
        }
        if (harvestman.material) {
          harvestman.material.emissive.copy(glowColor).lerp(tint, flash);
          // Realistic dark PBR flesh at rest: only glow briefly on hit or slight telegraph on windup.
          harvestman.material.emissiveIntensity = flash * 1.45 + windup * 0.14;
        }
        harvestman.update(step);
      } else {
        if (!state.alive) figure.rotation.y += step * 4;
        else if (state.liftY > 0.12) figure.rotation.y += step * 4.2;
        else figure.rotation.y = THREE.MathUtils.damp(figure.rotation.y, 0, 16, step);
        fallbackMaterial.emissive.copy(glowColor).lerp(tint, flash);
        fallbackMaterial.emissiveIntensity = flash * 1.6 + windup * 0.18;
      }

      auraMaterial.color.setHex(visual.aura).lerp(WARN_COLOR, windup * 0.8);
      const aliveFade = state.alive ? 1 : Math.max(0, state.deadTimer / CONFIG.enemies.deathDuration);
      auraMaterial.opacity = (0.07 + 0.03 * Math.sin(elapsed * 2.5 + state.id) + flash * 0.25 + windup * 0.32) * aliveFade;
      aura.scale.setScalar(state.scale * (0.9 + windup * 0.16 + flash * 0.06));
      shadowMat.opacity = aliveFade;
      shadowDisc.scale.setScalar(state.scale * Math.max(0.45, 1 - state.liftY * 0.12));

      eyeColor.copy(glowColor).multiplyScalar(1.4 + windup * 0.6 + flash * 0.4);
      eyeMaterial.color.copy(eyeColor);
      eyeMaterial.opacity = 0.85 * aliveFade;
      eyes.visible = !harvestman && aliveFade > 0.01;
      eyes.scale.setScalar(1 + windup * 0.2);

      barGroup.visible = false;
      if (state.alive && showBars) {
        barWorld.set(state.x, barGroup.position.y + state.liftY, state.z);
        camera.getWorldDirection(forward);
        toBar.copy(barWorld).sub(camera.position);
        if (toBar.dot(forward) > 0.25) {
          barGroup.visible = true;
          const distance = camera.position.distanceTo(barWorld);
          barGroup.scale.setScalar(Math.max(0.05, distance * CONFIG.training.healthBarScale));
          const ratio = Math.max(0, Math.min(1, state.hp / state.maxHp));
          barFill.scale.x = Math.max(0.001, ratio);
          barFillMaterial.color.setHex(visual.aura);
          if (ratio < 0.35) barFillMaterial.color.copy(LOW_HEALTH_COLOR);
          const worldYaw = Math.atan2(camera.position.x - state.x, camera.position.z - state.z);
          barGroup.rotation.y = worldYaw - group.rotation.y;
        }
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (harvestman) {
        const skeletons = new Set<THREE.Skeleton>();
        harvestman.root.traverse(node => {
          if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton);
        });
        for (const skeleton of skeletons) skeleton.dispose();
        harvestman.material?.dispose();
      }
      auraMaterial.dispose();
      shadowMat.dispose();
      eyeMaterial.dispose();
      fallbackMaterial.dispose();
      barBgMaterial.dispose();
      barFillMaterial.dispose();
    },
  };
}
