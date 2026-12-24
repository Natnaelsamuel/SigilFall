import * as THREE from 'three';
import { lerp } from '../easing';
import { createDecalMaterial, createGlassMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial } from '../surfaceMaterials';
import { addLight, makeParticles, makeRibbon } from './labCommon';
import {
  createAccretionMaterial,
  createEventHorizonMaterial,
  createGravityDecalMaterial,
} from './singularityMaterials';
import { CENTER_Y, DEEP, HOT, PALE } from './singularityShared';
import type { LabEffectContext } from './labTypes';

export function buildSingularityStage(ctx: LabEffectContext) {
  const group = new THREE.Group();
  const horizonMat = createEventHorizonMaterial({ deep: DEEP, hot: HOT, intensity: 2.4 });
  const accretionMat = createAccretionMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.6, opacity: 1 });
  const gravityMat = createGravityDecalMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 1.8, opacity: 0 });
  const lensMat = createGlassMaterial({ colorA: DEEP, colorB: HOT, intensity: 2.4, opacity: 1 });
  const photonMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 3.2, noiseScale: 2.6, scroll: 0.9 });
  const ribbonMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.5, opacity: 0.78, noiseScale: 2.4, scroll: 1.5, edge: 0.9 });
  const flashMat = createEnergyMaterial({ colorA: 0xc9b0ff, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.0, scroll: 0.7 });
  const domeMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.6, opacity: 0.55, noiseScale: 2.3, scroll: 0.9, edge: 1.0 });
  const shockMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 3.2, noiseScale: 2.8, scroll: 0.55 });
  const crackMat = createDecalMaterial({ colorA: DEEP, colorB: HOT, intensity: 2.9, opacity: 0 });
  const rubbleMat = createRockMaterial({ color: 0x2a2136, emissive: HOT, intensity: 1.9, noiseScale: 2.4 });
  const debrisMat = createRockMaterial({ color: 0x2e2240, emissive: 0xb58cff, intensity: 2.3, noiseScale: 2.2 });
  const materials = [
    horizonMat, accretionMat, gravityMat, lensMat, photonMat, ribbonMat,
    flashMat, domeMat, shockMat, crackMat, rubbleMat, debrisMat,
  ];

  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), horizonMat);
  core.position.y = CENTER_Y;
  const lens = new THREE.Mesh(new THREE.SphereGeometry(1.42, 40, 28), lensMat);
  lens.position.y = CENTER_Y;
  const photonA = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.035, 8, 96), photonMat);
  photonA.position.y = CENTER_Y;
  photonA.rotation.x = Math.PI / 2;
  const photonB = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.02, 6, 88), photonMat);
  photonB.position.y = CENTER_Y;
  photonB.rotation.set(Math.PI / 2 + 0.45, 0, 0.5);
  group.add(core, lens, photonA, photonB);

  const diskGeo = new THREE.RingGeometry(0.42, 1, 128);
  const diskA = new THREE.Mesh(diskGeo, accretionMat);
  diskA.position.y = CENTER_Y;
  const diskB = new THREE.Mesh(diskGeo, accretionMat);
  diskB.position.y = CENTER_Y;
  group.add(diskA, diskB);

  const vortex = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      const angle = t * Math.PI * 2.6 + (k / 5) * Math.PI * 2;
      const radius = lerp(5.2, 1.25, t);
      const y = CENTER_Y + Math.sin(t * Math.PI * 2.2 + k * 1.3) * (0.55 + t * 0.45);
      points.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    }
    vortex.add(makeRibbon(points, k === 0 ? 0.1 : 0.06, ribbonMat, 92, 6));
  }
  group.add(vortex);

  const gravityDecal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gravityMat);
  gravityDecal.rotation.x = -Math.PI / 2;
  gravityDecal.position.y = 0.04;
  group.add(gravityDecal);

  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crackMat);
  cracks.rotation.x = -Math.PI / 2;
  cracks.position.y = 0.045;
  cracks.visible = false;
  group.add(cracks);

  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), flashMat);
  flash.position.y = CENTER_Y;
  flash.visible = false;
  group.add(flash);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
  );
  dome.position.y = 0.05;
  dome.visible = false;
  group.add(dome);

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

  const rubbleGeo = new THREE.DodecahedronGeometry(0.34, 0);
  const pullRubble: THREE.Mesh[] = [];
  const pullData: Array<{ angle: number; radius: number; startY: number; start: number; lift: number; size: number; spin: number }> = [];
  for (let i = 0; i < 20; i++) {
    const chunk = new THREE.Mesh(rubbleGeo, rubbleMat);
    chunk.visible = false;
    pullRubble.push(chunk);
    group.add(chunk);
    pullData.push({
      angle: (i / 20) * Math.PI * 2 + i * 0.37,
      radius: 5.6 + ((i * 0.618) % 1) * 3.2,
      startY: 0.4 + ((i * 0.37) % 1) * 2.2,
      start: 0.25 + ((i * 0.29) % 1) * 0.6,
      lift: 0.5 + ((i * 0.53) % 1) * 1.2,
      size: 0.55 + ((i * 0.41) % 1) * 0.95,
      spin: 1.5 + ((i * 0.31) % 1) * 2.5,
    });
  }

  const debrisGeo = new THREE.DodecahedronGeometry(0.38, 0);
  const burstDebris: THREE.Mesh[] = [];
  const debrisData: Array<{ angle: number; speed: number; lift: number; size: number; delay: number }> = [];
  for (let i = 0; i < 22; i++) {
    const chunk = new THREE.Mesh(debrisGeo, debrisMat);
    chunk.visible = false;
    burstDebris.push(chunk);
    group.add(chunk);
    debrisData.push({
      angle: (i / 22) * Math.PI * 2 + i * 0.43,
      speed: 2.2 + ((i * 0.618) % 1) * 5.8,
      lift: 0.8 + ((i * 0.37) % 1) * 3.0,
      size: 0.45 + ((i * 0.53) % 1) * 1.05,
      delay: ((i * 0.29) % 1) * 0.12,
    });
  }

  const embers = makeParticles(ctx, 170, DEEP, PALE, 0.35, 1.15, 3.2);
  const haze = makeParticles(ctx, 55, DEEP, 0xb58cff, 1.2, 3.0, 0.75);
  group.add(embers.points, haze.points);
  const coreLight = addLight(group, HOT, 0, 28);
  coreLight.position.set(0, CENTER_Y, 0);
  const groundLight = addLight(group, DEEP, 0, 24);
  groundLight.position.set(0, 0.9, 0);

  return {
    group, materials, horizonMat, accretionMat, gravityMat, lensMat, photonMat,
    ribbonMat, flashMat, domeMat, shockMat, crackMat, rubbleMat, debrisMat, core,
    lens, photonA, photonB, diskA, diskB, vortex, gravityDecal, cracks, flash,
    dome, shock, shock2, pullRubble, pullData, burstDebris, debrisData, embers,
    haze, coreLight, groundLight,
  };
}
