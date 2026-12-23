import * as THREE from 'three';

interface DamageNumber {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  drift: number;
  offsetX: number;
}

export class DamageNumbers {
  private readonly layer: HTMLElement;
  private readonly items: DamageNumber[] = [];
  private readonly projected = new THREE.Vector3();

  constructor() {
    const layer = document.querySelector<HTMLElement>('#damage-layer');
    if (!layer) throw new Error('Missing #damage-layer');
    this.layer = layer;
  }

  spawn(x: number, y: number, z: number, text: string, color: string): void {
    const el = document.createElement('div');
    el.className = 'damage-number';
    el.textContent = text;
    el.style.color = color;
    this.layer.appendChild(el);
    this.items.push({
      el,
      x,
      y,
      z,
      life: 0,
      maxLife: 0.85,
      drift: 0.9,
      offsetX: (Math.random() - 0.5) * 34,
    });
  }

  update(dt: number, camera: THREE.Camera): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.life += dt;
      if (item.life >= item.maxLife) {
        item.el.remove();
        this.items.splice(i, 1);
        continue;
      }
      const progress = item.life / item.maxLife;
      this.projected.set(item.x, item.y + progress * item.drift, item.z).project(camera);
      if (this.projected.z > 1) {
        item.el.style.opacity = '0';
        continue;
      }
      const sx = (this.projected.x * 0.5 + 0.5) * width + item.offsetX;
      const sy = (-this.projected.y * 0.5 + 0.5) * height;
      const scale = 1 + (1 - progress) * 0.28;
      item.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${scale.toFixed(2)})`;
      item.el.style.opacity = String(Math.min(1, (1 - progress) * 2.4));
    }
  }
}
