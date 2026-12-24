import * as THREE from 'three';
import { lerp } from '../easing';
import { END_Y, HOT, PALE, START_Y } from './starfallShared';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial } from '../surfaceMaterials';
import { addLight, makeParticles, makeRibbon } from './labCommon';
import { createLavaMaterial, createMoltenMaterial, createPortalMaterial } from './starfallMaterials';
import type { LabEffectContext } from './labTypes';

export function buildStarfallStage(ctx: LabEffectContext) {
    const group = new THREE.Group();
    const moltenMat = createMoltenMaterial({ hot: HOT, pale: PALE, intensity: 3.0, wobble: 0.18 });
    const moonletMat = createMoltenMaterial({ hot: HOT, pale: PALE, intensity: 2.2, wobble: 0.06 });
    const debrisMat = createMoltenMaterial({ hot: HOT, pale: PALE, intensity: 2.4, wobble: 0.05 });
    const portalMat = createPortalMaterial({ hot: HOT, pale: PALE, intensity: 2.8, opacity: 1 });
    const rimMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.9, noiseScale: 2.4, scroll: 0.8 });
    const shellMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.8, edge: 1.4, noiseScale: 2.0, scroll: 0.55 });
    const trailMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.4, opacity: 0.75, noiseScale: 2.4, scroll: 1.1, edge: 0.9 });
    const ringMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 3.2, noiseScale: 2.8, scroll: 0.5 });
    const flashMat = createEnergyMaterial({ colorA: 0xffb45a, colorB: 0xfff4d8, intensity: 4.4, noiseScale: 3.0, scroll: 0.7 });
    const domeMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.6, opacity: 0.6, noiseScale: 2.3, scroll: 0.9, edge: 1.0 });
    const plumeMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.4, opacity: 0.7, noiseScale: 2.2, scroll: 1.4, edge: 0.8 });
    const reticleMat = createEnergyMaterial({ colorA: HOT, colorB: PALE, intensity: 2.6, noiseScale: 2.4, scroll: 0.45 });
    const warningMat = createDecalMaterial({ colorA: HOT, colorB: PALE, intensity: 2.2, opacity: 0 });
    const lavaMat = createLavaMaterial({ hot: HOT, pale: PALE, intensity: 1.9, opacity: 0 });
    const crackMat = createDecalMaterial({ colorA: HOT, colorB: PALE, intensity: 2.8, opacity: 0 });
    const materials = [
      moltenMat, moonletMat, debrisMat, portalMat, rimMat, shellMat, trailMat, ringMat,
      flashMat, domeMat, plumeMat, reticleMat, warningMat, lavaMat, crackMat,
    ];

    const portal = new THREE.Group();
    portal.position.y = START_Y;
    const portalA = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), portalMat);
    portalA.rotation.x = -Math.PI / 2;
    const portalB = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), portalMat);
    portalB.rotation.x = -Math.PI / 2;
    portalB.position.y = 0.05;
    const portalRim = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.1, 8, 96), rimMat);
    portalRim.rotation.x = Math.PI / 2;
    portal.add(portalA, portalB, portalRim);
    group.add(portal);

    const warning = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), warningMat);
    warning.rotation.x = -Math.PI / 2;
    warning.position.y = 0.06;
    group.add(warning);

    const reticle = new THREE.Group();
    const reticleRing = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.055, 6, 96), reticleMat);
    reticleRing.rotation.x = Math.PI / 2;
    const reticleInner = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.045, 6, 72), reticleMat);
    reticleInner.rotation.x = Math.PI / 2;
    reticle.add(reticleRing, reticleInner);
    for (let i = 0; i < 8; i++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.85), reticleMat);
      const a = (i / 8) * Math.PI * 2;
      tick.position.set(Math.cos(a) * 3.45, 0, Math.sin(a) * 3.45);
      tick.rotation.y = -a;
      reticle.add(tick);
    }
    reticle.position.y = 0.09;
    group.add(reticle);

    const meteor = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), moltenMat);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.78, 2), shellMat);
    meteor.add(rock, shell);
    const moonletGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const moonlets: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const moonlet = new THREE.Mesh(moonletGeo, moonletMat);
      moonlets.push(moonlet);
      meteor.add(moonlet);
    }
    group.add(meteor);

    const trailGroup = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const points: THREE.Vector3[] = [];
      const radius = k === 0 ? 0 : 0.62;
      for (let i = 0; i < 24; i++) {
        const t = i / 23;
        const angle = t * Math.PI * 5 + k * 2.1;
        points.push(new THREE.Vector3(
          Math.sin(angle) * radius + Math.sin(t * 7 + k) * 0.22,
          lerp(START_Y + 0.3, END_Y, t),
          Math.cos(angle) * radius * 0.8,
        ));
      }
      trailGroup.add(makeRibbon(points, k === 0 ? 0.34 : 0.13, trailMat, 96, 7));
    }
    trailGroup.visible = false;
    group.add(trailGroup);

    const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), flashMat);
    flash.position.y = 1.3;
    flash.visible = false;
    group.add(flash);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      domeMat,
    );
    dome.position.y = 0.05;
    dome.visible = false;
    group.add(dome);

    const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.9, 5.2, 32, 8, true), plumeMat);
    plume.visible = false;
    group.add(plume);

    const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 128), ringMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.09;
    shock.visible = false;
    group.add(shock);
    const shock2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 96), ringMat);
    shock2.rotation.x = Math.PI / 2;
    shock2.position.y = 0.11;
    shock2.visible = false;
    group.add(shock2);

    const crater = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lavaMat);
    crater.rotation.x = -Math.PI / 2;
    crater.position.y = 0.05;
    crater.visible = false;
    group.add(crater);
    const cracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crackMat);
    cracks.rotation.x = -Math.PI / 2;
    cracks.position.y = 0.045;
    cracks.visible = false;
    group.add(cracks);

    const debrisGeo = new THREE.DodecahedronGeometry(0.38, 0);
    const debris: THREE.Mesh[] = [];
    const debrisData: Array<{ angle: number; speed: number; lift: number; size: number; delay: number }> = [];
    for (let i = 0; i < 26; i++) {
      const chunk = new THREE.Mesh(debrisGeo, debrisMat);
      chunk.visible = false;
      debris.push(chunk);
      group.add(chunk);
      debrisData.push({
        angle: (i / 26) * Math.PI * 2 + i * 0.41,
        speed: 2.0 + ((i * 0.618) % 1) * 6.4,
        lift: 0.6 + ((i * 0.37) % 1) * 3.1,
        size: 0.45 + ((i * 0.53) % 1) * 1.15,
        delay: ((i * 0.29) % 1) * 0.12,
      });
    }

    const embers = makeParticles(ctx, 150, HOT, PALE, 0.35, 1.15, 3.2);
    const smoke = makeParticles(ctx, 70, 0x4a2c22, 0xff9a4a, 1.2, 3.2, 0.85);
    group.add(embers.points, smoke.points);
    const skyLight = addLight(group, 0xff7a2a, 0, 28);
    const groundLight = addLight(group, 0xff8a3a, 0, 24);
    groundLight.position.set(0, 1.1, 0);

  return {
    group,
    materials, moltenMat, moonletMat, debrisMat, portalMat, rimMat, shellMat, trailMat,
    ringMat, flashMat, domeMat, plumeMat, reticleMat, warningMat, lavaMat, crackMat,
    portal, portalA, portalB, portalRim, warning, reticle, meteor, shell, moonlets,
    trailGroup, flash, dome, plume, shock, shock2, crater, cracks, debris, debrisData,
    embers, smoke, skyLight, groundLight,
  };
}
