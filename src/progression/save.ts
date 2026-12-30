import { restoreProfile, type Profile } from './profile';

export const SAVE_KEY = 'sigilfall.progress';
const VERSION = 1;
type StorageApi = Pick<Storage, 'getItem' | 'setItem'>;

export class LocalProgress {
  private storage?: StorageApi;
  private current: Profile = { xp: 0, learned: [] };
  private warning = '';

  constructor(getStorage: () => StorageApi = () => window.localStorage) {
    try {
      const storage = getStorage();
      const raw = storage.getItem(SAVE_KEY);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (data?.version !== VERSION) {
          this.warning = 'Different save version · Session only';
          return;
        }
        this.current = restoreProfile(data.xp, data.learned);
      }
      this.storage = storage;
    } catch {
      this.warning = 'Save unavailable · Session only';
    }
  }

  get profile(): Profile { return this.current; }
  get status(): string { return this.warning || 'Autosave · This browser'; }

  update(next: Profile): void {
    if (next === this.current) return;
    this.current = next;
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify({ version: VERSION, ...next }));
    } catch {
      this.storage = undefined;
      this.warning = 'Save unavailable · Session only';
    }
  }
}
