import { CONFIG } from '../config';
import type { Point } from './sigils';

export class StrokeBuilder {
  private points: Point[] = [];
  private x = 0;
  private y = 0;
  private drawing = false;

  get active(): boolean {
    return this.drawing;
  }

  begin(): void {
    this.drawing = true;
    this.x = 0;
    this.y = 0;
    this.points = [{ x: 0, y: 0 }];
  }

  addDelta(dx: number, dy: number): void {
    if (!this.drawing) return;
    this.x += dx;
    this.y += dy;
    const last = this.points[this.points.length - 1];
    if (Math.hypot(this.x - last.x, this.y - last.y) >= CONFIG.magic.minPointSpacing) {
      this.points.push({ x: this.x, y: this.y });
    }
  }

  snapshot(): readonly Point[] {
    return this.points;
  }

  end(): Point[] {
    const result = this.points;
    this.points = [];
    this.drawing = false;
    return result;
  }

  cancel(): void {
    this.points = [];
    this.drawing = false;
  }
}
