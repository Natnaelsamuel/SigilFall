import { easeInCubic, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { disposeGroup, setUniform } from './labCommon';
import { buildSkybreakStage } from './skybreakBuild';
import { DURATION, LIFT_START, PEAK, SLAM_END } from './skybreakShared';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';

export const skybreak: LabEffectDefinition = {
  id: 6,
  name: 'Skybreak',
  sigil: 'Spiral',
  blurb: 'A cyclone lifts enemies high, then slams them down',
  accent: '#8fb8ff',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const {
      group, materials, funnelMat, funnelCoreMat, ribbonMat, ringMat, flashMat,
      domeMat, shockMat, decalMat, crackMat, debrisMat, funnel, funnelCore, spiral,
      windRings, decal, cracks, debris, debrisData, flash, dome, shock, shock2,
      embers, haze, funnelLight, groundLight,
    } = buildSkybreakStage(ctx);
    let impacted = false;

    return {
      group,
      update(time: number): void {
        if (time === 0) impacted = false;
        for (const material of materials) setUniform(material, 'uTime', time);
        const windup = segment(time, 0, LIFT_START);
        const liftP = segment(time, LIFT_START, PEAK);
        const slamP = segment(time, PEAK, SLAM_END);
        const after = segment(time, SLAM_END, DURATION);
        const liftEase = easeOutCubic(liftP);
        const slamEase = easeInCubic(slamP);

        if (!impacted && time >= SLAM_END) {
          impacted = true;
          ctx.impact(1.9, 0, 0.8, 0);
        }
        if (time < SLAM_END) {
          ctx.rumble(0.04 + windup * 0.06 + liftP * 0.1 + slamP * 0.14);
        }

        const liftHeight = liftEase * (1 - slamEase * 0.92);
        const radialScale = 0.45 + liftEase * 0.55;
        const showFunnel = time >= LIFT_START - 0.05 && time < SLAM_END + 0.25;
        funnel.visible = showFunnel;
        funnelCore.visible = showFunnel;
        spiral.visible = showFunnel;
        funnel.scale.set(Math.max(0.01, radialScale), Math.max(0.01, liftHeight), Math.max(0.01, radialScale));
        funnel.position.y = 0.1 + 3.5 * liftHeight;
        funnel.rotation.y = time * (1.2 + liftEase * 3.5 + slamEase * 2.5);
        funnelCore.scale.set(Math.max(0.01, 0.4 + liftEase * 0.6), Math.max(0.01, liftHeight), Math.max(0.01, 0.4 + liftEase * 0.6));
        funnelCore.position.y = 0.1 + 3.2 * liftHeight;
        funnelCore.rotation.y = -time * (1.6 + liftEase * 4.0);
        const funnelDissolve = easeOutCubic(segment(time, SLAM_END - 0.05, SLAM_END + 0.45)) * 1.25;
        setUniform(funnelMat, 'uDissolve', funnelDissolve);
        setUniform(funnelMat, 'uOpacity', (0.35 + liftEase * 0.4) * (1 - easeOutCubic(segment(time, PEAK, SLAM_END)) * 0.75));
        setUniform(funnelCoreMat, 'uDissolve', funnelDissolve);
        setUniform(funnelCoreMat, 'uOpacity', (0.3 + liftEase * 0.35) * (1 - easeOutCubic(segment(time, PEAK, SLAM_END)) * 0.8));

        spiral.rotation.y = time * (1.0 + liftEase * 2.8);
        spiral.scale.set(Math.max(0.01, radialScale), Math.max(0.01, liftHeight), Math.max(0.01, radialScale));
        setUniform(ribbonMat, 'uReveal', Math.min(1.06, easeOutCubic(liftP) * 1.06));
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, SLAM_END - 0.05, SLAM_END + 0.45)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', 0.75 * (0.3 + liftEase * 0.7) * (1 - easeOutCubic(segment(time, SLAM_END, SLAM_END + 0.45))));

        windRings.visible = time >= LIFT_START && time < SLAM_END + 0.3;
        windRings.rotation.y = time * (0.8 + liftEase * 2.2);
        windRings.scale.set(radialScale, Math.max(0.01, liftHeight), radialScale);
        windRings.children.forEach((ring, i) => {
          ring.rotation.z = time * (i % 2 === 0 ? 1.2 : -1.5);
          ring.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.05);
        });
        setUniform(ringMat, 'uOpacity', (0.25 + liftEase * 0.55) * (1 - easeOutCubic(segment(time, SLAM_END, SLAM_END + 0.4))));
        setUniform(ringMat, 'uDissolve', easeOutCubic(segment(time, SLAM_END, SLAM_END + 0.5)) * 1.2);

        decal.scale.setScalar(Math.max(0.01, (0.3 + easeOutCubic(segment(time, 0.05, 0.9)) * 5.6) * (1 + easeOutCubic(after) * 0.4)));
        setUniform(decalMat, 'uOpacity', time < SLAM_END
          ? windup * (0.35 + 0.25 * liftEase + 0.15 * Math.sin(time * 7) ** 2)
          : 0.85 * (1 - easeInCubic(after)));
        setUniform(decalMat, 'uIntensity', 2.2 + liftEase * 1.0);
        setUniform(decalMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.8, DURATION)) * 1.2);

        cracks.visible = time >= SLAM_END;
        if (cracks.visible) {
          cracks.scale.setScalar(Math.max(0.01, easeOutCubic(segment(time, SLAM_END, SLAM_END + 1.35)) * 10.5));
          cracks.rotation.z = time * 0.1;
          setUniform(crackMat, 'uOpacity', easeOutCubic(segment(time, SLAM_END + 0.05, SLAM_END + 0.4)) * (1 - easeInCubic(segment(time, DURATION - 0.9, DURATION))) * 0.9);
        }

        const flashP = segment(time, SLAM_END, SLAM_END + 0.55);
        flash.visible = time >= SLAM_END && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 5.2);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.2);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }
        const domeP = segment(time, SLAM_END, SLAM_END + 0.9);
        dome.visible = time >= SLAM_END && domeP < 1;
        if (dome.visible) {
          dome.scale.setScalar(0.4 + easeOutExpo(domeP) * 7.4);
          setUniform(domeMat, 'uOpacity', (1 - easeOutCubic(domeP)) * 0.9);
          setUniform(domeMat, 'uDissolve', easeOutCubic(domeP) * 1.2);
        }
        const shockP = segment(time, SLAM_END, SLAM_END + 1.05);
        shock.visible = time >= SLAM_END && shockP < 1;
        shock2.visible = time >= SLAM_END + 0.04 && segment(time, SLAM_END + 0.04, SLAM_END + 1.15) < 1;
        setUniform(shockMat, 'uOpacity', shock.visible ? (1 - shockP) * 1.15 : 0);
        setUniform(shockMat, 'uDissolve', easeOutCubic(shockP) * 0.95);
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 13.0);
          shock.rotation.z = time * 0.2;
        }
        if (shock2.visible) {
          const p2 = segment(time, SLAM_END + 0.04, SLAM_END + 1.15);
          shock2.scale.setScalar(0.5 + easeOutCubic(p2) * 11.2);
          shock2.rotation.z = -time * 0.24;
        }

        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const show = time >= LIFT_START && time < DURATION - 0.25;
          chunk.visible = show;
          if (!show) return;
          const angle = data.angle + liftEase * data.spin + slamEase * 1.2;
          const peakR = data.radius * 0.72;
          if (time < PEAK) {
            const radius = lerp(data.radius + 2.0, peakR, liftEase);
            const y = 0.3 + liftEase * data.peakHeight + Math.sin(time * 3 + i) * 0.15;
            chunk.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          } else {
            const radius = lerp(peakR, peakR + data.scatter, slamEase);
            const y = lerp(0.3 + data.peakHeight, 0.22, slamEase);
            chunk.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          }
          chunk.rotation.set(time * 4 + i, time * 3.1, time * 2.4);
          const shrink = 1 - easeInCubic(segment(after, 0.75, 1));
          chunk.scale.setScalar(Math.max(0.01, data.size * (time >= PEAK ? 1 : 0.65 + 0.35 * liftEase) * shrink));
        });
        setUniform(debrisMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.75, DURATION)) * 1.25);

        const count = embers.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = embers.seeds[i];
          const u = i / count;
          if (time < SLAM_END) {
            const phase = (u + time * (0.32 + u * 0.28)) % 1;
            const height = phase * 6.8 * Math.max(0.05, liftEase) * (time < PEAK ? 1 : 1 - slamEase * 0.9);
            const radius = (0.55 + phase * 3.4) * (0.45 + liftEase * 0.55);
            const angle = seed + time * (2.5 + u * 2.0) + phase * 4.0;
            embers.positions[i * 3] = Math.cos(angle) * radius;
            embers.positions[i * 3 + 1] = 0.15 + height + Math.sin(time * 4 + seed) * 0.15;
            embers.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 1.1;
            const dist = burst * (2.2 + u * 6.0);
            const arc = Math.sin(Math.min(1, after * 1.6) * Math.PI);
            embers.positions[i * 3] = Math.cos(angle) * dist;
            embers.positions[i * 3 + 1] = 0.2 + arc * (0.6 + u * 2.2) + after * 0.3;
            embers.positions[i * 3 + 2] = Math.sin(angle) * dist;
          }
        }
        embers.commit();
        setUniform(embers.material, 'uTime', time);
        setUniform(embers.material, 'uOpacity', Math.min(1, windup * 2 + 0.2) * (time < SLAM_END ? 0.85 : 1 - easeOutCubic(segment(after, 0.45, 1))));

        for (let i = 0; i < haze.seeds.length; i++) {
          const seed = haze.seeds[i];
          const u = i / haze.seeds.length;
          const angle = seed + after * 0.7;
          const radius = 0.8 + u * 3.0 + after * 2.4;
          haze.positions[i * 3] = Math.cos(angle) * radius;
          haze.positions[i * 3 + 1] = 0.4 + after * (2.2 + u * 2.6);
          haze.positions[i * 3 + 2] = Math.sin(angle) * radius;
        }
        haze.commit();
        setUniform(haze.material, 'uTime', time);
        setUniform(haze.material, 'uOpacity', easeOutCubic(segment(after, 0, 0.22)) * (1 - easeOutCubic(segment(after, 0.45, 0.98))) * 0.5);

        const lightHeight = time < SLAM_END ? 0.8 + liftHeight * 3.8 : lerp(3.0, 1.0, easeOutCubic(after));
        funnelLight.position.set(0, lightHeight, 0);
        funnelLight.intensity = time < SLAM_END
          ? lerp(7, 34, Math.max(windup, liftEase)) * (1 + slamEase * 0.3) * (0.85 + 0.15 * Math.sin(time * 9))
          : 82 * Math.pow(1 - segment(time, SLAM_END, SLAM_END + 1.2), 2);
        groundLight.intensity = time < SLAM_END
          ? 0
          : 52 * easeOutCubic(segment(time, SLAM_END, SLAM_END + 0.28)) * (1 - easeInCubic(segment(time, DURATION - 0.9, DURATION))) * (0.85 + 0.15 * Math.sin(time * 12));
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
