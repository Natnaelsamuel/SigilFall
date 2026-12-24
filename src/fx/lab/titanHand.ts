import * as THREE from 'three';
import {
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  lerp,
  segment,
} from '../easing';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial, createVoidMaterial } from '../surfaceMaterials';
import { addLight, disposeGroup, makeParticles, setUniform } from './labCommon';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';
const DURATION = 3.5;
const GRAB_START = 0.85;
const SLAM_START = 1.35;
const SLAM = 1.72;
const SLAM_Z = 1.55;
export const titanHand: LabEffectDefinition = {
  id: 4,
  name: 'Titan Hand',
  sigil: 'Square',
  blurb: 'A giant stone hand rises, grabs the biggest enemy and slams it',
  accent: '#ffc66b',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const group = new THREE.Group();
    const amberA = 0xffa62e;
    const amberB = 0xffe0a3;
    const rockMat = createRockMaterial({ color: 0x4d3a2a, emissive: amberA, intensity: 2.4, noiseScale: 2.1 });
    const rubbleMat = createRockMaterial({ color: 0x43332a, emissive: amberA, intensity: 1.9, noiseScale: 2.4 });
    const orbMat = createVoidMaterial({ colorA: 0x3a1b66, colorB: 0xb07cff, intensity: 2.2 });
    const runeMat = createEnergyMaterial({ colorA: amberA, colorB: amberB, intensity: 2.8, noiseScale: 2.6, scroll: 0.6 });
    const flashMat = createEnergyMaterial({ colorA: amberA, colorB: 0xfff4d8, intensity: 4.2, noiseScale: 3.0, scroll: 0.6 });
    const ringMat = createEnergyMaterial({ colorA: amberA, colorB: amberB, intensity: 3.0, noiseScale: 2.8, scroll: 0.5 });
    const decalMat = createDecalMaterial({ colorA: amberA, colorB: amberB, intensity: 2.4, opacity: 0 });
    const slamDecalMat = createDecalMaterial({ colorA: amberA, colorB: amberB, intensity: 2.8, opacity: 0 });
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 1.15), rockMat);
    palm.position.y = 0.85;
    const wrist = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.3, 0.95), rockMat);
    wrist.position.y = -0.35;
    hand.add(palm, wrist);
    const rune = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 28), runeMat);
    rune.position.set(0, 0.9, 0.6);
    hand.add(rune);
    const fingerBases: THREE.Group[] = [];
    const fingerMids: THREE.Group[] = [];
    const fingerTips: THREE.Group[] = [];
    const fingerOffsets = [-0.72, -0.24, 0.24, 0.72];
    for (const x of fingerOffsets) {
      const base = new THREE.Group();
      base.position.set(x, 1.55, 0.22);
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.72, 0.36), rockMat);
      s1.position.y = 0.36;
      base.add(s1);
      const mid = new THREE.Group();
      mid.position.y = 0.72;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.64, 0.32), rockMat);
      s2.position.y = 0.32;
      mid.add(s2);
      const tip = new THREE.Group();
      tip.position.y = 0.64;
      const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.28), rockMat);
      s3.position.y = 0.21;
      tip.add(s3);
      mid.add(tip);
      base.add(mid);
      hand.add(base);
      fingerBases.push(base);
      fingerMids.push(mid);
      fingerTips.push(tip);
    }
    const thumbBase = new THREE.Group();
    thumbBase.position.set(-1.12, 0.55, 0.3);
    const thumb1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 0.36), rockMat);
    thumb1.position.y = 0.35;
    thumbBase.add(thumb1);
    const thumbMid = new THREE.Group();
    thumbMid.position.y = 0.7;
    const thumb2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.3), rockMat);
    thumb2.position.y = 0.28;
    thumbMid.add(thumb2);
    thumbBase.add(thumbMid);
    hand.add(thumbBase);
    hand.position.set(0, -5.2, 0);
    group.add(hand);
    const enemy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), orbMat);
    enemy.position.set(0, 2.55, 0.28);
    group.add(enemy);
    const groundCracks = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
    groundCracks.rotation.x = -Math.PI / 2;
    groundCracks.position.y = 0.04;
    group.add(groundCracks);
    const slamDecal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), slamDecalMat);
    slamDecal.rotation.x = -Math.PI / 2;
    slamDecal.position.set(0, 0.05, SLAM_Z);
    slamDecal.visible = false;
    group.add(slamDecal);
    const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), flashMat);
    flash.position.set(0, 1.0, SLAM_Z);
    flash.visible = false;
    group.add(flash);
    const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 96), ringMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.set(0, 0.09, SLAM_Z);
    shock.visible = false;
    group.add(shock);
    const debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
    const debris: THREE.Mesh[] = [];
    const debrisData: Array<{ angle: number; speed: number; lift: number; scale: number }> = [];
    for (let i = 0; i < 14; i++) {
      const chunk = new THREE.Mesh(debrisGeo, rubbleMat);
      chunk.visible = false;
      debris.push(chunk);
      group.add(chunk);
      debrisData.push({
        angle: (i / 14) * Math.PI * 2 + i * 0.43,
        speed: 1.8 + ((i * 0.618) % 1) * 4.2,
        lift: 0.8 + ((i * 0.37) % 1) * 2.2,
        scale: 0.55 + ((i * 0.53) % 1) * 0.85,
      });
    }
    const dust = makeParticles(ctx, 110, amberA, amberB, 0.5, 1.35, 2.6);
    group.add(dust.points);
    const light = addLight(group, 0xffb04a, 0, 24);
    const materials = [rockMat, rubbleMat, orbMat, runeMat, flashMat, ringMat, decalMat, slamDecalMat];
    let impacted = false;
    return {
      group,
      update(time: number, _dt: number): void {
        for (const m of materials) setUniform(m, 'uTime', time);
        const riseP = segment(time, 0.05, GRAB_START);
        const grabP = easeInOutCubic(segment(time, GRAB_START, SLAM_START));
        const slamP = easeInCubic(segment(time, SLAM_START, SLAM));
        const after = segment(time, SLAM, DURATION);
        if (!impacted && time >= SLAM) {
          impacted = true;
          ctx.impact(1.55);
        }
        const rise = Math.min(1.07, easeOutBack(riseP));
        const sink = easeInCubic(segment(time, SLAM + 0.9, DURATION));
        hand.position.set(0, lerp(-5.2, 0.0, rise) + slamP * 0.15 - sink * 1.4, slamP * SLAM_Z);
        hand.rotation.x = slamP * 0.32;
        hand.visible = time >= 0.04 && time < DURATION - 0.1;
        const dissolve = easeOutCubic(segment(time, SLAM + 0.35, DURATION - 0.25)) * 1.25;
        setUniform(rockMat, 'uDissolve', dissolve);
        fingerBases.forEach((base, i) => {
          const delay = i * 0.05;
          const curl = easeInOutCubic(segment(time, GRAB_START + delay, SLAM_START + delay * 0.5));
          base.rotation.x = lerp(-0.5, 1.02, curl) - slamP * 0.18;
          base.rotation.z = lerp((i - 1.5) * 0.12, (i - 1.5) * -0.06, curl);
          fingerMids[i].rotation.x = lerp(-0.15, 0.95, curl);
          fingerTips[i].rotation.x = lerp(-0.1, 0.85, curl);
        });
        thumbBase.rotation.x = lerp(-0.35, 0.85, grabP);
        thumbBase.rotation.z = lerp(-0.55, 0.25, grabP);
        thumbMid.rotation.x = lerp(-0.1, 0.9, grabP);
        rune.rotation.z = time * 2.4;
        setUniform(runeMat, 'uOpacity', 0.35 + rise * 0.65);
        const enemyShow = time < SLAM + 0.08;
        enemy.visible = enemyShow;
        if (enemyShow) {
          const grabbedY = lerp(2.55, 2.15, grabP);
          const y = time < SLAM_START ? grabbedY : lerp(grabbedY, 0.55, slamP);
          const z = time < SLAM_START ? 0.28 : lerp(0.28, SLAM_Z, slamP);
          enemy.position.set(Math.sin(time * 2.1) * 0.12 * (1 - grabP), y, z);
          enemy.scale.setScalar(1 - easeInCubic(segment(time, SLAM, SLAM + 0.16)) * 0.85);
          enemy.rotation.set(time * 0.8, time * 1.1, time * 0.7);
        }
        groundCracks.scale.setScalar(0.3 + easeOutCubic(riseP) * 3.6);
        setUniform(decalMat, 'uOpacity', riseP * 0.55 * (1 - easeOutCubic(after)));
        groundCracks.visible = time < SLAM + 0.2;
        slamDecal.visible = time >= SLAM;
        if (slamDecal.visible) {
          slamDecal.scale.setScalar(Math.max(0.01, easeOutBack(segment(time, SLAM, SLAM + 0.55)) * 4.6));
          setUniform(slamDecalMat, 'uOpacity', easeOutCubic(segment(time, SLAM, SLAM + 0.35)) * 0.9 * (1 - easeInCubic(segment(time, DURATION - 0.8, DURATION))));
        }
        const flashP = segment(time, SLAM, SLAM + 0.5);
        flash.visible = time >= SLAM && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.4 + easeOutExpo(flashP) * 3.8);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.15);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }
        const shockP = segment(time, SLAM, SLAM + 0.9);
        shock.visible = time >= SLAM && shockP < 1;
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 9.5);
          shock.rotation.z = time * 0.18;
          setUniform(ringMat, 'uOpacity', (1 - shockP) * 1.1);
          setUniform(ringMat, 'uDissolve', easeOutCubic(shockP) * 0.9);
        }
        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const launch = segment(time, SLAM, SLAM + 1.6);
          const show = time >= SLAM && launch < 1;
          chunk.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.2 + Math.sin(launch * Math.PI) * data.lift;
          chunk.position.set(
            Math.cos(data.angle) * dist,
            Math.max(0.18, height),
            SLAM_Z + Math.sin(data.angle) * dist,
          );
          chunk.rotation.set(time * 3.4 + i, time * 2.8, time * 3.1);
          chunk.scale.setScalar(Math.max(0.01, data.scale * (1 - easeInCubic(segment(launch, 0.8, 1)))));
        });
        setUniform(rubbleMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.7, DURATION)) * 1.2);
        const count = dust.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = dust.seeds[i];
          const u = i / count;
          if (time < SLAM) {
            const swirl = seed + time * (0.8 + u);
            const radius = (0.6 + u * 2.6) * (0.5 + riseP * 0.5);
            const riseY = ((time * (0.4 + u * 0.5) + u * 3.0) % 1) * (1.6 + riseP * 1.8);
            dust.positions[i * 3] = Math.cos(swirl) * radius;
            dust.positions[i * 3 + 1] = 0.15 + riseY;
            dust.positions[i * 3 + 2] = Math.sin(swirl) * radius * 0.7;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 0.4;
            const dist = burst * (1.2 + u * 4.5);
            dust.positions[i * 3] = Math.cos(angle) * dist;
            dust.positions[i * 3 + 1] = 0.15 + Math.sin(Math.min(1, after * 1.8) * Math.PI) * (0.4 + u * 2.0) + after * 0.2;
            dust.positions[i * 3 + 2] = SLAM_Z + Math.sin(angle) * dist;
          }
        }
        dust.commit();
        setUniform(dust.material, 'uTime', time);
        setUniform(dust.material, 'uOpacity', time < SLAM ? 0.3 + riseP * 0.5 : 1 - segment(after, 0.55, 1));
        const lightY = time < SLAM_START ? 1.6 + rise * 1.2 : lerp(2.2, 0.9, slamP);
        light.position.set(hand.position.x, lightY, hand.position.z);
        light.intensity = time < SLAM
          ? lerp(6, 34, easeOutCubic(time < GRAB_START ? riseP : 1)) * (1 + slamP * 0.5)
          : 64 * Math.pow(1 - segment(time, SLAM, SLAM + 1.2), 2);
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
