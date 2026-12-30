import { useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { progress } from '../../state/progress';
import { sfx } from '../../audio/sfx';

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const state = progress.getState();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => {
            setConfirmReset(false);
            sfx.click();
            onClose();
          }}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-md rounded-3xl p-6"
            role="dialog"
            aria-label="Arcade Settings"
          >
            <div className="flex items-center justify-between pb-4">
              <h2 className="font-display text-2xl font-semibold text-champagne">Arcade Settings</h2>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  sfx.click();
                  onClose();
                }}
                className="btn-ghost rounded-full px-3 py-1 text-xs tracking-wider uppercase"
              >
                Done
              </button>
            </div>

            <div className="space-y-4">
              <div className="glass flex items-center justify-between gap-4 rounded-2xl p-4">
                <div>
                  <div className="text-sm font-medium text-champagne">Demo Unlock All Levels</div>
                  <p className="mt-0.5 text-xs text-champagne/55">
                    Preview every level and the Grand Finale without clearing them first. Keeps real scores intact.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    progress.toggleDemoUnlock();
                  }}
                  aria-pressed={state.demoUnlock}
                  className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
                    state.demoUnlock
                      ? 'border-champagne/60 bg-gradient-to-r from-blush to-gilt'
                      : 'border-white/20 bg-white/10'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-velvet shadow transition-transform ${
                      state.demoUnlock ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="glass rounded-2xl p-4">
                <div className="text-sm font-medium text-champagne">Reset Saved Progress</div>
                <p className="mt-0.5 text-xs text-champagne/55">
                  Clears all unlocked levels, high scores, win/loss counters, and earned trophies from this browser.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.warn();
                        setConfirmReset(true);
                      }}
                      className="rounded-full border border-blush/40 bg-blush/10 px-4 py-1.5 text-xs font-medium tracking-wider text-blush uppercase transition hover:bg-blush/20"
                    >
                      Reset Progress
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.miss();
                          progress.resetProgress();
                          setConfirmReset(false);
                        }}
                        className="rounded-full bg-blush px-4 py-1.5 text-xs font-semibold tracking-wider text-velvet uppercase"
                      >
                        Yes, Erase All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          setConfirmReset(false);
                        }}
                        className="btn-ghost rounded-full px-3.5 py-1.5 text-xs tracking-wider uppercase"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
