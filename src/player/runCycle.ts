import { AnimationClip, Bone, Euler, Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from 'three';
import { CONFIG } from '../config';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const rot = (x: number, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'));
const stride = CONFIG.player.strideLength;

// Side-view ankle path in metres, sampled at equal phase intervals after toe-off.
// The sole moves backwards at ground speed during stance. The heel folds up
// behind the knee, then the shin swings forward ahead of the next landing.
function ankle(phase: number) {
  const ground = 0.116;
  if (phase < 0.2) {
    const t = Math.max(0, (phase - 0.115) / 0.085);
    const pitch = 0.62 * t * t;
    return { z: 0.26 - phase * stride, y: ground + 0.078 * t * t, pitch };
  }
  const keys = [
    [0.26 - 0.2 * stride, 0.194, 0.62],
    [-0.61, 0.375, 1.17], [-0.54, 0.56, 1.38], [-0.365, 0.61, 1.15],
    [-0.115, 0.565, 0.78], [0.105, 0.441, 0.33], [0.315, 0.31, 0],
    [0.406, 0.185, -0.14], [0.26, ground, 0], [0.26 - 0.1 * stride, ground, 0],
  ];
  const u = (phase - 0.2) * 10;
  const i = Math.floor(u);
  const t = u - i;
  const sample = (axis: number) => {
    const a = keys[i][axis], b = keys[i + 1][axis];
    const m = i === 0 ? [-stride / 10, 0.18, 0.8][axis] : (b - keys[i - 1][axis]) / 2;
    const n = i === 7 ? [-stride / 10, 0, 0][axis] : (keys[i + 2][axis] - a) / 2;
    return a + t * (m + t * (3 * (b - a) - 2 * m - n + t * (2 * (a - b) + m + n)));
  };
  return { z: sample(0), y: sample(1), pitch: sample(2) };
}

// Bake once against the imported bind pose. No per-frame IK or changes to mage.glb.
// The model faces +Z, Y is up. World-space rotations avoid mirrored bone axes.
export function buildRunCycle(model: Object3D): AnimationClip {
  const bones = new Map<string, Bone>();
  const bind = new Map<string, Quaternion>();
  const tracks = new Map<string, number[]>();
  model.updateMatrixWorld(true);
  model.traverse(obj => {
    if (!(obj instanceof Bone)) return;
    bones.set(obj.name, obj);
    bind.set(obj.name, obj.getWorldQuaternion(new Quaternion()));
  });
  const times: number[] = [], positions: number[] = [];
  const frames = 64;
  for (let frame = 0; frame <= frames; frame++) {
    const phase = (frame % frames) / frames;
    times.push(frame / frames);
    const phi = phase * Math.PI * 2;
    const pump = Math.cos(phi + 0.54);
    const wave = 2 * phi - 1.24;
    const world = new Map<string, Quaternion>();
    const pose = (name: string, delta: Quaternion) => {
      const q = delta.multiply(bind.get(name)!);
      const parent = world.get(bones.get(name)!.parent!.name);
      const local = parent ? parent.clone().invert().multiply(q) : q;
      world.set(name, q);
      if (!tracks.has(name)) tracks.set(name, []);
      tracks.get(name)!.push(...local.toArray());
      return q;
    };
    const aim = (name: string, end: string, direction: Vector3) => {
      const rest = bones.get(end)!.position.clone().applyQuaternion(bind.get(name)!);
      pose(name, new Quaternion().setFromUnitVectors(rest.normalize(), direction.normalize()));
    };

    const hip = v(0.016 * Math.cos(phi - 0.55), 0.882 - 0.046 * Math.cos(wave), -0.01);
    positions.push(...hip.toArray());
    const pelvis = pose('Hips', rot(0.05, -0.115 * pump, -0.033 * Math.cos(phi - 0.6)));
    pose('Spine', rot(0.14, 0.02 * pump, 0.015 * Math.sin(phi)));
    pose('Chest', rot(0.22 + 0.018 * Math.sin(wave), 0.18 * pump, 0.045 * Math.sin(phi)));
    pose('Neck', rot(0.075, 0.07 * pump));
    pose('Head', rot(0.036 + 0.012 * Math.sin(wave - 0.55), 0.028 * pump));
    for (const side of [1, -1]) {
      const s = side === 1 ? 'L' : 'R';
      const footPhase = (phase + (side === 1 ? 0 : 0.5)) % 1;
      const foot = ankle(footPhase);
      const start = bones.get('Thigh' + s)!.position.clone().applyQuaternion(pelvis).add(hip);
      const axis = v(side * (0.086 + 0.046 * Math.sin(footPhase * Math.PI)), foot.y, foot.z).sub(start);
      const a = bones.get('Shin' + s)!.position.length();
      const b = bones.get('Foot' + s)!.position.length();
      const d = Math.min(axis.length(), a + b - 0.001);
      axis.normalize();
      const along = (a * a - b * b + d * d) / (2 * d);
      const pole = v(side * 0.075, 0, 1);
      pole.addScaledVector(axis, -axis.dot(pole)).normalize();
      const knee = pole.multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along))).addScaledVector(axis, along);
      aim('Thigh' + s, 'Shin' + s, knee.clone());
      aim('Shin' + s, 'Foot' + s, axis.multiplyScalar(d).sub(knee));
      pose('Foot' + s, rot(foot.pitch, side * 0.04));
      pose('Toe' + s, rot(foot.pitch * (footPhase < 0.2 ? 0.4 : 0.82), side * 0.04));

      const swing = side * Math.cos(phi + 0.38);
      const upper = 0.23 + 0.74 * swing;
      const fore = upper - (1.37 - 0.0875 * Math.cos(phi * 2 + 0.1) - 0.26 * swing);
      pose('Shoulder' + s, rot(0.2, 0.19 * pump, 0.04 * Math.sin(phi)));
      aim('UpperArm' + s, 'Forearm' + s, v(side * 0.38, -Math.cos(upper), -Math.sin(upper)));
      aim('Forearm' + s, 'Hand' + s, v(side * (-0.17 + 0.13 * swing), -Math.cos(fore), -Math.sin(fore)));
    }
    for (let i = 1; i <= 3; i++) {
      const lag = wave - 0.86 * i;
      const sway = Math.sin(phi - 0.7 * i);
      pose('Cape_' + i, rot(0.405 + 0.13 * i + 0.085 * Math.sin(lag), 0.095 * sway, 0.045 * sway));
      pose('Scarf_' + i, rot(0.52 + 0.11 * i + 0.13 * Math.sin(lag - 0.7), -0.19 * sway, 0.06 * sway));
    }
  }
  return new AnimationClip('Run', 1, [
    new VectorKeyframeTrack('Hips.position', times, positions),
    ...Array.from(tracks, ([bone, values]) => new QuaternionKeyframeTrack(bone + '.quaternion', times, values)),
  ]);
}
