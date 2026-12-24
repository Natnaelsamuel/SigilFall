import * as THREE from 'three';
import { NOISE, SURFACE_VERTEX } from './glsl';

export interface EnergyOptions {
  colorA: number;
  colorB: number;
  intensity?: number;
  opacity?: number;
  noiseScale?: number;
  scroll?: number;
  edge?: number;
  dissolve?: number;
  reveal?: number;
  side?: THREE.Side;
  blending?: THREE.Blending;
}

export function createEnergyMaterial(options: EnergyOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: options.side ?? THREE.DoubleSide,
    blending: options.blending ?? THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(options.colorA) },
      uColorB: { value: new THREE.Color(options.colorB) },
      uIntensity: { value: options.intensity ?? 2.4 },
      uOpacity: { value: options.opacity ?? 1 },
      uNoiseScale: { value: options.noiseScale ?? 3.5 },
      uScroll: { value: options.scroll ?? 0.25 },
      uEdge: { value: options.edge ?? 1 },
      uDissolve: { value: options.dissolve ?? 0 },
      uReveal: { value: options.reveal ?? 2 },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB;
      uniform float uIntensity; uniform float uOpacity; uniform float uNoiseScale;
      uniform float uScroll; uniform float uEdge; uniform float uDissolve; uniform float uReveal;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      ${NOISE}
      void main() {
        vec2 flow = vUv * uNoiseScale + vec2(uTime * uScroll, -uTime * uScroll * 0.62);
        float n = fbm(flow);
        float n2 = fbm(flow * 1.73 + 4.1 - uTime * uScroll * 0.35);
        float field = n * 0.62 + n2 * 0.38;
        float dissolveMask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        float reveal = 1.0 - smoothstep(uReveal - 0.08, uReveal, vUv.x);
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.0);
        float edge = smoothstep(0.45, 0.85, n2) * 1.4 + fresnel * 1.6;
        vec3 color = mix(uColorA, uColorB, smoothstep(0.25, 0.8, n));
        color *= 0.55 + n * 1.35;
        color += uColorB * edge * uEdge;
        color += vec3(1.0, 0.86, 0.68) * burn * 2.2;
        float alpha = (0.3 + 0.7 * smoothstep(0.2, 0.8, n2) + fresnel * 0.8)
          * dissolveMask * reveal * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface RockOptions {
  color: number;
  emissive: number;
  intensity?: number;
  noiseScale?: number;
  opacity?: number;
}

export function createRockMaterial(options: RockOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(options.color) },
      uEmissive: { value: new THREE.Color(options.emissive) },
      uIntensity: { value: options.intensity ?? 2.2 },
      uNoiseScale: { value: options.noiseScale ?? 2.2 },
      uDissolve: { value: 0 },
      uOpacity: { value: options.opacity ?? 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; uniform vec3 uEmissive;
      uniform float uIntensity; uniform float uNoiseScale; uniform float uDissolve; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vNormalW;
      ${NOISE}
      void main() {
        vec3 lightDir = normalize(vec3(-0.45, 0.85, 0.35));
        float diffuse = max(dot(normalize(vNormalW), lightDir), 0.0);
        vec2 flow = vUv * uNoiseScale + vec2(uTime * 0.08, uTime * -0.05);
        float n = fbm(flow);
        float cracks = pow(smoothstep(0.52, 0.78, fbm(flow * 2.1 + 3.7)), 1.5);
        vec3 color = uColor * (0.22 + diffuse * 0.95) + uEmissive * cracks * uIntensity * 2.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, n);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, n)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, n));
        color += uEmissive * burn * 3.0 + vec3(1.0, 0.85, 0.65) * burn * 1.5;
        float alpha = mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

export interface VoidOptions {
  colorA: number;
  colorB: number;
  intensity?: number;
}

export function createVoidMaterial(options: VoidOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(options.colorA) },
      uColorB: { value: new THREE.Color(options.colorB) },
      uIntensity: { value: options.intensity ?? 2.4 },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uIntensity;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      ${NOISE}
      void main() {
        vec2 flow = vUv * 4.0 + vec2(-uTime * 0.4, uTime * 0.15);
        float swirl = fbm(flow);
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.6);
        vec3 core = vec3(0.002, 0.001, 0.006) + mix(uColorA, uColorB, swirl) * swirl * 0.08;
        vec3 color = core + uColorB * fresnel * uIntensity * 2.1;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

