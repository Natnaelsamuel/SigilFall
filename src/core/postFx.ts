import * as THREE from 'three';
import {
  BloomEffect,
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ShockWaveEffect,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { CONFIG } from '../config';

export type GraphicsQuality = 'low' | 'high';

export class PostFx {
  private readonly highComposer: EffectComposer;
  private readonly lowComposer: EffectComposer;
  private readonly chromatic: ChromaticAberrationEffect;
  private readonly shockWave: ShockWaveEffect;
  private readonly shockPass: EffectPass;
  private shockTimer = 0;
  private warmShock = true;
  private quality: GraphicsQuality = 'high';
  private impactEnergy = 0;
  private readonly offset = new THREE.Vector2();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const g = CONFIG.graphics;
    this.highComposer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    this.highComposer.addPass(new RenderPass(scene, camera));

    const bloom = new BloomEffect({
      luminanceThreshold: g.bloomThreshold,
      luminanceSmoothing: g.bloomSmoothing,
      mipmapBlur: true,
      intensity: g.bloomIntensity,
      radius: g.bloomRadius,
    });
    const vignette = new VignetteEffect({
      offset: g.vignetteOffset,
      darkness: g.vignetteDarkness,
    });
    this.chromatic = new ChromaticAberrationEffect({
      offset: new THREE.Vector2(0, 0),
      radialModulation: true,
      modulationOffset: 0.35,
    });
    const toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.shockWave = new ShockWaveEffect(camera, new THREE.Vector3(), {
      speed: g.shockSpeed,
      maxRadius: g.shockRadius,
      waveSize: g.shockWaveSize,
      amplitude: g.shockAmplitude,
    });

    this.shockPass = new EffectPass(camera, this.shockWave);
    this.shockPass.enabled = false;
    this.highComposer.addPass(new EffectPass(camera, bloom, vignette, this.chromatic, toneMapping));
    this.highComposer.addPass(this.shockPass);
    this.highComposer.addPass(new EffectPass(camera, new SMAAEffect()));

    this.lowComposer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    this.lowComposer.addPass(new RenderPass(scene, camera));
    this.lowComposer.addPass(
      new EffectPass(camera, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new SMAAEffect()),
    );
  }

  setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
  }

  reset(): void {
    this.shockPass.enabled = false;
    this.shockTimer = 0;
    this.impactEnergy = 0;
    this.offset.set(0, 0);
  }

  pulseImpact(strength = 1): void {
    this.impactEnergy = Math.min(1.6, Math.max(this.impactEnergy, strength));
  }

  shockwave(x: number, y: number, z: number, strength = 1): void {
    this.shockWave.position.set(x, y, z);
    this.shockWave.amplitude = Math.min(0.13, CONFIG.graphics.shockAmplitude * strength);
    this.shockWave.explode();
    this.shockTimer = 1.15;
    this.shockPass.enabled = true;
  }

  setSize(width: number, height: number): void {
    this.highComposer.setSize(width, height);
    this.lowComposer.setSize(width, height);
  }

  render(dt: number): void {
    if (this.shockTimer > 0) {
      this.shockTimer = Math.max(0, this.shockTimer - dt);
      if (this.shockTimer === 0) this.shockPass.enabled = false;
    }
    if (this.impactEnergy > 0.001) {
      this.impactEnergy = Math.max(0, this.impactEnergy - dt * 3.2);
      const amount = this.impactEnergy * CONFIG.graphics.chromaticImpact;
      this.offset.set(amount, amount * 0.35);
    } else {
      this.offset.set(0, 0);
    }
    this.chromatic.offset = this.offset;
    if (this.quality === 'low') this.lowComposer.render(dt);
    else {
      // Compile the distortion pass on the title screen before the first hit.
      this.shockPass.enabled = this.warmShock || this.shockTimer > 0;
      this.highComposer.render(dt);
      this.warmShock = false;
    }
  }
}
