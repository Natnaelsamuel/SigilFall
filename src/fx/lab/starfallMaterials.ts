import * as THREE from 'three';
import { NOISE } from '../glsl';

export interface MoltenOptions {
  hot: number;
  pale: number;
  intensity?: number;
  wobble?: number;
}

export function createMoltenMaterial(options: MoltenOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uDissolve: { value: 0 },
      uIntensity: { value: options.intensity ?? 2.8 },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
      uWobble: { value: options.wobble ?? 0.16 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWobble;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vNormalW;
      ${NOISE}
      void main() {
        float wobble = fbm(position.xy * 1.7 + vec2(uTime * 0.45, -uTime * 0.32)) - 0.5;
        vec3 displaced = position + normal * wobble * uWobble;
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vView = -mv.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDissolve;
      uniform float uIntensity;
      uniform vec3 uHot;
      uniform vec3 uPale;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vNormalW;
      ${NOISE}
      void main() {
        vec3 lightDir = normalize(vec3(-0.45, 0.8, 0.35));
        float light = 0.28 + 0.72 * max(dot(normalize(vNormalW), lightDir), 0.0);
        vec2 flow = vUv * 3.1 + vec2(uTime * 0.16, -uTime * 0.1);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.15 + 4.7);
        float cracks = pow(smoothstep(0.5, 0.8, n2), 1.6);
        float molten = smoothstep(0.56, 0.92, n * 0.5 + n2 * 0.62);
        float fresnel = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0), 2.4);
        vec3 crust = vec3(0.06, 0.032, 0.026) * (0.5 + n * 1.3) * light;
        vec3 color = crust + uHot * cracks * uIntensity * 2.2
          + uPale * molten * uIntensity * 1.9 + uHot * fresnel * uIntensity * 1.5;
        float field = n * 0.6 + n2 * 0.4;
        float mask = smoothstep(uDissolve - 0.04, uDissolve + 0.08, field);
        float burn = smoothstep(uDissolve - 0.14, uDissolve, field)
          * (1.0 - smoothstep(uDissolve, uDissolve + 0.1, field));
        color += uPale * burn * 3.0 + vec3(1.0, 0.88, 0.68) * burn * 1.8;
        float alpha = mask;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

export interface PortalOptions {
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createPortalMaterial(options: PortalOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: options.opacity ?? 1 },
      uIntensity: { value: options.intensity ?? 2.6 },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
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
      uniform float uOpacity;
      uniform float uIntensity;
      uniform vec3 uHot;
      uniform vec3 uPale;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float twist = angle * 1.6 + log(max(r, 0.04)) * 2.8 + uTime * 1.9;
        float arms = fbm(vec2(twist, r * 4.2 - uTime * 0.5));
        float arms2 = fbm(vec2(twist * 1.7 + 3.0, r * 6.0 + uTime * 0.35));
        float body = smoothstep(0.32, 0.58, r) * (1.0 - smoothstep(0.84, 1.0, r));
        float glow = smoothstep(0.42, 0.78, arms * 0.65 + arms2 * 0.45) * body;
        float rim = exp(-pow((r - 0.86) / 0.045, 2.0));
        float core = 1.0 - smoothstep(0.0, 0.38, r);
        vec3 color = mix(uHot, uPale, arms) * glow * 1.9
          + uPale * rim * 3.0 + vec3(1.0, 0.92, 0.78) * pow(glow, 2.0) * 2.2;
        float alpha = (glow * 1.05 + rim) * (1.0 - smoothstep(0.9, 1.0, r))
          * (1.0 - core * 0.85) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, alpha);
      }
    `,
  });
}

export interface LavaOptions {
  hot: number;
  pale: number;
  intensity?: number;
  opacity?: number;
}

export function createLavaMaterial(options: LavaOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: options.opacity ?? 1 },
      uIntensity: { value: options.intensity ?? 1.8 },
      uHot: { value: new THREE.Color(options.hot) },
      uPale: { value: new THREE.Color(options.pale) },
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
      uniform float uOpacity;
      uniform float uIntensity;
      uniform vec3 uHot;
      uniform vec3 uPale;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);
        float edgeNoise = fbm(vec2(angle * 2.5, 3.0)) * 0.14;
        float rr = r + edgeNoise * smoothstep(0.45, 1.0, r);
        if (rr > 1.0) discard;
        float rimMask = smoothstep(1.0, 0.86, rr);
        float lake = 1.0 - smoothstep(0.32, 0.62, rr + fbm(vec2(angle * 1.5, uTime * 0.15)) * 0.08);
        vec2 flow = p * 2.5 + vec2(uTime * 0.06, -uTime * 0.05);
        float n = fbm(flow);
        float n2 = fbm(flow * 2.2 + 4.0);
        float veins = pow(smoothstep(0.5, 0.82, n2), 1.8);
        float swirl = fbm(vec2(angle * 2.0 + uTime * 0.35, rr * 4.0 - uTime * 0.5));
        float crust = smoothstep(0.35, 0.75, n * 0.6 + n2 * 0.5);
        vec3 basalt = vec3(0.035, 0.025, 0.022) * (0.5 + n * 1.4);
        vec3 lava = mix(uHot * 0.85, uPale, smoothstep(0.45, 0.95, swirl)) * (0.8 + swirl * 1.8);
        float hotMask = lake * (0.55 + 0.45 * smoothstep(0.25, 0.75, 1.0 - crust));
        vec3 color = basalt * (1.0 - lake) + lava * hotMask
          + uHot * veins * 1.5 + uPale * veins * veins * 0.9;
        float alpha = (0.88 * rimMask * (0.35 + 0.65 * crust) + rimMask * hotMask + veins * rimMask)
          * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color * uIntensity, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}
