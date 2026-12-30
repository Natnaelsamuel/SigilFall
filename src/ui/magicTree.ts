import { CONFIG } from '../config';
import { SPELLS, spellByKey } from '../magic/spells';
import type { SpellKey } from '../magic/types';
import { learn, progress, TALENTS, talentState, type Profile, type Talent } from '../progression/profile';
import type { LocalProgress } from '../progression/save';
import { BRANCHES, spellGlyph, starChart } from './constellations';
import './magicTree.css';

interface TreeContext {
  spell?: SpellKey;
  betweenRuns: boolean;
  cooldownBonus: number;
  resume?: () => void;
}

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

export class MagicTree {
  private readonly dialog = el<HTMLDialogElement>('magic-tree');
  private readonly learnButton = el<HTMLButtonElement>('learn-talent');
  private readonly refund = el<HTMLButtonElement>('refund');
  private selected: SpellKey = 'starfall';
  private talent: Talent = 'power';
  private confirming = false;
  private context!: TreeContext;

  constructor(private save: LocalProgress, private changed: (profile: Profile) => void, open: (key: SpellKey) => void) {
    const menu = document.querySelector('.menu-sigils')!;
    for (const spell of SPELLS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sigil-chip';
      button.style.setProperty('--chip', spell.accent);
      button.title = `View ${spell.name} upgrades`;
      button.innerHTML = `${spellGlyph(spell.key)}<span class="sigil-name">${spell.name}</span><span class="sigil-key">${spell.id}</span>`;
      button.addEventListener('click', () => open(spell.key));
      menu.appendChild(button);
    }
    el('star-chart').innerHTML = starChart();
    el('tree-options').innerHTML = TALENTS.map(talent =>
      `<button type="button" class="tree-option" data-talent="${talent}">
        <strong></strong><small></small><span></span>
      </button>`).join('');
    this.dialog.querySelectorAll<HTMLButtonElement>('[data-spell], .tree-option').forEach(button => {
      button.addEventListener('click', () => {
        const spell = button.dataset.spell as SpellKey | undefined;
        this.select(spell ?? this.selected, button.dataset.talent as Talent | undefined);
      });
    });
    this.dialog.addEventListener('keydown', event => {
      const spell = SPELLS.find(s => event.code === 'Digit' + s.id);
      if (!spell || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      this.select(spell.key);
    });
    el('tree-close').addEventListener('click', () => this.close());
    this.dialog.addEventListener('cancel', event => {
      event.preventDefault();
      this.dialog.close();
    });
    this.learnButton.addEventListener('click', () => {
      const next = learn(this.save.profile, this.selected, this.talent);
      if (next === this.save.profile) return;
      this.commit(next);
    });
    this.refund.addEventListener('click', () => {
      if (!this.context.betweenRuns || !this.save.profile.learned.length) return;
      if (this.confirming) this.commit({ xp: this.save.profile.xp, learned: [] });
      else {
        this.confirming = true;
        this.render();
      }
    });
  }

  get open(): boolean { return this.dialog.open; }

  show(context: TreeContext): void {
    this.context = context;
    el('tree-close').textContent = context.resume ? 'Resume  [T]' : 'Back  [T]';
    this.select(context.spell ?? this.selected);
    this.dialog.showModal();
    this.dialog.scrollTop = 0;
  }

  close(): void {
    this.dialog.close();
    this.context.resume?.();
  }

  private commit(next: Profile): void {
    this.save.update(next);
    this.changed(next);
    this.confirming = false;
    this.render();
  }

  private select(spell: SpellKey, talent?: Talent): void {
    this.selected = spell;
    this.confirming = false;
    this.talent = talent ?? TALENTS.find(t => talentState(this.save.profile, spell, t) !== 'learned') ?? 'mastery';
    this.render();
  }

  private render(): void {
    const profile = this.save.profile;
    const { level, earned, goal, points, fraction } = progress(profile);
    el('tree-level').textContent = `Level ${level}`;
    el('tree-xp').textContent = goal ? `${earned} / ${goal} XP` : 'Max level';
    el('tree-fill').style.transform = `scaleX(${fraction})`;
    el('tree-points').textContent = `◆  ${points} ${points === 1 ? 'point' : 'points'}`;
    el('save-status').textContent = this.save.status;
    const { cooldownBonus, betweenRuns } = this.context;
    el('wave-boon').textContent = cooldownBonus
      ? `This run · Cooldowns −${cooldownBonus}%`
      : `Each wave cleared cuts cooldowns by ${CONFIG.progression.cooldownPercentPerWave}% for this run.`;
    this.refund.disabled = !betweenRuns || !profile.learned.length;
    this.refund.textContent = !betweenRuns ? 'Refund between runs' : this.confirming ? 'Confirm refund · Keep XP' : 'Refund all points';

    for (const node of this.dialog.querySelectorAll<HTMLElement>('[data-spell]')) {
      const key = node.dataset.spell as SpellKey;
      const talent = node.dataset.talent as Talent | undefined;
      const state = talent ? talentState(profile, key, talent) : 'learned';
      node.dataset.state = state;
      const selected = key === this.selected && (!talent || talent === this.talent);
      node.setAttribute('aria-pressed', String(selected));
      if (talent) {
        const name = BRANCHES[key].upgrades[talent][0];
        node.setAttribute('aria-label', `${spellByKey(key).name} · ${name} · ${state}`);
      }
    }
    this.dialog.querySelectorAll<SVGGElement>('[data-path]').forEach(group => {
      const key = group.dataset.path as SpellKey;
      group.classList.toggle('selected', key === this.selected);
      group.querySelectorAll<SVGPathElement>('[data-link]').forEach(line => {
        line.dataset.state = talentState(profile, key, line.dataset.link as Talent);
      });
    });

    const spell = spellByKey(this.selected);
    const branch = BRANCHES[spell.key];
    el('branch').style.setProperty('--tone', spell.accent);
    el('branch-name').textContent = spell.name;
    el('tree-glyph').innerHTML = spellGlyph(spell.key);
    const seconds = spell.cooldown * (1 - cooldownBonus / 100);
    el('tree-sigil').textContent = `[${spell.id}]  ${spell.sigilName} · ${Number(seconds.toFixed(2))} s`;
    el('tree-combo').textContent = branch.combo;

    const labels = { learned: '✓ Learned', locked: 'Locked', available: '1 ◆', unfunded: '1 ◆' };
    this.dialog.querySelectorAll<HTMLButtonElement>('.tree-option').forEach(option => {
      const talent = option.dataset.talent as Talent;
      const [name, effect] = branch.upgrades[talent];
      const state = talentState(profile, this.selected, talent);
      option.dataset.state = state;
      option.setAttribute('aria-pressed', String(this.talent === talent));
      option.querySelector('strong')!.textContent = name;
      option.querySelector('small')!.textContent = labels[state];
      option.querySelector('span')!.textContent = effect;
    });

    const state = talentState(profile, spell.key, this.talent);
    this.learnButton.disabled = state !== 'available';
    this.learnButton.textContent = {
      learned: '✓ Learned', locked: 'Mastery locked', available: 'Learn  ·  1 point', unfunded: 'Need 1 point',
    }[state];
    el('tree-hint').textContent = {
      learned: 'Active on your next cast and in future runs.',
      locked: `Learn ${branch.upgrades.power[0]} and ${branch.upgrades.reach[0]} first.`,
      available: 'Learn both upgrades to unlock mastery.',
      unfunded: 'Defeat enemies and clear waves to level up.',
    }[state];
    if (state === 'available' && this.talent === 'mastery') el('tree-hint').textContent = 'Both upgrades learned. Mastery is ready.';
  }
}
