import * as THREE from 'three';
import { lerp } from '../easing';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial } from '../surfaceMaterials';
import { addLight, makeParticles, makeRibbon } from './labCommon';
import { createCycloneDecalMaterial, createCycloneMaterial } from './skybreakMaterials';
import { DEEP, HOT, PALE } from './skybreakShared';
import type { LabEffectContext } from './labTypes';

export function buildSkybreakStage(ctx: LabEffectContext) {
  const group = new THREE.Group();
  const funnelMat = createCycloneMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 1.9, opacity: 0.5 });
  const funnelCoreMat = createCycloneMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.5, opacity: 0.45 });
  const ribbonMat = createEnergyMaterial({ colorA: 0x4fa8ff, colorB: PALE, intensity: 2.3, opacity: 0.7, noiseScale: 2.6, scroll: 1.3, edge: 0.9 });
  const ringMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.8, noiseScale: 2.8, scroll: 0.5 });
  const flashMat = createEnergyMaterial({ colorA: 0x9fd8ff, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.0, scroll: 0.7 });
  const domeMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.6, opacity: 0.55, noiseScale: 2.3, scroll: 0.9, edge: 1.0 });
  const shockMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 3.2, noiseScale: 2.8, scroll: 0.55 });
  const decalMat = createCycloneDecalMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.2, opacity: 0 });
  const crackMat = createDecalMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.8, opacity: 0 });
  const debrisMat = createRockMaterial({ color: 0x35404f, emissive: 0x5fb8ff, intensity: 1.9, noiseScale: 2.3 });
  const materials = [
    funnelMat, funnelCoreMat, ribbonMat, ringMat, flashMat, domeMat, shockMat,
    decalMat, crackMat, debrisMat,
  ];

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 0.55, 7.0, 64, 20, true), funnelMat);
  funnel.position.y = 3.5;
  funnel.visible = false;
  group.add(funnel);
  const funnelCore = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 0.3, 6.4, 48, 16, true), funnelCoreMat);
  funnelCore.position.y = 3.2;
  funnelCore.visible = false;
  group.add(funnelCore);

  const spiral = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const points: THREE.Vector3[] = [];
    const offset = (k / 5) * Math.PI * 2;
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      const angle = offset + t * Math.PI * 2.4;
      const radius = lerp(0.55, 3.7, t);
      points.push(new THREE.Vector3(Math.cos(angle) * radius, 0.25 + t * 6.8, Math.sin(angle) * radius));
    }
    spiral.add(makeRibbon(points, 0.07, ribbonMat, 96, 5));
  }
  spiral.visible = false;
  group.add(spiral);

  const windRings = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6 + i * 0.6, 0.045, 6, 72), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.1 + i * 1.8;
    windRings.add(ring);
  }
  windRings.visible = false;
  group.add(windRings);

  const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.04;
  group.add(decal);

  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crackMat);
  cracks.rotation.x = -Math.PI / 2;
  cracks.position.y = 0.045;
  cracks.visible = false;
  group.add(cracks);

  const debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const debris: THREE.Mesh[] = [];
  const debrisData: Array<{ angle: number; radius: number; peakHeight: number; size: number; spin: number; scatter: number }> = [];
  for (let i = 0; i < 26; i++) {
    const chunk = new THREE.Mesh(debrisGeo, debrisMat);
    chunk.visible = false;
    debris.push(chunk);
    group.add(chunk);
    debrisData.push({
      angle: (i / 26) * Math.PI * 2 + i * 0.4,
      radius: 0.7 + ((i * 0.618) % 1) * 2.4,
      peakHeight: 4.2 + ((i * 0.37) % 1) * 2.6,
      size: 0.5 + ((i * 0.53) % 1) * 0.95,
      spin: 2.2 + ((i * 0.29) % 1) * 2.6,
      scatter: 1.8 + ((i * 0.41) % 1) * 2.4,
    });
  }

  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), flashMat);
  flash.position.y = 1.2;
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

  const embers = makeParticles(ctx, 170, DEEP, PALE, 0.35, 1.05, 3.0);
  const haze = makeParticles(ctx, 60, 0x4a5a70, 0xcfe8ff, 1.2, 3.0, 0.75);
  group.add(embers.points, haze.points);
  const funnelLight = addLight(group, HOT, 0, 28);
  funnelLight.position.set(0, 2.0, 0);
  const groundLight = addLight(group, DEEP, 0, 24);
  groundLight.position.set(0, 0.8, 0);

  return {
    group, materials, funnelMat, funnelCoreMat, ribbonMat, ringMat, flashMat, domeMat,
    shockMat, decalMat, crackMat, debrisMat, funnel, funnelCore, spiral, windRings,
    decal, cracks, debris, debrisData, flash, dome, shock, shock2, embers, haze,
    funnelLight, groundLight,
  };
}
