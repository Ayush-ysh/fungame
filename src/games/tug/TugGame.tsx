import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types';
import { fmtInt } from '../../lib/math';
import { TugEngine, type TugHudSnapshot } from './engine';

export function TugGame({ level, onFinish, fx }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<TugEngine | null>(null);
  const [hud, setHud] = useState<TugHudSnapshot>({
    timeLeft: 24,
    pull: 0,
    score: 0,
    rivalScore: 0,
    streak: 0,
    ruleLabel: 'TAP GOLD / ROSE · IGNORE ICE',
    surgeActive: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new TugEngine(canvas, level, fx, onFinish, setHud);
    engineRef.current = engine;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.repeat) return;
        e.preventDefault();
        engine.trigger();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, [level, fx, onFinish]);

  const isFlipped = hud.ruleLabel.includes('ICE INK') || hud.ruleLabel.includes('ICE ONLY');
  const buttonLabel = hud.surgeActive
    ? 'MASH PULL!'
    : isFlipped
      ? 'RULE FLIP: TAP ICE!'
      : 'TAP ON GOLD / ROSE';

  return (
    <div className="relative flex h-full w-full flex-col">
      {/* Top Rule & Clock Ribbon */}
      <div className="pointer-events-none flex flex-wrap items-center justify-center gap-2 px-3 pt-1">
        <div
          className={`rounded-full border px-3.5 py-1 text-center font-mono text-[10px] font-bold tracking-[0.14em] uppercase transition ${
            hud.surgeActive
              ? 'border-champagne bg-champagne/25 text-champagne shadow-[0_0_25px_rgba(247,231,206,0.45)]'
              : isFlipped
                ? 'border-bot/60 bg-bot/15 text-bot'
                : 'glass text-rosegold'
          }`}
        >
          {hud.ruleLabel}
        </div>
        <div className="glass flex items-center gap-2 rounded-full px-3 py-1 font-mono text-xs">
          <span className="font-bold text-champagne">{hud.timeLeft.toFixed(1)}s</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="text-blush">{fmtInt(hud.score)}</span>
          <span className="text-champagne/35">/</span>
          <span className="text-bot">{fmtInt(hud.rivalScore)}</span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="h-full w-full flex-1 cursor-pointer touch-none"
        onPointerDown={(e) => {
          e.preventDefault();
          engineRef.current?.trigger(e.clientX, e.clientY);
        }}
      />

      {/* Big Thumb-Friendly Mobile Pull Button */}
      <div className="flex justify-center px-4 pb-5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            engineRef.current?.trigger();
          }}
          className={`w-[min(88vw,320px)] rounded-full py-4 font-mono text-xs font-bold tracking-[0.2em] uppercase transition active:scale-95 ${
            hud.surgeActive
              ? 'btn-gold shadow-[0_0_32px_rgba(247,231,206,0.5)]'
              : isFlipped
                ? 'border border-bot/60 bg-bot/20 text-bot'
                : 'glass border-champagne/30 text-champagne hover:border-champagne/55'
          }`}
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}
