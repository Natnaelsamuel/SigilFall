import { singularity } from './singularity';
import { skybreak } from './skybreak';
import { starfall } from './starfall';
import { stormstep } from './stormstep';
import { timeFracture } from './timeFracture';
import { titanHand } from './titanHand';
import type { LabEffectDefinition } from './labTypes';

export const LAB_EFFECTS: readonly LabEffectDefinition[] = [
  starfall,
  singularity,
  stormstep,
  titanHand,
  timeFracture,
  skybreak,
];
