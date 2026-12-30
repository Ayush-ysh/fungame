/**
 * ─────────────────────────────────────────────────────────────
 *  MEDIA MANIFEST
 * ─────────────────────────────────────────────────────────────
 *  Drop files into /public/assets/... using the paths below and they
 *  appear automatically. Anything missing silently falls back to the
 *  built-in Canvas/SVG artwork, so nothing ever looks broken.
 *
 *  Change `kind` to 'image' | 'gif' | 'video' to match your file.
 *  Set any entry to `null` to always use the generated fallback art.
 */
import type { GameId } from '../types';

export type MediaKind = 'image' | 'gif' | 'video';

export interface MediaItem {
  kind: MediaKind;
  src: string;
  alt?: string;
  /** Optional poster frame for videos. */
  poster?: string;
}

const A = (p: string) => `${import.meta.env.BASE_URL}assets/${p}`;

const img = (p: string, alt = ''): MediaItem => ({ kind: 'image', src: A(p), alt });

const winPool: MediaItem[] = [
  img('photos/devii-1.jpg', 'Devii'),
  img('photos/us-day.jpg', 'Devii & Ayush'),
  img('photos/devii-2.jpg', 'Devii'),
  img('photos/us-night.jpg', 'Devii & Ayush'),
];

/** Win-card slots across all 8 levels, featuring all uploaded photos twice. */
const winCards: Record<GameId, (MediaItem | null)[]> = {
  rhythm: [winPool[0], winPool[1]],
  prism: [winPool[2], winPool[3]],
  tug: [winPool[1], winPool[0]],
  signal: [winPool[3], winPool[2]],
};

export const media = {
  portraits: {
    devii: img('photos/devii.jpg', 'Devii') as MediaItem | null,
    ayush: img('photos/ayush.jpg', 'Ayush') as MediaItem | null,
  },

  /** Keep bespoke SVG cover artwork on the hub carousel cards. */
  covers: {
    rhythm: null,
    prism: null,
    tug: null,
    signal: null,
  } as Record<GameId, MediaItem | null>,

  winCards,

  finale: {
    /** Fallback still shown if reelPhotos is empty. */
    reel: img('photos/devii-2.jpg', 'Devii') as MediaItem | null,
    /** Animated Ken Burns photo reel in the Champion Summary. */
    reelPhotos: [
      img('photos/us-day.jpg', 'Devii & Ayush'),
      img('photos/devii-2.jpg', 'Devii'),
      img('photos/us-night.jpg', 'Devii & Ayush'),
      img('photos/devii-1.jpg', 'Devii'),
    ] as MediaItem[],
    /** Photo pinned to the top of the wax-sealed letter. */
    letterPhoto: img('photos/us-day.jpg', 'Devii & Ayush') as MediaItem | null,
  },

  /** Optional looping background tracks (mp3/ogg/m4a). */
  music: {
    hub: A('audio/hub-theme.mp3') as string | null,
    finale: A('audio/finale-theme.mp3') as string | null,
  },
};
