import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { createPlayerView } from '../src/core/player';
import { createMageRig } from '../src/player/build';
import { CASTS, evaluateCast } from '../src/player/cast';
import { SPELLS } from '../src/magic/spells';
import { MAGE_PROPORTIONS as P } from '../src/player/proportions';

function hasMesh(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) found = true;
  });
  return found;
}

describe('human battle mage body block-in', () => {
  it('is about 1.8 m tall and 7.5 heads high with natural landmarks', () => {
    const rig = createMageRig();
    rig.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.root);
    const height = box.max.y - box.min.y;
    expect(height).toBeGreaterThan(1.76);
    expect(height).toBeLessThan(1.84);
    expect(height / P.headHeight).toBeGreaterThan(7.2);
    expect(height / P.headHeight).toBeLessThan(7.8);
    expect(box.min.y).toBeGreaterThan(-0.02);
    expect(box.min.y).toBeLessThan(0.03);

    const headBox = new THREE.Box3().setFromObject(rig.bones.head);
    const headHeight = headBox.max.y - headBox.min.y;
    expect(headHeight).toBeGreaterThan(0.23);
    expect(headHeight).toBeLessThan(0.27);

    const world = new THREE.Vector3();
    rig.bones.head.getWorldPosition(world);
    expect(world.y).toBeCloseTo(P.headBoneY, 2);
    rig.bones.hips.getWorldPosition(world);
    expect(world.y).toBeCloseTo(P.hipsBoneY, 2);
    rig.bones.shoulderL.getWorldPosition(world);
    expect(world.x).toBeCloseTo(-P.shoulderHalfWidth, 2);
    expect(world.y).toBeCloseTo(P.shoulderY, 2);
    rig.bones.kneeL.getWorldPosition(world);
    expect(world.y).toBeCloseTo(P.kneeY, 2);
    rig.bones.footL.getWorldPosition(world);
    expect(world.y).toBeCloseTo(P.ankleY, 2);
  });

  it('has a connected skeleton with body meshes attached to every joint', () => {
    const rig = createMageRig();
    const b = rig.bones;
    expect(b.spine.parent).toBe(b.hips);
    expect(b.chest.parent).toBe(b.spine);
    expect(b.neck.parent).toBe(b.chest);
    expect(b.head.parent).toBe(b.neck);
    expect(b.shoulderL.parent).toBe(b.chest);
    expect(b.elbowL.parent).toBe(b.shoulderL);
    expect(b.handL.parent).toBe(b.elbowL);
    expect(b.shoulderR.parent).toBe(b.chest);
    expect(b.elbowR.parent).toBe(b.shoulderR);
    expect(b.handR.parent).toBe(b.elbowR);
    expect(b.thighL.parent).toBe(b.hips);
    expect(b.kneeL.parent).toBe(b.thighL);
    expect(b.footL.parent).toBe(b.kneeL);
    expect(b.thighR.parent).toBe(b.hips);
    expect(b.kneeR.parent).toBe(b.thighR);
    expect(b.footR.parent).toBe(b.kneeR);

    for (const bone of Object.values(b)) {
      expect(hasMesh(bone)).toBe(true);
    }
  });

  it('uses smooth lofted/lathed geometry instead of primitive stacks', () => {
    const rig = createMageRig();
    expect(rig.meshes.length).toBeGreaterThan(25);
    const banned = new Set(['BoxGeometry', 'SphereGeometry', 'ConeGeometry']);
    for (const mesh of rig.meshes) {
      const geometry = mesh.geometry as THREE.BufferGeometry;
      expect(banned.has(geometry.type)).toBe(false);
      expect(geometry.getAttribute('position').count).toBeGreaterThan(10);
      expect(geometry.getAttribute('normal')).toBeTruthy();
    }
  });

  it('keeps cloth, metal, skin and hair materials visibly distinct', () => {
    const env = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const rig = createMageRig(env);
    const m = rig.materials;
    expect(m.skin.metalness).toBe(0);
    expect(m.skin.roughness).toBeGreaterThan(0.45);
    expect(m.metal.metalness).toBeGreaterThan(0.8);
    expect(m.metal.roughness).toBeLessThan(0.4);
    expect(m.cloth.roughness).toBeGreaterThan(0.8);
    expect(m.hair.roughness).toBeLessThan(m.skin.roughness);
    expect(m.skin.envMap).toBe(env);
    expect(m.metal.envMap).toBe(env);
    expect(m.cloth.envMap).toBe(env);
    expect(m.hair.envMap).toBe(env);
    expect(m.eye.color.r + m.eye.color.g + m.eye.color.b).toBeGreaterThan(
      CONFIG.graphics.bloomThreshold * 2,
    );
  });

  it('syncs the player root to movement state', () => {
    const view = createPlayerView();
    const state = {
      x: 2,
      z: -3,
      vx: 0,
      vz: 0,
      facing: 1.2,
      dashTime: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: 0,
    };
    view.sync(state, 0.016, 1);
    expect(view.group.position.x).toBe(2);
    expect(view.group.position.z).toBe(-3);
    expect(view.group.rotation.y).toBe(1.2);
    expect(() => view.playCast('starfall')).not.toThrow();
    expect(() => view.playHit()).not.toThrow();
  });

  it('layers cloth, metal, leather and glowing rune clothing over the body', () => {
    const rig = createMageRig();
    const counts = new Map<THREE.Material, number>();
    rig.root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as THREE.Material;
      counts.set(material, (counts.get(material) ?? 0) + 1);
    });
    expect(rig.cloth.length).toBeGreaterThanOrEqual(8);
    expect(counts.get(rig.materials.cloth) ?? 0).toBeGreaterThan(8);
    expect(counts.get(rig.materials.metal) ?? 0).toBeGreaterThan(10);
    expect(counts.get(rig.materials.leather) ?? 0).toBeGreaterThan(2);
    expect(counts.get(rig.materials.rune) ?? 0).toBeGreaterThan(8);
  });

  it('defines distinct eased cast poses for every spell', () => {
    const strikes = new Set<string>();
    for (const spell of SPELLS) {
      const def = CASTS[spell.key];
      expect(def.duration).toBeGreaterThan(0.5);
      strikes.add(JSON.stringify(def.strike));
      expect(evaluateCast(def, 0).active).toBe(true);
      const mid = evaluateCast(def, def.duration * 0.62);
      expect(mid.active).toBe(true);
      expect(mid.weight).toBeGreaterThan(0.9);
      expect(evaluateCast(def, def.duration).active).toBe(false);
    }
    expect(strikes.size).toBe(6);
  });

  it('spawns and fades dash afterimages', () => {
    const scene = new THREE.Scene();
    const view = createPlayerView(undefined, scene);
    scene.add(view.group);
    const state = {
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      facing: 0,
      dashTime: 0.14,
      dashCooldown: 1.5,
      dashDirX: 0,
      dashDirZ: 1,
    };
    view.sync(state, 0.03, 0.03);
    view.sync(state, 0.03, 0.06);
    expect(scene.children.length).toBeGreaterThan(1);
    state.dashTime = 0;
    for (let i = 0; i < 24; i++) view.sync(state, 0.05, 0.1 + i * 0.05);
    expect(scene.children).toHaveLength(1);
  });

  it('animates a smooth grounded run cycle with planted feet', () => {
    const scene = new THREE.Scene();
    const view = createPlayerView(undefined, scene);
    scene.add(view.group);
    const state = {
      x: 0,
      z: 0,
      vx: CONFIG.player.maxSpeed,
      vz: 0,
      facing: 0,
      dashTime: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: 0,
    };
    const foot = view.rig.bones.footL;
    const position = new THREE.Vector3();
    const previous = new THREE.Vector3();
    let minY = 99;
    let maxY = -99;
    let maxStep = 0;
    for (let i = 0; i < 150; i++) {
      view.sync(state, 1 / 60, i / 60);
      view.group.updateMatrixWorld(true);
      foot.getWorldPosition(position);
      minY = Math.min(minY, position.y);
      maxY = Math.max(maxY, position.y);
      if (i > 0) maxStep = Math.max(maxStep, position.distanceTo(previous));
      previous.copy(position);
    }
    expect(minY).toBeGreaterThan(0.055);
    expect(maxY).toBeGreaterThan(0.16);
    expect(maxStep).toBeLessThan(0.35);
  });
});
