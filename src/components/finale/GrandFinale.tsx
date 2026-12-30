import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { finale } from '../../data/finale';
import { media } from '../../config/media';
import { progress } from '../../state/progress';
import { sfx } from '../../audio/sfx';
import { BackIcon, FlowerIcon, HeartIcon, SparkleIcon, TrophyIcon } from '../common/Icons';
import { AudioControls } from '../hud/AudioControls';
import { FinaleCanvas } from './FinaleCanvas';
import { FloralHeartGarden } from './FloralHeartGarden';
import { ChampionSummary } from './ChampionSummary';
import { WaxLetter } from './WaxLetter';

type FinaleStage = 'sky' | 'summary' | 'letter' | 'garden';

export function GrandFinale({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<FinaleStage>('sky');

  useEffect(() => {
    progress.markFinaleSeen();
    sfx.setTrack(media.music.finale, 0.5);
    return () => {
      sfx.setTrack(media.music.hub, 0.42);
    };
  }, []);

  return (
    <div className="relative z-10 flex h-full w-full flex-col justify-between overflow-hidden">
      {stage === 'garden' ? <FloralHeartGarden /> : <FinaleCanvas />}

      {/* Top controls */}
      <header className="relative z-20 flex items-center justify-between px-4 pt-4 sm:px-6">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onExit();
          }}
          className="glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium tracking-wider text-champagne/90 uppercase transition hover:border-champagne/40"
        >
          <BackIcon size={15} />
          Arcade Hub
        </button>
        <AudioControls compact />
      </header>

      {/* Active stage overlay */}
      <main className="relative z-20 flex flex-1 items-center justify-center px-4 py-3">
        <AnimatePresence mode="wait">
          {stage === 'sky' && (
            <motion.div
              key="sky"
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.6 }}
              className="pointer-events-none mt-auto mb-10 flex flex-col items-center text-center"
            >
              <div className="font-mono text-[10px] tracking-[0.3em] text-rosegold uppercase">
                Tap the Sky to Release Lanterns
              </div>
              <h1 className="text-gilded mt-2 font-display text-4xl font-semibold sm:text-6xl">{finale.title}</h1>
              <p className="mt-2 max-w-md text-sm text-champagne/72">{finale.subtitle}</p>
            </motion.div>
          )}
          {stage === 'summary' && (
            <ChampionSummary
              key="summary"
              onOpenLetter={() => {
                sfx.whoosh();
                setStage('letter');
              }}
            />
          )}
          {stage === 'letter' && (
            <WaxLetter
              key="letter"
              onBackToSummary={() => setStage('summary')}
              onOpenGarden={() => {
                sfx.whoosh();
                setStage('garden');
              }}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Bottom stage nav pills */}
      <footer className="relative z-20 flex items-center justify-center pb-5">
        <div className="glass flex items-center gap-1.5 rounded-full p-1.5">
          {[
            { id: 'sky' as const, label: 'Lantern Sky', Icon: SparkleIcon },
            { id: 'summary' as const, label: 'Champion Reel', Icon: TrophyIcon },
            { id: 'letter' as const, label: 'Sealed Letter', Icon: HeartIcon },
            { id: 'garden' as const, label: 'Floral Heart', Icon: FlowerIcon },
          ].map(({ id, label, Icon }) => {
            const active = stage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setStage(id);
                }}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold tracking-wider uppercase transition ${
                  active ? 'btn-gold' : 'text-champagne/75 hover:text-champagne'
                }`}
              >
                <Icon size={13} />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
