import type { EnemyKind } from '../enemies/enemy';
import type { SpellKey } from '../magic/types';
import type { AudioEngine, SpatialParams } from './audioEngine';
import {
  playAegisPulse,
  playArcFire,
  playArcHit,
  playAstralWakeArm,
  playAstralWakePop,
  playDash,
  playEnemyDeath,
  playEnemyHit,
  playFootstep,
  playPlayerDeath,
  playPlayerHit,
  playShotAbsorbed,
  playSigilFizzle,
  playSigilSlowEnter,
  playSigilSlowExit,
  playSpitterShoot,
  playWaveClear,
  playWaveStart,
} from './sfxPlayer';
import { playCombo, playSpellCast, playSpellImpact, playStormHit, playTimeFreeze } from './sfxSpells';
import {
  playBossAwaken,
  playBossBeamCharge,
  playBossBeamSweep,
  playBossCastCage,
  playBossCastSkulls,
  playBossCastStaff,
  playBossPhase2Eclipse,
  playBossShieldBounce,
  playBossShieldReform,
  playBossShieldShatter,
  playBossVictory,
} from './sfxBoss';

export class Sfx {
  private hum: { oscA: OscillatorNode; oscB: OscillatorNode; gain: GainNode } | null = null;

  constructor(private readonly engine: AudioEngine) {}

  footstep(): void {
    playFootstep(this.engine);
  }

  dash(): void {
    playDash(this.engine);
  }

  astralWakeArm(): void {
    playAstralWakeArm(this.engine);
  }

  astralWakePop(spatial?: SpatialParams): void {
    playAstralWakePop(this.engine, spatial);
  }

  aegisPulse(parriedCount: number): void {
    playAegisPulse(this.engine, parriedCount);
  }

  playerHit(): void {
    playPlayerHit(this.engine);
  }

  playerDeath(): void {
    playPlayerDeath(this.engine);
  }

  arcFire(empowered = false): void {
    playArcFire(this.engine, empowered);
  }

  arcHit(empowered = false, spatial?: SpatialParams): void {
    playArcHit(this.engine, empowered, spatial);
  }

  sigilSlowEnter(): void {
    playSigilSlowEnter(this.engine);
  }

  sigilSlowExit(): void {
    playSigilSlowExit(this.engine);
  }

  sigilFizzle(): void {
    playSigilFizzle(this.engine);
  }

  /** Quiet crystalline hum while drawing a sigil; toggles a persistent low-volume voice. */
  sigilStrokeHum(active: boolean): void {
    const ctx = this.engine.ctx;
    if (!ctx || !this.engine.sfxGain) return;
    if (!this.hum) {
      try {
        const gain = ctx.createGain();
        gain.gain.value = 0;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 920;
        filter.Q.value = 3.2;
        const oscA = ctx.createOscillator();
        oscA.type = 'sine';
        oscA.frequency.value = 660;
        const oscB = ctx.createOscillator();
        oscB.type = 'triangle';
        oscB.frequency.value = 990;
        oscB.detune.value = 7;
        oscA.connect(filter);
        oscB.connect(filter);
        filter.connect(gain);
        gain.connect(this.engine.sfxGain);
        if (this.engine.reverbInput) {
          const send = ctx.createGain();
          send.gain.value = 0.25;
          gain.connect(send);
          send.connect(this.engine.reverbInput);
        }
        oscA.start();
        oscB.start();
        this.hum = { oscA, oscB, gain };
      } catch {
        return;
      }
    }
    const target = active && !this.engine.muted ? 0.018 : 0;
    try {
      this.hum.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    } catch {
      // Ignore automation errors on closed contexts.
    }
  }

  spellCast(key: SpellKey): void {
    playSpellCast(this.engine, key);
  }

  spellImpact(key: SpellKey, spatial?: SpatialParams): void {
    playSpellImpact(this.engine, key, spatial);
  }

  stormHit(spatial?: SpatialParams): void {
    playStormHit(this.engine, spatial);
  }

  timeFreeze(spatial?: SpatialParams): void {
    playTimeFreeze(this.engine, spatial);
  }

  combo(name: string): void {
    playCombo(this.engine, name);
  }

  enemyHit(kind: EnemyKind, spatial?: SpatialParams): void {
    playEnemyHit(this.engine, kind, spatial);
  }

  enemyDeath(spatial?: SpatialParams): void {
    playEnemyDeath(this.engine, spatial);
  }

  spitterShoot(spatial?: SpatialParams): void {
    playSpitterShoot(this.engine, spatial);
  }

  shotAbsorbed(spatial?: SpatialParams): void {
    playShotAbsorbed(this.engine, spatial);
  }

  waveStart(): void {
    playWaveStart(this.engine);
  }

  waveClear(): void {
    playWaveClear(this.engine);
  }

  bossAwaken(spatial?: SpatialParams): void {
    playBossAwaken(this.engine, spatial);
  }

  bossShieldBounce(spatial?: SpatialParams): void {
    playBossShieldBounce(this.engine, spatial);
  }

  bossShieldShatter(spatial?: SpatialParams): void {
    playBossShieldShatter(this.engine, spatial);
  }

  bossShieldReform(spatial?: SpatialParams): void {
    playBossShieldReform(this.engine, spatial);
  }

  bossCastStaff(spatial?: SpatialParams): void {
    playBossCastStaff(this.engine, spatial);
  }

  bossCastSkulls(spatial?: SpatialParams): void {
    playBossCastSkulls(this.engine, spatial);
  }

  bossCastCage(spatial?: SpatialParams): void {
    playBossCastCage(this.engine, spatial);
  }

  bossBeamCharge(spatial?: SpatialParams): void {
    playBossBeamCharge(this.engine, spatial);
  }

  bossBeamSweep(spatial?: SpatialParams): void {
    playBossBeamSweep(this.engine, spatial);
  }

  bossPhase2Eclipse(): void {
    playBossPhase2Eclipse(this.engine);
  }

  bossVictory(): void {
    playBossVictory(this.engine);
  }

  reset(): void {
    this.sigilStrokeHum(false);
  }
}
