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
import { computeAimPoint } from './magic/aim';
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
  let dead = false;
  let started = false;
  let runPending = true;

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
    },
    status(text: string) {
      hud.showStatus(text);
    },
  };

  const combat = new CombatField(
    scene,
    {
      onPlayerHit(damage, sourceX, sourceZ) {
        if (dead) return;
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
      },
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
        hud.showStatus('The Hollow Warden stirs…');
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

  const makeSpellSystem = (): SpellSystem =>
    new SpellSystem(scene, combat.enemies, feedback, Math.min(window.devicePixelRatio || 1, 2));
  spellSystem = makeSpellSystem();

  deathOverlay = new DeathOverlay(() => restart());

  function restart(): void {
    if (!dead) return;
    dead = false;
    deathOverlay.hide();
    Object.assign(player, createPlayerState());
    health = createPlayerHealth();
    cameraRig.reset();
    spellSystem.dispose();
    spellSystem = makeSpellSystem();
    combat.reset();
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

    const active = input.locked && !dead;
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
      const dashed = updatePlayer(player, { x: moveX, z: moveZ, dash }, worldDt);
      if (dashed) cameraRig.kick();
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
      combat.update(worldDt, elapsed, player, camera, true);
    }
    arena.userData.update?.(elapsed);
    sky.userData.update?.(elapsed);
    playerView.sync(player, dead ? 0 : active ? worldDt : dt, elapsed);
    strokeCanvas.update(dt, elapsed);
    postFx.render(dt);

    const snapshot = combat.snapshot();
    hud.update({
      locked: input.locked,
      started,
      dead,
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
