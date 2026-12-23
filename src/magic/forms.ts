import { CONFIG } from '../config';

export type FormId = 'bolt' | 'nova' | 'wall';

export interface FormDefinition {
  id: FormId;
  name: string;
  manaCost: number;
  description: string;
}

export const FORM_ORDER: readonly FormId[] = ['bolt', 'nova', 'wall'];

export const FORMS: Record<FormId, FormDefinition> = {
  bolt: {
    id: 'bolt',
    name: 'Bolt',
    manaCost: CONFIG.forms.bolt.manaCost,
    description: 'Fast projectile',
  },
  nova: {
    id: 'nova',
    name: 'Nova',
    manaCost: CONFIG.forms.nova.manaCost,
    description: '6 m ring around you',
  },
  wall: {
    id: 'wall',
    name: 'Wall',
    manaCost: CONFIG.forms.wall.manaCost,
    description: '6 m barrier, 5 s',
  },
};

export const FORM_KEYS: Readonly<Record<string, FormId>> = {
  Digit1: 'bolt',
  Digit2: 'nova',
  Digit3: 'wall',
};
