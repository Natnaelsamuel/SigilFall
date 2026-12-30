import { easeInCubic, easeInOutCubic, easeOutBack, easeOutCubic, easeOutExpo, lerp, segment } from '../easing';
import { disposeGroup, setUniform } from './labCommon';
import { buildTitanHandStage } from './titanHandBuild';
import { DURATION, GRAB_START, LIFT_START, SLAM, SLAM_START, SLAM_Z } from './titanHandShared';
import type { LabEffectDefinition, LabEffectHandle } from './labTypes';
export const titanHand: LabEffectDefinition = {
  id: 4,
  name: 'Titan Hand',
  sigil: 'Square',
  blurb: 'A giant stone hand bursts from the floor, grabs the biggest enemy and slams it',
  accent: '#ffc66b',
  duration: DURATION,
  create(ctx): LabEffectHandle {
    const {
      group, materials, stoneMat, runeBandMat, ribbonMat, runeDiscMat, originCrackMat,
      crackMat, flashMat, domeMat, shockMat, targetShellMat, targetFlashMat, debrisMat,
      shardMat, hand, fingerBases, fingerMids, fingerTips, thumbBase, thumbMid,
      wristRing, wristRing2, ribbons, target, targetShell, targetRing, runeDisc,
      originCracks, cracks, flash, targetFlash, dome, shock, shock2, debris,
      debrisData, targetShards, shardData, embers, haze, handLight, groundLight,
    } = buildTitanHandStage(ctx);
    let impacted = false;
    return {
      group,
      update(time: number): void {
        if (time === 0) impacted = false;
        for (const material of materials) setUniform(material, 'uTime', time);
        const riseP = segment(time, 0.08, GRAB_START);
        const grabP = segment(time, GRAB_START, LIFT_START);
        const liftP = segment(time, LIFT_START, SLAM_START);
        const slamP = segment(time, SLAM_START, SLAM);
        const after = segment(time, SLAM, DURATION);
        if (!impacted && time >= SLAM) {
          impacted = true;
          ctx.impact(1.9, 0, 0.9, SLAM_Z);
        }
        if (time < SLAM) {
          ctx.rumble(0.05 + riseP * 0.08 + grabP * 0.06 + liftP * 0.07 + slamP * 0.16);
        }
        const rise = Math.min(1.07, easeOutBack(riseP));
        const liftEase = easeOutCubic(liftP);
        const slamEase = easeInCubic(slamP);
        const sink = easeInCubic(segment(time, SLAM + 0.55, DURATION - 0.12));
        const handY = lerp(-5.2, 0.0, rise) + liftEase * 0.95 - slamEase * 1.5 - sink * 2.0;
        const handZ = -liftEase * 0.15 + slamEase * SLAM_Z;
        hand.visible = time > 0.06 && time < DURATION - 0.08;
        hand.position.set(0, handY, handZ);
        hand.rotation.set(
          slamEase * 0.42,
          Math.sin(time * 0.7) * 0.04 * riseP * (1 - grabP) + liftEase * 0.12,
          Math.sin(time * 9) * 0.01 * riseP * (1 - grabP),
        );
        setUniform(stoneMat, 'uDissolve', easeOutCubic(segment(time, SLAM + 0.45, DURATION - 0.08)) * 1.25);
        fingerBases.forEach((base, i) => {
          const delay = i * 0.04;
          const fingerCurl = easeInOutCubic(segment(time, GRAB_START + delay, LIFT_START + delay * 0.4));
          const loosen = easeOutCubic(segment(time, SLAM + 0.18, SLAM + 0.55)) * 0.22;
          const closed = Math.max(0, fingerCurl - loosen);
          base.rotation.x = lerp(-0.52, 1.04, closed) - slamEase * 0.16;
          base.rotation.z = lerp((i - 1.5) * 0.13, (i - 1.5) * -0.06, closed);
          fingerMids[i].rotation.x = lerp(-0.15, 0.95, closed);
          fingerTips[i].rotation.x = lerp(-0.1, 0.85, closed);
        });
        const thumbCurl = easeInOutCubic(segment(time, GRAB_START + 0.04, LIFT_START));
        thumbBase.rotation.x = lerp(-0.35, 0.85, thumbCurl);
        thumbBase.rotation.z = lerp(-0.55, 0.25, thumbCurl);
        thumbMid.rotation.x = lerp(-0.1, 0.9, thumbCurl);
        const handFade = 1 - easeOutCubic(segment(time, SLAM + 0.4, DURATION - 0.2));
        setUniform(runeBandMat, 'uOpacity', (0.35 + riseP * 0.6) * handFade);
        setUniform(runeBandMat, 'uDissolve', easeOutCubic(segment(time, SLAM + 0.35, DURATION - 0.15)) * 1.2);
        wristRing.rotation.z = time * 2.4;
        wristRing2.rotation.z = -time * 1.9;
        const ringPulse = 1 + Math.sin(time * 6) * 0.04;
        wristRing.scale.setScalar(ringPulse);
        wristRing2.scale.setScalar(2 - ringPulse);
        ribbons.forEach((ribbon) => {
          ribbon.visible = time > 0.15 && time < DURATION - 0.15;
        });
        setUniform(ribbonMat, 'uReveal', Math.min(1.06, easeOutCubic(segment(time, 0.12, 1.05)) * 1.06));
        setUniform(ribbonMat, 'uDissolve', easeOutCubic(segment(time, SLAM + 0.4, DURATION - 0.12)) * 1.25);
        setUniform(ribbonMat, 'uOpacity', (0.4 + riseP * 0.4) * (1 - easeOutCubic(segment(time, DURATION - 0.9, DURATION - 0.12))));
        target.visible = time < SLAM + 0.02;
        if (target.visible) {
          const hover = Math.sin(time * 2.2) * 0.08 * (1 - grabP);
          const targetY = time < SLAM_START
            ? 2.55 + hover + liftEase * 0.95
            : lerp(2.55 + liftEase * 0.95, 0.55, slamEase);
          const targetZ = time < SLAM_START
            ? 0.35 - liftEase * 0.15
            : lerp(0.35 - liftEase * 0.15, SLAM_Z, slamEase);
          target.position.set(0, targetY, targetZ);
          target.rotation.set(time * 0.5, time * 0.8, time * 0.35);
          target.scale.setScalar(Math.max(0.01, (1 - easeInCubic(segment(time, SLAM - 0.04, SLAM)) * 0.5) * (0.92 + 0.08 * Math.sin(time * 4))));
          targetRing.rotation.z = time * 1.6;
          targetShell.scale.setScalar(1 + Math.sin(time * 9) * 0.05);
          setUniform(targetShellMat, 'uOpacity', 0.35 + grabP * 0.4 + liftEase * 0.25);
        }
        const discGrow = easeOutCubic(segment(time, 0.05, 0.95));
        runeDisc.visible = time < SLAM + 0.95;
        if (runeDisc.visible) {
          runeDisc.scale.setScalar(Math.max(0.01, (0.2 + discGrow * 5.6) * (1 + easeOutCubic(segment(time, SLAM, SLAM + 0.6)) * 0.25)));
          const preFade = 0.25 + riseP * 0.5 + grabP * 0.15 + 0.1 * Math.sin(time * 6) ** 2;
          const postFade = 0.9 * (1 - easeOutCubic(segment(time, SLAM, SLAM + 0.85)));
          setUniform(runeDiscMat, 'uOpacity', time < SLAM ? preFade * discGrow : postFade);
          setUniform(runeDiscMat, 'uDissolve', easeOutCubic(segment(time, SLAM + 0.1, SLAM + 0.9)) * 1.2);
        }
        const originGrow = easeOutCubic(segment(time, 0.08, 0.9));
        originCracks.visible = time > 0.08 && time < SLAM + 0.5;
        if (originCracks.visible) {
          originCracks.scale.setScalar(Math.max(0.01, originGrow * 3.8));
          setUniform(originCrackMat, 'uOpacity', originGrow * 0.55 * (1 - segment(time, SLAM, SLAM + 0.45)));
        }
        cracks.visible = time >= SLAM;
        if (cracks.visible) {
          cracks.scale.setScalar(Math.max(0.01, easeOutCubic(segment(time, SLAM, SLAM + 1.35)) * 9.8));
          cracks.rotation.z = time * 0.08;
          setUniform(crackMat, 'uOpacity', easeOutCubic(segment(time, SLAM + 0.05, SLAM + 0.4)) * (1 - easeInCubic(segment(time, DURATION - 0.95, DURATION))) * 0.9);
        }
        const flashP = segment(time, SLAM, SLAM + 0.55);
        flash.visible = time >= SLAM && flashP < 1;
        if (flash.visible) {
          flash.scale.setScalar(0.5 + easeOutExpo(flashP) * 5.4);
          flash.rotation.set(time * 2, time * 3, time * 1.5);
          setUniform(flashMat, 'uOpacity', (1 - flashP) * 1.25);
          setUniform(flashMat, 'uDissolve', easeOutCubic(flashP) * 1.15);
        }
        const tfP = segment(time, SLAM, SLAM + 0.45);
        targetFlash.visible = time >= SLAM && tfP < 1;
        if (targetFlash.visible) {
          targetFlash.scale.setScalar(0.3 + easeOutExpo(tfP) * 3.6);
          targetFlash.rotation.set(time * 3, time * 2, time * 4);
          setUniform(targetFlashMat, 'uOpacity', (1 - tfP) * 1.2);
          setUniform(targetFlashMat, 'uDissolve', easeOutCubic(tfP) * 1.1);
        }
        const domeP = segment(time, SLAM, SLAM + 0.9);
        dome.visible = time >= SLAM && domeP < 1;
        if (dome.visible) {
          dome.scale.setScalar(0.4 + easeOutExpo(domeP) * 7.2);
          setUniform(domeMat, 'uOpacity', (1 - easeOutCubic(domeP)) * 0.9);
          setUniform(domeMat, 'uDissolve', easeOutCubic(domeP) * 1.2);
        }
        const shockP = segment(time, SLAM, SLAM + 1.05);
        shock.visible = time >= SLAM && shockP < 1;
        shock2.visible = time >= SLAM + 0.04 && segment(time, SLAM + 0.04, SLAM + 1.15) < 1;
        setUniform(shockMat, 'uOpacity', shock.visible ? (1 - shockP) * 1.15 : 0);
        setUniform(shockMat, 'uDissolve', easeOutCubic(shockP) * 0.95);
        if (shock.visible) {
          shock.scale.setScalar(0.4 + easeOutCubic(shockP) * 12.5);
          shock.rotation.z = time * 0.18;
        }
        if (shock2.visible) {
          const p2 = segment(time, SLAM + 0.04, SLAM + 1.15);
          shock2.scale.setScalar(0.5 + easeOutCubic(p2) * 10.8);
          shock2.rotation.z = -time * 0.22;
        }
        debris.forEach((chunk, i) => {
          const data = debrisData[i];
          const launch = segment(time, SLAM + data.delay, SLAM + data.delay + 1.75);
          const show = time >= SLAM + data.delay && launch < 1;
          chunk.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.2 + Math.sin(launch * Math.PI) * data.lift;
          chunk.position.set(Math.cos(data.angle) * dist, Math.max(0.2, height), SLAM_Z + Math.sin(data.angle) * dist);
          chunk.rotation.set(time * 3.6 + i, time * 2.8, time * 3.2);
          chunk.scale.setScalar(Math.max(0.01, data.size * (1 - easeInCubic(segment(launch, 0.78, 1)))));
        });
        setUniform(debrisMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.95, DURATION)) * 1.25);
        targetShards.forEach((shard, i) => {
          const data = shardData[i];
          const launch = segment(time, SLAM + data.delay, SLAM + data.delay + 1.3);
          const show = time >= SLAM + data.delay && launch < 1;
          shard.visible = show;
          if (!show) return;
          const dist = easeOutCubic(launch) * data.speed;
          const height = 0.5 + Math.sin(launch * Math.PI) * data.lift;
          shard.position.set(Math.cos(data.angle) * dist, Math.max(0.2, height), SLAM_Z + Math.sin(data.angle) * dist);
          shard.rotation.set(time * 5 + i, time * 4, time * 3);
          shard.scale.setScalar(Math.max(0.01, 1 - easeInCubic(segment(launch, 0.7, 1))));
        });
        setUniform(shardMat, 'uDissolve', easeOutCubic(segment(time, DURATION - 0.9, DURATION)) * 1.25);
        const count = embers.seeds.length;
        for (let i = 0; i < count; i++) {
          const seed = embers.seeds[i];
          const u = i / count;
          if (time < GRAB_START) {
            const phase = (u + time * (0.3 + u * 0.25)) % 1;
            const inward = easeInCubic(phase);
            const angle = seed + time * 2.5;
            const radius = lerp(3.2, 0.6, inward) * (0.4 + riseP * 0.6);
            embers.positions[i * 3] = Math.cos(angle) * radius;
            embers.positions[i * 3 + 1] = 0.15 + inward * (2.8 + u * 1.4);
            embers.positions[i * 3 + 2] = Math.sin(angle) * radius;
          } else if (time < SLAM) {
            const angle = seed + time * (2.8 + u * 2.0);
            const radius = 1.6 + u * 2.2 - liftEase * 0.35;
            embers.positions[i * 3] = target.position.x + Math.cos(angle) * radius * (0.65 + 0.35 * grabP);
            embers.positions[i * 3 + 1] = target.position.y - 0.9 + (u - 0.5) * 2.4 + Math.sin(time * 4 + seed) * 0.25;
            embers.positions[i * 3 + 2] = target.position.z + Math.sin(angle) * radius;
          } else {
            const burst = easeOutCubic(after);
            const angle = seed + after * 0.8;
            const dist = burst * (2.2 + u * 6.5);
            const arc = Math.sin(Math.min(1, after * 1.6) * Math.PI);
            embers.positions[i * 3] = Math.cos(angle) * dist;
            embers.positions[i * 3 + 1] = 0.2 + arc * (0.7 + u * 2.4) + after * 0.3;
            embers.positions[i * 3 + 2] = SLAM_Z + Math.sin(angle) * dist;
          }
        }
        embers.commit();
        setUniform(embers.material, 'uTime', time);
        setUniform(embers.material, 'uOpacity', time < GRAB_START ? 0.2 + riseP * 0.6 : time < SLAM ? 0.85 : 1 - easeOutCubic(segment(after, 0.55, 1)));
        for (let i = 0; i < haze.seeds.length; i++) {
          const seed = haze.seeds[i];
          const u = i / haze.seeds.length;
          const angle = seed + after * 0.6;
          const radius = 0.8 + u * 3.0 + after * 2.4;
          haze.positions[i * 3] = Math.cos(angle) * radius;
          haze.positions[i * 3 + 1] = 0.4 + after * (2.2 + u * 2.8);
          haze.positions[i * 3 + 2] = SLAM_Z + Math.sin(angle) * radius;
        }
        haze.commit();
        setUniform(haze.material, 'uTime', time);
        setUniform(haze.material, 'uOpacity', easeOutCubic(segment(after, 0, 0.2)) * (1 - easeOutCubic(segment(after, 0.45, 0.98))) * 0.5);
        const lightY = time < SLAM ? 2.0 + liftEase * 0.9 - slamEase * 1.2 : 1.2;
        const lightZ = time < SLAM ? hand.position.z : SLAM_Z;
        handLight.position.set(0, lightY, lightZ);
        handLight.intensity = time < SLAM
          ? lerp(6, 42, easeOutCubic(Math.max(riseP * 0.6, grabP, liftEase))) * (0.85 + 0.15 * Math.sin(time * 10)) * (1 + slamEase * 0.4)
          : 78 * Math.pow(1 - segment(time, SLAM, SLAM + 1.2), 2);
        groundLight.intensity = time < SLAM
          ? 0
          : 50 * easeOutCubic(segment(time, SLAM, SLAM + 0.28)) * (1 - easeInCubic(segment(time, DURATION - 1.0, DURATION))) * (0.85 + 0.15 * Math.sin(time * 12));
      },
      dispose(): void {
        group.removeFromParent();
        disposeGroup(group);
      },
    };
  },
};
