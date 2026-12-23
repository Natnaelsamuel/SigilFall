export type FrameCallback = (dt: number, elapsed: number) => void;

export class Loop {
  private raf = 0;
  private last = 0;
  private elapsed = 0;
  private running = false;

  constructor(private readonly callback: FrameCallback) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(Math.max((now - this.last) / 1000, 0), 0.05);
    this.last = now;
    this.elapsed += dt;
    this.callback(dt, this.elapsed);
    this.raf = requestAnimationFrame(this.tick);
  };
}
