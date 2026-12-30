import { useState, useRef, useEffect, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { GAME_ORDER, type GameId } from '../../types';
import { GAME_CATALOG } from '../../games/catalog';
import { progress } from '../../state/progress';
import { media } from '../../config/media';
import { sfx } from '../../audio/sfx';
import { fmtInt } from '../../lib/math';
import { MediaFrame } from '../common/MediaFrame';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CrownIcon,
  GameEmblem,
  HeartIcon,
  LockIcon,
  PlayIcon,
  SparkleIcon,
} from '../common/Icons';

type Slide = { kind: 'game'; id: GameId } | { kind: 'finale' };
const SLIDES: Slide[] = [...GAME_ORDER.map((id): Slide => ({ kind: 'game', id })), { kind: 'finale' }];

interface CoverflowProps {
  onPlay: (gameId: GameId, level: number) => void;
  onOpenFinale: () => void;
  initialIndex?: number;
  onIndexChange?: (idx: number) => void;
}

export function CoverflowCarousel({ onPlay, onOpenFinale, initialIndex = 0, onIndexChange }: CoverflowProps) {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const [active, setActive] = useState(initialIndex);
  const [selectedLevels, setSelectedLevels] = useState<Record<GameId, number>>(() => ({
    rhythm: progress.getNextPlayableLevel('rhythm'),
    prism: progress.getNextPlayableLevel('prism'),
    tug: progress.getNextPlayableLevel('tug'),
    signal: progress.getNextPlayableLevel('signal'),
  }));
  const dragStart = useRef<number | null>(null);
  const stats = progress.getOverallStats();
  const finaleUnlocked = progress.isFinaleUnlocked();

  const go = (next: number) => {
    const wrapped = (next + SLIDES.length) % SLIDES.length;
    if (wrapped !== active) {
      sfx.hover();
      setActive(wrapped);
      onIndexChange?.(wrapped);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(active - 1);
      else if (e.key === 'ArrowRight') go(active + 1);
      else if (e.key === 'Enter') {
        const s = SLIDES[active];
        if (s.kind === 'game') {
          const lvl = selectedLevels[s.id];
          if (progress.isLevelUnlocked(s.id, lvl)) {
            sfx.unlock();
            sfx.whoosh();
            onPlay(s.id, lvl);
          }
        } else if (finaleUnlocked) {
          sfx.unlock();
          sfx.victory();
          onOpenFinale();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activeSlide = SLIDES[active];
  const spotColor =
    activeSlide.kind === 'finale' ? '#f7e7ce' : GAME_CATALOG[activeSlide.id].accent;

  return (
    <div
      className="relative flex w-full flex-1 flex-col items-center justify-center px-2 py-2 sm:px-6"
      onPointerDown={(e) => {
        dragStart.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (dragStart.current === null) return;
        const dx = e.clientX - dragStart.current;
        dragStart.current = null;
        if (Math.abs(dx) > 55) go(active + (dx < 0 ? 1 : -1));
      }}
    >
      {/* Dynamic spotlight behind active card */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-22 blur-[95px] transition-colors duration-700"
        style={{ background: spotColor }}
      />

      {/* 3D stage */}
      <div
        className="relative flex h-[470px] w-full max-w-5xl items-center justify-center sm:h-[500px]"
        style={{ perspective: '1300px' }}
      >
        {SLIDES.map((slide, i) => {
          let rel = i - active;
          if (rel > SLIDES.length / 2) rel -= SLIDES.length;
          if (rel < -SLIDES.length / 2) rel += SLIDES.length;
          const isCurrent = rel === 0;
          const abs = Math.abs(rel);
          const x = rel * 245;
          const rotateY = -rel * 26;
          const scale = isCurrent ? 1 : Math.max(0.72, 1 - abs * 0.16);
          const opacity = abs > 2 ? 0 : isCurrent ? 1 : abs === 1 ? 0.56 : 0.22;

          return (
            <motion.div
              key={slide.kind === 'game' ? slide.id : 'finale'}
              initial={false}
              animate={{ x, rotateY, scale, opacity, z: isCurrent ? 40 : -abs * 120 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              style={{
                zIndex: 20 - abs * 5,
                transformStyle: 'preserve-3d',
                pointerEvents: abs > 1 ? 'none' : 'auto',
              }}
              onClick={() => {
                if (!isCurrent) go(i);
              }}
              className={`absolute w-[min(86vw,360px)] sm:w-[376px] ${!isCurrent ? 'cursor-pointer' : ''}`}
            >
              {slide.kind === 'game' ? (
                <GameCard
                  id={slide.id}
                  isActive={isCurrent}
                  selectedLevel={selectedLevels[slide.id]}
                  onSelectLevel={(lvl) => {
                    sfx.hover();
                    setSelectedLevels((prev) => ({ ...prev, [slide.id]: lvl }));
                  }}
                  onPlay={(lvl) => {
                    sfx.unlock();
                    sfx.whoosh();
                    onPlay(slide.id, lvl);
                  }}
                />
              ) : (
                <FinaleCard
                  isActive={isCurrent}
                  unlocked={finaleUnlocked}
                  cleared={stats.clearedCount}
                  total={stats.totalLevels}
                  onOpen={() => {
                    sfx.unlock();
                    sfx.victory();
                    onOpenFinale();
                  }}
                />
              )}
            </motion.div>
          );
        })}

        {/* Side navigation arrows */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(active - 1);
          }}
          aria-label="Previous game"
          className="glass absolute left-1 z-30 flex h-11 w-11 items-center justify-center rounded-full text-champagne/80 transition hover:scale-105 hover:border-champagne/40 hover:text-champagne sm:left-2"
        >
          <ChevronLeftIcon />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(active + 1);
          }}
          aria-label="Next game"
          className="glass absolute right-1 z-30 flex h-11 w-11 items-center justify-center rounded-full text-champagne/80 transition hover:scale-105 hover:border-champagne/40 hover:text-champagne sm:right-2"
        >
          <ChevronRightIcon />
        </button>
      </div>

      {/* Pagination dots */}
      <div className="mt-3 flex items-center gap-2">
        {SLIDES.map((s, i) => {
          const on = i === active;
          return (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={s.kind === 'game' ? GAME_CATALOG[s.id].title : 'Grand Finale'}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                on ? 'w-8 bg-champagne' : 'w-1.5 bg-champagne/25 hover:bg-champagne/50'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

function GameCard({
  id,
  isActive,
  selectedLevel,
  onSelectLevel,
  onPlay,
}: {
  id: GameId;
  isActive: boolean;
  selectedLevel: number;
  onSelectLevel: (l: number) => void;
  onPlay: (l: number) => void;
}) {
  const meta = GAME_CATALOG[id];
  const lvl = Math.min(meta.levels, Math.max(1, selectedLevel));
  const rec = progress.getLevel(id, lvl);
  const unlocked = progress.isLevelUnlocked(id, lvl);
  const clearedCount = progress.getOverallStats().perGameCleared[id];

  return (
    <div
      className={`glass-strong overflow-hidden rounded-[28px] transition-shadow duration-500 ${
        isActive ? 'shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9),0_0_50px_-20px_rgba(247,231,206,0.28)]' : ''
      }`}
    >
      {/* Cover */}
      <div className="relative h-44 w-full">
        <MediaFrame item={media.covers[id]} variant="cover" gameId={id} accent={meta.accent} className="h-full w-full" />
        <div className="absolute top-3.5 left-3.5 flex items-center gap-2 rounded-full border border-champagne/20 bg-velvet/70 px-3 py-1 backdrop-blur-md">
          <GameEmblem id={id} size={15} className="text-champagne" />
          <span className="font-mono text-[10px] tracking-[0.18em] text-champagne/90 uppercase">
            {clearedCount}/{meta.levels} Cleared
          </span>
        </div>
        {clearedCount === meta.levels && (
          <div className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-champagne text-velvet shadow">
            <CrownIcon size={14} />
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-5">
        <div className="font-mono text-[10px] tracking-[0.22em] uppercase" style={{ color: meta.accent }}>
          {meta.subtitle}
        </div>
        <h3 className="mt-1 font-display text-3xl leading-none font-semibold text-champagne">{meta.title}</h3>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-champagne/65">{meta.description}</p>

        {/* Level selector pills */}
        <div className="mt-4 flex items-center gap-1.5">
          {Array.from({ length: meta.levels }, (_, idx) => {
            const n = idx + 1;
            const lUnlocked = progress.isLevelUnlocked(id, n);
            const lCleared = Boolean(progress.getLevel(id, n)?.cleared);
            const activePill = n === lvl;
            return (
              <button
                key={n}
                type="button"
                disabled={!isActive || !lUnlocked}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLevel(n);
                }}
                className={`relative flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border text-xs font-semibold transition ${
                  activePill
                    ? 'border-champagne/65 bg-champagne/18 text-champagne'
                    : lUnlocked
                      ? 'border-white/12 bg-white/[0.04] text-champagne/70 hover:border-champagne/30'
                      : 'cursor-not-allowed border-white/6 bg-black/25 text-champagne/30'
                }`}
              >
                {lUnlocked ? (
                  <>
                    <span>{n}</span>
                    {lCleared && <CheckIcon size={11} className="text-emerald-300" />}
                  </>
                ) : (
                  <LockIcon size={12} />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-champagne/55">
          <span className="truncate">{meta.levelNames[lvl - 1]}</span>
          <span>{rec?.bestScore ? `BEST ${fmtInt(rec.bestScore)}` : meta.controls.split(' · ')[0]}</span>
        </div>

        <motion.button
          type="button"
          disabled={!isActive || !unlocked}
          whileHover={isActive && unlocked ? { scale: 1.02 } : undefined}
          whileTap={isActive && unlocked ? { scale: 0.97 } : undefined}
          onClick={(e) => {
            e.stopPropagation();
            if (unlocked) onPlay(lvl);
          }}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold tracking-[0.2em] uppercase transition ${
            unlocked
              ? 'btn-gold'
              : 'cursor-not-allowed border border-white/10 bg-white/5 text-champagne/35'
          }`}
        >
          {unlocked ? (
            <>
              <PlayIcon size={13} />
              Play Level {lvl}
            </>
          ) : (
            <>
              <LockIcon size={13} />
              Locked
            </>
          )}
        </motion.button>
      </div>
    </div>
  );
}

function FinaleCard({
  isActive,
  unlocked,
  cleared,
  total,
  onOpen,
}: {
  isActive: boolean;
  unlocked: boolean;
  cleared: number;
  total: number;
  onOpen: () => void;
}) {
  const pct = Math.min(100, Math.round((cleared / total) * 100));
  const r = 42;
  const circ = 2 * Math.PI * r;
  const dash = circ * (1 - pct / 100);

  return (
    <div
      className={`glass-strong overflow-hidden rounded-[28px] p-6 text-center transition-shadow duration-500 ${
        unlocked && isActive
          ? 'shadow-[0_32px_90px_-18px_rgba(255,111,145,0.4),0_0_55px_-12px_rgba(247,231,206,0.35)]'
          : ''
      }`}
    >
      <div className="relative mx-auto mt-2 flex h-28 w-28 items-center justify-center">
        <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(247,231,206,0.1)" strokeWidth="5" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="url(#finGrad)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dash}
            className="transition-all duration-700"
          />
          <defs>
            <linearGradient id="finGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ff6f91" />
              <stop offset="100%" stopColor="#f7e7ce" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute flex flex-col items-center">
          {unlocked ? (
            <HeartIcon size={30} className="animate-float text-blush" />
          ) : (
            <span className="font-mono text-lg font-bold text-champagne">{pct}%</span>
          )}
        </div>
      </div>

      <div className="mt-4 font-mono text-[10px] tracking-[0.26em] text-rosegold uppercase">Grand Finale</div>
      <h3 className="text-gilded mt-1 font-display text-4xl font-semibold">The Lantern Sky</h3>
      <p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-champagne/68">
        {unlocked
          ? 'Every cabinet conquered. Release glowing lanterns, watch the heart constellation light up the sky, and break the wax seal.'
          : 'Clear all 8 levels across the four cabinets to unlock the sky lantern finale, champion reel, and sealed letter.'}
      </p>

      <div className="mt-5 font-mono text-[11px] tracking-[0.2em] text-champagne/60 uppercase">
        {cleared} / {total} Levels Cleared
      </div>

      <motion.button
        type="button"
        disabled={!isActive || !unlocked}
        whileHover={isActive && unlocked ? { scale: 1.03 } : undefined}
        whileTap={isActive && unlocked ? { scale: 0.97 } : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (unlocked) onOpen();
        }}
        className={`mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-bold tracking-[0.2em] uppercase transition ${
          unlocked
            ? 'btn-gold'
            : 'cursor-not-allowed border border-white/10 bg-white/5 text-champagne/40'
        }`}
      >
        {unlocked ? (
          <>
            <SparkleIcon size={14} />
            Open Grand Finale
          </>
        ) : (
          <>
            <LockIcon size={13} />
            Clear {total - cleared} More to Unlock
          </>
        )}
      </motion.button>
    </div>
  );
}
