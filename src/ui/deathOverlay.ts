function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export class DeathOverlay {
  private readonly root: HTMLElement;
  private readonly waveEl: HTMLElement;
  private readonly button: HTMLButtonElement;
  private visible = false;

  constructor(onRestart: () => void) {
    this.root = requireElement('#death-overlay');
    this.waveEl = requireElement('#death-wave');
    this.button = requireElement<HTMLButtonElement>('#restart-button');
    this.button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (this.visible) onRestart();
    });
    window.addEventListener('keydown', (event) => {
      if (!this.visible || event.repeat) return;
      if (event.code === 'KeyR' || event.code === 'Enter') {
        event.preventDefault();
        onRestart();
      }
    });
  }

  show(wave: number, totalWaves: number): void {
    this.visible = true;
    this.waveEl.textContent = `Fell on Wave ${wave} of ${totalWaves}`;
    this.root.classList.remove('hidden');
  }

  hide(): void {
    this.visible = false;
    this.root.classList.add('hidden');
  }
}
