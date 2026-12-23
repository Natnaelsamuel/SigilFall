import * as THREE from 'three';
import { CONFIG } from '../config';

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createDome(radius: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 36, 24);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const zenith = new THREE.Color(0x030614);
  const horizon = new THREE.Color(0x152b4d);
  const nadir = new THREE.Color(0x04070f);
  const color = new THREE.Color();

  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / radius;
    if (y >= 0) {
      color.copy(horizon).lerp(zenith, Math.pow(y, 0.55));
    } else {
      color.copy(horizon).lerp(nadir, Math.pow(-y, 0.5));
    }
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(geometry, material);
  dome.renderOrder = -3;
  dome.frustumCulled = false;
  return dome;
}

function createStars(radius: number, count: number): THREE.Points {
  const rand = makeRng(9271);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const y = rand() * 1.25 - 0.25;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const r = radius - 8;
    positions[i * 3] = Math.cos(theta) * ring * r;
    positions[i * 3 + 1] = y * r;
    positions[i * 3 + 2] = Math.sin(theta) * ring * r;

    const brightness = 0.45 + rand() * 0.55;
    const tint = rand();
    colors[i * 3] = brightness * (0.82 + tint * 0.18);
    colors[i * 3 + 1] = brightness * (0.88 + tint * 0.08);
    colors[i * 3 + 2] = brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 1.8,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -2;
  stars.frustumCulled = false;
  return stars;
}

function createMoon(): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-110, 78, -145);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xd9e5ff, fog: false }),
  );
  group.add(moon);

  const halo = new THREE.MeshBasicMaterial({
    color: 0x6f9bff,
    transparent: true,
    opacity: 0.05,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  for (const scale of [1.6, 2.3, 3.1]) {
    const layer = new THREE.Mesh(new THREE.SphereGeometry(9 * scale, 20, 14), halo);
    group.add(layer);
  }
  return group;
}

function createFloatingRocks(): THREE.Group {
  const group = new THREE.Group();
  const rand = makeRng(4411);
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x111b2d,
    roughness: 1,
    metalness: 0,
    flatShading: true,
  });
  const geometry = new THREE.IcosahedronGeometry(1, 0);

  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + rand() * 0.5;
    const distance = 42 + rand() * 45;
    const size = 2.5 + rand() * 5;
    const rock = new THREE.Mesh(geometry, rockMaterial);
    rock.position.set(
      Math.cos(angle) * distance,
      -16 + rand() * 30,
      Math.sin(angle) * distance,
    );
    rock.scale.set(size * (0.8 + rand() * 0.6), size * (0.45 + rand() * 0.35), size * (0.8 + rand() * 0.6));
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    group.add(rock);
  }
  return group;
}

export function createSky(): THREE.Group {
  const group = new THREE.Group();
  const { skyRadius, starCount } = CONFIG.world;
  group.add(createDome(skyRadius));
  group.add(createStars(skyRadius, starCount));
  group.add(createMoon());
  group.add(createFloatingRocks());
  return group;
}
