import * as THREE from 'three';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial } from '../surfaceMaterials';
import { addLight, makeParticles, makeRibbon } from './labCommon';
import { createGlassDomeMaterial, createTemporalDecalMaterial } from './timeFractureMaterials';
import { DEEP, HOT, PALE } from './timeFractureShared';
import type { LabEffectContext } from './labTypes';

export function buildTimeFractureStage(ctx: LabEffectContext) {
  const group = new THREE.Group();
  const domeMat = createGlassDomeMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.3, opacity: 1 });
  const crystalMat = createGlassDomeMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.8, opacity: 1 });
  const shardMat = createGlassDomeMaterial({ deep: HOT, hot: 0xbffff2, pale: 0xffffff, intensity: 2.8, opacity: 1 });
  const temporalMat = createTemporalDecalMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.4, opacity: 0 });
  const crackMat = createDecalMaterial({ colorA: DEEP, colorB: HOT, intensity: 2.8, opacity: 0 });
  const ringMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.8, noiseScale: 2.6, scroll: 0.6 });
  const ribbonMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.2, opacity: 0.65, noiseScale: 2.4, scroll: 0.8, edge: 0.9 });
  const coreMat = createEnergyMaterial({ colorA: HOT, colorB: 0xffffff, intensity: 3.6, noiseScale: 3.0, scroll: 0.8 });
  const flashMat = createEnergyMaterial({ colorA: 0xa8ffe8, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.0, scroll: 0.7 });
  const burstMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.6, opacity: 0.55, noiseScale: 2.3, scroll: 0.9, edge: 1.0 });
  const shockMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 3.2, noiseScale: 2.8, scroll: 0.55 });
  const debrisMat = createRockMaterial({ color: 0x2a4a55, emissive: 0x8fffe8, intensity: 2.1, noiseScale: 2.4 });
  const materials = [
    domeMat, crystalMat, shardMat, temporalMat, crackMat, ringMat, ribbonMat,
    coreMat, flashMat, burstMat, shockMat, debrisMat,
  ];

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
  );
  dome.position.y = 0.05;
  group.add(dome);

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(4.62, 0.09, 8, 96), ringMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.1;
  group.add(baseRing);

  const temporalDecal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), temporalMat);
  temporalDecal.rotation.x = -Math.PI / 2;
  temporalDecal.position.y = 0.04;
  group.add(temporalDecal);

  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crackMat);
  cracks.rotation.x = -Math.PI / 2;
  cracks.position.y = 0.045;
  cracks.visible = false;
  group.add(cracks);

  const timeRings = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.6, 0.045, 6, 64), ringMat);
    ring.rotation.x = Math.PI / 2 + (i - 1) * 0.32;
    ring.rotation.y = i * 0.8;
    ring.position.y = 1.85 + i * 0.22;
    timeRings.add(ring);
  }
  group.add(timeRings);

  const hourglass = new THREE.Group();
  const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.0, 6), crystalMat);
  topCone.rotation.x = Math.PI;
  topCone.position.y = 0.46;
  const bottomCone = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.0, 6), crystalMat);
  bottomCone.position.y = -0.46;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), coreMat);
  const hourRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.045, 6, 48), ringMat);
  hourRing.rotation.x = Math.PI / 2;
  hourglass.add(topCone, bottomCone, core, hourRing);
  hourglass.position.y = 2.2;
  group.add(hourglass);

  const spiral = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const angle = t * Math.PI * 2.6 + (k / 3) * Math.PI * 2;
      const radius = 1.1 + t * 1.9;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, 0.5 + t * 3.1, Math.sin(angle) * radius));
    }
    spiral.add(makeRibbon(points, 0.055, ribbonMat, 80, 5));
  }
  group.add(spiral);

  const shardGeo = new THREE.OctahedronGeometry(0.26, 0);
  const shards: THREE.Mesh[] = [];
  const shardData: Array<{ angle: number; radius: number; y: number; size: number; spin: number }> = [];
  for (let i = 0; i < 34; i++) {
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shards.push(shard);
    group.add(shard);
    shardData.push({
      angle: (i / 34) * Math.PI * 2 + i * 0.37,
      radius: 1.0 + ((i * 0.618) % 1) * 3.0,
      y: 0.45 + ((i * 0.37) % 1) * 3.4,
      size: 0.55 + ((i * 0.53) % 1) * 1.15,
      spin: 0.4 + ((i * 0.29) % 1) * 1.1,
    });
  }

  const debrisGeo = new THREE.DodecahedronGeometry(0.34, 0);
  const debris: THREE.Mesh[] = [];
  const debrisData: Array<{ angle: number; speed: number; lift: number; size: number; delay: number }> = [];
  for (let i = 0; i < 14; i++) {
    const chunk = new THREE.Mesh(debrisGeo, debrisMat);
    chunk.visible = false;
    debris.push(chunk);
    group.add(chunk);
    debrisData.push({
      angle: (i / 14) * Math.PI * 2 + i * 0.43,
      speed: 2.0 + ((i * 0.618) % 1) * 4.6,
      lift: 0.8 + ((i * 0.37) % 1) * 2.6,
      size: 0.5 + ((i * 0.53) % 1) * 0.9,
      delay: ((i * 0.29) % 1) * 0.1,
    });
  }

  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), flashMat);
  flash.position.y = 1.8;
  flash.visible = false;
  group.add(flash);

  const burst = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    burstMat,
  );
  burst.position.y = 0.05;
  burst.visible = false;
  group.add(burst);

  const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 128), shockMat);
  shock.rotation.x = -Math.PI / 2;
  shock.position.y = 0.09;
  shock.visible = false;
  group.add(shock);
  const shock2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 96), shockMat);
  shock2.rotation.x = Math.PI / 2;
  shock2.position.y = 0.11;
  shock2.visible = false;
  group.add(shock2);

  const embers = makeParticles(ctx, 160, DEEP, PALE, 0.35, 1.1, 3.2);
  const haze = makeParticles(ctx, 55, DEEP, HOT, 1.2, 2.8, 0.75);
  group.add(embers.points, haze.points);
  const coreLight = addLight(group, HOT, 0, 28);
  coreLight.position.set(0, 2.0, 0);
  const groundLight = addLight(group, DEEP, 0, 24);
  groundLight.position.set(0, 0.8, 0);

  return {
    group, materials, domeMat, crystalMat, shardMat, temporalMat, crackMat, ringMat,
    ribbonMat, coreMat, flashMat, burstMat, shockMat, debrisMat, dome, baseRing,
    temporalDecal, cracks, timeRings, hourglass, core, hourRing, spiral, shards,
    shardData, debris, debrisData, flash, burst, shock, shock2, embers, haze,
    coreLight, groundLight,
  };
}
