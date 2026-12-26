import * as THREE from 'three';
import { CONFIG } from '../config';
import type { DummyState } from './dummy';
import { loadHarvestmanAsset, spawnHarvestmanInstance, type HarvestmanInstance } from './glbDummy';

export interface DummyView {
  group: THREE.Group;
  update(
    dummy: DummyState,
    dt: number,
    elapsed: number,
    camera: THREE.Camera,
    showBars?: boolean,
  ): void;
}

export function createDummyView(dummy: DummyState): DummyView {
  const group = new THREE.Group();
  group.position.set(dummy.x, 0, dummy.z);
  group.rotation.y = Math.atan2(-dummy.x, -dummy.z);

  const tilt = new THREE.Group();
  const figure = new THREE.Group();
  tilt.add(figure);
  group.add(tilt);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x2a3142,
    roughness: 0.9,
    metalness: 0.08,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4a382c,
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x6b5a45,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
    emissive: 0x000000,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x8a7a63,
    roughness: 0.9,
    metalness: 0,
    flatShading: true,
    emissive: 0x000000,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0xbfefff,
    emissive: 0x7fd8ff,
    emissiveIntensity: 1.6,
    roughness: 0.3,
    flatShading: true,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x8fe6ff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.34, 8), stoneMat);
  pedestal.position.y = 0.17;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  figure.add(pedestal);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.15, 6), woodMat);
  post.position.y = 0.9;
  post.castShadow = true;
  figure.add(post);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.85, 7), bodyMat);
  torso.position.y = 1.55;
  torso.castShadow = true;
  figure.add(torso);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.18), woodMat);
  bar.position.y = 1.88;
  bar.castShadow = true;
  figure.add(bar);

  for (const side of [-1, 1]) {
    const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), bodyMat);
    hand.position.set(side * 0.83, 1.86, 0);
    hand.castShadow = true;
    figure.add(hand);
  }

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), headMat);
  head.position.y = 2.26;
  head.castShadow = true;
  figure.add(head);

  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.04), runeMat);
  slit.position.set(0, 2.27, 0.25);
  figure.add(slit);

  const targetRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.032, 6, 20), runeMat);
  targetRing.position.set(0, 1.6, 0.48);
  figure.add(targetRing);

  const targetCore = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), runeMat);
  targetCore.position.set(0, 1.6, 0.5);
  figure.add(targetCore);

  const aura = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 5, 36), ringMat);
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 1.5;
  figure.add(aura);

  const orbiters: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const orbiter = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), ringMat);
    orbiters.push(orbiter);
    figure.add(orbiter);
  }

  const barGroup = new THREE.Group();
  barGroup.position.y = 3.0;
  group.add(barGroup);

  const barBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.14),
    new THREE.MeshBasicMaterial({
      color: 0x08101e,
      transparent: true,
      opacity: 0.8,
      depthTest: false,
      depthWrite: false,
    }),
  );
  barBg.renderOrder = 10;
  barGroup.add(barBg);

  const fillGeometry = new THREE.PlaneGeometry(1.12, 0.08);
  fillGeometry.translate(0.56, 0, 0);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    depthWrite: false,
  });
  const fill = new THREE.Mesh(fillGeometry, fillMat);
  fill.position.set(-0.56, 0, 0.002);
  fill.renderOrder = 11;
  barGroup.add(fill);

  const tint = new THREE.Color();
  const barWorld = new THREE.Vector3();
  const toBar = new THREE.Vector3();
  const forward = new THREE.Vector3();

  let harvestman: HarvestmanInstance | null = null;
  let wasAlive = dummy.alive;
  let prevHitFlash = dummy.hitFlash;
  let hitAnimTimer = 0;

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    loadHarvestmanAsset()
      .then((gltf) => {
        harvestman = spawnHarvestmanInstance(gltf, dummy.id);
        // Hide procedural fallback sticks and swap in the rigged Harvestman.
        for (const child of figure.children) child.visible = false;
        figure.add(harvestman.root);
        // Keep the subtle targeting aura ring grounded at the monster's feet.
        aura.visible = true;
        aura.position.y = 0.04;
        aura.scale.setScalar(1.32);
        barGroup.position.y = 3.25;
      })
      .catch((err) => {
        console.warn('Could not load harvestman.glb, keeping fallback dummy:', err);
      });
  }

  return {
    group,
    update(
      state: DummyState,
      dt: number,
      elapsed: number,
      camera: THREE.Camera,
      showBars = true,
    ): void {
      const step = Math.max(0, dt);
      const flash = state.hitFlash > 0 ? state.hitFlash / CONFIG.training.dummyHitFlash : 0;
      const push = flash * 0.28;
      group.position.set(state.x + state.hitDirX * push, state.liftY, state.z + state.hitDirZ * push);
      tilt.rotation.x = THREE.MathUtils.damp(tilt.rotation.x, state.hitDirZ * flash * 0.28, 14, step);
      tilt.rotation.z = THREE.MathUtils.damp(tilt.rotation.z, -state.hitDirX * flash * 0.28, 14, step);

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
          // Sink gently only near the very end before respawn.
          const sink = state.respawnTimer < 0.65 ? (0.65 - state.respawnTimer) / 0.65 : 0;
          figure.position.y = -sink * 1.4;
          figure.scale.setScalar(Math.max(0.001, 1 - sink * 0.35));
        } else {
          if (!wasAlive) {
            wasAlive = true;
            harvestman.play('Idle', 0.22, true);
          }
          figure.position.y = THREE.MathUtils.damp(figure.position.y, 0, 12, step);
          figure.scale.setScalar(THREE.MathUtils.damp(figure.scale.x, 1, 10, step));

          if (state.liftY > 0.15) {
            figure.rotation.y += step * 2.2;
            harvestman.play('Lift', 0.12);
          } else {
            figure.rotation.y = THREE.MathUtils.damp(figure.rotation.y, 0, 12, step);
            if (justHit) {
              hitAnimTimer = 0.45;
              harvestman.play('Hit', 0.06, true);
            } else if (hitAnimTimer > 0) {
              hitAnimTimer = Math.max(0, hitAnimTimer - step);
              if (hitAnimTimer <= 0) harvestman.play('Idle', 0.18);
            } else {
              harvestman.play('Idle', 0.2);
            }
          }
        }

        if (harvestman.material) {
          harvestman.material.emissive.copy(tint);
          harvestman.material.emissiveIntensity = flash * 1.35;
        }
        ringMat.color.setHex(0x8fe6ff).lerp(tint, flash);
        ringMat.opacity = 0.09 + 0.03 * Math.sin(elapsed * 2.5) + flash * 0.25;
        aura.rotation.z = elapsed * 0.55;
        harvestman.update(step);
      } else {
        const targetScale = state.alive ? 1 : 0.001;
        const scale = THREE.MathUtils.damp(figure.scale.x, targetScale, state.alive ? 10 : 14, step);
        figure.scale.setScalar(Math.max(0.001, scale));
        figure.position.y = THREE.MathUtils.damp(figure.position.y, state.alive ? 0 : -0.5, 12, step);
        if (!state.alive) figure.rotation.y += step * 5;
        else if (state.liftY > 0.05) figure.rotation.y += step * 4.2;
        else figure.rotation.y = THREE.MathUtils.damp(figure.rotation.y, 0, 16, step);

        bodyMat.emissive.copy(tint);
        bodyMat.emissiveIntensity = flash * 2.4;
        headMat.emissive.copy(tint);
        headMat.emissiveIntensity = flash * 2.1;
        runeMat.emissive.copy(tint);
        runeMat.emissiveIntensity = 1.2 + 0.5 * Math.sin(elapsed * 3) + flash * 3.5;
        runeMat.color.setHex(0xbfefff).lerp(tint, flash * 0.65);
        ringMat.color.setHex(0x8fe6ff).lerp(tint, flash);
        ringMat.opacity = 0.42 + 0.14 * Math.sin(elapsed * 2.5) + flash * 0.3;

        aura.rotation.z = elapsed * 0.8;
        aura.position.y = 1.5 + Math.sin(elapsed * 1.8) * 0.05;
        orbiters.forEach((orbiter, i) => {
          const angle = elapsed * 1.6 + (i * Math.PI * 2) / 3;
          orbiter.position.set(
            Math.cos(angle) * 0.66,
            1.5 + Math.sin(elapsed * 1.8 + i) * 0.06,
            Math.sin(angle) * 0.66,
          );
          orbiter.rotation.set(elapsed * 3, elapsed * 2, elapsed);
          orbiter.scale.setScalar(state.alive ? 1 : 0.001);
        });
      }

      barGroup.visible = false;
      if (state.alive && showBars) {
        const barY = harvestman ? 3.25 : 3.0;
        barWorld.set(state.x, barY + state.liftY, state.z);
        camera.getWorldDirection(forward);
        toBar.copy(barWorld).sub(camera.position);
        if (toBar.dot(forward) > 0.25) {
          barGroup.visible = true;
          const distance = camera.position.distanceTo(barWorld);
          barGroup.scale.setScalar(Math.max(0.05, distance * CONFIG.training.healthBarScale));
          const ratio = Math.max(0, Math.min(1, state.hp / state.maxHp));
          fill.scale.x = Math.max(0.001, ratio);
          fillMat.color.setHex(ratio < 0.35 ? 0xff6a4a : 0xffb347);
          const worldYaw = Math.atan2(camera.position.x - state.x, camera.position.z - state.z);
          barGroup.rotation.y = worldYaw - group.rotation.y;
        }
      }
    },
  };
}
