import type { RecognitionResult } from './recognizer';
import type { ElementId } from './sigils';

export interface LoadoutState {
  armed: ElementId | null;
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
  return { armed: null };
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

export function armFromStroke(state: LoadoutState, result: RecognitionResult): ArmOutcome {
  if (result.element !== null) {
    const changed = armElement(state, result.element);
    return { armed: state.armed, changed, fizzled: false, score: result.score };
  }
  return { armed: state.armed, changed: false, fizzled: true, score: result.score };
}
