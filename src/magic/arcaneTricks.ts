import * as THREE from 'three';

/**
 * Simple, high-satisfaction arcane upgrades for the player wizard:
 * 1. Astral Wake (Space Dash): drops 3 glowing rune-shards along your dash path
 *    that arm briefly and detonate for splash damage + crisp cyan ring bursts.
 * 2. Aegis Pulse (KeyQ): fast 5.0 s golden-cyan counter-nova that vaporizes incoming
 *    enemy projectiles/boss skulls and shoves nearby enemies back.
 */
interface WakeMine {
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  x: number;
  z: number;
  age: number;
  fuse: number;
  detonated: boolean;
}

interface PulseWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  age: number;
  duration: number;
  maxRadius: number;
}

export interface ArcaneTricksCallbacks {
  onDamageArea(x: number, z: number, radius: number, damage: number, tint: number): void;
  onClearProjectiles(x: number, z: number, radius: number): number;
  onImpact(strength: number, x: number, y: number, z: number): void;
  onStatus(text: string): void;
  onWakeArm?(): void;
  onWakePop?(x: number, z: number): void;
  onAegisPulse?(parriedCount: number): void;
}

const AEGIS_COOLDOWN = 5.0;
const AEGIS_RADIUS = 5.4;

export class ArcaneTricks {
  private readonly mines: WakeMine[] = [];
  private readonly waves: PulseWave[] = [];
  private readonly mineGeo = new THREE.OctahedronGeometry(0.24, 0);
  private readonly ringGeo = new THREE.RingGeometry(0.86, 1.0, 36);
  private aegisCd = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly callbacks: ArcaneTricksCallbacks,
  ) {}

  get aegisCooldown(): number {
    return this.aegisCd;
  }

  get aegisMaxCooldown(): number {
    return AEGIS_COOLDOWN;
  }

  /** Drops 3 Astral Wake rune-shards behind a dash! */
  spawnDashWake(x: number, z: number, dirX: number, dirZ: number): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    for (let i = 0; i < 3; i++) {
      const mx = x + nx * (i * 1.15);
      const mz = z + nz * (i * 1.15);
      const g = new THREE.Group();
      g.position.set(mx, 0.05, mz);

      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x69e8ff).multiplyScalar(2.4),
        transparent: true,
        opacity: 0.92,
      });
      const core = new THREE.Mesh(this.mineGeo, coreMat);
      core.position.y = 0.35;
      core.scale.set(0.7, 1.35, 0.7);
      g.add(core);

      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x52d8ff).multiplyScalar(1.8),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.scale.setScalar(0.3);
      g.add(ring);

      this.scene.add(g);
      this.mines.push({
        group: g,
        ring,
        core,
        x: mx,
        z: mz,
        age: 0,
        fuse: 0.48 + i * 0.14,
        detonated: false,
      });
    }
    this.callbacks.onWakeArm?.();
  }

  /** Fires Aegis Pulse (KeyQ) — golden-cyan counter-nova that shatters incoming shots! */
  triggerAegisPulse(x: number, z: number): boolean {
    if (this.aegisCd > 0) {
      this.callbacks.onStatus(`Aegis Pulse · ${this.aegisCd.toFixed(1)}s`);
      return false;
    }
    this.aegisCd = AEGIS_COOLDOWN;
    this.spawnWave(x, z, AEGIS_RADIUS, 0xffd27a, 0.42);
    this.spawnWave(x, z, AEGIS_RADIUS * 0.78, 0x6cecff, 0.34);
    const cleared = this.callbacks.onClearProjectiles(x, z, AEGIS_RADIUS + 0.6);
    this.callbacks.onDamageArea(x, z, AEGIS_RADIUS, 20, 0xffe19c);
    this.callbacks.onImpact(cleared > 0 ? 0.65 : 0.42, x, 1.1, z);
    this.callbacks.onAegisPulse?.(cleared);
    this.callbacks.onStatus(cleared > 0 ? `AEGIS PARRY · ${cleared} SHATTERED` : 'AEGIS PULSE');
    return true;
  }

  update(dt: number, elapsed: number): void {
    const step = Math.max(0, dt);
    this.aegisCd = Math.max(0, this.aegisCd - step);

    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.age += step;
      const t = Math.min(1, m.age / m.fuse);
      m.core.rotation.y = elapsed * 5.0 + i;
      m.core.position.y = 0.32 + Math.sin(t * Math.PI) * 0.34;
      m.ring.scale.setScalar(0.35 + t * 1.45);
      (m.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.45 * t;

      if (m.age >= m.fuse) {
        this.spawnWave(m.x, m.z, 2.35, 0x6ae8ff, 0.28);
        this.callbacks.onDamageArea(m.x, m.z, 2.45, 16, 0x8ef2ff);
        this.callbacks.onImpact(0.24, m.x, 0.4, m.z);
        this.callbacks.onWakePop?.(m.x, m.z);
        this.scene.remove(m.group);
        (m.core.material as THREE.Material).dispose();
        (m.ring.material as THREE.Material).dispose();
        this.mines.splice(i, 1);
      }
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.age += step;
      const t = Math.min(1, w.age / w.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      w.mesh.scale.setScalar(0.4 + ease * w.maxRadius);
      w.mat.opacity = (1 - t) * 0.9;
      if (t >= 1) {
        this.scene.remove(w.mesh);
        w.mat.dispose();
        this.waves.splice(i, 1);
      }
    }
  }

  reset(): void {
    for (const m of this.mines) {
      this.scene.remove(m.group);
      (m.core.material as THREE.Material).dispose();
      (m.ring.material as THREE.Material).dispose();
    }
    this.mines.length = 0;
    for (const w of this.waves) {
      this.scene.remove(w.mesh);
      w.mat.dispose();
    }
    this.waves.length = 0;
    this.aegisCd = 0;
  }

  private spawnWave(x: number, z: number, maxRadius: number, colorHex: number, duration: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(2.4),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.26, z);
    this.scene.add(mesh);
    this.waves.push({ mesh, mat, x, z, age: 0, duration, maxRadius });
  }
}
