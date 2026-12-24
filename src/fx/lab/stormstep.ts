import { easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { disposeGroup, setUniform } from './labCommon';
import { writeArcs } from './stormstepArcs';
import { buildStormstepStage } from './stormstepBuild';
import { DURATION, RELEASE_END, STRIKE_FRACTIONS, WINDUP_END, hitTimeFor } from './stormstepShared';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

export const stormstep: LabEffectDefinition = {
  id: 3,
  name: 'Stormstep',
  sigil: 'Zigzag',
  blurb: 'Become lightning and strike through up to five enemies',
  accent: '#7df9ff',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const {
      group, materials, ribbonMat, branchMat, orbShellMat, chargeRingMat,
      domeMat, shockMat, pillarMat, chargeDecalMat, crackMat, debrisMat, curve,
      startPoint, hitPositions, finalPos, charge, chargeRing, runner, ribbons,
      branches, flashes, rings, decals, flashMats, ringMats, decalMats,
      chargeDecal, cracks, dome, pillar, shock, shock2, debris, debrisData,
      chargeArcs, groundArcs, embers, haze, mainLight, groundLight,
    } = buildStormstepStage(ctx);
    const hitTimes = STRIKE_FRACTIONS.map(hitTimeFor);
    let prevTime = 0;

    return {
      group,
      update(time: number): void {
        for (const material of materials) setUniform(material, 'uTime', time);
        const windup = segment(time, 0, WINDUP_END);
        const releaseP = segment(time, WINDUP_END, RELEASE_END);
        const after = segment(time, RELEASE_END, DURATION);
        const progress = easeOutCubic(releaseP);

        hitTimes.forEach((hitTime, i) => {
          if (prevTime < hitTime && time >= hitTime) {
            const pos = hitPositions[i];
            ctx.impact(i === hitTimes.length - 1 ? 1.05 : 0.42, pos.x, pos.y, pos.z);
          }
        });
        if (time < RELEASE_END) ctx.rumble(0.04 + windup * 0.1 + releaseP * 0.12);

        const chargeGrow = Math.min(1.06, easeOutBack(segment(time, 0.05, WINDUP_END + 0.02)));
        charge.visible = time > 0.03 && time < WINDUP_END + 0.07;
        charge.scale.setScalar(Math.max(0.01, chargeGrow));
        charge.rotation.set(time * 3, time * 4, time * 2.5);
        chargeRing.rotation.z = time * 5;
        setUniform(chargeRingMat, 'uOpacity', 0.8 * windup * (1 - segment(time, WINDUP_END - 0.05, WINDUP_END + 0.05)));
        setUniform(orbShellMat, 'uOpacity', (0.35 + windup * 0.65) * (1 - segment(time, WINDUP_END - 0.05, WINDUP_END + 0.06)));
        setUniform(orbShellMat, 'uDissolve', easeOutCubic(segment(time, WINDUP_END, WINDUP_END + 0.12)) * 1.15);

        runner.visible = time >= WINDUP_END - 0.02 && time < RELEASE_END + 0.04;
        if (runner.visible) {
          const pos = curve.getPointAt(Math.max(0.001, Math.min(0.999, progress)));
          runner.position.copy(pos);
          runner.scale.setScalar((0.75 + progress * 0.5) * (1 + Math.sin(time * 46) * 0.16));
          runner.rotation.set(time * 8, time * 6, time * 5);
          mainLight.position.copy(pos);
          mainLight.intensity = lerp(24, 54, Math.sin(releaseP * Math.PI));
        } else if (time < WINDUP_END) {
          mainLight.position.copy(startPoint);
          mainLight.intensity = 8 + chargeGrow * 26;
        } else {
          mainLight.position.copy(finalPos);
          mainLight.intensity = 85 * Math.pow(1 - segment(time, RELEASE_END, RELEASE_END + 1.1), 2);
        }

        ribbons.forEach((ribbon) => {
          ribbon.visible = time >= WINDUP_END && time < RELEASE_END + 1.0;
        });
        setUniform(ribbonMat, 'uReveal', lerp(0.02, 1.08, progress));
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, RELEASE_END + 0.05, RELEASE_END + 0.85)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', 1 - easeOutCubic(segment(time, RELEASE_END + 0.1, RELEASE_END + 0.9)));

        branches.forEach((branch, i) => {
          const hp = segment(time, hitTimes[i], hitTimes[i] + 0.45);
          const active = time >= hitTimes[i] && hp < 1;
          branch.visible = active;
          if (!active) return;
          branch.scale.setScalar(0.35 + easeOutExpo(hp) * 1.35);
          branch.rotation.y = Math.sin(time * 30 + i) * 0.12;
        });
        setUniform(branchMat, 'uOpacity', 0.85 * (0.75 + 0.25 * Math.sin(time * 42)));

        const afterFade = 1 - easeOutCubic(segment(time, DURATION - 0.9, DURATION));
        hitTimes.forEach((hitTime, i) => {
          const hp = segment(time, hitTime, hitTime + 0.45);
          const active = time >= hitTime && hp < 1;
          flashes[i].visible = active;
          rings[i].visible = active;
          if (active) {
            const pop = easeOutExpo(hp);
            flashes[i].scale.setScalar(0.25 + pop * 2.6);
            flashes[i].rotation.set(time * 7 + i, time * 5, time * 6);
            setUniform(flashMats[i], 'uOpacity', (1 - hp) * 1.2);
            setUniform(flashMats[i], 'uDissolve', easeOutCubic(hp) * 1.1);
            rings[i].scale.setScalar(0.3 + easeOutCubic(hp) * 2.9);
            setUniform(ringMats[i], 'uOpacity', (1 - hp) * 1.05);
            setUniform(ringMats[i], 'uDissolve', easeOutCubic(hp) * 0.9);
          }
          decals[i].visible = time >= hitTime;
          if (decals[i].visible) {
            const dGrow = easeOutBack(segment(time, hitTime, hitTime + 0.35));
            decals[i].scale.setScalar(Math.max(0.01, dGrow * 2.2));
            setUniform(decalMats[i], 'uOpacity', easeOutCubic(hp) * 0.8 * afterFade);
          }
        });

        const chargeDecalGrow = easeOutCubic(segment(time, 0.05, 0.5));
        chargeDecal.visible = time < WINDUP_END + 0.4;
        if (chargeDecal.visible) {
          chargeDecal.scale.setScalar(Math.max(0.01, chargeDecalGrow * 2.6));
          setUniform(chargeDecalMat, 'uOpacity', chargeDecalGrow * 0.65 * (1 - segment(time, WINDUP_END, WINDUP_END + 0.35)));
        }

        cracks.visible = time >= RELEASE_END;
        if (cracks.visible) {
          cracks.scale.setScalar(Math.max(0.01, easeOutCubic(segment(time, RELEASE_END, RELEASE_END + 1.3)) * 10.5));
          cracks.rotation.z = time * 0.12;
          setUniform(crackMat, 'uOpacity', easeOutCubic(segment(time, RELEASE_END + 0.05, RELEASE_END + 0.4)) * afterFade * 0.9);
        }
        const domeP = segment(time, RELEASE_END, RELEASE_END + 0.9);
        dome.visible = time >= RELEASE_END && domeP < 1;
        if (dome.visible) {
          dome.scale.setScalar(0.4 + easeOutExpo(domeP) * 7.6);
          setUniform(domeMat, 'uOpacity', (1 - easeOutCubic(domeP)) * 0.9);
          setUniform(domeMat, 'uDissolve', easeOutCubic(domeP) * 1.2);
        }
        const pillarP = segment(time, RELEASE_END, RELEASE_END + 1.0);
        pillar.visible = time >= RELEASE_END && pillarP < 1;
        if (pillar.visible) {
          const height = Math.max(0.01, easeOutExpo(Math.min(1, pillarP * 1.7)) * (1 - easeInCubic(segment(pillarP, 0.5, 1)) * 0.6));
          pillar.scale.set(1 + pillarP * 0.4, height, 1 + pillarP * 0.4);
          pillar.position.y = 2.6 * height;
          pillar.rotation.y = time * 1.2;
          setUniform(pillarMat, 'uOpacity', 0.8 * (1 - easeOutCubic(segment(pillarP, 0.4, 1))));
          setUniform(pillarMat, 'uDissolve', easeOutCubic(segment(pillarP, 0.3, 1)) * 1.25);
        }
        const shockP = segment(time, RELEASE_END, RELEASE_END + 1.0);
        shock.visible = time >= RELEASE_END && shockP < 1;
        shock2.visible = time >= RELEASE_END + 0.04 && segment(time, RELEASE_END + 0.04, RELEASE_END + 1.1) < 1;
        setUniform(shockMat, 'uOpacity', shock.visible ? (1 - shockP) * 1.15 : 0);
        setUniform(shockMat, 'uDissolve', easeOutCubic(shockP) * 0.95);
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 13.0);
          shock.rotation.z = time * 0.22;
        }
        if (shock2.visible) {
          const p2 = segment(time, RELEASE_END + 0.04, RELEASE_END + 1.1);
          shock2.scale.setScalar(0.5 + easeOutCubic(p2) * 11.2);
          shock2.rotation.z = -time * 0.26;
        }

        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const launch = segment(time, RELEASE_END + data.delay, RELEASE_END + data.delay + 1.75);
          const show = time >= RELEASE_END + data.delay && launch < 1;
          chunk.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.2 + Math.sin(launch * Math.PI) * data.lift;
          chunk.position.set(finalPos.x + Math.cos(data.angle) * dist, Math.max(0.2, height), finalPos.z + Math.sin(data.angle) * dist);
          chunk.rotation.set(time * 4 + i, time * 2.8, time * 3.2);
          chunk.scale.setScalar(Math.max(0.01, data.size * (1 - easeInCubic(segment(launch, 0.78, 1)))));
        });
        setUniform(debrisMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.95, DURATION)) * 1.25);

        chargeArcs.lines.visible = time > 0.05 && time < WINDUP_END + 0.15;
        if (chargeArcs.lines.visible) {
          writeArcs(chargeArcs.data, 6, 4, time, 0.3, 1.75, 0.8, 0.4);
          chargeArcs.lines.geometry.getAttribute('position').needsUpdate = true;
          chargeArcs.material.opacity = (0.45 + windup * 0.5) * (1 - segment(time, WINDUP_END, WINDUP_END + 0.15));
        }
        groundArcs.lines.visible = time >= RELEASE_END && time < DURATION - 0.35;
        if (groundArcs.lines.visible) {
          writeArcs(groundArcs.data, 10, 4, time, 0.6, 4.4, 0.3, 2.1);
          groundArcs.lines.geometry.getAttribute('position').needsUpdate = true;
          groundArcs.material.opacity = (1 - segment(time, DURATION - 1.1, DURATION - 0.35)) * (0.65 + 0.25 * Math.sin(time * 38));
        }

        const count = embers.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = embers.seeds[i];
          const u = i / count;
          if (time < WINDUP_END) {
            const phase = (u + time * (0.35 + u * 0.3)) % 1;
            const inward = easeInCubic(phase);
            const angle = seed + time * 3.5;
            const radius = lerp(2.8, 0.25, inward) * (0.4 + windup * 0.6);
            embers.positions[i * 3] = startPoint.x + Math.cos(angle) * radius;
            embers.positions[i * 3 + 1] = startPoint.y + Math.sin(seed * 2 + time * 2) * 0.5 * (1 - inward) + (u - 0.5) * 0.8 * (1 - inward);
            embers.positions[i * 3 + 2] = startPoint.z + Math.sin(angle) * radius;
          } else if (time < RELEASE_END) {
            const t = Math.max(0.001, Math.min(0.999, progress - u * 0.18));
            const pos = curve.getPointAt(t);
            embers.positions[i * 3] = pos.x + Math.sin(seed + time * 22) * 0.35;
            embers.positions[i * 3 + 1] = pos.y + Math.cos(seed * 2 + time * 19) * 0.35;
            embers.positions[i * 3 + 2] = pos.z + Math.sin(seed * 1.4 + time * 17) * 0.35;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 1.2;
            const dist = burst * (2.0 + u * 6.0);
            const arc = Math.sin(Math.min(1, after * 1.6) * Math.PI);
            embers.positions[i * 3] = finalPos.x + Math.cos(angle) * dist;
            embers.positions[i * 3 + 1] = finalPos.y + arc * (0.6 + u * 2.2) + after * 0.3;
            embers.positions[i * 3 + 2] = finalPos.z + Math.sin(angle) * dist;
          }
        }
        embers.commit();
        setUniform(embers.material, 'uTime', time);
        setUniform(embers.material, 'uOpacity', time < WINDUP_END ? 0.2 + windup * 0.7 : time < RELEASE_END ? 0.95 : 1 - easeOutCubic(segment(after, 0.55, 1)));

        for (let i = 0; i < haze.seeds.length; i++) {
          const seed = haze.seeds[i];
          const u = i / haze.seeds.length;
          const angle = seed + after * 0.8;
          const radius = 0.8 + u * 2.4 + after * 2.0;
          haze.positions[i * 3] = finalPos.x + Math.cos(angle) * radius;
          haze.positions[i * 3 + 1] = 0.4 + after * (2.4 + u * 2.4);
          haze.positions[i * 3 + 2] = finalPos.z + Math.sin(angle) * radius;
        }
        haze.commit();
        setUniform(haze.material, 'uTime', time);
        setUniform(haze.material, 'uOpacity', easeOutCubic(segment(after, 0, 0.22)) * (1 - easeOutCubic(segment(after, 0.45, 0.98))) * 0.5);

        groundLight.intensity = time < RELEASE_END
          ? 0
          : 54 * easeOutCubic(segment(time, RELEASE_END, RELEASE_END + 0.28)) * (1 - easeInCubic(segment(time, DURATION - 1.0, DURATION))) * (0.85 + 0.15 * Math.sin(time * 12));
        prevTime = time;
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
