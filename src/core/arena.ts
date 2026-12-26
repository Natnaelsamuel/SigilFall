import * as THREE from 'three';
import { CONFIG } from '../config';
import { createFloorRunes } from './arenaRunes';

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function loadTiledTexture(
  loader: THREE.TextureLoader,
  url: string,
  repeat: number,
  srgb: boolean,
): THREE.Texture {
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 4, 10, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 4, 10, 0.34)');
  grad.addColorStop(1, 'rgba(2, 4, 10, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createMistTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(108, 148, 198, 0.28)');
  grad.addColorStop(0.5, 'rgba(56, 86, 132, 0.14)');
  grad.addColorStop(1, 'rgba(20, 32, 54, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const FLAME_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float sway = uv.y * uv.y;
    pos.x += sin(uTime * 7.5 + uSeed + uv.y * 5.0) * 0.075 * sway;
    pos.z += cos(uTime * 6.2 + uSeed * 1.7 + uv.y * 4.5) * 0.065 * sway;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uColorHot;
  uniform vec3 uColorMid;
  uniform vec3 uColorDeep;
  varying vec2 vUv;
  void main() {
    float n = sin(vUv.y * 10.0 - uTime * 11.0 + uSeed) * 0.5 + 0.5;
    float core = (1.0 - smoothstep(0.0, 0.92, vUv.y)) * (0.75 + 0.25 * n);
    vec3 col = mix(uColorHot, uColorMid, smoothstep(0.08, 0.5, vUv.y));
    col = mix(col, uColorDeep, smoothstep(0.45, 0.95, vUv.y));
    float alpha = smoothstep(1.0, 0.25, vUv.y) * smoothstep(0.0, 0.12, vUv.y) * 0.92;
    gl_FragColor = vec4(col * (0.85 + core * 0.45), alpha);
  }
`;

interface BrazierEntry {
  light?: THREE.PointLight;
  flameMat: THREE.ShaderMaterial;
  seed: number;
  baseIntensity: number;
}

export function createArena(): THREE.Group {
  const group = new THREE.Group();
  const { floorRadius, borderRadius, pillarCount, pillarRadius } = CONFIG.arena;
  const loader = new THREE.TextureLoader();

  // Real 1K CC0 Poly Haven stone PBR maps (shared across floor & architecture for lean VRAM)
  const floorDiff = loadTiledTexture(loader, './textures/floor/stone_diff.jpg', 9, true);
  const floorNor = loadTiledTexture(loader, './textures/floor/stone_nor.jpg', 9, false);
  const floorRough = loadTiledTexture(loader, './textures/floor/stone_rough.jpg', 9, false);

  const stoneDiff = loadTiledTexture(loader, './textures/floor/stone_diff.jpg', 2.2, true);
  const stoneNor = loadTiledTexture(loader, './textures/floor/stone_nor.jpg', 2.2, false);
  const stoneRough = loadTiledTexture(loader, './textures/floor/stone_rough.jpg', 2.2, false);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x7b8ea8,
    map: floorDiff,
    normalMap: floorNor,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: floorRough,
    roughness: 0.78, // Slight cool damp sheen catches spell reflections & braziers!
    metalness: 0.14,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x67758c,
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: stoneRough,
    roughness: 0.88,
    metalness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x4b586e,
    map: stoneDiff,
    normalMap: stoneNor,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.8,
    metalness: 0.18,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x222c3d,
    roughness: 0.94,
    metalness: 0.08,
    flatShading: true,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2a292d,
    roughness: 0.44,
    metalness: 0.88,
  });

  const contactTex = createContactShadowTexture();
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const contactGeo = new THREE.PlaneGeometry(1, 1);

  const addContact = (x: number, z: number, scale: number): void => {
    const decal = new THREE.Mesh(contactGeo, contactMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, 0.015, z);
    decal.scale.setScalar(scale);
    group.add(decal);
  };

  // Floating island underside cliff base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(floorRadius + 0.4, floorRadius * 0.62, 4.6, 28),
    darkStoneMat,
  );
  base.position.y = -2.31;
  base.receiveShadow = true;
  group.add(base);

  // Underside jagged keel rocks for floating-temple silhouette
  const rand = makeRng(2033);
  const keelGeo = new THREE.ConeGeometry(2.6, 6.2, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.4;
    const r = 6 + rand() * 9;
    const keel = new THREE.Mesh(keelGeo, darkStoneMat);
    keel.rotation.x = Math.PI;
    keel.position.set(Math.cos(a) * r, -5.0 - rand() * 2.5, Math.sin(a) * r);
    const sc = 0.7 + rand() * 0.8;
    keel.scale.set(sc, 0.8 + rand() * 0.9, sc);
    group.add(keel);
  }

  // Main normal-mapped flagstone floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(floorRadius, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  floor.receiveShadow = true;
  group.add(floor);

  // Flush etched arcane floor sigil (1 shader draw call)
  const runes = createFloorRunes();
  group.add(runes);

  // Carved modular perimeter stone curb blocks (replaces plain torus)
  const blockCount = 32;
  const blockGeo = new THREE.BoxGeometry(3.55, 0.48, 0.92);
  for (let i = 0; i < blockCount; i++) {
    const angle = (i / blockCount) * Math.PI * 2;
    const block = new THREE.Mesh(blockGeo, i % 2 === 0 ? trimMat : pillarMat);
    block.position.set(
      Math.cos(angle) * borderRadius,
      0.22 + (rand() - 0.5) * 0.04,
      Math.sin(angle) * borderRadius,
    );
    block.rotation.y = -angle + Math.PI / 2;
    block.castShadow = false;
    block.receiveShadow = true;
    group.add(block);
  }

  // Tiered fluted Gothic pillars
  const pillarPositions: Array<{ x: number; z: number; h: number; intact: boolean }> = [];
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + 0.16;
    const r = pillarRadius + 0.15;
    const px = Math.cos(angle) * r;
    const pz = Math.sin(angle) * r;
    const intact = i % 2 === 0;
    const height = intact ? 6.8 + rand() * 0.8 : 2.3 + rand() * 2.5;
    pillarPositions.push({ x: px, z: pz, h: height, intact });

    const pillar = new THREE.Group();
    pillar.position.set(px, 0, pz);
    pillar.rotation.y = -angle;

    addContact(px, pz, 4.1);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 2.1), trimMat);
    plinth.position.y = 0.27;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pillar.add(plinth);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.96, 0.34, 12), trimMat);
    collar.position.y = 0.72;
    collar.castShadow = true;
    collar.receiveShadow = true;
    pillar.add(collar);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.74, height, 12), pillarMat);
    shaft.position.y = 0.88 + height / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pillar.add(shaft);

    if (intact) {
      const neckRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.66, 0.26, 12), trimMat);
      neckRing.position.y = 0.88 + height;
      neckRing.castShadow = true;
      pillar.add(neckRing);

      const capital = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.48, 2.05), trimMat);
      capital.position.y = 0.88 + height + 0.35;
      capital.castShadow = true;
      pillar.add(capital);

      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), ironMat);
      finial.position.y = 0.88 + height + 0.92;
      finial.scale.set(0.75, 1.45, 0.75);
      pillar.add(finial);
    } else {
      const breakCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.6, 0.75, 7), pillarMat);
      breakCap.position.set((rand() - 0.5) * 0.18, 0.88 + height + 0.12, (rand() - 0.5) * 0.18);
      breakCap.rotation.set((rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6);
      breakCap.castShadow = true;
      pillar.add(breakCap);
    }

    group.add(pillar);
  }

  // Soaring Gothic stone arch spans anchored squarely between intact full-height pillars
  for (let i = 0; i < pillarCount; i += 2) {
    if (i > 4) continue;
    const pA = pillarPositions[i];
    const pB = pillarPositions[(i + 2) % pillarCount];
    if (!pA || !pB) continue;
    const midX = (pA.x + pB.x) * 0.5;
    const midZ = (pA.z + pB.z) * 0.5;
    const span = Math.hypot(pB.x - pA.x, pB.z - pA.z);
    const archY = Math.min(pA.h, pB.h) + 1.15;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(span * 0.5, 0.38, 10, 28, Math.PI),
      trimMat,
    );
    arch.position.set(midX, archY, midZ);
    arch.rotation.y = -Math.atan2(pB.z - pA.z, pB.x - pA.x);
    arch.castShadow = true;
    arch.receiveShadow = true;
    group.add(arch);
  }

  // 6 Wrought-iron perimeter braziers with flickering amber shader flames & warm rim lights
  const braziers: BrazierEntry[] = [];
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x3b1305,
    emissive: new THREE.Color(0xff5a18),
    emissiveIntensity: 2.1,
    roughness: 0.7,
    toneMapped: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.32, 0.92, 10, 4, true);
  flameGeo.translate(0, 0.44, 0);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.52;
    const br = borderRadius - 1.25;
    const bx = Math.cos(angle) * br;
    const bz = Math.sin(angle) * br;

    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);
    addContact(bx, bz, 2.2);

    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.28, 8), ironMat);
    bBase.position.y = 0.14;
    bBase.castShadow = true;
    bGroup.add(bBase);

    const bStem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.38, 8), ironMat);
    bStem.position.y = 0.86;
    bStem.castShadow = true;
    bGroup.add(bStem);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.24, 0.36, 8), ironMat);
    bowl.position.y = 1.68;
    bowl.castShadow = true;
    bGroup.add(bowl);

    const embers = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), emberMat);
    embers.scale.set(1, 0.38, 1);
    embers.position.y = 1.80;
    bGroup.add(embers);

    const seed = i * 2.13 + 0.7;
    const flameMat = new THREE.ShaderMaterial({
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: seed },
        uColorHot: { value: new THREE.Color(2.2, 1.7, 0.95) },
        uColorMid: { value: new THREE.Color(1.65, 0.65, 0.14) },
        uColorDeep: { value: new THREE.Color(0.75, 0.14, 0.04) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 1.76;
    bGroup.add(flame);

    // Use 3 evenly spaced warm lights across 6 braziers to halve forward-shader light cost.
    const baseIntensity = 25;
    let light: THREE.PointLight | undefined;
    if (i % 2 === 0) {
      light = new THREE.PointLight(0xff8c3a, baseIntensity, 23, 1.55);
      light.position.y = 2.55;
      bGroup.add(light);
    }

    braziers.push({ light, flameMat, seed, baseIntensity });
    group.add(bGroup);
  }

  // Scattered fallen rubble around the perimeter curb
  const rubbleGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 16; i++) {
    const angle = rand() * Math.PI * 2;
    const r = borderRadius - 0.5 + (rand() - 0.5) * 1.1;
    const size = 0.2 + rand() * 0.44;
    const chunk = new THREE.Mesh(rubbleGeo, i % 2 === 0 ? pillarMat : darkStoneMat);
    chunk.position.set(Math.cos(angle) * r, size * 0.44, Math.sin(angle) * r);
    chunk.scale.set(size * (0.8 + rand() * 0.5), size * (0.55 + rand() * 0.45), size * (0.8 + rand() * 0.5));
    chunk.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    chunk.castShadow = false;
    chunk.receiveShadow = true;
    group.add(chunk);
  }

  // Low drifting rim mist planes hugging the cliff edge for atmospheric depth
  const mistTex = createMistTexture();
  const mistGeo = new THREE.PlaneGeometry(18, 9);
  const mistMeshes: Array<{ mesh: THREE.Mesh; angle: number; speed: number; radius: number; y: number }> = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const radius = floorRadius + 3.5 + (rand() - 0.5) * 3.0;
    const y = -0.3 + (rand() - 0.5) * 1.4;
    const mat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mist = new THREE.Mesh(mistGeo, mat);
    mist.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    mist.rotation.x = -Math.PI / 2 + 0.22;
    mist.rotation.z = angle;
    mist.renderOrder = -1;
    group.add(mist);
    mistMeshes.push({ mesh: mist, angle, speed: 0.015 + rand() * 0.018, radius, y });
  }

  // Switch braziers between warm amber sanctuary flame and cold jade eclipse flame
  group.userData.setBrazierMood = (mode: 'normal' | 'eclipse'): void => {
    const eclipse = mode === 'eclipse';
    const lightColor = eclipse ? 0x2cf2c2 : 0xff8c3a;
    emberMat.emissive.setHex(eclipse ? 0x16c99a : 0xff5a18);
    emberMat.color.setHex(eclipse ? 0x052820 : 0x3b1305);
    for (const b of braziers) {
      if (b.light) b.light.color.setHex(lightColor);
      b.baseIntensity = eclipse ? 29 : 25;
      if (eclipse) {
        (b.flameMat.uniforms.uColorHot.value as THREE.Color).setRGB(1.5, 2.35, 2.1);
        (b.flameMat.uniforms.uColorMid.value as THREE.Color).setRGB(0.18, 1.55, 1.18);
        (b.flameMat.uniforms.uColorDeep.value as THREE.Color).setRGB(0.05, 0.45, 0.42);
      } else {
        (b.flameMat.uniforms.uColorHot.value as THREE.Color).setRGB(2.2, 1.7, 0.95);
        (b.flameMat.uniforms.uColorMid.value as THREE.Color).setRGB(1.65, 0.65, 0.14);
        (b.flameMat.uniforms.uColorDeep.value as THREE.Color).setRGB(0.75, 0.14, 0.04);
      }
    }
  };

  // Animate braziers, etched floor sigil, and drifting mist
  group.userData.update = (elapsed: number): void => {
    runes.userData.update?.(elapsed);
    for (const b of braziers) {
      b.flameMat.uniforms.uTime.value = elapsed;
      const flicker =
        1 +
        0.16 * Math.sin(elapsed * 7.3 + b.seed) +
        0.09 * Math.sin(elapsed * 13.7 + b.seed * 1.9);
      if (b.light) b.light.intensity = b.baseIntensity * flicker;
    }
    for (const m of mistMeshes) {
      const a = m.angle + elapsed * m.speed;
      m.mesh.position.set(Math.cos(a) * m.radius, m.y + Math.sin(elapsed * 0.3 + m.angle) * 0.35, Math.sin(a) * m.radius);
      m.mesh.rotation.z = a;
    }
  };

  return group;
}
