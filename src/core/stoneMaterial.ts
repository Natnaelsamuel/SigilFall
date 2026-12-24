import * as THREE from 'three';

export interface StoneOptions {
  colorA: number;
  colorB: number;
  roughness?: number;
  metalness?: number;
  scale?: number;
  flatShading?: boolean;
}

export function createStoneMaterial(options: StoneOptions): THREE.MeshStandardMaterial {
  const scale = options.scale ?? 0.35;
  const roughness = options.roughness ?? 0.9;
  const material = new THREE.MeshStandardMaterial({
    color: options.colorA,
    roughness,
    metalness: options.metalness ?? 0.05,
    flatShading: options.flatShading ?? true,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uStoneA = { value: new THREE.Color(options.colorA) };
    shader.uniforms.uStoneB = { value: new THREE.Color(options.colorB) };
    shader.uniforms.uStoneScale = { value: scale };
    shader.uniforms.uStoneRough = { value: roughness };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vStonePos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vStonePos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStoneA;
        uniform vec3 uStoneB;
        uniform float uStoneScale;
        uniform float uStoneRough;
        varying vec3 vStonePos;
        float stoneHash(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }
        float stoneNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(stoneHash(i), stoneHash(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(stoneHash(i + vec3(0.0, 1.0, 0.0)), stoneHash(i + vec3(1.0, 1.0, 0.0)), f.x),
              f.y
            ),
            mix(
              mix(stoneHash(i + vec3(0.0, 0.0, 1.0)), stoneHash(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(stoneHash(i + vec3(0.0, 1.0, 1.0)), stoneHash(i + vec3(1.0, 1.0, 1.0)), f.x),
              f.y
            ),
            f.z
          );
        }
        float stoneFbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * stoneNoise(p);
            p = p * 2.03 + 1.7;
            a *= 0.5;
          }
          return v;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float stoneBig = stoneFbm(vStonePos * uStoneScale);
        float stoneFine = stoneFbm(vStonePos * uStoneScale * 5.3 + 7.0);
        float stoneTone = smoothstep(0.25, 0.78, stoneBig * 0.7 + stoneFine * 0.45);
        diffuseColor.rgb = mix(uStoneA, uStoneB, stoneTone) * (0.78 + stoneFine * 0.5);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(
          uStoneRough + (stoneFine - 0.5) * 0.28 + (stoneBig - 0.5) * 0.12,
          0.35,
          1.0
        );`,
      );
  };

  material.customProgramCacheKey = () =>
    `sigilfall-stone-${options.colorA}-${options.colorB}-${scale}-${roughness}`;
  return material;
}
