import * as THREE from 'three';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial } from '../surfaceMaterials';
import { addLight, makeParticles, makeRibbon } from './labCommon';
import { createArcDomeMaterial, createLightningRibbonMaterial } from './stormstepMaterials';
import { DEEP, HOT, PALE, STRIKE_FRACTIONS } from './stormstepShared';
import type { LabEffectContext } from './labTypes';

function createArcGeometry(arcCount: number, segments: number) {
  const data = new Float32Array(arcCount * segments * 2 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data, 3));
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color().setRGB(0.8, 2.0, 2.8),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  return { lines, data, material };
}

export function buildStormstepStage(ctx: LabEffectContext) {
  const group = new THREE.Group();
  const ribbonMat = createLightningRibbonMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 3.2 });
  const branchMat = createLightningRibbonMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 2.6, opacity: 0.85 });
  const orbShellMat = createArcDomeMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 3.0 });
  const runnerMat = createEnergyMaterial({ colorA: 0x7df9ff, colorB: 0xffffff, intensity: 4.6, noiseScale: 4.0, scroll: 1.5 });
  const chargeRingMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 3.0, noiseScale: 2.6, scroll: 1.1 });
  const flashMat = createEnergyMaterial({ colorA: HOT, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.0, scroll: 0.8 });
  const domeMat = createArcDomeMaterial({ deep: DEEP, hot: HOT, pale: PALE, intensity: 3.2 });
  const shockMat = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 3.2, noiseScale: 2.8, scroll: 0.6 });
  const pillarMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.7, opacity: 0.65, noiseScale: 2.2, scroll: 1.5, edge: 0.8 });
  const chargeDecalMat = createDecalMaterial({ colorA: DEEP, colorB: HOT, intensity: 2.4, opacity: 0 });
  const crackMat = createDecalMaterial({ colorA: DEEP, colorB: HOT, intensity: 2.9, opacity: 0 });
  const debrisMat = createRockMaterial({ color: 0x22304a, emissive: HOT, intensity: 2.1, noiseScale: 2.3 });
  const materials = [
    ribbonMat, branchMat, orbShellMat, runnerMat, chargeRingMat, flashMat, domeMat,
    shockMat, pillarMat, chargeDecalMat, crackMat, debrisMat,
  ];

  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-7.0, 1.5, 2.8),
      new THREE.Vector3(-4.2, 1.3, 0.6),
      new THREE.Vector3(-1.2, 1.7, 1.9),
      new THREE.Vector3(1.7, 1.3, -1.3),
      new THREE.Vector3(4.4, 1.6, 0.8),
      new THREE.Vector3(6.8, 1.4, -1.8),
    ],
    false,
    'catmullrom',
    0.1,
  );
  const startPoint = curve.getPointAt(0);
  const hitPositions = STRIKE_FRACTIONS.map((fraction) => curve.getPointAt(fraction));
  const finalPos = hitPositions[hitPositions.length - 1];

  const charge = new THREE.Group();
  const chargeCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 2), runnerMat);
  const chargeShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.86, 2), orbShellMat);
  const chargeRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 6, 48), chargeRingMat);
  chargeRing.rotation.x = Math.PI / 2;
  charge.add(chargeCore, chargeShell, chargeRing);
  charge.position.copy(startPoint);
  group.add(charge);

  const runner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), runnerMat);
  runner.visible = false;
  group.add(runner);

  const ribbons: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 32; i++) {
      const t = i / 31;
      const base = curve.getPointAt(t);
      const amp = k === 0 ? 0.14 : 0.3 + (k % 2) * 0.08;
      const seed = k * 1.7;
      points.push(
        new THREE.Vector3(
          base.x + Math.sin(t * 27 + seed) * amp * 0.5,
          base.y + Math.sin(t * 21 + seed * 2.1 + i * 0.7) * amp,
          base.z + Math.cos(t * 24 + seed * 1.4 + i * 0.5) * amp,
        ),
      );
    }
    const ribbon = makeRibbon(points, k === 0 ? 0.14 : 0.055, ribbonMat, 120, 5);
    ribbon.visible = false;
    ribbons.push(ribbon);
    group.add(ribbon);
  }

  const branches: THREE.Mesh[] = [];
  hitPositions.forEach((pos, i) => {
    const points: THREE.Vector3[] = [];
    for (let j = 0; j < 5; j++) {
      const t = j / 4;
      const seed = i * 2.3 + j * 1.1;
      points.push(
        new THREE.Vector3(
          Math.sin(seed) * t * 1.5,
          Math.sin(seed * 1.7) * t * 0.9 + 0.1,
          Math.cos(seed * 1.3) * t * 1.5,
        ),
      );
    }
    const branch = makeRibbon(points, 0.045, branchMat, 24, 5);
    branch.position.copy(pos);
    branch.visible = false;
    branches.push(branch);
    group.add(branch);
  });

  const flashes: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  const decals: THREE.Mesh[] = [];
  const flashMats: THREE.ShaderMaterial[] = [];
  const ringMats: THREE.ShaderMaterial[] = [];
  const decalMats: THREE.ShaderMaterial[] = [];
  hitPositions.forEach((pos, i) => {
    const flashMaterial = createEnergyMaterial({ colorA: 0x7df9ff, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.2, scroll: 0.8 });
    const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), flashMaterial);
    flash.position.copy(pos);
    flash.visible = false;
    flashes.push(flash);
    flashMats.push(flashMaterial);
    group.add(flash);

    const ringMaterial = createEnergyMaterial({ colorA: DEEP, colorB: PALE, intensity: 2.9, noiseScale: 3.0, scroll: 0.6 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 56), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.08, pos.z);
    ring.visible = false;
    rings.push(ring);
    ringMats.push(ringMaterial);
    group.add(ring);

    const decalMaterial = createDecalMaterial({ colorA: DEEP, colorB: HOT, intensity: 2.4, opacity: 0 });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMaterial);
    decal.rotation.x = -Math.PI / 2;
    decal.rotation.z = i * 1.7 + 0.4;
    decal.position.set(pos.x, 0.04, pos.z);
    decal.visible = false;
    decals.push(decal);
    decalMats.push(decalMaterial);
    group.add(decal);
  });
  materials.push(...flashMats, ...ringMats, ...decalMats);

  const chargeDecal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), chargeDecalMat);
  chargeDecal.rotation.x = -Math.PI / 2;
  chargeDecal.position.set(startPoint.x, 0.04, startPoint.z);
  group.add(chargeDecal);

  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crackMat);
  cracks.rotation.x = -Math.PI / 2;
  cracks.position.set(finalPos.x, 0.045, finalPos.z);
  cracks.visible = false;
  group.add(cracks);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
  );
  dome.position.set(finalPos.x, 0.05, finalPos.z);
  dome.visible = false;
  group.add(dome);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.6, 5.2, 32, 8, true),
    pillarMat,
  );
  pillar.position.set(finalPos.x, 2.6, finalPos.z);
  pillar.visible = false;
  group.add(pillar);

  const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 128), shockMat);
  shock.rotation.x = -Math.PI / 2;
  shock.position.set(finalPos.x, 0.09, finalPos.z);
  shock.visible = false;
  group.add(shock);
  const shock2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 96), shockMat);
  shock2.rotation.x = Math.PI / 2;
  shock2.position.set(finalPos.x, 0.11, finalPos.z);
  shock2.visible = false;
  group.add(shock2);

  const debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const debris: THREE.Mesh[] = [];
  const debrisData: Array<{ angle: number; speed: number; lift: number; size: number; delay: number }> = [];
  for (let i = 0; i < 18; i++) {
    const chunk = new THREE.Mesh(debrisGeo, debrisMat);
    chunk.visible = false;
    debris.push(chunk);
    group.add(chunk);
    debrisData.push({
      angle: (i / 18) * Math.PI * 2 + i * 0.41,
      speed: 2.0 + ((i * 0.618) % 1) * 5.4,
      lift: 0.8 + ((i * 0.37) % 1) * 2.8,
      size: 0.45 + ((i * 0.53) % 1) * 0.95,
      delay: ((i * 0.29) % 1) * 0.12,
    });
  }

  const chargeArcs = createArcGeometry(6, 4);
  chargeArcs.lines.position.copy(startPoint);
  group.add(chargeArcs.lines);
  const groundArcs = createArcGeometry(10, 4);
  groundArcs.lines.position.set(finalPos.x, 0.06, finalPos.z);
  groundArcs.lines.visible = false;
  group.add(groundArcs.lines);

  const embers = makeParticles(ctx, 160, DEEP, PALE, 0.35, 1.15, 3.2);
  const haze = makeParticles(ctx, 45, DEEP, HOT, 1.0, 2.6, 0.75);
  group.add(embers.points, haze.points);
  const mainLight = addLight(group, HOT, 0, 28);
  mainLight.position.copy(startPoint);
  const groundLight = addLight(group, DEEP, 0, 24);
  groundLight.position.set(finalPos.x, 0.8, finalPos.z);

  return {
    group, materials, ribbonMat, branchMat, orbShellMat, runnerMat, chargeRingMat,
    flashMat, domeMat, shockMat, pillarMat, chargeDecalMat, crackMat, debrisMat,
    curve, startPoint, hitPositions, finalPos, charge, chargeShell, chargeRing,
    runner, ribbons, branches, flashes, rings, decals, flashMats, ringMats,
    decalMats, chargeDecal, cracks, dome, pillar, shock, shock2, debris,
    debrisData, chargeArcs, groundArcs, embers, haze, mainLight, groundLight,
  };
}
