export interface TugLevelConfig {
  level: number;
  name: string;
  durationSec: number;
  promptWindow: number; // initial seconds to respond
  minGap: number;
  maxGap: number;
  fakeoutChance: number;
  hitboxScale: number; // 1 = full ring, smaller = tighter ring
  ruleFlip: boolean; // swaps target rule mid-round
  stroop: boolean; // text word & ink color can conflict
  surgeTimes: number[]; // seconds into round when Overdrive Surge triggers
  botPullPerSec: number; // steady drift toward Ayush Bot (+1)
  rivalScoreTarget: number;
}

export const TUG_LEVELS: TugLevelConfig[] = [
  {
    level: 1,
    name: 'Clean Reads',
    durationSec: 24,
    promptWindow: 1.5,
    minGap: 0.65,
    maxGap: 1.0,
    fakeoutChance: 0.28,
    hitboxScale: 1.0,
    ruleFlip: false,
    stroop: false,
    surgeTimes: [12],
    botPullPerSec: 0.032,
    rivalScoreTarget: 1550,
  },
  {
    level: 2,
    name: 'Stroop Flip',
    durationSec: 28,
    promptWindow: 1.25,
    minGap: 0.52,
    maxGap: 0.88,
    fakeoutChance: 0.38,
    hitboxScale: 0.88,
    ruleFlip: true,
    stroop: true,
    surgeTimes: [9, 20],
    botPullPerSec: 0.048,
    rivalScoreTarget: 2350,
  },
];
