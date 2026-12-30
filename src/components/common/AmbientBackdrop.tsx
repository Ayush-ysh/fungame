import { useEffect, useRef } from 'react';
import { createSurface, startLoop, drawGlow } from '../../lib/canvas';
import { rand } from '../../lib/math';

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  color: string;
  depth: number;
  phase: number;
}

const COLORS = ['#f7e7ce', '#e8b4a0', '#ff6f91', '#d9a86c'];

export function AmbientBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const s = createSurface(canvas, 2);
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    const onMove = (e: PointerEvent) => {
      pointer.tx = e.clientX / Math.max(1, window.innerWidth);
      pointer.ty = e.clientY / Math.max(1, window.innerHeight);
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const embers: Ember[] = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: rand(-0.006, 0.006),
      vy: rand(-0.018, -0.005),
      r: rand(1.4, 3.8),
      a: rand(0.18, 0.55),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      depth: rand(0.35, 1),
      phase: Math.random() * Math.PI * 2,
    }));

    let time = 0;
    const stop = startLoop((dt) => {
      time += dt;
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);

      const { ctx, w, h } = s;
      ctx.clearRect(0, 0, w, h);

      // Base velvet cherry gradient
      const bg = ctx.createRadialGradient(
        w * (0.5 + (pointer.x - 0.5) * 0.1),
        h * (0.28 + (pointer.y - 0.5) * 0.1),
        0,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.85,
      );
      bg.addColorStop(0, '#36101d');
      bg.addColorStop(0.42, '#1a070d');
      bg.addColorStop(1, '#120609');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle rose-gold / cyan opposite-side aura
      drawGlow(ctx, w * 0.15, h * 0.78, Math.max(w, h) * 0.32, '#ff6f91', 0.075);
      drawGlow(ctx, w * 0.86, h * 0.22, Math.max(w, h) * 0.28, '#d9a86c', 0.06);

      // Delicate geometric diamond lattice with subtle parallax
      const step = 92;
      const ox = ((pointer.x - 0.5) * -18) % step;
      const oy = ((pointer.y - 0.5) * -14) % step;
      ctx.save();
      ctx.strokeStyle = 'rgba(247, 231, 206, 0.028)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = ox - step; x < w + step * 2; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h * 0.55, h);
        ctx.moveTo(x, 0);
        ctx.lineTo(x - h * 0.55, h);
      }
      ctx.stroke();
      ctx.restore();

      // Floating embers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const e of embers) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y < -0.05) {
          e.y = 1.05;
          e.x = Math.random();
        }
        if (e.x < -0.05) e.x = 1.05;
        if (e.x > 1.05) e.x = -0.05;
        const px = e.x * w + (pointer.x - 0.5) * -28 * e.depth;
        const py = e.y * h + (pointer.y - 0.5) * -18 * e.depth;
        const twinkle = 0.65 + 0.35 * Math.sin(time * 2.1 + e.phase);
        drawGlow(ctx, px, py, e.r * 5.2, e.color, e.a * twinkle * 0.55);
        ctx.globalAlpha = e.a * twinkle;
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(px, py, e.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    return () => {
      window.removeEventListener('pointermove', onMove);
      stop();
      s.dispose();
    };
  }, []);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0 h-full w-full" aria-hidden="true" />;
}
