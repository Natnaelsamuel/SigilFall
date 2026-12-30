import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildRunCycle } from '../src/player/runCycle';
import { Gait } from '../src/player/gait';
import { CONFIG } from '../src/config';

function mage() {
  const bytes = readFileSync(new URL('../public/models/mage.glb', import.meta.url));
  return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
}

describe('shipped wizard skeleton', () => {
  it('keeps feet planted during stance and returns to the same pose at the seam', async () => {
    const { scene } = await mage();
    const run = buildRunCycle(scene);
    for (const track of run.tracks) {
      const size = track.getValueSize();
      expect(track.values.slice(0, size)).toEqual(track.values.slice(-size));
    }
    const mixer = new AnimationMixer(scene);
    mixer.clipAction(run).play();
    for (const [side, offset] of [['L', 0], ['R', 0.5]]) {
      const foot = scene.getObjectByName('Foot' + side);
      const ankle = phase => {
        mixer.setTime(offset + phase);
        return foot.getWorldPosition(new Vector3());
      };
      const contact = ankle(0);
      const planted = ankle(0.1);
      expect(planted.y).toBeCloseTo(contact.y, 2);
      expect(contact.z - planted.z).toBeCloseTo(CONFIG.player.strideLength * 0.1, 2);
      expect(ankle(0.45).y).toBeGreaterThan(0.5);
    }
  });

  it('keeps the running legs in phase through a cast', async () => {
    const stride = async casting => {
      const { scene, animations } = await mage();
      const gait = new Gait(scene, animations);
      for (let i = 0; i < 36; i++) {
        if (i === 12 && casting) gait.play('Cast_Starfall');
        gait.update(CONFIG.player.maxSpeed, false, 1 / 60);
      }
      return ['FootL', 'FootR', 'HandR'].map(name => scene.getObjectByName(name).getWorldPosition(new Vector3()));
    };
    const a = await stride(true), b = await stride(false);
    expect(a[0].distanceTo(b[0])).toBeLessThan(0.001);
    expect(a[1].distanceTo(b[1])).toBeLessThan(0.001);
    expect(a[2].distanceTo(b[2])).toBeGreaterThan(0.1);
  });
});
