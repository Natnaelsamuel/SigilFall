import type * as THREE from 'three';
import { createEnemy } from '../enemies/enemy';
import { createEnemyView } from '../enemies/enemyView';
import { loadHarvestmanAsset } from '../enemies/glbDummy';
import { SpellSystem } from '../magic/spellSystem';
import type { PlayerView } from '../player/view';
import type { PerfOverlay } from '../ui/perfOverlay';
import { warmup } from './warmup';
import { frameStats } from './frameStats';
import type { GraphicsSettings } from './graphicsSettings';
import type { PostFx } from './postFx';
import { createPlayerState } from './movement';

// A fixed camera, the real arena, 25 animated enemies and four overlapping
// spells. AI, player input and audio are excluded to keep the workload repeatable.
export async function benchmark(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera,
  graphics: GraphicsSettings, postFx: PostFx, playerView: PlayerView, perf: PerfOverlay,
  updateEnvironment: (time: number) => void,
): Promise<void> {
  document.getElementById('overlay')!.remove();
  const panel = document.createElement('div');
  panel.id = 'benchmark';
  panel.setAttribute('role', 'status');
  panel.textContent = 'Loading the sanctuary…';
  document.body.appendChild(panel);
  const initialSize = [window.innerWidth, window.innerHeight];
  try {
    await loadHarvestmanAsset();
  } catch {
    panel.textContent = 'Enemy model unavailable. Reload to retry.';
    return;
  }
  const enemies = Array.from({ length: 25 }, (_, i) => {
    const enemy = createEnemy(i % 5 === 0 ? 'brute' : i % 3 ? 'husk' : 'spitter',
      i + 1, (i % 5 - 2) * 2.35, -2 - Math.floor(i / 5) * 2.4);
    enemy.moving = true;
    enemy.maxHp = enemy.hp = 10000;
    return enemy;
  });
  const views = enemies.map(enemy => createEnemyView(enemy));
  for (const view of views) scene.add(view.group);
  const player = createPlayerState();
  player.z = 4;
  camera.position.set(0, 5.1, 10);
  camera.lookAt(0, 1, -4);
  const noop = () => {};
  const spells = new SpellSystem(scene, enemies, { combo: noop, status: noop, impact: noop, rumble: noop },
    renderer.getPixelRatio());
  spells.lights.update(graphics.quality);
  await warmup(renderer, camera, scene, spells.effects);
  const sequence = ['skybreak', 'singularity', 'timeFracture', 'starfall'] as const;
  const frames: number[] = [];
  let calls = 0, triangles = 0, previous = 0, time = 0, next = 0;
  renderer.info.autoReset = false;
  const frame = (now: number) => {
    if (document.hidden || innerWidth !== initialSize[0] || innerHeight !== initialSize[1]) {
      panel.textContent = 'Test interrupted. Reload and keep this window visible at a fixed size.';
      return;
    }
    const ms = previous ? now - previous : 0;
    previous = now;
    if (time >= 3 && ms > 0) frames.push(ms);
    const dt = Math.min(ms / 1000, 0.05);
    time += dt;
    if (time < 3) panel.textContent = 'Warming up · 25 enemies';
    else if (time < 12) panel.textContent = '25 enemies · 4 spells · ' + Math.ceil(12 - time) + ' s';
    else {
      const stats = frameStats(frames);
      panel.textContent = [
        graphics.quality.toUpperCase() + '  ·  ' + renderer.domElement.width + ' × ' + renderer.domElement.height,
        '25 enemies  ·  4 spells  ·  ' + stats.fps.toFixed(1) + ' FPS',
        '95th percentile ' + stats.p95.toFixed(1) + ' ms  ·  Worst ' + stats.worst.toFixed(1) + ' ms',
        stats.hitches + ' frames over 33.4 ms  ·  Peak ' + calls + ' draws  ·  ' + Math.round(triangles / 1000) + 'k triangles',
        'Reload to repeat',
      ].join('\n');
      panel.dataset.complete = 'true';
      renderer.info.autoReset = true;
      return;
    }
    if (next < sequence.length && time >= 4 + next * 0.55) {
      const key = sequence[next++];
      spells.cast(key, key === 'timeFracture' ? -4 : 2, -7, player);
      playerView.playCast(key);
    }
    spells.update(dt, time, player);
    spells.lights.update(graphics.quality);
    for (let i = 0; i < views.length; i++) views[i].update(enemies[i], dt, time, camera);
    playerView.sync(player, dt, time);
    updateEnvironment(time);
    renderer.info.reset();
    postFx.render(dt);
    if (time >= 3) {
      calls = Math.max(calls, renderer.info.render.calls);
      triangles = Math.max(triangles, renderer.info.render.triangles);
    }
    perf.update();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
