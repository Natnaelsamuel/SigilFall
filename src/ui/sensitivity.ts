import { CONFIG } from '../config';

const STORAGE_KEY = 'sigilfall.mouseSensitivity';
const MIN = 0.25;
const MAX = 2.5;
const DEFAULT = 1;

function clamp(value: number): number {
  return Math.max(MIN, Math.min(MAX, value));
}

function readStored(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT;
    const value = Number(raw);
    return Number.isFinite(value) ? clamp(value) : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export class SensitivitySlider {
  private readonly input: HTMLInputElement;
  private readonly output: HTMLOutputElement;

  constructor(onSensitivity: (sensitivity: number) => void) {
    const input = document.querySelector<HTMLInputElement>('#sensitivity');
    const output = document.querySelector<HTMLOutputElement>('#sensitivity-value');
    if (!input || !output) throw new Error('Missing sensitivity controls');
    this.input = input;
    this.output = output;
    this.input.min = String(MIN);
    this.input.max = String(MAX);
    this.input.step = '0.05';

    const apply = (multiplier: number): void => {
      const value = clamp(multiplier);
      this.input.value = value.toFixed(2);
      this.output.textContent = `${value.toFixed(2)}x`;
      onSensitivity(CONFIG.camera.sensitivity * value);
    };

    apply(readStored());

    this.input.addEventListener('input', () => {
      const value = clamp(Number(this.input.value));
      apply(value);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(value));
      } catch {
        return;
      }
    });
  }
}
