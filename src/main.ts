import * as THREE from 'three';
import './style.css';
import { CONFIG } from './config';
import { createArena } from './core/arena';
import { ThirdPersonCamera } from './core/camera';
import { Input } from './core/input';
import { Loop } from './core/loop';
import { createPlayerState, updatePlayer } from './core/movement';
import { createPlayerView } from './core/player';
import { createSky } from './core/sky';
import { DummyField } from './enemies/dummyField';
import { SpellFx } from './fx/spellFx';
import { FORMS, FORM_KEYS } from './magic/forms';
import {
  armDirectKey,
  armFormKey,
  armFromStroke,
  createLoadout,
  DIRECT_ARM_KEYS,
} from './magic/loadout';
import { recognizeSigil } from './magic/recognizer';
import { SpellSystem } from './magic/spellSystem';
import { StrokeBuilder } from './magic/stroke';
import { createTimeScale, updateTimeScale } from './magic/time';
import { DamageNumbers } from './ui/damageNumbers';
import { Hud } from './ui/hud';
import { SensitivitySlider } from './ui/sensitivity';
import { SigilOverlay } from './ui/sigilOverlay';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app element');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(CONFIG.world.fogColor, CONFIG.world.fogDensity);
scene.add(createSky());
scene.add(createArena());

const camera = new THREE.PerspectiveCamera(
  CONFIG.camera.fov,
  window.innerWidth / window.innerHeight,
  0.1,
  600,
);

const hemisphere = new THREE.HemisphereLight(0x7ea4ff, 0x1a1420, 0.7);
scene.add(hemisphere);

const moonlight = new THREE.DirectionalLight(0xb3ccff, 1.9);
moonlight.position.set(-32, 48, -28);
moonlight.castShadow = true;
moonlight.shadow.mapSize.set(1024, 1024);
moonlight.shadow.camera.left = -26;
moonlight.shadow.camera.right = 26;
moonlight.shadow.camera.top = 26;
moonlight.shadow.camera.bottom = -26;
moonlight.shadow.camera.near = 1;
moonlight.shadow.camera.far = 120;
moonlight.shadow.bias = -0.0006;
scene.add(moonlight);

const player = createPlayerState();
const playerView = createPlayerView();
scene.add(playerView.group);

const dummyField = new DummyField(scene);
const spellFx = new SpellFx(scene);
const damageNumbers = new DamageNumbers();
const spells = new SpellSystem(dummyField, spellFx, damageNumbers);

const cameraRig = new ThirdPersonCamera(camera);
const input = new Input(renderer.domElement);
const hud = new Hud();
const sigilOverlay = new SigilOverlay();
const loadout = createLoadout();
const stroke = new StrokeBuilder();
const timeScale = createTimeScale();
let worldElapsed = 0;

new SensitivitySlider((sensitivity) => cameraRig.setSensitivity(sensitivity));

function processStroke(drawing: boolean): void {
  const wasActive = stroke.active;
  if (!input.locked) {
    if (wasActive) stroke.cancel();
    input.consumeStrokeDelta();
    return;
  }
  if (drawing && !wasActive) stroke.begin();
  const delta = input.consumeStrokeDelta();
  if (stroke.active) stroke.addDelta(delta.dx, delta.dy);
  if (wasActive && !drawing) {
    const result = recognizeSigil(stroke.end());
    armFromStroke(loadout, result);
    sigilOverlay.showResult(result);
  }
}

function handleDirectArmKeys(active: boolean): void {
  if (!active) return;
  for (const code of Object.keys(DIRECT_ARM_KEYS)) {
    if (!input.consumePress(code)) continue;
    const armed = armDirectKey(loadout, code);
    if (armed !== null) sigilOverlay.showResult({ element: armed, score: 1 });
  }
  for (const code of Object.keys(FORM_KEYS)) {
    if (!input.consumePress(code)) continue;
    const form = armFormKey(loadout, code);
    if (form !== null) sigilOverlay.showMessage(`${FORMS[form].name.toUpperCase()} FORM`);
  }
}

function aimDirection(): { x: number; z: number } {
  return { x: -Math.sin(cameraRig.yaw), z: -Math.cos(cameraRig.yaw) };
}

function handleCastClick(active: boolean, drawing: boolean): void {
  const clicked = input.consumeClick();
  if (!active || !clicked || drawing) return;
  const aim = aimDirection();
  const outcome = spells.cast(loadout, {
    playerX: player.x,
    playerZ: player.z,
    aimX: aim.x,
    aimZ: aim.z,
  });
  if (outcome.feedback === 'no-element') {
    sigilOverlay.showMessage('ARM AN ELEMENT');
    return;
  }
  if (outcome.feedback === 'no-mana') {
    sigilOverlay.showMessage('NOT ENOUGH MANA', '#ffb0a0');
    return;
  }
  player.facing = Math.atan2(aim.x, aim.z);
  if (outcome.form === 'nova') cameraRig.kick(4);
}

function frame(dt: number): void {
  const { dx, dy } = input.consumeMouseDelta();
  if (input.locked) cameraRig.addLook(dx, dy);

  const active = input.locked;
  const forward = active ? Number(input.isDown('KeyW')) - Number(input.isDown('KeyS')) : 0;
  const strafe = active ? Number(input.isDown('KeyD')) - Number(input.isDown('KeyA')) : 0;
  const yaw = cameraRig.yaw;
  const sinYaw = Math.sin(yaw);
  const cosYaw = Math.cos(yaw);
  const moveX = strafe * cosYaw - forward * sinYaw;
  const moveZ = -strafe * sinYaw - forward * cosYaw;
  const dash = active && input.consumePress('Space');

  handleDirectArmKeys(active);

  const drawing = active && input.isDrawing();
  handleCastClick(active, drawing);
  processStroke(drawing);

  const worldDt = dt * updateTimeScale(timeScale, drawing, dt);
  worldElapsed += worldDt;
  spells.update(worldDt, loadout);

  const dashed = updatePlayer(player, { x: moveX, z: moveZ, dash }, worldDt);
  if (dashed) cameraRig.kick();

  playerView.sync(player, worldDt, worldElapsed);
  cameraRig.update(dt, player.x, player.z);
  camera.updateMatrixWorld();

  dummyField.update(worldDt, worldElapsed, camera);
  spellFx.update(worldDt, worldElapsed);
  damageNumbers.update(dt, camera);

  const points = stroke.snapshot();
  const preview = drawing && points.length > 8 ? recognizeSigil(points).element : null;
  sigilOverlay.render(points, preview, dt);

  const slowVisual = drawing || timeScale.scale < 0.985;
  hud.update({
    locked: input.locked,
    dashCooldown: player.dashCooldown,
    armed: loadout.armed,
    drawing: slowVisual,
    form: loadout.form,
    mana: loadout.mana,
  });
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  sigilOverlay.resize();
});

const loop = new Loop(frame);
loop.start();
