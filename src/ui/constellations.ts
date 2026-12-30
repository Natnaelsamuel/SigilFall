import { CONFIG } from '../config';
import { SPELLS } from '../magic/spells';
import { SIGIL_TEMPLATES } from '../magic/templates';
import type { SpellKey } from '../magic/types';
import { TALENTS, type Talent } from '../progression/profile';

interface Branch {
  combo: string;
  upgrades: Record<Talent, [name: string, effect: string]>;
}

const base = CONFIG.magic;
const tunings = CONFIG.progression.talents;

export const BRANCHES: Record<SpellKey, Branch> = {
  starfall: {
    combo: 'Drop a meteor into Singularity before it bursts to unleash Supernova.',
    upgrades: {
      power: ['Blazing Core', `Meteor damage rises from ${base.starfall.damage} to ${tunings.starfall.damage}, before combo bonuses.`],
      reach: ['Crater', `Expand the impact radius from ${base.starfall.radius} to ${tunings.starfall.radius} m.`],
      mastery: ['Falling Embers', `The crater erupts again after ${tunings.starfall.echoDelay} s for ${tunings.starfall.echoDamage} damage.`],
    },
  },
  singularity: {
    combo: 'Trap enemies in the vortex, then cast Titan Hand at once for Singular Slam.',
    upgrades: {
      power: ['Implosion', `Burst damage rises from ${base.singularity.damage} to ${tunings.singularity.damage}. Singular Slam doubles it.`],
      reach: ['Event Horizon', `Pull shots twice as fast and absorb them within ${tunings.singularity.shotAbsorbRadius} m of the core.`],
      mastery: ['Dying Sun', `Combining with Starfall boosts Supernova from ${base.combos.supernovaDamage} to ${tunings.singularity.supernovaDamage} damage.`],
    },
  },
  stormstep: {
    combo: 'Cast while enemies float in Skybreak to strike them all with Chain Tempest.',
    upgrades: {
      power: ['Overcharge', `Each lightning strike deals ${tunings.stormstep.damage} damage, up from ${base.stormstep.damage}.`],
      reach: ['Forked Path', `Strike up to ${tunings.stormstep.maxTargets} foes within ${tunings.stormstep.corridor} m of the dash line.`],
      mastery: ['Second Wind', 'Landing instantly refreshes your Space dash. Escape or dash back into the fight.'],
    },
  },
  titanHand: {
    combo: 'Grab the toughest enemy near a fresh Singularity to double its burst.',
    upgrades: {
      power: ['Crushing Grip', `Grab damage rises from ${base.titanHand.grabDamage} to ${tunings.titanHand.grabDamage}. Bypasses brute armor.`],
      reach: ['Fault Line', `Expand the slam radius from ${base.titanHand.slamRadius} to ${tunings.titanHand.slamRadius} m.`],
      mastery: ['Aftershock', `A second slam deals ${tunings.titanHand.aftershockDamage} damage after ${tunings.titanHand.aftershockDelay} s, including the grabbed foe in range.`],
    },
  },
  timeFracture: {
    combo: 'Aim Starfall inside the time field to suspend the meteor and triple its impact.',
    upgrades: {
      power: ['Borrowed Time', `Shatter returns ${tunings.timeFracture.storedMultiplier}× stored damage to frozen enemies, up from ${base.timeFracture.storedMultiplier}×.`],
      reach: ['Still Horizon', `Expand the freeze and Stasis Star radius to ${tunings.timeFracture.radius} m.`],
      mastery: ['Lost Seconds', `Shatter deals ${tunings.timeFracture.shatterDamage} extra damage to every frozen foe, even with no stored hits.`],
    },
  },
  skybreak: {
    combo: 'Lift a group into the air, then use Stormstep before they hit the ground.',
    upgrades: {
      power: ['Heavy Descent', `Slam damage rises from ${base.skybreak.damage} to ${tunings.skybreak.damage}.`],
      reach: ['Updraft', `Increase lift and slam radii by ${Math.round((tunings.skybreak.radiusScale - 1) * 100)}%.`],
      mastery: ['Thunderhead', `The initial lift strikes for ${tunings.skybreak.liftDamage} damage before the slam.`],
    },
  },
};

