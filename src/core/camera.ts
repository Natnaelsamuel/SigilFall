import * as THREE from 'three';
import { CONFIG } from '../config';

export class ThirdPersonCamera {
  yaw = 0;
  pitch: number = CONFIG.camera.startPitch;
  private targetYaw = 0;
  private targetPitch: number = CONFIG.camera.startPitch;
  private followX = 0;
  private followZ = 0;
  private followInitialized = false;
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

  reset(): void {
    this.yaw = 0;
    this.pitch = CONFIG.camera.startPitch;
    this.targetYaw = 0;
    this.targetPitch = CONFIG.camera.startPitch;
    this.fovKick = 0;
    this.shake = 0;
    this.followInitialized = false;
  }

  addLook(dx: number, dy: number): void {
    const c = CONFIG.camera;
    this.targetYaw -= dx * this.sensitivity;
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch + dy * this.sensitivity,
      c.minPitch,
      c.maxPitch,
    );
  }

  kick(amount: number = CONFIG.camera.dashFovKick): void {
    this.fovKick = Math.max(this.fovKick, amount);
  }

  addShake(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  update(dt: number, px: number, pz: number, focus = 0): void {
    const c = CONFIG.camera;
    const step = Math.min(Math.max(0, dt), 0.1);

    if (!this.followInitialized) {
      this.followX = px;
      this.followZ = pz;
      this.followInitialized = true;
    }

    // Crisp exponential smoothing removes micro-stutter while keeping look super responsive.
    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 32, step);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 32, step);
    this.followX = THREE.MathUtils.damp(this.followX, px, c.followRate, step);
    this.followZ = THREE.MathUtils.damp(this.followZ, pz, c.followRate, step);

    this.time += step;
    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 9, step);
    const fov = c.fov + this.fovKick - c.focusZoom * focus;
    if (Math.abs(this.camera.fov - fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    this.shake *= Math.exp(-4.5 * step);
    const sx = Math.sin(this.time * 73) * this.shake;
    const sy = Math.cos(this.time * 91) * this.shake * 0.7;
    const sz = Math.sin(this.time * 57 + 1.3) * this.shake * 0.6;
    this.look.set(this.followX + sx * 0.35, c.lookHeight + sy * 0.3, this.followZ + sz * 0.35);
    const cosPitch = Math.cos(this.pitch);
    this.desired.set(
      this.followX + Math.sin(this.yaw) * cosPitch * c.distance + sx,
      c.lookHeight + Math.sin(this.pitch) * c.distance + sy,
      this.followZ + Math.cos(this.yaw) * cosPitch * c.distance + sz,
    );
    if (this.desired.y < 0.6) this.desired.y = 0.6;

    // Clear the centre of the screen for the stroke.
    this.desired.x += Math.cos(this.yaw) * focus * 1.45;
    this.desired.z -= Math.sin(this.yaw) * focus * 1.45;
    this.look.x += Math.cos(this.yaw) * focus * 0.95;
    this.look.z -= Math.sin(this.yaw) * focus * 0.95;
    this.camera.position.copy(this.desired);
    this.camera.lookAt(this.look);
  }
}
