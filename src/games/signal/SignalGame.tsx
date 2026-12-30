import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../../types';
import { signalPhrases } from '../../data/phrases';
import { sfx } from '../../audio/sfx';
import { fmtInt, shuffle } from '../../lib/math';
import { RadarDialEngine, type SignalDialState } from './engine';

const TIME_LIMITS = [65, 75];
const RIVAL_SCORES = [1650, 2600];

interface Tile {
  id: number;
  ch: string;
  used: boolean;
}

export function SignalGame({ level, onFinish, fx }: GameProps) {
  const phrases = useMemo(
    () => signalPhrases[Math.min(signalPhrases.length - 1, Math.max(0, level - 1))],
    [level],
  );
  const timeLimit = TIME_LIMITS[Math.min(TIME_LIMITS.length - 1, Math.max(0, level - 1))];
  const rivalTarget = RIVAL_SCORES[Math.min(RIVAL_SCORES.length - 1, Math.max(0, level - 1))];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RadarDialEngine | null>(null);
  const finishedRef = useRef(false);

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [phase, setPhase] = useState<'radar' | 'cipher'>('radar');
  const [dial, setDial] = useState<SignalDialState>({ locked: false, resonance: 0, inZone: false, canSnap: false });
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);

  const targetPhrase = phrases[phraseIdx] ?? '';
  const targetLetters = useMemo(() => targetPhrase.replace(/ /g, '').split(''), [targetPhrase]);

  const [tiles, setTiles] = useState<Tile[]>([]);
  const [pickedIds, setPickedIds] = useState<number[]>([]);

  useEffect(() => {
    const raw = targetLetters.map((ch, i) => ({ id: i, ch, used: false }));
    setTiles(shuffle(raw));
    setPickedIds([]);
  }, [targetLetters, phraseIdx]);

  const completeGame = useCallback(
    (won: boolean, finalTimeLeft: number, finalScore: number, finalMaxCombo: number, solvedCount: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const elapsedSec = Math.max(0, timeLimit - finalTimeLeft);
      const speedBonus = won ? Math.round(finalTimeLeft * 35) : 0;
      const total = Math.round(finalScore + speedBonus);
      const botScore = Math.round(rivalTarget * Math.min(1, elapsedSec / timeLimit));
      const flags: string[] = [];
      if (won && finalTimeLeft >= 15) flags.push('fastDecode');

      window.setTimeout(() => {
        onFinish({
          gameId: 'signal',
          level,
          won,
          score: total,
          rivalScore: won ? Math.min(botScore, total - 80) : Math.max(rivalTarget, total + 120),
          combo: finalMaxCombo,
          timeMs: Math.round(elapsedSec * 1000),
          margin: won ? `${finalTimeLeft.toFixed(1)}s left` : `${solvedCount}/${phrases.length} decoded`,
          stats: [
            { label: 'Phrases', value: `${solvedCount}/${phrases.length}` },
            { label: 'Hints', value: `${hintsUsed}` },
          ],
          flags,
        });
      }, 280);
    },
    [hintsUsed, level, onFinish, phrases.length, rivalTarget, timeLimit],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      if (finishedRef.current) return;
      setTimeLeft((prev) => {
        const next = Math.max(0, prev - 0.1);
        if (next <= 0) {
          sfx.signalLost();
          fx.shake(10);
          completeGame(false, 0, score, maxCombo, phraseIdx);
        }
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [completeGame, fx, maxCombo, phraseIdx, score]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RadarDialEngine(
      canvas,
      level,
      () => {
        fx.flash('rgba(110,231,183,0.18)');
        setPhase('cipher');
        setScore((s) => s + 300);
      },
      setDial,
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [level, fx]);

  const handlePhraseSolved = useCallback(() => {
    sfx.wordSolved();
    fx.shake(5);
    fx.flash('rgba(247,231,206,0.18)');
    const nextCombo = combo + 1;
    const nextMax = Math.max(maxCombo, nextCombo);
    const nextScore = score + 500 + nextCombo * 120;
    setCombo(nextCombo);
    setMaxCombo(nextMax);
    setScore(nextScore);

    if (phraseIdx + 1 >= phrases.length) {
      completeGame(true, timeLeft, nextScore, nextMax, phrases.length);
    } else {
      window.setTimeout(() => {
        setPhraseIdx((i) => i + 1);
        setPhase('radar');
        engineRef.current?.resetForNextPhrase();
      }, 360);
    }
  }, [combo, completeGame, fx, maxCombo, phraseIdx, phrases.length, score, timeLeft]);

  const pickTile = useCallback(
    (tileId: number) => {
      if (phase !== 'cipher' || finishedRef.current) return;
      const tile = tiles.find((t) => t.id === tileId && !t.used);
      if (!tile) return;
      const expected = targetLetters[pickedIds.length];
      if (tile.ch === expected) {
        sfx.key();
        const nextPicked = [...pickedIds, tileId];
        setPickedIds(nextPicked);
        setTiles((prev) => prev.map((t) => (t.id === tileId ? { ...t, used: true } : t)));
        if (nextPicked.length === targetLetters.length) {
          handlePhraseSolved();
        }
      } else {
        sfx.miss();
        fx.shake(4);
        fx.flash('rgba(255,111,145,0.18)');
        setCombo(0);
      }
    },
    [fx, handlePhraseSolved, phase, pickedIds, targetLetters, tiles],
  );

  const undoLast = useCallback(() => {
    if (pickedIds.length === 0) return;
    const last = pickedIds[pickedIds.length - 1];
    setPickedIds((p) => p.slice(0, -1));
    setTiles((prev) => prev.map((t) => (t.id === last ? { ...t, used: false } : t)));
    sfx.softTap();
  }, [pickedIds]);

  const useHint = useCallback(() => {
    if (phase !== 'cipher' || finishedRef.current) return;
    const expected = targetLetters[pickedIds.length];
    const match = tiles.find((t) => !t.used && t.ch === expected);
    if (!match) return;
    setHintsUsed((h) => h + 1);
    setTimeLeft((t) => Math.max(1, t - 4));
    pickTile(match.id);
  }, [phase, pickTile, pickedIds.length, targetLetters, tiles]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (phase === 'radar') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') engineRef.current?.setKey('left', true);
        if (e.code === 'ArrowRight' || e.code === 'KeyD') engineRef.current?.setKey('right', true);
        if (e.code === 'Space') {
          e.preventDefault();
          engineRef.current?.trySnapLock();
        }
      } else {
        if (e.code === 'Backspace') {
          e.preventDefault();
          undoLast();
          return;
        }
        const key = e.key.toUpperCase();
        if (/^[A-Z]$/.test(key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
          const expected = targetLetters[pickedIds.length];
          const preferred = tiles.find((t) => !t.used && t.ch === key && t.ch === expected);
          const anyMatch = preferred ?? tiles.find((t) => !t.used && t.ch === key);
          if (anyMatch) pickTile(anyMatch.id);
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engineRef.current?.setKey('left', false);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') engineRef.current?.setKey('right', false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase, pickTile, pickedIds.length, targetLetters, tiles, undoLast]);

  const botPct = Math.min(100, ((timeLimit - timeLeft) / timeLimit) * 100);
  const words = targetPhrase.split(' ');
  let letterCursor = 0;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-between gap-2 px-3 pb-3 pt-1 sm:gap-3 sm:px-4 sm:pb-4">
      {/* Top rival progress strip + clear step badge */}
      <div className="w-full max-w-2xl space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] uppercase">
          <span className="text-blush">
            Phrase {phraseIdx + 1}/{phrases.length} · {fmtInt(score)} pts
          </span>
          <span className={timeLeft < 12 ? 'animate-blink text-blush' : 'text-bot'}>
            Bot {Math.round(botPct)}% · {timeLeft.toFixed(1)}s
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-bot/70 to-blush transition-all duration-150"
            style={{ width: `${botPct}%` }}
          />
        </div>
        <div className="text-center font-mono text-[10px] tracking-[0.18em] text-champagne/70 uppercase">
          {phase === 'radar' ? 'Step 1/2 · Track the Pink Arc' : 'Step 2/2 · Tap Letters in Order'}
        </div>
      </div>

      {/* Main split: Radar Dial + Cipher Panel (adaptive on mobile!) */}
      <div className="flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-3 overflow-y-auto md:flex-row md:gap-8">
        {/* Radar Dial — collapses gracefully into compact badge during mobile cipher phase */}
        <div className="flex flex-col items-center gap-2">
          <div
            className={`relative h-52 w-52 sm:h-64 sm:w-64 ${phase === 'cipher' ? 'hidden md:block' : 'block'}`}
          >
            <canvas
              ref={canvasRef}
              className={`h-full w-full touch-none ${phase === 'radar' ? 'cursor-grab active:cursor-grabbing' : 'opacity-80'}`}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.pointerDown(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => engineRef.current?.pointerMove(e.clientX, e.clientY)}
              onPointerUp={() => engineRef.current?.pointerUp()}
            />
          </div>

          {phase === 'radar' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Rotate dial left"
                onPointerDown={() => engineRef.current?.setKey('left', true)}
                onPointerUp={() => engineRef.current?.setKey('left', false)}
                onPointerLeave={() => engineRef.current?.setKey('left', false)}
                onPointerCancel={() => engineRef.current?.setKey('left', false)}
                className="glass flex h-10 w-10 items-center justify-center rounded-full font-mono text-sm text-champagne active:scale-95"
              >
                ◀
              </button>
              <button
                type="button"
                disabled={!dial.canSnap}
                onClick={() => engineRef.current?.trySnapLock()}
                className={`h-10 rounded-full px-5 font-mono text-[10px] font-bold tracking-[0.18em] uppercase transition ${
                  dial.canSnap
                    ? 'btn-gold animate-pulse'
                    : 'glass border-white/15 text-champagne/65'
                }`}
              >
                {dial.canSnap ? 'Snap Lock' : `Tuning ${Math.round(dial.resonance * 100)}%`}
              </button>
              <button
                type="button"
                aria-label="Rotate dial right"
                onPointerDown={() => engineRef.current?.setKey('right', true)}
                onPointerUp={() => engineRef.current?.setKey('right', false)}
                onPointerLeave={() => engineRef.current?.setKey('right', false)}
                onPointerCancel={() => engineRef.current?.setKey('right', false)}
                className="glass flex h-10 w-10 items-center justify-center rounded-full font-mono text-sm text-champagne active:scale-95"
              >
                ▶
              </button>
            </div>
          ) : (
            <div className="rounded-full border border-emerald-300/40 bg-emerald-400/15 px-4 py-1 font-mono text-[10px] font-bold tracking-[0.2em] text-emerald-200 uppercase">
              Carrier Locked ✓
            </div>
          )}
        </div>

        {/* Cipher Unscramble Panel */}
        <div
          className={`glass-strong flex w-full max-w-md flex-col items-center gap-3 rounded-3xl p-4 sm:gap-4 sm:p-5 ${
            phase === 'radar' ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="font-mono text-[10px] tracking-[0.22em] text-rosegold uppercase">
            {phase === 'radar' ? 'Lock Radar to Reveal Signal' : 'Decode Transmission'}
          </div>

          {/* Word slots */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-x-4">
            {words.map((word, wi) => (
              <div key={wi} className="flex items-center gap-1">
                {word.split('').map((_, li) => {
                  const idx = letterCursor++;
                  const pickedTileId = pickedIds[idx];
                  const ch = pickedTileId !== undefined ? tiles.find((t) => t.id === pickedTileId)?.ch : '';
                  const isCurrent = phase === 'cipher' && idx === pickedIds.length;
                  return (
                    <div
                      key={li}
                      className={`flex h-9 w-8 items-center justify-center rounded-lg border font-mono text-sm font-bold transition sm:h-10 sm:w-9 ${
                        ch
                          ? 'border-champagne/60 bg-champagne/18 text-champagne'
                          : isCurrent
                            ? 'border-blush bg-blush/15 text-champagne/60'
                            : 'border-white/12 bg-white/[0.03] text-transparent'
                      }`}
                    >
                      {phase === 'radar' ? '•' : ch || '_'}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Thumb-friendly scrambled letter tiles */}
          {phase === 'cipher' ? (
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {tiles.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={t.used}
                    onClick={() => pickTile(t.id)}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border font-mono text-base font-bold transition active:scale-95 sm:h-10 sm:w-10 sm:text-sm ${
                      t.used
                        ? 'cursor-default border-white/5 bg-white/[0.02] text-champagne/15'
                        : 'border-champagne/30 bg-gradient-to-b from-cherry/65 to-velvet text-champagne hover:border-champagne/70 hover:bg-cherry/85'
                    }`}
                  >
                    {t.ch}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={undoLast}
                  className="btn-ghost rounded-full px-4 py-2 font-mono text-[10px] tracking-wider uppercase"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={useHint}
                  className="rounded-full border border-rosegold/40 bg-rosegold/12 px-4 py-2 font-mono text-[10px] tracking-wider text-champagne uppercase transition hover:bg-rosegold/22"
                >
                  Ping Hint (-4s)
                </button>
              </div>
            </>
          ) : (
            <p className="max-w-xs text-center text-xs leading-relaxed text-champagne/55">
              Drag the radar dial (or hold <span className="font-mono text-champagne/80">◀ / ▶</span>) to align the
              needle with the glowing pink arc{level >= 2 ? ' — ignore the blue decoy blip.' : '.'}
            </p>
          )}
        </div>
      </div>

      <div className="pointer-events-none text-center font-mono text-[10px] tracking-[0.18em] text-champagne/40 uppercase">
        {phase === 'radar'
          ? 'Hold Needle Inside Pink Arc to Unlock'
          : 'Tap Tiles in Order · Keyboard Also Supported'}
      </div>
    </div>
  );
}
