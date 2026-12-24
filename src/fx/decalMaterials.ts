import * as THREE from 'three';
import { NOISE, SURFACE_VERTEX } from './glsl';

export interface DecalOptions {
  colorA: number;
  colorB: number;
  intensity?: number;
  opacity?: number;
  noiseScale?: number;
}

export function createDecalMaterial(options: DecalOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(options.colorA) },
      uColorB: { value: new THREE.Color(options.colorB) },
      uIntensity: { value: options.intensity ?? 2.2 },
      uOpacity: { value: options.opacity ?? 1 },
      uNoiseScale: { value: options.noiseScale ?? 2.6 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB;
      uniform float uIntensity; uniform float uOpacity; uniform float uNoiseScale;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        vec2 flow = p * uNoiseScale + vec2(uTime * 0.07, -uTime * 0.05);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.05 + 5.7);
        float cracks = pow(smoothstep(0.5, 0.8, n2), 1.8);
        float veins = smoothstep(0.48, 0.78, n);
        float mask = smoothstep(1.0, 0.72, r);
        vec3 color = mix(uColorA, uColorB, cracks);
        color = color * (0.18 + veins * 1.25) + uColorB * cracks * 3.2
          + vec3(1.0, 0.8, 0.55) * cracks * cracks * 1.4;
        float alpha = (0.22 + cracks * 0.9 + veins * 0.35) * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface GlassOptions {
  colorA: number;
  colorB: number;
  intensity?: number;
  opacity?: number;
}

export function createGlassMaterial(options: GlassOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(options.colorA) },
      uColorB: { value: new THREE.Color(options.colorB) },
      uIntensity: { value: options.intensity ?? 2.2 },
      uOpacity: { value: options.opacity ?? 1 },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB;
      uniform float uIntensity; uniform float uOpacity;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      ${NOISE}
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
        vec2 flow = vUv * 4.0 + vec2(uTime * 0.12, uTime * -0.09);
        float n = fbm(flow);
        float n2 = fbm(flow * 1.7 + 2.3);
        vec3 color = mix(uColorA, uColorB, n) * (0.6 + n * 0.9);
        color += uColorB * fresnel * 1.8 + vec3(1.0) * smoothstep(0.8, 0.98, fresnel) * 1.2;
        float alpha = (0.05 + fresnel * 0.5 + n2 * 0.1) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}
