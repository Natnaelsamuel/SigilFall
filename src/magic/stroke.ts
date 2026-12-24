import { CONFIG } from '../config';
import type { StrokePoint } from './types';

export class StrokeBuilder {
  readonly points: StrokePoint[] = [];
  private x = 0;
  private y = 0;

  start(x: number, y: number): void {
    this.points.length = 0;
    this.x = x;
    this.y = y;
    this.points.push({ x, y });
  }

  addDelta(dx: number, dy: number): void {
    this.x += dx;
    this.y += dy;
    const last = this.points[this.points.length - 1];
    if (!last) {
      this.points.push({ x: this.x, y: this.y });
      return;
    }
    const minDist = CONFIG.magic.minPointDistance;
    if (Math.hypot(this.x - last.x, this.y - last.y) >= minDist) {
      this.points.push({ x: this.x, y: this.y });
    }
  }

  snapshot(): StrokePoint[] {
    return this.points.slice();
  }
}
