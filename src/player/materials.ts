import * as THREE from 'three';

export interface MageMaterials {
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  rune: THREE.MeshStandardMaterial;
  eye: THREE.MeshBasicMaterial;
}

function withRim(
  material: THREE.MeshStandardMaterial,
  color: THREE.Color,
): THREE.MeshStandardMaterial {
  const rim = { value: color };
  material.userData.rimColor = rim;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rim;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float rimFresnel = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += uRimColor * rimFresnel;
        }`,
      );
  };
  material.customProgramCacheKey = () => 'mage-rim';
  return material;
}

function litMaterial(
  options: THREE.MeshStandardMaterialParameters,
  envMap: THREE.Texture | null,
  rim: number,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    ...options,
    envMap,
    envMapIntensity: options.envMapIntensity ?? 1,
  });
  return withRim(material, new THREE.Color(rim));
}

export function createMageMaterials(envMap?: THREE.Texture | null): MageMaterials {
  const env = envMap ?? null;
  const skin = litMaterial(
    { color: 0xb58a70, roughness: 0.58, metalness: 0, envMapIntensity: 0.35 },
    env,
    0x1f4666,
  );
  const hair = litMaterial(
    { color: 0x3b211b, roughness: 0.38, metalness: 0.05, envMapIntensity: 0.6 },
    env,
    0x2a5a80,
  );
  const cloth = litMaterial(
    {
      color: 0x161d2d,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.25,
      side: THREE.DoubleSide,
    },
    env,
    0x163a5a,
  );
  const leather = litMaterial(
    { color: 0x2a1d18, roughness: 0.58, metalness: 0.08, envMapIntensity: 0.35 },
    env,
    0x1c3e5c,
  );
  const metal = litMaterial(
    { color: 0x394253, roughness: 0.32, metalness: 0.9, envMapIntensity: 1.1 },
    env,
    0x2f7fb5,
  );
  const rune = litMaterial(
    {
      color: 0x7fe8ff,
      emissive: 0x4fd8ff,
      emissiveIntensity: 3,
      roughness: 0.25,
      metalness: 0.2,
      envMapIntensity: 0.4,
    },
    env,
    0x2f7fb5,
  );
  const eye = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x6fe8ff).multiplyScalar(3.2),
  });
  return { skin, hair, cloth, leather, metal, rune, eye };
}

export function createMageEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(30, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x16243c) },
        uHorizon: { value: new THREE.Color(0x2a4a70) },
        uBottom: { value: new THREE.Color(0x04060a) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 color = mix(uBottom, uHorizon, smoothstep(-0.25, 0.15, h));
          color = mix(color, uTop, smoothstep(0.1, 0.85, h));
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    }),
  );
  envScene.add(sky);

  const panels: Array<{
    color: [number, number, number];
    intensity: number;
    position: [number, number, number];
    size: [number, number];
  }> = [
    { color: [0.55, 0.8, 1.0], intensity: 3.6, position: [0, 9, 2], size: [12, 3] },
    { color: [0.3, 0.7, 1.0], intensity: 2.8, position: [-8, 3, -3], size: [4, 6] },
    { color: [0.25, 0.55, 1.0], intensity: 2.8, position: [8, 4, 4], size: [3, 7] },
    { color: [1.0, 0.5, 0.22], intensity: 2.4, position: [2, 3, -9], size: [5, 5] },
    { color: [0.35, 0.45, 0.65], intensity: 1.4, position: [0, 2, 9], size: [6, 4] },
  ];

  for (const panel of panels) {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(
        panel.color[0] * panel.intensity,
        panel.color[1] * panel.intensity,
        panel.color[2] * panel.intensity,
      ),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(panel.size[0], panel.size[1]), material);
    mesh.position.set(...panel.position);
    mesh.lookAt(0, 1, 0);
    envScene.add(mesh);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.04);
  target.texture.name = 'mage-env';
  pmrem.dispose();
  envScene.traverse((obj) => {
    const holder = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material;
    };
    holder.geometry?.dispose();
    holder.material?.dispose();
  });
  return target.texture;
}
