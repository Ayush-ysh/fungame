import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sfx } from '../../audio/sfx';

export function CountdownOverlay({ onDone, accent = '#f7e7ce' }: { onDone: () => void; accent?: string }) {
  const [step, setStep] = useState(0); // 0:3, 1:2, 2:1, 3:GO!
  const labels = ['3', '2', '1', 'GO'];

  useEffect(() => {
    sfx.beep(false);
    const t1 = window.setTimeout(() => {
      setStep(1);
      sfx.beep(false);
    }, 580);
    const t2 = window.setTimeout(() => {
      setStep(2);
      sfx.beep(false);
    }, 1160);
    const t3 = window.setTimeout(() => {
      setStep(3);
      sfx.beep(true);
    }, 1740);
    const t4 = window.setTimeout(() => {
      onDone();
    }, 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onDone]);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-velvet/35 backdrop-blur-[2px]">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ scale: 1.55, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.72, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="font-display text-8xl font-bold tracking-wider sm:text-9xl"
          style={{
            color: step === 3 ? '#f7e7ce' : accent,
            textShadow: `0 0 42px ${step === 3 ? 'rgba(255,111,145,0.65)' : accent + '80'}`,
          }}
        >
          {labels[step]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
