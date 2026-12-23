import { CONFIG } from '../config';
import { FORM_KEYS, type FormId } from './forms';
import type { RecognitionResult } from './recognizer';
import type { ElementId } from './sigils';

export interface LoadoutState {
  armed: ElementId | null;
  form: FormId;
  mana: number;
}

export interface ArmOutcome {
  armed: ElementId | null;
  changed: boolean;
  fizzled: boolean;
  score: number;
}

export const DIRECT_ARM_KEYS: Readonly<Record<string, ElementId>> = {
  KeyZ: 'fire',
  KeyX: 'frost',
  KeyC: 'storm',
  KeyV: 'stone',
};

export function createLoadout(): LoadoutState {
  return { armed: null, form: 'bolt', mana: CONFIG.mana.max };
}

export function armElement(state: LoadoutState, element: ElementId): boolean {
  const changed = state.armed !== element;
  state.armed = element;
  return changed;
}

export function armDirectKey(state: LoadoutState, code: string): ElementId | null {
  const element = DIRECT_ARM_KEYS[code];
  if (!element) return null;
  armElement(state, element);
  return element;
}

export function armForm(state: LoadoutState, form: FormId): boolean {
  const changed = state.form !== form;
  state.form = form;
  return changed;
}

export function armFormKey(state: LoadoutState, code: string): FormId | null {
  const form = FORM_KEYS[code];
  if (!form) return null;
  armForm(state, form);
  return form;
}

export function armFromStroke(state: LoadoutState, result: RecognitionResult): ArmOutcome {
  if (result.element !== null) {
    const changed = armElement(state, result.element);
    return { armed: state.armed, changed, fizzled: false, score: result.score };
  }
  return { armed: state.armed, changed: false, fizzled: true, score: result.score };
}
