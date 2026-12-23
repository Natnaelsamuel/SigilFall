import { SIGILS, type ElementId } from '../magic/sigils';

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export class Hud {
  private readonly overlay: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly meter: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly armedCard: HTMLElement;
  private readonly armedName: HTMLElement;
  private lastArmed: ElementId | null = null;

  constructor() {
    this.overlay = requireElement('#overlay');
    this.hud = requireElement('#hud');
    this.meter = requireElement('.dash-meter');
    this.fill = requireElement('.dash-fill');
    this.armedCard = requireElement('.armed-card');
    this.armedName = requireElement('.armed-name');
  }

  update(
    locked: boolean,
    cooldown: number,
    maxCooldown: number,
    armed: ElementId | null,
    drawing: boolean,
  ): void {
    this.overlay.classList.toggle('hidden', locked);
    this.hud.classList.toggle('hidden', !locked);
    this.hud.classList.toggle('slow-time', locked && drawing);

    const ready = cooldown <= 0;
    const ratio = ready ? 1 : 1 - cooldown / maxCooldown;
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(3)})`;
    this.meter.classList.toggle('ready', ready);
    this.meter.classList.toggle('cooling', !ready);

    const def = armed !== null ? SIGILS[armed] : null;
    this.armedName.textContent = def ? def.name : 'None';
    this.armedCard.classList.toggle('empty', def === null);
    this.armedCard.style.setProperty('--element-color', def ? def.cssColor : '#6f82a0');

    if (armed !== this.lastArmed) {
      this.lastArmed = armed;
      if (armed !== null) {
        this.armedCard.classList.remove('pulse');
        void this.armedCard.offsetWidth;
        this.armedCard.classList.add('pulse');
      }
    }
  }
}
