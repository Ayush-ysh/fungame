import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { finale } from '../../data/finale';
import { media } from '../../config/media';
import { sfx } from '../../audio/sfx';
import { MediaFrame } from '../common/MediaFrame';
import { FlowerIcon, HeartIcon } from '../common/Icons';

export function WaxLetter({
  onBackToSummary,
  onOpenGarden,
}: {
  onBackToSummary: () => void;
  onOpenGarden: () => void;
}) {
  const [opened, setOpened] = useState(false);

  const breakSeal = () => {
    sfx.seal();
    window.setTimeout(() => sfx.paper(), 180);
    setOpened(true);
  };

  return (
    <div className="mx-auto my-auto flex max-h-[82vh] w-full max-w-xl flex-col items-center justify-center">
      <AnimatePresence mode="wait">
        {!opened ? (
          <motion.div
            key="envelope"
            initial={{ opacity: 0, scale: 0.9, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.08, y: -20 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="flex flex-col items-center text-center"
          >
            <div className="mb-4 font-mono text-[10px] tracking-[0.28em] text-rosegold uppercase">
              For {finale.letter.to} · Tap the Wax Seal
            </div>

            <motion.button
              type="button"
              onClick={breakSeal}
              whileHover={{ scale: 1.03, y: -4 }}
              whileTap={{ scale: 0.97 }}
              className="relative flex h-60 w-[min(88vw,380px)] items-center justify-center overflow-hidden rounded-3xl border border-champagne/30 bg-gradient-to-br from-[#3d1120] via-[#260912] to-[#16050a] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.85)]"
            >
              {/* Envelope flap lines */}
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 380 240" preserveAspectRatio="none">
                <polygon points="0,0 190,132 380,0" fill="#4f1728" fillOpacity="0.65" stroke="#f7e7ce" strokeOpacity="0.2" />
                <line x1="0" y1="240" x2="155" y2="122" stroke="#f7e7ce" strokeOpacity="0.12" />
                <line x1="380" y1="240" x2="225" y2="122" stroke="#f7e7ce" strokeOpacity="0.12" />
              </svg>

              {/* Embossed crimson-gold wax seal */}
              <motion.div
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                className="relative z-10 flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-[#f7e7ce]/65 bg-gradient-to-br from-[#b8284a] via-[#7a1a33] to-[#470c1b] shadow-[0_8px_30px_rgba(255,111,145,0.5),inset_0_2px_6px_rgba(255,255,255,0.28)]"
              >
                <span className="font-display text-sm font-bold tracking-widest text-champagne">D ♥ A</span>
              </motion.div>

              <span className="absolute bottom-4 font-display text-lg italic text-champagne/80">
                To My Champion, {finale.letter.to}
              </span>
            </motion.button>
          </motion.div>
        ) : (
          <motion.article
            key="letter"
            initial={{ opacity: 0, y: 40, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 210, damping: 24 }}
            className="relative flex max-h-[80vh] w-full flex-col overflow-hidden rounded-[28px] border border-[#e8b4a0]/45 bg-gradient-to-b from-[#2b0f18]/94 to-[#16070c]/96 shadow-[0_40px_110px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
          >
            <div className="no-scrollbar space-y-5 overflow-y-auto p-6 sm:p-8">
              {/* Pinned photo slot */}
              <div className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-champagne/25 shadow-lg">
                <MediaFrame item={media.finale.letterPhoto} variant="letter" className="h-44 w-full sm:h-52" />
              </div>

              <div className="space-y-4 text-center font-display text-lg leading-relaxed text-champagne/92 sm:text-xl">
                <p className="text-left text-2xl font-semibold italic text-champagne">{finale.letter.greeting}</p>
                {finale.letter.paragraphs.map((p, i) => {
                  const isLast = i === finale.letter.paragraphs.length - 1;
                  return (
                    <p
                      key={i}
                      className={`whitespace-pre-line ${
                        isLast ? 'text-xl font-semibold italic text-champagne sm:text-2xl' : ''
                      }`}
                    >
                      {p}
                    </p>
                  );
                })}
              </div>

              <div className="border-t border-champagne/15 pt-4 text-right">
                <p className="font-display text-lg italic text-rosegold">{finale.letter.signoff}</p>
                <p className="text-gilded mt-0.5 font-display text-3xl font-semibold">{finale.letter.from}</p>
              </div>

              <div className="flex flex-col items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.whoosh();
                    onOpenGarden();
                  }}
                  className="btn-gold flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold tracking-[0.2em] uppercase"
                >
                  <FlowerIcon size={15} />
                  Enter the Flower Garden
                </button>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setOpened(false);
                    }}
                    className="btn-ghost rounded-full px-4 py-2 font-mono text-[10px] tracking-[0.18em] uppercase"
                  >
                    Refold Seal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onBackToSummary();
                    }}
                    className="btn-ghost flex items-center gap-1.5 rounded-full px-4 py-2 font-mono text-[10px] tracking-[0.18em] uppercase"
                  >
                    <HeartIcon size={12} className="text-blush" />
                    Trophy Reel
                  </button>
                </div>
              </div>
            </div>
          </motion.article>
        )}
      </AnimatePresence>
    </div>
  );
}
