import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { finale } from '../../data/finale';
import { media } from '../../config/media';
import { progress } from '../../state/progress';
import { TROPHIES } from '../../games/catalog';
import { fmtInt, fmtTime } from '../../lib/math';
import { MediaFrame } from '../common/MediaFrame';
import { CrownIcon, HeartIcon } from '../common/Icons';
import { TrophyGlyph } from '../hud/TrophyDrawer';

export function ChampionSummary({ onOpenLetter }: { onOpenLetter: () => void }) {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const state = progress.getState();
  const stats = progress.getOverallStats();
  const unlocked = new Set(state.trophies);
  const reelPhotos = media.finale.reelPhotos;
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (reelPhotos.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % reelPhotos.length);
    }, 3800);
    return () => clearInterval(id);
  }, [reelPhotos.length]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="glass-strong mx-auto my-auto flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-[30px]"
    >
      <div className="no-scrollbar space-y-5 overflow-y-auto p-6 sm:p-7">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-champagne/40 bg-gradient-to-br from-blush/35 to-gilt/25 text-champagne shadow-[0_0_40px_rgba(255,111,145,0.4)]">
            <CrownIcon size={28} />
          </div>
          <div className="font-mono text-[10px] tracking-[0.28em] text-rosegold uppercase">Champion Summary</div>
          <h2 className="text-gilded mt-1 font-display text-3xl font-semibold sm:text-4xl">{finale.verdict}</h2>
        </div>

        {/* Highlight reel slot (animated Ken Burns photo reel) */}
        <div className="relative overflow-hidden rounded-2xl border border-champagne/18 bg-velvet">
          {reelPhotos.length > 0 ? (
            <div className="relative h-48 w-full overflow-hidden sm:h-56">
              <AnimatePresence mode="sync">
                <motion.img
                  key={reelPhotos[slideIdx].src}
                  src={reelPhotos[slideIdx].src}
                  alt={reelPhotos[slideIdx].alt ?? ''}
                  initial={{ opacity: 0, scale: 1.04 }}
                  animate={{ opacity: 1, scale: 1.11 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    opacity: { duration: 0.9, ease: 'easeInOut' },
                    scale: { duration: 4.2, ease: 'easeOut' },
                  }}
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{ objectPosition: 'center 22%' }}
                  draggable={false}
                />
              </AnimatePresence>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-velvet/70 via-transparent to-velvet/15" />
              <div className="absolute right-3 bottom-3 flex items-center gap-1.5">
                {reelPhotos.map((p, idx) => (
                  <button
                    key={p.src}
                    type="button"
                    aria-label={`Show photo ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === slideIdx ? 'w-5 bg-champagne' : 'w-1.5 bg-champagne/40 hover:bg-champagne/70'
                    }`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <MediaFrame item={media.finale.reel} variant="reel" className="h-44 w-full sm:h-52" />
          )}
        </div>

        {/* Head-to-head final numbers */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Box label="Devii Total" value={fmtInt(stats.totalScore)} accent="text-blush" />
          <Box label="Ayush Bot" value={fmtInt(stats.totalBotScore)} accent="text-bot" />
          <Box label="Cleared" value={`${stats.clearedCount}/${stats.totalLevels}`} accent="text-champagne" />
          <Box label="Best Combo" value={`${stats.bestCombo}x`} accent="text-rosegold" />
        </div>

        <div className="glass flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-2xl px-4 py-3 font-mono text-[11px] text-champagne/80">
          <span>
            Record: <strong className="text-champagne">{stats.deviiWins}W – {stats.botWins}L</strong>
          </span>
          <span>
            Total Best Time: <strong className="text-champagne">{fmtTime(stats.totalTimeMs)}</strong>
          </span>
        </div>

        {/* Trophy reel */}
        <div>
          <div className="mb-2.5 text-center font-mono text-[10px] tracking-[0.24em] text-champagne/55 uppercase">
            Trophies Earned ({unlocked.size}/{TROPHIES.length})
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {TROPHIES.map((t) => {
              const has = unlocked.has(t.id);
              return (
                <div
                  key={t.id}
                  title={t.description}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] ${
                    has
                      ? 'border-champagne/35 bg-champagne/12 text-champagne'
                      : 'border-white/8 bg-white/[0.02] text-champagne/30'
                  }`}
                >
                  <span style={{ color: has ? t.accent : undefined }}>
                    <TrophyGlyph kind={t.icon} size={13} />
                  </span>
                  <span>{t.title}</span>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenLetter}
          className="btn-gold flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-xs font-bold tracking-[0.22em] uppercase"
        >
          <HeartIcon size={15} />
          Open Sealed Letter
        </button>
      </div>
    </motion.div>
  );
}

function Box({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="glass rounded-2xl p-3 text-center">
      <div className="font-mono text-[9px] tracking-[0.16em] text-champagne/50 uppercase">{label}</div>
      <div className={`mt-1 font-mono text-base font-bold ${accent}`}>{value}</div>
    </div>
  );
}
