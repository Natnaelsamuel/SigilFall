import * as THREE from 'three';
import { NOISE } from '../glsl';

export interface TitanStoneOptions {
  stone: number;
  emissive: number;
  intensity?: number;
  noiseScale?: number;
}

export function createTitanStoneMaterial(options: TitanStoneOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uStone: { value: new THREE.Color(options.stone) },
      uEmissive: { value: new THREE.Color(options.emissive) },
      uIntensity: { value: options.intensity ?? 2.4 },
      uNoiseScale: { value: options.noiseScale ?? 2.2 },
      uDissolve: { value: 0 },
    },
    vertexShader: `
      varying vec3 vObj;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vNormalW;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vObj = position;
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uStone;
      uniform vec3 uEmissive;
      uniform float uIntensity;
      uniform float uNoiseScale;
      uniform float uDissolve;
      varying vec3 vObj;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vNormalW;
      varying vec3 vView;
      ${NOISE}
      void main() {
        vec3 lightDir = normalize(vec3(-0.45, 0.8, 0.35));
        float light = 0.26 + 0.74 * max(dot(normalize(vNormalW), lightDir), 0.0);
        vec2 flow = (vObj.xy + vObj.zz * 0.6) * uNoiseScale + vec2(uTime * 0.06, -uTime * 0.04);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.1 + 3.7);
        float fine = fbm(flow * 5.3 + 7.0);
        float cracks = pow(smoothstep(0.52, 0.8, n2), 1.6);
        float veins = pow(smoothstep(0.54, 0.84, fbm(flow * 1.5 + 8.0)), 1.7);
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.3);
        vec3 base = uStone * (0.35 + light * 0.95) * (0.72 + fine * 0.55);
        vec3 color = base + uEmissive * (cracks * 2.1 + veins * 1.9) * uIntensity;
        color += uEmissive * fresnel * uIntensity * 0.85;
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        color += uEmissive * burn * 3.0 + vec3(1.0, 0.9, 0.72) * burn * 1.8;
        if (mask < 0.004) discard;
        gl_FragColor = vec4(color, mask);
      }
    `,
  });
}

export interface RuneRingOptions {
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createRuneRingMaterial(options: RuneRingOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
      uIntensity: { value: options.intensity ?? 2.6 },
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
        float n = fbm(vec2(angle * 3.0 + uTime * 0.25, r * 5.0 - uTime * 0.5));
        float n2 = fbm(vec2(angle * 5.0 - uTime * 0.4, r * 8.0 + uTime * 0.35));
        float outer = exp(-pow((r - 0.82) / 0.035, 2.0));
        float inner = exp(-pow((r - 0.52) / 0.025, 2.0));
        float ticks = smoothstep(0.75, 0.95, sin(angle * 24.0 + n * 4.0))
          * smoothstep(0.62, 0.72, r) * (1.0 - smoothstep(0.78, 0.86, r));
        float glyphs = smoothstep(0.6, 0.9, sin(angle * 12.0 - n2 * 5.0 + uTime * 0.5))
          * smoothstep(0.18, 0.24, r) * (1.0 - smoothstep(0.42, 0.48, r));
        float spokes = pow(0.5 + 0.5 * sin(angle * 8.0 + r * 6.0 - uTime * 0.8), 6.0)
          * smoothstep(0.1, 0.3, r) * (1.0 - smoothstep(0.8, 0.9, r)) * 0.5;
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        vec3 color = uHot * (outer * 2.8 + inner * 1.8 + ticks * 2.0 + spokes);
        color += uPale * (glyphs * 1.8 + outer * 1.0 + burn * 2.4) + vec3(1.0) * burn * 2.0;
        float alpha = (outer * 0.95 + inner * 0.7 + ticks * 0.8 + glyphs * 0.55 + spokes * 0.4)
          * mask * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}
