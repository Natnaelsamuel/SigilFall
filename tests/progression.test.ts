import { describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../src/config';
import { expandWave } from '../src/enemies/waves';
import { SPELLS } from '../src/magic/spells';
import {
  gainXp, learn, MAX_LEVEL, MAX_XP, progress, restoreProfile, TALENTS, talentState, xpForLevel, type Profile,
} from '../src/progression/profile';
import { LocalProgress, SAVE_KEY } from '../src/progression/save';

const fresh: Profile = { xp: 0, learned: [] };

describe('Permanent progression', () => {
  it('starts with a choice, then levels by the first wave clear', () => {
    const rewards = CONFIG.progression.xp;
    const kills = expandWave(CONFIG.enemies.waves[0]).reduce((sum, enemy) => sum + rewards[enemy], 0);
    expect(progress(fresh)).toMatchObject({ level: 1, points: 1, fraction: 0 });
    expect(progress(gainXp(fresh, kills))).toMatchObject({ level: 1, earned: 50 });
    expect(progress(gainXp(fresh, kills + rewards.wave))).toMatchObject({ level: 2, points: 2, earned: 10 });
  });

  it('permits either fork, requires both for mastery, and prevents double spending', () => {
    const first = learn(fresh, 'starfall', 'reach');
    expect(learn(first, 'starfall', 'reach')).toBe(first);
    expect(learn(first, 'starfall', 'power')).toBe(first);
    const leveled = gainXp(first, xpForLevel(3));
    expect(learn(leveled, 'starfall', 'mastery')).toBe(leveled);
    const both = learn(leveled, 'starfall', 'power');
    expect(talentState(both, 'starfall', 'mastery')).toBe('available');
    expect(talentState(both, 'skybreak', 'mastery')).toBe('locked');
    expect(progress(learn(both, 'starfall', 'mastery')).points).toBe(0);
  });

  it('handles every level boundary and caps when the entire tree is affordable', () => {
    for (let level = 2; level <= MAX_LEVEL; level++) {
      const xp = xpForLevel(level);
      expect(progress(gainXp(fresh, xp - 1)).level).toBe(level - 1);
      expect(progress(gainXp(fresh, xp)).level).toBe(level);
    }
    let profile = gainXp(fresh, MAX_XP + 500);
    expect(profile.xp).toBe(MAX_XP);
    for (const spell of SPELLS) {
      for (const talent of TALENTS) profile = learn(profile, spell.key, talent);
    }
    expect(profile.learned).toHaveLength(18);
    expect(progress(profile)).toMatchObject({ points: 0, fraction: 1, goal: 0 });
    expect(gainXp(profile, 50)).toBe(profile);
  });

  it('rejects invalid rewards and reconstructs only affordable, legal purchases', () => {
    for (const amount of [-5, NaN, 0, 2.5, Infinity]) expect(gainXp(fresh, amount)).toBe(fresh);
    expect(restoreProfile('100', null)).toEqual(fresh);
    expect(restoreProfile(60, [
      false, 'toString.power', 'starfall.mastery', 'starfall.power', 'starfall.power',
      'bogus', 'skybreak.invalid', 'skybreak.reach', 'stormstep.power',
    ])).toEqual({ xp: 60, learned: ['starfall.power', 'skybreak.reach'] });
  });
});

describe('Local saves', () => {
  it('preserves XP, purchases and refunds across reloads', () => {
    const data = new Map<string, string>();
    const storage = () => ({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
    });
    const save = new LocalProgress(storage);
    const spent = learn(gainXp(fresh, 80), 'titanHand', 'power');
    save.update(spent);
    expect(JSON.parse(data.get(SAVE_KEY)!)).toEqual({ version: 1, ...spent });
    const reloaded = new LocalProgress(storage);
    expect(reloaded.profile).toEqual(spent);
    reloaded.update({ xp: spent.xp, learned: [] });
    expect(progress(new LocalProgress(storage).profile)).toMatchObject({ level: 2, points: 2 });
  });

  it.each(['{broken', '{"version":2,"xp":350}'])('protects an unreadable or newer save (%s)', raw => {
    const setItem = vi.fn();
    const save = new LocalProgress(() => ({ getItem: () => raw, setItem }));
    expect(save.profile).toEqual(fresh);
    save.update(gainXp(fresh, 30));
    expect(save.status).toContain('Session only');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('keeps progress in memory if storage is unavailable or fills up', () => {
    const denied = () => { throw new Error('blocked'); };
    for (const save of [new LocalProgress(denied), new LocalProgress(() => ({ getItem: () => null, setItem: denied }))]) {
      save.update(gainXp(fresh, 70));
      save.update(learn(save.profile, 'singularity', 'power'));
      expect(save.profile).toEqual({ xp: 70, learned: ['singularity.power'] });
      expect(save.status).toContain('Session only');
    }
  });
});
