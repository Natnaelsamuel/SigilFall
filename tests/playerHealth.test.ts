import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  createPlayerHealth,
  damagePlayer,
  healOnWaveClear,
  healPlayer,
  isDashInvulnerable,
  isPlayerDead,
  tickPlayerHealth,
} from '../src/player/health';

describe('player health', () => {
  it('starts at 100 max HP', () => {
    const health = createPlayerHealth();
    expect(health.hp).toBe(100);
    expect(health.maxHp).toBe(CONFIG.player.maxHealth);
    expect(health.invulnTimer).toBe(0);
    expect(isPlayerDead(health)).toBe(false);
  });

  it('applies damage and grants brief hit invulnerability', () => {
    const health = createPlayerHealth();
    expect(damagePlayer(health, 25)).toBe(25);
    expect(health.hp).toBe(75);
    expect(health.invulnTimer).toBeCloseTo(CONFIG.player.hitInvulnDuration);

    expect(damagePlayer(health, 10)).toBe(0);
    expect(health.hp).toBe(75);

    tickPlayerHealth(health, CONFIG.player.hitInvulnDuration * 0.5);
    expect(damagePlayer(health, 10)).toBe(0);
    tickPlayerHealth(health, CONFIG.player.hitInvulnDuration);
    expect(health.invulnTimer).toBe(0);

    expect(damagePlayer(health, 10)).toBe(10);
    expect(health.hp).toBe(65);
  });

  it('ignores damage during a Space dash and its invulnerability window', () => {
    const health = createPlayerHealth();
    expect(damagePlayer(health, 20, true)).toBe(0);
    expect(health.hp).toBe(100);
    expect(health.invulnTimer).toBe(0);

    expect(isDashInvulnerable({ dashTime: 0.1, dashCooldown: CONFIG.player.dashCooldown })).toBe(true);
    expect(isDashInvulnerable({ dashTime: 0, dashCooldown: CONFIG.player.dashCooldown })).toBe(true);
    expect(
      isDashInvulnerable({
        dashTime: 0,
        dashCooldown: CONFIG.player.dashCooldown - CONFIG.player.dashInvulnDuration * 0.5,
      }),
    ).toBe(true);
    expect(
      isDashInvulnerable({
        dashTime: 0,
        dashCooldown: CONFIG.player.dashCooldown - CONFIG.player.dashInvulnDuration - 0.05,
      }),
    ).toBe(false);
    expect(isDashInvulnerable({ dashTime: 0, dashCooldown: 0 })).toBe(false);
  });

  it('dies at zero HP and cannot be healed while dead', () => {
    const health = createPlayerHealth();
    expect(damagePlayer(health, 500)).toBe(100);
    expect(health.hp).toBe(0);
    expect(isPlayerDead(health)).toBe(true);
    expect(damagePlayer(health, 10)).toBe(0);
    expect(healOnWaveClear(health)).toBe(0);
    expect(health.hp).toBe(0);
  });

  it('restores 30 HP per cleared wave without exceeding max HP', () => {
    const health = createPlayerHealth();
    damagePlayer(health, 50);
    tickPlayerHealth(health, 10);
    expect(healOnWaveClear(health)).toBe(CONFIG.player.waveClearHeal);
    expect(health.hp).toBe(80);
    expect(healOnWaveClear(health)).toBe(20);
    expect(health.hp).toBe(100);
    expect(healPlayer(health, 30)).toBe(0);
  });
});
