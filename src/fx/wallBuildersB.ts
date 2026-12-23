import * as THREE from 'three';
import { CONFIG } from '../config';
import { additive, commitSparks, createSparkField, emissive } from './fxUtils';
import { PALETTES } from './palettes';
import type { WallAnimate } from './wallShared';

export function buildStormWall(group: THREE.Group): WallAnimate {
  const p = PALETTES.storm;
  const { length, height } = CONFIG.spells.wall;
  const postMat = emissive(p.deep, 1.4, 0.5);
  postMat.color.setHex(0x241a4a);
  const posts: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, height + 0.4, 6), postMat);
    post.position.set(side * (length / 2 + 0.05), (height + 0.4) / 2, 0);
    posts.push(post);
    group.add(post);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.03, 5, 12),
        additive(p.pale, 0.85),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(post.position.x, 0.55 + i * 0.95, 0);
      rings.push(ring);
      group.add(ring);
    }
  }

  const rails: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.05, 0.05), additive(p.pale, 0.85));
    rail.position.set(0, i === 0 ? 0.35 : height - 0.1, 0);
    rails.push(rail);
    group.add(rail);
  }

  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(length, height - 0.4),
    additive(p.primary, 0.1),
  );
  panel.position.y = height / 2;
  group.add(panel);

  const arcCount = 9;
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
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), additive(p.pale, 0.9));
    orbs.push(orb);
    group.add(orb);
  }

  const sparks = createSparkField(30, p.primary, 0.17);
  group.add(sparks.points);

  return (time: number, elapsed: number) => {
    const grow = 1 - Math.pow(1 - Math.min(1, time / 0.35), 3);
    panel.scale.y = Math.max(0.01, grow);
    panel.position.y = 0.2 + ((height - 0.4) * grow) / 2;
    rails[0].scale.x = Math.max(0.01, grow);
    rails[1].scale.x = Math.max(0.01, grow);
    rails[1].position.y = 0.35 + (height - 0.45) * grow;
    posts.forEach((post) => {
      post.scale.y = Math.max(0.01, grow);
      post.position.y = ((height + 0.4) * grow) / 2;
    });
    rings.forEach((ring, i) => {
      ring.scale.setScalar(grow * (0.85 + 0.15 * Math.sin(elapsed * 6 + i)));
    });

    let cursor = 0;
    for (let b = 0; b < arcCount; b++) {
      const x = -length / 2 + 0.25 + (b / (arcCount - 1)) * (length - 0.5);
      let px = x;
      let py = 0.25;
      let pz = 0;
      for (let s = 1; s <= segments; s++) {
        const t = s / segments;
        const phase = elapsed * 36 + b * 4.7 + s * 9.1;
        const envelope = Math.sin(t * Math.PI);
        const nx = x + Math.sin(phase) * 0.16 * envelope;
        const ny = 0.25 + t * (height - 0.45) * grow;
        const nz = Math.cos(phase * 1.2) * 0.22 * envelope;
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
      orb.scale.setScalar(Math.max(0.01, grow));
    }
    arcGeometry.getAttribute('position').needsUpdate = true;

    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const u = (i * 0.37) % 1;
      sparks.positions[i * 3] = (u - 0.5) * length + Math.sin(elapsed * 7 + seed) * 0.15;
      sparks.positions[i * 3 + 1] = 0.2 + ((elapsed * 1.8 + i * 0.17) % 1) * height * Math.max(0.2, grow);
      sparks.positions[i * 3 + 2] = Math.cos(elapsed * 5 + seed) * 0.3;
    }
    commitSparks(sparks);
  };
}

export function buildStoneWall(group: THREE.Group): WallAnimate {
  const p = PALETTES.stone;
  const { length, height } = CONFIG.spells.wall;
  const stoneMat = emissive(p.deep, 0.55, 0.9);
  stoneMat.color.setHex(0x4d4034);
  const runeMat = additive(p.primary, 0.85);
  const count = 5;
  const width = length / count;
  const blocks: THREE.Mesh[] = [];
  const heights: number[] = [];
  for (let i = 0; i < count; i++) {
    const h = height * (0.78 + 0.22 * Math.sin((i + 1) * 1.9) ** 2);
    heights.push(h);
    const block = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.8), stoneMat);
    block.position.x = -length / 2 + width / 2 + i * width;
    block.rotation.y = Math.sin(i * 2.3) * 0.06;
    blocks.push(block);
    group.add(block);
  }

  const caps: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stoneMat);
    caps.push(cap);
    group.add(cap);
  }

  const runes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1, 0.06), runeMat);
    rune.position.x = -1.6 + i * 1.6;
    runes.push(rune);
    group.add(rune);
  }

  const base = new THREE.Mesh(new THREE.BoxGeometry(length, 0.18, 0.4), additive(p.deep, 0.55));
  base.position.y = 0.1;
  group.add(base);

  const sparks = createSparkField(34, p.primary, 0.18);
  group.add(sparks.points);

  return (time: number, elapsed: number) => {
    const grow = 1 - Math.pow(1 - Math.min(1, time / 0.45), 3);
    blocks.forEach((block, i) => {
      const local = 1 - Math.pow(1 - Math.min(1, Math.max(0, time - i * 0.045) / 0.4), 3);
      const h = heights[i] * local;
      block.scale.set(width * 1.04, Math.max(0.01, h), 0.8 + 0.05 * Math.sin(i * 1.3));
      block.position.y = h / 2;
    });
    caps.forEach((cap, idx) => {
      const blockIndex = idx * 2;
      const local = 1 - Math.pow(1 - Math.min(1, Math.max(0, time - blockIndex * 0.045) / 0.4), 3);
      const h = heights[blockIndex] * local;
      cap.position.set(
        -length / 2 + (blockIndex + 0.5) * width + Math.sin(idx * 1.7) * 0.1,
        h + 0.12,
        Math.cos(idx * 2.1) * 0.1,
      );
      cap.rotation.set(elapsed * 0.6 + idx, elapsed * 0.8, elapsed * 0.5);
      cap.scale.setScalar(Math.max(0.01, local));
    });
    runes.forEach((rune, i) => {
      const h = (1.1 + (i === 1 ? 0.7 : 0.2)) * grow;
      rune.scale.set(0.7 + 0.3 * Math.sin(elapsed * 5 + i * 1.5), Math.max(0.01, h), 1);
      rune.position.y = 0.45 + h / 2;
      rune.position.z = 0.43;
    });
    base.scale.x = Math.max(0.01, grow);
    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const u = (i * 0.37) % 1;
      sparks.positions[i * 3] = (u - 0.5) * length * grow + Math.sin(elapsed * 2 + seed) * 0.15;
      sparks.positions[i * 3 + 1] = 0.15 + ((elapsed * 0.8 + i * 0.17) % 1) * height * 0.6;
      sparks.positions[i * 3 + 2] = 0.4 + Math.sin(seed + elapsed) * 0.25;
    }
    commitSparks(sparks);
  };
}
