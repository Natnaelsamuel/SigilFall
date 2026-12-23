import type { ElementId } from '../magic/sigils';

export interface Palette {
  primary: number;
  pale: number;
  deep: number;
}

export const PALETTES: Record<ElementId, Palette> = {
  fire: { primary: 0xff6a12, pale: 0xffd88a, deep: 0xc22b05 },
  frost: { primary: 0x45dcff, pale: 0xd8fbff, deep: 0x1e6cff },
  storm: { primary: 0x9a5cff, pale: 0xead9ff, deep: 0x4a1bd6 },
  stone: { primary: 0xffa62e, pale: 0xffe0a3, deep: 0x8c4a12 },
};
