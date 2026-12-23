import * as THREE from 'three';
import { CONFIG } from '../config';
import { additive, commitSparks, createSparkField, emissive } from './fxUtils';
import { PALETTES } from './palettes';
import type { WallAnimate } from './wallShared';

export function buildFireWall(group: THREE.Group): WallAnimate {
  const p = PALETTES.fire;
  const { length, height } = CONFIG.spells.wall;
  const base = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.3), additive(p.primary, 0.8));
  base.position.y = 0.1;
  const baseCore = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, 0.12), additive(p.pale, 0.95));
  baseCore.position.y = 0.22;
  group.add(base, baseCore);

  const flames: THREE.Mesh[] = [];
  const cores: THREE.Mesh[] = [];
  const count = 11;
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + 0.3 + (i / (count - 1)) * (length - 0.6);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 1, 5),
      additive(i % 2 === 0 ? p.primary : p.deep, 0.55),
    );
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1, 4), additive(p.pale, 0.8));
    flame.position.x = x;
    core.position.x = x;
    flames.push(flame);
    cores.push(core);
    group.add(flame, core);
  }

  const sparks = createSparkField(36, p.pale, 0.2);
  group.add(sparks.points);

  return (time: number, elapsed: number) => {
    const grow = 1 - Math.pow(1 - Math.min(1, time / 0.4), 3);
    base.scale.x = Math.max(0.01, grow);
    baseCore.scale.x = Math.max(0.01, grow);
    flames.forEach((flame, i) => {
      const local = 0.8 + 0.3 * Math.sin(elapsed * 11 + i * 1.3);
      const h = (1.35 + 0.45 * Math.sin(i * 1.7)) * grow * local;
      const x = flame.position.x;
      flame.position.set(x + Math.sin(elapsed * 4 + i) * 0.08, 0.15 + h / 2, 0);
      flame.scale.set(0.75, Math.max(0.02, h), 0.75);
      const core = cores[i];
      const coreHeight = h * 0.62;
      core.position.set(x + Math.sin(elapsed * 5 + i * 2) * 0.06, 0.2 + coreHeight / 2, 0.02);
      core.scale.set(0.8, Math.max(0.02, coreHeight), 0.8);
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const u = (i * 0.37) % 1;
      sparks.positions[i * 3] = (u - 0.5) * length * grow + Math.sin(elapsed * 3 + seed) * 0.2;
      sparks.positions[i * 3 + 1] = 0.2 + ((elapsed * 1.6 + i * 0.23) % 1) * (height * Math.max(0.2, grow));
      sparks.positions[i * 3 + 2] = Math.sin(seed + elapsed * 2) * 0.28;
    }
    commitSparks(sparks);
  };
}

export function buildFrostWall(group: THREE.Group): WallAnimate {
  const p = PALETTES.frost;
  const { length, height } = CONFIG.spells.wall;
  const sheetHeight = height - 0.3;
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(length, sheetHeight, 0.1),
    additive(p.primary, 0.18),
  );
  const sheetCore = new THREE.Mesh(
    new THREE.BoxGeometry(length * 0.96, height - 0.8, 0.04),
    additive(p.pale, 0.14),
  );
  group.add(sheet, sheetCore);

  const iceMat = emissive(p.primary, 1.8, 0.15);
  iceMat.color.setHex(0x7fdfff);
  const paleMat = emissive(p.pale, 2.4, 0.1);
  paleMat.color.setHex(0xd6fbff);

  const spikes: THREE.Mesh[] = [];
  const spikeHeights: number[] = [];
  const count = 10;
  for (let i = 0; i < count; i++) {
    const h = height * (0.72 + 0.28 * Math.sin(i * 2.1 + 0.5) ** 2);
    spikeHeights.push(h);
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 1, 5),
      i % 2 === 0 ? paleMat : iceMat,
    );
    spike.position.x = -length / 2 + 0.35 + (i / (count - 1)) * (length - 0.7);
    spike.rotation.z = Math.sin(i * 1.7) * 0.12;
    spike.rotation.x = Math.cos(i * 1.3) * 0.08;
    spikes.push(spike);
    group.add(spike);
  }

  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), additive(p.pale, 0.85));
    shards.push(shard);
    group.add(shard);
  }

  const sparks = createSparkField(32, p.pale, 0.17);
  group.add(sparks.points);

  return (time: number, elapsed: number) => {
    const sheetGrow = 1 - Math.pow(1 - Math.min(1, time / 0.35), 3);
    sheet.scale.y = Math.max(0.01, sheetGrow);
    sheet.position.y = (sheetHeight * sheetGrow) / 2;
    sheetCore.scale.y = Math.max(0.01, sheetGrow);
    sheetCore.position.y = 0.25 + ((height - 0.8) * sheetGrow) / 2;
    spikes.forEach((spike, i) => {
      const local = Math.max(0, time - i * 0.025);
      const grow = 1 - Math.pow(1 - Math.min(1, local / 0.4), 3);
      const h = spikeHeights[i] * grow * (0.94 + 0.06 * Math.sin(elapsed * 3 + i));
      spike.position.y = h / 2;
      spike.scale.set(0.85 + 0.15 * grow, Math.max(0.01, h), 0.85 + 0.15 * grow);
    });
    shards.forEach((shard, i) => {
      const grow = Math.min(1, time / 0.4);
      shard.position.set(
        Math.sin(elapsed * 0.8 + i * 1.1) * (length / 2 - 0.4),
        0.9 + (i % 3) * 0.6 + Math.sin(elapsed * 2 + i) * 0.25,
        Math.cos(elapsed * 1.4 + i) * 0.5,
      );
      shard.rotation.set(elapsed * 2.5 + i, elapsed * 1.8, elapsed * 2);
      shard.scale.setScalar(grow * (0.65 + 0.35 * Math.sin(elapsed * 3 + i)));
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const seed = sparks.seeds[i];
      const u = (i * 0.41) % 1;
      sparks.positions[i * 3] = (u - 0.5) * length + Math.sin(seed + elapsed * 0.8) * 0.2;
      sparks.positions[i * 3 + 1] = (seed * 0.2 + elapsed * 0.35 + i * 0.11) % height;
      sparks.positions[i * 3 + 2] = Math.sin(seed + elapsed * 1.2) * 0.42;
    }
    commitSparks(sparks);
  };
}
