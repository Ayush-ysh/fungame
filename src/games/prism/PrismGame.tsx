import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types';
import { fmtInt, fmtTime } from '../../lib/math';
import { PrismEngine, type PrismHudSnapshot } from './engine';

export function PrismGame({ level, onFinish, fx }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PrismEngine | null>(null);
  const [hud, setHud] = useState<PrismHudSnapshot>({
    shotsLeft: 6,
    maxShots: 6,
    parShots: 2,
    crystalsLeft: 3,
    totalCrystals: 3,
    score: 0,
    rivalScore: 0,
    elapsedSec: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PrismEngine(canvas, level, fx, onFinish, setHud);
    engineRef.current = engine;

    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.setKey('left', true);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.setKey('right', true);
      if (e.code === 'Space') {
        e.preventDefault();
        engine.fire();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.setKey('left', false);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.setKey('right', false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      engine.dispose();
      engineRef.current = null;
    };
  }, [level, fx, onFinish]);

  return (
    <div className="relative flex h-full w-full flex-col">
      {/* Compact HUD */}
      <div className="pointer-events-none flex flex-wrap items-center justify-center gap-2 px-3 pt-1 sm:gap-3">
        <div className="glass flex items-center gap-2 rounded-full px-3 py-1">
          <span className="font-mono text-[9px] tracking-[0.18em] text-rosegold uppercase">Shots</span>
          <span className="font-mono text-xs font-bold text-champagne">
            {hud.shotsLeft}/{hud.maxShots}
          </span>
          <span className="font-mono text-[9px] text-champagne/45">(Par {hud.parShots})</span>
        </div>
        <div className="glass flex items-center gap-2 rounded-full px-3 py-1">
          <span className="font-mono text-[9px] tracking-[0.18em] text-blush uppercase">Crystals</span>
          <span className="font-mono text-xs font-bold text-champagne">
            {hud.crystalsLeft}/{hud.totalCrystals}
          </span>
        </div>
        <div className="glass flex items-center gap-2 rounded-full px-3 py-1">
          <span className="font-mono text-[9px] tracking-[0.18em] text-champagne/55 uppercase">Score</span>
          <span className="font-mono text-xs font-bold text-champagne">{fmtInt(hud.score)}</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="font-mono text-[10px] text-bot">Ghost {fmtInt(hud.rivalScore)}</span>
        </div>
        <div className="glass hidden items-center rounded-full px-3 py-1 font-mono text-[11px] text-champagne/75 sm:flex">
          {fmtTime(hud.elapsedSec * 1000)}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="h-full w-full flex-1 cursor-crosshair touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          engineRef.current?.pointerDown(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => engineRef.current?.pointerMove(e.clientX, e.clientY)}
        onPointerUp={() => engineRef.current?.pointerUp()}
        onPointerCancel={() => engineRef.current?.pointerUp()}
      />

      {/* Zero-jitter phone & desktop firing bar */}
      <div className="flex items-center justify-center gap-2.5 px-4 pb-3 pt-1 sm:pb-4">
        <button
          type="button"
          aria-label="Aim left"
          onPointerDown={() => engineRef.current?.setKey('left', true)}
          onPointerUp={() => engineRef.current?.setKey('left', false)}
          onPointerLeave={() => engineRef.current?.setKey('left', false)}
          onPointerCancel={() => engineRef.current?.setKey('left', false)}
          onClick={() => engineRef.current?.nudgeAim(-0.025)}
          className="glass flex h-12 w-12 items-center justify-center rounded-full font-mono text-base text-champagne transition active:scale-95"
        >
          ◀
        </button>
        <button
          type="button"
          disabled={hud.shotsLeft <= 0}
          onClick={() => engineRef.current?.fire()}
          className="btn-gold h-12 flex-1 max-w-[210px] rounded-full font-mono text-xs font-bold tracking-[0.2em] uppercase transition active:scale-95 disabled:opacity-40"
        >
          Fire Laser
        </button>
        <button
          type="button"
          aria-label="Aim right"
          onPointerDown={() => engineRef.current?.setKey('right', true)}
          onPointerUp={() => engineRef.current?.setKey('right', false)}
          onPointerLeave={() => engineRef.current?.setKey('right', false)}
          onPointerCancel={() => engineRef.current?.setKey('right', false)}
          onClick={() => engineRef.current?.nudgeAim(0.025)}
          className="glass flex h-12 w-12 items-center justify-center rounded-full font-mono text-base text-champagne transition active:scale-95"
        >
          ▶
        </button>
      </div>
    </div>
  );
}
