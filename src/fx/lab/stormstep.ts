import * as THREE from 'three';
import { easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial } from '../surfaceMaterials';
import { addLight, disposeGroup, makeParticles, makeRibbon, setUniform } from './labCommon';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

const DURATION = 2.9;
const RELEASE_START = 0.45;
const RELEASE_END = 1.05;
const HIT_FRACTIONS = [0.24, 0.5, 0.74, 1.0];

function hitTimeFor(fraction: number): number {
  const q = 1 - Math.pow(1 - fraction, 1 / 3);
  return lerp(RELEASE_START, RELEASE_END, q);
}

export const stormstep: LabEffectDefinition = {
  id: 3,
  name: 'Stormstep',
  sigil: 'Zigzag',
  blurb: 'Become lightning and strike through up to five enemies',
  accent: '#7df9ff',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const group = new THREE.Group();
    const blueA = 0x32c8ff;
    const blueB = 0xf2fdff;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.4, 1.5, 2.7),
      new THREE.Vector3(-3.4, 1.25, 1.2),
      new THREE.Vector3(-0.9, 1.65, -0.9),
      new THREE.Vector3(1.8, 1.35, 0.8),
      new THREE.Vector3(4.2, 1.7, -1.1),
      new THREE.Vector3(6.3, 1.45, -2.1),
    ]);

    const currentMat = createEnergyMaterial({ colorA: 0x4fd8ff, colorB: blueB, intensity: 3.2, noiseScale: 3.4, scroll: 1.6, edge: 1.3 });
    const arcMat = createEnergyMaterial({ colorA: blueA, colorB: blueB, intensity: 2.6, opacity: 0.85, noiseScale: 3.0, scroll: 1.8, edge: 1.0 });
    const chargeMat = createEnergyMaterial({ colorA: blueA, colorB: blueB, intensity: 3.0, noiseScale: 2.6, scroll: 0.8 });
    const orbMat = createEnergyMaterial({ colorA: 0x9ff0ff, colorB: 0xffffff, intensity: 4.5, noiseScale: 4.0, scroll: 1.4 });

    const charge = new THREE.Group();
    const chargeCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 2), chargeMat);
    const chargeRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 40), chargeMat);
    chargeRing.rotation.x = Math.PI / 2;
    charge.add(chargeCore, chargeRing);
    charge.position.copy(curve.getPointAt(0));
    group.add(charge);

    const ribbons: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const points: THREE.Vector3[] = [];
      const offset = k * 1.7;
      for (let i = 0; i < 30; i++) {
        const t = i / 29;
        const base = curve.getPointAt(t);
        const amp = 0.22 + 0.3 * (k === 0 ? 1 : 0.7);
        points.push(
          new THREE.Vector3(
            base.x + Math.sin(t * 26 + offset + timeSeed(i)) * amp * 0.4,
            base.y + Math.sin(t * 19 + offset * 2.1 + i * 0.7) * amp,
            base.z + Math.cos(t * 23 + offset * 1.4 + i * 0.5) * amp,
          ),
        );
      }
      const ribbon = makeRibbon(points, k === 0 ? 0.13 : 0.055, k === 0 ? currentMat : arcMat, 110, 5);
      ribbon.visible = false;
      ribbons.push(ribbon);
      group.add(ribbon);
    }

    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), orbMat);
    orb.visible = false;
    group.add(orb);

    const hitTimes = HIT_FRACTIONS.map(hitTimeFor);
    const hitPositions = HIT_FRACTIONS.map((f) => curve.getPointAt(f));
    const flashes: THREE.Mesh[] = [];
    const flashMats: THREE.ShaderMaterial[] = [];
    const rings: THREE.Mesh[] = [];
    const ringMats: THREE.ShaderMaterial[] = [];
    const decals: THREE.Mesh[] = [];
    const decalMats: THREE.ShaderMaterial[] = [];

    hitPositions.forEach((pos, i) => {
      const flashMat = createEnergyMaterial({ colorA: 0x7df9ff, colorB: 0xffffff, intensity: 4.4, noiseScale: 3.2, scroll: 0.7 });
      const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), flashMat);
      flash.position.copy(pos);
      flash.visible = false;
      flashes.push(flash);
      flashMats.push(flashMat);
      group.add(flash);

      const ringMat = createEnergyMaterial({ colorA: blueA, colorB: blueB, intensity: 2.8, noiseScale: 3.0, scroll: 0.6 });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 56), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(pos.x, 0.08, pos.z);
      ringMesh.visible = false;
      rings.push(ringMesh);
      ringMats.push(ringMat);
      group.add(ringMesh);

      const decalMat = createDecalMaterial({ colorA: blueA, colorB: blueB, intensity: 2.3, opacity: 0 });
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
      decal.rotation.x = -Math.PI / 2;
      decal.rotation.z = i * 1.7 + 0.4;
      decal.position.set(pos.x, 0.04, pos.z);
      decals.push(decal);
      decalMats.push(decalMat);
      group.add(decal);
    });

    const motes = makeParticles(ctx, 96, blueA, blueB, 0.35, 0.95, 3.0);
    group.add(motes.points);
    const light = addLight(group, 0x66e4ff, 0, 22);

    const materials = [currentMat, arcMat, chargeMat, orbMat, ...flashMats, ...ringMats, ...decalMats];
    let prevTime = 0;

    return {
      group,
      update(time: number, _dt: number): void {
        for (const m of materials) setUniform(m, 'uTime', time);
        const chargeP = segment(time, 0, RELEASE_START);
        const releaseP = segment(time, RELEASE_START, RELEASE_END);
        const after = segment(time, RELEASE_END, DURATION);

        charge.visible = time < RELEASE_START + 0.08;
        if (charge.visible) {
          const grow = easeOutBack(chargeP);
          charge.scale.setScalar(0.2 + grow * 0.85);
          charge.rotation.set(time * 2, time * 3, time * 1.4);
        }
        chargeRing.rotation.z = time * 5;

        const showRibbons = time >= RELEASE_START;
        const progress = easeOutCubic(releaseP);
        const dissolve = easeOutCubic(segment(time, RELEASE_END + 0.05, RELEASE_END + 0.6)) * 1.25;
        ribbons.forEach((ribbon, k) => {
          ribbon.visible = showRibbons && time < RELEASE_END + 0.85;
          if (!ribbon.visible) return;
          const mat = k === 0 ? currentMat : arcMat;
          setUniform(mat, 'uReveal', lerp(0.02, 1.06, progress));
          setUniform(mat, 'uDissolve', dissolve);
          setUniform(mat, 'uOpacity', (k === 0 ? 1 : 0.85) * (1 - segment(time, RELEASE_END + 0.1, RELEASE_END + 0.8)));
        });

        orb.visible = time >= RELEASE_START - 0.02 && time < RELEASE_END + 0.08;
        if (orb.visible) {
          const pos = curve.getPointAt(Math.max(0.001, Math.min(0.999, progress)));
          orb.position.copy(pos);
          const pulse = 1 + Math.sin(time * 44) * 0.18;
          orb.scale.setScalar((0.7 + progress * 0.7) * pulse);
          orb.rotation.set(time * 8, time * 6, time * 5);
          light.position.copy(pos);
          light.intensity = lerp(28, 46, Math.sin(releaseP * Math.PI));
        } else if (time < RELEASE_START) {
          light.position.copy(curve.getPointAt(0));
          light.intensity = 10 + chargeP * 24;
        } else {
          light.position.copy(hitPositions[hitPositions.length - 1]);
          light.intensity = 50 * Math.pow(1 - segment(time, RELEASE_END, RELEASE_END + 0.7), 2);
        }

        hitTimes.forEach((hitTime, i) => {
          if (prevTime < hitTime && time >= hitTime) ctx.impact(i === hitTimes.length - 1 ? 0.8 : 0.45);
          const hp = segment(time, hitTime, hitTime + 0.42);
          const active = time >= hitTime && hp < 1;
          flashes[i].visible = active;
          rings[i].visible = active;
          if (active) {
            const pop = easeOutExpo(hp);
            flashes[i].scale.setScalar(0.2 + pop * 2.4);
            flashes[i].rotation.set(time * 7 + i, time * 5, time * 6);
            setUniform(flashMats[i], 'uOpacity', (1 - hp) * 1.2);
            setUniform(flashMats[i], 'uDissolve', easeOutCubic(hp) * 1.1);
            rings[i].scale.setScalar(0.3 + easeOutCubic(hp) * 2.8);
            setUniform(ringMats[i], 'uOpacity', (1 - hp) * 1.05);
            setUniform(ringMats[i], 'uDissolve', easeOutCubic(hp) * 0.9);
            const dGrow = easeOutBack(segment(time, hitTime, hitTime + 0.35));
            decals[i].scale.setScalar(Math.max(0.01, dGrow * 2.0));
            const fade = 1 - easeOutCubic(segment(time, DURATION - 0.8, DURATION));
            setUniform(decalMats[i], 'uOpacity', easeOutCubic(hp) * 0.8 * fade);
          } else if (time > hitTime) {
            const fade = 1 - easeOutCubic(segment(time, DURATION - 0.8, DURATION));
            setUniform(decalMats[i], 'uOpacity', 0.7 * fade);
          }
        });

        const count = motes.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = motes.seeds[i];
          const u = i / count;
          if (time < RELEASE_START) {
            const gather = 1 - easeOutCubic(chargeP);
            const angle = seed + time * 4;
            const radius = 0.4 + gather * (1.2 + u * 2.2);
            const start = curve.getPointAt(0);
            motes.positions[i * 3] = start.x + Math.cos(angle) * radius;
            motes.positions[i * 3 + 1] = start.y + Math.sin(angle * 1.3) * radius * 0.6;
            motes.positions[i * 3 + 2] = start.z + Math.sin(angle) * radius;
          } else if (time < RELEASE_END + 0.35) {
            const t = Math.max(0.001, progress - u * 0.2);
            const pos = curve.getPointAt(Math.min(0.999, Math.max(0, t)));
            motes.positions[i * 3] = pos.x + Math.sin(seed + time * 22) * 0.35;
            motes.positions[i * 3 + 1] = pos.y + Math.cos(seed * 2 + time * 19) * 0.35;
            motes.positions[i * 3 + 2] = pos.z + Math.sin(seed * 1.4 + time * 17) * 0.35;
          } else {
            const hit = hitPositions[i % hitPositions.length];
            const burst = easeOutCubic(after);
            const dist = burst * (1.2 + u * 3.2);
            const angle = seed + after * 0.6;
            motes.positions[i * 3] = hit.x + Math.cos(angle) * dist;
            motes.positions[i * 3 + 1] = 0.3 + Math.abs(Math.sin(angle * 2)) * dist * 0.5 + Math.sin(after * Math.PI) * 0.8;
            motes.positions[i * 3 + 2] = hit.z + Math.sin(angle) * dist;
          }
        }
        motes.commit();
        setUniform(motes.material, 'uTime', time);
        setUniform(motes.material, 'uOpacity', Math.min(1, chargeP * 2.4) * (1 - easeOutCubic(segment(time, DURATION - 0.9, DURATION))));
        prevTime = time;
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};

function timeSeed(i: number): number {
  return Math.sin(i * 12.9898) * 3.0;
}
