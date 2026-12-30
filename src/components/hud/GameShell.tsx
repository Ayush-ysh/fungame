import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameId, GameProps, LevelResult, ShellFx } from '../../types';
import { GAME_CATALOG } from '../../games/catalog';
import { progress } from '../../state/progress';
import { sfx } from '../../audio/sfx';
import { BackIcon, GameEmblem, PlayIcon, RestartIcon } from '../common/Icons';
import { AudioControls } from './AudioControls';
import { CountdownOverlay } from './CountdownOverlay';
import { ResultCard } from './ResultCard';

type ShellPhase = 'briefing' | 'countdown' | 'playing';

interface GameShellProps {
  gameId: GameId;
  level: number;
  renderGame: (props: GameProps) => ReactNode;
  onExit: () => void;
  onChangeLevel: (level: number) => void;
  onOpenFinale: () => void;
}

export function GameShell({ gameId, level, renderGame, onExit, onChangeLevel, onOpenFinale }: GameShellProps) {
  const meta = GAME_CATALOG[gameId];
  const briefing = meta.briefings[level - 1] ?? meta.briefings[0];
  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<ShellPhase>('briefing');
  const [helpOpen, setHelpOpen] = useState(false);
  const [result, setResult] = useState<LevelResult | null>(null);
  const [newTrophies, setNewTrophies] = useState<string[]>([]);
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const flashTimer = useRef<number>(0);

  // Show mission briefing when entering a level or advancing to Next Level
  useEffect(() => {
    setPhase('briefing');
    setHelpOpen(false);
    setResult(null);
    setNewTrophies([]);
    setRunId((n) => n + 1);
  }, [gameId, level]);

  const startCountdown = useCallback(() => {
    sfx.unlock();
    sfx.whoosh();
    setHelpOpen(false);
    setPhase('countdown');
  }, []);

  // Replay skips the briefing for instant rematches
  const restart = useCallback(() => {
    sfx.click();
    setResult(null);
    setHelpOpen(false);
    setNewTrophies([]);
    setPhase('countdown');
    setRunId((n) => n + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        if (helpOpen) {
          setHelpOpen(false);
          return;
        }
        sfx.click();
        onExit();
      } else if (phase === 'briefing' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        startCountdown();
      } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (gameId === 'signal' && !result) return;
        restart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onExit, restart, gameId, result, phase, helpOpen, startCountdown]);

  const fx = useMemo<ShellFx>(
    () => ({
      shake(intensity = 6) {
        const el = stageRef.current;
        if (!el) return;
        const dx = (Math.random() - 0.5) * 2 * intensity;
        const dy = (Math.random() - 0.5) * 2 * intensity;
        el.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0)` },
            { transform: `translate3d(${-dx * 0.7}px, ${-dy * 0.7}px, 0)` },
            { transform: `translate3d(${dx * 0.35}px, ${dy * 0.35}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 190, easing: 'ease-out' },
        );
      },
      flash(color = 'rgba(255,111,145,0.22)') {
        setFlashColor(color);
        window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setFlashColor(null), 160);
      },
    }),
    [],
  );

  const handleFinish = useCallback((res: LevelResult) => {
    const earned = progress.recordResult(res);
    setNewTrophies(earned);
    setResult(res);
  }, []);

  const handleCountdownDone = useCallback(() => setPhase('playing'), []);

  const hasNext = level < meta.levels;
  const finaleUnlocked = progress.isFinaleUnlocked();

  return (
    <div className="relative z-10 flex h-full flex-col overflow-hidden">
      {/* Top Game HUD Bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onExit();
          }}
          className="glass flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium tracking-wider text-champagne/85 uppercase transition hover:border-champagne/40 hover:text-champagne sm:px-3"
        >
          <BackIcon size={15} />
          <span className="hidden sm:inline">Hub</span>
        </button>

        <div className="glass flex min-w-0 items-center gap-2 rounded-full px-3 py-1.5 sm:px-4">
          <GameEmblem id={gameId} size={15} className="shrink-0 text-champagne" />
          <span className="truncate text-xs font-semibold text-champagne sm:text-sm">{meta.shortTitle}</span>
          <span className="h-3 w-px shrink-0 bg-champagne/20" />
          <span className="shrink-0 font-mono text-[10px] font-semibold tracking-wider uppercase sm:text-[11px]" style={{ color: meta.accent }}>
            Lvl {level}/{meta.levels}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {phase === 'playing' && !result && (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setHelpOpen(true);
              }}
              title="How to play this level"
              aria-label="How to play"
              className="glass flex h-9 w-9 items-center justify-center rounded-full font-mono text-xs font-bold text-champagne/85 transition hover:border-champagne/40 hover:text-champagne"
            >
              ?
            </button>
          )}
          <button
            type="button"
            onClick={restart}
            title="Restart level (R)"
            aria-label="Restart level"
            className="glass flex h-9 w-9 items-center justify-center rounded-full text-champagne/85 transition hover:border-champagne/40 hover:text-champagne"
          >
            <RestartIcon size={15} />
          </button>
          <div className="hidden sm:block">
            <AudioControls compact />
          </div>
        </div>
      </header>

      {/* Shakeable Game Viewport */}
      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        {phase === 'playing' &&
          renderGame({
            level,
            onFinish: handleFinish,
            fx,
          })}

        {phase === 'countdown' && (
          <div key={`bg-${runId}`} className="flex h-full w-full items-center justify-center px-6">
            <div className="text-center opacity-50">
              <div className="font-mono text-[11px] tracking-[0.26em] uppercase" style={{ color: meta.accent }}>
                {meta.levelNames[level - 1]}
              </div>
              <div className="mt-1 font-display text-3xl text-champagne">{meta.title}</div>
            </div>
          </div>
        )}

        <AnimatePresence>
          {phase === 'briefing' && (
            <motion.div
              key={`brief-${runId}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex h-full w-full items-center justify-center overflow-y-auto px-4 py-4"
            >
              <BriefingCard
                gameId={gameId}
                level={level}
                totalLevels={meta.levels}
                levelName={meta.levelNames[level - 1]}
                title={meta.title}
                accent={meta.accent}
                headline={briefing.headline}
                steps={briefing.steps}
                tip={briefing.tip}
                ctaLabel={`Start Level ${level}`}
                onAction={startCountdown}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {phase === 'countdown' && (
            <CountdownOverlay key={`cd-${runId}`} onDone={handleCountdownDone} accent={meta.accent} />
          )}
        </AnimatePresence>

        {/* Mid-level How to Play modal */}
        <AnimatePresence>
          {helpOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setHelpOpen(false)}
              className="fixed inset-0 z-40 flex items-center justify-center bg-velvet/75 p-4 backdrop-blur-sm"
            >
              <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
                <BriefingCard
                  gameId={gameId}
                  level={level}
                  totalLevels={meta.levels}
                  levelName={meta.levelNames[level - 1]}
                  title="How to Play"
                  accent={meta.accent}
                  headline={briefing.headline}
                  steps={briefing.steps}
                  tip={briefing.tip}
                  ctaLabel="Back to Game"
                  onAction={() => {
                    sfx.click();
                    setHelpOpen(false);
                  }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hit/fakeout color flash */}
        {flashColor && (
          <div
            className="pointer-events-none absolute inset-0 z-25 transition-opacity duration-150"
            style={{ background: flashColor }}
          />
        )}
      </div>

      {/* Result / Win Card Overlay */}
      <AnimatePresence>
        {result && (
          <ResultCard
            key={`res-${runId}`}
            result={result}
            newTrophies={newTrophies}
            finaleUnlocked={finaleUnlocked}
            hasNextLevel={hasNext}
            onNext={() => onChangeLevel(level + 1)}
            onReplay={restart}
            onHub={onExit}
            onOpenFinale={onOpenFinale}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function BriefingCard({
  gameId,
  level,
  totalLevels,
  levelName,
  title,
  accent,
  headline,
  steps,
  tip,
  ctaLabel,
  onAction,
}: {
  gameId: GameId;
  level: number;
  totalLevels: number;
  levelName: string;
  title: string;
  accent: string;
  headline: string;
  steps: string[];
  tip: string;
  ctaLabel: string;
  onAction: () => void;
}) {
  return (
    <motion.div
      initial={{ scale: 0.94, y: 16, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ scale: 0.95, y: -12, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="glass-strong my-auto w-full max-w-md rounded-[28px] p-5 sm:p-6"
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-champagne/25 bg-velvet/70"
          style={{ color: accent }}
        >
          <GameEmblem id={gameId} size={22} />
        </div>
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold tracking-[0.22em] uppercase" style={{ color: accent }}>
            Level {level} of {totalLevels} · {levelName}
          </div>
          <h2 className="truncate font-display text-2xl font-semibold text-champagne sm:text-3xl">{title}</h2>
        </div>
      </div>

      <p className="mt-4 font-display text-lg leading-snug italic text-champagne/95 sm:text-xl">{headline}</p>

      <ol className="mt-4 space-y-2.5">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-champagne/82 sm:text-sm">
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold text-velvet"
              style={{ background: accent }}
            >
              {i + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-2xl border border-champagne/18 bg-champagne/[0.06] px-3.5 py-2.5 text-center text-xs text-rosegold">
        <span className="font-mono text-[10px] font-bold tracking-wider text-champagne uppercase">Tip · </span>
        {tip}
      </div>

      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        onClick={onAction}
        className="btn-gold mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-bold tracking-[0.2em] uppercase"
      >
        <PlayIcon size={13} />
        {ctaLabel}
      </motion.button>
    </motion.div>
  );
}
