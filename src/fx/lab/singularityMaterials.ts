import * as THREE from 'three';
import { NOISE, SURFACE_VERTEX } from '../glsl';

export interface HorizonOptions {
  deep: number;
  hot: number;
  intensity?: number;
}

export function createEventHorizonMaterial(options: HorizonOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(options.deep) },
      uHot: { value: new THREE.Color(options.hot) },
      uIntensity: { value: options.intensity ?? 2.4 },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uHot;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      ${NOISE}
      void main() {
        vec2 flow = vUv * 3.0 + vec2(-uTime * 0.5, uTime * 0.22);
        float swirl = fbm(flow);
        float swirl2 = fbm(flow * 2.2 + 5.0);
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.8);
        float rim = smoothstep(0.5, 1.0, fresnel);
        vec3 core = vec3(0.002, 0.001, 0.006) + mix(uDeep, uHot, swirl) * (swirl * 0.05 + swirl2 * 0.025);
        vec3 color = core + uHot * rim * uIntensity * 1.6 + uDeep * fresnel * uIntensity * 0.85;
        color += uHot * smoothstep(0.62, 0.95, swirl2) * rim * uIntensity;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

export interface AccretionOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createAccretionMaterial(options: AccretionOptions): THREE.ShaderMaterial {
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
      uIntensity: { value: options.intensity ?? 2.6 },
      uOpacity: { value: options.opacity ?? 1 },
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
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);
        float twist = angle * 2.0 + log(max(r, 0.04)) * 4.0 + uTime * 2.1;
        float arms = fbm(vec2(twist, r * 7.0 - uTime * 0.8));
        float arms2 = fbm(vec2(twist * 1.8 + 4.0, r * 11.0 + uTime * 0.5));
        float ringMask = smoothstep(0.38, 0.5, r) * (1.0 - smoothstep(0.82, 1.0, r));
        float streaks = smoothstep(0.42, 0.78, arms * 0.65 + arms2 * 0.45);
        float innerHot = exp(-pow((r - 0.48) / 0.1, 2.0));
        float outerRim = exp(-pow((r - 0.95) / 0.04, 2.0));
        vec3 color = mix(uDeep, uHot, smoothstep(0.2, 0.75, arms)) * streaks * ringMask * 2.4;
        color += uPale * innerHot * 2.8 + uHot * outerRim * 1.3;
        color += vec3(1.0) * pow(streaks, 2.0) * ringMask * 1.4;
        float alpha = (streaks * ringMask * 1.1 + innerHot * 0.7 + outerRim * 0.5) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface GravityDecalOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createGravityDecalMaterial(options: GravityDecalOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(options.deep) },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
      uIntensity: { value: options.intensity ?? 1.8 },
      uOpacity: { value: options.opacity ?? 1 },
      uCharge: { value: 0.5 },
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
      uniform float uCharge;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float swirl = fbm(vec2(angle * 2.0 + uTime * 0.7, r * 5.0 - uTime * 0.9));
        float swirl2 = fbm(vec2(angle * 3.0 - uTime * 0.4, r * 9.0 + uTime * 0.6));
        float well = 1.0 - smoothstep(0.08, 0.72 + uCharge * 0.14, r + swirl * 0.08);
        float rings = pow(0.5 + 0.5 * sin((r - uTime * 0.15) * 34.0 + swirl * 6.0), 2.0)
          * smoothstep(0.25, 0.85, r) * (1.0 - smoothstep(0.9, 1.0, r));
        float innerRing = exp(-pow((r - 0.78) / 0.045, 2.0));
        float rim = 1.0 - smoothstep(0.86, 1.0, r);
        vec3 color = vec3(0.008, 0.004, 0.02) * well;
        color += mix(uDeep, uHot, swirl) * rings * 1.4;
        color += uPale * innerRing * 2.4 + uHot * well * 0.3;
        color += uHot * swirl2 * rings * 0.6;
        float alpha = (well * 0.75 + rings * 0.55 + innerRing * 0.9) * rim * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}
