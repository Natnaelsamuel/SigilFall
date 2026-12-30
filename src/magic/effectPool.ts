import * as THREE from 'three';
import type { LabEffectContext, LabEffectHandle } from '../fx/lab/labTypes';
import { SPELLS, type SpellDefinition } from './spells';
import type { SpellKey } from './types';

interface Entry {
  handle: LabEffectHandle;
  context: LabEffectContext;
}

// Each spell's cooldown is longer than its effect. Keep one instance per
// spell, and dispose any overflow if a future ability permits a double cast.
export class EffectPool {
  private readonly free = new Map<SpellKey, Entry>();
  private readonly active = new Map<LabEffectHandle, Entry>();

  acquire(spell: SpellDefinition, context: LabEffectContext): LabEffectHandle {
    const entry = this.free.get(spell.key) ?? { context, handle: spell.effect.create(context) };
    this.free.delete(spell.key);
    Object.assign(entry.context, context);
    this.active.set(entry.handle, entry);
    return entry.handle;
  }

  release(key: SpellKey, handle: LabEffectHandle): void {
    const entry = this.active.get(handle);
    this.active.delete(handle);
    handle.group.removeFromParent();
    if (entry && !this.free.has(key)) this.free.set(key, entry);
    else handle.dispose();
  }

  // Prepare all particle buffers and materials under the title screen.
  prepare(pixelRatio: number): THREE.Group {
    const objects = new THREE.Group();
    for (const spell of SPELLS) {
      const context = { pixelRatio, impact() {}, rumble() {} };
      const handle = spell.effect.create(context);
      this.free.set(spell.key, { handle, context });
      handle.group.traverse(node => {
        if (node instanceof THREE.Light) node.visible = false;
      });
      objects.add(handle.group);
    }
    return objects;
  }

  dispose(): void {
    for (const { handle } of this.free.values()) handle.dispose();
    this.free.clear();
  }
}
