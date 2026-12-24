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

  constructor() {
    this.overlay = requireElement('#overlay');
    this.hud = requireElement('#hud');
    this.meter = requireElement('.dash-meter');
    this.fill = requireElement('.dash-fill');
  }

  update(locked: boolean, cooldown: number, maxCooldown: number): void {
    this.overlay.classList.toggle('hidden', locked);
    this.hud.classList.toggle('hidden', !locked);

    const ready = cooldown <= 0;
    const ratio = ready ? 1 : 1 - cooldown / maxCooldown;
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(3)})`;
    this.meter.classList.toggle('ready', ready);
    this.meter.classList.toggle('cooling', !ready);
  }
}
