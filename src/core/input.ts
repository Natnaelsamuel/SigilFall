export interface MouseDelta {
  dx: number;
  dy: number;
}

export class Input {
  locked = false;
  private drawing = false;
  private clickQueued = false;
  private keys = new Set<string>();
  private presses = new Set<string>();
  private dx = 0;
  private dy = 0;
  private readonly strokeDeltas: MouseDelta[] = [];

  constructor(private element: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onLockChange);
    element.addEventListener('click', this.onClick);
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  consumePress(code: string): boolean {
    if (!this.presses.has(code)) return false;
    this.presses.delete(code);
    return true;
  }

  isDrawing(): boolean {
    return this.drawing;
  }

  consumeClick(): boolean {
    if (!this.clickQueued) return false;
    this.clickQueued = false;
    return true;
  }

  consumeMouseDelta(): MouseDelta {
    const delta = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return delta;
  }

  get hasStrokeSamples(): boolean {
    return this.strokeDeltas.length > 0;
  }

  drainStroke(add: (dx: number, dy: number) => void): void {
    for (const delta of this.strokeDeltas) add(delta.dx, delta.dy);
    this.strokeDeltas.length = 0;
  }

  requestLock(): void {
    if (this.locked) return;
    try {
      const result = this.element.requestPointerLock({
        unadjustedMovement: true,
      } as PointerLockOptions) as unknown as Promise<void> | undefined;
      if (result && typeof result.catch === 'function') {
        result.catch(() => {
          const fallback = this.element.requestPointerLock() as unknown as Promise<void> | undefined;
          if (fallback && typeof fallback.catch === 'function') fallback.catch(() => undefined);
        });
      }
    } catch {
      const fallback = this.element.requestPointerLock() as unknown as Promise<void> | undefined;
      if (fallback && typeof fallback.catch === 'function') fallback.catch(() => undefined);
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    this.keys.add(event.code);
    this.presses.add(event.code);
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private onBlur = (): void => {
    if (this.locked) document.exitPointerLock();
    this.strokeDeltas.length = 0;
    this.keys.clear();
    this.presses.clear();
    this.drawing = false;
    this.clickQueued = false;
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.locked) return;
    const mx = event.movementX;
    const my = event.movementY;
    // Ignore rare Chromium pointer-lock edge-wrap spikes (> 220 px in one event)
    if (Math.abs(mx) > 220 || Math.abs(my) > 220) return;
    // Camera look stays at normal sensitivity in slow motion. The recognizer
    // also needs the individual samples, including turns within a single frame.
    this.dx += mx;
    this.dy += my;
    if (this.drawing) this.strokeDeltas.push({ dx: mx, dy: my });
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (!this.locked) return;
    if (event.button === 2) {
      event.preventDefault();
      this.drawing = true;
      this.strokeDeltas.length = 0;
    } else if (event.button === 0) {
      this.clickQueued = true;
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button !== 2) return;
    this.drawing = false;
  };

  private onLockChange = (): void => {
    this.locked = document.pointerLockElement === this.element;
    this.keys.clear();
    this.presses.clear();
    this.drawing = false;
    this.clickQueued = false;
    this.dx = 0;
    this.dy = 0;
    this.strokeDeltas.length = 0;
  };

  private onClick = (): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    this.requestLock();
  };

  private onContextMenu = (event: Event): void => {
    event.preventDefault();
  };
}
