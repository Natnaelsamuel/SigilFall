import * as THREE from 'three';

export function createLighting(scene: THREE.Scene): void {
  const hemisphere = new THREE.HemisphereLight(0x86a9ff, 0x2a1a16, 0.85);
  scene.add(hemisphere);

  const moonlight = new THREE.DirectionalLight(0xb8d2ff, 2.7);
  moonlight.position.set(-26, 38, -22);
  moonlight.target.position.set(0, 0, 0);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  moonlight.shadow.camera.left = -26;
  moonlight.shadow.camera.right = 26;
  moonlight.shadow.camera.top = 26;
  moonlight.shadow.camera.bottom = -26;
  moonlight.shadow.camera.near = 1;
  moonlight.shadow.camera.far = 120;
  moonlight.shadow.bias = -0.0005;
  moonlight.shadow.normalBias = 0.035;
  moonlight.shadow.radius = 3.5;
  scene.add(moonlight, moonlight.target);

  const rim = new THREE.DirectionalLight(0xff9f66, 1.25);
  rim.position.set(24, 15, 22);
  rim.target.position.set(0, 2, 0);
  scene.add(rim, rim.target);
}
