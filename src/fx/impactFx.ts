import * as THREE from 'three';
import { CONFIG } from '../config';
import type { ElementId } from '../magic/sigils';
import {
  additive,
  applyFade,
  collectFade,
  emissive,
  type FxVisual,
} from './fxUtils';
import { PALETTES } from './palettes';

interface BurstBit {
  mesh: THREE.Mesh;
  dir: THREE.Vector3;
}

export function createImpactVisual(element: ElementId, scale = 1): FxVisual {
  const palette = PALETTES[element];
  const group = new THREE.Group();
  const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), additive(palette.pale, 0.9));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 5, 24), additive(palette.primary, 0.85));
  ring.rotation.x = Math.PI / 2;
  group.add(flash, ring);

  const bits: BurstBit[] = [];
  const count = element === 'stone' || element === 'fire' ? 10 : 8;

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + i * 0.63;
    const lift = -0.25 + ((i * 0.37) % 1) * 1.15;
    const dir = new THREE.Vector3(
      Math.cos(angle) * Math.cos(lift),
      Math.sin(lift) + 0.25,
      Math.sin(angle) * Math.cos(lift),
    );
    let mesh: THREE.Mesh;
    if (element === 'fire') {
      mesh = new THREE.Mesh(
        new THREE.TetrahedronGeometry(0.18, 0),
        additive(i % 2 === 0 ? palette.pale : palette.primary, 0.9),
      );
    } else if (element === 'frost') {
      const iceMat = emissive(i % 2 === 0 ? palette.primary : palette.pale, 2.4, 0.1);
      iceMat.color.setHex(0xbdf6ff);
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), iceMat);
    } else if (element === 'storm') {
      mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        additive(i % 2 === 0 ? palette.pale : palette.primary, 0.95),
      );
    } else {
      const rockMat = emissive(palette.primary, 1.6, 0.8);
      rockMat.color.setHex(0x5a4230);
      mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), rockMat);
    }
    bits.push({ mesh, dir });
    group.add(mesh);
  }

  const fadeEntries = collectFade(group);
  const duration = CONFIG.fx.impactDuration;
  let time = 0;

  return {
    group,
    update: (dt: number, elapsed: number) => {
      time += Math.max(0, dt);
      const progress = Math.min(1, time / duration);
      const ease = 1 - Math.pow(1 - progress, 3);
      const fade = Math.pow(1 - progress, 1.5);
      flash.scale.setScalar((0.4 + ease * 1.8) * scale);
      flash.rotation.set(elapsed * 4, elapsed * 3, elapsed * 2);
      ring.scale.setScalar((0.4 + ease * 2.3) * scale);
      ring.rotation.z = elapsed * 2;
      const gravity = element === 'stone' ? progress * progress * 1.1 : 0;
      bits.forEach((bit, i) => {
        const dist = ease * 1.45 * scale;
        bit.mesh.position.set(
          bit.dir.x * dist,
          bit.dir.y * dist - gravity,
          bit.dir.z * dist,
        );
        bit.mesh.rotation.set(elapsed * 6 + i, elapsed * 4, elapsed * 5);
        const shrink = element === 'storm' ? 0.6 + 0.6 * Math.abs(Math.sin(elapsed * 30 + i)) : 0.5 + ease * 0.8;
        bit.mesh.scale.setScalar(Math.max(0.001, shrink * scale));
      });
      applyFade(fadeEntries, fade);
    },
  };
}
