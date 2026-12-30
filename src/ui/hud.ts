import { CONFIG } from '../config';
import type { BossHudSnapshot } from '../enemies/hollowMagus';
import { cooldownRatio, type CooldownMap } from '../magic/cooldowns';
import { SPELLS, type SpellDefinition } from '../magic/spells';
import { progress, talentsFor, type Profile } from '../progression/profile';

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

interface SlotRefs {
  root: HTMLElement;
  fill: HTMLElement;
  time: HTMLElement;
  spell: SpellDefinition;
}

export interface HudState {
  locked: boolean;
  started: boolean;
  dead: boolean;
  health: number;
  maxHealth: number;
  wave: number;
  totalWaves: number;
  remaining: number;
  dashCooldown: number;
  dashMax: number;
  cooldowns: CooldownMap;
  cooldownTotals: CooldownMap;
  slowScale: number;
  drawing: boolean;
  aegisCooldown?: number;
  boss?: BossHudSnapshot;
}

export class Hud {
  private readonly overlay: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly meter: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly slowVignette: HTMLElement;
  private readonly slowIndicator: HTMLElement;
  private readonly comboBanner: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly healthFill: HTMLElement;
  private readonly healthText: HTMLElement;
  private readonly waveCounter: HTMLElement;
  private readonly waveBanner: HTMLElement;
  private readonly waveBannerTitle: HTMLElement;
  private readonly waveBannerSub: HTMLElement;
  private readonly hurtVignette: HTMLElement;
  private readonly bossHud: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly bossShieldStatus: HTMLElement;
  private readonly bossHpFill: HTMLElement;
  private readonly bossHpText: HTMLElement;
  private readonly aegisChip: HTMLElement;
  private readonly aegisLabel: HTMLElement;
  private readonly slots: SlotRefs[] = [];
  private statusTimer = 0;
  private lastHealthText = '';
  private lastWaveText = '';
  private lastAegisText = '';
  private lastBossName = '';
  private lastBossHpText = '';
  private lastBossShieldText = '';
  private lastSlotTimes = new Map<string, string>();

  constructor() {
    this.overlay = requireElement('#overlay');
    this.hud = requireElement('#hud');
    this.meter = requireElement('.dash-meter');
    this.fill = requireElement('.dash-fill');
    this.slowVignette = requireElement('#slow-vignette');
    this.slowIndicator = requireElement('#slow-indicator');
    this.comboBanner = requireElement('#combo-banner');
    this.statusEl = requireElement('#cast-status');
    this.healthFill = requireElement('#player-health-fill');
    this.healthText = requireElement('#player-health-text');
    this.waveCounter = requireElement('#wave-counter');
    this.waveBanner = requireElement('#wave-banner');
    this.waveBannerTitle = requireElement('#wave-banner-title');
    this.waveBannerSub = requireElement('#wave-banner-sub');
    this.hurtVignette = requireElement('#hurt-vignette');
    this.bossHud = requireElement('#boss-hud');
    this.bossName = requireElement('#boss-name');
    this.bossShieldStatus = requireElement('#boss-shield-status');
    this.bossHpFill = requireElement('#boss-hp-fill');
    this.bossHpText = requireElement('#boss-hp-text');
    this.aegisChip = requireElement('#aegis-chip');
    this.aegisLabel = requireElement('#aegis-label');
    const bar = requireElement('#spell-bar');
    for (const spell of SPELLS) {
      const root = document.createElement('div');
      root.className = 'spell-slot';
      root.style.setProperty('--accent', spell.accent);
      root.innerHTML =
        `<span class="spell-key">${spell.id}</span>` +
        `<span class="spell-name">${spell.name}</span>` +
        `<span class="spell-sigil">${spell.sigilName}</span>` +
        `<div class="spell-track"><div class="spell-fill"></div></div>` +
        `<span class="spell-time"></span>`;
      bar.appendChild(root);
      const fill = root.querySelector<HTMLElement>('.spell-fill');
      const time = root.querySelector<HTMLElement>('.spell-time');
      if (!fill || !time) throw new Error('Missing spell slot parts');
      this.slots.push({ root, fill, time, spell });
    }
  }

