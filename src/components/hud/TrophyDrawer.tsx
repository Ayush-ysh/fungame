import { useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GAME_ORDER } from '../../types';
import { GAME_CATALOG, TROPHIES, type TrophyIconKind } from '../../games/catalog';
import { progress } from '../../state/progress';
import { sfx } from '../../audio/sfx';
import {
  CrownIcon,
  HeartIcon,
  LockIcon,
  PrismEmblem,
  SignalEmblem,
  SparkleIcon,
  TrophyIcon,
} from '../common/Icons';

export function TrophyGlyph({ kind, size = 18 }: { kind: TrophyIconKind; size?: number }) {
  switch (kind) {
    case 'crown':
      return <CrownIcon size={size} />;
    case 'heart':
      return <HeartIcon size={size} />;
    case 'prism':
      return <PrismEmblem size={size} />;
    case 'signal':
      return <SignalEmblem size={size} />;
    case 'flame':
    case 'eye':
    case 'star':
    case 'spark':
    default:
      return <SparkleIcon size={size} />;
  }
}

export function TrophyDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const state = progress.getState();
  const stats = progress.getOverallStats();
  const unlocked = new Set(state.trophies);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="glass-strong fixed top-0 right-0 z-50 flex h-full w-full max-w-md flex-col border-l border-champagne/15 p-6"
            role="dialog"
            aria-label="Trophy Case"
          >
            <div className="flex items-center justify-between pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-champagne/25 bg-champagne/10 text-champagne">
                  <TrophyIcon size={20} />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-semibold text-champagne">Trophy Case</h2>
                  <p className="font-mono text-[11px] tracking-[0.18em] text-rosegold/80 uppercase">
                    {unlocked.size} / {TROPHIES.length} Earned · {stats.clearedCount} / {stats.totalLevels} Cleared
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                className="btn-ghost rounded-full px-3 py-1.5 text-xs tracking-wider uppercase transition hover:border-champagne/40"
              >
                Close
              </button>
            </div>

            <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto pr-1">
              {/* Per-game progress */}
              <div className="grid grid-cols-2 gap-2.5">
                {GAME_ORDER.map((g) => {
                  const meta = GAME_CATALOG[g];
                  const done = stats.perGameCleared[g];
                  const pct = (done / meta.levels) * 100;
                  return (
                    <div key={g} className="glass rounded-xl p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-champagne/90">{meta.shortTitle}</span>
                        <span className="font-mono text-[11px] text-rosegold">
                          {done}/{meta.levels}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, background: meta.accent }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Trophy badges */}
              <div className="space-y-2.5">
                {TROPHIES.map((t) => {
                  const has = unlocked.has(t.id);
                  return (
                    <div
                      key={t.id}
                      className={`flex items-center gap-3.5 rounded-2xl border p-3.5 transition ${
                        has
                          ? 'border-champagne/30 bg-gradient-to-r from-champagne/12 to-transparent'
                          : 'border-white/8 bg-white/[0.02] opacity-55'
                      }`}
                    >
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          borderColor: has ? `${t.accent}70` : 'rgba(255,255,255,0.1)',
                          background: has ? `${t.accent}24` : 'rgba(255,255,255,0.03)',
                          color: has ? t.accent : 'rgba(247,231,206,0.45)',
                        }}
                      >
                        {has ? <TrophyGlyph kind={t.icon} size={20} /> : <LockIcon size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-champagne">{t.title}</span>
                          {has && (
                            <span className="rounded-full bg-champagne/15 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-champagne uppercase">
                              Earned
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-champagne/60">{t.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
