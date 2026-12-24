import * as THREE from 'three';
import { makeRibbon } from './labCommon';

export interface HandModel {
  hand: THREE.Group;
  fingerBases: THREE.Group[];
  fingerMids: THREE.Group[];
  fingerTips: THREE.Group[];
  thumbBase: THREE.Group;
  thumbMid: THREE.Group;
  wristRing: THREE.Mesh;
  wristRing2: THREE.Mesh;
  ribbons: THREE.Mesh[];
}

export function buildHandModel(
  stoneMat: THREE.Material,
  runeBandMat: THREE.Material,
  ribbonMat: THREE.Material,
): HandModel {
  const hand = new THREE.Group();
  hand.position.set(0, -5.2, 0);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.7, 1.4), stoneMat);
  palm.position.y = 1.0;
  palm.castShadow = true;
  palm.receiveShadow = true;
  hand.add(palm);

  for (const side of [-1, 1]) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), stoneMat);
    chunk.position.set(side * 1.15, 1.0, 0);
    chunk.scale.set(0.85, 1.15, 1.0);
    chunk.castShadow = true;
    hand.add(chunk);
  }

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 2.2, 8), stoneMat);
  wrist.position.y = -0.55;
  wrist.castShadow = true;
  wrist.receiveShadow = true;
  hand.add(wrist);

  const backRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), stoneMat);
  backRock.position.set(0.25, 1.2, -0.7);
  backRock.scale.set(1.2, 0.9, 0.6);
  backRock.castShadow = true;
  hand.add(backRock);

  const wristRing = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.065, 8, 64), runeBandMat);
  wristRing.rotation.x = Math.PI / 2;
  wristRing.position.y = 0.28;
  hand.add(wristRing);
  const wristRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.05, 8, 64), runeBandMat);
  wristRing2.rotation.x = Math.PI / 2;
  wristRing2.position.y = 1.5;
  hand.add(wristRing2);

  const fingerBases: THREE.Group[] = [];
  const fingerMids: THREE.Group[] = [];
  const fingerTips: THREE.Group[] = [];
  const fingerXs = [-0.86, -0.29, 0.29, 0.86];
  fingerXs.forEach((x) => {
    const base = new THREE.Group();
    base.position.set(x, 1.76, 0.16);
    const knuckle = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), stoneMat);
    knuckle.castShadow = true;
    base.add(knuckle);
    const segment1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, 0.46), stoneMat);
    segment1.position.y = 0.4;
    segment1.castShadow = true;
    base.add(segment1);

    const mid = new THREE.Group();
    mid.position.y = 0.8;
    const segment2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.74, 0.42), stoneMat);
    segment2.position.y = 0.37;
    segment2.castShadow = true;
    mid.add(segment2);

    const tip = new THREE.Group();
    tip.position.y = 0.74;
    const segment3 = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.58, 0.35), stoneMat);
    segment3.position.y = 0.29;
    segment3.castShadow = true;
    tip.add(segment3);

    mid.add(tip);
    base.add(mid);
    hand.add(base);
    fingerBases.push(base);
    fingerMids.push(mid);
    fingerTips.push(tip);
  });

  const thumbBase = new THREE.Group();
  thumbBase.position.set(-1.38, 0.75, 0.36);
  const thumbKnuckle = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), stoneMat);
  thumbKnuckle.castShadow = true;
  thumbBase.add(thumbKnuckle);
  const thumbSegment = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.48), stoneMat);
  thumbSegment.position.y = 0.4;
  thumbSegment.castShadow = true;
  thumbBase.add(thumbSegment);
  const thumbMid = new THREE.Group();
  thumbMid.position.y = 0.8;
  const thumbTip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.68, 0.42), stoneMat);
  thumbTip.position.y = 0.34;
  thumbTip.castShadow = true;
  thumbMid.add(thumbTip);
  thumbBase.add(thumbMid);
  hand.add(thumbBase);

  const ribbons: THREE.Mesh[] = [];
  for (let k = 0; k < 2; k++) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      const angle = t * Math.PI * 3.2 + k * Math.PI;
      const radius = 1.35 - t * 0.22;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, -1.5 + t * 2.9, Math.sin(angle) * radius));
    }
    const ribbon = makeRibbon(points, k === 0 ? 0.06 : 0.045, ribbonMat, 72, 5);
    ribbons.push(ribbon);
    hand.add(ribbon);
  }

  return { hand, fingerBases, fingerMids, fingerTips, thumbBase, thumbMid, wristRing, wristRing2, ribbons };
}
