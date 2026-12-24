import * as THREE from 'three';
import { NOISE, SURFACE_VERTEX } from '../glsl';

export interface GlassDomeOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createGlassDomeMaterial(options: GlassDomeOptions): THREE.ShaderMaterial {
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
      uIntensity: { value: options.intensity ?? 2.4 },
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
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
        vec2 flow = vUv * 4.0 + vec2(uTime * 0.1, -uTime * 0.08);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.1 + 3.7);
        float facets = pow(smoothstep(0.5, 0.82, fbm(vUv * 8.0 + vec2(-uTime * 0.25, uTime * 0.15))), 1.5);
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = mix(uDeep, uHot, n) * (0.35 + n * 1.1) * (0.5 + facets * 1.3);
        color += uPale * (facets * 1.8 + fresnel * 1.9) + vec3(1.0) * burn * 2.6 + uPale * burn * 1.8;
        float alpha = (0.08 + fresnel * 0.55 + facets * 0.3 + n2 * 0.12) * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface TemporalDecalOptions {
  deep: number;
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createTemporalDecalMaterial(options: TemporalDecalOptions): THREE.ShaderMaterial {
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
      uIntensity: { value: options.intensity ?? 2.4 },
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
        float spin = uTime * 0.35;
        float n = fbm(vec2(angle * 2.0 + spin, r * 5.0 - uTime * 0.25));
        float n2 = fbm(vec2(angle * 4.0 - spin, r * 8.0 + uTime * 0.2));
        float outer = exp(-pow((r - 0.84) / 0.03, 2.0));
        float mid = exp(-pow((r - 0.55) / 0.022, 2.0));
        float inner = exp(-pow((r - 0.24) / 0.02, 2.0));
        float ticks = smoothstep(0.7, 0.95, sin(angle * 36.0 + spin * 2.0))
          * smoothstep(0.64, 0.72, r) * (1.0 - smoothstep(0.78, 0.84, r));
        float hands = pow(0.5 + 0.5 * sin(angle * 3.0 + spin * 3.0 + r * 4.0), 8.0)
          * smoothstep(0.08, 0.25, r) * (1.0 - smoothstep(0.72, 0.82, r));
        float arcs = pow(0.5 + 0.5 * sin(angle * 6.0 - spin * 2.0 + r * 9.0), 5.0)
          * smoothstep(0.2, 0.45, r) * (1.0 - smoothstep(0.62, 0.76, r));
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = uHot * (outer * 2.6 + mid * 1.7 + ticks * 2.1 + hands * 1.5 + arcs * 1.1);
        color += uPale * (outer * 1.1 + burn * 2.3) + vec3(1.0) * burn * 1.9;
        float alpha = (outer * 0.95 + mid * 0.7 + ticks * 0.85 + hands * 0.55 + arcs * 0.45 + n2 * 0.12)
          * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}
