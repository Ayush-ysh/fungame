import { useState, useSyncExternalStore } from 'react';
import type { GameId } from '../../types';
import { progress } from '../../state/progress';
import { TROPHIES } from '../../games/catalog';
import { sfx } from '../../audio/sfx';
import { CrownIcon, SettingsIcon, TrophyIcon } from '../common/Icons';
import { AudioControls } from '../hud/AudioControls';
import { ScoreboardPill } from '../hud/ScoreboardPill';
import { TrophyDrawer } from '../hud/TrophyDrawer';
import { SettingsModal } from '../hud/SettingsModal';
import { CoverflowCarousel } from './CoverflowCarousel';

interface ArcadeHubProps {
  onTitle: () => void;
  onPlay: (gameId: GameId, level: number) => void;
  onOpenFinale: () => void;
  lastIndex: number;
  onIndexChange: (i: number) => void;
}

export function ArcadeHub({ onTitle, onPlay, onOpenFinale, lastIndex, onIndexChange }: ArcadeHubProps) {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const trophyCount = progress.getState().trophies.length;
  const demoOn = progress.getState().demoUnlock;

  return (
    <div className="relative z-10 flex h-full flex-col">
      {/* Top Bar */}
      <header className="flex w-full items-center justify-between gap-2 px-3 pt-3 sm:px-6 sm:pt-4">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onTitle();
          }}
          className="glass flex items-center gap-2 rounded-full px-3 py-1.5 text-left transition hover:border-champagne/35"
        >
          <CrownIcon size={16} className="text-champagne" />
          <span className="hidden font-display text-lg leading-none font-semibold text-champagne sm:inline">
            Midnight Arcade
          </span>
        </button>

        <ScoreboardPill />

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setDrawerOpen(true);
            }}
            aria-label="Open trophy case"
            className="glass flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-champagne/90 transition hover:border-champagne/35"
          >
            <TrophyIcon size={15} className="text-gilt" />
            <span className="font-mono text-[11px]">
              {trophyCount}/{TROPHIES.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setSettingsOpen(true);
            }}
            aria-label="Open settings"
            className="glass flex h-9 w-9 items-center justify-center rounded-full text-champagne/80 transition hover:border-champagne/35 hover:text-champagne"
          >
            <SettingsIcon size={16} />
          </button>
          <AudioControls compact />
        </div>
      </header>

      {demoOn && (
        <div className="mx-auto mt-2 rounded-full border border-gilt/40 bg-gilt/12 px-3 py-0.5 font-mono text-[10px] tracking-[0.2em] text-champagne uppercase">
          Demo Unlock Active
        </div>
      )}

      {/* Spotlight Carousel */}
      <CoverflowCarousel
        onPlay={onPlay}
        onOpenFinale={onOpenFinale}
        initialIndex={lastIndex}
        onIndexChange={onIndexChange}
      />

      {/* Footer Hint */}
      <footer className="pb-3 text-center font-mono text-[10px] tracking-[0.22em] text-champagne/35 uppercase sm:pb-4">
        Swipe to Browse · Tap Play to Begin
      </footer>

      <TrophyDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
