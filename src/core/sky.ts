import * as THREE from 'three';
import { CONFIG } from '../config';

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uEclipse;
  varying vec3 vDir;

  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;

    vec3 zenith = vec3(0.012, 0.022, 0.058);
    vec3 midSky = vec3(0.032, 0.062, 0.135);
    vec3 horizon = vec3(0.088, 0.145, 0.245);
    vec3 nadir = vec3(0.015, 0.025, 0.048);

    vec3 col = y >= 0.0
      ? mix(mix(horizon, midSky, smoothstep(0.0, 0.28, y)), zenith, smoothstep(0.22, 0.85, y))
      : mix(horizon, nadir, smoothstep(0.0, -0.45, y));

    // Subtle gothic indigo/teal nebula band arching overhead
    float band = exp(-pow((d.y - 0.34 - d.x * 0.28) * 3.8, 2.0));
    float neb = fbm(d * 3.4 + vec3(uTime * 0.004, 0.0, -uTime * 0.003));
    vec3 nebNormal = mix(vec3(0.04, 0.12, 0.24), vec3(0.11, 0.08, 0.26), neb);
    vec3 nebEclipse = mix(vec3(0.02, 0.18, 0.16), vec3(0.16, 0.06, 0.28), neb);
    vec3 nebCol = mix(nebNormal, nebEclipse, uEclipse);
    col += nebCol * band * smoothstep(0.36, 0.82, neb) * (0.85 + uEclipse * 0.35);

    // Soft distant atmospheric moon glow near (-110, 78, -145)
    vec3 moonDir = normalize(vec3(-110.0, 78.0, -145.0));
    float mDot = max(0.0, dot(d, moonDir));
    vec3 moonTint = mix(vec3(0.26, 0.44, 0.78), vec3(0.16, 0.62, 0.56), uEclipse);
    col += moonTint * pow(mDot, 12.0) * 0.42;
    col += mix(vec3(0.55, 0.74, 1.0), vec3(0.45, 0.96, 0.86), uEclipse) * pow(mDot, 120.0) * 0.55;

    // Warm faint dusk haze along low horizon to complement rim braziers
    float lowBand = exp(-abs(y) * 9.0);
    col += vec3(0.05, 0.04, 0.07) * lowBand * 0.65;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createDome(radius: number): {
  mesh: THREE.Mesh;
  uniforms: { uTime: { value: number }; uEclipse: { value: number } };
} {
  const uniforms = { uTime: { value: 0 }, uEclipse: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 24), material);
  dome.renderOrder = -4;
  dome.frustumCulled = false;
  return { mesh: dome, uniforms };
}

function createStars(radius: number, count: number): { points: THREE.Points; uniforms: { uTime: { value: number } } } {
  const rand = makeRng(9271);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const y = rand() * 1.15 - 0.15;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const r = radius - 10;
    positions[i * 3] = Math.cos(theta) * ring * r;
    positions[i * 3 + 1] = y * r;
    positions[i * 3 + 2] = Math.sin(theta) * ring * r;

    const brightness = 0.45 + rand() * 0.55;
    const tint = rand();
    colors[i * 3] = brightness * (0.78 + tint * 0.22);
    colors[i * 3 + 1] = brightness * (0.86 + tint * 0.12);
    colors[i * 3 + 2] = brightness;
    sizes[i] = 1.4 + Math.pow(rand(), 3.0) * 3.8;
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const uniforms = { uTime: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      void main() {
        vColor = color;
        vTwinkle = 0.65 + 0.35 * sin(uTime * 1.9 + aPhase);
        gl_PointSize = aSize;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(vColor * vTwinkle, glow * 0.95);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -3;
  stars.frustumCulled = false;
  return { points: stars, uniforms };
}

function createMoon(): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-110, 78, -145);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(54, 52, 6, 64, 64, 62);
  g.addColorStop(0, '#eef4ff');
  g.addColorStop(0.75, '#b8ccf0');
  g.addColorStop(1, '#7a96c8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle lunar craters
  const rand = makeRng(771);
  for (let i = 0; i < 18; i++) {
    const cx = 22 + rand() * 84;
    const cy = 22 + rand() * 84;
    const cr = 4 + rand() * 14;
    ctx.fillStyle = `rgba(92, 114, 152, ${0.14 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  const moonTex = new THREE.CanvasTexture(canvas);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9.5, 28, 20),
    new THREE.MeshBasicMaterial({ map: moonTex, fog: false }),
  );
  group.add(moon);
  return group;
}

function createFloatingRocks(): THREE.Group {
  const group = new THREE.Group();
  const rand = makeRng(4411);
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x101827,
    roughness: 0.96,
    metalness: 0.06,
    flatShading: true,
  });
  const geometry = new THREE.DodecahedronGeometry(1, 0);

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + rand() * 0.5;
    const distance = 44 + rand() * 48;
    const size = 2.4 + rand() * 5.2;
    const rock = new THREE.Mesh(geometry, rockMaterial);
    rock.position.set(
      Math.cos(angle) * distance,
      -18 + rand() * 32,
      Math.sin(angle) * distance,
    );
    rock.scale.set(
      size * (0.7 + rand() * 0.6),
      size * (0.55 + rand() * 0.8),
      size * (0.7 + rand() * 0.6),
    );
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    group.add(rock);
  }
  return group;
}

export function createSky(): THREE.Group {
  const group = new THREE.Group();
  const { skyRadius, starCount } = CONFIG.world;
  const dome = createDome(skyRadius);
  const stars = createStars(skyRadius, starCount);
  group.add(dome.mesh);
  group.add(stars.points);
  group.add(createMoon());
  group.add(createFloatingRocks());
  let targetEclipse = 0;
  group.userData.setEclipse = (active: boolean): void => {
    targetEclipse = active ? 1 : 0;
  };
  group.userData.update = (elapsed: number): void => {
    dome.uniforms.uTime.value = elapsed;
    dome.uniforms.uEclipse.value += (targetEclipse - dome.uniforms.uEclipse.value) * 0.025;
    stars.uniforms.uTime.value = elapsed;
  };
  return group;
}
