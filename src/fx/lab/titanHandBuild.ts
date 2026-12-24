import * as THREE from 'three';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial } from '../surfaceMaterials';
import { addLight, makeParticles } from './labCommon';
import { buildHandModel } from './titanHandModel';
import { createRuneRingMaterial, createTitanStoneMaterial } from './titanHandMaterials';
import { AMBER, GOLD, SLAM_Z } from './titanHandShared';
import type { LabEffectContext } from './labTypes';

export function buildTitanHandStage(ctx: LabEffectContext) {
  const group = new THREE.Group();
  const stoneMat = createTitanStoneMaterial({ stone: 0x5a4a3a, emissive: AMBER, intensity: 2.4, noiseScale: 2.2 });
  const runeBandMat = createEnergyMaterial({ colorA: AMBER, colorB: GOLD, intensity: 2.8, noiseScale: 2.4, scroll: 0.9 });
  const ribbonMat = createEnergyMaterial({ colorA: AMBER, colorB: GOLD, intensity: 2.2, opacity: 0.75, noiseScale: 2.4, scroll: 1.1, edge: 0.9 });
  const runeDiscMat = createRuneRingMaterial({ hot: AMBER, pale: GOLD, intensity: 2.6, opacity: 0 });
  const originCrackMat = createDecalMaterial({ colorA: AMBER, colorB: GOLD, intensity: 2.3, opacity: 0 });
  const crackMat = createDecalMaterial({ colorA: AMBER, colorB: GOLD, intensity: 2.9, opacity: 0 });
  const flashMat = createEnergyMaterial({ colorA: AMBER, colorB: 0xfff4d8, intensity: 4.4, noiseScale: 3.0, scroll: 0.7 });
  const domeMat = createEnergyMaterial({ colorA: AMBER, colorB: GOLD, intensity: 2.6, opacity: 0.55, noiseScale: 2.3, scroll: 0.9, edge: 1.0 });
  const shockMat = createEnergyMaterial({ colorA: AMBER, colorB: GOLD, intensity: 3.2, noiseScale: 2.8, scroll: 0.55 });
  const targetCoreMat = createTitanStoneMaterial({ stone: 0x2a1d44, emissive: 0xb07cff, intensity: 2.4, noiseScale: 2.8 });
  const targetShellMat = createEnergyMaterial({ colorA: 0x5a2bd6, colorB: 0xe8d4ff, intensity: 2.4, opacity: 0.55, noiseScale: 2.8, scroll: 0.8, edge: 1.0 });
  const targetRingMat = createEnergyMaterial({ colorA: 0x9b6bff, colorB: 0xf0e0ff, intensity: 2.6, noiseScale: 3.0, scroll: 0.7 });
  const targetFlashMat = createEnergyMaterial({ colorA: 0xb07cff, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.0, scroll: 0.7 });
  const debrisMat = createTitanStoneMaterial({ stone: 0x5a4636, emissive: AMBER, intensity: 2.4, noiseScale: 2.3 });
  const shardMat = createTitanStoneMaterial({ stone: 0x2a1d44, emissive: 0xb07cff, intensity: 2.6, noiseScale: 2.6 });
  const materials = [
    stoneMat, runeBandMat, ribbonMat, runeDiscMat, originCrackMat, crackMat, flashMat,
    domeMat, shockMat, targetCoreMat, targetShellMat, targetRingMat, targetFlashMat,
    debrisMat, shardMat,
  ];

  const model = buildHandModel(stoneMat, runeBandMat, ribbonMat);
  group.add(model.hand);

  const target = new THREE.Group();
  target.position.set(0, 2.55, 0.35);
  const targetCore = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 24), targetCoreMat);
  const targetShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.98, 2), targetShellMat);
  const targetRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.035, 6, 64), targetRingMat);
  targetRing.rotation.x = Math.PI / 2 + 0.4;
  target.add(targetCore, targetShell, targetRing);
  group.add(target);

  const runeDisc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), runeDiscMat);
  runeDisc.rotation.x = -Math.PI / 2;
  runeDisc.position.y = 0.04;
  group.add(runeDisc);

  const originCracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), originCrackMat);
  originCracks.rotation.x = -Math.PI / 2;
  originCracks.position.y = 0.045;
  group.add(originCracks);

  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crackMat);
  cracks.rotation.x = -Math.PI / 2;
  cracks.position.set(0, 0.05, SLAM_Z);
  cracks.visible = false;
  group.add(cracks);

  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), flashMat);
  flash.position.set(0, 1.0, SLAM_Z);
  flash.visible = false;
  group.add(flash);

  const targetFlash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), targetFlashMat);
  targetFlash.position.set(0, 0.85, SLAM_Z);
  targetFlash.visible = false;
  group.add(targetFlash);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
  );
  dome.position.set(0, 0.05, SLAM_Z);
  dome.visible = false;
  group.add(dome);

  const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 128), shockMat);
  shock.rotation.x = -Math.PI / 2;
  shock.position.set(0, 0.09, SLAM_Z);
  shock.visible = false;
  group.add(shock);
  const shock2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 96), shockMat);
  shock2.rotation.x = Math.PI / 2;
  shock2.position.set(0, 0.11, SLAM_Z);
  shock2.visible = false;
  group.add(shock2);

  const debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const debris: THREE.Mesh[] = [];
  const debrisData: Array<{ angle: number; speed: number; lift: number; size: number; delay: number }> = [];
  for (let i = 0; i < 24; i++) {
    const chunk = new THREE.Mesh(debrisGeo, debrisMat);
    chunk.visible = false;
    debris.push(chunk);
    group.add(chunk);
    debrisData.push({
      angle: (i / 24) * Math.PI * 2 + i * 0.41,
      speed: 1.8 + ((i * 0.618) % 1) * 5.6,
      lift: 0.7 + ((i * 0.37) % 1) * 3.0,
      size: 0.45 + ((i * 0.53) % 1) * 1.05,
      delay: ((i * 0.29) % 1) * 0.12,
    });
  }

  const shardGeo = new THREE.OctahedronGeometry(0.17, 0);
  const targetShards: THREE.Mesh[] = [];
  const shardData: Array<{ angle: number; speed: number; lift: number; delay: number }> = [];
  for (let i = 0; i < 12; i++) {
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shard.visible = false;
    targetShards.push(shard);
    group.add(shard);
    shardData.push({
      angle: (i / 12) * Math.PI * 2 + i * 0.53,
      speed: 2.4 + ((i * 0.618) % 1) * 4.2,
      lift: 1.0 + ((i * 0.37) % 1) * 2.6,
      delay: ((i * 0.23) % 1) * 0.08,
    });
  }

  const embers = makeParticles(ctx, 150, AMBER, GOLD, 0.4, 1.2, 3.0);
  const haze = makeParticles(ctx, 55, 0x6b4a30, 0xffc27a, 1.2, 3.0, 0.75);
  group.add(embers.points, haze.points);
  const handLight = addLight(group, 0xffb04a, 0, 28);
  handLight.position.set(0, 2.0, 0);
  const groundLight = addLight(group, AMBER, 0, 24);
  groundLight.position.set(0, 0.9, SLAM_Z);

  return {
    group, materials, stoneMat, runeBandMat, ribbonMat, runeDiscMat, originCrackMat,
    crackMat, flashMat, domeMat, shockMat, targetCoreMat, targetShellMat, targetRingMat,
    targetFlashMat, debrisMat, shardMat, ...model, target, targetShell, targetRing,
    runeDisc, originCracks, cracks, flash, targetFlash, dome, shock, shock2, debris,
    debrisData, targetShards, shardData, embers, haze, handLight, groundLight,
  };
}
