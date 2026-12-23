export interface MouseDelta {
  dx: number;
  dy: number;
}

export class Input {
  locked = false;
  private keys = new Set<string>();
  private presses = new Set<string>();
  private dx = 0;
  private dy = 0;

  constructor(private element: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('mousemove', this.onMouseMove);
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

  consumeMouseDelta(): MouseDelta {
    const delta = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return delta;
  }

  requestLock(): void {
    if (this.locked) return;
    const result = this.element.requestPointerLock() as unknown as Promise<void> | undefined;
    if (result && typeof result.catch === 'function') result.catch(() => undefined);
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
    this.keys.clear();
    this.presses.clear();
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.locked) return;
    this.dx += event.movementX;
    this.dy += event.movementY;
  };

  private onLockChange = (): void => {
    this.locked = document.pointerLockElement === this.element;
    this.keys.clear();
    this.presses.clear();
    this.dx = 0;
    this.dy = 0;
  };

  private onClick = (): void => {
    this.requestLock();
  };

  private onContextMenu = (event: Event): void => {
    event.preventDefault();
  };
}
