import { GAME_ORDER, type GameId, type LevelResult } from '../types';
import { GAME_CATALOG, TOTAL_LEVELS } from '../games/catalog';

const LS_KEY = 'midnight-arcade:progress:v1';

export interface LevelRecord {
  cleared: boolean;
  bestScore: number;
  bestRivalScore: number;
  bestCombo: number;
  bestTimeMs: number;
  attempts: number;
  wins: number;
  losses: number;
}

export interface ProgressState {
  levels: Record<string, LevelRecord>;
  trophies: string[];
  demoUnlock: boolean;
  finaleSeen: boolean;
}

export interface OverallStats {
  deviiWins: number;
  botWins: number;
  totalScore: number;
  totalBotScore: number;
  clearedCount: number;
  totalLevels: number;
  bestCombo: number;
  totalTimeMs: number;
  perGameCleared: Record<GameId, number>;
}

const DEFAULT_STATE: ProgressState = {
  levels: {},
  trophies: [],
  demoUnlock: false,
  finaleSeen: false,
};

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { ...DEFAULT_STATE, levels: {}, trophies: [] };
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      trophies: Array.isArray(parsed.trophies) ? parsed.trophies : [],
      demoUnlock: Boolean(parsed.demoUnlock),
      finaleSeen: Boolean(parsed.finaleSeen),
    };
  } catch {
    return { ...DEFAULT_STATE, levels: {}, trophies: [] };
  }
}

function save(s: ProgressState) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {
    /* ignore storage quota/privacy failures */
  }
}

const keyOf = (gameId: GameId, level: number) => `${gameId}:${level}`;

class ProgressStore {
  private state: ProgressState = load();
  private listeners = new Set<() => void>();
  private version = 0;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  getVersion = () => this.version;

  getState = (): ProgressState => this.state;

  private emit() {
    this.version++;
    save(this.state);
    this.listeners.forEach((l) => l());
  }

  getLevel(gameId: GameId, level: number): LevelRecord | undefined {
    return this.state.levels[keyOf(gameId, level)];
  }

  isLevelUnlocked(gameId: GameId, level: number): boolean {
    if (this.state.demoUnlock) return true;
    if (level <= 1) return true;
    return Boolean(this.state.levels[keyOf(gameId, level - 1)]?.cleared);
  }

  getNextPlayableLevel(gameId: GameId): number {
    const max = GAME_CATALOG[gameId].levels;
    for (let i = 1; i <= max; i++) {
      if (!this.state.levels[keyOf(gameId, i)]?.cleared) return i;
    }
    return 1;
  }

  isGameCleared(gameId: GameId): boolean {
    const max = GAME_CATALOG[gameId].levels;
    for (let i = 1; i <= max; i++) {
      if (!this.state.levels[keyOf(gameId, i)]?.cleared) return false;
    }
    return true;
  }

  isFinaleUnlocked(): boolean {
    if (this.state.demoUnlock) return true;
    return GAME_ORDER.every((g) => this.isGameCleared(g));
  }

  getOverallStats(): OverallStats {
    let deviiWins = 0;
    let botWins = 0;
    let totalScore = 0;
    let totalBotScore = 0;
    let clearedCount = 0;
    let bestCombo = 0;
    let totalTimeMs = 0;
    const perGameCleared: Record<GameId, number> = { rhythm: 0, prism: 0, tug: 0, signal: 0 };

    for (const g of GAME_ORDER) {
      const max = GAME_CATALOG[g].levels;
      for (let i = 1; i <= max; i++) {
        const rec = this.state.levels[keyOf(g, i)];
        if (!rec) continue;
        deviiWins += rec.wins;
        botWins += rec.losses;
        totalScore += rec.bestScore;
        totalBotScore += rec.bestRivalScore;
        if (rec.bestCombo > bestCombo) bestCombo = rec.bestCombo;
        if (rec.cleared) {
          clearedCount++;
          perGameCleared[g]++;
          totalTimeMs += rec.bestTimeMs;
        }
      }
    }

    return {
      deviiWins,
      botWins,
      totalScore,
      totalBotScore,
      clearedCount,
      totalLevels: TOTAL_LEVELS,
      bestCombo,
      totalTimeMs,
      perGameCleared,
    };
  }

  recordResult(result: LevelResult): string[] {
    const k = keyOf(result.gameId, result.level);
    const prev = this.state.levels[k] ?? {
      cleared: false,
      bestScore: 0,
      bestRivalScore: 0,
      bestCombo: 0,
      bestTimeMs: 0,
      attempts: 0,
      wins: 0,
      losses: 0,
    };

    const next: LevelRecord = {
      cleared: prev.cleared || result.won,
      bestScore: Math.max(prev.bestScore, Math.round(result.score)),
      bestRivalScore:
        prev.bestRivalScore === 0
          ? Math.round(result.rivalScore)
          : result.won && !prev.cleared
            ? Math.round(result.rivalScore)
            : prev.bestRivalScore,
      bestCombo: Math.max(prev.bestCombo, result.combo),
      bestTimeMs:
        result.won && (prev.bestTimeMs === 0 || result.timeMs < prev.bestTimeMs)
          ? Math.round(result.timeMs)
          : prev.bestTimeMs,
      attempts: prev.attempts + 1,
      wins: prev.wins + (result.won ? 1 : 0),
      losses: prev.losses + (result.won ? 0 : 1),
    };

    this.state = {
      ...this.state,
      levels: { ...this.state.levels, [k]: next },
    };

    const earned = new Set(this.state.trophies);
    const newlyUnlocked: string[] = [];
    const grant = (id: string) => {
      if (!earned.has(id)) {
        earned.add(id);
        newlyUnlocked.push(id);
      }
    };

    if (result.won) {
      grant('first_win');
      if (result.flags.includes('knockout')) grant('knockout');
      if (result.flags.includes('underPar')) grant('prism_par');
      if (result.flags.includes('noFakeouts')) grant('mind_reader');
      if (result.flags.includes('fastDecode')) grant('cipher_ace');
      if (this.isGameCleared(result.gameId)) grant('game_master');
      if (GAME_ORDER.every((g) => this.isGameCleared(g))) grant('arcade_sovereign');
    }
    if (result.combo >= 25) grant('combo_queen');

    this.state = { ...this.state, trophies: Array.from(earned) };
    this.emit();
    return newlyUnlocked;
  }

  toggleDemoUnlock() {
    this.state = { ...this.state, demoUnlock: !this.state.demoUnlock };
    this.emit();
  }

  markFinaleSeen() {
    if (this.state.finaleSeen) return;
    this.state = { ...this.state, finaleSeen: true };
    this.emit();
  }

  resetProgress() {
    this.state = { levels: {}, trophies: [], demoUnlock: false, finaleSeen: false };
    this.emit();
  }
}

export const progress = new ProgressStore();
