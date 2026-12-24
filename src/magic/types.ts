export type SigilId = 'triangle' | 'circle' | 'zigzag' | 'square' | 'v' | 'spiral';

export type SpellKey =
  | 'starfall'
  | 'singularity'
  | 'stormstep'
  | 'titanHand'
  | 'timeFracture'
  | 'skybreak';

export interface StrokePoint {
  x: number;
  y: number;
}

export interface RecognitionMatch {
  sigil: SigilId;
  spellKey: SpellKey;
  score: number;
}

export interface StrokeMatch extends RecognitionMatch {
  accepted: boolean;
}
