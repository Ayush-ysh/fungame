import { useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { progress } from '../../state/progress';
import { sfx } from '../../audio/sfx';
import { CrownIcon, PlayIcon } from '../common/Icons';
import { AudioControls } from '../hud/AudioControls';

export function TitleScreen({ onEnter }: { onEnter: () => void }) {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const stats = progress.getOverallStats();
  const hasProgress = stats.clearedCount > 0 || stats.deviiWins > 0 || stats.botWins > 0;

  return (
    <div className="relative z-10 flex h-full flex-col items-center justify-between px-6 py-8">
      <div className="flex w-full max-w-6xl items-center justify-between">
        <div className="font-mono text-[10px] tracking-[0.28em] text-rosegold/75 uppercase">
          Private Edition · 2 Player Rival Arcade
        </div>
        <AudioControls />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        {/* Crest */}
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-champagne/30 bg-gradient-to-br from-cherry/60 to-velvet/80 shadow-[0_0_60px_-8px_rgba(255,111,145,0.45)]"
        >
          <div className="animate-spin-slow pointer-events-none absolute -inset-2 rounded-full border border-dashed border-champagne/25" />
          <CrownIcon size={34} className="text-champagne" />
        </motion.div>

        <div className="mb-3 flex items-center gap-3">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-rosegold/70" />
          <span className="font-mono text-[11px] font-medium tracking-[0.36em] text-rosegold uppercase">
            Midnight Arcade
          </span>
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-rosegold/70" />
        </div>

        <h1 className="text-gilded font-display text-5xl leading-[0.95] font-semibold tracking-tight sm:text-7xl md:text-8xl">
          Devii <span className="italic font-medium">vs.</span> Ayush
        </h1>

        <p className="mt-5 max-w-md text-sm leading-relaxed text-champagne/68 sm:text-base">
          Four bespoke arcade duels. Eight crisp levels. One very confident robot standing between you and the
          finale.
        </p>

        <motion.button
          type="button"
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.97 }}
          onHoverStart={() => sfx.hover()}
          onClick={() => {
            sfx.unlock();
            sfx.coin();
            onEnter();
          }}
          className="btn-gold group mt-10 flex items-center gap-3 rounded-full px-9 py-4 text-sm tracking-[0.2em] uppercase transition"
        >
          <PlayIcon size={15} className="transition-transform group-hover:translate-x-0.5" />
          {hasProgress ? 'Continue Duel' : 'Enter the Arcade'}
        </motion.button>

        {hasProgress && (
          <div className="mt-5 font-mono text-[11px] tracking-[0.2em] text-champagne/55 uppercase">
            {stats.clearedCount} / {stats.totalLevels} Levels Cleared · {stats.deviiWins}W – {stats.botWins}L
          </div>
        )}
      </motion.div>

      <div className="flex items-center gap-3 font-mono text-[10px] tracking-[0.24em] text-champagne/40 uppercase">
        <span className="animate-blink inline-block h-1.5 w-1.5 rounded-full bg-blush" />
        Keyboard · Mouse · Touch Ready
      </div>
    </div>
  );
}
