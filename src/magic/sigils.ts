export type ElementId = 'fire' | 'frost' | 'storm' | 'stone';

export interface Point {
  x: number;
  y: number;
}

export interface SigilDefinition {
  id: ElementId;
  name: string;
  status: string;
  color: number;
  cssColor: string;
  closed: boolean;
  symmetryDeg: number;
  points: readonly Point[];
}

const triangle: Point[] = [
  { x: 0, y: -0.5 },
  { x: -0.46, y: 0.36 },
  { x: 0.46, y: 0.36 },
  { x: 0, y: -0.5 },
];

const circle: Point[] = Array.from({ length: 25 }, (_, i) => {
  const angle = -Math.PI / 2 + (i / 24) * Math.PI * 2;
  return { x: Math.cos(angle) * 0.5, y: Math.sin(angle) * 0.5 };
});

const zigzag: Point[] = [
  { x: -0.38, y: -0.5 },
  { x: 0.38, y: -0.25 },
  { x: -0.38, y: 0 },
  { x: 0.38, y: 0.25 },
  { x: -0.38, y: 0.5 },
];

const square: Point[] = [
  { x: -0.45, y: -0.45 },
  { x: 0.45, y: -0.45 },
  { x: 0.45, y: 0.45 },
  { x: -0.45, y: 0.45 },
  { x: -0.45, y: -0.45 },
];

export const SIGIL_ORDER: readonly ElementId[] = ['fire', 'frost', 'storm', 'stone'];

export const SIGILS: Record<ElementId, SigilDefinition> = {
  fire: {
    id: 'fire',
    name: 'Fire',
    status: 'Burning',
    color: 0xff7b1f,
    cssColor: '#ff8a3d',
    closed: true,
    symmetryDeg: 120,
    points: triangle,
  },
  frost: {
    id: 'frost',
    name: 'Frost',
    status: 'Chilled',
    color: 0x56e6ff,
    cssColor: '#6ee9ff',
    closed: true,
    symmetryDeg: 0,
    points: circle,
  },
  storm: {
    id: 'storm',
    name: 'Storm',
    status: 'Charged',
    color: 0xa06bff,
    cssColor: '#b388ff',
    closed: false,
    symmetryDeg: 360,
    points: zigzag,
  },
  stone: {
    id: 'stone',
    name: 'Stone',
    status: 'Stagger',
    color: 0xffb347,
    cssColor: '#ffbe5c',
    closed: true,
    symmetryDeg: 90,
    points: square,
  },
};
