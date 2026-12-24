import * as THREE from 'three';
import '../../lab.css';
import { CONFIG } from '../../config';
import { createArena } from '../../core/arena';
import { GraphicsSettings } from '../../core/graphicsSettings';
import { createLighting } from '../../core/lighting';
import { Loop } from '../../core/loop';
import { PostFx } from '../../core/postFx';
import { createSky } from '../../core/sky';
import { DummyField } from '../../enemies/dummyField';
import type { PerfOverlay } from '../../ui/perfOverlay';
import { LAB_EFFECTS } from './labEffects';
import type { LabEffectContext, LabEffectDefinition, LabEffectHandle } from './labTypes';

interface ActiveEffect {
  def: LabEffectDefinition;
  handle: LabEffectHandle;
  time: number;
}

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export function startLab(renderer: THREE.WebGLRenderer, perf: PerfOverlay): void {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(CONFIG.world.fogColor, CONFIG.world.fogNear, CONFIG.world.fogFar);
  scene.add(createSky());
  scene.add(createArena());
  const dummyField = new DummyField(scene);
  createLighting(scene);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600);
  const postFx = new PostFx(renderer, scene, camera);
  new GraphicsSettings(renderer, scene, postFx);
  const target = new THREE.Vector3(0, CONFIG.lab.cameraLookHeight, 0);

  const labUi = requireElement('#lab-ui');
  const list = requireElement<HTMLDivElement>('#lab-list');
  const currentEl = requireElement<HTMLDivElement>('#lab-current');
  const progressEl = requireElement<HTMLDivElement>('#lab-progress');
  const speedEl = requireElement<HTMLDivElement>('#lab-speed');
  labUi.classList.remove('hidden');
  document.querySelector('#hud')?.classList.add('hidden');
  document.querySelector('#overlay')?.classList.add('hidden');

  const speeds = CONFIG.lab.speeds;
  let speedIndex = 0;
  const speedButtons: HTMLButtonElement[] = [];
  const setSpeed = (index: number): void => {
    speedIndex = ((index % speeds.length) + speeds.length) % speeds.length;
    speedButtons.forEach((button, i) => button.classList.toggle('active', i === speedIndex));
  };
  for (let i = 0; i < speeds.length; i++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'speed-btn';
    button.textContent = `${speeds[i]}×`;
    button.addEventListener('click', () => setSpeed(i));
    speedButtons.push(button);
    speedEl.appendChild(button);
  }
  setSpeed(0);

  let active: ActiveEffect | null = null;
  let lastDef: LabEffectDefinition | null = null;
  let shake = 0;
  let currentText = '';
  const items = new Map<number, HTMLButtonElement>();

  const ctx: LabEffectContext = {
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    impact(strength: number, x = 0, y = 1.2, z = 0): void {
      postFx.pulseImpact(strength);
      postFx.shockwave(x, y, z, strength);
      shake = Math.max(shake, strength * CONFIG.lab.shakeStrength);
    },
    rumble(strength: number): void {
      shake = Math.max(shake, strength * CONFIG.lab.shakeStrength);
    },
  };

  function setStatus(def: LabEffectDefinition | null, text: string): void {
    if (text !== currentText) {
      currentText = text;
      currentEl.textContent = text;
    }
    for (const [id, item] of items) item.classList.toggle('playing', def !== null && id === def.id);
  }

  function trigger(def: LabEffectDefinition): void {
    if (active) {
      active.handle.dispose();
      active = null;
    }
    const handle = def.create(ctx);
    scene.add(handle.group);
    active = { def, handle, time: 0 };
    lastDef = def;
    setStatus(def, `${def.name} · ${def.blurb}`);
  }

  for (const def of LAB_EFFECTS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'lab-item';
    item.style.setProperty('--accent', def.accent);
    item.innerHTML = `<span class="lab-key">${def.id}</span><span class="lab-body"><span class="lab-name">${def.name}</span><span class="lab-sigil">${def.sigil}</span></span>`;
    item.addEventListener('click', () => trigger(def));
    list.appendChild(item);
    items.set(def.id, item);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'KeyT') {
      setSpeed(speedIndex + 1);
      return;
    }
    if (event.code === 'BracketLeft') {
      setSpeed(speedIndex - 1);
      return;
    }
    if (event.code === 'BracketRight') {
      setSpeed(speedIndex + 1);
      return;
    }
    if (event.code.startsWith('Digit')) {
      const index = Number(event.code.slice(5)) - 1;
      const def = LAB_EFFECTS[index];
      if (def) {
        event.preventDefault();
        trigger(def);
      }
    } else if (event.code === 'KeyR' && lastDef) {
      trigger(lastDef);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    postFx.setSize(window.innerWidth, window.innerHeight);
  });

  setStatus(null, 'Press 1–6 to replay an effect');
  window.setTimeout(() => trigger(LAB_EFFECTS[0]), 450);

  const loop = new Loop((dt: number, elapsed: number) => {
    const slowDt = dt * speeds[speedIndex];

    if (active) {
      active.time += slowDt;
      active.handle.update(active.time, slowDt);
      const progress = Math.min(1, active.time / active.def.duration);
      progressEl.style.transform = `scaleX(${progress.toFixed(4)})`;
      if (active.time >= active.def.duration) {
        active.handle.dispose();
        setStatus(null, `${active.def.name} complete — press 1–6 to replay`);
        active = null;
      }
    } else {
      progressEl.style.transform = 'scaleX(0)';
    }

    const angle = CONFIG.lab.cameraStartAngle + elapsed * CONFIG.lab.cameraOrbitSpeed;
    const radius = CONFIG.lab.cameraRadius;
    const height = CONFIG.lab.cameraHeight;
    shake *= Math.exp(-CONFIG.lab.shakeDecay * dt);
    const shakeX = Math.sin(elapsed * 73) * shake;
    const shakeY = Math.cos(elapsed * 91) * shake * 0.7;
    const shakeZ = Math.sin(elapsed * 57 + 1.3) * shake * 0.6;
    camera.position.set(
      Math.sin(angle) * radius + shakeX,
      height + Math.sin(elapsed * 0.35) * 0.35 + shakeY,
      Math.cos(angle) * radius + shakeZ,
    );
    target.set(shakeX * 0.35, CONFIG.lab.cameraLookHeight + shakeY * 0.3, shakeZ * 0.35);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    dummyField.update(slowDt, elapsed, camera);

    postFx.render(dt);
    perf.update();
  });
  loop.start();
}
