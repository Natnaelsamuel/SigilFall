// Balance and tuning numbers for Sigilfall.

export const CONFIG = {
  arena: {
    playRadius: 19,
    floorRadius: 20.4,
    borderRadius: 19.8,
    pillarCount: 10,
    pillarRadius: 20.4,
  },
  player: {
    maxSpeed: 6.8,
    acceleration: 52,
    deceleration: 38,
    turnRate: 14,
    dashSpeed: 22,
    dashDuration: 0.14,
    dashCooldown: 1.5,
    dashInvulnDuration: 0.35,
  },
  camera: {
    distance: 7.5,
    lookHeight: 1.45,
    fov: 62,
    dashFovKick: 7,
    followRate: 11,
    sensitivity: 0.0022,
    minPitch: -0.22,
    maxPitch: 1.05,
    startPitch: 0.34,
  },
  world: {
    skyRadius: 280,
    starCount: 900,
    fogColor: 0x0a1322,
    fogDensity: 0.013,
  },
  magic: {
    slowTimeScale: 0.25,
    slowEnterRate: 12,
    slowExitRate: 16,
    armEffectDuration: 0.95,
    fizzleScore: 0.75,
    rotationRangeDeg: 30,
    resamplePoints: 64,
    minPointSpacing: 2,
    feedbackDuration: 1.15,
  },
} as const;
