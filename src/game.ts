import * as THREE from 'three';
import type { AmbienceMood } from './audio/ambience';
import { GameAudio } from './audio/gameAudio';
import { CONFIG } from './config';
import { createArena } from './core/arena';
import { ThirdPersonCamera } from './core/camera';
import { GraphicsSettings } from './core/graphicsSettings';
import { Input } from './core/input';
import { createLighting } from './core/lighting';
import { Loop } from './core/loop';
import { WorldTime } from './core/worldTime';
import { createPlayerState, updatePlayer } from './core/movement';
import { createPlayerView } from './core/player';
import { PostFx } from './core/postFx';
import { createSky } from './core/sky';
import { warmup } from './core/warmup';
import { CombatField } from './enemies/combatField';
import { HollowMagusBoss } from './enemies/hollowMagus';
import { computeAimPoint } from './magic/aim';
import { ArcaneTricks } from './magic/arcaneTricks';
import { SigilFocus } from './magic/sigilFocus';
import { SPELLS } from './magic/spells';
import { SpellSystem } from './magic/spellSystem';
import type { SpellKey } from './magic/types';
import {
  createPlayerHealth,
  damagePlayer,
  healOnWaveClear,
  isDashInvulnerable,
  tickPlayerHealth,
  type PlayerHealth,
} from './player/health';
import { DeathOverlay } from './ui/deathOverlay';
import { Hud } from './ui/hud';
import { MagicTree } from './ui/magicTree';
import { gainXp, progress, type Profile } from './progression/profile';
import { LocalProgress } from './progression/save';
import type { PerfOverlay } from './ui/perfOverlay';
import { SensitivitySlider } from './ui/sensitivity';

