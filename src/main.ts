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
import { Hud } from './ui/hud';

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

const cameraRig = new ThirdPersonCamera(camera);
const input = new Input(renderer.domElement);
const hud = new Hud();

function frame(dt: number, elapsed: number): void {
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

  const dashed = updatePlayer(player, { x: moveX, z: moveZ, dash }, dt);
  if (dashed) cameraRig.kick();

  playerView.sync(player, dt, elapsed);
  cameraRig.update(dt, player.x, player.z);
  hud.update(input.locked, player.dashCooldown, CONFIG.player.dashCooldown);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const loop = new Loop(frame);
loop.start();
