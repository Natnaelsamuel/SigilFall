import * as THREE from 'three';
import { CONFIG } from '../config';
import { additive, commitSparks, createSparkField, emissive } from './fxUtils';
import type { NovaAnimate } from './novaShared';
import { flatRing } from './novaShared';
import { PALETTES } from './palettes';

export function buildFireNova(group: THREE.Group): NovaAnimate {
  const p = PALETTES.fire;
  const radius = CONFIG.spells.nova.radius;
  const ring = flatRing(p.primary, 0.8, 1, 0.85);
  const innerRing = flatRing(p.pale, 0.92, 1, 0.9);
  const burst = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), additive(p.pale, 0.75));
  burst.position.y = 0.3;
  group.add(ring, innerRing, burst);

  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 1.5, 5),
      additive(i % 3 === 0 ? p.pale : i % 3 === 1 ? p.primary : p.deep, 0.68),
    );
    flames.push(flame);
    group.add(flame);
  }

  const sparks = createSparkField(48, p.pale, 0.24);
  group.add(sparks.points);

  return (progress: number, elapsed: number) => {
    const ease = 1 - Math.pow(1 - progress, 3);
    const ringRadius = Math.max(0.05, radius * ease);
    ring.scale.setScalar(ringRadius);
    innerRing.scale.setScalar(ringRadius * 0.98);
    burst.scale.setScalar(0.4 + ease * 2.6);
    burst.rotation.set(elapsed * 2, elapsed * 3, elapsed);
    flames.forEach((flame, i) => {
      const angle = (i / flames.length) * Math.PI * 2;
      const flicker = 0.75 + 0.35 * Math.sin(elapsed * 12 + i * 1.7);
      flame.position.set(
        Math.cos(angle) * ringRadius * 0.96,
        0.35 + flicker * 0.45,
        Math.sin(angle) * ringRadius * 0.96,
      );
      flame.scale.set(0.75 + ease * 0.5, flicker * (0.7 + ease * 0.8), 0.75 + ease * 0.5);
      flame.rotation.y = angle + elapsed * 1.5;
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const lift = (elapsed * 1.4 + i * 0.19) % 1;
      const swirl = seed + elapsed * 2 + progress * 4;
      const dist = radius * ease * (0.35 + 0.55 * ((i * 0.37) % 1));
      sparks.positions[i * 3] = Math.cos(swirl) * dist;
      sparks.positions[i * 3 + 1] = 0.1 + lift * (1.1 + ease * 1.4);
      sparks.positions[i * 3 + 2] = Math.sin(swirl) * dist;
    }
    commitSparks(sparks);
  };
}

export function buildFrostNova(group: THREE.Group): NovaAnimate {
  const p = PALETTES.frost;
  const radius = CONFIG.spells.nova.radius;
  const ring = flatRing(p.primary, 0.82, 1, 0.85);
  const innerRing = flatRing(p.pale, 0.93, 1, 0.9);
  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), additive(p.pale, 0.7));
  flash.position.y = 0.3;
  group.add(ring, innerRing, flash);

  const flake = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.025, 0.07),
      additive(i % 2 === 0 ? p.pale : p.primary, 0.8),
    );
    spoke.geometry.translate(0.5, 0, 0);
    spoke.rotation.y = (i * Math.PI) / 3;
    flake.add(spoke);
  }
  flake.position.y = 0.09;
  group.add(flake);

  const spikes: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 1.8, 5),
      i % 2 === 0 ? additive(p.pale, 0.8) : emissive(p.primary, 2.2, 0.2),
    );
    spikes.push(spike);
    group.add(spike);
  }

  const sparks = createSparkField(40, p.pale, 0.2);
  group.add(sparks.points);

  return (progress: number, elapsed: number) => {
    const ease = 1 - Math.pow(1 - progress, 3);
    const ringRadius = Math.max(0.05, radius * ease);
    ring.scale.setScalar(ringRadius);
    innerRing.scale.setScalar(ringRadius * 0.97);
    flake.scale.setScalar(Math.max(0.05, ringRadius * 2));
    flake.rotation.y = elapsed * 1.4;
    flash.scale.setScalar(0.4 + ease * 2.2);
    flash.rotation.y = elapsed * 2.2;
    spikes.forEach((spike, i) => {
      const angle = (i / spikes.length) * Math.PI * 2;
      const grow = Math.min(1, progress * 4.5) * (0.65 + 0.55 * Math.sin(i * 2.3) ** 2);
      spike.position.set(
        Math.cos(angle) * ringRadius,
        0.9 * grow,
        Math.sin(angle) * ringRadius,
      );
      spike.scale.set(0.8 + ease * 0.4, Math.max(0.01, grow), 0.8 + ease * 0.4);
      spike.rotation.set(Math.sin(i * 1.7) * 0.25, angle, Math.cos(i * 2.1) * 0.3);
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const sway = seed + elapsed * 1.1;
      const dist = radius * ease * (0.25 + 0.65 * ((i * 0.41) % 1));
      sparks.positions[i * 3] = Math.cos(sway) * dist;
      sparks.positions[i * 3 + 1] = 0.1 + ((elapsed * 0.7 + i * 0.13) % 1) * 1.5;
      sparks.positions[i * 3 + 2] = Math.sin(sway) * dist;
    }
    commitSparks(sparks);
  };
}
