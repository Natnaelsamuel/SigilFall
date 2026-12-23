import * as THREE from 'three';
import { CONFIG } from '../config';

export class ThirdPersonCamera {
  yaw = 0;
  pitch: number = CONFIG.camera.startPitch;
  private sensitivity: number = CONFIG.camera.sensitivity;
  private fovKick = 0;
  private focus = new THREE.Vector3();
  private look = new THREE.Vector3();
  private desired = new THREE.Vector3();
  private placed = false;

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

  update(dt: number, px: number, pz: number): void {
    const c = CONFIG.camera;

    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 9, dt);
    const fov = c.fov + this.fovKick;
    if (Math.abs(this.camera.fov - fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    this.focus.set(px, c.lookHeight, pz);
    if (!this.placed) {
      this.look.copy(this.focus);
    } else {
      this.look.x = THREE.MathUtils.damp(this.look.x, this.focus.x, c.followRate, dt);
      this.look.y = THREE.MathUtils.damp(this.look.y, this.focus.y, c.followRate, dt);
      this.look.z = THREE.MathUtils.damp(this.look.z, this.focus.z, c.followRate, dt);
    }

    const cosPitch = Math.cos(this.pitch);
    this.desired.set(
      this.look.x + Math.sin(this.yaw) * cosPitch * c.distance,
      this.look.y + Math.sin(this.pitch) * c.distance,
      this.look.z + Math.cos(this.yaw) * cosPitch * c.distance,
    );
    if (this.desired.y < 0.6) this.desired.y = 0.6;

    if (!this.placed) {
      this.camera.position.copy(this.desired);
      this.placed = true;
    } else {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desired.x, 24, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desired.y, 24, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desired.z, 24, dt);
    }

    this.camera.lookAt(this.look);
  }
}
