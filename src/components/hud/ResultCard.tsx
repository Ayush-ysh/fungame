import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import type { LevelResult } from '../../types';
import { GAME_CATALOG, TROPHY_MAP } from '../../games/catalog';
import { media } from '../../config/media';
import { loseQuips, winNotes, winTitles } from '../../data/winNotes';
import { fmtInt, fmtTime, pick } from '../../lib/math';
import { createSurface, startLoop } from '../../lib/canvas';
import { Particles } from '../../lib/particles';
import { sfx } from '../../audio/sfx';
import { MediaFrame } from '../common/MediaFrame';
import { BotIcon, CrownIcon, PlayIcon, RestartIcon, SparkleIcon, TrophyIcon } from '../common/Icons';

interface ResultCardProps {
  result: LevelResult;
  newTrophies: string[];
  finaleUnlocked: boolean;
  hasNextLevel: boolean;
  onNext: () => void;
  onReplay: () => void;
  onHub: () => void;
  onOpenFinale: () => void;
}

export function ResultCard({
  result,
  newTrophies,
  finaleUnlocked,
  hasNextLevel,
  onNext,
  onReplay,
  onHub,
  onOpenFinale,
}: ResultCardProps) {
  const meta = GAME_CATALOG[result.gameId];
  const burstRef = useRef<HTMLCanvasElement>(null);

  const note = useMemo(() => {
    if (result.won) {
      return winNotes[result.gameId][result.level - 1] ?? 'You just cleared that with effortless style.';
    }
    return pick(loseQuips);
  }, [result]);

  const title = useMemo(() => {
    if (result.won) return winTitles[result.gameId][result.level - 1] ?? 'Level Cleared';
    return 'Ayush Bot Takes This One';
  }, [result]);

  useEffect(() => {
    if (result.won) {
      sfx.victory();
      if (newTrophies.length > 0) sfx.trophy();
    } else {
      sfx.defeat();
    }
  }, [result.won, newTrophies.length]);

  // Celebratory confetti / heart particle burst behind win card
  useEffect(() => {
    if (!result.won || !burstRef.current) return;
    const s = createSurface(burstRef.current, 2);
    const particles = new Particles();
    const fire = () => {
      particles.burst(s.w * (0.25 + Math.random() * 0.5), s.h * (0.2 + Math.random() * 0.3), {
        count: 34,
        speed: [110, 380],
        size: [2.5, 5],
        life: [0.8, 1.8],
        gravity: 160,
        drag: 1.5,
        shape: Math.random() < 0.3 ? 'heart' : 'shard',
      });
    };
    fire();
    const id = window.setInterval(fire, 700);
    const stop = startLoop((dt) => {
      s.ctx.clearRect(0, 0, s.w, s.h);
      particles.update(dt);
      particles.draw(s.ctx);
    });
    return () => {
      clearInterval(id);
      stop();
      s.dispose();
    };
  }, [result.won]);

  const showFinaleBtn = result.won && finaleUnlocked && !hasNextLevel;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-velvet/72 p-4 backdrop-blur-sm"
    >
      {result.won && <canvas ref={burstRef} className="pointer-events-none fixed inset-0 h-full w-full" />}

      <motion.div
        initial={{ scale: 0.9, y: 24, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="glass-strong relative my-auto w-full max-w-lg overflow-hidden rounded-[30px]"
      >
        {/* Header visual slot */}
        {result.won ? (
          <div className="relative h-44 w-full sm:h-48">
            <MediaFrame
              item={media.winCards[result.gameId][result.level - 1] ?? null}
              variant="win"
              gameId={result.gameId}
              accent={meta.accent}
              className="h-full w-full"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1c0a10] via-[#1c0a10]/20 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between">
              <div>
                <div className="font-mono text-[10px] tracking-[0.24em] uppercase" style={{ color: meta.accent }}>
                  {meta.shortTitle} · Level {result.level} Cleared
                </div>
                <h2 className="text-gilded font-display text-3xl font-semibold sm:text-4xl">{title}</h2>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-champagne/35 bg-velvet/70 text-champagne">
                <CrownIcon size={18} />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4 border-b border-white/10 bg-gradient-to-r from-[#122634]/80 to-transparent px-6 py-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-bot/40 bg-bot/15 text-bot">
              <BotIcon size={24} />
            </div>
            <div>
              <div className="font-mono text-[10px] tracking-[0.22em] text-bot uppercase">
                {meta.shortTitle} · Level {result.level}
              </div>
              <h2 className="font-display text-3xl font-semibold text-champagne">{title}</h2>
            </div>
          </div>
        )}

        <div className="space-y-4 p-5 sm:p-6">
          {/* Personalized note / quip */}
          <p
            className={`rounded-2xl border px-4 py-3.5 text-center font-display text-lg leading-snug italic ${
              result.won
                ? 'border-champagne/20 bg-champagne/[0.06] text-champagne'
                : 'border-bot/25 bg-bot/[0.07] text-champagne/85'
            }`}
          >
            “{note}”
          </p>

          {/* 4-cell stats grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatCell label="Score" value={fmtInt(result.score)} highlight />
            <StatCell label="Margin" value={result.margin} />
            <StatCell label="Combo" value={`${result.combo}x`} />
            <StatCell label="Time" value={fmtTime(result.timeMs)} />
          </div>

          {result.stats.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {result.stats.map((st, idx) => (
                <div
                  key={idx}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] tracking-wider text-champagne/75 uppercase"
                >
                  {st.label}: <span className="text-champagne">{st.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Newly unlocked trophies */}
          {newTrophies.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {newTrophies.map((id) => {
                const t = TROPHY_MAP[id];
                if (!t) return null;
                return (
                  <div
                    key={id}
                    className="flex items-center gap-1.5 rounded-full border border-gilt/50 bg-gilt/15 px-3 py-1 text-[11px] font-medium text-champagne"
                  >
                    <TrophyIcon size={13} className="text-gilt" />
                    <span>{t.title}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Buttons */}
          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
            {showFinaleBtn ? (
              <button
                type="button"
                onClick={() => {
                  sfx.coin();
                  onOpenFinale();
                }}
                className="btn-gold flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold tracking-[0.18em] uppercase"
              >
                <SparkleIcon size={14} />
                Enter Grand Finale
              </button>
            ) : result.won && hasNextLevel ? (
              <button
                type="button"
                onClick={() => {
                  sfx.whoosh();
                  onNext();
                }}
                className="btn-gold flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold tracking-[0.18em] uppercase"
              >
                <PlayIcon size={13} />
                Next Level
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onReplay();
                }}
                className="btn-gold flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold tracking-[0.18em] uppercase"
              >
                <RestartIcon size={14} />
                {result.won ? 'Play Again' : 'Rematch (R)'}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sfx.click();
                onReplay();
              }}
              className="btn-ghost flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold tracking-[0.16em] uppercase transition hover:border-champagne/40"
            >
              <RestartIcon size={14} />
              Replay
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onHub();
              }}
              className="btn-ghost flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold tracking-[0.16em] uppercase transition hover:border-champagne/40"
            >
              Hub
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function StatCell({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="glass rounded-2xl px-2.5 py-2.5 text-center">
      <div className="font-mono text-[9px] tracking-[0.18em] text-champagne/50 uppercase">{label}</div>
      <div className={`mt-1 truncate font-mono text-sm font-bold ${highlight ? 'text-blush' : 'text-champagne'}`}>
        {value}
      </div>
    </div>
  );
}
