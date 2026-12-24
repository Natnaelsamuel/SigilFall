import { CONFIG } from '../config';

export interface DummyState {
  id: number;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hitFlash: number;
  hitDirX: number;
  hitDirZ: number;
  hitTint: number;
  liftY: number;
}

export function createDummy(id: number, x: number, z: number): DummyState {
  const { dummyHealth, dummyRadius } = CONFIG.training;
  return {
    id,
    x,
    z,
    radius: dummyRadius,
    hp: dummyHealth,
    maxHp: dummyHealth,
    alive: true,
    respawnTimer: 0,
    hitFlash: 0,
    hitDirX: 0,
    hitDirZ: 0,
    hitTint: 0xffffff,
    liftY: 0,
  };
}

export function createDummies(): DummyState[] {
  const { dummyCount, dummyRingRadius } = CONFIG.training;
  return Array.from({ length: dummyCount }, (_, i) => {
    const angle = -Math.PI / 2 + (i / dummyCount) * Math.PI * 2;
    return createDummy(i, Math.cos(angle) * dummyRingRadius, Math.sin(angle) * dummyRingRadius);
  });
}

export function damageDummy(
  dummy: DummyState,
  amount: number,
  fromX: number,
  fromZ: number,
  tint = 0xffffff,
): number {
  if (!dummy.alive || amount <= 0) return 0;
  const applied = Math.min(dummy.hp, amount);
  dummy.hp = Math.max(0, dummy.hp - amount);
  dummy.hitFlash = CONFIG.training.dummyHitFlash;
  dummy.hitTint = tint;

  const dx = dummy.x - fromX;
  const dz = dummy.z - fromZ;
  const length = Math.hypot(dx, dz);
  if (length > 1e-4) {
    dummy.hitDirX = dx / length;
    dummy.hitDirZ = dz / length;
  } else {
    dummy.hitDirX = 0;
    dummy.hitDirZ = 0;
  }

  if (dummy.hp <= 0) {
    dummy.alive = false;
    dummy.respawnTimer = CONFIG.training.dummyRespawn;
  }
  return applied;
}

export function updateDummies(dummies: DummyState[], dt: number): void {
  const step = Math.max(0, dt);
  for (const dummy of dummies) {
    dummy.hitFlash = Math.max(0, dummy.hitFlash - step);
    if (!dummy.alive) {
      dummy.respawnTimer -= step;
      if (dummy.respawnTimer <= 0) {
        dummy.hp = dummy.maxHp;
        dummy.alive = true;
        dummy.respawnTimer = 0;
        dummy.hitFlash = 0;
        dummy.hitDirX = 0;
        dummy.hitDirZ = 0;
        dummy.liftY = 0;
      }
    }
  }
}
