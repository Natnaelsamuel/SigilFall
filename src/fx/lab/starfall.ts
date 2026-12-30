import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { disposeGroup, setUniform } from './labCommon';
import { buildStarfallStage } from './starfallBuild';
import { DURATION, END_Y, IMPACT, START_Y, WINDUP_END } from './starfallShared';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

export const starfall: LabEffectDefinition = {
  id: 1,
  name: 'Starfall',
  sigil: 'Triangle',
  blurb: 'A burning rock falls after 1 s and leaves a lava crater',
  accent: '#ff9a4a',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const {
      group, materials, moltenMat, moonletMat, debrisMat, portalMat, rimMat, shellMat,
      trailMat, ringMat, flashMat, domeMat, plumeMat, reticleMat, warningMat, lavaMat,
      crackMat, portal, portalA, portalB, portalRim, warning, reticle, meteor, shell,
      moonlets, trailGroup, flash, dome, plume, shock, shock2, crater, cracks, debris,
      debrisData, embers, smoke, skyLight, groundLight,
    } = buildStarfallStage(ctx);

    let impacted = false;

    return {
      group,
      update(time: number): void {
        if (time === 0) impacted = false;
        for (const material of materials) setUniform(material, 'uTime', time);
        const windup = segment(time, 0, WINDUP_END);
        const fall = segment(time, WINDUP_END, IMPACT);
        const after = segment(time, IMPACT, DURATION);

        if (!impacted && time >= IMPACT) {
          impacted = true;
          ctx.impact(1.75, 0, 1.3, 0);
        }
        if (time < IMPACT) ctx.rumble(0.05 + windup * 0.1 + fall * 0.22);

        const portalGrow = Math.min(1.06, easeOutBack(segment(time, 0, 0.9)));
        const portalFade = 1 - easeOutCubic(segment(time, IMPACT - 0.12, IMPACT + 0.14));
        portal.visible = time < IMPACT + 0.15;
        portal.rotation.y = time * 0.65;
        portalA.scale.setScalar(Math.max(0.01, portalGrow * (1 - fall * 0.2) * 4.2));
        portalB.scale.setScalar(Math.max(0.01, portalGrow * 2.9));
        portalRim.scale.setScalar(Math.max(0.01, portalGrow * (1 - fall * 0.3)));
        portalRim.rotation.z = time * 0.9;
        setUniform(portalMat, 'uOpacity', portalFade * (0.3 + windup * 0.7));
        setUniform(portalMat, 'uIntensity', 2.8 + fall * 1.5);
        setUniform(rimMat, 'uOpacity', portalFade * (0.3 + windup * 0.65));
        setUniform(rimMat, 'uDissolve', easeOutCubic(1 - portalFade) * 1.2);

        const warnFade = 1 - easeOutCubic(segment(time, IMPACT - 0.05, IMPACT + 0.18));
        warning.visible = time < IMPACT + 0.2;
        if (warning.visible) {
          const grow = easeOutCubic(segment(time, 0.05, 0.9));
          warning.scale.setScalar(Math.max(0.01, grow * 5.2));
          setUniform(warningMat, 'uOpacity', grow * (0.35 + 0.25 * Math.sin(time * 8) ** 2 + fall * 0.35) * warnFade);
        }
        reticle.visible = time < IMPACT + 0.05;
        if (reticle.visible) {
          const grow = Math.min(1.04, easeOutBack(segment(time, 0.05, 0.9)));
          reticle.scale.setScalar(Math.max(0.01, grow * (1 + fall * 0.08)));
          reticle.rotation.y = time * 0.7;
          setUniform(reticleMat, 'uOpacity', (0.3 + windup * 0.55 + fall * 0.2) * warnFade);
          setUniform(reticleMat, 'uDissolve', easeOutCubic(segment(time, IMPACT - 0.1, IMPACT + 0.05)) * 1.2);
        }

        const materialize = easeOutBack(segment(time, 0.12, 0.95));
        const meteorY = time < WINDUP_END ? START_Y + Math.sin(time * 2.4) * 0.15 * (1 - fall) : lerp(START_Y, END_Y, easeInCubic(fall));
        const meteorScale = time < WINDUP_END ? 0.08 + materialize * 0.92 : 1 + fall * 0.18;
        meteor.visible = time < IMPACT + 0.04;
        meteor.position.set(Math.sin(time * 1.6) * 0.35 * fall, meteorY, Math.cos(time * 1.3) * 0.28 * fall);
        meteor.scale.setScalar(Math.max(0.01, meteorScale));
        meteor.rotation.set(time * 2.6 + fall * 3.5, time * 2.1 + fall * 2.5, time * 1.2 + fall * 1.8);
        moonlets.forEach((moonlet, i) => {
          const angle = time * (2.4 + i * 0.7) + i * 2.1;
          const radius = 1.75 + Math.sin(time * 3 + i) * 0.18;
          moonlet.position.set(Math.cos(angle) * radius, Math.sin(angle * 1.3) * 0.5, Math.sin(angle) * radius);
          moonlet.rotation.set(time * 3 + i, time * 2, time * 2.4);
        });
        shell.scale.setScalar(1 + Math.sin(time * 18) * 0.05);
        const meteorDissolve = time > IMPACT ? easeOutCubic(segment(time, IMPACT, IMPACT + 0.9)) * 1.3 : 0;
        setUniform(moltenMat, 'uDissolve', meteorDissolve);
        setUniform(moonletMat, 'uDissolve', meteorDissolve);
        setUniform(shellMat, 'uDissolve', meteorDissolve);
        setUniform(shellMat, 'uOpacity', time < IMPACT ? 0.55 + windup * 0.25 : 0.8 * (1 - easeOutCubic(segment(time, IMPACT, IMPACT + 0.5))));

        const trailShow = time >= WINDUP_END && time < IMPACT + 1.15;
        trailGroup.visible = trailShow;
        if (trailShow) {
          setUniform(trailMat, 'uReveal', lerp(0.02, 1.08, easeInCubic(fall)));
          setUniform(trailMat, 'uDissolve', time > IMPACT ? easeOutCubic(segment(time, IMPACT + 0.1, IMPACT + 1.05)) * 1.3 : 0);
          setUniform(trailMat, 'uOpacity', 0.8 * (time > IMPACT ? 1 - easeOutCubic(segment(time, IMPACT + 0.05, IMPACT + 1.05)) : 0.5 + fall * 0.5));
        }

        const flashP = segment(time, IMPACT, IMPACT + 0.55);
        flash.visible = time >= IMPACT && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 5.0);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.25);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }
        const domeP = segment(time, IMPACT, IMPACT + 0.85);
        dome.visible = time >= IMPACT && domeP < 1;
        if (dome.visible) {
          dome.scale.setScalar(0.4 + easeOutExpo(domeP) * 6.4);
          setUniform(domeMat, 'uOpacity', (1 - easeOutCubic(domeP)) * 0.95);
          setUniform(domeMat, 'uDissolve', easeOutCubic(domeP) * 1.2);
        }
        const plumeP = segment(time, IMPACT, IMPACT + 1.4);
        plume.visible = time >= IMPACT && plumeP < 1;
        if (plume.visible) {
          const height = Math.max(0.01, easeOutExpo(Math.min(1, plumeP * 1.6)) * (1 - easeInCubic(segment(plumeP, 0.55, 1)) * 0.55));
          plume.scale.set(1 + plumeP * 0.45, height, 1 + plumeP * 0.45);
          plume.position.y = 2.6 * height;
          plume.rotation.y = time * 0.9;
          setUniform(plumeMat, 'uOpacity', 0.78 * (1 - easeOutCubic(segment(plumeP, 0.4, 1))));
          setUniform(plumeMat, 'uDissolve', easeOutCubic(segment(plumeP, 0.3, 1)) * 1.25);
        }

        const shockP = segment(time, IMPACT, IMPACT + 1.0);
        shock.visible = time >= IMPACT && shockP < 1;
        shock2.visible = time >= IMPACT + 0.04 && segment(time, IMPACT + 0.04, IMPACT + 1.1) < 1;
        setUniform(ringMat, 'uOpacity', shock.visible ? (1 - shockP) * 1.15 : 0);
        setUniform(ringMat, 'uDissolve', easeOutCubic(shockP) * 0.95);
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 12.5);
          shock.rotation.z = time * 0.2;
        }
        if (shock2.visible) {
          const p2 = segment(time, IMPACT + 0.04, IMPACT + 1.1);
          shock2.scale.setScalar(0.5 + easeOutCubic(p2) * 10.8);
          shock2.rotation.z = -time * 0.24;
        }

        crater.visible = time >= IMPACT;
        if (crater.visible) {
          crater.scale.setScalar(Math.max(0.01, easeOutBack(segment(time, IMPACT, IMPACT + 0.65)) * 5.6));
          const fade = 1 - easeInCubic(segment(time, DURATION - 1.15, DURATION));
          setUniform(lavaMat, 'uOpacity', easeOutCubic(segment(time, IMPACT, IMPACT + 0.2)) * fade * (0.9 + 0.1 * Math.sin(time * 3)));
          setUniform(lavaMat, 'uIntensity', 1.9 + 0.35 * Math.sin(time * 2.6) ** 2);
        }
        cracks.visible = time >= IMPACT;
        if (cracks.visible) {
          cracks.scale.setScalar(Math.max(0.01, easeOutCubic(segment(time, IMPACT, IMPACT + 1.5)) * 9.8));
          cracks.rotation.z = time * 0.09;
          setUniform(crackMat, 'uOpacity', easeOutCubic(segment(time, IMPACT + 0.05, IMPACT + 0.5)) * (1 - easeInCubic(segment(time, DURATION - 1.25, DURATION))) * 0.9);
        }

        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const launch = segment(time, IMPACT + data.delay, IMPACT + data.delay + 1.75);
          const show = time >= IMPACT + data.delay && launch < 1;
          chunk.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.2 + Math.sin(launch * Math.PI) * data.lift;
          chunk.position.set(Math.cos(data.angle) * dist, Math.max(0.2, height), Math.sin(data.angle) * dist);
          chunk.rotation.set(time * 4 + i, time * 2.7, time * 3.3 + i);
          const shrink = 1 - easeInCubic(segment(launch, 0.78, 1));
          chunk.scale.setScalar(Math.max(0.01, data.size * shrink));
        });
        setUniform(debrisMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 1.0, DURATION)) * 1.25);

        const emberCount = embers.seeds.length;
        for (let i = 0; i < emberCount; i++) {
          const seed = embers.seeds[i];
          const u = i / emberCount;
          if (time < WINDUP_END) {
            const phase = (u + time * (0.22 + u * 0.26)) % 1;
            const inward = easeInCubic(phase);
            const angle = seed + time * (0.9 + u * 1.2) + phase * 2.5;
            const radius = lerp(5.0, 0.7, inward) * (0.45 + windup * 0.55);
            embers.positions[i * 3] = Math.cos(angle) * radius;
            embers.positions[i * 3 + 1] = 0.2 + inward * (START_Y - 0.8);
            embers.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else if (time < IMPACT) {
            const trailRadius = 0.3 + u * 1.5;
            const angle = seed + time * 14;
            embers.positions[i * 3] = meteor.position.x + Math.cos(angle) * trailRadius;
            embers.positions[i * 3 + 1] = meteorY + u * 4.8 + Math.sin(angle * 2) * 0.25;
            embers.positions[i * 3 + 2] = meteor.position.z + Math.sin(angle) * trailRadius;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * (0.6 + u);
            const dist = burst * (2.2 + u * 7.0);
            const arc = Math.sin(Math.min(1, after * 1.6) * Math.PI);
            embers.positions[i * 3] = Math.cos(angle) * dist;
            embers.positions[i * 3 + 1] = 0.2 + arc * (0.8 + u * 2.8) + after * 0.6;
            embers.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        embers.commit();
        setUniform(embers.material, 'uTime', time);
        setUniform(embers.material, 'uOpacity', time < IMPACT ? 0.25 + windup * 0.75 : 1 - easeOutCubic(segment(after, 0.6, 1)));

        for (let i = 0; i < smoke.seeds.length; i++) {
          const seed = smoke.seeds[i];
          const u = i / smoke.seeds.length;
          const angle = seed + after * 0.8;
          const radius = 0.4 + u * 2.4 + after * 1.1;
          smoke.positions[i * 3] = Math.cos(angle) * radius;
          smoke.positions[i * 3 + 1] = 0.3 + after * (3.0 + u * 3.4);
          smoke.positions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        smoke.commit();
        setUniform(smoke.material, 'uTime', time);
        setUniform(smoke.material, 'uOpacity', easeOutCubic(segment(after, 0, 0.22)) * (1 - easeOutCubic(segment(after, 0.5, 0.98))) * 0.55);

        skyLight.position.set(meteor.position.x, time < IMPACT ? meteorY : 1.8, meteor.position.z);
        skyLight.intensity = time < IMPACT
          ? lerp(6, 62, easeOutCubic(time < WINDUP_END ? windup : fall))
          : 78 * Math.pow(1 - segment(time, IMPACT, IMPACT + 1.25), 2);
        groundLight.intensity = time < IMPACT
          ? 0
          : 46 * easeOutCubic(segment(time, IMPACT, IMPACT + 0.3)) * (1 - easeInCubic(segment(time, DURATION - 1.2, DURATION))) * (0.88 + 0.12 * Math.sin(time * 11));
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
