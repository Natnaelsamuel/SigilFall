import { CONFIG } from '../config';

export interface TimeScaleState {
  scale: number;
}

export function createTimeScale(): TimeScaleState {
  return { scale: 1 };
}

export function timeScaleFor(drawing: boolean): number {
  return drawing ? CONFIG.magic.slowTimeScale : 1;
}

export function updateTimeScale(state: TimeScaleState, drawing: boolean, dt: number): number {
  const target = timeScaleFor(drawing);
  const rate = drawing ? CONFIG.magic.slowEnterRate : CONFIG.magic.slowExitRate;
  const blend = 1 - Math.exp(-rate * Math.max(0, dt));
  state.scale += (target - state.scale) * blend;
  if (Math.abs(target - state.scale) < 0.0005) state.scale = target;
  return state.scale;
}

export function scaleDt(dt: number, drawing: boolean): number {
  return dt * timeScaleFor(drawing);
}
