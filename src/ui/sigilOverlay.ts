import { CONFIG } from '../config';
import type { RecognitionResult } from '../magic/recognizer';
import { SIGILS, type ElementId, type Point } from '../magic/sigils';

interface Feedback {
  text: string;
  color: string;
  time: number;
  duration: number;
}

export class SigilOverlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private feedback: Feedback | null = null;
  private width = 0;
  private height = 0;
  private dpr = 1;

  constructor() {
    const canvas = document.querySelector<HTMLCanvasElement>('#sigil-layer');
    if (!canvas) throw new Error('Missing #sigil-layer');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.canvas = canvas;
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  showResult(result: RecognitionResult): void {
    if (result.element !== null) {
      const def = SIGILS[result.element];
      this.feedback = {
        text: `${def.name.toUpperCase()} ARMED`,
        color: def.cssColor,
        time: CONFIG.magic.feedbackDuration,
        duration: CONFIG.magic.feedbackDuration,
      };
    } else {
      const duration = CONFIG.magic.feedbackDuration * 0.75;
      this.feedback = { text: 'FIZZLE', color: '#8fa6c6', time: duration, duration };
    }
  }

  render(stroke: readonly Point[], preview: ElementId | null, dt: number): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (stroke.length > 1) this.drawStroke(stroke, preview);

    if (this.feedback) {
      this.feedback.time -= dt;
      if (this.feedback.time <= 0) {
        this.feedback = null;
      } else {
        this.drawFeedback(this.feedback);
      }
    }
  }

  private drawStroke(stroke: readonly Point[], preview: ElementId | null): void {
    const ctx = this.ctx;
    const color = preview !== null ? SIGILS[preview].cssColor : '#d9f3ff';
    const ox = this.width / 2;
    const oy = this.height / 2;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox + stroke[0].x, oy + stroke[0].y);
    for (let i = 1; i < stroke.length; i++) {
      ctx.lineTo(ox + stroke[i].x, oy + stroke[i].y);
    }
    ctx.strokeStyle = color;
    ctx.shadowColor = color;

    ctx.globalAlpha = 0.42;
    ctx.shadowBlur = 30;
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.globalAlpha = 0.9;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  private drawFeedback(feedback: Feedback): void {
    const ctx = this.ctx;
    const progress = Math.max(0, Math.min(1, feedback.time / feedback.duration));
    const alpha = Math.min(1, progress * 3);
    const rise = (1 - progress) * 16;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = feedback.color;
    ctx.shadowColor = feedback.color;
    ctx.shadowBlur = 26;
    ctx.fillText(feedback.text, this.width / 2, this.height * 0.3 - rise);
    ctx.shadowBlur = 8;
    ctx.fillText(feedback.text, this.width / 2, this.height * 0.3 - rise);
    ctx.restore();
  }
}
