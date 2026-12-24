import * as THREE from 'three';
import { CONFIG } from '../config';

export class ThirdPersonCamera {
  yaw = 0;
  pitch: number = CONFIG.camera.startPitch;
  private sensitivity: number = CONFIG.camera.sensitivity;
  private fovKick = 0;
  private shake = 0;
  private time = 0;
  private look = new THREE.Vector3();
  private desired = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  setSensitivity(value: number): void {
    this.sensitivity = Math.max(0.0001, value);
  }

  addLook(dx: number, dy: number): void {
    const c = CONFIG.camera;
    this.yaw -= dx * this.sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * this.sensitivity, c.minPitch, c.maxPitch);
  }

  kick(amount: number = CONFIG.camera.dashFovKick): void {
    this.fovKick = Math.max(this.fovKick, amount);
  }

  addShake(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt: number, px: number, pz: number): void {
    const c = CONFIG.camera;

    this.time += dt;
    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 9, dt);
    const fov = c.fov + this.fovKick;
    if (Math.abs(this.camera.fov - fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    this.shake *= Math.exp(-4.5 * dt);
    const sx = Math.sin(this.time * 73) * this.shake;
    const sy = Math.cos(this.time * 91) * this.shake * 0.7;
    const sz = Math.sin(this.time * 57 + 1.3) * this.shake * 0.6;
    this.look.set(px + sx * 0.35, c.lookHeight + sy * 0.3, pz + sz * 0.35);
    const cosPitch = Math.cos(this.pitch);
    this.desired.set(
      px + Math.sin(this.yaw) * cosPitch * c.distance + sx,
      c.lookHeight + Math.sin(this.pitch) * c.distance + sy,
      pz + Math.cos(this.yaw) * cosPitch * c.distance + sz,
    );
    if (this.desired.y < 0.6) this.desired.y = 0.6;

    this.camera.position.copy(this.desired);
    this.camera.lookAt(this.look);
  }
}
