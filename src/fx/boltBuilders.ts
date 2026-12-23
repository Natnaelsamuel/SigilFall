import * as THREE from 'three';
import { additive, commitSparks, createSparkField, emissive } from './fxUtils';
import { PALETTES } from './palettes';

export function buildFireBolt(group: THREE.Group): (elapsed: number) => void {
  const p = PALETTES.fire;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), additive(p.pale));
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), additive(p.primary, 0.6));
  const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), emissive(p.primary, 4, 0.2));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 6, 22), additive(p.pale, 0.7));
  group.add(core, shell, inner, ring);

  const tails: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.2 - i * 0.028, 0.55 + i * 0.14, 6),
      additive(i % 2 ? p.primary : p.deep, 0.62 - i * 0.08),
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.38 - i * 0.17;
    tails.push(tail);
    group.add(tail);
  }

  const sparks = createSparkField(26, p.pale, 0.16);
  group.add(sparks.points);

  return (elapsed: number) => {
    core.rotation.set(elapsed * 4, elapsed * 5, elapsed * 3);
    shell.scale.setScalar(1 + Math.sin(elapsed * 22) * 0.08);
    ring.rotation.z = elapsed * 3.5;
    ring.rotation.x = Math.sin(elapsed * 2.4) * 0.5;
    tails.forEach((tail, i) => {
      const flicker = 0.75 + 0.3 * Math.sin(elapsed * 18 - i * 1.3);
      tail.scale.set(flicker, flicker * (0.8 + 0.25 * Math.sin(elapsed * 11 + i)), flicker);
      tail.position.x = Math.sin(elapsed * 9 + i * 1.7) * 0.08;
      tail.position.y = Math.cos(elapsed * 7 + i * 1.1) * 0.08;
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const t = (elapsed * 2.2 + i * 0.23) % 1;
      const seed = sparks.seeds[i];
      sparks.positions[i * 3] = Math.cos(seed + elapsed * 5) * 0.22 * (1 - t) - 0.15 * t;
      sparks.positions[i * 3 + 1] = Math.sin(seed * 1.7 + elapsed * 6) * 0.2 * (1 - t) + 0.1 * t;
      sparks.positions[i * 3 + 2] = -0.2 - t * 2.4;
    }
    commitSparks(sparks);
  };
}

export function buildFrostBolt(group: THREE.Group): (elapsed: number) => void {
  const p = PALETTES.frost;
  const spear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.15, 6), additive(p.pale, 0.95));
  spear.rotation.x = Math.PI / 2;
  spear.position.z = 0.05;
  const sheath = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.3, 5), additive(p.primary, 0.32));
  sheath.rotation.x = Math.PI / 2;
  sheath.position.z = -0.02;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), emissive(p.primary, 3.5, 0.15));
  group.add(spear, sheath, core);

  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const shard = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      additive(i === 0 ? p.pale : p.primary, 0.85),
    );
    shards.push(shard);
    group.add(shard);
  }

  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32 + i * 0.14, 0.025, 5, 24),
      additive(i === 0 ? p.pale : p.primary, 0.65 - i * 0.15),
    );
    rings.push(ring);
    group.add(ring);
  }

  const sparks = createSparkField(24, p.pale, 0.13);
  group.add(sparks.points);

  return (elapsed: number) => {
    spear.rotation.z = elapsed * 1.4;
    sheath.rotation.z = -elapsed * 0.9;
    core.rotation.set(elapsed * 2, elapsed * 3, elapsed);
    shards.forEach((shard, i) => {
      const angle = elapsed * 5.2 + (i * Math.PI * 2) / 3;
      const radius = 0.3 + 0.07 * Math.sin(elapsed * 4 + i);
      shard.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -0.2 + Math.sin(angle * 2) * 0.16);
      shard.rotation.set(elapsed * 6, elapsed * 4, elapsed * 3);
    });
    rings[0].rotation.z = elapsed * 2.6;
    rings[0].rotation.x = 0.35;
    rings[1].rotation.y = elapsed * 2.1;
    rings[1].rotation.x = 0.7;
    for (let i = 0; i < sparks.seeds.length; i++) {
      const t = (elapsed * 1.7 + i * 0.19) % 1;
      const seed = sparks.seeds[i];
      sparks.positions[i * 3] = Math.cos(seed + elapsed * 2) * 0.3 * (1 - t * 0.4);
      sparks.positions[i * 3 + 1] = Math.sin(seed * 1.3 + elapsed * 2.4) * 0.3 * (1 - t * 0.4);
      sparks.positions[i * 3 + 2] = 0.2 - t * 2.1;
    }
    commitSparks(sparks);
  };
}

