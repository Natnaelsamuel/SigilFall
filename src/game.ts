import * as THREE from 'three';
import { CONFIG } from './config';
import { createArena } from './core/arena';
import { ThirdPersonCamera } from './core/camera';
import { GraphicsSettings } from './core/graphicsSettings';
import { Input } from './core/input';
import { createLighting } from './core/lighting';
import { Loop } from './core/loop';
import { createPlayerState, updatePlayer } from './core/movement';
import { createPlayerView } from './core/player';
import { PostFx } from './core/postFx';
import { createSky } from './core/sky';
import { CombatField } from './enemies/combatField';
import { damageEnemy } from './enemies/enemy';
import { HollowMagusBoss } from './enemies/hollowMagus';
import { computeAimPoint } from './magic/aim';
import { ArcaneTricks } from './magic/arcaneTricks';
import { matchStroke, recognizeStroke } from './magic/recognizer';
import { SPELLS, spellByKey } from './magic/spells';
import { SpellSystem } from './magic/spellSystem';
import { StrokeBuilder } from './magic/stroke';
import type { StrokeMatch } from './magic/types';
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
import type { PerfOverlay } from './ui/perfOverlay';
import { SensitivitySlider } from './ui/sensitivity';
import { StrokeCanvas } from './ui/strokeCanvas';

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
  new GraphicsSettings(renderer, scene, postFx);

  const player = createPlayerState();
  let health: PlayerHealth = createPlayerHealth();
  const playerView = createPlayerView(renderer, scene);
  scene.add(playerView.group);

  const cameraRig = new ThirdPersonCamera(camera);
  const input = new Input(renderer.domElement);
  const hud = new Hud();
  const strokeCanvas = new StrokeCanvas();
  const stroke = new StrokeBuilder();
  new SensitivitySlider((sensitivity) => cameraRig.setSensitivity(sensitivity));

  let spellSystem!: SpellSystem;
  let deathOverlay!: DeathOverlay;
  let boss!: HollowMagusBoss;
  let arcaneTricks!: ArcaneTricks;
  let dead = false;
  let won = false;
  let started = false;
  let runPending = true;
  let victoryTimer: number | null = null;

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
      strokeCanvas.clear();
      deathOverlay.show(combat.waveNumber, combat.totalWaves);
      hud.showStatus('YOU FELL');
      if (document.pointerLockElement) document.exitPointerLock();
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
      if (boss?.alive && boss.awakened) boss.breakShieldByCombo(name);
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
      },
      onWaveCleared(wave, totalWaves) {
        const healed = dead ? 0 : healOnWaveClear(health);
        const healText = healed > 0 ? `+${healed} vitality` : 'Vitality full';
        if (wave < totalWaves) {
          hud.showWaveBanner(`Wave ${wave} cleared`, healText);
        } else {
          hud.showWaveBanner('All waves cleared', healText);
        }
      },
      onAllWavesCleared() {
        boss.awaken();
      },
      onShotAbsorbed(x, z) {
        postFx.pulseImpact(0.14);
        postFx.shockwave(x, 1.25, z, 0.22);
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
    onPhase2Eclipse() {
      arena.userData.setBrazierMood?.('eclipse');
      sky.userData.setEclipse?.(true);
    },
    onDefeated() {
      won = true;
      victoryTimer = window.setTimeout(() => {
        if (!won) return;
        strokeCanvas.clear();
        deathOverlay.showVictory(combat.waveNumber, combat.totalWaves);
        if (document.pointerLockElement) document.exitPointerLock();
      }, 2400);
    },
  });

  arcaneTricks = new ArcaneTricks(scene, {
    onDamageArea(x, z, radius, damage, tint) {
      for (const enemy of combat.enemies) {
        if (!enemy.alive) continue;
        if (Math.hypot(enemy.x - x, enemy.z - z) <= radius) {
          damageEnemy(enemy, damage, x, z, tint, {
            lifted: enemy.liftY > 0.05,
            grabbed: enemy.grabbed,
            timeFrozen: spellSystem.isFrozen(enemy),
          });
        }
      }
      if (boss.alive && Math.hypot(boss.x - x, boss.z - z) <= radius + boss.radius) {
        boss.takeDamage(damage);
      }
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
  });

  const makeSpellSystem = (): SpellSystem => {
    const sys = new SpellSystem(scene, combat.enemies, feedback, Math.min(window.devicePixelRatio || 1, 2));
    sys.setBoss(boss);
    return sys;
  };
  spellSystem = makeSpellSystem();

  deathOverlay = new DeathOverlay(() => restart());

  function restart(): void {
    if (!dead && !won) return;
    if (victoryTimer !== null) {
      window.clearTimeout(victoryTimer);
      victoryTimer = null;
    }
    dead = false;
    won = false;
    deathOverlay.hide();
    Object.assign(player, createPlayerState());
    health = createPlayerHealth();
    cameraRig.reset();
    spellSystem.dispose();
    spellSystem = makeSpellSystem();
    combat.reset();
    boss.reset();
    arcaneTricks.reset();
    arena.userData.setBrazierMood?.('normal');
    sky.userData.setEclipse?.(false);
    strokeCanvas.clear();
    runPending = true;
    input.requestLock();
  }

  let slowScale = 1;
  let wasDrawing = false;
  let previewTimer = 0;
  let preview: StrokeMatch | null = null;
  const dir = new THREE.Vector3();

  const loop = new Loop((dt: number, elapsed: number) => {
    const { dx, dy } = input.consumeMouseDelta();
    if (input.locked) cameraRig.addLook(dx, dy);

    const active = input.locked && !dead && !won;
    if (active && runPending) {
      runPending = false;
      started = true;
      combat.begin();
    }

    const drawing = active && input.isDrawing();
    const targetSlow = drawing ? CONFIG.magic.slowFactor : 1;
    const rate = targetSlow < slowScale ? CONFIG.magic.slowEnter : CONFIG.magic.slowExit;
    slowScale = THREE.MathUtils.damp(slowScale, targetSlow, rate, dt);
    if (Math.abs(slowScale - targetSlow) < 0.001) slowScale = targetSlow;
    const worldDt = dt * slowScale;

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
        arcaneTricks.spawnDashWake(preX, preZ, player.dashDirX, player.dashDirZ);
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

    cameraRig.update(dt, player.x, player.z);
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
      -sinYaw,
      -cosYaw,
      CONFIG.arena.playRadius,
    );

    if (drawing && !wasDrawing) {
      stroke.start(window.innerWidth / 2, window.innerHeight / 2);
      preview = null;
      previewTimer = 0;
    }
    if (drawing) {
      const delta = input.consumeStrokeDelta();
      stroke.addDelta(delta.dx, delta.dy);
      previewTimer -= dt;
      if (previewTimer <= 0) {
        preview = matchStroke(stroke.points);
        previewTimer = 0.08;
      }
      const previewSpell = preview !== null && preview.accepted ? spellByKey(preview.spellKey) : null;
      const color = previewSpell ? previewSpell.accent : '#9fe8ff';
      const label = previewSpell ? previewSpell.name : '';
      strokeCanvas.draw(stroke.points, color, label, elapsed);
    } else if (wasDrawing) {
      if (active) {
        const points = stroke.snapshot();
        const match = recognizeStroke(points);
        if (match) {
          const spell = spellByKey(match.spellKey);
          if (spellSystem.castBySigil(match.sigil, aim.x, aim.z, player)) {
            playerView.playCast(spell.key);
          }
          strokeCanvas.end(points, spell.accent);
        } else {
          strokeCanvas.end(points, '#ff8a8a');
          hud.showStatus('FIZZLE');
        }
      } else {
        strokeCanvas.clear();
      }
    }

    if (active) {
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
    wasDrawing = drawing;

    if (active) {
      spellSystem.update(worldDt, elapsed, player);
      arcaneTricks.update(worldDt, elapsed);
      combat.update(worldDt, elapsed, player, camera, true);
    } else if (won) {
      arcaneTricks.update(worldDt, elapsed);
    }
    boss.update(dead ? 0 : active || won ? worldDt : dt * 0.2, elapsed, player, spellSystem.getSingularityPullZones());
    arena.userData.update?.(elapsed);
    sky.userData.update?.(elapsed);
    playerView.sync(player, dead ? 0 : active ? worldDt : dt, elapsed);
    strokeCanvas.update(dt, elapsed);
    postFx.render(dt);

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
      slowScale,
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
