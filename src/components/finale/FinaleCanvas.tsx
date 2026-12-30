import { useEffect, useRef } from 'react';
import { finale } from '../../data/finale';
import { sfx } from '../../audio/sfx';
import { createSurface, drawGlow, startLoop } from '../../lib/canvas';
import { pick, rand, TAU } from '../../lib/math';

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface Lantern {
  x: number;
  y: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  scale: number;
  depth: number;
}

interface Shell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  isHeart: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  targetX?: number;
  targetY?: number;
  constellation?: boolean;
}

const COLORS = ['#ff6f91', '#f7e7ce', '#e8b4a0', '#ffb38a', '#ffd6e0'];

function samplePhrasePoints(text: string, w: number, h: number): { x: number; y: number }[] {
  const off = document.createElement('canvas');
  const ow = Math.min(900, Math.max(360, Math.round(w * 0.86)));
  const oh = 160;
  off.width = ow;
  off.height = oh;
  const g = off.getContext('2d')!;
  const fontSize = Math.min(92, Math.max(38, Math.floor((ow / Math.max(5, text.length)) * 1.15)));
  g.clearRect(0, 0, ow, oh);
  g.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(text, ow / 2, oh / 2);

  const img = g.getImageData(0, 0, ow, oh).data;
  const step = w < 640 ? 6 : 7;
  const pts: { x: number; y: number }[] = [];
  const ox = (w - ow) / 2;
  const oy = Math.max(66, h * 0.14);
  for (let y = 0; y < oh; y += step) {
    for (let x = 0; x < ow; x += step) {
      if (img[(y * ow + x) * 4 + 3] > 140) {
        pts.push({ x: ox + x, y: oy + y });
      }
    }
  }
  // Cap count to keep silky 60 FPS
  if (pts.length > 340) {
    const stride = Math.ceil(pts.length / 340);
    return pts.filter((_, i) => i % stride === 0);
  }
  return pts;
}