export function buildStormBolt(group: THREE.Group): (elapsed: number) => void {
  const p = PALETTES.storm;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), additive(p.pale));
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), additive(p.primary, 0.38));
  const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), emissive(p.deep, 4, 0.2));
  group.add(core, shell, inner);

  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36 + i * 0.16, 0.026, 5, 26),
      additive(i === 0 ? p.primary : p.pale, 0.72),
    );
    rings.push(ring);
    group.add(ring);
  }

  const boltCount = 4;
  const segments = 4;
  const arcData = new Float32Array(boltCount * segments * 2 * 3);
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

  const sparks = createSparkField(22, p.primary, 0.14);
  group.add(sparks.points);

  return (elapsed: number) => {
    core.scale.setScalar(1 + Math.sin(elapsed * 26) * 0.12);
    shell.rotation.set(elapsed * 1.5, elapsed * 2, elapsed);
    inner.rotation.set(elapsed * 3, elapsed * 2, elapsed * 4);
    rings[0].rotation.z = elapsed * 4.2;
    rings[0].rotation.x = 0.6 * Math.sin(elapsed * 1.8);
    rings[1].rotation.y = elapsed * 3.3;
    rings[1].rotation.z = elapsed * 1.4;

    let cursor = 0;
    for (let b = 0; b < boltCount; b++) {
      const angle = elapsed * 2.2 + (b * Math.PI * 2) / boltCount;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const dz = -0.4 + 0.55 * Math.sin(elapsed * 3 + b * 1.9);
      let px = dx * 0.12;
      let py = dy * 0.12;
      let pz = dz * 0.12;
      for (let s = 1; s <= segments; s++) {
        const radius = 0.12 + (s / segments) * 0.62;
        const jitter = 0.1 + (s / segments) * 0.12;
        const phase = elapsed * 42 + b * 7.3 + s * 13.7;
        const nx = dx * radius + Math.sin(phase) * jitter;
        const ny = dy * radius + Math.cos(phase * 1.3) * jitter;
        const nz = dz * radius + Math.sin(phase * 0.7) * jitter;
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
    }
    arcGeometry.getAttribute('position').needsUpdate = true;

    for (let i = 0; i < sparks.seeds.length; i++) {
      const t = (elapsed * 2.8 + i * 0.17) % 1;
      const seed = sparks.seeds[i];
      const radius = 0.34 * Math.sin(seed + elapsed * 8) * (1 - t);
      sparks.positions[i * 3] = Math.cos(seed * 2 + elapsed * 6) * radius;
      sparks.positions[i * 3 + 1] = Math.sin(seed * 3 + elapsed * 7) * radius;
      sparks.positions[i * 3 + 2] = -0.15 - t * 2.2;
    }
    commitSparks(sparks);
  };
}

export function buildStoneBolt(group: THREE.Group): (elapsed: number) => void {
  const p = PALETTES.stone;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), emissive(p.primary, 2.2, 0.55));
  rock.material.color.setHex(0x5a4230);
  const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.39, 0), additive(p.primary, 0.28));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), additive(p.pale, 0.95));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 4, 8), additive(p.primary, 0.78));
  group.add(rock, glow, core, ring);

  const chunks: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const chunk = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.13, 0),
      emissive(i === 0 ? p.primary : p.deep, 2.4, 0.7),
    );
    chunks.push(chunk);
    group.add(chunk);
  }

  const sparks = createSparkField(28, p.pale, 0.15);
  group.add(sparks.points);

  return (elapsed: number) => {
    rock.rotation.set(elapsed * 3.1, elapsed * 2.4, elapsed * 1.7);
    glow.rotation.set(-elapsed * 1.5, elapsed * 2, elapsed);
    glow.scale.setScalar(1 + Math.sin(elapsed * 18) * 0.08);
    ring.rotation.z = elapsed * 2.8;
    ring.rotation.x = 0.55;
    chunks.forEach((chunk, i) => {
      const angle = elapsed * 4 + (i * Math.PI * 2) / 3;
      const radius = 0.54 + 0.08 * Math.sin(elapsed * 3 + i * 2);
      chunk.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.6, -0.12 + Math.sin(angle) * 0.25);
      chunk.rotation.set(elapsed * 5 + i, elapsed * 3, elapsed * 4);
    });
    for (let i = 0; i < sparks.seeds.length; i++) {
      const t = (elapsed * 1.9 + i * 0.21) % 1;
      const seed = sparks.seeds[i];
      sparks.positions[i * 3] = Math.cos(seed) * 0.32 * (1 - t * 0.7);
      sparks.positions[i * 3 + 1] = Math.sin(seed * 2) * 0.26 * (1 - t * 0.7);
      sparks.positions[i * 3 + 2] = -0.15 - t * 2.3;
    }
    commitSparks(sparks);
  };
}
