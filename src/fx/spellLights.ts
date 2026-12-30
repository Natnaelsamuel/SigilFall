import { Object3D, PointLight, Scene } from 'three';
import { CONFIG } from '../config';
import type { GraphicsQuality } from '../core/postFx';

// Keeping the number of visible lights constant prevents material recompilation
// on every cast. Effect timelines continue animating their own local sources.
export class SpellLights {
  private readonly sources: PointLight[] = [];
  private readonly slots: PointLight[] = [];
  private readonly groups = new Map<Object3D, PointLight[]>();

  constructor(private readonly scene: Scene) {}

  track(group: Object3D): void {
    const lights: PointLight[] = [];
    group.traverse(node => {
      if (node instanceof PointLight) {
        node.visible = false;
        lights.push(node);
        this.sources.push(node);
      }
    });
    if (lights.length) this.groups.set(group, lights);
  }

  release(group: Object3D): void {
    const lights = this.groups.get(group);
    if (!lights) return;
    for (const light of lights) this.sources.splice(this.sources.indexOf(light), 1);
    this.groups.delete(group);
  }

  update(quality: GraphicsQuality): void {
    const count = CONFIG.graphics.spellLights[quality];
    while (this.slots.length < count) {
      const light = new PointLight(0xffffff, 0);
      this.slots.push(light);
      this.scene.add(light);
    }
    while (this.slots.length > count) this.slots.pop()!.removeFromParent();
    if (this.sources.length > count) this.sources.sort((a, b) => b.intensity - a.intensity);
    for (let i = 0; i < count; i++) {
      const light = this.slots[i];
      const source = this.sources[i];
      light.intensity = source?.intensity ?? 0;
      if (!source || light.intensity === 0) continue;
      light.color.copy(source.color);
      light.distance = source.distance;
      source.getWorldPosition(light.position);
    }
  }

  dispose(): void {
    for (const light of this.slots) light.removeFromParent();
    this.slots.length = 0;
    this.sources.length = 0;
    this.groups.clear();
  }
}
