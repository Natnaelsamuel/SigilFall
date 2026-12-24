import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  x?: number;
  z?: number;
}

interface SampledRing {
  y: number;
  rx: number;
  rz: number;
  x: number;
  z: number;
}

export interface LoftOptions {
  radialSegments?: number;
  stepsPerSpan?: number;
  capLength?: number;
  capSegments?: number;
  capStart?: boolean;
  capEnd?: boolean;
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleRings(rings: LoftRing[], stepsPerSpan: number): SampledRing[] {
  const sorted = rings
    .map((ring) => ({ ...ring, x: ring.x ?? 0, z: ring.z ?? 0 }))
    .sort((a, b) => a.y - b.y);
  const at = (index: number): SampledRing => sorted[Math.max(0, Math.min(sorted.length - 1, index))];
  const out: SampledRing[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let step = 0; step < stepsPerSpan; step++) {
      const t = step / stepsPerSpan;
      out.push({
        y: lerp(p1.y, p2.y, t),
        rx: Math.max(0.0005, catmull(p0.rx, p1.rx, p2.rx, p3.rx, t)),
        rz: Math.max(0.0005, catmull(p0.rz, p1.rz, p2.rz, p3.rz, t)),
        x: catmull(p0.x, p1.x, p2.x, p3.x, t),
        z: catmull(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }
  const last = sorted[sorted.length - 1];
  out.push({ ...last });
  return out;
}

function addCap(
  rings: SampledRing[],
  atStart: boolean,
  capLength: number,
  capSegments: number,
): SampledRing[] {
  const first = atStart ? rings[0] : rings[rings.length - 1];
  const neighbor = atStart ? rings[1] : rings[rings.length - 2];
  const direction = Math.sign(first.y - neighbor.y) || (atStart ? -1 : 1);
  const cap: SampledRing[] = [];
  for (let k = 1; k <= capSegments; k++) {
    const angle = (k / capSegments) * (Math.PI / 2);
    const scale = Math.max(0.0005, Math.cos(angle));
    cap.push({
      y: first.y + direction * capLength * Math.sin(angle),
      rx: first.rx * scale,
      rz: first.rz * scale,
      x: first.x,
      z: first.z,
    });
  }
  if (atStart) {
    cap.reverse();
    return [...cap, ...rings];
  }
  return [...rings, ...cap];
}

export function loftGeometry(rings: LoftRing[], options: LoftOptions = {}): THREE.BufferGeometry {
  const radialSegments = options.radialSegments ?? 20;
  const stepsPerSpan = options.stepsPerSpan ?? 3;
  const capSegments = options.capSegments ?? 3;
  const sampled = sampleRings(rings, stepsPerSpan);
  const capLength = options.capLength ?? Math.min(sampled[0].rx, sampled[0].rz) * 0.9;
  let withCaps = sampled;
  if (options.capStart !== false) {
    withCaps = addCap(withCaps, true, capLength, capSegments);
  }
  if (options.capEnd !== false) {
    withCaps = addCap(withCaps, false, capLength, capSegments);
  }

  const positions: number[] = [];
  const indices: number[] = [];
  const ringCount = withCaps.length;

  for (const ring of withCaps) {
    for (let j = 0; j < radialSegments; j++) {
      const angle = (j / radialSegments) * Math.PI * 2;
      positions.push(
        ring.x + Math.cos(angle) * ring.rx,
        ring.y,
        ring.z + Math.sin(angle) * ring.rz,
      );
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const next = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = i * radialSegments + next;
      const c = (i + 1) * radialSegments + j;
      const d = (i + 1) * radialSegments + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function smoothLathe(
  profile: ReadonlyArray<readonly [number, number]>,
  segments = 24,
  samplesPerSpan = 5,
): THREE.LatheGeometry {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const points = curve.getPoints(Math.max(8, (profile.length - 1) * samplesPerSpan));
  const clamped = points.map((point) => new THREE.Vector2(Math.max(0.0005, point.x), point.y));
  return new THREE.LatheGeometry(clamped, segments);
}

export function latheEllipsoid(
  rx: number,
  ry: number,
  rz: number,
  segments = 16,
): THREE.LatheGeometry {
  const profile: Array<[number, number]> = [];
  const samples = 8;
  for (let i = 0; i <= samples; i++) {
    const angle = -Math.PI / 2 + (i / samples) * Math.PI;
    profile.push([Math.max(0.0005, Math.cos(angle) * rx), Math.sin(angle) * ry]);
  }
  const geometry = smoothLathe(profile, segments, 2);
  geometry.scale(1, 1, rz / rx);
  return geometry;
}

export function smoothTube(
  points: THREE.Vector3[],
  radius: number,
  tubularSegments = 20,
  radialSegments = 8,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

export function loftMesh(
  rings: LoftRing[],
  material: THREE.Material,
  options: LoftOptions = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(loftGeometry(rings, options), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
