import { mulberry32 } from '../../lib/math';

export interface Note {
  id: number;
  lane: number; // 0..3
  time: number; // seconds from song start
  duration: number; // 0 for tap note, >0 for hold beat
  chordGroup?: number;
  hit: boolean;
  missed: boolean;
  holding: boolean;
  holdProgress: number; // 0..1
  holdCompleted: boolean;
}

export interface RhythmLevelConfig {
  level: number;
  name: string;
  bpm: number;
  bars: number;
  approachTime: number; // seconds notes take to travel from top to hit line
  chordChance: number;
  holdChance: number;
  eighthChance: number;
  botPressure: number; // meter pull/sec against player
  botScorePerNote: number;
  chordKey: number; // midi root offset
}

export const RHYTHM_LEVELS: RhythmLevelConfig[] = [
  {
    level: 1,
    name: 'Velvet Warmup',
    bpm: 104,
    bars: 10,
    approachTime: 1.75,
    chordChance: 0.1,
    holdChance: 0.16,
    eighthChance: 0.14,
    botPressure: 1.85,
    botScorePerNote: 245,
    chordKey: 57,
  },
  {
    level: 2,
    name: 'Encore Knockout',
    bpm: 118,
    bars: 12,
    approachTime: 1.5,
    chordChance: 0.26,
    holdChance: 0.22,
    eighthChance: 0.36,
    botPressure: 2.75,
    botScorePerNote: 300,
    chordKey: 60,
  },
];

export const LANE_KEYS = ['A', 'S', 'D', 'F'] as const;
export const LANE_COLORS = ['#ff6f91', '#f7e7ce', '#e8b4a0', '#d9a86c'] as const;

export interface GeneratedChart {
  config: RhythmLevelConfig;
  notes: Note[];
  duration: number;
  beatSec: number;
  progression: number[][];
}

export function generateChart(level: number): GeneratedChart {
  const config = RHYTHM_LEVELS[Math.min(RHYTHM_LEVELS.length - 1, Math.max(0, level - 1))];
  const rng = mulberry32(4207 + level * 997);
  const beatSec = 60 / config.bpm;
  const startLead = 2.0; // seconds before beat 0 hits the line
  const notes: Note[] = [];
  let nextId = 1;
  let chordId = 1;

  // Classic luxury synth progression (i - VI - III - VII)
  const r = config.chordKey;
  const progression = [
    [r, r + 3, r + 7],
    [r - 4, r, r + 3],
    [r + 3, r + 7, r + 10],
    [r - 2, r + 2, r + 5],
  ];

  let lastLane = -1;
  const pickLane = (avoid: number[] = []) => {
    const candidates = [0, 1, 2, 3].filter((l) => !avoid.includes(l));
    const preferred = candidates.filter((l) => l !== lastLane);
    const pool = preferred.length > 0 && rng() < 0.78 ? preferred : candidates;
    return pool[Math.floor(rng() * pool.length)];
  };

  for (let bar = 0; bar < config.bars; bar++) {
    const energy = bar < 2 ? 0.5 : bar > config.bars - 3 ? 1.15 : 1;
    for (let beat = 0; beat < 4; beat++) {
      const t = startLead + (bar * 4 + beat) * beatSec;

      // Guarantee playable density on strong beats, occasional rests on weak beats
      const spawn = beat === 0 || beat === 2 || rng() < 0.65 * energy;
      if (!spawn) continue;

      const isChord = bar >= 1 && (beat === 0 || beat === 2) && rng() < config.chordChance * energy;
      const isHold = !isChord && beat % 2 === 0 && rng() < config.holdChance;

      if (isChord) {
        const l1 = pickLane();
        const l2 = pickLane([l1]);
        const grp = chordId++;
        notes.push({
          id: nextId++,
          lane: l1,
          time: t,
          duration: 0,
          chordGroup: grp,
          hit: false,
          missed: false,
          holding: false,
          holdProgress: 0,
          holdCompleted: false,
        });
        notes.push({
          id: nextId++,
          lane: l2,
          time: t,
          duration: 0,
          chordGroup: grp,
          hit: false,
          missed: false,
          holding: false,
          holdProgress: 0,
          holdCompleted: false,
        });
        lastLane = l2;
      } else {
        const lane = pickLane();
        const duration = isHold ? beatSec * (rng() < 0.45 ? 1.5 : 1.0) : 0;
        notes.push({
          id: nextId++,
          lane,
          time: t,
          duration,
          hit: false,
          missed: false,
          holding: false,
          holdProgress: 0,
          holdCompleted: false,
        });
        lastLane = lane;

        // Add off-beat eighth notes at higher levels
        if (!isHold && bar >= 2 && rng() < config.eighthChance * energy) {
          const l8 = pickLane([lane]);
          notes.push({
            id: nextId++,
            lane: l8,
            time: t + beatSec * 0.5,
            duration: 0,
            hit: false,
            missed: false,
            holding: false,
            holdProgress: 0,
            holdCompleted: false,
          });
          lastLane = l8;
        }
      }
    }
  }

  notes.sort((a, b) => a.time - b.time || a.lane - b.lane);
  const lastEnd = notes.reduce((m, n) => Math.max(m, n.time + n.duration), startLead);
  return {
    config,
    notes,
    duration: lastEnd + 1.8,
    beatSec,
    progression,
  };
}
