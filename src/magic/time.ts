import { CONFIG } from '../config';

export function timeScaleFor(drawing: boolean): number {
  return drawing ? CONFIG.magic.slowTimeScale : 1;
}

export function scaleDt(dt: number, drawing: boolean): number {
  return dt * timeScaleFor(drawing);
}
