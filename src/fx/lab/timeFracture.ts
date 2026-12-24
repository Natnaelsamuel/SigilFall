import * as THREE from 'three';
import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, segment } from '../easing';
import { createDecalMaterial, createGlassMaterial } from '../decalMaterials';
import { createEnergyMaterial } from '../surfaceMaterials';
import { addLight, disposeGroup, makeParticles, setUniform } from './labCommon';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

const DURATION = 3.6;
const SHATTER = 2.6;
const DOME_RADIUS = 4.5;

export const timeFracture: LabEffectDefinition = {
  id: 5,
  name: 'Time Fracture',
  sigil: 'V shape',
  blurb: 'A glass dome freezes everything inside, then shatters all stored damage',
  accent: '#a8ffe8',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const group = new THREE.Group();
    const mintA = 0x4fe0c8;
    const mintB = 0xd6fff5;

    const domeMat = createGlassMaterial({ colorA: mintA, colorB: mintB, intensity: 2.3, opacity: 1 });
    const shardMat = createGlassMaterial({ colorA: 0x8fffe8, colorB: 0xffffff, intensity: 2.8, opacity: 1 });
    const ringMat = createEnergyMaterial({ colorA: mintA, colorB: mintB, intensity: 2.6, noiseScale: 2.8, scroll: 0.5 });
    const flashMat = createEnergyMaterial({ colorA: 0xa8ffe8, colorB: 0xffffff, intensity: 4.2, noiseScale: 3.0, scroll: 0.6 });
    const decalMat = createDecalMaterial({ colorA: mintA, colorB: mintB, intensity: 2.3, opacity: 0 });

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(DOME_RADIUS, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      domeMat,
    );
    group.add(dome);

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(DOME_RADIUS, 0.07, 6, 96), ringMat);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.08;
    group.add(baseRing);

    const timeRings = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4 + i * 0.55, 0.04, 5, 48), ringMat);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
      ring.rotation.y = i * 0.8;
      ring.position.y = 1.8 + i * 0.25;
      timeRings.add(ring);
    }
    group.add(timeRings);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), shardMat);
    crystal.position.y = 2.0;
    group.add(crystal);

    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.04;
    group.add(decal);

    const shardGeo = new THREE.OctahedronGeometry(0.26, 0);
    const shards: THREE.Mesh[] = [];
    const shardData: Array<{ angle: number; radius: number; y: number; size: number; spin: number }> = [];
    for (let i = 0; i < 28; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shards.push(shard);
      group.add(shard);
      shardData.push({
        angle: (i / 28) * Math.PI * 2 + i * 0.37,
        radius: 1.0 + ((i * 0.618) % 1) * 3.0,
        y: 0.45 + ((i * 0.37) % 1) * 3.4,
        size: 0.55 + ((i * 0.53) % 1) * 1.15,
        spin: 0.4 + ((i * 0.29) % 1) * 1.1,
      });
    }

    const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), flashMat);
    flash.position.y = 1.8;
    flash.visible = false;
    group.add(flash);

    const shock = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 96), ringMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 0.09;
    shock.visible = false;
    group.add(shock);

    const motes = makeParticles(ctx, 90, mintA, mintB, 0.35, 0.95, 3.0);
    group.add(motes.points);
    const light = addLight(group, 0x8fffe8, 0, 24);
    light.position.set(0, 2.0, 0);
    const materials = [domeMat, shardMat, ringMat, flashMat, decalMat];

    let impacted = false;

    return {
      group,
      update(time: number, _dt: number): void {
        for (const m of materials) setUniform(m, 'uTime', time);
        const windup = segment(time, 0, 0.65);
        const hold = segment(time, 0.65, SHATTER);
        const after = segment(time, SHATTER, DURATION);

        if (!impacted && time >= SHATTER) {
          impacted = true;
          ctx.impact(1.3);
        }

        const grow = Math.min(1.04, easeOutBack(segment(time, 0.05, 0.8)));
        const shatterPop = easeOutCubic(segment(time, SHATTER, SHATTER + 0.35));
        dome.visible = time >= 0.05 && time < SHATTER + 0.45;
        if (dome.visible) {
          dome.scale.setScalar(Math.max(0.01, grow * (1 + shatterPop * 0.16)));
          setUniform(domeMat, 'uOpacity', (0.65 + 0.25 * Math.sin(time * 3) ** 2) * (1 - easeOutCubic(segment(time, SHATTER, SHATTER + 0.4))));
        }
        baseRing.visible = dome.visible;
        baseRing.scale.setScalar(Math.max(0.01, grow * (1 + shatterPop * 0.3)));
        baseRing.rotation.z = time * 0.35;

        crystal.visible = time < SHATTER;
        if (crystal.visible) {
          crystal.scale.setScalar(Math.max(0.01, grow * (0.85 + 0.15 * Math.sin(time * 4))));
          crystal.rotation.set(time * 0.35, time * 0.5, time * 0.2);
        }

        timeRings.visible = time > 0.25 && time < SHATTER + 0.5;
        timeRings.rotation.y = time * 0.45;
        timeRings.children.forEach((ring, i) => {
          ring.rotation.z = time * (i % 2 === 0 ? 0.5 : -0.7);
          const scale = Math.max(0.01, grow * (1 - easeOutCubic(segment(time, SHATTER, SHATTER + 0.45)) * 0.4));
          ring.scale.setScalar(scale);
        });
        setUniform(ringMat, 'uDissolve', easeOutCubic(segment(time, SHATTER, SHATTER + 0.55)) * 1.2);

        decal.scale.setScalar(0.3 + grow * 5.0);
        setUniform(decalMat, 'uOpacity', time < SHATTER
          ? windup * (0.45 + 0.2 * Math.sin(time * 4) ** 2)
          : 0.85 * (1 - easeInCubic(after)));
        setUniform(decalMat, 'uIntensity', 2.3 + hold * 1.2);

        shards.forEach((shard, i) => {
          const data = shardData[i];
          const appear = Math.min(1, grow);
          if (time < SHATTER) {
            const angle = data.angle + time * 0.22 * data.spin;
            const radius = data.radius * (0.85 + 0.15 * appear) + Math.sin(time * 0.8 + i) * 0.15;
            shard.position.set(
              Math.cos(angle) * radius,
              data.y + Math.sin(time * 1.1 + i * 1.7) * 0.16,
              Math.sin(angle) * radius,
            );
            shard.rotation.set(time * 0.5 * data.spin + i, time * 0.4, time * 0.6);
            shard.scale.setScalar(Math.max(0.001, data.size * appear));
          } else {
            const burst = easeOutCubic(after);
            const angle = data.angle + SHATTER * 0.22 * data.spin + after * 0.8;
            const radius = data.radius + burst * (4.0 + data.size * 3.2);
            const arc = Math.sin(Math.min(1, after * 1.35) * Math.PI);
            shard.position.set(
              Math.cos(angle) * radius,
              Math.max(0.25, data.y + arc * (1.4 + data.size) - burst * 1.4),
              Math.sin(angle) * radius,
            );
            shard.rotation.set(time * 3 + i, time * 2.5, time * 2);
            shard.scale.setScalar(Math.max(0.001, data.size * (1 - easeOutCubic(after))));
          }
        });
        setUniform(shardMat, 'uOpacity', time < SHATTER ? 0.9 * Math.min(1, grow) : 1 - easeOutCubic(segment(after, 0.15, 1)));

        const flashP = segment(time, SHATTER, SHATTER + 0.5);
        flash.visible = time >= SHATTER && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.4 + easeOutExpo(flashP) * 4.6);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.2);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }

        const shockP = segment(time, SHATTER, SHATTER + 0.95);
        shock.visible = time >= SHATTER && shockP < 1;
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 10.8);
          shock.rotation.z = time * 0.28;
          setUniform(ringMat, 'uOpacity', (1 - shockP) * 1.1);
        }

        const count = motes.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = motes.seeds[i];
          const u = i / count;
          if (time < SHATTER) {
            const angle = seed + time * 0.18;
            const radius = (0.7 + u * 3.3) * (0.5 + grow * 0.5);
            const y = 0.35 + ((u * 3.6 + Math.sin(time * 0.7 + i) * 0.25) % 3.6) * grow;
            motes.positions[i * 3] = Math.cos(angle) * radius;
            motes.positions[i * 3 + 1] = y;
            motes.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 1.2;
            const dist = burst * (2.4 + u * 5.2);
            motes.positions[i * 3] = Math.cos(angle) * dist;
            motes.positions[i * 3 + 1] = 1.2 + Math.sin(angle * 2) * dist * 0.5 + after * 0.5;
            motes.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        motes.commit();
        setUniform(motes.material, 'uTime', time);
        setUniform(motes.material, 'uOpacity', time < SHATTER
          ? Math.min(1, windup * 2) * 0.85
          : 1 - easeOutCubic(segment(after, 0.4, 1)));

        light.intensity = time < SHATTER
          ? (10 + grow * 18) * (0.85 + 0.15 * Math.sin(time * 5))
          : 62 * Math.pow(1 - segment(time, SHATTER, SHATTER + 1.1), 2);
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
