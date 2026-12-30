import type * as THREE from 'three';

function readGpuName(renderer: THREE.WebGLRenderer): string {
  try {
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info') as {
      UNMASKED_RENDERER_WEBGL: number;
    } | null;
    const name = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return typeof name === 'string' && name.length > 0 ? name : 'Unknown GPU';
  } catch {
    return 'Unknown GPU';
  }
}

export class PerfOverlay {
  private readonly fpsEl: HTMLElement;
  private readonly gpuEl: HTMLElement;
  private frames = 0;
  private last = performance.now();

  constructor(renderer: THREE.WebGLRenderer) {
    const fps = document.querySelector<HTMLElement>('#perf-fps');
    const gpu = document.querySelector<HTMLElement>('#perf-gpu');
    if (!fps || !gpu) throw new Error('Missing performance overlay');
    this.fpsEl = fps;
    this.gpuEl = gpu;
    this.gpuEl.textContent = `GPU: ${readGpuName(renderer)}`;
    this.gpuEl.title = this.gpuEl.textContent;
  }

  reset(): void {
    this.last = performance.now();
    this.frames = 0;
  }

  update(): void {
    this.frames++;
    const now = performance.now();
    const span = now - this.last;
    if (span < 500) return;
    const fps = (this.frames * 1000) / span;
    this.frames = 0;
    this.last = now;
    this.fpsEl.textContent = `${Math.round(fps)} FPS`;
    this.fpsEl.classList.toggle('good', fps >= 50);
    this.fpsEl.classList.toggle('warn', fps >= 30 && fps < 50);
    this.fpsEl.classList.toggle('bad', fps < 30);
  }
}
