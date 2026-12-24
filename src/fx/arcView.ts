import * as THREE from 'three';
import { CONFIG } from '../config';
import { easeOutCubic, segment } from './easing';
import { disposeGroup, setUniform } from './lab/labCommon';
import type { ArcProjectile } from '../magic/arc';
import { createEnergyMaterial } from './surfaceMaterials';

const THETA_START = -Math.PI * 0.62;
const THETA_LENGTH = Math.PI * 1.24;

export class ArcView {
  readonly group = new THREE.Group();
  private readonly bladeMat: THREE.ShaderMaterial;
  private readonly coreMat: THREE.ShaderMaterial;
  private readonly trailMat: THREE.ShaderMaterial;
  private readonly blade: THREE.Mesh;
  private readonly core: THREE.Mesh;
  private readonly trailA: THREE.Mesh;
  private readonly trailB: THREE.Mesh;

  constructor() {
    this.bladeMat = createEnergyMaterial({
      colorA: 0x4fb6ff,
      colorB: 0xdff8ff,
      intensity: 3.6,
      opacity: 1,
      noiseScale: 3.2,
      scroll: 2.4,
      edge: 1.3,
    });
    this.coreMat = createEnergyMaterial({
      colorA: 0x9fe8ff,
      colorB: 0xffffff,
      intensity: 4.8,
      opacity: 1,
      noiseScale: 4.2,
      scroll: 2.8,
      edge: 0.6,
    });
    this.trailMat = createEnergyMaterial({
      colorA: 0x2f7fff,
      colorB: 0xbff4ff,
      intensity: 2.4,
      opacity: 0.55,
      noiseScale: 3.0,
      scroll: 1.6,
      edge: 0.8,
    });

    const bladeGeo = new THREE.RingGeometry(0.36, 0.88, 24, 1, THETA_START, THETA_LENGTH);
    const coreGeo = new THREE.RingGeometry(0.5, 0.72, 20, 1, THETA_START, THETA_LENGTH);
    const trailGeo = new THREE.RingGeometry(0.4, 0.8, 18, 1, THETA_START, THETA_LENGTH);

    this.blade = new THREE.Mesh(bladeGeo, this.bladeMat);
    this.core = new THREE.Mesh(coreGeo, this.coreMat);
    this.trailA = new THREE.Mesh(trailGeo, this.trailMat);
    this.trailB = new THREE.Mesh(trailGeo, this.trailMat);
    this.trailA.position.x = -0.5;
    this.trailB.position.x = -0.95;
    this.group.add(this.trailB, this.trailA, this.blade, this.core);

    const light = new THREE.PointLight(0x9fe8ff, 8, 10, 2);
    light.position.y = 0.2;
    this.group.add(light);
  }

  sync(arc: ArcProjectile, elapsed: number): void {
    const cfg = CONFIG.magic.arc;
    this.group.position.set(arc.x, 1.35, arc.z);
    this.group.rotation.y = arc.heading - Math.PI / 2;

    const pulse = 1 + Math.sin(elapsed * 22) * 0.08;
    this.blade.rotation.z = elapsed * 11;
    this.core.rotation.z = elapsed * 11;
    this.blade.scale.setScalar(pulse);
    this.core.scale.setScalar(pulse * 0.96);
    this.trailA.rotation.z = elapsed * 11 - 0.5;
    this.trailB.rotation.z = elapsed * 11 - 1.0;
    this.trailA.scale.setScalar(0.82);
    this.trailB.scale.setScalar(0.62);

    const fade = 1 - easeOutCubic(segment(arc.age, cfg.lifetime * 0.62, cfg.lifetime));
    const dissolve = easeOutCubic(segment(arc.age, cfg.lifetime * 0.7, cfg.lifetime)) * 1.2;
    setUniform(this.bladeMat, 'uTime', elapsed);
    setUniform(this.bladeMat, 'uOpacity', fade);
    setUniform(this.bladeMat, 'uDissolve', dissolve);
    setUniform(this.coreMat, 'uTime', elapsed);
    setUniform(this.coreMat, 'uOpacity', fade);
    setUniform(this.coreMat, 'uDissolve', dissolve);
    setUniform(this.trailMat, 'uTime', elapsed);
    setUniform(this.trailMat, 'uOpacity', fade * 0.55);
    setUniform(this.trailMat, 'uDissolve', dissolve);
  }

  dispose(): void {
    this.group.removeFromParent();
    disposeGroup(this.group);
  }
}
