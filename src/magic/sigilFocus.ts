import * as THREE from 'three';
import type { GameAudio } from '../audio/gameAudio';
import type { Input } from '../core/input';
import type { PlayerState } from '../core/movement';
import type { PlayerView } from '../player/view';
import type { Hud } from '../ui/hud';
import { StrokeCanvas } from '../ui/strokeCanvas';
import type { AimPoint } from './aim';
import { matchStroke, recognizeStroke } from './recognizer';
import { spellByKey, type SpellDefinition } from './spells';
import type { SpellSystem } from './spellSystem';
import { StrokeBuilder } from './stroke';

export class SigilFocus {
  private readonly stroke = new StrokeBuilder();
  private readonly canvas = new StrokeCanvas();
  private readonly marker = new THREE.Mesh(
    new THREE.RingGeometry(0.94, 1, 64),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  private active = false;
  private preview: SpellDefinition | null = null;
  private timer = 0;

  constructor(
    private readonly input: Input,
    private readonly audio: GameAudio,
    private readonly view: PlayerView,
    private readonly hud: Hud,
    scene: THREE.Scene,
  ) {
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    scene.add(this.marker);
  }

  cancel(): void {
    if (this.active) this.exit();
    this.canvas.clear();
  }

  private exit(): void {
    this.audio.engine.setFocus(false);
    this.audio.sfx.sigilStrokeHum(false);
    this.marker.visible = false;
    this.active = false;
  }

  update(dt: number, time: number, aim: AimPoint, player: PlayerState, spells: SpellSystem): void {
    const drawing = this.input.isDrawing();
    if ((drawing || this.input.hasStrokeSamples) && !this.active) {
      this.active = true;
      this.marker.visible = true;
      this.audio.engine.setFocus(true);
      this.audio.sfx.sigilSlowEnter();
      this.audio.sfx.sigilStrokeHum(true);
      this.stroke.start(window.innerWidth / 2, window.innerHeight / 2);
      this.timer = 0;
      this.preview = null;
    }
    // Preserve corners and the last samples received just before mouse-up.
    if (this.active) this.input.drainStroke((x, y) => this.stroke.addDelta(x, y));
    if (drawing) {
      this.marker.position.set(aim.x, 0.065, aim.z);
      this.timer -= dt;
      if (this.timer <= 0) {
        const match = matchStroke(this.stroke.points);
        this.preview = match?.accepted ? spellByKey(match.spellKey) : null;
        this.timer = 0.08;
      }
      const color = this.preview?.accent ?? '#9fe8ff';
      this.marker.material.color.set(color).multiplyScalar(2.4);
      this.marker.scale.setScalar(0.77 + 0.05 * Math.sin(time * 4));
      this.canvas.draw(this.stroke.points, color, this.preview?.name ?? '', time);
    } else if (this.active) {
      this.exit();
      this.audio.sfx.sigilSlowExit();
      const points = this.stroke.snapshot();
      const match = recognizeStroke(points);
      if (match) {
        const spell = spellByKey(match.spellKey);
        const cast = spells.castBySigil(match.sigil, aim.x, aim.z, player);
        if (cast) this.view.playCast(spell.key);
        this.canvas.end(points, spell.accent, cast);
      } else {
        this.audio.sfx.sigilFizzle();
        this.canvas.end(points, '#ff8a8a', false);
        this.hud.showStatus('FIZZLE');
      }
    }
    this.canvas.update(dt, time);
  }
}
