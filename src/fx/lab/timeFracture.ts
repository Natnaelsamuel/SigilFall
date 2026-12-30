import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, segment } from '../easing';
import { disposeGroup, setUniform } from './labCommon';
import { buildTimeFractureStage } from './timeFractureBuild';
import { DURATION, FREEZE_END, WINDUP_END } from './timeFractureShared';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

export const timeFracture: LabEffectDefinition = {
  id: 5,
  name: 'Time Fracture',
  sigil: 'V shape',
  blurb: 'A glass dome freezes everything inside for 3 s, then shatters all stored damage',
  accent: '#a8ffe8',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const {
      group, materials, domeMat, crystalMat, shardMat, temporalMat, crackMat, ringMat,
      ribbonMat, flashMat, burstMat, shockMat, debrisMat, dome, baseRing, temporalDecal,
      cracks, timeRings, hourglass, core, hourRing, spiral, shards, shardData, debris,
      debrisData, flash, burst, shock, shock2, embers, haze, coreLight, groundLight,
    } = buildTimeFractureStage(ctx);
    let impacted = false;

    return {
      group,
      update(time: number): void {
        if (time === 0) impacted = false;
        for (const material of materials) setUniform(material, 'uTime', time);
        const windup = segment(time, 0, WINDUP_END);
        const hold = segment(time, WINDUP_END, FREEZE_END);
        const after = segment(time, FREEZE_END, DURATION);

        if (!impacted && time >= FREEZE_END) {
          impacted = true;
          ctx.impact(1.85, 0, 1.8, 0);
        }
        if (time < FREEZE_END) {
          ctx.rumble(0.04 + windup * 0.08 + hold * 0.035 + Math.sin(time * 3) * 0.015);
        }

        const grow = Math.min(1.04, easeOutBack(segment(time, 0.05, 0.85)));
        const shatterPop = easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.35));
        dome.visible = time >= 0.05 && time < FREEZE_END + 0.45;
        if (dome.visible) {
          dome.scale.setScalar(Math.max(0.01, grow * (1 + shatterPop * 0.16)));
          setUniform(domeMat, 'uOpacity', (0.7 + 0.25 * Math.sin(time * 3) ** 2) * (1 - easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.4))));
          setUniform(domeMat, 'uDissolve', easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.45)) * 1.25);
        }
        baseRing.visible = dome.visible;
        baseRing.scale.setScalar(Math.max(0.01, grow * (1 + shatterPop * 0.3)));
        baseRing.rotation.z = time * 0.3;

        temporalDecal.scale.setScalar(Math.max(0.01, (0.25 + easeOutCubic(segment(time, 0.05, 0.95)) * 5.4) * (1 + easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.5)) * 0.5)));
        setUniform(temporalMat, 'uOpacity', time < FREEZE_END
          ? windup * (0.55 + 0.2 * Math.sin(time * 4) ** 2 + hold * 0.15)
          : 0.9 * (1 - easeInCubic(segment(time, DURATION - 0.9, DURATION))));
        setUniform(temporalMat, 'uIntensity', 2.2 + hold * 0.8);
        setUniform(temporalMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.8, DURATION)) * 1.2);

        setUniform(ringMat, 'uOpacity', time < FREEZE_END
          ? 0.35 + grow * 0.5 + 0.15 * Math.sin(time * 4) ** 2
          : 0.85 * (1 - easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.5))));
        setUniform(ringMat, 'uDissolve', easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.55)) * 1.2);

        timeRings.visible = time > 0.25 && time < FREEZE_END + 0.5;
        timeRings.rotation.y = time * 0.28;
        timeRings.children.forEach((ring, i) => {
          ring.rotation.z = time * (i % 2 === 0 ? 0.35 : -0.5);
          ring.scale.setScalar(Math.max(0.01, grow * (1 - easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.45)) * 0.4)));
        });

        hourglass.visible = time > 0.15 && time < FREEZE_END + 0.05;
        if (hourglass.visible) {
          hourglass.scale.setScalar(Math.max(0.01, grow * (0.9 + 0.1 * Math.sin(time * 2.5))));
          hourglass.position.y = 2.2 + Math.sin(time * 1.4) * 0.1 * (1 - hold * 0.5);
          hourglass.rotation.y = time * (0.4 + hold * 0.25);
          hourRing.rotation.z = time * 0.9;
          core.scale.setScalar(1 + Math.sin(time * 5) * 0.12);
          setUniform(crystalMat, 'uOpacity', 0.9 * Math.min(1, grow));
          setUniform(crystalMat, 'uDissolve', easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.25)) * 1.25);
        }

        spiral.visible = time > 0.2 && time < FREEZE_END + 0.35;
        spiral.rotation.y = time * 0.35;
        spiral.scale.setScalar(Math.max(0.01, grow * (1 - easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.4)) * 0.5)));
        setUniform(ribbonMat, 'uReveal', Math.min(1.06, easeOutCubic(segment(time, 0.15, 1.0)) * 1.06));
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.5)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', (0.35 + hold * 0.25) * (1 - easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.5))));

        cracks.visible = time >= FREEZE_END;
        if (cracks.visible) {
          cracks.scale.setScalar(Math.max(0.01, easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 1.4)) * 10.5));
          cracks.rotation.z = time * 0.1;
          setUniform(crackMat, 'uOpacity', easeOutCubic(segment(time, FREEZE_END + 0.05, FREEZE_END + 0.4)) * (1 - easeInCubic(segment(time, DURATION - 0.9, DURATION))) * 0.9);
        }

        const flashP = segment(time, FREEZE_END, FREEZE_END + 0.55);
        flash.visible = time >= FREEZE_END && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 5.4);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.25);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }
        const burstP = segment(time, FREEZE_END, FREEZE_END + 0.85);
        burst.visible = time >= FREEZE_END && burstP < 1;
        if (burst.visible) {
          burst.scale.setScalar(0.4 + easeOutExpo(burstP) * 7.2);
          setUniform(burstMat, 'uOpacity', (1 - easeOutCubic(burstP)) * 0.9);
          setUniform(burstMat, 'uDissolve', easeOutCubic(burstP) * 1.2);
        }
        const shockP = segment(time, FREEZE_END, FREEZE_END + 1.05);
        shock.visible = time >= FREEZE_END && shockP < 1;
        shock2.visible = time >= FREEZE_END + 0.04 && segment(time, FREEZE_END + 0.04, FREEZE_END + 1.15) < 1;
        setUniform(shockMat, 'uOpacity', shock.visible ? (1 - shockP) * 1.15 : 0);
        setUniform(shockMat, 'uDissolve', easeOutCubic(shockP) * 0.95);
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 12.8);
          shock.rotation.z = time * 0.2;
        }
        if (shock2.visible) {
          const p2 = segment(time, FREEZE_END + 0.04, FREEZE_END + 1.15);
          shock2.scale.setScalar(0.5 + easeOutCubic(p2) * 11.2);
          shock2.rotation.z = -time * 0.24;
        }

        shards.forEach((shard, i) => {
          const data = shardData[i];
          const appear = Math.min(1, grow);
          if (time < FREEZE_END) {
            const angle = data.angle + time * 0.22 * data.spin;
            const radius = data.radius * (0.85 + 0.15 * appear) + Math.sin(time * 0.8 + i) * 0.15;
            shard.position.set(Math.cos(angle) * radius, data.y + Math.sin(time * 1.1 + i * 1.7) * 0.16, Math.sin(angle) * radius);
            shard.rotation.set(time * 0.5 * data.spin + i, time * 0.4, time * 0.6);
            shard.scale.setScalar(Math.max(0.001, data.size * appear));
          } else {
            const burstP = easeOutCubic(after);
            const angle = data.angle + FREEZE_END * 0.22 * data.spin + after * 0.8;
            const radius = data.radius + burstP * (4.2 + data.size * 3.4);
            const arc = Math.sin(Math.min(1, after * 1.35) * Math.PI);
            shard.position.set(Math.cos(angle) * radius, Math.max(0.25, data.y + arc * (1.4 + data.size) - burstP * 1.5), Math.sin(angle) * radius);
            shard.rotation.set(time * 3 + i, time * 2.5, time * 2);
            shard.scale.setScalar(Math.max(0.001, data.size * (1 - easeOutCubic(after))));
          }
        });
        setUniform(shardMat, 'uOpacity', time < FREEZE_END ? 0.85 * Math.min(1, grow) : 1 - easeOutCubic(segment(after, 0.1, 0.95)));
        setUniform(shardMat, 'uDissolve', easeOutCubic(segment(after, 0.2, 1)) * 1.2);

        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const launch = segment(time, FREEZE_END + data.delay, FREEZE_END + data.delay + 1.6);
          const show = time >= FREEZE_END + data.delay && launch < 1;
          chunk.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.2 + Math.sin(launch * Math.PI) * data.lift;
          chunk.position.set(Math.cos(data.angle) * dist, Math.max(0.2, height), Math.sin(data.angle) * dist);
          chunk.rotation.set(time * 3.4 + i, time * 2.7, time * 3.1);
          chunk.scale.setScalar(Math.max(0.01, data.size * (1 - easeInCubic(segment(launch, 0.78, 1)))));
        });
        setUniform(debrisMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.9, DURATION)) * 1.25);

        const count = embers.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = embers.seeds[i];
          const u = i / count;
          if (time < FREEZE_END) {
            const angle = seed + time * (0.1 + u * 0.12);
            const radius = (0.6 + u * 3.5) * (0.5 + grow * 0.5);
            embers.positions[i * 3] = Math.cos(angle) * radius;
            embers.positions[i * 3 + 1] = 0.3 + ((u * 3.9 + Math.sin(time * 0.6 + seed) * 0.25 + 4) % 4.0) * grow;
            embers.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else {
            const burstP = easeOutCubic(after);
            const angle = seed + after * 1.1;
            const dist = burstP * (2.4 + u * 5.6);
            const arc = Math.sin(Math.min(1, after * 1.55) * Math.PI);
            embers.positions[i * 3] = Math.cos(angle) * dist;
            embers.positions[i * 3 + 1] = 1.2 + Math.sin(angle * 2) * dist * 0.45 + arc * (0.5 + u * 1.8) + after * 0.4;
            embers.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        embers.commit();
        setUniform(embers.material, 'uTime', time);
        setUniform(embers.material, 'uOpacity', time < FREEZE_END ? Math.min(1, windup * 2) * 0.8 : 1 - easeOutCubic(segment(after, 0.4, 1)));

        for (let i = 0; i < haze.seeds.length; i++) {
          const seed = haze.seeds[i];
          const u = i / haze.seeds.length;
          const angle = seed + after * 0.7;
          const radius = 1.0 + u * 3.0 + after * 2.2;
          haze.positions[i * 3] = Math.cos(angle) * radius;
          haze.positions[i * 3 + 1] = 0.4 + after * (2.4 + u * 2.4);
          haze.positions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        haze.commit();
        setUniform(haze.material, 'uTime', time);
        setUniform(haze.material, 'uOpacity', easeOutCubic(segment(after, 0, 0.22)) * (1 - easeOutCubic(segment(after, 0.45, 0.98))) * 0.5);

        coreLight.intensity = time < FREEZE_END
          ? (10 + grow * 16 + hold * 6) * (0.85 + 0.15 * Math.sin(time * 5))
          : 65 * Math.pow(1 - segment(time, FREEZE_END, FREEZE_END + 1.1), 2);
        groundLight.intensity = time < FREEZE_END
          ? 0
          : 48 * easeOutCubic(segment(time, FREEZE_END, FREEZE_END + 0.28)) * (1 - easeInCubic(segment(time, DURATION - 0.9, DURATION))) * (0.85 + 0.15 * Math.sin(time * 11));
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
