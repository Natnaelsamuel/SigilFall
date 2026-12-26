import * as THREE from 'three';
import { CONFIG } from '../config';
import { GraphicsSettings } from '../core/graphicsSettings';
import { Loop } from '../core/loop';
import type { PlayerState } from '../core/movement';
import { createPlayerView } from '../core/player';
import { PostFx } from '../core/postFx';
import { createSky } from '../core/sky';
import { createStoneMaterial } from '../core/stoneMaterial';
import { SPELLS } from '../magic/spells';
import type { PerfOverlay } from '../ui/perfOverlay';

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export function startModel(renderer: THREE.WebGLRenderer, perf: PerfOverlay): void {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x081120, 10, 42);
  const sky = createSky();
  scene.add(sky);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 320);
  camera.position.set(0, 1.42, 4.15);
  camera.lookAt(0, 1.14, 0);

  const postFx = new PostFx(renderer, scene, camera);
  new GraphicsSettings(renderer, scene, postFx);

  scene.add(new THREE.HemisphereLight(0x86a9ff, 0x1a1418, 0.75));

  const key = new THREE.DirectionalLight(0xcfe2ff, 2.6);
  key.position.set(-3.5, 5.5, 4.5);
  key.target.position.set(0, 1.1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -1;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 20;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0xff9f66, 2.2);
  rim.position.set(4, 2.5, -4);
  rim.target.position.set(0, 1.1, 0);
  scene.add(rim, rim.target);

  const fill = new THREE.PointLight(0x63e8ff, 3, 8, 2);
  fill.position.set(-1.5, 1.4, 2.8);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(10, 48),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.62, metalness: 0.22 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.005;
  floor.receiveShadow = true;
  scene.add(floor);

  const pedestalMat = createStoneMaterial({
    colorA: 0x3b475c,
    colorB: 0x161d2b,
    roughness: 0.72,
    metalness: 0.25,
    scale: 0.5,
  });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.42, 0.22, 48), pedestalMat);
  pedestal.position.y = 0.11;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  scene.add(pedestal);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x8ff4ff,
    emissive: 0x5fe8ff,
    emissiveIntensity: 2.4,
    roughness: 0.3,
    metalness: 0.2,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.014, 8, 64), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.226;
  scene.add(ring);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.008, 6, 64), ringMat);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.229;
  scene.add(innerRing);

  const turntable = new THREE.Group();
  turntable.position.y = 0.22;
  turntable.rotation.y = 0.35;
  scene.add(turntable);

  const playerView = createPlayerView(renderer, scene);
  const rig = playerView.rig;
  turntable.add(playerView.group);

  requireElement('#overlay').classList.add('hidden');
  requireElement('#hud').classList.add('hidden');
  requireElement('#lab-ui').classList.add('hidden');
  requireElement('#model-ui').classList.remove('hidden');

  const getPairs = (): Array<[THREE.Object3D, THREE.Object3D]> => {
    const b = rig.bones;
    return [
      [b.hips, b.spine],
      [b.spine, b.chest],
      [b.chest, b.neck],
      [b.neck, b.head],
      [b.chest, b.shoulderL],
      [b.shoulderL, b.elbowL],
      [b.elbowL, b.handL],
      [b.chest, b.shoulderR],
      [b.shoulderR, b.elbowR],
      [b.elbowR, b.handR],
      [b.hips, b.thighL],
      [b.thighL, b.kneeL],
      [b.kneeL, b.footL],
      [b.hips, b.thighR],
      [b.thighR, b.kneeR],
      [b.kneeR, b.footR],
    ];
  };
  const pairCount = getPairs().length;
  const jointCount = Array.from(new Set(getPairs().flat())).length;

  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(pairCount * 2 * 3), 3).setUsage(
      THREE.DynamicDrawUsage,
    ),
  );
  const lines = new THREE.LineSegments(
    lineGeometry,
    new THREE.LineBasicMaterial({
      color: 0x7fe9ff,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    }),
  );
  lines.frustumCulled = false;
  lines.renderOrder = 20;
  lines.visible = false;
  scene.add(lines);

  const pointGeometry = new THREE.BufferGeometry();
  pointGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(jointCount * 3), 3).setUsage(
      THREE.DynamicDrawUsage,
    ),
  );
  const points = new THREE.Points(
    pointGeometry,
    new THREE.PointsMaterial({
      color: 0xffd27a,
      size: 6,
      sizeAttenuation: false,
      depthTest: false,
      transparent: true,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 21;
  points.visible = false;
  scene.add(points);

  const world = new THREE.Vector3();
  const updateSkeleton = (): void => {
    rig.root.updateMatrixWorld(true);
    const pairs = getPairs();
    const joints = Array.from(new Set(pairs.flat()));
    const linePos = lineGeometry.getAttribute('position') as THREE.BufferAttribute;
    pairs.forEach(([from, to], index) => {
      from.getWorldPosition(world);
      linePos.setXYZ(index * 2, world.x, world.y, world.z);
      to.getWorldPosition(world);
      linePos.setXYZ(index * 2 + 1, world.x, world.y, world.z);
    });
    linePos.needsUpdate = true;
    const pointPos = pointGeometry.getAttribute('position') as THREE.BufferAttribute;
    joints.forEach((joint, index) => {
      joint.getWorldPosition(world);
      pointPos.setXYZ(index, world.x, world.y, world.z);
    });
    pointPos.needsUpdate = true;
  };

  const currentEl = requireElement('#model-current');
  const actionBar = requireElement('#model-gestures');
  let skeletonVisible = false;
  let spinning = true;
  let running = false;
  let dashTimer = 0;
  let castIndex = 0;

  const state: PlayerState = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facing: 0,
    dashTime: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: 0,
  };

  const makeAction = (key: string, label: string, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'model-gesture';
    button.innerHTML = `<span class="model-gesture-key">${key}</span><span>${label}</span>`;
    button.addEventListener('click', onClick);
    actionBar.appendChild(button);
    return button;
  };

  const setStatus = (text: string): void => {
    currentEl.textContent = text;
  };
  const toggleRun = (): void => {
    running = !running;
    setStatus(running ? 'Run cycle' : 'Idle · breathing');
  };
  const triggerDash = (): void => {
    dashTimer = CONFIG.player.dashDuration;
    state.dashTime = dashTimer;
    setStatus('Dash · afterimage');
  };
  const triggerCast = (): void => {
    const spell = SPELLS[castIndex % SPELLS.length];
    castIndex++;
    playerView.playCast(spell.key);
    setStatus(`Cast · ${spell.name}`);
  };
  const triggerHit = (): void => {
    playerView.playHit();
    setStatus('Hit reaction');
  };
  const toggleSkeleton = (): void => {
    skeletonVisible = !skeletonVisible;
    lines.visible = skeletonVisible;
    points.visible = skeletonVisible;
    if (skeletonVisible) updateSkeleton();
    setStatus(skeletonVisible ? 'Skeleton overlay' : 'Idle · breathing');
  };
  const toggleSpin = (): void => {
    spinning = !spinning;
    setStatus(spinning ? 'Turntable active' : 'Turntable paused');
  };

  makeAction('R', 'Run', toggleRun);
  makeAction('D', 'Dash', triggerDash);
  makeAction('C', 'Cast', triggerCast);
  makeAction('H', 'Hit', triggerHit);
  makeAction('B', 'Skeleton', toggleSkeleton);
  makeAction('T', 'Turntable', toggleSpin);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'KeyR') {
      event.preventDefault();
      toggleRun();
    } else if (event.code === 'KeyD' || event.code === 'Space') {
      event.preventDefault();
      triggerDash();
    } else if (event.code === 'KeyC') {
      event.preventDefault();
      triggerCast();
    } else if (event.code === 'KeyH') {
      event.preventDefault();
      triggerHit();
    } else if (event.code === 'KeyB') {
      event.preventDefault();
      toggleSkeleton();
    } else if (event.code === 'KeyT') {
      event.preventDefault();
      toggleSpin();
    } else if (event.code.startsWith('Digit')) {
      const index = Number(event.code.slice(5)) - 1;
      const spell = SPELLS[index];
      if (!spell) return;
      event.preventDefault();
      castIndex = index + 1;
      playerView.playCast(spell.key);
      setStatus(`Cast · ${spell.name}`);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    postFx.setSize(window.innerWidth, window.innerHeight);
  });

  setStatus('Idle · breathing');
  const loop = new Loop((dt: number, elapsed: number) => {
    if (spinning) turntable.rotation.y += dt * 0.32;
    state.vx = running ? CONFIG.player.maxSpeed : 0;
    state.vz = 0;
    if (dashTimer > 0) {
      dashTimer = Math.max(0, dashTimer - dt);
      state.dashTime = dashTimer;
    } else {
      state.dashTime = 0;
    }
    playerView.sync(state, dt, elapsed);
    rig.root.updateMatrixWorld(true);
    if (skeletonVisible) updateSkeleton();
    ringMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 1.6) * 0.35;
    sky.userData.update?.(elapsed);
    postFx.render(dt);
    perf.update();
  });
  loop.start();
}
