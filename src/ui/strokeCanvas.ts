import { drawDial } from './focusDial';
import type { StrokePoint } from '../magic/types';

export class StrokeCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private drawing = false;
  private sealed = false;
  private openedAt = 0;
  private fading: StrokePoint[] = [];
  private fadeAlpha = 0;
  private fadeColor = '#9fe8ff';

  constructor() {
    const canvas = document.querySelector<HTMLCanvasElement>('#stroke-canvas');
    if (!canvas) throw new Error('Missing #stroke-canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Missing 2D context');
    this.canvas = canvas;
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private resize = (): void => {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  draw(points: StrokePoint[], color: string, label: string, time: number): void {
    if (!this.drawing) this.openedAt = time;
    this.drawing = true;
    this.sealed = false;
    this.fading = [];
    this.fadeAlpha = 0;
    this.render(points, color, label, time, 1);
  }

  end(points: StrokePoint[], color: string, sealed: boolean): void {
    this.sealed = sealed;
    this.drawing = false;
    this.fading = points.slice();
    this.fadeAlpha = 1;
    this.fadeColor = color;
  }

  clear(): void {
    if (!this.drawing && !this.fading.length) return;
    this.drawing = false;
    this.fading = [];
    this.fadeAlpha = 0;
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  update(dt: number, time: number): void {
    if (this.drawing) return;
    if (this.fading.length > 0 && this.fadeAlpha > 0) {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt / 0.32);
      if (this.fadeAlpha > 0) {
        this.render(this.fading, this.fadeColor, '', time, this.fadeAlpha);
      } else {
        this.fading = [];
        this.ctx.clearRect(0, 0, this.width, this.height);
      }
    }
  }

  private render(points: StrokePoint[], color: string, label: string, time: number, alpha: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (points.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (this.drawing || this.sealed) {
      const open = 1 - Math.exp(-12 * (time - this.openedAt));
      drawDial(ctx, this.width, this.height, time, color, open, this.sealed ? 1 - alpha : 0);
    }

    const trace = (): void => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      if (points.length === 2) {
        ctx.lineTo(points[1].x, points[1].y);
        return;
      }
      for (let i = 1; i < points.length - 1; i++) {
        const p = points[i];
        const next = points[i + 1];
        ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
    };

    trace();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.26 * alpha;
    ctx.lineWidth = 11;
    ctx.stroke();

    trace();
    ctx.globalAlpha = 0.85 * alpha;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    trace();
    ctx.strokeStyle = '#f4fcff';
    ctx.globalAlpha = 0.72 * alpha;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const last = points[points.length - 1];
    const pulse = 0.75 + 0.25 * Math.sin(time * 9);
    ctx.globalAlpha = 0.3 * alpha * pulse;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(last.x, last.y, 13 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.95 * alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(last.x, last.y, 3.4, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.9 * alpha;
      ctx.fillStyle = color;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      const x = Math.min(this.width - 90, Math.max(12, last.x + 20));
      const y = Math.min(this.height - 16, Math.max(22, last.y - 18));
      ctx.fillText(label.toUpperCase(), x, y);
    }
    ctx.restore();
  }
}
