import * as THREE from 'three';
import { CONFIG } from '../config';

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createArena(): THREE.Group {
  const group = new THREE.Group();
  const { floorRadius, borderRadius, pillarCount, pillarRadius, playRadius } = CONFIG.arena;

  const stone = new THREE.MeshStandardMaterial({
    color: 0x1d2434,
    roughness: 0.93,
    metalness: 0.06,
    flatShading: true,
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    color: 0x131925,
    roughness: 0.96,
    metalness: 0.04,
    flatShading: true,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x2b364c,
    roughness: 0.86,
    metalness: 0.12,
    flatShading: true,
  });
  const rune = new THREE.MeshBasicMaterial({
    color: 0x3d7fae,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(floorRadius, floorRadius * 0.82, 2.4, 40),
    stoneDark,
  );
  base.position.y = -1.21;
  base.receiveShadow = true;
  group.add(base);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(floorRadius, 48), stone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  floor.receiveShadow = true;
  group.add(floor);

  const rings: Array<[number, number, number]> = [
    [2.5, 2.68, 0.55],
    [6.9, 7.06, 0.45],
    [playRadius - 0.1, playRadius, 0.32],
  ];
  for (const [inner, outer, opacity] of rings) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64), rune);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    const mat = rune.clone();
    mat.opacity = opacity;
    ring.material = mat;
    group.add(ring);
  }

  const border = new THREE.Mesh(new THREE.TorusGeometry(borderRadius, 0.34, 6, 72), trim);
  border.rotation.x = Math.PI / 2;
  border.position.y = 0.2;
  border.castShadow = true;
  border.receiveShadow = true;
  group.add(border);

  const rand = makeRng(2033);
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + 0.2;
    const r = pillarRadius + (rand() - 0.5) * 0.5;
    const pillar = new THREE.Group();
    pillar.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    pillar.rotation.y = rand() * Math.PI;

    const intact = i % 3 === 0;
    const height = intact ? 6.1 + rand() * 0.7 : 2.2 + rand() * 2.4;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 1.8), trim);
    plinth.position.y = 0.32;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pillar.add(plinth);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, height, 7), stone);
    shaft.position.y = 0.65 + height / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pillar.add(shaft);

    if (intact) {
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 1.9), trim);
      capital.position.y = 0.65 + height + 0.25;
      capital.castShadow = true;
      pillar.add(capital);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.35, 1.45), stone);
      crown.position.y = 0.65 + height + 0.67;
      crown.castShadow = true;
      pillar.add(crown);
    } else {
      const breakAngle = rand() * Math.PI * 2;
      const chunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.75, 7), stone);
      chunk.position.set(Math.cos(breakAngle) * 0.14, 0.65 + height + 0.12, Math.sin(breakAngle) * 0.14);
      chunk.rotation.set((rand() - 0.5) * 0.7, 0, (rand() - 0.5) * 0.7);
      chunk.castShadow = true;
      pillar.add(chunk);
    }
    group.add(pillar);
  }

  const rubbleGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 10; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 19.8 + rand() * 0.7;
    const size = 0.25 + rand() * 0.45;
    const chunk = new THREE.Mesh(rubbleGeo, stoneDark);
    chunk.position.set(Math.cos(angle) * r, size * 0.58, Math.sin(angle) * r);
    chunk.scale.set(size * (0.8 + rand() * 0.6), size * (0.6 + rand() * 0.4), size * (0.8 + rand() * 0.6));
    chunk.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    chunk.castShadow = true;
    group.add(chunk);
  }

  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 1.1;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 1.5, 7), stone);
    drum.position.set(Math.cos(angle) * 20.1, 0.5, Math.sin(angle) * 20.1);
    drum.rotation.set(0, -angle, Math.PI / 2 + (rand() - 0.5) * 0.4);
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);
  }

  return group;
}
