export const DURATION = 3.4;
export const WINDUP_END = 0.55;
export const RELEASE_END = 1.45;
export const DEEP = 0x1b5cff;
export const HOT = 0x4fe8ff;
export const PALE = 0xeaffff;
export const STRIKE_FRACTIONS = [0.22, 0.42, 0.62, 0.81, 1.0] as const;

export function hitTimeFor(fraction: number): number {
  const q = 1 - Math.pow(1 - fraction, 1 / 3);
  return WINDUP_END + q * (RELEASE_END - WINDUP_END);
}
