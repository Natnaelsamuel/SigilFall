import * as THREE from 'three';
import type { PlayerState } from './movement';

export interface PlayerView {
  group: THREE.Group;
  sync(state: PlayerState, dt: number, elapsed: number): void;
}

export function createPlayerView(): PlayerView {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';

  const robeMat = new THREE.MeshStandardMaterial({
    color: 0x2c3360,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const hoodMat = new THREE.MeshStandardMaterial({
    color: 0x1b2040,
    roughness: 0.82,
    metalness: 0.06,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xcbbba6,
    roughness: 0.85,
    metalness: 0,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3a2f2c,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xa8f4ff,
    emissive: 0x5fe4ff,
    emissiveIntensity: 2.4,
    roughness: 0.35,
    metalness: 0,
    flatShading: true,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x9af4ff });

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.58, 1.25, 6), robeMat);
  robe.position.y = 0.63;
  robe.castShadow = true;
  group.add(robe);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.2, 6), hoodMat);
  collar.position.y = 1.26;
  collar.castShadow = true;
  group.add(collar);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 0), skinMat);
  head.position.y = 1.48;
  head.castShadow = true;
  group.add(head);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.52, 7), hoodMat);
  hood.position.y = 1.67;
  hood.rotation.x = -0.08;
  hood.castShadow = true;
  group.add(hood);

  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.06), eyeMat);
  eye.position.set(0, 1.5, 0.205);
  group.add(eye);

  const staff = new THREE.Group();
  staff.position.set(0.52, 0.02, 0.04);
  staff.rotation.z = -0.16;

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 1.75, 5), woodMat);
  shaft.position.y = 0.88;
  shaft.castShadow = true;
  staff.add(shaft);

  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), glowMat);
  tip.position.y = 1.84;
  staff.add(tip);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 6), hoodMat);
  grip.position.y = 1.26;
  staff.add(grip);

  group.add(staff);

  return {
    group,
    sync(state: PlayerState, dt: number, elapsed: number): void {
      const speed = Math.hypot(state.vx, state.vz);
      const dashing = state.dashTime > 0;
      const moving = speed > 0.4 && !dashing;

      group.rotation.y = state.facing;
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, dashing ? 0.3 : 0, 20, dt);
      group.position.set(state.x, moving ? Math.sin(elapsed * 9) * 0.035 : 0, state.z);
    },
  };
}
