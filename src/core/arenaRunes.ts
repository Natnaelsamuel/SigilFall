import * as THREE from 'three';
import { CONFIG } from '../config';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  const float PI = 3.14159265359;

  float ring(float r, float center, float width) {
    return 1.0 - smoothstep(width * 0.35, width, abs(r - center));
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x);
    float angSlow = ang + uTime * 0.045;
    float angRev = ang - uTime * 0.03;

    // Fine concentric sanctuary rings
    float lines = 0.0;
    lines += ring(r, 0.125, 0.0045) * 0.9;
    lines += ring(r, 0.24, 0.006) * 0.75;
    lines += ring(r, 0.258, 0.003) * 0.4;
    lines += ring(r, 0.365, 0.005) * 0.85;
    lines += ring(r, 0.585, 0.005) * 0.55;
    lines += ring(r, 0.615, 0.003) * 0.35;
    lines += ring(r, 0.835, 0.0065) * 0.7;
    lines += ring(r, 0.975, 0.0085) * 0.95;

    // Outer dashed arcane rune band (24 crisp segments rotating slowly)
    float seg = abs(fract(angSlow / (2.0 * PI) * 24.0) - 0.5);
    float runeBand = smoothstep(0.018, 0.004, abs(r - 0.71)) * smoothstep(0.28, 0.14, seg);
    float tickStep = step(0.32, hash(vec2(floor(angSlow / (2.0 * PI) * 24.0), 3.0)));
    lines += runeBand * (0.45 + 0.55 * tickStep);

    // 16 cardinal notches on inner ring
    float notchSeg = abs(fract(angRev / (2.0 * PI) * 16.0) - 0.5);
    float notches = smoothstep(0.025, 0.006, abs(r - 0.875)) * smoothstep(0.09, 0.02, notchSeg);
    lines += notches * 0.65;

    // Subtle 8-point geometric star etched around the center
    float s1 = abs(cos(angRev * 4.0));
    float starR = 0.24 + s1 * 0.125;
    lines += ring(r, starR, 0.004) * 0.5;

    // Radial cardinal hairlines between inner and outer circle
    float spokes = smoothstep(0.012, 0.002, abs(sin(ang * 4.0)) * r) *
                   smoothstep(0.24, 0.30, r) * (1.0 - smoothstep(0.80, 0.84, r));
    lines += spokes * 0.38;

    // 8 small diamond nodes on the 0.48 ring
    float nodeAng = mod(ang + PI / 8.0, PI * 0.25) - PI * 0.125;
    vec2 np = vec2(r - 0.48, nodeAng * 0.48);
    float diamond = smoothstep(0.022, 0.006, abs(np.x) + abs(np.y));
    lines += diamond * 0.7;

    // Gentle living arcane pulse travelling outward
    float wave = 0.78 + 0.22 * sin(r * 14.0 - uTime * 1.4);
    float breathe = 0.88 + 0.12 * sin(uTime * 0.8);
    float edgeFade = smoothstep(1.0, 0.90, r);

    float intensity = clamp(lines, 0.0, 1.35) * wave * breathe * edgeFade;
    if (intensity < 0.01) discard;

    vec3 deepCyan = vec3(0.10, 0.42, 0.72);
    vec3 brightCyan = vec3(0.32, 0.86, 1.18);
    vec3 col = mix(deepCyan, brightCyan, clamp(lines * 0.8, 0.0, 1.0));

    gl_FragColor = vec4(col * intensity, intensity * 0.68);
  }
`;

export function createFloorRunes(): THREE.Mesh {
  const { playRadius } = CONFIG.arena;
  const size = (playRadius + 0.25) * 2;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  mesh.renderOrder = 1;
  mesh.userData.update = (elapsed: number): void => {
    material.uniforms.uTime.value = elapsed;
  };
  return mesh;
}
