import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PlayerState } from '../core/movement';
import type { ShotPullZone } from './enemyShots';
import {
  createBossShield,
  type BoneSpire,
  type BossWardVisual,
  type GlyphCage,
  type SpectralSkull,
  type VoidBeamState,
} from './hollowMagusFx';

export interface HollowMagusCallbacks {
  onPlayerHit(damage: number, sourceX: number, sourceZ: number): void;
  onSummonHusks(count: number, x: number, z: number): void;
  onImpact(strength: number, x: number, y: number, z: number): void;
  onBanner(title: string, subtitle: string): void;
  onStatus(text: string): void;
  onPhase2Eclipse(): void;
  onDefeated(): void;
  onAwaken?(): void;
  onShieldBounce?(): void;
  onShieldShatter?(): void;
  onShieldReform?(): void;
  onBeamSweep?(): void;
  onAttackCast?(attackName: string): void;
}

export interface BossHudSnapshot {
  active: boolean;
  alive: boolean;
  hp: number;
  maxHp: number;
  shielded: boolean;
  shieldTimer: number;
  phase2: boolean;
}

const BOSS_X = 0;
const BOSS_Z = -11.5;
const BOSS_RADIUS = 2.1;
const BOSS_MAX_HP = 800;
const SHIELD_BREAK_TIME = 6.0;

export class HollowMagusBoss {
  readonly group = new THREE.Group();
  readonly x = BOSS_X;
  readonly z = BOSS_Z;
  readonly radius = BOSS_RADIUS;
  readonly maxHp = BOSS_MAX_HP;

  hp = BOSS_MAX_HP;
  alive = true;
  awakened = false;
  shielded = true;
  shieldBreakTimer = 0;
  phase2 = false;

  private modelRoot: THREE.Object3D | null = null;
  private modelMat: THREE.MeshStandardMaterial | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentAnim = 'Idle';
  private animResetTimer = 0;
  private readonly shield: BossWardVisual;
  private shieldColorHex = 0x2ae8c6;
  private skullLight: THREE.PointLight;
  private shieldFlash = 0;
  private hitFlash = 0;
  private hoverY = 0;
  private targetHoverY = 0;
  private attackCooldown = 2.8;
  private attackIndex = 0;
  private deathTimer = 0;

  private readonly spires: BoneSpire[] = [];
  private readonly skulls: SpectralSkull[] = [];
  private readonly cages: GlyphCage[] = [];
  private readonly beam: VoidBeamState;

