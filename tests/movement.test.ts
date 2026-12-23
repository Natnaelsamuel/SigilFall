import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  clampToArena,
  createPlayerState,
  updatePlayer,
  type PlayerState,
} from '../src/core/movement';

function simulate(state: PlayerState, seconds: number, dt: number, input: { x: number; z: number; dash: boolean }) {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) updatePlayer(state, input, dt);
}

describe('arena bounds', () => {
  it('clamps position to the play radius and removes outward velocity', () => {
    const state = createPlayerState();
    state.x = 25;
    state.z = 0;
    state.vx = 8;
    state.vz = 3;

    clampToArena(state, CONFIG.arena.playRadius);

    expect(state.x).toBeCloseTo(CONFIG.arena.playRadius);
    expect(state.z).toBe(0);
    expect(state.vx).toBe(0);
    expect(state.vz).toBeCloseTo(3);
  });

  it('keeps the player inside the arena after a long sprint and multiple dashes', () => {
    const state = createPlayerState();
    const dt = 1 / 60;
    for (let i = 0; i < 600; i++) {
      updatePlayer(state, { x: 1, z: 0.35, dash: i % 90 === 0 }, dt);
      expect(Math.hypot(state.x, state.z)).toBeLessThanOrEqual(CONFIG.arena.playRadius + 1e-6);
    }
  });

  it('does not let a dash carry the player through the wall', () => {
    const state = createPlayerState();
    state.x = CONFIG.arena.playRadius - 0.2;
    state.z = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 30; i++) {
      updatePlayer(state, { x: 1, z: 0, dash: i === 0 }, dt);
    }
    expect(Math.hypot(state.x, state.z)).toBeLessThanOrEqual(CONFIG.arena.playRadius + 1e-6);
  });
});

describe('movement and dash', () => {
  it('accelerates smoothly up to max speed and stops when input ends', () => {
    const state = createPlayerState();
    const dt = 1 / 60;
    updatePlayer(state, { x: 0, z: -1, dash: false }, dt);
    const firstSpeed = Math.hypot(state.vx, state.vz);
    expect(firstSpeed).toBeGreaterThan(0);
    expect(firstSpeed).toBeLessThan(CONFIG.player.maxSpeed);

    simulate(state, 0.8, dt, { x: 0, z: -1, dash: false });
    expect(Math.hypot(state.vx, state.vz)).toBeCloseTo(CONFIG.player.maxSpeed, 3);

    simulate(state, 1, dt, { x: 0, z: 0, dash: false });
    expect(Math.hypot(state.vx, state.vz)).toBeCloseTo(0, 5);
  });

  it('dashes on cooldown and respects the cooldown duration', () => {
    const state = createPlayerState();
    const dt = 1 / 60;

    const dashed = updatePlayer(state, { x: 1, z: 0, dash: true }, dt);
    expect(dashed).toBe(true);
    expect(state.dashCooldown).toBeCloseTo(CONFIG.player.dashCooldown, 3);

    const secondDash = updatePlayer(state, { x: 1, z: 0, dash: true }, dt);
    expect(secondDash).toBe(false);

    simulate(state, CONFIG.player.dashCooldown + 0.05, dt, { x: 0, z: 0, dash: false });
    expect(state.dashCooldown).toBe(0);
    expect(updatePlayer(state, { x: 1, z: 0, dash: true }, dt)).toBe(true);
  });

  it('moves at the same speed at 60 fps and 120 fps', () => {
    const a = createPlayerState();
    const b = createPlayerState();
    simulate(a, 1, 1 / 60, { x: 0, z: -1, dash: false });
    simulate(b, 1, 1 / 120, { x: 0, z: -1, dash: false });
    expect(Math.abs(a.z - b.z)).toBeLessThan(0.05);
    expect(Math.abs(a.x - b.x)).toBeLessThan(0.05);
  });

  it('dashes in the facing direction when there is no move input', () => {
    const state = createPlayerState();
    updatePlayer(state, { x: 0, z: 0, dash: true }, 1 / 60);
    expect(state.vx).toBeCloseTo(Math.sin(state.facing) * CONFIG.player.dashSpeed);
    expect(state.vz).toBeCloseTo(Math.cos(state.facing) * CONFIG.player.dashSpeed);
  });
});