  update(state: HudState): void {
    const paused = state.started && !state.locked && !state.dead;
    this.overlay.classList.toggle('paused', paused);
    this.overlay.classList.toggle('hidden', state.locked || state.dead);
    this.overlay.inert = state.locked || state.dead;
    this.hud.classList.toggle('hidden', !state.started || !state.locked || state.dead);

    const healthRatio = state.maxHealth > 0 ? state.health / state.maxHealth : 0;
    const clampedHealth = Math.max(0, Math.min(1, healthRatio));
    this.healthFill.style.transform = `scaleX(${clampedHealth.toFixed(3)})`;
    this.healthFill.classList.toggle('low', clampedHealth < 0.35);
    const nextHealth = `${Math.max(0, Math.ceil(state.health))} / ${Math.ceil(state.maxHealth)}`;
    if (nextHealth !== this.lastHealthText) {
      this.lastHealthText = nextHealth;
      this.healthText.textContent = nextHealth;
    }

    const waveSuffix =
      state.remaining > 0
        ? `${state.remaining} remaining`
        : state.wave >= state.totalWaves
          ? 'complete'
          : 'cleared';
    const nextWave = `Wave ${state.wave} / ${state.totalWaves} · ${waveSuffix}`;
    if (nextWave !== this.lastWaveText) {
      this.lastWaveText = nextWave;
      this.waveCounter.textContent = nextWave;
    }

    const ready = state.dashCooldown <= 0;
    const ratio = ready ? 1 : 1 - state.dashCooldown / state.dashMax;
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(3)})`;
    this.meter.classList.toggle('ready', ready);
    this.meter.classList.toggle('cooling', !ready);

    for (const slot of this.slots) {
      const remaining = state.cooldowns[slot.spell.key];
      const slotReady = remaining <= 0;
      const slotRatio = cooldownRatio(state.cooldowns, slot.spell.key, state.cooldownTotals);
      slot.fill.style.transform = `scaleX(${slotRatio.toFixed(3)})`;
      slot.root.classList.toggle('cooling', !slotReady);
      slot.root.classList.toggle('ready', slotReady);
      const nextTime = slotReady ? '' : `${remaining.toFixed(1)}s`;
      if (this.lastSlotTimes.get(slot.spell.key) !== nextTime) {
        this.lastSlotTimes.set(slot.spell.key, nextTime);
        slot.time.textContent = nextTime;
      }
    }

    const slowFactor = CONFIG.magic.slowFactor;
    const slowAmount = Math.max(0, Math.min(1, (1 - state.slowScale) / (1 - slowFactor)));
    this.slowVignette.style.opacity = slowAmount.toFixed(3);
    this.slowIndicator.classList.toggle('show', state.drawing || state.slowScale < 0.92);

    const aegisCd = state.aegisCooldown ?? 0;
    const aegisReady = aegisCd <= 0;
    this.aegisChip.classList.toggle('ready', aegisReady);
    this.aegisChip.classList.toggle('cooling', !aegisReady);
    const nextAegis = aegisReady ? 'Aegis' : `${aegisCd.toFixed(1)}s`;
    if (nextAegis !== this.lastAegisText) {
      this.lastAegisText = nextAegis;
      this.aegisLabel.textContent = nextAegis;
    }

    const boss = state.boss;
    const showBoss = !!boss && boss.active && boss.alive;
    this.bossHud.classList.toggle('hidden', !showBoss);
    if (boss && showBoss) {
      this.bossHud.classList.toggle('phase2', boss.phase2);
      const nextBossName = boss.phase2 ? 'The Hollow Magus · Unbound' : 'The Hollow Magus';
      if (nextBossName !== this.lastBossName) {
        this.lastBossName = nextBossName;
        this.bossName.textContent = nextBossName;
      }
      const br = boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
      this.bossHpFill.style.transform = `scaleX(${br.toFixed(3)})`;
      const nextBossHp = `${Math.ceil(boss.hp)} / ${Math.ceil(boss.maxHp)}`;
      if (nextBossHp !== this.lastBossHpText) {
        this.lastBossHpText = nextBossHp;
        this.bossHpText.textContent = nextBossHp;
      }
      this.bossShieldStatus.classList.toggle('shielded', boss.shielded);
      this.bossShieldStatus.classList.toggle('vulnerable', !boss.shielded);
      const nextShield = boss.shielded
        ? 'Shielded · Break with Combo'
        : `Vulnerable · ${Math.max(0, boss.shieldTimer).toFixed(1)}s`;
      if (nextShield !== this.lastBossShieldText) {
        this.lastBossShieldText = nextShield;
        this.bossShieldStatus.textContent = nextShield;
      }
    }
  }

  updateProgress(profile: Profile, runXp: number, levelsGained = 0): void {
    const { level, earned, goal, fraction, points } = progress(profile);
    requireElement('#xp-level').textContent = `Lv ${level}`;
    requireElement('#xp-fill').style.transform = `scaleX(${fraction})`;
    requireElement('#xp-text').textContent = goal ? `${earned} / ${goal} XP` : 'Max level';
    requireElement('#xp-points').textContent = points ? `[T] Tree · ${points} ◆` : '[T] Tree';
    requireElement('#run-xp').textContent = `+${runXp} XP this run · Level ${level}`;
    document.querySelectorAll('.tree-badge').forEach(badge => {
      badge.textContent = points ? `${points} ◆` : `Lv ${level}`;
    });
    for (const { spell, root } of this.slots) {
      const rank = Object.values(talentsFor(profile, spell.key)).filter(Boolean).length;
      root.querySelector('.spell-key')!.textContent = `${spell.id}  ${'◆'.repeat(rank)}`;
    }
    if (levelsGained > 0) {
      const message = requireElement('#xp-announcement');
      message.textContent = `Level ${level} · +${levelsGained} ◆ · Press T`;
      message.classList.remove('show');
      void message.offsetWidth;
      message.classList.add('show');
    }
  }

  showCombo(name: string): void {
    this.comboBanner.textContent = name;
    this.comboBanner.classList.remove('show');
    void this.comboBanner.offsetWidth;
    this.comboBanner.classList.add('show');
  }

  showWaveBanner(title: string, subtitle = ''): void {
    this.waveBannerTitle.textContent = title;
    this.waveBannerSub.textContent = subtitle;
    this.waveBanner.classList.remove('show');
    void this.waveBanner.offsetWidth;
    this.waveBanner.classList.add('show');
  }

  flashHurt(): void {
    this.hurtVignette.classList.remove('show');
    void this.hurtVignette.offsetWidth;
    this.hurtVignette.classList.add('show');
  }

  showStatus(text: string): void {
    this.statusEl.textContent = text;
    this.statusEl.classList.add('show');
    window.clearTimeout(this.statusTimer);
    this.statusTimer = window.setTimeout(() => this.statusEl.classList.remove('show'), 1100);
  }
}
