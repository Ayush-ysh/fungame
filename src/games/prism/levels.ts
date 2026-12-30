export interface Vec2 {
  x: number;
  y: number;
}

export interface MirrorSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind?: 'mirror' | 'absorber';
}

export interface MovingBumper {
  cx: number;
  cy: number;
  length: number;
  angle: number; // radians
  ax: number; // oscillation offset x
  ay: number; // oscillation offset y
  speed: number; // radians/sec
  phase: number;
}

export interface PortalPair {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  color: string;
}

export interface Crystal {
  id: number;
  x: number;
  y: number;
  r: number;
  color: string;
}

export interface PrismLevel {
  level: number;
  name: string;
  emitter: Vec2;
  parShots: number;
  maxShots: number;
  parTimeSec: number;
  rivalScore: number;
  mirrors: MirrorSeg[];
  bumpers: MovingBumper[];
  portals: PortalPair[];
  crystals: Crystal[];
}

// Normalized arena coordinates: 1000 x 600
export const ARENA_W = 1000;
export const ARENA_H = 600;

export const PRISM_LEVELS: PrismLevel[] = [
  {
    level: 1,
    name: 'First Facet',
    emitter: { x: 110, y: 490 },
    parShots: 2,
    maxShots: 6,
    parTimeSec: 25,
    rivalScore: 1750,
    mirrors: [
      { x1: 280, y1: 110, x2: 520, y2: 110 },
      { x1: 860, y1: 140, x2: 860, y2: 390 },
      { x1: 420, y1: 520, x2: 720, y2: 520 },
    ],
    bumpers: [],
    portals: [],
    crystals: [
      { id: 1, x: 560, y: 230, r: 24, color: '#ff6f91' },
      { id: 2, x: 760, y: 290, r: 24, color: '#f7e7ce' },
      { id: 3, x: 590, y: 430, r: 24, color: '#e8b4a0' },
    ],
  },
  {
    level: 2,
    name: 'Wormlight',
    emitter: { x: 105, y: 500 },
    parShots: 3,
    maxShots: 7,
    parTimeSec: 36,
    rivalScore: 2650,
    mirrors: [
      { x1: 210, y1: 90, x2: 430, y2: 90 },
      { x1: 540, y1: 520, x2: 860, y2: 520 },
      { x1: 900, y1: 95, x2: 900, y2: 340 },
      { x1: 460, y1: 210, x2: 520, y2: 410, kind: 'absorber' },
    ],
    bumpers: [
      { cx: 700, cy: 250, length: 84, angle: -0.45, ax: 55, ay: 0, speed: 1.65, phase: 1.1 },
    ],
    portals: [
      { ax: 330, ay: 260, bx: 700, by: 120, radius: 28, color: '#7fd1ff' },
    ],
    crystals: [
      { id: 1, x: 240, y: 200, r: 23, color: '#ff6f91' },
      { id: 2, x: 810, y: 190, r: 23, color: '#f7e7ce' },
      { id: 3, x: 770, y: 430, r: 23, color: '#e8b4a0' },
      { id: 4, x: 610, y: 360, r: 23, color: '#ff6f91' },
    ],
  },
];
