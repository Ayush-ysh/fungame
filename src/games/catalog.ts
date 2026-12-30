import type { GameId } from '../types';

export interface LevelBriefing {
  headline: string;
  steps: string[];
  tip: string;
}

export interface GameMeta {
  id: GameId;
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  levels: number;
  levelNames: string[];
  briefings: LevelBriefing[];
  accent: string;
  accentSoft: string;
  controls: string;
  objective: string;
}

export const GAME_CATALOG: Record<GameId, GameMeta> = {
  rhythm: {
    id: 'rhythm',
    title: 'Pulse-Lock Rhythm Duel',
    shortTitle: 'Pulse-Lock',
    subtitle: 'Beat-Sync Stage Knockout',
    description:
      'Tap falling notes in sync with the beat to drive Ayush Bot off the velvet stage.',
    levels: 2,
    levelNames: ['Velvet Warmup', 'Encore Knockout'],
    briefings: [
      {
        headline: 'Tap the glowing pads as notes cross the line.',
        steps: [
          'Tap the bottom lane pads (or press A S D F) when a note hits the horizontal bar.',
          'Hold your thumb down on long ribbon notes until the tail finishes.',
          'Push the top clash meter to 100% for an instant KO — or stay above 50% when the track ends.',
        ],
        tip: 'Use two thumbs on mobile for faster combos.',
      },
      {
        headline: 'Faster tempo, linked double-notes, stronger bot.',
        steps: [
          'Dotted lines connect double-notes — tap both lanes at the exact same moment!',
          'Chain 10, 20, and 30 hits in a row to boost your multiplier up to ×4.',
          'Every miss lets Ayush Bot shove the stage meter back, so stay calm and ride the beat.',
        ],
        tip: 'Hit Perfects in a row to build huge knockout momentum.',
      },
    ],
    accent: '#ff6f91',
    accentSoft: 'rgba(255, 111, 145, 0.18)',
    controls: 'Tap Pads · A S D F',
    objective: 'Knock out the bot or lead at song end',
  },
  prism: {
    id: 'prism',
    title: 'Prism Ricochet',
    shortTitle: 'Prism',
    subtitle: 'Laser Trick-Shot Arena',
    description:
      'Aim rose-gold lasers off angled mirrors, moving bumpers, and portals to shatter every crystal.',
    levels: 2,
    levelNames: ['First Facet', 'Wormlight'],
    briefings: [
      {
        headline: 'Bounce the laser to shatter all 3 crystals.',
        steps: [
          'Drag anywhere on the arena to aim — lifting your finger locks the sightline steady.',
          'Use the ◀ / ▶ buttons below if you want tiny precision adjustments.',
          'Tap FIRE LASER (or press Space) when your dotted beam lines up through a crystal.',
        ],
        tip: 'Beams pass right through crystals — line up 2+ in one shot for Par!',
      },
      {
        headline: 'Watch for the blue portal and moving bumper.',
        steps: [
          'Aim into either glowing blue portal to teleport your laser straight out its twin.',
          'Time your shot with the moving cyan bumper — it bounces your beam cleanly.',
          'Avoid the dashed dark-rose absorber bar, which stops the laser dead.',
        ],
        tip: 'Clear all 4 crystals in 3 shots or fewer to earn the Glass Virtuoso trophy.',
      },
    ],
    accent: '#e8b4a0',
    accentSoft: 'rgba(232, 180, 160, 0.18)',
    controls: 'Drag Aim + Fire · Arrows + Space',
    objective: 'Shatter all crystals before shots run out',
  },
  tug: {
    id: 'tug',
    title: 'Mind-Trick Tug-of-War',
    shortTitle: 'Mind-Trick',
    subtitle: 'Reflex Crown Duel',
    description:
      'Read real signals, ignore bluffs, survive rule flips, and mash Overdrive Surges to yank the crown home.',
    levels: 2,
    levelNames: ['Clean Reads', 'Stroop Flip'],
    briefings: [
      {
        headline: 'Tap on GOLD or ROSE — do NOT tap on ICE.',
        steps: [
          'Wait for a glowing ring to appear in the center.',
          'Tap quickly (or press Space) ONLY when it shows GOLD or ROSE to pull the crown left.',
          'If ICE appears, do nothing — resisting a bluff earns you a clean-read bonus pull!',
        ],
        tip: 'When the ring turns golden and says MASH!, tap as fast as you can!',
      },
      {
        headline: 'Obey the INK COLOR — and watch for the Rule Flip.',
        steps: [
          'The word might try to trick you (e.g. "ROSE" written in blue). Always follow the INK COLOR!',
          'Halfway through the round, the rule flips — after the alert, tap ONLY ICE.',
          'Survive two Overdrive Surges by rapid-tapping to yank the crown to your side.',
        ],
        tip: 'Win with zero fake-out bites to unlock the Mind Reader trophy.',
      },
    ],
    accent: '#d9a86c',
    accentSoft: 'rgba(217, 168, 108, 0.18)',
    controls: 'Tap Button / Ring · Space',
    objective: 'Pull the crown to your side',
  },
  signal: {
    id: 'signal',
    title: 'Signal Intercept',
    shortTitle: 'Signal',
    subtitle: 'Radar Lock & Cipher Sprint',
    description:
      'Track drifting frequencies on the radar dial, lock the sweet spot, and decode secret phrases first.',
    levels: 2,
    levelNames: ['Warm Carrier', 'Midnight Cipher'],
    briefings: [
      {
        headline: 'Step 1: Lock the radar. Step 2: Spell the phrase.',
        steps: [
          'Drag the radar dial (or hold ◀ / ▶) to line the white needle inside the moving pink arc.',
          'Keep it steady to hit 100% — or tap SNAP LOCK once it passes 65%.',
          'Once locked, tap the scrambled letter tiles in order to decode 2 short secret phrases!',
        ],
        tip: 'Stuck on a letter? Tap Ping Hint (costs 4 seconds).',
      },
      {
        headline: 'Faster drifting arc + a sneaky blue decoy blip.',
        steps: [
          'Ignore the blue ghost arc on the radar — only track and hold the pink target arc.',
          'Decode both longer phrases before the bot intercept bar reaches 100%.',
          'Finish with 15+ seconds left to earn the Night Operator trophy!',
        ],
        tip: 'On desktop you can type letters straight on your keyboard after the lock.',
      },
    ],
    accent: '#f7e7ce',
    accentSoft: 'rgba(247, 231, 206, 0.16)',
    controls: 'Drag Dial · Tap Tiles',
    objective: 'Decode every phrase before Ayush Bot',
  },
};

