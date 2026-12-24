import type { SigilId, SpellKey, StrokePoint } from './types';

export interface SigilTemplate {
  sigil: SigilId;
  spellKey: SpellKey;
  name: string;
  closed: boolean;
  symmetryDeg: number;
  raw: StrokePoint[];
}

function circlePoints(count: number): StrokePoint[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });
}

function spiralPoints(count: number): StrokePoint[] {
  const turns = 2.25;
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const angle = -Math.PI / 2 + t * turns * Math.PI * 2;
    const radius = 0.04 + t * 0.96;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

export const SIGIL_TEMPLATES: readonly SigilTemplate[] = [
  {
    sigil: 'triangle',
    spellKey: 'starfall',
    name: 'Triangle',
    closed: true,
    symmetryDeg: 120,
    raw: [
      { x: 0, y: -1 },
      { x: -0.866, y: 0.5 },
      { x: 0.866, y: 0.5 },
      { x: 0, y: -1 },
    ],
  },
  {
    sigil: 'circle',
    spellKey: 'singularity',
    name: 'Circle',
    closed: true,
    symmetryDeg: -1,
    raw: circlePoints(32),
  },
  {
    sigil: 'zigzag',
    spellKey: 'stormstep',
    name: 'Zigzag',
    closed: false,
    symmetryDeg: 0,
    raw: [
      { x: -1, y: 0.55 },
      { x: -0.67, y: -0.55 },
      { x: -0.33, y: 0.55 },
      { x: 0, y: -0.55 },
      { x: 0.33, y: 0.55 },
      { x: 0.67, y: -0.55 },
      { x: 1, y: 0.55 },
    ],
  },
  {
    sigil: 'square',
    spellKey: 'titanHand',
    name: 'Square',
    closed: true,
    symmetryDeg: 90,
    raw: [
      { x: -1, y: -1 },
      { x: 1, y: -1 },
      { x: 1, y: 1 },
      { x: -1, y: 1 },
      { x: -1, y: -1 },
    ],
  },
  {
    sigil: 'v',
    spellKey: 'timeFracture',
    name: 'V shape',
    closed: false,
    symmetryDeg: 0,
    raw: [
      { x: -1, y: -1 },
      { x: 0, y: 1 },
      { x: 1, y: -1 },
    ],
  },
  {
    sigil: 'spiral',
    spellKey: 'skybreak',
    name: 'Spiral',
    closed: false,
    symmetryDeg: -1,
    raw: spiralPoints(48),
  },
];

export function templateBySigil(sigil: SigilId): SigilTemplate | undefined {
  return SIGIL_TEMPLATES.find((template) => template.sigil === sigil);
}
