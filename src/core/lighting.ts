import * as THREE from 'three';

function createNightEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b1426);

  // Overhead cool moonlight lobe
  const skyLight = new THREE.Mesh(
    new THREE.SphereGeometry(4, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.72, 1.05) }),
  );
  skyLight.position.set(-10, 14, -8);
  envScene.add(skyLight);

  // Warm amber bounce lobes simulating the arena rim braziers
  const warmMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.56, 0.22) });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8), warmMat);
    lobe.position.set(Math.cos(a) * 14, 2.5, Math.sin(a) * 14);
    envScene.add(lobe);
  }

  // Subtle cyan arcane glow directly below/center from the floor sigil
  const groundBounce = new THREE.Mesh(
    new THREE.CircleGeometry(14, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.22, 0.34), side: THREE.DoubleSide }),
  );
  groundBounce.rotation.x = -Math.PI / 2;
  groundBounce.position.y = -4;
  envScene.add(groundBounce);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function createLighting(scene: THREE.Scene, renderer?: THREE.WebGLRenderer): void {
  if (renderer) {
    scene.environment = createNightEnvMap(renderer);
  }

  const hemisphere = new THREE.HemisphereLight(0x7aa2f0, 0x261812, 0.9);
  scene.add(hemisphere);

  const moonlight = new THREE.DirectionalLight(0xc4dbff, 2.85);
  moonlight.position.set(-24, 36, -20);
  moonlight.target.position.set(0, 0, 0);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  moonlight.shadow.camera.left = -24;
  moonlight.shadow.camera.right = 24;
  moonlight.shadow.camera.top = 24;
  moonlight.shadow.camera.bottom = -24;
  moonlight.shadow.camera.near = 1;
  moonlight.shadow.camera.far = 110;
  moonlight.shadow.bias = -0.00045;
  moonlight.shadow.normalBias = 0.03;
  moonlight.shadow.radius = 3.0;
  scene.add(moonlight, moonlight.target);

  const rim = new THREE.DirectionalLight(0xffa058, 1.45);
  rim.position.set(22, 12, 20);
  rim.target.position.set(0, 2, 0);
  scene.add(rim, rim.target);
}
