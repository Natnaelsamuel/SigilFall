import * as THREE from 'three';
import { CONFIG } from '../config';
import type { EnemyShot } from './enemyShots';

const shotGeometry = new THREE.SphereGeometry(1, 10, 8);

export class EnemyShotView {
  private readonly meshes: Array<THREE.Mesh | null> = [];
  private readonly material: THREE.MeshBasicMaterial;

  constructor(private readonly scene: THREE.Scene) {
    const glow = new THREE.Color(CONFIG.enemies.spitter.glow).multiplyScalar(2.6);
    this.material = new THREE.MeshBasicMaterial({ color: glow });
  }

  sync(shots: readonly EnemyShot[], elapsed: number): void {
    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      let mesh = this.meshes[i];
      if (!mesh) {
        if (!shot.active) continue;
        mesh = new THREE.Mesh(shotGeometry, this.material);
        this.meshes[i] = mesh;
        this.scene.add(mesh);
      }
      mesh.visible = shot.active;
      if (!shot.active) continue;
      const pulse = 1 + 0.12 * Math.sin(elapsed * 9 + i * 1.7);
      mesh.position.set(shot.x, shot.y + Math.sin(elapsed * 5 + i) * 0.07, shot.z);
      mesh.scale.setScalar(shot.radius * pulse);
    }
  }

  reset(): void {
    for (const mesh of this.meshes) if (mesh) mesh.visible = false;
  }

  dispose(): void {
    for (const mesh of this.meshes) if (mesh) this.scene.remove(mesh);
    this.meshes.length = 0;
    this.material.dispose();
  }
}
