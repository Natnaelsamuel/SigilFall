import { CONFIG } from '../config';
import { singularity } from '../fx/lab/singularity';
import { skybreak } from '../fx/lab/skybreak';
import { starfall } from '../fx/lab/starfall';
import { stormstep } from '../fx/lab/stormstep';
import { timeFracture } from '../fx/lab/timeFracture';
import { titanHand } from '../fx/lab/titanHand';
import type { LabEffectDefinition } from '../fx/lab/labTypes';
import type { SigilId, SpellKey } from './types';

export interface SpellDefinition {
  key: SpellKey;
  id: number;
  name: string;
  sigil: SigilId;
  sigilName: string;
  cooldown: number;
  tint: number;
  accent: string;
  effect: LabEffectDefinition;
}

export const SPELLS: readonly SpellDefinition[] = [
  {
    key: 'starfall',
    id: 1,
    name: 'Starfall',
    sigil: 'triangle',
    sigilName: 'Triangle',
    cooldown: CONFIG.magic.cooldowns.starfall,
    tint: 0xff9a4a,
    accent: '#ff9a4a',
    effect: starfall,
  },
  {
    key: 'singularity',
    id: 2,
    name: 'Singularity',
    sigil: 'circle',
    sigilName: 'Circle',
    cooldown: CONFIG.magic.cooldowns.singularity,
    tint: 0xb07cff,
    accent: '#b07cff',
    effect: singularity,
  },
  {
    key: 'stormstep',
    id: 3,
    name: 'Stormstep',
    sigil: 'zigzag',
    sigilName: 'Zigzag',
    cooldown: CONFIG.magic.cooldowns.stormstep,
    tint: 0x7df9ff,
    accent: '#7df9ff',
    effect: stormstep,
  },
  {
    key: 'titanHand',
    id: 4,
    name: 'Titan Hand',
    sigil: 'square',
    sigilName: 'Square',
    cooldown: CONFIG.magic.cooldowns.titanHand,
    tint: 0xffc66b,
    accent: '#ffc66b',
    effect: titanHand,
  },
  {
    key: 'timeFracture',
    id: 5,
    name: 'Time Fracture',
    sigil: 'v',
    sigilName: 'V shape',
    cooldown: CONFIG.magic.cooldowns.timeFracture,
    tint: 0xa8ffe8,
    accent: '#a8ffe8',
    effect: timeFracture,
  },
  {
    key: 'skybreak',
    id: 6,
    name: 'Skybreak',
    sigil: 'spiral',
    sigilName: 'Spiral',
    cooldown: CONFIG.magic.cooldowns.skybreak,
    tint: 0x8fb8ff,
    accent: '#8fb8ff',
    effect: skybreak,
  },
];

export function spellByKey(key: SpellKey): SpellDefinition {
  const spell = SPELLS.find((entry) => entry.key === key);
  if (!spell) throw new Error(`Unknown spell: ${key}`);
  return spell;
}

export function spellBySigil(sigil: SigilId): SpellDefinition {
  const spell = SPELLS.find((entry) => entry.sigil === sigil);
  if (!spell) throw new Error(`Unknown sigil: ${sigil}`);
  return spell;
}
