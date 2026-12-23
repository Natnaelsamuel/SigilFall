import * as THREE from 'three';
import type { ElementId } from '../magic/sigils';
import { buildFireBolt, buildFrostBolt, buildStoneBolt, buildStormBolt } from './boltBuilders';
import type { FxVisual } from './fxUtils';

export function createBoltVisual(element: ElementId): FxVisual {
  const group = new THREE.Group();
  let animate: (elapsed: number) => void;
  if (element === 'fire') animate = buildFireBolt(group);
  else if (element === 'frost') animate = buildFrostBolt(group);
  else if (element === 'storm') animate = buildStormBolt(group);
  else animate = buildStoneBolt(group);

  return {
    group,
    update: (_dt: number, elapsed: number) => animate(elapsed),
  };
}
