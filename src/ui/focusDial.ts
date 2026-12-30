// Thin engraved rings and moving grains use the existing stroke canvas.
// This time is independent of the world's time scale.
export function drawDial(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  time: number, color: string, open: number, release: number,
): void {
  const turn = Math.PI * 2;
  const radius = Math.min(width, height) * 0.236 * (0.82 + open * 0.18 + release * 0.34);
  const strength = open * (1 - release);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1;
  ctx.globalAlpha = strength * 0.39;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, turn);
  ctx.stroke();
  ctx.rotate(time * 0.085);
  ctx.globalAlpha = strength * 0.55;
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    ctx.rotate(turn / 72);
    ctx.moveTo(radius + 3, 0);
    ctx.lineTo(radius + (i % 6 ? 6 : 12), 0);
  }
  ctx.stroke();
  ctx.rotate(-time * 0.21);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(turn / 6);
    ctx.globalAlpha = strength * 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 10, 0.065, turn / 6 - 0.065);
    ctx.stroke();
    ctx.globalAlpha = strength * 0.9;
    ctx.beginPath();
    ctx.moveTo(radius - 22, 0);
    ctx.lineTo(radius - 9, -3);
    ctx.lineTo(radius - 4, 0);
    ctx.lineTo(radius - 9, 3);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const drift = (i * 0.618 + time * 0.31) % 1;
    const r = radius * (1.06 + 0.46 * (1 - drift) + release * (0.4 + drift));
    ctx.rotate(2.4);
    ctx.globalAlpha = strength * Math.sin(drift * Math.PI) * 0.8;
    ctx.fillRect(r, 0, 1.5 + 8 * release, 1.35);
  }
  ctx.restore();
}
