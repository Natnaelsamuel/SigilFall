import * as THREE from 'three';

const RUNE_RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RUNE_RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    float x = vUv.x * 6.2831853 * 12.0;
    float seg = smoothstep(0.15, 0.45, sin(x + uTime * 1.6) * 0.5 + 0.5);
    float glyph = smoothstep(0.45, 0.85, sin(vUv.x * 6.2831853 * 36.0 - uTime * 2.4) * 0.5 + 0.5);
    float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
    float alpha = (seg * 0.58 + glyph * 0.34 + uFlash * 0.65) * edge * uOpacity;
    vec3 col = uColor * (1.05 + uFlash * 2.2 + glyph * 0.55);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  }
`;

const HIT_FLASH_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HIT_FLASH_FRAG = /* glsl */ `
  uniform float uFlash;
  uniform vec3 uColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fres = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewDir))), 3.2);
    float alpha = fres * uFlash * 0.82;
    gl_FragColor = vec4(uColor * (1.4 + uFlash * 1.6), alpha);
  }
`;

export interface BossWardVisual {
  group: THREE.Group;
  ringMats: THREE.ShaderMaterial[];
  flashMat: THREE.ShaderMaterial;
  lowerRing: THREE.Mesh;
  midRing: THREE.Mesh;
  shards: THREE.Mesh[];
  update(elapsed: number, flash: number, awakened: boolean, colorHex: number): void;
}

/**
 * Replaces the opaque bubble/globe with sleek dark-fantasy orbiting ward rings
 * and a hit-only Fresnel pulse so the Hollow Magus model stays 100% crisp and visible.
 */
export function createBossShield(radius = 2.45): BossWardVisual {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(0x2ae8c6);

  const makeRingMat = () =>
    new THREE.ShaderMaterial({
      vertexShader: RUNE_RING_VERT,
      fragmentShader: RUNE_RING_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uFlash: { value: 0 },
        uOpacity: { value: 0.7 },
        uColor: { value: baseColor.clone() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

  const lowerMat = makeRingMat();
  const lowerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.24, 48, 1, true),
    lowerMat,
  );
  lowerRing.position.y = 0.28;
  lowerRing.renderOrder = 4;
  group.add(lowerRing);

  const midMat = makeRingMat();
  const midRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, 0.14, 48, 1, true),
    midMat,
  );
  midRing.position.y = 2.15;
  midRing.rotation.set(0.24, 0, -0.18);
  midRing.renderOrder = 4;
  group.add(midRing);

  const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
  const shardMat = new THREE.MeshBasicMaterial({
    color: baseColor.clone().multiplyScalar(1.9),
    transparent: true,
    opacity: 0.9,
  });
  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(shardGeo, shardMat);
    s.scale.set(0.65, 1.5, 0.65);
    group.add(s);
    shards.push(s);
  }

  // Hit-only brief Fresnel shimmer (completely invisible at rest!)
  const flashMat = new THREE.ShaderMaterial({
    vertexShader: HIT_FLASH_VERT,
    fragmentShader: HIT_FLASH_FRAG,
    uniforms: {
      uFlash: { value: 0 },
      uColor: { value: baseColor.clone() },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const flashShell = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.88, 2), flashMat);
  flashShell.position.y = 2.45;
  flashShell.visible = false;
  flashShell.renderOrder = 5;
  group.add(flashShell);

  return {
    group,
    ringMats: [lowerMat, midMat],
    flashMat,
    lowerRing,
    midRing,
    shards,
    update(elapsed: number, flash: number, awakened: boolean, colorHex: number) {
      lowerMat.uniforms.uTime.value = elapsed;
      lowerMat.uniforms.uFlash.value = flash;
      lowerMat.uniforms.uOpacity.value = awakened ? 0.78 : 0.34;
      lowerMat.uniforms.uColor.value.setHex(colorHex);

      midMat.uniforms.uTime.value = -elapsed * 1.25;
      midMat.uniforms.uFlash.value = flash;
      midMat.uniforms.uOpacity.value = awakened ? 0.64 : 0.2;
      midMat.uniforms.uColor.value.setHex(colorHex);

      lowerRing.rotation.y = elapsed * 0.32;
      midRing.rotation.y = -elapsed * 0.48;

      shardMat.color.setHex(colorHex).multiplyScalar(1.6 + flash * 1.6);
      shardMat.opacity = awakened ? 0.9 : 0.45;
      for (let i = 0; i < shards.length; i++) {
        const a = elapsed * 0.85 + (i * Math.PI * 2) / shards.length;
        const r = radius * 0.9;
        shards[i].position.set(Math.cos(a) * r, 2.0 + Math.sin(elapsed * 2.1 + i * 1.5) * 0.35, Math.sin(a) * r);
        shards[i].rotation.y = a + elapsed * 1.5;
      }

      flashMat.uniforms.uFlash.value = flash;
      flashMat.uniforms.uColor.value.setHex(colorHex);
      flashShell.visible = flash > 0.02;
    },
  };
}

export interface BoneSpire {
  group: THREE.Group;
  telegraph: THREE.Mesh;
  spike: THREE.Mesh;
  x: number;
  z: number;
  age: number;
  delay: number;
  duration: number;
  erupted: boolean;
  hitPlayer: boolean;
}

export interface SpectralSkull {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  launchDelay: number;
  launched: boolean;
  alive: boolean;
  orbitAngle: number;
}

export interface VoidBeamState {
  group: THREE.Group;
  telegraph: THREE.Mesh;
  beam: THREE.Mesh;
  core: THREE.Mesh;
  active: boolean;
  age: number;
  chargeTime: number;
  sweepTime: number;
  startAngle: number;
  sweepSpan: number;
  currentAngle: number;
  length: number;
  hitCooldown: number;
}

export interface GlyphCage {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  age: number;
  duration: number;
  radius: number;
  hitPlayer: boolean;
}
