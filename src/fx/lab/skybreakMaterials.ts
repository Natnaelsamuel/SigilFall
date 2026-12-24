import * as THREE from 'three';
import { NOISE, SURFACE_VERTEX } from '../glsl';

export interface CycloneOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createCycloneMaterial(options: CycloneOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(options.deep) },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
      uIntensity: { value: options.intensity ?? 2.0 },
      uOpacity: { value: options.opacity ?? 0.5 },
      uDissolve: { value: 0 },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uHot;
      uniform vec3 uPale;
      uniform float uIntensity;
      uniform float uOpacity;
      uniform float uDissolve;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      ${NOISE}
      void main() {
        vec2 flow = vec2(vUv.x * 5.0 + uTime * 1.6, vUv.y * 4.0 - uTime * 2.2);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.0 + 3.2 + vec2(-uTime * 0.9, uTime * 0.7));
        float streaks = pow(smoothstep(0.42, 0.78, n * 0.6 + n2 * 0.5), 1.5);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = mix(uDeep, uHot, n) * (0.5 + n2 * 1.3) * (0.5 + streaks * 1.6);
        color += uPale * (streaks * 1.8 + fresnel * 1.4) + vec3(1.0) * burn * 2.4 + uPale * burn * 1.6;
        float alpha = (0.12 + streaks * 0.65 + fresnel * 0.45 + n2 * 0.15) * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface CycloneDecalOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createCycloneDecalMaterial(options: CycloneDecalOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(options.deep) },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
      uIntensity: { value: options.intensity ?? 2.2 },
      uOpacity: { value: options.opacity ?? 1 },
      uDissolve: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uHot;
      uniform vec3 uPale;
      uniform float uIntensity;
      uniform float uOpacity;
      uniform float uDissolve;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float swirl = fbm(vec2(angle * 2.0, r * 4.0 - uTime * 0.6));
        float spiral = sin(angle * 3.0 + log(max(r, 0.05)) * 5.0 - uTime * 1.8 + swirl * 2.0);
        float arms = pow(0.5 + 0.5 * spiral, 3.0) * smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.78, 1.0, r));
        float n = fbm(vec2(angle * 2.5 - uTime * 0.4, r * 5.0 + uTime * 0.3));
        float n2 = fbm(vec2(angle * 4.0 + uTime * 0.3, r * 8.0 - uTime * 0.25));
        float eye = exp(-pow((r - 0.16) / 0.03, 2.0));
        float outer = exp(-pow((r - 0.86) / 0.03, 2.0));
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = mix(uDeep, uHot, n) * (arms * 2.2 + n2 * 0.4);
        color += uPale * (arms * arms * 1.8 + eye * 2.0 + outer * 1.4);
        color += vec3(1.0) * burn * 2.2 + uPale * burn * 1.5;
        float alpha = (arms * 0.9 + eye * 0.7 + outer * 0.7 + n2 * 0.18) * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}
