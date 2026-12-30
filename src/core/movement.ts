import { CONFIG } from '../config';

export interface MoveInput {
  x: number;
  z: number;
  dash: boolean;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  dashTime: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
}

export function createPlayerState(): PlayerState {
  return {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facing: Math.PI,
    dashTime: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: 0,
  };
}

function moveToward(current: number, target: number, maxDelta: number): number {
  const delta = target - current;
  if (Math.abs(delta) <= maxDelta) return target;
  return current + Math.sign(delta) * maxDelta;
}

export function shortestAngle(from: number, to: number): number {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function clampToArena(state: PlayerState, radius: number): void {
  const dist = Math.hypot(state.x, state.z);
  if (dist <= radius || dist === 0) return;
  const nx = state.x / dist;
  const nz = state.z / dist;
  state.x = nx * radius;
  state.z = nz * radius;
  const outward = state.vx * nx + state.vz * nz;
  if (outward > 0) {
    state.vx -= outward * nx;
    state.vz -= outward * nz;
  }
}

export function updatePlayer(state: PlayerState, input: MoveInput, dt: number): boolean {
  const { player, arena } = CONFIG;
  state.dashCooldown = Math.max(0, state.dashCooldown - dt);

  const rawLen = Math.hypot(input.x, input.z);
  const ix = rawLen > 0 ? input.x / rawLen : 0;
  const iz = rawLen > 0 ? input.z / rawLen : 0;

  let dashed = false;
  if (input.dash && state.dashCooldown <= 0) {
    state.dashDirX = rawLen > 0 ? ix : Math.sin(state.facing);
    state.dashDirZ = rawLen > 0 ? iz : Math.cos(state.facing);
    state.dashTime = player.dashDuration;
    state.dashCooldown = player.dashCooldown;
    dashed = true;
  }

  if (state.dashTime > 0) {
    // Only the burst interval uses dash velocity, even on its last frame.
    const burst = Math.min(dt, state.dashTime);
    state.dashTime -= burst;
    state.x += state.dashDirX * player.dashSpeed * burst;
    state.z += state.dashDirZ * player.dashSpeed * burst;
    if (state.dashTime > 0) {
      state.vx = state.dashDirX * player.dashSpeed;
      state.vz = state.dashDirZ * player.dashSpeed;
      state.facing = Math.atan2(state.dashDirX, state.dashDirZ);
      clampToArena(state, arena.playRadius);
      return dashed;
    }
    dt -= burst;
    state.vx = ix * player.maxSpeed;
    state.vz = iz * player.maxSpeed;
  } else if (rawLen > 0) {
    state.vx = moveToward(state.vx, ix * player.maxSpeed, player.acceleration * dt);
    state.vz = moveToward(state.vz, iz * player.maxSpeed, player.acceleration * dt);
  } else {
    state.vx = moveToward(state.vx, 0, player.deceleration * dt);
    state.vz = moveToward(state.vz, 0, player.deceleration * dt);
  }

  const speed = Math.hypot(state.vx, state.vz);
  let targetFacing: number | null = null;
  if (dashed || state.dashTime > 0) {
    targetFacing = Math.atan2(state.dashDirX, state.dashDirZ);
  } else if (rawLen > 0) {
    targetFacing = Math.atan2(ix, iz);
  } else if (speed > 0.5) {
    targetFacing = Math.atan2(state.vx, state.vz);
  }

  if (targetFacing !== null) {
    const diff = shortestAngle(state.facing, targetFacing);
    const turn = 1 - Math.exp(-player.turnRate * dt);
    state.facing += diff * turn;
  }

  state.x += state.vx * dt;
  state.z += state.vz * dt;
  clampToArena(state, arena.playRadius);

  return dashed;
}
