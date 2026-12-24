import * as THREE from 'three';
import { CONFIG } from '../config';

export function createFloorRunes(): THREE.Group {
  const group = new THREE.Group();
  const { playRadius } = CONFIG.arena;
  const mainMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(0.5, 1.4, 2.6),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const softMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(0.28, 0.78, 1.55),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const addRing = (radius: number, width: number, material: THREE.Material): void => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - width / 2, radius + width / 2, 96),
      material,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.028;
    group.add(ring);
  };

  addRing(1.4, 0.055, mainMat);
  addRing(2.45, 0.075, mainMat);
  addRing(2.62, 0.035, softMat);
  addRing(4.55, 0.05, softMat);
  addRing(6.9, 0.09, mainMat);
  addRing(7.08, 0.04, softMat);
  addRing(11.2, 0.06, softMat);
  addRing(15.9, 0.05, softMat);
  addRing(playRadius - 0.35, 0.1, mainMat);

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(13.35, 13.65, 6, 1, angle, 0.17),
      i % 2 === 0 ? mainMat : softMat,
    );
    arc.rotation.x = -Math.PI / 2;
    arc.position.y = 0.032;
    group.add(arc);
  }

  const tickGeo = new THREE.BoxGeometry(0.09, 0.02, 0.95);
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, i % 3 === 0 ? mainMat : softMat);
    tick.position.set(Math.cos(angle) * 16.55, 0.034, Math.sin(angle) * 16.55);
    tick.rotation.y = Math.PI / 2 - angle;
    group.add(tick);
  }

  const barGeo = new THREE.BoxGeometry(0.055, 0.02, 8.4);
  for (let i = 0; i < 3; i++) {
    const bar = new THREE.Mesh(barGeo, softMat);
    bar.position.y = 0.03;
    bar.rotation.y = (i * Math.PI) / 3;
    group.add(bar);
  }

  const glyphGeo = new THREE.BoxGeometry(0.34, 0.02, 0.34);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const glyph = new THREE.Mesh(glyphGeo, mainMat);
    glyph.position.set(Math.cos(angle) * 4.55, 0.036, Math.sin(angle) * 4.55);
    glyph.rotation.y = -angle + Math.PI / 4;
    group.add(glyph);
  }

  const dotGeo = new THREE.BoxGeometry(0.16, 0.02, 0.16);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const dot = new THREE.Mesh(dotGeo, softMat);
    dot.position.set(Math.cos(angle) * 11.2, 0.035, Math.sin(angle) * 11.2);
    dot.rotation.y = -angle + Math.PI / 4;
    group.add(dot);
  }

  return group;
}
