export interface AimPoint {
  x: number;
  z: number;
}

export function computeAimPoint(
  camX: number,
  camY: number,
  camZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  playerX: number,
  playerZ: number,
  forwardX: number,
  forwardZ: number,
  radius: number,
): AimPoint {
  let x = playerX + forwardX * 8;
  let z = playerZ + forwardZ * 8;
  if (dirY < -0.08) {
    const t = -camY / dirY;
    if (t > 0.5 && t < 45) {
      x = camX + dirX * t;
      z = camZ + dirZ * t;
    }
  }
  const dist = Math.hypot(x, z);
  const limit = Math.max(0, radius - 0.6);
  if (dist > limit && dist > 0) {
    x = (x / dist) * limit;
    z = (z / dist) * limit;
  }
  return { x, z };
}

export function directionTo(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  fallbackX: number,
  fallbackZ: number,
): { x: number; z: number } {
  let dx = toX - fromX;
  let dz = toZ - fromZ;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) {
    const fallbackLen = Math.hypot(fallbackX, fallbackZ) || 1;
    return { x: fallbackX / fallbackLen, z: fallbackZ / fallbackLen };
  }
  dx /= len;
  dz /= len;
  return { x: dx, z: dz };
}
