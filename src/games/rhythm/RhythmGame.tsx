import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types';
import { fmtInt } from '../../lib/math';
import { RhythmEngine, type RhythmHudSnapshot } from './engine';

const KEY_TO_LANE: Record<string, number> = {
  KeyA: 0,
  KeyS: 1,
  KeyD: 2,
  KeyF: 3,
  ArrowLeft: 0,
  ArrowDown: 1,
  ArrowUp: 2,
  ArrowRight: 3,
};

export function RhythmGame({ level, onFinish, fx }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RhythmEngine | null>(null);
  const [hud, setHud] = useState<RhythmHudSnapshot>({
    score: 0,
    rivalScore: 0,
    combo: 0,
    meter: 50,
    progress: 0,
    mult: 1,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RhythmEngine(canvas, level, fx, onFinish, setHud);
    engineRef.current = engine;

    const onDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const lane = KEY_TO_LANE[e.code];
      if (lane !== undefined) {
        e.preventDefault();
        engine.pressLane(lane);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const lane = KEY_TO_LANE[e.code];
      if (lane !== undefined) {
        engine.releaseLane(lane);
      }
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
      {/* Compact score ribbon */}
      <div className="pointer-events-none z-10 flex items-center justify-center gap-3 px-4 pt-1 sm:gap-6">
        <div className="glass flex items-center gap-2 rounded-full px-3.5 py-1">
          <span className="font-mono text-[9px] tracking-[0.18em] text-blush uppercase">Devii</span>
          <span className="font-mono text-sm font-bold text-champagne">{fmtInt(hud.score)}</span>
        </div>
        <div className="glass flex items-center gap-2 rounded-full px-3 py-1">
          <span className="font-mono text-[10px] font-bold text-rosegold">×{hud.mult}</span>
          <span className="h-3 w-px bg-white/15" />
          <span className="font-mono text-[10px] text-champagne/70">{Math.round(hud.progress * 100)}%</span>
        </div>
        <div className="glass flex items-center gap-2 rounded-full px-3.5 py-1">
          <span className="font-mono text-[9px] tracking-[0.18em] text-bot uppercase">Bot</span>
          <span className="font-mono text-sm font-bold text-champagne/80">{fmtInt(hud.rivalScore)}</span>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="h-full w-full flex-1 touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          engineRef.current?.pointerDown(e.pointerId, e.clientX, e.clientY);
        }}
        onPointerUp={(e) => engineRef.current?.pointerUp(e.pointerId)}
        onPointerCancel={(e) => engineRef.current?.pointerUp(e.pointerId)}
      />
    </div>
  );
}
