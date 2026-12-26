import * as THREE from 'three';
import type { GraphicsQuality, PostFx } from './postFx';

const STORAGE_KEY = 'sigilfall.graphicsQuality';

function readStored(): GraphicsQuality {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'low' ? 'low' : 'high';
  } catch {
    return 'high';
  }
}

export class GraphicsSettings {
  private current: GraphicsQuality;
  private readonly buttons: HTMLButtonElement[];

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly postFx: PostFx,
  ) {
    this.buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.quality-toggle button[data-quality]'),
    );
    this.current = readStored();
    for (const button of this.buttons) {
      button.addEventListener('click', () => {
        const quality = button.dataset.quality;
        if (quality === 'low' || quality === 'high') this.setQuality(quality);
      });
    }
    this.apply();
  }

  get quality(): GraphicsQuality {
    return this.current;
  }

  setQuality(quality: GraphicsQuality): void {
    if (quality === this.current) {
      this.syncButtons();
      return;
    }
    this.current = quality;
    try {
      window.localStorage.setItem(STORAGE_KEY, quality);
    } catch {}
    this.apply();
  }

  private apply(): void {
    const high = this.current === 'high';
    const pixelRatio = high ? Math.min(window.devicePixelRatio || 1, 1.35) : 1;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = high;
    this.renderer.shadowMap.needsUpdate = true;

    this.scene.traverse((obj) => {
      const holder = obj as THREE.Object3D & {
        material?: THREE.Material | THREE.Material[];
      };
      if (!holder.material) return;
      const list = Array.isArray(holder.material) ? holder.material : [holder.material];
      for (const material of list) material.needsUpdate = true;
    });

    this.postFx.setQuality(this.current);
    this.postFx.setSize(window.innerWidth, window.innerHeight);
    this.syncButtons();
  }

  private syncButtons(): void {
    for (const button of this.buttons) {
      const active = button.dataset.quality === this.current;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }
}
