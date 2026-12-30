import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CONFIG } from '../src/config';
import { createPlayerState, updatePlayer } from '../src/core/movement';
import { WorldTime } from '../src/core/worldTime';
import { frameStats } from '../src/core/frameStats';
import { SpellLights } from '../src/fx/spellLights';

describe('focus and movement', () => {
  it('eases to quarter speed and freezes the entire world on pause', () => {
    const clock = new WorldTime();
    clock.tick(0.05, true, false);
    expect(clock.scale).toBeGreaterThan(0.25);
    expect(clock.scale).toBeLessThan(1);
    for (let i = 0; i < 60; i++) clock.tick(1 / 60, true, false);
    expect(clock.tick(0.04, true, false)).toBeCloseTo(0.01);
    const before = clock.elapsed;
    expect(clock.tick(4, false, true)).toBe(0);
    expect(clock.elapsed).toBe(before);
    expect(clock.focus).toBe(0);
    expect(clock.tick(0.05, false, false)).toBeCloseTo(0.05);
  });

  it('has the same slow-motion timing at 30 and 144 FPS', () => {
    function cast(hz: number) {
      const clock = new WorldTime();
      for (let i = 0; i < hz; i++) clock.tick(1 / hz, i < hz / 2, false);
      return clock.elapsed;
    }
    expect(cast(30)).toBeCloseTo(cast(144), 4);
  });

  it('drops dash momentum at the end of the burst even between frames', () => {
    for (const hz of [30, 60, 144]) {
      const state = createPlayerState();
      for (let i = 0; i < hz; i++) updatePlayer(state, { x: 0, z: 0, dash: i === 0 }, 1 / hz);
      expect(state.z).toBeCloseTo(-CONFIG.player.dashSpeed * CONFIG.player.dashDuration);
      expect(state.vz).toBe(0);
    }
  });
});

describe('frame and lighting budgets', () => {
  it('counts real hitches even if the simulation clamps the update step', () => {
    const metrics = frameStats([...Array(19).fill(16), 240]);
    expect(metrics.p95).toBe(16);
    expect(metrics.worst).toBe(240);
    expect(metrics.hitches).toBe(1);
    expect(metrics.fps).toBeCloseTo(20000 / 544);
  });

  it('keeps the strongest effects lit and cleans up when quality changes or a run ends', () => {
    const scene = new THREE.Scene();
    const lights = new SpellLights(scene);
    const group = new THREE.Group();
    group.position.set(2, 1, 3);
    for (let i = 0; i < 12; i++) group.add(new THREE.PointLight(0xffffff, i));
    lights.track(group);
    lights.update('high');
    expect(scene.children).toHaveLength(CONFIG.graphics.spellLights.high);
    expect(scene.children[0].position.toArray()).toEqual([2, 1, 3]);
    expect((scene.children[0] as THREE.PointLight).intensity).toBe(11);
    lights.release(group);
    lights.update('low');
    expect(scene.children).toHaveLength(CONFIG.graphics.spellLights.low);
    expect((scene.children[0] as THREE.PointLight).intensity).toBe(0);
    lights.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
