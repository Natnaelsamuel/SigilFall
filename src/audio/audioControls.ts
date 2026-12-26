import type { AudioEngine } from './audioEngine';

export class AudioControls {
  private readonly volumeInput: HTMLInputElement | null = null;
  private readonly volumeOutput: HTMLOutputElement | null = null;
  private readonly muteButton: HTMLButtonElement | null = null;
  private readonly indicator: HTMLButtonElement | null = null;

  constructor(private readonly engine: AudioEngine) {
    if (typeof document === 'undefined') return;
    this.volumeInput = document.querySelector<HTMLInputElement>('#audio-volume');
    this.volumeOutput = document.querySelector<HTMLOutputElement>('#audio-volume-value');
    this.muteButton = document.querySelector<HTMLButtonElement>('#audio-mute');
    this.indicator = document.querySelector<HTMLButtonElement>('#audio-indicator');

    const input = this.volumeInput;
    if (input) {
      input.value = String(Math.round(engine.volume * 100));
      input.addEventListener('input', () => {
        engine.setVolume(Number(input.value) / 100);
      });
    }
    const muteButton = this.muteButton;
    if (muteButton) {
      muteButton.addEventListener('click', (event) => {
        event.stopPropagation();
        engine.toggleMute();
      });
    }
    const indicator = this.indicator;
    if (indicator) {
      indicator.addEventListener('click', (event) => {
        event.stopPropagation();
        engine.toggleMute();
      });
    }
    engine.onChange(() => this.sync());
    this.sync();
  }

  private sync(): void {
    const percent = Math.round(this.engine.volume * 100);
    if (this.volumeInput && document.activeElement !== this.volumeInput) {
      this.volumeInput.value = String(percent);
    }
    if (this.volumeOutput) this.volumeOutput.textContent = `${percent}%`;

    const muted = this.engine.muted;
    if (this.muteButton) {
      this.muteButton.textContent = muted ? 'Muted' : 'Sound On';
      this.muteButton.classList.toggle('muted', muted);
      this.muteButton.setAttribute('aria-pressed', String(muted));
    }
    if (this.indicator) {
      this.indicator.classList.toggle('muted', muted);
      this.indicator.setAttribute('aria-pressed', String(muted));
      const label = muted ? 'Unmute audio (M)' : 'Mute audio (M)';
      this.indicator.setAttribute('aria-label', label);
      this.indicator.title = label;
    }
  }
}
