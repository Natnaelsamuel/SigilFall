import * as THREE from 'three';
import { easeInCubic, easeOutCubic, easeOutExpo, segment } from './easing';
import { createDecalMaterial } from './decalMaterials';
import { createEnergyMaterial } from './surfaceMaterials';
import { addLight, disposeGroup, makeParticles, makeRibbon, setUniform } from './lab/labCommon';
import type { LabEffectHandle } from './lab/labTypes';

export const SUPERNOVA_DURATION = 2.8;

export function createSupernova(radius: number, pixelRatio: number): LabEffectHandle {
  const group = new THREE.Group();
  const flashMat = createEnergyMaterial({ colorA: 0xffb04a, colorB: 0xffffff, intensity: 5.2, noiseScale: 3.2, scroll: 1.2, edge: 1.2 });
  const domeMat = createEnergyMaterial({ colorA: 0x7a45ff, colorB: 0xffe4b0, intensity: 2.9, opacity: 0.62, noiseScale: 2.2, scroll: 0.8, edge: 1.2 });
  const ringMat = createEnergyMaterial({ colorA: 0xff7a2a, colorB: 0xe8d4ff, intensity: 3.4, noiseScale: 2.6, scroll: 0.6 });
  const decalMat = createDecalMaterial({ colorA: 0x7a3bff, colorB: 0xffd08a, intensity: 3.0, opacity: 0 });
  const ribbonMat = createEnergyMaterial({ colorA: 0xff9a4a, colorB: 0xd8c4ff, intensity: 2.8, opacity: 0.78, noiseScale: 2.4, scroll: 1.8, edge: 0.9 });
  const materials = [flashMat, domeMat, ringMat, decalMat, ribbonMat];

  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), flashMat);
  flash.position.y = 2.4;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 28, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = 0.1;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 128), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 120), ringMat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.16;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.06;
  group.add(flash, dome, ring, ring2, decal);

  const spiral = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 36; i++) {
      const t = i / 35;
      const angle = (k / 4) * Math.PI * 2 + t * Math.PI * 4.6;
      const r = radius * (0.08 + t * 0.86);
      points.push(new THREE.Vector3(Math.cos(angle) * r, 0.8 + t * radius * 0.34, Math.sin(angle) * r));
    }
    spiral.add(makeRibbon(points, 0.32, ribbonMat, 110, 6));
  }
  group.add(spiral);

  const embers = makeParticles(
    { pixelRatio, impact: () => {}, rumble: () => {} },
    220,
    0xff7a2a,
    0xe8d4ff,
    0.45,
    1.5,
    3.4,
  );
  const haze = makeParticles(
    { pixelRatio, impact: () => {}, rumble: () => {} },
    80,
    0x4a3a80,
    0xffc27a,
    1.4,
    3.6,
    0.85,
  );
  group.add(embers.points, haze.points);

  const coreLight = addLight(group, 0xffb04a, 0, radius * 2.2);
  coreLight.position.y = 2.6;
  const groundLight = addLight(group, 0xb07cff, 0, radius * 2);
  groundLight.position.y = 1.0;

  return {
    group,
    update(time: number): void {
      for (const material of materials) setUniform(material, 'uTime', time);
      const flashP = segment(time, 0, 0.55);
      flash.visible = flashP < 1;
      if (flash.visible) {
        flash.scale.setScalar(2 + easeOutExpo(flashP) * radius * 0.42);
        flash.rotation.set(time * 1.6, time * 2.2, time * 1.1);
        setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.35);
        setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
      }
      const domeP = segment(time, 0, 1.15);
      dome.visible = domeP < 1;
      if (dome.visible) {
        dome.scale.setScalar(1 + easeOutExpo(domeP) * radius * 0.94);
        setUniform(domeMat, 'uOpacity', (1 - easeOutCubic(domeP)) * 0.72);
        setUniform(domeMat, 'uDissolve', easeOutCubic(domeP) * 1.2);
      }
      const ringP = segment(time, 0, 1.25);
      const ringActive = ringP < 1;
      ring.visible = ringActive;
      ring2.visible = ringActive;
      setUniform(ringMat, 'uOpacity', ringActive ? (1 - ringP) * 1.25 : 0);
      setUniform(ringMat, 'uDissolve', easeOutCubic(ringP) * 0.95);
      if (ringActive) {
        ring.scale.setScalar(1 + easeOutCubic(ringP) * radius);
        ring.rotation.z = time * 0.25;
        ring2.scale.setScalar(1 + easeOutCubic(segment(time, 0.08, 1.35)) * radius * 0.86);
        ring2.rotation.z = -time * 0.3;
      }

      decal.scale.setScalar(Math.max(0.01, radius * 0.96 * easeOutCubic(segment(time, 0, 0.85))));
      setUniform(decalMat, 'uOpacity', easeOutCubic(segment(time, 0, 0.25)) * (1 - easeInCubic(segment(time, 1.4, SUPERNOVA_DURATION))) * 1.1);

      spiral.rotation.y = time * 0.55;
      setUniform(ribbonMat, 'uReveal', Math.min(1.06, easeOutCubic(segment(time, 0, 1.1)) * 1.06));
      setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, 1.25, SUPERNOVA_DURATION)) * 1.25);
      setUniform(ribbonMat, 'uOpacity', 0.82 * (1 - easeOutCubic(segment(time, 1.2, SUPERNOVA_DURATION))));

      const burst = easeOutCubic(segment(time, 0, 2.2));
      const emberCount = embers.seeds.length;
      for (let i = 0; i < emberCount; i++) {
        const seed = embers.seeds[i];
        const u = i / emberCount;
        const angle = seed + time * (0.5 + u * 0.6);
        const dist = burst * radius * (0.12 + u * 0.78);
        const arc = Math.sin(Math.min(1, time * 0.9) * Math.PI);
        embers.positions[i * 3] = Math.cos(angle) * dist;
        embers.positions[i * 3 + 1] = 0.4 + arc * (1.2 + u * radius * 0.22) + time * 0.25;
        embers.positions[i * 3 + 2] = Math.sin(angle) * dist;
      }
      embers.commit();
      setUniform(embers.material, 'uTime', time);
      setUniform(embers.material, 'uOpacity', 1 - easeOutCubic(segment(time, 1.1, SUPERNOVA_DURATION)));

      const hazeCount = haze.seeds.length;
      for (let i = 0; i < hazeCount; i++) {
        const seed = haze.seeds[i];
        const u = i / hazeCount;
        const angle = seed + time * 0.35;
        const dist = radius * (0.08 + u * 0.7) * easeOutCubic(segment(time, 0, 2.4));
        haze.positions[i * 3] = Math.cos(angle) * dist;
        haze.positions[i * 3 + 1] = 0.5 + easeOutCubic(segment(time, 0, 2.4)) * (3 + u * 7);
        haze.positions[i * 3 + 2] = Math.sin(angle) * dist;
      }
      haze.commit();
      setUniform(haze.material, 'uTime', time);
      setUniform(haze.material, 'uOpacity', easeOutCubic(segment(time, 0, 0.25)) * (1 - easeOutCubic(segment(time, 1.3, SUPERNOVA_DURATION))) * 0.55);

      coreLight.intensity = 180 * Math.pow(1 - segment(time, 0, 1.4), 2);
      groundLight.intensity = 130 * easeOutCubic(segment(time, 0, 0.3)) * (1 - easeInCubic(segment(time, 1.3, SUPERNOVA_DURATION)));
    },
    dispose(): void {
      group.removeFromParent();
      disposeGroup(group);
    },
  };
}
