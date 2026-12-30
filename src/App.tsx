import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameId, GameProps } from './types';
import { media } from './config/media';
import { sfx } from './audio/sfx';
import { AmbientBackdrop } from './components/common/AmbientBackdrop';
import { TitleScreen } from './components/hub/TitleScreen';
import { ArcadeHub } from './components/hub/ArcadeHub';
import { GameShell } from './components/hud/GameShell';
import { GrandFinale } from './components/finale/GrandFinale';
import { RhythmGame } from './games/rhythm/RhythmGame';
import { PrismGame } from './games/prism/PrismGame';
import { TugGame } from './games/tug/TugGame';
import { SignalGame } from './games/signal/SignalGame';

type View =
  | { kind: 'title' }
  | { kind: 'hub' }
  | { kind: 'game'; gameId: GameId; level: number }
  | { kind: 'finale' };

export default function App() {
  const [view, setView] = useState<View>({ kind: 'title' });
  const [lastHubIndex, setLastHubIndex] = useState(0);

  useEffect(() => {
    sfx.setTrack(media.music.hub, 0.42);
  }, []);

  const renderGame = useCallback((gameId: GameId, props: GameProps) => {
    switch (gameId) {
      case 'rhythm':
        return <RhythmGame {...props} />;
      case 'prism':
        return <PrismGame {...props} />;
      case 'tug':
        return <TugGame {...props} />;
      case 'signal':
        return <SignalGame {...props} />;
    }
  }, []);

  return (
    <div className="grain relative h-full w-full overflow-hidden bg-velvet text-champagne">
      <AmbientBackdrop />
      <div className="vignette pointer-events-none fixed inset-0 z-[1]" />

      <AnimatePresence mode="wait">
        {view.kind === 'title' && (
          <motion.div
            key="title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.35 }}
            className="h-full w-full"
          >
            <TitleScreen onEnter={() => setView({ kind: 'hub' })} />
          </motion.div>
        )}

        {view.kind === 'hub' && (
          <motion.div
            key="hub"
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.32 }}
            className="h-full w-full"
          >
            <ArcadeHub
              onTitle={() => setView({ kind: 'title' })}
              onPlay={(gameId, level) => setView({ kind: 'game', gameId, level })}
              onOpenFinale={() => setView({ kind: 'finale' })}
              lastIndex={lastHubIndex}
              onIndexChange={setLastHubIndex}
            />
          </motion.div>
        )}

        {view.kind === 'game' && (
          <motion.div
            key={`game-${view.gameId}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="h-full w-full"
          >
            <GameShell
              gameId={view.gameId}
              level={view.level}
              renderGame={(props) => renderGame(view.gameId, props)}
              onExit={() => setView({ kind: 'hub' })}
              onChangeLevel={(level) => setView({ kind: 'game', gameId: view.gameId, level })}
              onOpenFinale={() => setView({ kind: 'finale' })}
            />
          </motion.div>
        )}

        {view.kind === 'finale' && (
          <motion.div
            key="finale"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            className="h-full w-full"
          >
            <GrandFinale onExit={() => setView({ kind: 'hub' })} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
