import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { disposeGroup, setUniform } from './labCommon';
import { buildSingularityStage } from './singularityBuild';
import { CENTER_Y, DURATION, PULL_END, WINDUP_END } from './singularityShared';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

export const singularity: LabEffectDefinition = {
  id: 2,
  name: 'Singularity',
  sigil: 'Circle',
  blurb: 'A black hole drags in enemies, shots and rubble for 3 s, then bursts',
  accent: '#b07cff',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const {
      group, materials, horizonMat, accretionMat, gravityMat, lensMat, photonMat,
      ribbonMat, flashMat, domeMat, shockMat, crackMat, rubbleMat, debrisMat, core,
      lens, photonA, photonB, diskA, diskB, vortex, gravityDecal, cracks, flash,
      dome, shock, shock2, pullRubble, pullData, burstDebris, debrisData, embers,
      haze, coreLight, groundLight,
    } = buildSingularityStage(ctx);

    let impacted = false;

    return {
      group,
      update(time: number): void {
        if (time === 0) impacted = false;
        for (const material of materials) setUniform(material, 'uTime', time);
        const windup = segment(time, 0, WINDUP_END);
        const pull = segment(time, WINDUP_END, PULL_END);
        const after = segment(time, PULL_END, DURATION);

        if (!impacted && time >= PULL_END) {
          impacted = true;
          ctx.impact(1.85, 0, CENTER_Y, 0);
        }
        if (time < PULL_END) {
          ctx.rumble(0.04 + windup * 0.08 + pull * 0.13 + Math.sin(time * 9) * 0.02 * (0.25 + pull));
        }

        const preBurst = time < PULL_END;
        const wind = Math.min(1.06, easeOutBack(segment(time, 0.05, 0.85)));
        const shrivel = easeInCubic(segment(time, PULL_END - 0.14, PULL_END));
        const collapse = preBurst ? 1 - shrivel * 0.9 : 0;

        core.visible = time > 0.03 && time < PULL_END + 0.05;
        lens.visible = core.visible;
        photonA.visible = core.visible;
        photonB.visible = core.visible;
        core.scale.setScalar(Math.max(0.01, wind * (0.82 + pull * 0.3) * collapse));
        lens.scale.setScalar(Math.max(0.01, wind * (0.9 + pull * 0.3) * collapse));
        lens.rotation.set(time * 0.3, time * 0.5, time * 0.2);
        photonA.scale.setScalar(Math.max(0.01, wind * (0.95 + pull * 0.18) * (1 - shrivel * 0.7)));
        photonB.scale.setScalar(Math.max(0.01, wind * (1.0 + pull * 0.22) * (1 - shrivel * 0.7)));
        photonA.rotation.z = time * 1.2;
        photonB.rotation.z = -time * 0.8;
        setUniform(horizonMat, 'uIntensity', 2.2 + pull * 1.4 + 0.3 * Math.sin(time * 8));
        setUniform(photonMat, 'uOpacity', 0.55 + pull * 0.4);
        setUniform(lensMat, 'uOpacity', 0.45 + pull * 0.45);

        const diskGrow = easeOutCubic(segment(time, 0.1, 0.95));
        const diskScale = Math.max(0.01, wind * (1 + pull * 0.35) * (1 - shrivel * 0.9));
        diskA.visible = time > 0.08 && time < PULL_END + 0.05;
        diskB.visible = diskA.visible;
        diskA.scale.setScalar(3.4 * diskScale);
        diskB.scale.setScalar(2.7 * diskScale);
        diskA.rotation.set(-Math.PI / 2 + 0.2, 0, time * (0.8 + pull * 4.2));
        diskB.rotation.set(-Math.PI / 2 - 0.42, 0, -time * (1.0 + pull * 5.2));
        setUniform(accretionMat, 'uOpacity', diskGrow * (0.55 + windup * 0.35) * (1 - shrivel * 0.7));
        setUniform(accretionMat, 'uIntensity', 2.3 + pull * 1.5 + 0.25 * Math.sin(time * 7));

        vortex.visible = time > 0.12 && time < PULL_END + 0.25;
        vortex.rotation.y = time * (0.8 + pull * 3.0) + pull * pull * 1.5;
        vortex.scale.setScalar(Math.max(0.01, wind * (0.85 + pull * 0.2) * (1 - shrivel * 0.5)));
        setUniform(ribbonMat, 'uReveal', Math.min(1.06, easeOutCubic(segment(time, 0.1, 1.0)) * 1.06));
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, PULL_END - 0.05, PULL_END + 0.4)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', (0.5 + windup * 0.3) * (time > PULL_END ? 1 - easeOutCubic(segment(time, PULL_END, PULL_END + 0.45)) : 1));

        const decalGrow = easeOutCubic(segment(time, 0.05, 1.0));
        const decalFade = time < PULL_END ? 1 : 1 - easeInCubic(segment(time, DURATION - 1.0, DURATION));
        const decalPulse = 0.55 + 0.2 * Math.sin(time * 6) ** 2 + pull * 0.2;
        gravityDecal.scale.setScalar(Math.max(0.01, (0.25 + decalGrow * 5.4) * (1 + easeOutCubic(segment(time, PULL_END, PULL_END + 0.6)) * 0.9)));
        setUniform(gravityMat, 'uOpacity', (time < PULL_END ? decalGrow * decalPulse : (0.85 + 0.15 * Math.sin(time * 9))) * decalFade);
        setUniform(gravityMat, 'uIntensity', 1.7 + pull * 1.3);
        setUniform(gravityMat, 'uCharge', pull);

        cracks.visible = time >= PULL_END;
        if (cracks.visible) {
          cracks.scale.setScalar(Math.max(0.01, easeOutCubic(segment(time, PULL_END, PULL_END + 1.4)) * 11.5));
          cracks.rotation.z = time * 0.16;
          setUniform(crackMat, 'uOpacity', easeOutCubic(segment(time, PULL_END + 0.05, PULL_END + 0.45)) * (1 - easeInCubic(segment(time, DURATION - 1.0, DURATION))) * 0.9);
        }

        const flashP = segment(time, PULL_END, PULL_END + 0.58);
        flash.visible = time >= PULL_END && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 5.8);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.25);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }
        const domeP = segment(time, PULL_END, PULL_END + 0.9);
        dome.visible = time >= PULL_END && domeP < 1;
        if (dome.visible) {
          dome.scale.setScalar(0.4 + easeOutExpo(domeP) * 7.4);
          setUniform(domeMat, 'uOpacity', (1 - easeOutCubic(domeP)) * 0.9);
          setUniform(domeMat, 'uDissolve', easeOutCubic(domeP) * 1.2);
        }
        const shockP = segment(time, PULL_END, PULL_END + 1.05);
        shock.visible = time >= PULL_END && shockP < 1;
        shock2.visible = time >= PULL_END + 0.05 && segment(time, PULL_END + 0.05, PULL_END + 1.15) < 1;
        setUniform(shockMat, 'uOpacity', shock.visible ? (1 - shockP) * 1.15 : 0);
        setUniform(shockMat, 'uDissolve', easeOutCubic(shockP) * 0.95);
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 13.5);
          shock.rotation.z = time * 0.22;
        }
        if (shock2.visible) {
          const p2 = segment(time, PULL_END + 0.05, PULL_END + 1.15);
          shock2.scale.setScalar(0.5 + easeOutCubic(p2) * 11.6);
          shock2.rotation.z = -time * 0.26;
        }

        pullRubble.forEach((chunk, i) => {
          const data = pullData[i];
          const q = segment(time, data.start, PULL_END - 0.02);
          const show = time >= data.start && q < 1 && time < PULL_END;
          chunk.visible = show;
          if (!show) return;
          const inward = easeInCubic(q);
          const radius = lerp(data.radius, 0.42, inward);
          const angle = data.angle + q * q * 8.5;
          const y = lerp(data.startY, CENTER_Y, inward) + Math.sin(q * Math.PI) * data.lift * 0.55;
          chunk.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          chunk.rotation.set(time * 4 + i, time * 3.1, time * 2.6 + data.spin);
          chunk.scale.setScalar(Math.max(0.01, data.size * (1 - easeInCubic(segment(q, 0.72, 1)))));
        });
        setUniform(rubbleMat, 'uDissolve', easeOutCubic(segment(time, PULL_END - 0.12, PULL_END + 0.12)) * 1.2);

        burstDebris.forEach((chunk, i) => {
          const data = debrisData[i];
          const launch = segment(time, PULL_END + data.delay, PULL_END + data.delay + 1.9);
          const show = time >= PULL_END + data.delay && launch < 1;
          chunk.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.2 + Math.sin(launch * Math.PI) * data.lift;
          chunk.position.set(Math.cos(data.angle) * dist, Math.max(0.2, height), Math.sin(data.angle) * dist);
          chunk.rotation.set(time * 3.6 + i, time * 2.8, time * 3.0);
          chunk.scale.setScalar(Math.max(0.01, data.size * (1 - easeInCubic(segment(launch, 0.78, 1)))));
        });
        setUniform(debrisMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.95, DURATION)) * 1.25);

        const count = embers.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = embers.seeds[i];
          const u = i / count;
          if (time < PULL_END) {
            const phase = (u + time * (0.16 + u * 0.16)) % 1;
            const inward = easeInCubic(phase);
            const angle = seed + time * (1.4 + u * 2.2) + phase * 4.5;
            const radius = lerp(6.6, 0.32, inward) * (0.5 + windup * 0.5);
            const swirlY = Math.sin(seed * 1.7 + time * 1.6) * (2.2 * (1 - inward) + 0.25);
            embers.positions[i * 3] = Math.cos(angle) * radius;
            embers.positions[i * 3 + 1] = CENTER_Y + swirlY + (u - 0.5) * pull * 1.4;
            embers.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 1.3;
            const dist = burst * (2.4 + u * 7.2);
            const arc = Math.sin(Math.min(1, after * 1.55) * Math.PI);
            embers.positions[i * 3] = Math.cos(angle) * dist;
            embers.positions[i * 3 + 1] = CENTER_Y + Math.sin(angle * 2) * dist * 0.4 + arc * (0.5 + u * 2.0) + after * 0.3;
            embers.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        embers.commit();
        setUniform(embers.material, 'uTime', time);
        setUniform(embers.material, 'uOpacity', time < PULL_END ? 0.35 + windup * 0.65 : 1 - easeOutCubic(segment(after, 0.58, 1)));

        for (let i = 0; i < haze.seeds.length; i++) {
          const seed = haze.seeds[i];
          const u = i / haze.seeds.length;
          const angle = seed + after * 0.7;
          const radius = 0.8 + u * 2.8 + after * 2.2;
          haze.positions[i * 3] = Math.cos(angle) * radius;
          haze.positions[i * 3 + 1] = 0.4 + after * (2.6 + u * 2.6);
          haze.positions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        haze.commit();
        setUniform(haze.material, 'uTime', time);
        setUniform(haze.material, 'uOpacity', easeOutCubic(segment(after, 0, 0.22)) * (1 - easeOutCubic(segment(after, 0.45, 0.98))) * 0.5);

        coreLight.intensity = time < PULL_END
          ? lerp(4, 42, easeOutCubic(Math.max(windup * 0.6, pull))) * (0.84 + 0.16 * Math.sin(time * 11))
          : 82 * Math.pow(1 - segment(time, PULL_END, PULL_END + 1.2), 2);
        groundLight.intensity = time < PULL_END
          ? (10 + pull * 22) * (0.85 + 0.15 * Math.sin(time * 9))
          : 52 * easeOutCubic(segment(time, PULL_END, PULL_END + 0.28)) * (1 - easeInCubic(segment(time, DURATION - 1.0, DURATION))) * (0.85 + 0.15 * Math.sin(time * 12));
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
