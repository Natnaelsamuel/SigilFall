function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export class DeathOverlay {
  private readonly root: HTMLElement;
  private readonly kickerEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly waveEl: HTMLElement;
  private readonly button: HTMLButtonElement;
  private visible = false;

  constructor(onRestart: () => void) {
    this.root = requireElement('#death-overlay');
    this.kickerEl = requireElement('.death-kicker');
    this.titleEl = requireElement('.death-title');
    this.waveEl = requireElement('#death-wave');
    this.button = requireElement<HTMLButtonElement>('#restart-button');
    this.button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (this.visible) onRestart();
    });
    window.addEventListener('keydown', (event) => {
      if (!this.visible || event.repeat || document.querySelector('dialog[open]')) return;
      if (event.code === 'Enter' && event.target instanceof HTMLButtonElement) return;
      if (event.code === 'KeyR' || event.code === 'Enter') {
        event.preventDefault();
        onRestart();
      }
    });
  }

  show(wave: number, totalWaves: number): void {
    this.visible = true;
    this.root.classList.remove('victory');
    this.kickerEl.textContent = 'The sanctuary claims another';
    this.titleEl.textContent = 'You Fell';
    this.button.textContent = 'Rise Again';
    this.waveEl.textContent = `Fell on Wave ${wave} of ${totalWaves}`;
    this.root.classList.remove('hidden');
  }

  showVictory(wave: number, totalWaves: number): void {
    this.visible = true;
    this.root.classList.add('victory');
    this.kickerEl.textContent = 'The Hollow Magus falls silent';
    this.titleEl.textContent = 'Victory';
    this.button.textContent = 'Play Again';
    this.waveEl.textContent = `Sanctuary purified · Wave ${wave} / ${totalWaves}`;
    this.root.classList.remove('hidden');
  }

  hide(): void {
    this.visible = false;
    this.root.classList.remove('victory');
    this.root.classList.add('hidden');
  }
}
