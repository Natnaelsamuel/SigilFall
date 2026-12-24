import * as THREE from 'three';
import { NOISE } from './glsl';

export interface ParticleOptions {
  pixelRatio?: number;
  intensity?: number;
  opacity?: number;
}

export interface ParticleField {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  positions: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
  commit(): void;
}

export function createParticles(
  count: number,
  colorA: number,
  colorB: number,
  sizeMin: number,
  sizeMax: number,
  options: ParticleOptions = {},
): ParticleField {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = ((i * 0.6180339887) % 1 + 1) % 1;
    const v = ((i * 0.7548776662) % 1 + 1) % 1;
    seeds[i] = v * Math.PI * 2;
    sizes[i] = sizeMin + (sizeMax - sizeMin) * u;
  }
  const geometry = new THREE.BufferGeometry();
  const posAttribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', posAttribute);
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: options.pixelRatio ?? 1 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uIntensity: { value: options.intensity ?? 2.6 },
      uOpacity: { value: options.opacity ?? 1 },
    },
    vertexShader: `
      attribute float aSize; attribute float aSeed;
      uniform float uPixelRatio;
      varying float vSeed;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (220.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
        vSeed = aSeed;
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB;
      uniform float uIntensity; uniform float uOpacity;
      varying float vSeed;
      ${NOISE}
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        float glow = pow(smoothstep(0.5, 0.0, d), 2.2);
        float n = fbm(p * 6.0 + vec2(vSeed, uTime * 0.8));
        vec3 color = mix(uColorA, uColorB, n) * (0.7 + n * 1.3);
        gl_FragColor = vec4(color * uIntensity, glow * (0.55 + 0.45 * n) * uOpacity);
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    material,
    positions,
    sizes,
    seeds,
    commit: () => {
      posAttribute.needsUpdate = true;
    },
  };
}

