import * as THREE from 'three';
import { CONFIG } from '../config';
import { additive, commitSparks, createSparkField, emissive } from './fxUtils';
import type { NovaAnimate } from './novaShared';
import { flatRing } from './novaShared';
import { PALETTES } from './palettes';

export function buildStormNova(group: THREE.Group): NovaAnimate {
  const p = PALETTES.storm;
  const radius = CONFIG.spells.nova.radius;
  const ring = flatRing(p.primary, 0.84, 1, 0.85);
  const innerRing = flatRing(p.pale, 0.94, 1, 0.9);
  const burst = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), additive(p.pale, 0.7));
  burst.position.y = 0.35;
  group.add(ring, innerRing, burst);

  const arcCount = 10;
  const segments = 5;
  const arcData = new Float32Array(arcCount * segments * 2 * 3);
  const arcGeometry = new THREE.BufferGeometry();
  arcGeometry.setAttribute('position', new THREE.BufferAttribute(arcData, 3));
  const arcs = new THREE.LineSegments(
    arcGeometry,
    new THREE.LineBasicMaterial({
      color: p.pale,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  arcs.frustumCulled = false;
  group.add(arcs);

  const orbs: THREE.Mesh[] = [];
  for (let i = 0; i < arcCount; i++) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), additive(p.pale, 0.9));
    orbs.push(orb);
    group.add(orb);
  }

  const sparks = createSparkField(36, p.primary, 0.22);
  group.add(sparks.points);

  return (progress: number, elapsed: number) => {
    const ease = 1 - Math.pow(1 - progress, 3);
    const ringRadius = Math.max(0.05, radius * ease);
    ring.scale.setScalar(ringRadius);
    innerRing.scale.setScalar(ringRadius * 0.96);
    burst.scale.setScalar(0.35 + ease * 2.4);
    burst.rotation.set(elapsed * 3, elapsed * 2, elapsed * 1.5);

    let cursor = 0;
    for (let b = 0; b < arcCount; b++) {
      const angle = (b / arcCount) * Math.PI * 2 + elapsed * 0.5;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      let px = dx * ringRadius * 0.12;
      let py = 0.25;
      let pz = dz * ringRadius * 0.12;
      for (let s = 1; s <= segments; s++) {
        const t = s / segments;
        const phase = elapsed * 38 + b * 5.7 + s * 11.3;
        const jitter = 0.28 * t;
        const nx = dx * ringRadius * t + Math.sin(phase) * jitter;
        const ny = 0.25 + t * (0.9 + 0.45 * Math.sin(b * 1.9)) + Math.cos(phase * 1.4) * jitter;
        const nz = dz * ringRadius * t + Math.cos(phase * 0.8) * jitter;
        arcData[cursor++] = px;
        arcData[cursor++] = py;
        arcData[cursor++] = pz;
        arcData[cursor++] = nx;
        arcData[cursor++] = ny;
        arcData[cursor++] = nz;
        px = nx;
        py = ny;
        pz = nz;
      }
      const orb = orbs[b];
      orb.position.set(px, py, pz);
      orb.rotation.set(elapsed * 5 + b, elapsed * 4, elapsed * 3);
    }
    arcGeometry.getAttribute('position').needsUpdate = true;

    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const swirl = seed + elapsed * 3;
      const dist = ringRadius * (0.15 + 0.8 * ((i * 0.29) % 1));
      sparks.positions[i * 3] = Math.cos(swirl) * dist;
      sparks.positions[i * 3 + 1] = 0.15 + Math.sin(elapsed * 5 + seed * 2) * 0.55 * ease + progress * 0.8;
      sparks.positions[i * 3 + 2] = Math.sin(swirl) * dist;
    }
    commitSparks(sparks);
  };
}

export function buildStoneNova(group: THREE.Group): NovaAnimate {
  const p = PALETTES.stone;
  const radius = CONFIG.spells.nova.radius;
  const ring = flatRing(p.primary, 0.78, 1, 0.88);
  const innerRing = flatRing(p.deep, 0.9, 1, 0.85);
  const rings = new THREE.Group();
  rings.add(ring, innerRing);
  group.add(rings);

  const fissures = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.02, 0.08),
      additive(i % 2 === 0 ? p.primary : p.deep, 0.7),
    );
    spoke.geometry.translate(0.5, 0, 0);
    spoke.rotation.y = (i / 10) * Math.PI * 2 + (i % 2) * 0.12;
    fissures.add(spoke);
  }
  fissures.position.y = 0.07;
  group.add(fissures);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 3, 8, 1, true), additive(p.primary, 0.3));
  pillar.position.y = 1.32;
  group.add(pillar);

  const chunks: THREE.Mesh[] = [];
  const rockMat = emissive(p.primary, 1.6, 0.85);
  rockMat.color.setHex(0x6a503a);
  for (let i = 0; i < 14; i++) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + (i % 3) * 0.06, 0), rockMat);
    chunks.push(chunk);
    group.add(chunk);
  }

  const sparks = createSparkField(44, p.pale, 0.2);
  group.add(sparks.points);

  return (progress: number, elapsed: number) => {
    const ease = 1 - Math.pow(1 - progress, 3);
    const ringRadius = Math.max(0.05, radius * ease);
    rings.scale.setScalar(ringRadius);
    fissures.scale.setScalar(Math.max(0.05, ringRadius * 1.15));
    fissures.rotation.y = progress * 0.35;
    pillar.scale.set(0.5 + ease * 1.4, 0.3 + ease * 1.2, 0.5 + ease * 1.4);
    pillar.rotation.y = elapsed * 0.8;
    chunks.forEach((chunk, i) => {
      const angle = (i / chunks.length) * Math.PI * 2 + elapsed * 0.25;
      const dist = ringRadius * (0.45 + 0.5 * ((i * 0.37) % 1));
      const arc = Math.sin(Math.min(1, progress * 1.25) * Math.PI);
      chunk.position.set(
        Math.cos(angle) * dist,
        0.2 + arc * (1.1 + (i % 4) * 0.35),
        Math.sin(angle) * dist,
      );
      chunk.rotation.set(elapsed * 4 + i, elapsed * 3.2, elapsed * 2.1 + i);
      const scale = 0.7 + ease * 0.6;
      chunk.scale.setScalar(scale);
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const swirl = seed + elapsed * 1.3;
      const dist = ringRadius * (0.2 + 0.85 * ((i * 0.31) % 1));
      sparks.positions[i * 3] = Math.cos(swirl) * dist;
      sparks.positions[i * 3 + 1] = 0.1 + Math.sin(progress * Math.PI) * (0.5 + (seed % 1));
      sparks.positions[i * 3 + 2] = Math.sin(swirl) * dist;
    }
    commitSparks(sparks);
  };
}
