import * as THREE from 'three';
import { createEnemy } from '../enemies/enemy';
import { createEnemyView } from '../enemies/enemyView';
import type { EffectPool } from '../magic/effectPool';

// Compile against the same HDR output and lights used in play. A small offscreen
// draw also uploads geometry and shadow resources that compileAsync omits.
export async function warmup(
  renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, effects: EffectPool,
): Promise<void> {
  const objects = effects.prepare(renderer.getPixelRatio());
  const enemy = createEnemyView(createEnemy('husk', 0, 0, -4));
  await enemy.ready;
  // Keep a template resident so the last enemy dying doesn't evict its
  // shaders between waves. Also exercise the hand glow and skinned dash
  // trail material variants without generating a real dash or cast.
  const template = new THREE.Group();
  template.name = 'Combat shaders';
  template.add(enemy.group);
  const glow = new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
  });
  template.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow));
  const skin = enemy.group.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh | undefined;
  if (skin) {
    const ghost = new THREE.SkinnedMesh(skin.geometry, glow);
    ghost.bind(skin.skeleton, skin.bindMatrix);
    template.add(ghost);
  }
  objects.add(template);
  const target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
  try {
    const previous = renderer.getRenderTarget();
    let pending: Promise<unknown>;
    renderer.setRenderTarget(target);
    try {
      pending = renderer.compileAsync(objects, camera, scene);
    } finally {
      renderer.setRenderTarget(previous);
    }
    await pending;
    // A player can start casting before warmup finishes. Only touch objects
    // that are still in the staging group.
    const saved = new Map<THREE.Object3D, [boolean, boolean]>();
    objects.traverse(obj => {
      if (obj instanceof THREE.Light) return;
      saved.set(obj, [obj.visible, obj.frustumCulled]);
      obj.visible = true;
      obj.frustumCulled = false;
    });
    const current = renderer.getRenderTarget();
    scene.add(objects);
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(current);
      objects.removeFromParent();
      for (const [obj, [visible, cull]] of saved) {
        obj.visible = visible;
        obj.frustumCulled = cull;
      }
    }
  } finally {
    objects.clear();
    template.visible = false;
    template.matrixWorldAutoUpdate = false;
    scene.add(template);
    target.dispose();
  }
}
