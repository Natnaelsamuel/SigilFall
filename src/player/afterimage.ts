import * as THREE from 'three';

interface Ghost {
  meshes: THREE.Mesh[];
  material: THREE.MeshBasicMaterial;
  skeletons: THREE.Skeleton[];
  age: number;
  life: number;
}

const GHOST_SILHOUETTE = /hat|cape|tunic|trousers|scarf|head/i;

export class AfterimageSystem {
  private readonly ghosts: Ghost[] = [];
  private timer = 0;

  constructor(private readonly host: THREE.Object3D | null) {}

  update(dt: number, dashing: boolean, sources: THREE.Mesh[]): void {
    if (dashing && this.host) {
      this.timer -= dt;
      if (this.timer <= 0) {
        const hasSkinned = sources.some((s) => (s as THREE.SkinnedMesh).isSkinnedMesh);
        this.timer = hasSkinned ? 0.045 : 0.028;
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
      ghost.material.opacity = fade * fade * 0.45;
    }
  }

  reset(): void {
    for (const ghost of this.ghosts) this.remove(ghost);
    this.ghosts.length = 0;
    this.timer = 0;
  }

  private spawn(sources: THREE.Mesh[]): void {
    if (!this.host) return;
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x62dfff).multiplyScalar(1.6),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const meshes: THREE.Mesh[] = [];
    const skeletons: THREE.Skeleton[] = [];
    const skinnedPool = new Map<THREE.Skeleton, THREE.Skeleton>();

    for (const source of sources) {
      if (source.userData.noGhost) continue;
      const skinned = source as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh) {
        // Keep GTX 1650 fast by ghosting only the main silhouette parts (~15k tris)
        const name = skinned.parent?.name || skinned.name;
        if (!GHOST_SILHOUETTE.test(name) && !GHOST_SILHOUETTE.test(skinned.name)) continue;
        skinned.updateWorldMatrix(true, false);
        let frozenSkel = skinnedPool.get(skinned.skeleton);
        if (!frozenSkel) {
          const clonedBones = skinned.skeleton.bones.map((bone) => {
            bone.updateWorldMatrix(true, false);
            const dummy = new THREE.Bone();
            dummy.matrixAutoUpdate = false;
            dummy.matrixWorld.copy(bone.matrixWorld);
            return dummy;
          });
          const invCopy = skinned.skeleton.boneInverses.map((m) => m.clone());
          frozenSkel = new THREE.Skeleton(clonedBones, invCopy);
          // Populate boneMatrices and GPU boneTexture once, then freeze so trails stay posed.
          frozenSkel.update();
          frozenSkel.computeBoneTexture();
          frozenSkel.update = () => {};
          skinnedPool.set(skinned.skeleton, frozenSkel);
          skeletons.push(frozenSkel);
        }
        const ghost = new THREE.SkinnedMesh(skinned.geometry, material);
        ghost.bind(frozenSkel, skinned.bindMatrix.clone());
        ghost.frustumCulled = false;
        ghost.renderOrder = 4;
        this.host.add(ghost);
        meshes.push(ghost);
        continue;
      }

      source.updateWorldMatrix(true, false);
      const mesh = new THREE.Mesh(source.geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(source.matrixWorld);
      mesh.renderOrder = 4;
      this.host.add(mesh);
      meshes.push(mesh);
    }
    this.ghosts.push({ meshes, material, skeletons, age: 0, life: 0.32 });
  }

  private remove(ghost: Ghost): void {
    for (const mesh of ghost.meshes) mesh.removeFromParent();
    for (const skel of ghost.skeletons) skel.dispose();
    ghost.material.dispose();
  }
}