export function startGame(renderer: THREE.WebGLRenderer, perf: PerfOverlay): void {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(CONFIG.world.fogColor, CONFIG.world.fogNear, CONFIG.world.fogFar);
  const sky = createSky();
  const arena = createArena();
  scene.add(sky);
  scene.add(arena);
  createLighting(scene, renderer);

  const camera = new THREE.PerspectiveCamera(
    CONFIG.camera.fov,
    window.innerWidth / window.innerHeight,
    0.1,
    600,
  );
  const postFx = new PostFx(renderer, scene, camera);
  const graphics = new GraphicsSettings(renderer, scene, postFx);

  const player = createPlayerState();
  let health: PlayerHealth = createPlayerHealth();
  const playerView = createPlayerView(renderer, scene);
  scene.add(playerView.group);

  const updateEnvironment = (time: number) => {
    arena.userData.update?.(time);
    sky.userData.update?.(time);
  };
  if (new URLSearchParams(location.search).has('benchmark')) {
    void import('./core/benchmark').then(m => m.benchmark(
      renderer, scene, camera, graphics, postFx, playerView, perf, updateEnvironment,
    ));
    return;
  }
  const cameraRig = new ThirdPersonCamera(camera);
  const input = new Input(renderer.domElement);
  const hud = new Hud();
  const clock = new WorldTime();
  new SensitivitySlider((sensitivity) => cameraRig.setSensitivity(sensitivity));
  const audio = new GameAudio();
  const focus = new SigilFocus(input, audio, playerView, hud, scene);
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) {
      event.preventDefault();
      audio.toggleMute();
    }
  });

  let spellSystem!: SpellSystem;
  let deathOverlay!: DeathOverlay;
  let boss!: HollowMagusBoss;
  let arcaneTricks!: ArcaneTricks;
  let dead = false;
  let won = false;
  let started = false;
  let runPending = true;
  let victoryTimer: number | null = null;
  let stepAccumulator = 0;
  const save = new LocalProgress();
  let runXp = 0;
  let pendingXp = 0;

  function syncProgress(profile: Profile, levelsGained = 0): void {
    spellSystem.setProfile(profile);
    hud.updateProgress(profile, runXp, levelsGained);
  }

  // A combo can kill a whole wave. Write the combined reward once per frame.
  function collectXp(): void {
    const previous = save.profile;
    const next = gainXp(previous, pendingXp);
    pendingXp = 0;
    if (next === previous) return;
    runXp += next.xp - previous.xp;
    save.update(next);
    syncProgress(next, progress(next).level - progress(previous).level);
  }

  const applyPlayerDamage = (damage: number, sourceX: number, sourceZ: number): void => {
    if (dead || won) return;
    const applied = damagePlayer(health, damage, isDashInvulnerable(player));
    if (applied <= 0) return;
    playerView.playHit();
    hud.flashHurt();
    postFx.pulseImpact(Math.min(0.85, 0.28 + damage / 40));
    postFx.shockwave(sourceX, 1.2, sourceZ, 0.3);
    cameraRig.addShake(0.4 + damage / 30);
    if (health.hp <= 0) {
      dead = true;
      audio.sfx.playerDeath();
      focus.cancel();
      deathOverlay.show(combat.waveNumber, combat.totalWaves);
      hud.showStatus('YOU FELL');
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      audio.sfx.playerHit();
    }
  };

  const feedback = {
    impact(strength: number, x: number, y: number, z: number) {
      postFx.pulseImpact(strength);
      postFx.shockwave(x, y, z, strength);
      cameraRig.addShake(strength * CONFIG.lab.shakeStrength);
    },
    rumble(strength: number) {
      cameraRig.addShake(strength * CONFIG.lab.shakeStrength);
    },
    combo(name: string) {
      hud.showCombo(name);
      audio.sfx.combo(name);
    },
    status(text: string) {
      hud.showStatus(text);
    },
  };

  const combat = new CombatField(
    scene,
    {
      onPlayerHit: applyPlayerDamage,
      onWaveStarted(wave, totalWaves, enemyCount) {
        hud.showWaveBanner(`Wave ${wave}`, `${enemyCount} enemies approach · ${wave} / ${totalWaves}`);
        audio.sfx.waveStart();
      },
      onWaveCleared(wave, totalWaves) {
        pendingXp += CONFIG.progression.xp.wave;
        spellSystem.onWaveCleared(wave);
        const healed = dead ? 0 : healOnWaveClear(health);
        const vitality = healed > 0 ? `+${healed} vitality` : 'Vitality full';
        const healText = `${vitality} · Cooldowns −${spellSystem.cooldownBonus}%`;
        if (wave < totalWaves) {
          hud.showWaveBanner(`Wave ${wave} cleared`, healText);
        } else {
          hud.showWaveBanner('All waves cleared', healText);
        }
        audio.sfx.waveClear();
      },
      onAllWavesCleared() {
        boss.awaken();
      },
      onShotAbsorbed(x, z) {
        postFx.pulseImpact(0.14);
        postFx.shockwave(x, 1.25, z, 0.22);
        audio.sfx.shotAbsorbed(audio.spatial(x, z));
      },
      onEnemyHit(kind, x, z) {
        audio.sfx.enemyHit(kind, audio.spatial(x, z));
      },
      onEnemyDeath(kind, x, z) {
        pendingXp += CONFIG.progression.xp[kind];
        audio.sfx.enemyDeath(audio.spatial(x, z));
      },
      onSpitterShot(x, z) {
        audio.sfx.spitterShoot(audio.spatial(x, z));
      },
    },
    {
      isFrozen: (enemy) => spellSystem.isFrozen(enemy),
      isGrabbed: (enemy) => spellSystem.isGrabbed(enemy),
      pullZones: () => spellSystem.getSingularityPullZones(),
    },
  );

  boss = new HollowMagusBoss(scene, {
    onPlayerHit: applyPlayerDamage,
    onSummonHusks(count, x, z) {
      combat.summonHusks(count, x, z);
    },
    onImpact(strength, x, y, z) {
      feedback.impact(strength, x, y, z);
    },
    onBanner(title, subtitle) {
      hud.showWaveBanner(title, subtitle);
    },
    onStatus(text) {
      hud.showStatus(text);
    },
    onAwaken() {
      audio.sfx.bossAwaken(audio.spatial(boss.x, boss.z));
    },
    onShieldBounce() {
      audio.sfx.bossShieldBounce(audio.spatial(boss.x, boss.z));
    },
    onShieldShatter() {
      audio.sfx.bossShieldShatter(audio.spatial(boss.x, boss.z));
    },
    onShieldReform() {
      audio.sfx.bossShieldReform(audio.spatial(boss.x, boss.z));
    },
    onAttackCast(attackName) {
      const spatial = audio.spatial(boss.x, boss.z);
      if (attackName === 'Crook of the Rift') {
        audio.sfx.bossCastStaff(spatial);
      } else if (attackName === 'Chorus of the Hollow') {
        audio.sfx.bossCastSkulls(spatial);
      } else if (attackName === 'Forbidden Passage') {
        audio.sfx.bossCastCage(spatial);
      } else if (attackName === 'Necrotic Eclipse') {
        audio.sfx.bossBeamCharge(spatial);
      }
    },
    onBeamSweep() {
      audio.sfx.bossBeamSweep(audio.spatial(boss.x, boss.z));
    },
    onPhase2Eclipse() {
      arena.userData.setBrazierMood?.('eclipse');
      sky.userData.setEclipse?.(true);
      audio.sfx.bossPhase2Eclipse();
    },
    onDefeated() {
      pendingXp += CONFIG.progression.xp.boss;
      won = true;
      focus.cancel();
      audio.sfx.bossVictory();
      victoryTimer = window.setTimeout(() => {
        victoryTimer = null;
        if (!won) return;
        deathOverlay.showVictory(combat.waveNumber, combat.totalWaves);
        if (document.pointerLockElement) document.exitPointerLock();
      }, 2400);
    },
  });

  arcaneTricks = new ArcaneTricks(scene, {
    onDamageArea(x, z, radius, damage, tint) {
      for (const enemy of combat.enemies) {
        if (!enemy.alive) continue;
        if (Math.hypot(enemy.x - x, enemy.z - z) <= radius + enemy.radius) {
          spellSystem.dealDamage(enemy, damage, x, z, tint);
        }
      }
      spellSystem.dealAreaDamage(x, z, radius, damage);
    },
    onClearProjectiles(x, z, radius) {
      return combat.clearShotsInRadius(x, z, radius) + boss.clearSkullsInRadius(x, z, radius);
    },
    onImpact(strength, x, y, z) {
      feedback.impact(strength, x, y, z);
    },
    onStatus(text) {
      hud.showStatus(text);
    },
    onWakeArm() {
      audio.sfx.astralWakeArm();
    },
    onWakePop(x, z) {
      audio.sfx.astralWakePop(audio.spatial(x, z));
    },
    onAegisPulse(parriedCount) {
      audio.sfx.aegisPulse(parriedCount);
    },
  });

  spellSystem = new SpellSystem(scene, combat.enemies, feedback, renderer.getPixelRatio(), {
    cast: (key) => audio.sfx.spellCast(key),
    impact: (key, x, z) => audio.sfx.spellImpact(key, audio.spatial(x, z)),
    freeze: (x, z) => audio.sfx.timeFreeze(audio.spatial(x, z)),
    stormHit: (x, z) => audio.sfx.stormHit(audio.spatial(x, z)),
    arcFire: (empowered) => audio.sfx.arcFire(empowered),
    arcHit: (empowered, x, z) => audio.sfx.arcHit(empowered, audio.spatial(x, z)),
  });
  spellSystem.setBoss(boss);
  syncProgress(save.profile);
  spellSystem.lights.update(graphics.quality);
  void warmup(renderer, camera, scene, spellSystem.effects)
    .catch(err => console.warn('GPU warmup failed', err));

  deathOverlay = new DeathOverlay(() => restart());

  const tree = new MagicTree(save, syncProgress, openTree);
  function openTree(spell?: SpellKey): void {
    if (tree.open || victoryTimer !== null) return;
    const playing = input.locked && !dead && !won;
    focus.cancel();
    clock.scale = 1;
    if (playing) {
      audio.setPaused(true);
      document.exitPointerLock();
    }
    tree.show({
      spell,
      betweenRuns: !started || dead || won,
      cooldownBonus: dead || won ? 0 : spellSystem.cooldownBonus,
      resume: playing ? () => input.requestLock() : undefined,
    });
  }
  document.querySelectorAll('.open-tree').forEach(button => button.addEventListener('click', () => openTree()));
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyT' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (tree.open) tree.close();
    else openTree();
  });
  document.getElementById('enter-game')!.addEventListener('click', () => input.requestLock());
  document.getElementById('resume')!.addEventListener('click', () => input.requestLock());
  document.getElementById('restart-run')!.addEventListener('click', restart);
  function restart(): void {
    if (!dead && !won && (!started || input.locked)) return;
    if (victoryTimer !== null) {
      window.clearTimeout(victoryTimer);
      victoryTimer = null;
    }
    focus.cancel();
    dead = false;
    won = false;
    deathOverlay.hide();
    audio.reset();
    stepAccumulator = 0;
    Object.assign(player, createPlayerState());
    health = createPlayerHealth();
    cameraRig.reset();
    playerView.reset();
    postFx.reset();
    spellSystem.reset();
    runXp = 0;
    syncProgress(save.profile);
    combat.reset();
    boss.reset();
    arcaneTricks.reset();
    arena.userData.setBrazierMood?.('normal');
    sky.userData.setEclipse?.(false);
    clock.scale = 1;
    runPending = true;
    input.requestLock();
  }

  const dir = new THREE.Vector3();

  document.getElementById('magic-tree')!.addEventListener('close', () => perf.reset());
  const loop = new Loop((dt: number, realTime: number) => {
    if (tree.open) return;
    const { dx, dy } = input.consumeMouseDelta();
    if (input.locked) cameraRig.addLook(dx, dy);
    audio.updateListener(player.x, player.z, cameraRig.yaw);

    const active = input.locked && !dead && !won;
    if (active && runPending) {
      runPending = false;
      started = true;
      audio.unlock();
      combat.begin();
    }

    const drawing = active && input.isDrawing();
    const paused = started && !input.locked && !dead && !won;
    if (paused) focus.cancel();
    audio.setPaused(paused);
    const worldDt = clock.tick(dt, drawing, paused || dead);
    const elapsed = clock.elapsed;

    const forward = active ? Number(input.isDown('KeyW')) - Number(input.isDown('KeyS')) : 0;
    const strafe = active ? Number(input.isDown('KeyD')) - Number(input.isDown('KeyA')) : 0;
    const yaw = cameraRig.yaw;
    const sinYaw = Math.sin(yaw);
    const cosYaw = Math.cos(yaw);
    const moveX = strafe * cosYaw - forward * sinYaw;
    const moveZ = -strafe * sinYaw - forward * cosYaw;
    const dash = active && input.consumePress('Space');
    if (active) {
      tickPlayerHealth(health, worldDt);
      const preX = player.x;
      const preZ = player.z;
      const dashed = updatePlayer(player, { x: moveX, z: moveZ, dash }, worldDt);
      if (dashed) {
        cameraRig.kick();
        audio.sfx.dash();
        arcaneTricks.spawnDashWake(preX, preZ, player.dashDirX, player.dashDirZ);
      }
      const speed = Math.hypot(player.vx, player.vz);
      if (player.dashTime > 0 || speed < 0.6) {
        stepAccumulator = 0;
      } else {
        stepAccumulator += speed * worldDt;
        if (stepAccumulator >= CONFIG.player.strideLength / 2) {
          stepAccumulator %= CONFIG.player.strideLength / 2;
          audio.sfx.footstep();
        }
      }
      if (boss.alive) {
        const bdx = player.x - boss.x;
        const bdz = player.z - boss.z;
        const bdist = Math.hypot(bdx, bdz);
        const minBossDist = boss.radius + 0.55;
        if (bdist < minBossDist) {
          const nx = bdist > 0.001 ? bdx / bdist : 0;
          const nz = bdist > 0.001 ? bdz / bdist : 1;
          player.x = boss.x + nx * minBossDist;
          player.z = boss.z + nz * minBossDist;
        }
      }
    }

    if (!paused) cameraRig.update(dt, player.x, player.z, clock.focus);
    camera.updateMatrixWorld();
    camera.getWorldDirection(dir);
    const aim = computeAimPoint(
      camera.position.x,
      camera.position.y,
      camera.position.z,
      dir.x,
      dir.y,
      dir.z,
      player.x,
      player.z,
      -Math.sin(cameraRig.yaw),
      -Math.cos(cameraRig.yaw),
      CONFIG.arena.playRadius,
    );

    if (active) {
      focus.update(dt, realTime, aim, player, spellSystem);
      if (input.consumePress('KeyQ')) {
        if (arcaneTricks.triggerAegisPulse(player.x, player.z)) {
          playerView.playCast('skybreak');
        }
      }
      if (input.consumePress('KeyB') && boss.alive && !boss.awakened) {
        boss.awaken();
      }
      for (const spell of SPELLS) {
        if (input.consumePress(`Digit${spell.id}`)) {
          if (spellSystem.cast(spell.key, aim.x, aim.z, player)) {
            playerView.playCast(spell.key);
          }
        }
      }
      if (input.consumeClick()) {
        spellSystem.fireArc(aim.x, aim.z, player);
      }
    }

    if (active) {
      spellSystem.update(worldDt, elapsed, player);
      arcaneTricks.update(worldDt, elapsed);
      combat.update(worldDt, elapsed, player, camera, true);
    } else if (won) {
      arcaneTricks.update(worldDt, elapsed);
    }
    if (!paused && !dead) {
      boss.update(worldDt, elapsed, player, spellSystem.getSingularityPullZones());
    }
    if (pendingXp) collectXp();
    const mood: AmbienceMood =
      !started || dead || won
        ? 'menu'
        : boss.awakened && boss.alive
          ? boss.phase2
            ? 'eclipse'
            : 'boss'
          : 'combat';
    audio.setMood(mood);
    updateEnvironment(elapsed);
    if (!paused && !dead) playerView.sync(player, worldDt, elapsed);
    spellSystem.lights.update(graphics.quality);
    postFx.render(worldDt);

    const snapshot = combat.snapshot();
    hud.update({
      locked: input.locked,
      started,
      dead: dead || won,
      health: health.hp,
      maxHealth: health.maxHp,
      wave: snapshot.wave,
      totalWaves: snapshot.totalWaves,
      remaining: snapshot.remaining,
      dashCooldown: player.dashCooldown,
      dashMax: CONFIG.player.dashCooldown,
      cooldowns: spellSystem.cooldowns,
      cooldownTotals: spellSystem.cooldownTotals,
      slowScale: clock.scale,
      drawing,
      aegisCooldown: arcaneTricks.aegisCooldown,
      boss: boss.hudSnapshot(),
    });
    perf.update();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    postFx.setSize(window.innerWidth, window.innerHeight);
  });

  loop.start();
}
