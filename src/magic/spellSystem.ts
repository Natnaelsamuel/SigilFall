import { CONFIG } from '../config';
import { DummyField } from '../enemies/dummyField';
import { SpellFx, type ImpactPoint } from '../fx/spellFx';
import { DamageNumbers } from '../ui/damageNumbers';
import type { FormId } from './forms';
import type { LoadoutState } from './loadout';
import { SIGILS } from './sigils';
import {
  attemptCast,
  createBolt,
  createNova,
  createWall,
  novaHitsTarget,
  pointHitsTarget,
  pointInWall,
  regenMana,
  updateBolt,
  updateWall,
  type BoltProjectile,
  type WallBarrier,
} from './spells';

export interface CastOrigin {
  playerX: number;
  playerZ: number;
  aimX: number;
  aimZ: number;
}

export type CastFeedback = 'no-element' | 'no-mana' | null;

export interface CastOutcome {
  feedback: CastFeedback;
  form: FormId | null;
}

export class SpellSystem {
  private readonly bolts: BoltProjectile[] = [];
  private readonly walls: WallBarrier[] = [];
  private nextBoltId = 0;
  private nextWallId = 0;

  constructor(
    private readonly dummyField: DummyField,
    private readonly fx: SpellFx,
    private readonly numbers: DamageNumbers,
  ) {}

  cast(loadout: LoadoutState, origin: CastOrigin): CastOutcome {
    const attempt = attemptCast(loadout);
    if (!attempt.ok) return { feedback: attempt.reason, form: null };
    const element = attempt.element;
    if (element === null) return { feedback: 'no-element', form: null };
    const color = SIGILS[element].color;

    if (attempt.form === 'bolt') {
      const bolt = createBolt(
        this.nextBoltId++,
        element,
        origin.playerX,
        origin.playerZ,
        origin.aimX,
        origin.aimZ,
      );
      this.bolts.push(bolt);
      this.fx.addBolt(bolt);
    } else if (attempt.form === 'nova') {
      const nova = createNova(element, origin.playerX, origin.playerZ);
      this.fx.spawnNova(nova);
      for (const dummy of this.dummyField.dummies) {
        if (!dummy.alive || !novaHitsTarget(nova, dummy.x, dummy.z, dummy.radius)) continue;
        const dealt = this.dummyField.damage(dummy, nova.damage, nova.x, nova.z, color);
        this.numbers.spawn(dummy.x, 2.15, dummy.z, String(dealt), SIGILS[element].cssColor);
      }
    } else {
      if (this.walls.length >= CONFIG.spells.wall.maxActive) {
        const oldest = this.walls.shift();
        if (oldest) {
          oldest.alive = false;
          this.fx.removeWall(oldest.id);
        }
      }
      const wall = createWall(
        this.nextWallId++,
        element,
        origin.playerX,
        origin.playerZ,
        origin.aimX,
        origin.aimZ,
      );
      this.walls.push(wall);
      this.fx.addWall(wall);
    }
    return { feedback: null, form: attempt.form };
  }

  update(dt: number, loadout: LoadoutState): void {
    regenMana(loadout, dt);
    this.updateWalls(dt);
    this.updateBolts(dt);
  }

  private updateWalls(dt: number): void {
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const wall = this.walls[i];
      updateWall(wall, dt);
      if (!wall.alive) {
        this.fx.removeWall(wall.id);
        this.walls.splice(i, 1);
      }
    }
  }

  private updateBolts(dt: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      updateBolt(bolt, dt);
      let impact: ImpactPoint | null = null;

      if (bolt.alive) {
        for (const wall of this.walls) {
          if (pointInWall(wall, bolt.x, bolt.z, bolt.radius)) {
            impact = { x: bolt.x, y: bolt.y, z: bolt.z };
            break;
          }
        }
      }

      if (bolt.alive && impact === null) {
        for (const dummy of this.dummyField.dummies) {
          if (!dummy.alive) continue;
          if (!pointHitsTarget(bolt.x, bolt.z, bolt.radius, dummy.x, dummy.z, dummy.radius)) continue;
          const dealt = this.dummyField.damage(
            dummy,
            bolt.damage,
            bolt.x - bolt.dirX * 2,
            bolt.z - bolt.dirZ * 2,
            SIGILS[bolt.element].color,
          );
          this.numbers.spawn(dummy.x, 2.15, dummy.z, String(dealt), SIGILS[bolt.element].cssColor);
          impact = { x: bolt.x, y: bolt.y, z: bolt.z };
          break;
        }
      }

      if (impact !== null) {
        bolt.alive = false;
        this.fx.endBolt(bolt.id, impact);
      }
      if (!bolt.alive) {
        if (impact === null) this.fx.endBolt(bolt.id, null);
        this.bolts.splice(i, 1);
      }
    }
  }
}
