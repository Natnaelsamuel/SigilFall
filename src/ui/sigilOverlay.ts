import { CONFIG } from '../config';
import type { RecognitionResult } from '../magic/recognizer';
import { SIGILS, type ElementId, type Point } from '../magic/sigils';

interface Feedback { text: string; color: string; time: number; duration: number; }
interface ArmEffect { element: ElementId; time: number; duration: number; }

function withAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class SigilOverlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private feedback: Feedback | null = null;
  private armEffect: ArmEffect | null = null;
  private elapsed = 0;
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
      this.armEffect = {
        element: result.element,
        time: CONFIG.magic.armEffectDuration,
        duration: CONFIG.magic.armEffectDuration,
      };
    } else {
      const duration = CONFIG.magic.feedbackDuration * 0.75;
      this.feedback = { text: 'FIZZLE', color: '#8fa6c6', time: duration, duration };
    }
  }

  showMessage(text: string, color = '#bfe4ff'): void {
    const duration = CONFIG.magic.feedbackDuration * 0.7;
    this.feedback = { text, color, time: duration, duration };
  }

  render(stroke: readonly Point[], preview: ElementId | null, dt: number): void {
    this.elapsed += dt;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (stroke.length > 1) this.drawStroke(stroke, preview);

    if (this.armEffect) {
      this.armEffect.time -= dt;
      if (this.armEffect.time <= 0) {
        this.armEffect = null;
      } else {
        this.drawArmEffect(this.armEffect);
      }
    }

    if (this.feedback) {
      this.feedback.time -= dt;
      if (this.feedback.time <= 0) {
        this.feedback = null;
      } else {
        this.drawFeedback(this.feedback);
      }
    }
  }
  private traceStroke(
    ctx: CanvasRenderingContext2D,
    stroke: readonly Point[],
    ox: number,
    oy: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(ox + stroke[0].x, oy + stroke[0].y);
    if (stroke.length === 2) {
      ctx.lineTo(ox + stroke[1].x, oy + stroke[1].y);
      return;
    }
    for (let i = 1; i < stroke.length - 1; i++) {
      const cx = ox + stroke[i].x;
      const cy = oy + stroke[i].y;
      const mx = ox + (stroke[i].x + stroke[i + 1].x) / 2;
      const my = oy + (stroke[i].y + stroke[i + 1].y) / 2;
      ctx.quadraticCurveTo(cx, cy, mx, my);
    }
    const last = stroke[stroke.length - 1];
    ctx.lineTo(ox + last.x, oy + last.y);
  }
  private drawStroke(stroke: readonly Point[], preview: ElementId | null): void {
    const ctx = this.ctx;
    const color = preview !== null ? SIGILS[preview].cssColor : '#d9f3ff';
    const ox = this.width / 2;
    const oy = this.height / 2;
    const pulse = 0.85 + 0.15 * Math.sin(this.elapsed * 7);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.shadowColor = color;

    ctx.globalAlpha = 0.36 * pulse;
    ctx.shadowBlur = 34;
    ctx.lineWidth = 11;
    this.traceStroke(ctx, stroke, ox, oy);
    ctx.stroke();

    ctx.globalAlpha = 0.9;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 4.2;
    this.traceStroke(ctx, stroke, ox, oy);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    this.traceStroke(ctx, stroke, ox, oy);
    ctx.stroke();

    const tip = stroke[stroke.length - 1];
    const tx = ox + tip.x;
    const ty = oy + tip.y;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(tx, ty, 5 + 1.2 * Math.sin(this.elapsed * 10), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  private drawArmEffect(effect: ArmEffect): void {
    const def = SIGILS[effect.element];
    const p = 1 - effect.time / effect.duration;
    const ease = 1 - Math.pow(1 - p, 3);
    const fade = Math.pow(1 - p, 1.4);
    const rotation = (1 - ease) * -0.75 + p * 0.18;
    const scale = 190 + ease * 95;
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(this.width / 2, this.height / 2);
    ctx.globalCompositeOperation = 'lighter';

    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 260);
    glow.addColorStop(0, withAlpha(def.cssColor, 0.26 * fade));
    glow.addColorStop(1, withAlpha(def.cssColor, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 260, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = fade * 0.85;
    ctx.strokeStyle = def.cssColor;
    ctx.shadowColor = def.cssColor;
    ctx.shadowBlur = 24;
    ctx.lineWidth = 3.5 * (1 - ease) + 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 58 + ease * 168, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    const points = def.points;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    if (def.closed) ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = def.cssColor;
    ctx.shadowColor = def.cssColor;

    ctx.globalAlpha = fade * 0.5;
    ctx.shadowBlur = 30;
    ctx.lineWidth = 0.08;
    ctx.stroke();

    ctx.globalAlpha = fade;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 0.032;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = fade * 0.85;
    ctx.shadowBlur = 4;
    ctx.lineWidth = 0.012;
    ctx.stroke();
    ctx.restore();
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
