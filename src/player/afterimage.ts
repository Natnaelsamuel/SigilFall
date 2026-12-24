import * as THREE from 'three';

interface Ghost {
  meshes: THREE.Mesh[];
  material: THREE.MeshBasicMaterial;
  age: number;
  life: number;
}

export class AfterimageSystem {
  private readonly ghosts: Ghost[] = [];
  private timer = 0;

  constructor(private readonly host: THREE.Object3D | null) {}

  update(dt: number, dashing: boolean, sources: THREE.Mesh[]): void {
    if (dashing && this.host) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0.028;
        this.spawn(sources);
      }
    } else {
      this.timer = 0;
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const ghost = this.ghosts[i];
      ghost.age += dt;
      if (ghost.age >= ghost.life) {
        this.remove(ghost);
        this.ghosts.splice(i, 1);
        continue;
      }
      const fade = 1 - ghost.age / ghost.life;
      ghost.material.opacity = fade * fade * 0.5;
    }
  }

  private spawn(sources: THREE.Mesh[]): void {
    if (!this.host) return;
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x62dfff).multiplyScalar(1.7),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const meshes: THREE.Mesh[] = [];
    for (const source of sources) {
      if (source.userData.noGhost) continue;
      source.updateWorldMatrix(true, false);
      const mesh = new THREE.Mesh(source.geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(source.matrixWorld);
      mesh.renderOrder = 4;
      this.host.add(mesh);
      meshes.push(mesh);
    }
    this.ghosts.push({ meshes, material, age: 0, life: 0.34 });
  }

  private remove(ghost: Ghost): void {
    for (const mesh of ghost.meshes) mesh.removeFromParent();
    ghost.material.dispose();
  }
}
