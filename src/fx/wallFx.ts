import * as THREE from 'three';
import { CONFIG } from '../config';
import type { ElementId } from '../magic/sigils';
import { applyFade, collectFade, type FxVisual } from './fxUtils';
import { buildFireWall, buildFrostWall } from './wallBuildersA';
import { buildStoneWall, buildStormWall } from './wallBuildersB';
import type { WallAnimate } from './wallShared';

export function createWallVisual(element: ElementId): FxVisual {
  const group = new THREE.Group();
  let animate: WallAnimate;
  if (element === 'fire') animate = buildFireWall(group);
  else if (element === 'frost') animate = buildFrostWall(group);
  else if (element === 'storm') animate = buildStormWall(group);
  else animate = buildStoneWall(group);

  const fadeEntries = collectFade(group);
  const duration = CONFIG.spells.wall.duration;
  let time = 0;

  return {
    group,
    update: (dt: number, elapsed: number) => {
      time += Math.max(0, dt);
      const appear = Math.min(1, time / 0.12);
      const vanish = Math.min(1, Math.max(0, duration - time) / 0.55);
      animate(time, elapsed);
      applyFade(fadeEntries, appear * vanish);
    },
  };
}
