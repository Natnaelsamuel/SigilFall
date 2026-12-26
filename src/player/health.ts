import { CONFIG } from '../config';

export interface PlayerHealth {
  hp: number;
  maxHp: number;
  invulnTimer: number;
}

export function createPlayerHealth(): PlayerHealth {
  return {
    hp: CONFIG.player.maxHealth,
    maxHp: CONFIG.player.maxHealth,
    invulnTimer: 0,
  };
}

export function tickPlayerHealth(health: PlayerHealth, dt: number): void {
  health.invulnTimer = Math.max(0, health.invulnTimer - Math.max(0, dt));
}

export function isPlayerDead(health: PlayerHealth): boolean {
  return health.hp <= 0;
}

export function damagePlayer(health: PlayerHealth, amount: number, invulnerable = false): number {
  if (health.hp <= 0 || amount <= 0 || invulnerable || health.invulnTimer > 0) return 0;
  const applied = Math.min(health.hp, amount);
  health.hp = Math.max(0, health.hp - amount);
  health.invulnTimer = CONFIG.player.hitInvulnDuration;
  return applied;
}

export function healPlayer(health: PlayerHealth, amount: number): number {
  if (health.hp <= 0 || amount <= 0) return 0;
  const before = health.hp;
  health.hp = Math.min(health.maxHp, health.hp + amount);
  return health.hp - before;
}

export function healOnWaveClear(health: PlayerHealth): number {
  return healPlayer(health, CONFIG.player.waveClearHeal);
}

export function isDashInvulnerable(player: { dashTime: number; dashCooldown: number }): boolean {
  if (player.dashTime > 0) return true;
  const cfg = CONFIG.player;
  if (player.dashCooldown <= 0) return false;
  const elapsed = cfg.dashCooldown - player.dashCooldown;
  return elapsed >= 0 && elapsed <= cfg.dashInvulnDuration;
}
