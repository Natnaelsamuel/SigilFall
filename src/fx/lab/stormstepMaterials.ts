import * as THREE from 'three';
import { NOISE, SURFACE_VERTEX } from '../glsl';

export interface LightningRibbonOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createLightningRibbonMaterial(options: LightningRibbonOptions): THREE.ShaderMaterial {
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
      uIntensity: { value: options.intensity ?? 3.2 },
      uOpacity: { value: options.opacity ?? 1 },
      uReveal: { value: 2 },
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
      uniform float uReveal;
      uniform float uDissolve;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      ${NOISE}
      void main() {
        float along = vUv.x;
        vec2 flow = vec2(along * 7.0 - uTime * 2.6, vUv.y * 3.0 + uTime * 0.6);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.1 + 4.0);
        float crackle = pow(smoothstep(0.48, 0.82, n * 0.6 + n2 * 0.5), 1.6);
        float core = smoothstep(0.35, 0.85, fbm(vec2(along * 3.2 - uTime * 1.4, vUv.y * 2.0)));
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 1.8);
        float reveal = 1.0 - smoothstep(uReveal - 0.07, uReveal, along);
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = mix(uDeep, uHot, n) * (0.7 + n * 1.4);
        color += uPale * (core * 1.8 + crackle * 1.6 + fresnel * 1.1);
        color += vec3(1.0) * burn * 2.6 + uPale * burn * 1.8;
        float alpha = (0.35 + crackle * 0.5 + core * 0.5 + fresnel * 0.5) * reveal * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface ArcDomeOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createArcDomeMaterial(options: ArcDomeOptions): THREE.ShaderMaterial {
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
      uIntensity: { value: options.intensity ?? 3.0 },
      uOpacity: { value: options.opacity ?? 1 },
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
        vec2 flow = vec2(vUv.x * 8.0 + uTime * 1.6, vUv.y * 5.0 - uTime * 0.9);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.2 + 3.4);
        float filaments = pow(smoothstep(0.5, 0.8, n * 0.65 + n2 * 0.45), 1.7);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
        float field = n * 0.55 + n2 * 0.45;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = mix(uDeep, uHot, n) * (0.5 + n2 * 1.1)
          + uPale * filaments * 2.2 + uHot * fresnel * 1.4;
        color += vec3(1.0) * burn * 2.4 + uPale * burn * 1.6;
        float alpha = (filaments * 0.9 + fresnel * 0.45 + n2 * 0.2) * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}