export const TOTAL_LEVELS = (Object.values(GAME_CATALOG) as GameMeta[]).reduce((s, g) => s + g.levels, 0);

export type TrophyIconKind = 'crown' | 'spark' | 'prism' | 'eye' | 'signal' | 'flame' | 'star' | 'heart';

export interface TrophyDef {
  id: string;
  title: string;
  description: string;
  icon: TrophyIconKind;
  accent: string;
}

export const TROPHIES: TrophyDef[] = [
  {
    id: 'first_win',
    title: 'First Spotlight',
    description: 'Clear your very first level in the Midnight Arcade.',
    icon: 'spark',
    accent: '#f7e7ce',
  },
  {
    id: 'knockout',
    title: 'Stage Knockout',
    description: 'Push Ayush Bot completely off the stage in Pulse-Lock.',
    icon: 'flame',
    accent: '#ff6f91',
  },
  {
    id: 'prism_par',
    title: 'Glass Virtuoso',
    description: 'Clear any Prism Ricochet level at or under Par shots.',
    icon: 'prism',
    accent: '#e8b4a0',
  },
  {
    id: 'mind_reader',
    title: 'Mind Reader',
    description: 'Win a Mind-Trick Tug-of-War level with zero fake-out bites.',
    icon: 'eye',
    accent: '#d9a86c',
  },
  {
    id: 'cipher_ace',
    title: 'Night Operator',
    description: 'Clear a Signal Intercept level with 15s+ on the clock.',
    icon: 'signal',
    accent: '#7fd1ff',
  },
  {
    id: 'combo_queen',
    title: 'Combo Queen',
    description: 'Reach a 25+ combo streak in any arcade level.',
    icon: 'star',
    accent: '#ffb38a',
  },
  {
    id: 'game_master',
    title: 'Cabinet Sweeper',
    description: 'Clear every level of any single arcade game.',
    icon: 'crown',
    accent: '#f7e7ce',
  },
  {
    id: 'arcade_sovereign',
    title: 'Midnight Sovereign',
    description: 'Clear all 8 levels and unlock the Grand Finale.',
    icon: 'heart',
    accent: '#ff6f91',
  },
];

export const TROPHY_MAP: Record<string, TrophyDef> = Object.fromEntries(TROPHIES.map((t) => [t.id, t]));
