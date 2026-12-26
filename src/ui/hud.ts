import { CONFIG } from '../config';
import type { CooldownMap } from '../magic/cooldowns';
import { SPELLS, type SpellDefinition } from '../magic/spells';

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
  slowScale: number;
  drawing: boolean;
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
  private readonly slots: SlotRefs[] = [];
  private statusTimer = 0;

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
    this.overlay.classList.toggle('hidden', state.started || state.locked || state.dead);
    this.hud.classList.toggle('hidden', !state.started || !state.locked || state.dead);

    const healthRatio = state.maxHealth > 0 ? state.health / state.maxHealth : 0;
    const clampedHealth = Math.max(0, Math.min(1, healthRatio));
    this.healthFill.style.transform = `scaleX(${clampedHealth.toFixed(3)})`;
    this.healthFill.classList.toggle('low', clampedHealth < 0.35);
    this.healthText.textContent = `${Math.max(0, Math.ceil(state.health))} / ${Math.ceil(state.maxHealth)}`;

    const waveSuffix =
      state.remaining > 0
        ? `${state.remaining} remaining`
        : state.wave >= state.totalWaves
          ? 'complete'
          : 'cleared';
    this.waveCounter.textContent = `Wave ${state.wave} / ${state.totalWaves} · ${waveSuffix}`;

    const ready = state.dashCooldown <= 0;
    const ratio = ready ? 1 : 1 - state.dashCooldown / state.dashMax;
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(3)})`;
    this.meter.classList.toggle('ready', ready);
    this.meter.classList.toggle('cooling', !ready);

    for (const slot of this.slots) {
      const remaining = state.cooldowns[slot.spell.key];
      const slotReady = remaining <= 0;
      const slotRatio = slotReady ? 1 : 1 - remaining / slot.spell.cooldown;
      slot.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, slotRatio)).toFixed(3)})`;
      slot.root.classList.toggle('cooling', !slotReady);
      slot.root.classList.toggle('ready', slotReady);
      slot.time.textContent = slotReady ? '' : `${remaining.toFixed(1)}s`;
    }

    const slowFactor = CONFIG.magic.slowFactor;
    const slowAmount = Math.max(0, Math.min(1, (1 - state.slowScale) / (1 - slowFactor)));
    this.slowVignette.style.opacity = slowAmount.toFixed(3);
    this.slowIndicator.classList.toggle('show', state.drawing || state.slowScale < 0.92);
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
