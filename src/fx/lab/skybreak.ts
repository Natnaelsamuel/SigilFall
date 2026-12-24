import * as THREE from 'three';
import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial } from '../surfaceMaterials';
import { addLight, disposeGroup, makeParticles, makeRibbon, setUniform } from './labCommon';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

const DURATION = 3.5;
const LIFT_START = 0.45;
const PEAK = 1.95;
const SLAM_END = 2.25;
const SKY_A = 0x4fa8ff;
const SKY_B = 0xd8f4ff;

export const skybreak: LabEffectDefinition = {
  id: 6,
  name: 'Skybreak',
  sigil: 'Spiral',
  blurb: 'A cyclone lifts enemies high, then slams them down',
  accent: '#8fb8ff',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const group = new THREE.Group();

    const funnelMat = createEnergyMaterial({ colorA: SKY_A, colorB: SKY_B, intensity: 1.9, opacity: 0.5, noiseScale: 3.2, scroll: 1.1, edge: 0.9 });
    const ribbonMat = createEnergyMaterial({ colorA: 0x6cc4ff, colorB: SKY_B, intensity: 2.3, opacity: 0.7, noiseScale: 2.6, scroll: 1.3, edge: 0.9 });
    const ringMat = createEnergyMaterial({ colorA: SKY_A, colorB: SKY_B, intensity: 2.8, noiseScale: 2.8, scroll: 0.5 });
    const flashMat = createEnergyMaterial({ colorA: 0x9fd8ff, colorB: 0xffffff, intensity: 4.2, noiseScale: 3.0, scroll: 0.6 });
    const decalMat = createDecalMaterial({ colorA: SKY_A, colorB: SKY_B, intensity: 2.2, opacity: 0 });
    const rubbleMat = createRockMaterial({ color: 0x35404f, emissive: 0x5fb8ff, intensity: 1.7, noiseScale: 2.3 });

    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(3.7, 0.5, 6.4, 48, 14, true),
      funnelMat,
    );
    funnel.position.y = 3.2;
    funnel.visible = false;
    group.add(funnel);

    const funnelCore = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 0.28, 6.0, 36, 10, true),
      funnelMat,
    );
    funnelCore.position.y = 3.0;
    funnelCore.visible = false;
    group.add(funnelCore);

    const spiral = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const points: THREE.Vector3[] = [];
      const offset = (k / 4) * Math.PI * 2;
      for (let i = 0; i < 28; i++) {
        const t = i / 27;
        const angle = offset + t * Math.PI * 2.3;
        const radius = lerp(0.6, 3.5, t);
        points.push(new THREE.Vector3(Math.cos(angle) * radius, 0.25 + t * 6.0, Math.sin(angle) * radius));
      }
      spiral.add(makeRibbon(points, 0.075, ribbonMat, 96, 5));
    }
    spiral.visible = false;
    group.add(spiral);

    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.04;
    group.add(decal);

    const debrisGeo = new THREE.DodecahedronGeometry(0.36, 0);
    const debris: THREE.Mesh[] = [];
    const debrisData: Array<{ angle: number; radius: number; lift: number; size: number; spin: number }> = [];
    for (let i = 0; i < 16; i++) {
      const chunk = new THREE.Mesh(debrisGeo, rubbleMat);
      chunk.visible = false;
      debris.push(chunk);
      group.add(chunk);
      debrisData.push({
        angle: (i / 16) * Math.PI * 2 + i * 0.4,
        radius: 0.7 + ((i * 0.618) % 1) * 2.4,
        lift: 2.2 + ((i * 0.37) % 1) * 2.2,
        size: 0.55 + ((i * 0.53) % 1) * 0.95,
        spin: 2.2 + ((i * 0.29) % 1) * 2.6,
      });
    }

    const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), flashMat);
    flash.position.y = 1.2;
    flash.visible = false;
    group.add(flash);

    const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 96), ringMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.09;
    shock.visible = false;
    group.add(shock);

    const motes = makeParticles(ctx, 120, SKY_A, SKY_B, 0.35, 1.05, 2.8);
    group.add(motes.points);
    const light = addLight(group, 0x66b8ff, 0, 24);
    const materials = [funnelMat, ribbonMat, ringMat, flashMat, decalMat, rubbleMat];
    let impacted = false;

    return {
      group,
      update(time: number, _dt: number): void {
        for (const m of materials) setUniform(m, 'uTime', time);
        const windup = segment(time, 0, LIFT_START);
        const lift = segment(time, LIFT_START, PEAK);
        const slam = easeInCubic(segment(time, PEAK, SLAM_END));
        const after = segment(time, SLAM_END, DURATION);

        if (!impacted && time >= SLAM_END) {
          impacted = true;
          ctx.impact(1.35);
        }

        const liftEase = easeOutCubic(lift);
        const grow = Math.min(1.03, easeOutBack(segment(time, 0.05, 0.6)));
        const showFunnel = time >= LIFT_START - 0.05 && time < SLAM_END + 0.25;
        funnel.visible = showFunnel;
        funnelCore.visible = showFunnel;
        spiral.visible = showFunnel;

        const funnelHeight = liftEase * (1 - slam * 0.9);
        funnel.scale.set(Math.max(0.01, grow * (0.45 + liftEase * 0.55)), Math.max(0.01, funnelHeight), Math.max(0.01, grow * (0.45 + liftEase * 0.55)));
        funnel.position.y = 0.1 + 3.2 * Math.max(0.01, funnelHeight);
        funnel.rotation.y = time * (1.2 + liftEase * 3.2 + slam * 2.2);
        funnelCore.scale.set(Math.max(0.01, grow * (0.4 + liftEase * 0.6)), Math.max(0.01, funnelHeight), Math.max(0.01, grow * (0.4 + liftEase * 0.6)));
        funnelCore.position.y = 0.1 + 3.0 * Math.max(0.01, funnelHeight);
        funnelCore.rotation.y = -time * (1.6 + liftEase * 4.0);
        setUniform(funnelMat, 'uDissolve', easeOutCubic(segment(time, SLAM_END - 0.05, SLAM_END + 0.4)) * 1.25);
        setUniform(funnelMat, 'uOpacity', (0.35 + liftEase * 0.4) * (1 - easeOutCubic(segment(time, PEAK, SLAM_END)) * 0.75));

        spiral.rotation.y = time * (1.0 + liftEase * 2.8);
        spiral.scale.set(Math.max(0.01, grow), Math.max(0.01, liftEase), Math.max(0.01, grow));
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, SLAM_END - 0.05, SLAM_END + 0.45)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', 0.75 * (0.3 + liftEase * 0.7) * (1 - easeOutCubic(segment(time, SLAM_END, SLAM_END + 0.45))));

        decal.scale.setScalar(0.3 + grow * 5.0);
        setUniform(decalMat, 'uOpacity', time < SLAM_END
          ? windup * (0.35 + 0.25 * liftEase + 0.15 * Math.sin(time * 7) ** 2)
          : 0.85 * (1 - easeInCubic(after)));
        setUniform(decalMat, 'uIntensity', 2.2 + liftEase * 1.0);

        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const show = time >= LIFT_START && time < DURATION - 0.25;
          chunk.visible = show;
          if (!show) return;
          const angle = data.angle + liftEase * data.spin + slam * 1.2;
          const startR = data.radius;
          const peakR = data.radius * (0.72 + 0.2 * Math.sin(data.angle * 2));
          if (time < PEAK) {
            const p = liftEase;
            const radius = lerp(startR + 2.0, peakR, p);
            const y = 0.3 + easeOutCubic(p) * data.lift + Math.sin(time * 3 + i) * 0.2;
            chunk.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          } else {
            const radius = lerp(peakR, startR + 1.6 + data.lift * 0.35, slam);
            const y = lerp(0.3 + data.lift, 0.22, slam);
            chunk.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          }
          chunk.rotation.set(time * 4 + i, time * 3.1, time * 2.4);
          chunk.scale.setScalar(Math.max(0.01, data.size * (1 - easeInCubic(segment(after, 0.75, 1)))));
        });
        setUniform(rubbleMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.65, DURATION)) * 1.2);

        const flashP = segment(time, SLAM_END, SLAM_END + 0.5);
        flash.visible = time >= SLAM_END && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 4.2);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.15);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }

        const shockP = segment(time, SLAM_END, SLAM_END + 0.9);
        shock.visible = time >= SLAM_END && shockP < 1;
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 11.0);
          shock.rotation.z = time * 0.24;
          setUniform(ringMat, 'uOpacity', (1 - shockP) * 1.1);
          setUniform(ringMat, 'uDissolve', easeOutCubic(shockP) * 0.9);
        }

        const count = motes.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = motes.seeds[i];
          const u = i / count;
          if (time < LIFT_START) {
            const angle = seed + time * 5;
            const radius = 0.6 + u * 2.6;
            motes.positions[i * 3] = Math.cos(angle) * radius;
            motes.positions[i * 3 + 1] = 0.15 + Math.abs(Math.sin(seed + time * 3)) * 0.5;
            motes.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else if (time < SLAM_END) {
            const p = lift <= 1 ? liftEase : 1;
            const angle = seed + time * (2.6 + u * 2.4);
            const height = p * (3.5 + u * 3.2) * (time < PEAK ? 1 : 1 - slam * 0.92);
            const radius = 0.55 + height * 0.52;
            motes.positions[i * 3] = Math.cos(angle) * radius;
            motes.positions[i * 3 + 1] = 0.15 + height;
            motes.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 1.1;
            const dist = burst * (2.0 + u * 5.0);
            motes.positions[i * 3] = Math.cos(angle) * dist;
            motes.positions[i * 3 + 1] = 0.25 + Math.abs(Math.sin(angle * 2)) * dist * 0.35 + Math.sin(after * Math.PI) * 0.8;
            motes.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        motes.commit();
        setUniform(motes.material, 'uTime', time);
        setUniform(motes.material, 'uOpacity', Math.min(1, windup * 2 + 0.2) * (1 - easeOutCubic(segment(after, 0.45, 1))));

        const lightHeight = time < SLAM_END
          ? 0.8 + liftEase * 3.8 * (1 - slam * 0.85)
          : lerp(3.0, 1.0, easeOutCubic(after));
        light.position.set(0, lightHeight, 0);
        light.intensity = time < SLAM_END
          ? lerp(7, 32, Math.max(windup, liftEase)) * (1 + slam * 0.3)
          : 64 * Math.pow(1 - segment(time, SLAM_END, SLAM_END + 1.15), 2);
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
