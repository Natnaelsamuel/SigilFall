import { CONFIG } from '../config';
import { FORMS, FORM_ORDER, type FormId } from '../magic/forms';
import { SIGILS, type ElementId } from '../magic/sigils';

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export interface HudState {
  locked: boolean;
  dashCooldown: number;
  armed: ElementId | null;
  drawing: boolean;
  form: FormId;
  mana: number;
}

export class Hud {
  private readonly overlay: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly meter: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly armedCard: HTMLElement;
  private readonly armedName: HTMLElement;
  private readonly formBar: HTMLElement;
  private readonly formPills = new Map<FormId, HTMLElement>();
  private readonly manaMeter: HTMLElement;
  private readonly manaFill: HTMLElement;
  private readonly manaValue: HTMLElement;
  private lastArmed: ElementId | null = null;
  private lastForm: FormId | null = null;

  constructor() {
    this.overlay = requireElement('#overlay');
    this.hud = requireElement('#hud');
    this.meter = requireElement('.dash-meter');
    this.fill = requireElement('.dash-fill');
    this.armedCard = requireElement('.armed-card');
    this.armedName = requireElement('.armed-name');
    this.formBar = requireElement('.form-bar');
    this.manaMeter = requireElement('.mana-meter');
    this.manaFill = requireElement('.mana-fill');
    this.manaValue = requireElement('.mana-value');

    for (const formId of FORM_ORDER) {
      const pill = requireElement<HTMLElement>(`.form-pill[data-form="${formId}"]`);
      const name = pill.querySelector<HTMLElement>('.form-name');
      const cost = pill.querySelector<HTMLElement>('.form-cost');
      if (name) name.textContent = FORMS[formId].name;
      if (cost) cost.textContent = String(FORMS[formId].manaCost);
      this.formPills.set(formId, pill);
    }
  }

  update(state: HudState): void {
    this.overlay.classList.toggle('hidden', state.locked);
    this.hud.classList.toggle('hidden', !state.locked);
    this.hud.classList.toggle('slow-time', state.locked && state.drawing);

    const ready = state.dashCooldown <= 0;
    const ratio = ready ? 1 : 1 - state.dashCooldown / CONFIG.player.dashCooldown;
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(3)})`;
    this.meter.classList.toggle('ready', ready);
    this.meter.classList.toggle('cooling', !ready);

    const def = state.armed !== null ? SIGILS[state.armed] : null;
    this.armedName.textContent = def ? def.name : 'None';
    this.armedCard.classList.toggle('empty', def === null);
    this.armedCard.style.setProperty('--element-color', def ? def.cssColor : '#6f82a0');
    this.formBar.style.setProperty('--form-color', def ? def.cssColor : '#9fb6d6');

    if (state.armed !== this.lastArmed) {
      this.lastArmed = state.armed;
      if (state.armed !== null) {
        this.armedCard.classList.remove('pulse');
        void this.armedCard.offsetWidth;
        this.armedCard.classList.add('pulse');
      }
    }

    for (const [formId, pill] of this.formPills) {
      pill.classList.toggle('active', formId === state.form);
    }
    if (state.form !== this.lastForm) {
      this.lastForm = state.form;
      const pill = this.formPills.get(state.form);
      if (pill) {
        pill.classList.remove('pulse');
        void pill.offsetWidth;
        pill.classList.add('pulse');
      }
    }

    const manaRatio = Math.max(0, Math.min(1, state.mana / CONFIG.mana.max));
    this.manaFill.style.transform = `scaleX(${manaRatio.toFixed(3)})`;
    this.manaValue.textContent = String(Math.floor(state.mana));
    this.manaMeter.classList.toggle('low', state.mana < FORMS[state.form].manaCost);
  }
}