const icons: Record<Talent, string> = {
  power: 'M12 2 17 12 12 22 7 12Z M3 12H21M12 6V18',
  reach: 'M2 9 9 2M2 15 9 22M22 9 15 2M22 15 15 22 M12 7 17 12 12 17 7 12Z',
  mastery: 'M2 6 7 11 12 3 17 11 22 6 19 17H5ZM6 21H18',
};

function glyph(path: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" pathLength="100"/></svg>`;
}

// Trace exactly the shape and direction used by the in-game recognizer.
export function spellGlyph(key: SpellKey): string {
  const points = SIGIL_TEMPLATES.find(entry => entry.spellKey === key)!.raw;
  const y = key === 'starfall' ? 14.5 : 12;
  return glyph('M' + points.map(p => `${(12 + p.x * 10).toFixed(1)} ${(y + p.y * 10).toFixed(1)}`).join('L'));
}

export function starChart(): string {
  const lines: string[] = [];
  const buttons: string[] = [];
  const rings = [53, 64, 108, 186, 237, 252].map((r, i) =>
    `<circle r="${r}" stroke-dasharray="${i % 2 ? '1 5' : 'none'}"/>`).join('');
  for (const spell of SPELLS) {
    const angle = (spell.id - 1) * Math.PI / 3 - Math.PI / 2;
    const pos = (r: number, offset = 0) => {
      const x = 360 + (Math.cos(angle) * r - Math.sin(angle) * offset) * 1.15;
      const y = 300 + Math.sin(angle) * r + Math.cos(angle) * offset;
      return `left:${x / 7.2}%;top:${y / 6}%`;
    };
    const branch = BRANCHES[spell.key];
    const diagonal = Math.abs(Math.cos(angle)) > 0.5;
    const label = diagonal ? pos(292, 46 * Math.sign(Math.sin(angle) * Math.cos(angle))) : pos(287);
    const style = `--tone:${spell.accent}`;
    lines.push(`<g transform="rotate(${(spell.id - 1) * 60})" style="${style}" data-path="${spell.key}">
      <path class="trunk" d="M0 -40V-108"/>
      <path data-link="power" d="M0 -108 -51 -180"/>
      <path data-link="reach" d="M0 -108 51 -180"/>
      <path data-link="mastery" d="M-51 -180 0 -239 51 -180"/>
      <path class="guide" d="M0 -133V-218 M-32 -180H32"/>
      <path class="pointer" d="M-4 -180 0 -185 4 -180 0 -175Z"/>
    </g>`);
    buttons.push(`<button type="button" data-spell="${spell.key}" style="${style};${pos(108)}"
      class="star-node root" title="${spell.name} · ${spell.id}" aria-label="${spell.name}">${spellGlyph(spell.key)}</button>
      <button type="button" class="star-label" style="${style};${label}" data-spell="${spell.key}" tabindex="-1">${spell.name}</button>`);
    TALENTS.forEach((talent, i) => {
      const point = talent === 'mastery' ? pos(239) : pos(180, i === 0 ? -51 : 51);
      buttons.push(`<button type="button" class="star-node ${talent}" style="${style};${point}"
        data-spell="${spell.key}" data-talent="${talent}" title="${branch.upgrades[talent][0]}">
        ${glyph(icons[talent])}</button>`);
    });
  }
  return `<svg class="star-web" viewBox="0 0 720 600" fill="none" aria-hidden="true">
    <g transform="translate(360 300) scale(1.15 1)">
      <g class="orbit">${rings}</g>${lines.join('')}
    </g>
    <g transform="translate(360 300)" class="star-core">
      <circle r="42"/><circle r="37" stroke-dasharray="1 4"/>
      <path d="M0 -33 7 -7 32 0 7 7 0 33 -7 7 -32 0 -7 -7Z M0 -18 9 0 0 18 -9 0Z"/>
      <path d="M-20 -20 0 -9 20 -20 9 0 20 20 0 9 -20 20 -9 0Z"/>
      <circle r="4" fill="currentColor"/>
    </g>
    </svg>${buttons.join('')}`;
}
