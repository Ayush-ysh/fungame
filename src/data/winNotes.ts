import type { GameId } from '../types';

/**
 * ─────────────────────────────────────────────────────────────
 *  WIN NOTES — edit every line freely.
 *  One note per level, shown on the Win Card after Devii clears it.
 * ─────────────────────────────────────────────────────────────
 */
export const winNotes: Record<GameId, string[]> = {
  rhythm: [
    'Level one, and you already found the beat faster than my heart did when I first saw you.',
    'You just pushed a robot off the stage in rhythm. Imagine what you do to me on a normal Tuesday.',
  ],
  prism: [
    'Clean angles, perfect aim — that is exactly how you got me: one shot, zero misses.',
    'Through a portal and straight into the target. Very on-brand for how you walked into my life.',
  ],
  tug: [
    'Not fooled for a second. You always could read me better than I read myself.',
    'Stroop Flip survived. The crown belongs on your side of the rope. And honestly, so do I.',
  ],
  signal: [
    'Signal received, loud and clear: you are my favourite frequency.',
    'Every secret phrase was really just one message on repeat: it is you. It was always you.',
  ],
};

/** Optional per-level win titles (falls back to a generic one). */
export const winTitles: Record<GameId, string[]> = {
  rhythm: ['On Beat, On Fire', 'Stage Conquered'],
  prism: ['First Facet Shattered', 'Wormlight Walker'],
  tug: ['Not Fooled', 'Crown Claimed'],
  signal: ['Signal Locked', 'Message Received'],
};

/** Playful Ayush Bot taunts shown when Devii loses a round. */
export const loseQuips: string[] = [
  'Ayush Bot: "Beep boop. Lucky round. Do not tell the real Ayush I gloated."',
  'Ayush Bot: "Statistically improbable. Emotionally unacceptable. Rematch?"',
  'Ayush Bot: "I win this one, but we both know you are still the main character."',
  'Ayush Bot: "My circuits are tingling. Is this what victory feels like? Strange."',
  'Ayush Bot: "One point to the machine. Press Replay before I start believing in myself."',
];