  // Shared lightweight geometries/materials (GTX 1650 VRAM friendly!)
  private readonly spireGeo = new THREE.ConeGeometry(0.55, 3.6, 5);
  private readonly spireMat = new THREE.MeshStandardMaterial({
    color: 0xd8eadf,
    emissive: new THREE.Color(0x1cd4aa),
    emissiveIntensity: 0.75,
    roughness: 0.55,
    flatShading: true,
  });
  private readonly teleGeo = new THREE.CircleGeometry(0.82, 16);
  private readonly teleMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x2cf2cc).multiplyScalar(1.9),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private readonly skullGeo = new THREE.IcosahedronGeometry(0.32, 1);
  private readonly skullMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x36ffd8).multiplyScalar(2.4),
    transparent: true,
    opacity: 0.92,
  });

  constructor(
    private readonly scene: THREE.Scene,
    private readonly callbacks: HollowMagusCallbacks,
  ) {
    this.group.position.set(this.x, 0, this.z);
    this.scene.add(this.group);

    this.shield = createBossShield(2.45);
    this.group.add(this.shield.group);

    // Subtle grounded contact shadow beneath the altar boss.
    const sc = document.createElement('canvas');
    sc.width = 128;
    sc.height = 128;
    const sctx = sc.getContext('2d')!;
    const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    sg.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    sg.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(sc),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.025;
    this.group.add(contact);

    // Soft jade fill light hovering near the open grimoire & cursed skull.
    this.skullLight = new THREE.PointLight(0x2cf2c6, 12, 11, 1.6);
    this.skullLight.position.set(1.1, 3.3, 1.15);
    this.group.add(this.skullLight);

    // Pre-build twin-focus sweeping Void Beam group
    const beamGroup = new THREE.Group();
    beamGroup.position.set(0, 1.4, 0);
    beamGroup.visible = false;
    this.group.add(beamGroup);

    const beamLen = 22;
    const tGeo = new THREE.PlaneGeometry(0.55, beamLen);
    tGeo.translate(0, beamLen * 0.5, 0);
    const telegraph = new THREE.Mesh(
      tGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x32ffd2).multiplyScalar(2.2),
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    telegraph.rotation.x = Math.PI / 2;
    telegraph.position.y = -1.32;
    beamGroup.add(telegraph);

    const bGeo = new THREE.CylinderGeometry(0.45, 0.72, beamLen, 10, 1, true);
    bGeo.rotateX(Math.PI / 2);
    bGeo.translate(0, 0, beamLen * 0.5);
    const beamMesh = new THREE.Mesh(
      bGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x1ce6ba).multiplyScalar(2.8),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    beamMesh.visible = false;
    beamGroup.add(beamMesh);

    const cGeo = new THREE.CylinderGeometry(0.18, 0.28, beamLen, 8, 1, true);
    cGeo.rotateX(Math.PI / 2);
    cGeo.translate(0, 0, beamLen * 0.5);
    const coreMesh = new THREE.Mesh(
      cGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xdcfff7).multiplyScalar(4.0),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    coreMesh.visible = false;
    beamGroup.add(coreMesh);

    this.beam = {
      group: beamGroup,
      telegraph,
      beam: beamMesh,
      core: coreMesh,
      active: false,
      age: 0,
      chargeTime: 1.05,
      sweepTime: 1.65,
      startAngle: -0.95,
      sweepSpan: 1.9,
      currentAngle: 0,
      length: beamLen,
      hitCooldown: 0,
    };

    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      const loader = new GLTFLoader();
      loader.load(
        './models/hollow_magus.glb',
        (gltf: GLTF) => this.attachModel(gltf),
        undefined,
        (err) => console.warn('Could not load hollow_magus.glb:', err),
      );
    }
  }

  private attachModel(gltf: GLTF): void {
    const root = gltf.scene;
    root.traverse((child) => {
      const m = child as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat?.isMeshStandardMaterial) {
        mat.envMapIntensity = 0.65;
        mat.emissiveIntensity = 1.65;
        this.modelMat = mat;
      }
    });
    this.modelRoot = root;
    this.group.add(root);

    const mixer = new THREE.AnimationMixer(root);
    this.mixer = mixer;
    for (const clip of gltf.animations) {
      const act = mixer.clipAction(clip);
      const loops = clip.name === 'Idle';
      act.setLoop(loops ? THREE.LoopRepeat : THREE.LoopOnce, loops ? Infinity : 1);
      act.clampWhenFinished = clip.name === 'Death';
      this.actions.set(clip.name, act);
    }
    this.playAnim('Idle', 0.1, true);
  }

  private playAnim(name: string, fade = 0.2, reset = false): void {
    if (!this.mixer) return;
    if (this.currentAnim === name && !reset) return;
    const next = this.actions.get(name);
    if (!next) return;
    next.reset().setEffectiveWeight(1).play();
    const prev = this.actions.get(this.currentAnim);
    if (prev && prev !== next) prev.crossFadeTo(next, fade, false);
    this.currentAnim = name;
  }

  awaken(): void {
    if (this.awakened || !this.alive) return;
    this.awakened = true;
    this.attackCooldown = 1.6;
    this.callbacks.onBanner('The Hollow Magus', 'Shatter his shield with a spell combo');
    this.callbacks.onImpact(0.7, this.x, 2.4, this.z);
    this.callbacks.onAwaken?.();
    this.playAnim('Cast_Book', 0.16, true);
    this.animResetTimer = 1.25;
  }

  /** Shatters the jade shield for 6 seconds when hit by ANY of the 4 spell combos! */
  breakShieldByCombo(comboName: string): void {
    if (!this.alive) return;
    if (!this.awakened) return;
    if (!this.shielded) return;
    this.shielded = false;
    this.shieldBreakTimer = SHIELD_BREAK_TIME;
    this.shieldFlash = 1.0;
    this.beam.active = false;
    this.beam.group.visible = false;
    this.playAnim('Stagger', 0.1, true);
    this.animResetTimer = 1.1;
    this.callbacks.onImpact(1.15, this.x, 2.5, this.z);
    this.callbacks.onShieldShatter?.();
    this.callbacks.onBanner('Shield Shattered', `${comboName} · 6s Vulnerable`);
  }

  /** Apply damage from Arc, spells, or tricks. Blocked while shielded! */
  takeDamage(amount: number): number {
    if (!this.alive || !this.awakened || amount <= 0) return 0;
    if (this.shielded) {
      this.shieldFlash = 1.0;
      this.callbacks.onShieldBounce?.();
      this.callbacks.onStatus('SHIELDED · LAND A COMBO TO BREAK');
      return 0;
    }
    const applied = Math.min(this.hp, amount);
    this.hp = Math.max(0, this.hp - applied);
    this.hitFlash = 1.0;

    if (!this.phase2 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
      this.phase2 = true;
      this.targetHoverY = 1.65;
      this.shieldColorHex = 0x9b6bff;
      this.skullLight.color.setHex(0x8e60ff);
      this.callbacks.onPhase2Eclipse();
      this.callbacks.onBanner('Unbound Archive', 'Phase II · The Eclipse Awakens');
      this.callbacks.onImpact(1.2, this.x, 3.0, this.z);
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.beam.active = false;
      this.beam.group.visible = false;
      this.shield.group.visible = false;
      this.skullLight.visible = false;
      this.clearFx();
      this.playAnim('Death', 0.15, true);
      this.deathTimer = 3.2;
      this.callbacks.onImpact(1.5, this.x, 2.6, this.z);
      this.callbacks.onBanner('Hollow Magus Vanquished', 'The Sanctuary is Free');
      this.callbacks.onDefeated();
    }
    return applied;
  }

  /** Vaporizes skulls inside Aegis Pulse / Singularity radius! */
  clearSkullsInRadius(px: number, pz: number, radius: number): number {
    let cleared = 0;
    for (const sk of this.skulls) {
      if (!sk.alive) continue;
      if (Math.hypot(sk.x - px, sk.z - pz) <= radius) {
        sk.alive = false;
        this.scene.remove(sk.group);
        cleared++;
      }
    }
    return cleared;
  }

  hudSnapshot(): BossHudSnapshot {
    return {
      active: this.awakened && this.alive,
      alive: this.alive,
      hp: this.hp,
      maxHp: this.maxHp,
      shielded: this.shielded,
      shieldTimer: this.shieldBreakTimer,
      phase2: this.phase2,
    };
  }

  reset(): void {
    this.hp = this.maxHp;
    this.alive = true;
    this.awakened = false;
    this.shielded = true;
    this.shieldBreakTimer = 0;
    this.shieldFlash = this.hitFlash = this.animResetTimer = 0;
    this.phase2 = false;
    this.hoverY = 0;
    this.targetHoverY = 0;
    this.attackCooldown = 2.8;
    this.attackIndex = 0;
    this.shieldColorHex = 0x2ae8c6;
    this.skullLight.color.setHex(0x2cf2c6);
    this.skullLight.visible = true;
    this.shield.group.visible = true;
    this.group.position.set(this.x, 0, this.z);
    this.group.visible = true;
    this.modelRoot?.scale.setScalar(1);
    this.deathTimer = 0;
    this.beam.active = false;
    this.beam.group.visible = false;
    this.clearFx();
    this.playAnim('Idle', 0.1, true);
  }

  update(
    dt: number,
    elapsed: number,
    player: PlayerState,
    pullZones: readonly ShotPullZone[],
  ): void {
    const step = Math.max(0, dt);

    if (!this.alive) {
      this.mixer?.update(step);
      this.deathTimer -= step;
      if (this.deathTimer < 1.2 && this.modelRoot) {
        const s = Math.max(0.01, this.deathTimer / 1.2);
        this.modelRoot.scale.setScalar(s);
      }
      if (this.deathTimer <= 0) this.group.visible = false;
      return;
    }

    // Smoothly track the player with ominous slow yaw rotation
    const targetYaw = Math.atan2(player.x - this.x, player.z - this.z);
    let diff = (targetYaw - this.group.rotation.y) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * (1 - Math.exp(-3.5 * step));

    // Levitate smoothly (especially higher in Phase 2!)
    this.hoverY = THREE.MathUtils.damp(this.hoverY, this.targetHoverY, 2.2, step);
    this.group.position.y = this.hoverY + Math.sin(elapsed * 1.4) * (this.phase2 ? 0.25 : 0.08);

    // Shield pulse & vulnerability window countdown
    this.shieldFlash = Math.max(0, this.shieldFlash - step * 3.2);
    this.hitFlash = Math.max(0, this.hitFlash - step * 4.0);
    if (!this.shielded) {
      this.shieldBreakTimer -= step;
      this.shield.group.visible = false;
      if (this.shieldBreakTimer <= 0) {
        this.shielded = true;
        this.shield.group.visible = true;
        this.shieldFlash = 0.85;
        this.callbacks.onShieldReform?.();
        this.callbacks.onStatus('SHIELD REFORMED');
      }
    } else {
      this.shield.group.visible = true;
      this.shield.update(elapsed, this.shieldFlash, this.awakened, this.shieldColorHex);
    }

    this.skullLight.intensity = (this.phase2 ? 16 : 11) + Math.sin(elapsed * 4.2) * 2.2;

    if (this.modelMat) {
      this.modelMat.emissiveIntensity = this.hitFlash > 0 ? 3.2 : this.phase2 ? 2.1 : 1.55;
    }

    if (this.animResetTimer > 0) {
      this.animResetTimer -= step;
      if (this.animResetTimer <= 0) this.playAnim('Idle', 0.24);
    }
    this.mixer?.update(step);

    if (!this.awakened) return;

    // Attack AI cadence (faster in Phase 2, pauses briefly while staggered!)
    if (this.shielded || this.shieldBreakTimer < 3.6) {
      this.attackCooldown -= step * (this.phase2 ? 1.38 : 1.0);
      if (this.attackCooldown <= 0 && !this.beam.active) {
        this.castNextSignatureAttack(player);
        this.attackCooldown = this.phase2 ? 3.2 : 4.2;
      }
    }

    this.updateSpires(step, player);
    this.updateSkulls(step, elapsed, player, pullZones);
    this.updateCages(step, player);
    this.updateBeam(step, player);
  }

  private castNextSignatureAttack(player: PlayerState): void {
    const pick = this.attackIndex % 4;
    this.attackIndex++;
    if (pick === 0) {
      // 1. Staff — Crook of the Rift (3 bone fissure lines toward player!)
      this.playAnim('Cast_Staff', 0.14, true);
      this.animResetTimer = 1.25;
      this.spawnBoneFissures(player);
      this.callbacks.onStatus('CROOK OF THE RIFT');
      this.callbacks.onAttackCast?.('Crook of the Rift');
    } else if (pick === 1) {
      // 2. Floating Skull — Chorus of the Hollow (5 homing spectral skulls!)
      this.playAnim('Cast_Book', 0.14, true);
      this.animResetTimer = 1.25;
      this.spawnChorusSkulls();
      this.callbacks.onStatus('CHORUS OF THE HOLLOW');
      this.callbacks.onAttackCast?.('Chorus of the Hollow');
    } else if (pick === 2) {
      // 3. Grimoire — Forbidden Passage (rune cage + summons 2 Husks!)
      this.playAnim('Cast_Book', 0.14, true);
      this.animResetTimer = 1.25;
      this.spawnGlyphCage(player.x, player.z);
      this.callbacks.onSummonHusks(2, this.x + 2.2, this.z + 3.2);
      this.callbacks.onStatus('FORBIDDEN PASSAGE');
      this.callbacks.onAttackCast?.('Forbidden Passage');
    } else {
      // 4. Staff + Book — Necrotic Eclipse (sweeping void beam!)
      this.playAnim('Cast_Beam', 0.16, true);
      this.animResetTimer = 2.6;
      this.startVoidBeam(player);
      this.callbacks.onStatus('NECROTIC ECLIPSE');
      this.callbacks.onAttackCast?.('Necrotic Eclipse');
    }
  }

  private spawnBoneFissures(player: PlayerState): void {
    const baseAngle = Math.atan2(player.x - this.x, player.z - this.z);
    for (const spread of [-0.32, 0, 0.32]) {
      const a = baseAngle + spread;
      for (let i = 1; i <= 4; i++) {
        const dist = 2.8 + i * 2.9;
        const sx = this.x + Math.sin(a) * dist;
        const sz = this.z + Math.cos(a) * dist;
        const g = new THREE.Group();
        g.position.set(sx, 0.02, sz);

        const tele = new THREE.Mesh(this.teleGeo, this.teleMat.clone());
        tele.rotation.x = -Math.PI / 2;
        g.add(tele);

        const spike = new THREE.Mesh(this.spireGeo, this.spireMat);
        spike.position.y = -2.2;
        spike.rotation.y = i * 1.1;
        g.add(spike);

        this.scene.add(g);
        this.spires.push({
          group: g,
          telegraph: tele,
          spike,
          x: sx,
          z: sz,
          age: 0,
          delay: 0.45 + i * 0.22,
          duration: 1.55,
          erupted: false,
          hitPlayer: false,
        });
      }
    }
  }

  private spawnChorusSkulls(): void {
    const count = this.phase2 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.skullGeo, this.skullMat);
      g.add(body);
      const ang = (i / count) * Math.PI * 2;
      const sx = this.x + Math.cos(ang) * 2.2;
      const sz = this.z + Math.sin(ang) * 2.2;
      g.position.set(sx, 3.6 + this.hoverY, sz);
      this.scene.add(g);
      this.skulls.push({
        group: g,
        x: sx,
        y: 3.6 + this.hoverY,
        z: sz,
        vx: 0,
        vz: 0,
        age: 0,
        launchDelay: 0.5 + i * 0.28,
        launched: false,
        alive: true,
        orbitAngle: ang,
      });
    }
  }

  private spawnGlyphCage(px: number, pz: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x28ffd2).multiplyScalar(2.2),
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 32, 1, 0, Math.PI * 1.65), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(px, 0.14, pz);
    this.scene.add(mesh);
    this.cages.push({ mesh, mat, x: px, z: pz, age: 0, duration: 2.2, radius: 3.6, hitPlayer: false });
  }

  private startVoidBeam(player: PlayerState): void {
    const toPlayer = Math.atan2(player.x - this.x, player.z - this.z);
    this.beam.active = true;
    this.beam.age = 0;
    this.beam.startAngle = toPlayer - 0.95 - this.group.rotation.y;
    this.beam.currentAngle = this.beam.startAngle;
    this.beam.sweepSpan = 1.9;
    this.beam.hitCooldown = 0;
    this.beam.group.visible = true;
    this.beam.telegraph.visible = true;
    this.beam.beam.visible = false;
    this.beam.core.visible = false;
  }

  private updateSpires(dt: number, player: PlayerState): void {
    for (let i = this.spires.length - 1; i >= 0; i--) {
      const sp = this.spires[i];
      sp.age += dt;
      if (sp.age < sp.delay) {
        const p = sp.age / sp.delay;
        sp.telegraph.scale.setScalar(0.5 + p * 0.65);
        (sp.telegraph.material as THREE.MeshBasicMaterial).opacity = 0.25 + p * 0.65;
      } else {
        if (!sp.erupted) {
          sp.erupted = true;
          this.callbacks.onImpact(0.32, sp.x, 0.8, sp.z);
        }
        const post = sp.age - sp.delay;
        const rise = Math.min(1, post / 0.14);
        const sink = post > sp.duration - 0.45 ? (post - (sp.duration - 0.45)) / 0.45 : 0;
        sp.spike.position.y = -2.2 + (rise - sink) * 3.8;
        (sp.telegraph.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 - post);
        if (!sp.hitPlayer && post < 0.35 && Math.hypot(player.x - sp.x, player.z - sp.z) < 1.15) {
          sp.hitPlayer = true;
          this.callbacks.onPlayerHit(14, sp.x, sp.z);
        }
        if (post >= sp.duration) {
          this.scene.remove(sp.group);
          (sp.telegraph.material as THREE.Material).dispose();
          this.spires.splice(i, 1);
        }
      }
    }
  }

  private updateSkulls(
    dt: number,
    elapsed: number,
    player: PlayerState,
    pullZones: readonly ShotPullZone[],
  ): void {
    for (let i = this.skulls.length - 1; i >= 0; i--) {
      const sk = this.skulls[i];
      if (!sk.alive) {
        this.skulls.splice(i, 1);
        continue;
      }
      sk.age += dt;
      if (!sk.launched) {
        const a = sk.orbitAngle + elapsed * 1.9;
        sk.x = this.x + Math.cos(a) * 2.4;
        sk.z = this.z + Math.sin(a) * 2.4;
        sk.y = 3.2 + this.hoverY + Math.sin(elapsed * 4 + i) * 0.25;
        sk.group.position.set(sk.x, sk.y, sk.z);
        if (sk.age >= sk.launchDelay) sk.launched = true;
        continue;
      }

      // Singularity interaction! Skulls get sucked right into black holes!
      let absorbed = false;
      for (const zone of pullZones) {
        const dx = zone.x - sk.x;
        const dz = zone.z - sk.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= zone.absorbRadius) {
          absorbed = true;
          this.callbacks.onImpact(0.22, sk.x, 1.3, sk.z);
          break;
        }
        if (dist < zone.radius) {
          sk.vx += (dx / dist) * 28 * dt;
          sk.vz += (dz / dist) * 28 * dt;
        }
      }
      if (absorbed || sk.age > 6.5) {
        sk.alive = false;
        this.scene.remove(sk.group);
        this.skulls.splice(i, 1);
        continue;
      }

      // Smooth homing curve toward player
      const tx = player.x - sk.x;
      const tz = player.z - sk.z;
      const dist = Math.hypot(tx, tz) || 1;
      const desiredSpeed = this.phase2 ? 9.8 : 8.2;
      sk.vx = THREE.MathUtils.damp(sk.vx, (tx / dist) * desiredSpeed, 2.4, dt);
      sk.vz = THREE.MathUtils.damp(sk.vz, (tz / dist) * desiredSpeed, 2.4, dt);
      sk.x += sk.vx * dt;
      sk.z += sk.vz * dt;
      sk.y = THREE.MathUtils.damp(sk.y, 1.3, 3.2, dt);
      sk.group.position.set(sk.x, sk.y, sk.z);
      sk.group.rotation.y += dt * 4.5;

      if (Math.hypot(player.x - sk.x, player.z - sk.z) < 0.95) {
        this.callbacks.onPlayerHit(10, sk.x, sk.z);
        sk.alive = false;
        this.scene.remove(sk.group);
        this.skulls.splice(i, 1);
      }
    }
  }

  private updateCages(dt: number, player: PlayerState): void {
    for (let i = this.cages.length - 1; i >= 0; i--) {
      const c = this.cages[i];
      c.age += dt;
      const t = c.age / c.duration;
      c.mesh.rotation.z += dt * 2.1;
      c.mesh.scale.setScalar(c.radius * (1.18 - t * 0.85));
      c.mat.opacity = t < 0.8 ? 0.68 : (1 - t) * 3.4;
      const dist = Math.hypot(player.x - c.x, player.z - c.z);
      const curR = c.radius * (1.18 - t * 0.85);
      if (!c.hitPlayer && t > 0.35 && t < 0.9 && Math.abs(dist - curR) < 0.55) {
        c.hitPlayer = true;
        this.callbacks.onPlayerHit(12, c.x, c.z);
      }
      if (t >= 1) {
        this.scene.remove(c.mesh);
        c.mesh.geometry.dispose();
        c.mat.dispose();
        this.cages.splice(i, 1);
      }
    }
  }

  private updateBeam(dt: number, player: PlayerState): void {
    if (!this.beam.active) return;
    const charging = this.beam.age < this.beam.chargeTime;
    this.beam.age += dt;
    if (charging && this.beam.age >= this.beam.chargeTime) this.callbacks.onBeamSweep?.();
    this.beam.hitCooldown = Math.max(0, this.beam.hitCooldown - dt);

    if (this.beam.age < this.beam.chargeTime) {
      this.beam.group.rotation.y = this.beam.startAngle;
      (this.beam.telegraph.material as THREE.MeshBasicMaterial).opacity =
        0.3 + 0.5 * Math.sin((this.beam.age / this.beam.chargeTime) * 18);
      return;
    }

    const sweepT = (this.beam.age - this.beam.chargeTime) / this.beam.sweepTime;
    if (sweepT >= 1) {
      this.beam.active = false;
      this.beam.group.visible = false;
      return;
    }
    this.beam.telegraph.visible = false;
    this.beam.beam.visible = true;
    this.beam.core.visible = true;
    this.beam.currentAngle = this.beam.startAngle + this.beam.sweepSpan * sweepT;
    this.beam.group.rotation.y = this.beam.currentAngle;

    // World beam direction collision check
    const worldAngle = this.group.rotation.y + this.beam.currentAngle;
    const bx = Math.sin(worldAngle);
    const bz = Math.cos(worldAngle);
    const px = player.x - this.x;
    const pz = player.z - this.z;
    const proj = px * bx + pz * bz;
    const perp = Math.abs(px * bz - pz * bx);
    if (this.beam.hitCooldown <= 0 && proj > 1.2 && proj < this.beam.length && perp < 1.05) {
      this.beam.hitCooldown = 0.55;
      this.callbacks.onPlayerHit(18, this.x + bx * proj, this.z + bz * proj);
    }
  }

  private clearFx(): void {
    for (const sp of this.spires) {
      this.scene.remove(sp.group);
      (sp.telegraph.material as THREE.Material).dispose();
    }
    this.spires.length = 0;
    for (const sk of this.skulls) {
      this.scene.remove(sk.group);
    }
    this.skulls.length = 0;
    for (const c of this.cages) {
      this.scene.remove(c.mesh);
      c.mesh.geometry.dispose();
      c.mat.dispose();
    }
    this.cages.length = 0;
  }
}
