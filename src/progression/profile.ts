import { CONFIG } from '../config';
import type { SpellKey } from '../magic/types';

export const TALENTS = ['power', 'reach', 'mastery'] as const;
export type Talent = typeof TALENTS[number];
export type TalentId = `${SpellKey}.${Talent}`;
export type SpellTalents = Readonly<Record<Talent, boolean>>;
export const NO_TALENTS: SpellTalents = { power: false, reach: false, mastery: false };

export interface Profile {
  readonly xp: number;
  readonly learned: readonly TalentId[];
}

const spells = Object.keys(CONFIG.progression.talents) as SpellKey[];
export const MAX_LEVEL = spells.length * TALENTS.length;
const { firstLevelXp, xpStep } = CONFIG.progression;

export function xpForLevel(level: number): number {
  const steps = level - 1;
  return steps * firstLevelXp + steps * (steps - 1) * xpStep / 2;
}

export const MAX_XP = xpForLevel(MAX_LEVEL);

export function progress(profile: Profile) {
  let level = 1;
  while (level < MAX_LEVEL && profile.xp >= xpForLevel(level + 1)) level++;
  const start = xpForLevel(level);
  const goal = level === MAX_LEVEL ? 0 : xpForLevel(level + 1) - start;
  const earned = profile.xp - start;
  return {
    level, earned, goal, points: level - profile.learned.length,
    fraction: goal ? earned / goal : 1,
  };
}

export function talentsFor(profile: Profile, spell: SpellKey): SpellTalents {
  return {
    power: profile.learned.includes(`${spell}.power`),
    reach: profile.learned.includes(`${spell}.reach`),
    mastery: profile.learned.includes(`${spell}.mastery`),
  };
}

export function talentState(profile: Profile, spell: SpellKey, talent: Talent) {
  const known = talentsFor(profile, spell);
  if (known[talent]) return 'learned';
  if (talent === 'mastery' && !(known.power && known.reach)) return 'locked';
  return progress(profile).points > 0 ? 'available' : 'unfunded';
}

export function learn(profile: Profile, spell: SpellKey, talent: Talent): Profile {
  if (talentState(profile, spell, talent) !== 'available') return profile;
  return { xp: profile.xp, learned: [...profile.learned, `${spell}.${talent}`] };
}

export function gainXp(profile: Profile, amount: number): Profile {
  if (!Number.isSafeInteger(amount) || amount <= 0 || profile.xp >= MAX_XP) return profile;
  return { ...profile, xp: Math.min(MAX_XP, profile.xp + amount) };
}

// Validate by replaying legal purchases. Never trust stored levels or point totals.
export function restoreProfile(xp: unknown, learned: unknown): Profile {
  let profile: Profile = {
    xp: typeof xp === 'number' && Number.isSafeInteger(xp) ? Math.max(0, Math.min(xp, MAX_XP)) : 0,
    learned: [],
  };
  if (!Array.isArray(learned)) return profile;
  for (const id of learned) {
    if (typeof id !== 'string') continue;
    const spell = spells.find(key => id.startsWith(key + '.'));
    const talent = TALENTS.find(key => id === `${spell}.${key}`);
    if (spell && talent) profile = learn(profile, spell, talent);
    if (!progress(profile).points) break;
  }
  return profile;
}
