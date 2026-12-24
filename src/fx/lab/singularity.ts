import * as THREE from 'three';
import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { createDecalMaterial } from '../decalMaterials';
import { createEnergyMaterial, createRockMaterial, createVoidMaterial } from '../surfaceMaterials';
import { addLight, disposeGroup, makeParticles, makeRibbon, setUniform } from './labCommon';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

const DURATION = 3.7;
const PULL_END = 2.9;
const CENTER_Y = 1.8;

export const singularity: LabEffectDefinition = {
  id: 2,
  name: 'Singularity',
  sigil: 'Circle',
  blurb: 'A black hole drags everything in for 3 s, then bursts',
  accent: '#b07cff',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const group = new THREE.Group();
    const voidA = 0x4b1bd6;
    const voidB = 0xd9a8ff;

    const voidMat = createVoidMaterial({ colorA: voidA, colorB: voidB, intensity: 2.4 });
    const rimMat = createEnergyMaterial({ colorA: voidA, colorB: voidB, intensity: 2.4, opacity: 0.5, noiseScale: 3.2, scroll: 0.9, edge: 1.2 });
    const discMat = createEnergyMaterial({ colorA: voidA, colorB: voidB, intensity: 2.9, noiseScale: 3.8, scroll: 1.2, edge: 1.4 });
    const ribbonMat = createEnergyMaterial({ colorA: 0x7a3bff, colorB: voidB, intensity: 2.3, opacity: 0.6, noiseScale: 2.6, scroll: 1.1, edge: 0.8 });
    const flashMat = createEnergyMaterial({ colorA: 0xb07cff, colorB: 0xffffff, intensity: 4.2, noiseScale: 3.0, scroll: 0.6 });
    const shockMat = createEnergyMaterial({ colorA: voidA, colorB: voidB, intensity: 3.0, noiseScale: 2.8, scroll: 0.5 });
    const decalMat = createDecalMaterial({ colorA: voidA, colorB: voidB, intensity: 2.5, opacity: 0 });

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 24), voidMat);
    core.position.y = CENTER_Y;
    const rim = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 2), rimMat);
    rim.position.y = CENTER_Y;
    group.add(core, rim);

    const disc = new THREE.Mesh(new THREE.RingGeometry(1.25, 2.7, 96), discMat);
    disc.rotation.x = -Math.PI / 2 + 0.28;
    disc.position.y = CENTER_Y;
    group.add(disc);

    const disc2 = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.45, 72), discMat);
    disc2.rotation.x = -Math.PI / 2 - 0.3;
    disc2.position.y = CENTER_Y + 0.1;
    group.add(disc2);

    const vortex = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const points: THREE.Vector3[] = [];
      for (let i = 0; i < 24; i++) {
        const t = i / 23;
        const angle = t * Math.PI * 2.1 + (k / 4) * Math.PI * 2;
        const radius = lerp(3.0, 1.1, t);
        points.push(new THREE.Vector3(Math.cos(angle) * radius, 0.4 + t * 3.1, Math.sin(angle) * radius));
      }
      const ribbon = makeRibbon(points, 0.075, ribbonMat, 64, 5);
      ribbon.position.y = CENTER_Y - 1.2;
      vortex.add(ribbon);
    }
    group.add(vortex);

    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.035;
    group.add(decal);

    const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), flashMat);
    flash.position.y = CENTER_Y;
    flash.visible = false;
    group.add(flash);

    const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 96), shockMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.08;
    shock.visible = false;
    group.add(shock);

    const rubbleMat = createRockMaterial({ color: 0x2a1e3a, emissive: 0x7a3bff, intensity: 1.8, noiseScale: 2.4 });
    const rubbleGeo = new THREE.DodecahedronGeometry(0.38, 0);
    const rubble: THREE.Mesh[] = [];
    const rubbleData: Array<{ angle: number; radius: number; delay: number; lift: number }> = [];
    for (let i = 0; i < 12; i++) {
      const chunk = new THREE.Mesh(rubbleGeo, rubbleMat);
      rubble.push(chunk);
      group.add(chunk);
      rubbleData.push({
        angle: (i / 12) * Math.PI * 2 + i * 0.4,
        radius: 4.6 + ((i * 0.618) % 1) * 2.4,
        delay: (i % 5) * 0.14,
        lift: ((i * 0.37) % 1) * 1.5,
      });
    }

    const motes = makeParticles(ctx, 130, voidA, voidB, 0.4, 1.05, 3.1);
    group.add(motes.points);

    const light = addLight(group, 0x9b6bff, 0, 26);
    light.position.set(0, CENTER_Y, 0);
    const materials = [voidMat, rimMat, discMat, ribbonMat, flashMat, shockMat, decalMat, rubbleMat];

    let impacted = false;

    return {
      group,
      update(time: number, _dt: number): void {
        for (const material of materials) setUniform(material, 'uTime', time);
        const windup = segment(time, 0, 0.55);
        const pull = segment(time, 0.55, PULL_END);
        const after = segment(time, PULL_END, DURATION);

        if (!impacted && time >= PULL_END) {
          impacted = true;
          ctx.impact(1.4);
        }

        const wind = easeOutBack(windup);
        const collapsed = time < PULL_END ? 1 : 0;

        core.visible = collapsed > 0;
        rim.visible = collapsed > 0;
        disc.visible = collapsed > 0;
        disc2.visible = collapsed > 0;
        vortex.visible = time > 0.12 && time < PULL_END + 0.25;

        core.scale.setScalar(Math.max(0.01, wind * (0.9 + Math.sin(time * 7) * 0.06) * (0.55 + 0.45 * Math.abs(1 - pull * 2))));
        rim.scale.setScalar(Math.max(0.01, wind * (1.0 + Math.sin(time * 5) * 0.08)));
        rim.rotation.set(time * 1.2, time * 1.8, time * 0.7);
        disc.scale.setScalar(Math.max(0.01, wind * (0.9 + pull * 0.5)));
        disc.rotation.z = time * (1.5 + pull * 3.2);
        disc2.rotation.z = -time * (2.2 + pull * 4.0);
        disc2.scale.setScalar(Math.max(0.01, wind * (0.7 + pull * 0.3)));

        vortex.scale.setScalar(Math.max(0.01, wind * (0.8 + pull * 0.35)));
        vortex.rotation.y = time * (1.2 + pull * 3.5);
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, PULL_END - 0.1, PULL_END + 0.5)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', 0.62 * (1 - easeOutCubic(segment(time, PULL_END, PULL_END + 0.7))));

        decal.scale.setScalar(0.4 + wind * 4.8);
        setUniform(decalMat, 'uOpacity', time < PULL_END
          ? wind * (0.55 + 0.25 * Math.sin(time * 6) ** 2)
          : 0.8 * (1 - easeInCubic(after)));
        setUniform(decalMat, 'uIntensity', 2.5 + pull * 1.3);

        const flashP = segment(time, PULL_END, PULL_END + 0.55);
        flash.visible = time >= PULL_END && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 5.6);
          flash.rotation.set(time * 2, time * 3, time * 1.6);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.25);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }

        const shockP = segment(time, PULL_END, PULL_END + 1.0);
        shock.visible = time >= PULL_END && shockP < 1;
        if (shock.visible) {
          shock.scale.setScalar(0.5 + easeOutCubic(shockP) * 11.0);
          shock.rotation.z = time * 0.3;
          setUniform(shockMat, 'uOpacity', (1 - shockP) * 1.15);
          setUniform(shockMat, 'uDissolve', easeOutCubic(shockP) * 0.9);
        }

        rubble.forEach((chunk, i) => {
          const data = rubbleData[i];
          const q = segment(time, 0.55 + data.delay, PULL_END);
          const show = time >= 0.55 + data.delay && q < 1;
          chunk.visible = show;
          if (!show) return;
          const inward = easeInCubic(q);
          const radius = lerp(data.radius, 0.25, inward);
          const angle = data.angle + q * q * 7.5;
          const y = CENTER_Y + Math.sin(q * Math.PI) * data.lift - inward * 0.4;
          chunk.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          chunk.rotation.set(time * 4 + i, time * 3.1, time * 2.4);
          chunk.scale.setScalar(Math.max(0.001, (1 - inward) * 1.25 + 0.1));
        });
        setUniform(rubbleMat, 'uDissolve', easeOutCubic(segment(time, PULL_END - 0.25, PULL_END)) * 1.2);

        const count = motes.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = motes.seeds[i];
          const u = i / count;
          if (time < PULL_END) {
            const phase = (u + time * (0.35 + u * 0.3)) % 1;
            const inward = easeInCubic(phase);
            const radius = lerp(5.8, 0.35, inward);
            const angle = seed + time * (2.0 + u * 2.2) + phase * 4.5;
            const y = CENTER_Y + Math.sin(seed * 2 + time * 2.0) * (0.5 + (1 - inward) * 1.6);
            motes.positions[i * 3] = Math.cos(angle) * radius;
            motes.positions[i * 3 + 1] = y + Math.cos(angle * 2) * 0.3;
            motes.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else {
            const burst = easeOutCubic(after);
            const dist = burst * (2.0 + u * 5.5);
            const angle = seed + after * 1.4;
            motes.positions[i * 3] = Math.cos(angle) * dist;
            motes.positions[i * 3 + 1] = CENTER_Y + Math.sin(angle * 2) * dist * 0.55 + after * 0.4;
            motes.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        motes.commit();
        setUniform(motes.material, 'uTime', time);
        setUniform(motes.material, 'uOpacity', time < PULL_END ? (0.35 + windup * 0.65) : 1 - segment(after, 0.5, 1));

        light.intensity = time < PULL_END
          ? (6 + pull * 26) * (0.85 + 0.15 * Math.sin(time * 12))
          : 65 * Math.pow(1 - segment(time, PULL_END, PULL_END + 1.2), 2);
        light.position.set(0, CENTER_Y, 0);
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
