export type GameId = 'rhythm' | 'prism' | 'tug' | 'signal';

export const GAME_ORDER: GameId[] = ['rhythm', 'prism', 'tug', 'signal'];

export interface StatLine {
  label: string;
  value: string;
}

/** Everything a game reports when a level ends. */
export interface LevelResult {
  gameId: GameId;
  level: number;
  won: boolean;
  score: number;
  rivalScore: number;
  combo: number;
  timeMs: number;
  /** Human-readable margin vs. Ayush Bot, e.g. "+1,240 pts" or "4.2s faster". */
  margin: string;
  stats: StatLine[];
  /** Achievement triggers, e.g. 'knockout', 'underPar', 'noFakeouts', 'flawless'. */
  flags: string[];
}

/** Juice hooks the GameShell gives every game. */
export interface ShellFx {
  shake(intensity?: number): void;
  flash(color?: string): void;
}

export interface GameProps {
  level: number;
  onFinish: (result: LevelResult) => void;
  fx: ShellFx;
}
