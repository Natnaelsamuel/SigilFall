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
import { DummyField } from './enemies/dummyField';
import { computeAimPoint } from './magic/aim';
import { matchStroke, recognizeStroke } from './magic/recognizer';
import { SPELLS, spellByKey } from './magic/spells';
import { SpellSystem } from './magic/spellSystem';
import { StrokeBuilder } from './magic/stroke';
import type { StrokeMatch } from './magic/types';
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
  const playerView = createPlayerView(renderer, scene);
  scene.add(playerView.group);
  const dummyField = new DummyField(scene);

  const cameraRig = new ThirdPersonCamera(camera);
  const input = new Input(renderer.domElement);
  const hud = new Hud();
  const strokeCanvas = new StrokeCanvas();
  const stroke = new StrokeBuilder();
  new SensitivitySlider((sensitivity) => cameraRig.setSensitivity(sensitivity));

  const spellSystem = new SpellSystem(
    scene,
    dummyField.dummies,
    {
      impact(strength, x, y, z) {
        postFx.pulseImpact(strength);
        postFx.shockwave(x, y, z, strength);
        cameraRig.addShake(strength * CONFIG.lab.shakeStrength);
      },
      rumble(strength) {
        cameraRig.addShake(strength * CONFIG.lab.shakeStrength);
      },
      combo(name) {
        hud.showCombo(name);
      },
      status(text) {
        hud.showStatus(text);
      },
    },
    Math.min(window.devicePixelRatio || 1, 2),
  );

  let slowScale = 1;
  let wasDrawing = false;
  let previewTimer = 0;
  let preview: StrokeMatch | null = null;
  const dir = new THREE.Vector3();

  const loop = new Loop((dt: number, elapsed: number) => {
    const { dx, dy } = input.consumeMouseDelta();
    if (input.locked) cameraRig.addLook(dx, dy);

    const active = input.locked;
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
    const dashed = updatePlayer(player, { x: moveX, z: moveZ, dash }, worldDt);
    if (dashed) cameraRig.kick();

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
      if (input.locked) {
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

    spellSystem.update(worldDt, elapsed, player);
    arena.userData.update?.(elapsed);
    sky.userData.update?.(elapsed);
    playerView.sync(player, worldDt, elapsed);
    dummyField.update(worldDt, elapsed, camera, input.locked);
    strokeCanvas.update(dt, elapsed);
    postFx.render(dt);
    hud.update({
      locked: input.locked,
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
