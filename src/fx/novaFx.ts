import * as THREE from 'three';
import { CONFIG } from '../config';
import type { ElementId } from '../magic/sigils';
import { applyFade, collectFade, type FxVisual } from './fxUtils';
import { buildFireNova, buildFrostNova } from './novaBuildersA';
import { buildStoneNova, buildStormNova } from './novaBuildersB';
import type { NovaAnimate } from './novaShared';

export function createNovaVisual(element: ElementId): FxVisual {
  const group = new THREE.Group();
  let animate: NovaAnimate;
  if (element === 'fire') animate = buildFireNova(group);
  else if (element === 'frost') animate = buildFrostNova(group);
  else if (element === 'storm') animate = buildStormNova(group);
  else animate = buildStoneNova(group);

  const fadeEntries = collectFade(group);
  const duration = CONFIG.spells.nova.visualDuration;
  let time = 0;

  return {
    group,
    update: (dt: number, elapsed: number) => {
      time += Math.max(0, dt);
      const progress = Math.min(1, time / duration);
      const fade = Math.min(1, progress * 10) * Math.min(1, (1 - progress) * 2.4);
      animate(progress, elapsed);
      applyFade(fadeEntries, fade);
    },
  };
}