export function FinaleCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const s = createSurface(canvas, 2);

    const stars: Star[] = Array.from({ length: 130 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.85,
      r: rand(0.6, 1.8),
      phase: Math.random() * TAU,
      speed: rand(1.1, 3.2),
    }));

    const spawnLantern = (randomY: boolean): Lantern => {
      const depth = rand(0.35, 1);
      return {
        x: Math.random() * s.w,
        y: randomY ? Math.random() * s.h : s.h + rand(30, 120),
        vy: rand(18, 42) * depth,
        swayAmp: rand(14, 34) * depth,
        swayFreq: rand(0.4, 0.9),
        phase: Math.random() * TAU,
        scale: 0.55 + depth * 0.75,
        depth,
      };
    };

    const lanterns: Lantern[] = Array.from({ length: 28 }, () => spawnLantern(true));
    const shells: Shell[] = [];
    const sparks: Spark[] = [];

    const launchFirework = (x?: number, targetY?: number, isHeart = true) => {
      const lx = x ?? rand(s.w * 0.16, s.w * 0.84);
      const ty = targetY ?? rand(s.h * 0.18, s.h * 0.42);
      shells.push({
        x: lx,
        y: s.h + 10,
        vx: (Math.random() - 0.5) * 40,
        vy: -Math.sqrt(2 * 360 * Math.max(120, s.h - ty)),
        targetY: ty,
        color: pick(COLORS),
        isHeart,
      });
      sfx.launch();
    };

    const burstShell = (sh: Shell) => {
      sfx.firework(0.55);
      const count = sh.isHeart ? 56 : 44;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        let vx: number;
        let vy: number;
        if (sh.isHeart) {
          // Parametric heart curve
          const hx = 16 * Math.pow(Math.sin(a), 3);
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          const mag = rand(7.5, 9.6);
          vx = hx * mag;
          vy = hy * mag;
        } else {
          const sp = rand(90, 210);
          vx = Math.cos(a) * sp;
          vy = Math.sin(a) * sp;
        }
        const life = rand(1.1, 2.0);
        sparks.push({
          x: sh.x,
          y: sh.y,
          vx,
          vy,
          life,
          max: life,
          size: rand(1.8, 3.4),
          color: Math.random() < 0.35 ? '#fff6e8' : sh.color,
        });
      }
    };

    let phraseIndex = 0;
    const triggerConstellation = () => {
      const text = finale.constellation[phraseIndex % finale.constellation.length];
      phraseIndex++;
      const pts = samplePhrasePoints(text, s.w, s.h);
      const cx = s.w / 2;
      const cy = Math.max(120, s.h * 0.24);
      sfx.firework(0.6);
      for (const pt of pts) {
        const life = rand(3.6, 4.6);
        sparks.push({
          x: cx + rand(-40, 40),
          y: cy + rand(-20, 20),
          vx: 0,
          vy: 0,
          targetX: pt.x,
          targetY: pt.y,
          life,
          max: life,
          size: rand(1.4, 2.5),
          color: Math.random() < 0.4 ? '#f7e7ce' : '#ff9bb4',
          constellation: true,
        });
      }
    };

    const onClick = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      lanterns.push({
        x: px,
        y: py,
        vy: rand(26, 44),
        swayAmp: rand(14, 26),
        swayFreq: rand(0.5, 0.9),
        phase: Math.random() * TAU,
        scale: rand(0.85, 1.1),
        depth: 1,
      });
      if (lanterns.length > 44) lanterns.shift();
      launchFirework(px, Math.min(py, s.h * 0.48), Math.random() < 0.78);
    };
    canvas.addEventListener('pointerdown', onClick);

    let time = 0;
    let nextFirework = 0.7;
    let nextPhrase = 1.2;

    const stop = startLoop((dt) => {
      time += dt;
      nextFirework -= dt;
      nextPhrase -= dt;

      if (nextFirework <= 0) {
        launchFirework(undefined, undefined, Math.random() < 0.72);
        nextFirework = rand(1.5, 2.8);
      }
      if (nextPhrase <= 0) {
        triggerConstellation();
        nextPhrase = 5.4;
      }

      const { ctx, w, h } = s;
      // Rich midnight sky with subtle rose-plum aurora
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0c0307');
      sky.addColorStop(0.52, '#1f0811');
      sky.addColorStop(1, '#310d19');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      drawGlow(ctx, w * 0.28, h * 0.28, Math.max(w, h) * 0.36, '#ff6f91', 0.08);
      drawGlow(ctx, w * 0.74, h * 0.35, Math.max(w, h) * 0.32, '#d9a86c', 0.07);

      // Twinkling stars
      for (const st of stars) {
        const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * st.speed + st.phase));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#fff6e8';
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Sky lanterns
      for (const l of lanterns) {
        l.y -= l.vy * dt;
        const lx = l.x + Math.sin(time * l.swayFreq + l.phase) * l.swayAmp;
        if (l.y < -80) {
          Object.assign(l, spawnLantern(false));
          continue;
        }
        const lw = 22 * l.scale;
        const lh = 28 * l.scale;
        const flicker = 0.88 + 0.12 * Math.sin(time * 9 + l.phase);

        drawGlow(ctx, lx, l.y, lw * 2.4, '#ffae66', 0.28 * l.depth * flicker);

        ctx.save();
        ctx.globalAlpha = 0.45 + 0.5 * l.depth;
        ctx.translate(lx, l.y);
        ctx.rotate(Math.sin(time * l.swayFreq + l.phase) * 0.06);

        const lg = ctx.createLinearGradient(0, -lh / 2, 0, lh / 2);
        lg.addColorStop(0, '#c86a52');
        lg.addColorStop(0.55, '#ffba75');
        lg.addColorStop(1, '#fff3d1');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(-lw * 0.38, -lh * 0.5);
        ctx.quadraticCurveTo(-lw * 0.62, 0, -lw * 0.28, lh * 0.5);
        ctx.lineTo(lw * 0.28, lh * 0.5);
        ctx.quadraticCurveTo(lw * 0.62, 0, lw * 0.38, -lh * 0.5);
        ctx.closePath();
        ctx.fill();

        // Rim & warm flame dot
        ctx.fillStyle = '#fff9eb';
        ctx.beginPath();
        ctx.arc(0, lh * 0.34, lw * 0.15 * flicker, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // Shells
      for (let i = shells.length - 1; i >= 0; i--) {
        const sh = shells[i];
        sh.vy += 360 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        drawGlow(ctx, sh.x, sh.y, 16, '#fff6e8', 0.85);
        if (sh.vy >= 0 || sh.y <= sh.targetY) {
          burstShell(sh);
          shells.splice(i, 1);
        }
      }

      // Sparks & constellation stars
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= dt;
        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const t = p.life / p.max;
        if (p.constellation && p.targetX !== undefined && p.targetY !== undefined) {
          p.x += (p.targetX - p.x) * Math.min(1, dt * 4.5);
          p.y += (p.targetY - p.y) * Math.min(1, dt * 4.5);
          if (t < 0.25) {
            p.y -= 18 * dt; // gently float upward as it fades into stardust
          }
          const alpha = t > 0.82 ? (1 - t) / 0.18 : t < 0.28 ? t / 0.28 : 1;
          drawGlow(ctx, p.x, p.y, p.size * 3.8, p.color, alpha * 0.7);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#fff6e8';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.65, 0, TAU);
          ctx.fill();
        } else {
          p.vx *= Math.exp(-1.4 * dt);
          p.vy = p.vy * Math.exp(-1.4 * dt) + 85 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.globalAlpha = Math.min(1, t * 1.4);
          drawGlow(ctx, p.x, p.y, p.size * 3.2, p.color, t * 0.65);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.6, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    });

    return () => {
      canvas.removeEventListener('pointerdown', onClick);
      stop();
      s.dispose();
    };
  }, []);

  return <canvas ref={ref} className="fixed inset-0 z-0 h-full w-full cursor-pointer" aria-hidden="true" />;
}
