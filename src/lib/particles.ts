import { TAU, rand, pick } from './math';
import { heartPath, drawGlow } from './canvas';

export type ParticleShape = 'spark' | 'shard' | 'heart' | 'ring' | 'dot';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: ParticleShape;
  rot: number;
  vr: number;
  drag: number;
  gravity: number;
}

export interface BurstOptions {
  count?: number;
  colors?: readonly string[];
  speed?: [number, number];
  size?: [number, number];
  life?: [number, number];
  shape?: ParticleShape;
  gravity?: number;
  drag?: number;
  angle?: number;
  spread?: number;
}

export const PALETTE_ROSE = ['#ff6f91', '#ffb38a', '#f7e7ce', '#e8b4a0', '#ffd6e0'] as const;

/** Lightweight pooled-ish particle system for all canvas games. */
export class Particles {
  list: Particle[] = [];
  max = 900;

  burst(x: number, y: number, o: BurstOptions = {}) {
    const {
      count = 18,
      colors = PALETTE_ROSE,
      speed = [80, 320],
      size = [1.5, 4],
      life = [0.35, 0.9],
      shape = 'spark',
      gravity = 0,
      drag = 2.2,
      angle = 0,
      spread = TAU,
    } = o;
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.max) this.list.shift();
      const a = angle + (Math.random() - 0.5) * spread;
      const sp = rand(speed[0], speed[1]);
      const l = rand(life[0], life[1]);
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: l,
        max: l,
        size: rand(size[0], size[1]),
        color: pick(colors),
        shape,
        rot: Math.random() * TAU,
        vr: rand(-8, 8),
        drag,
        gravity,
      });
    }
  }

  ring(x: number, y: number, color: string, size = 30, life = 0.45) {
    this.list.push({ x, y, vx: 0, vy: 0, life, max: life, size, color, shape: 'ring', rot: 0, vr: 0, drag: 0, gravity: 0 });
  }

  update(dt: number) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) {
        L.splice(i, 1);
        continue;
      }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const t = p.life / p.max;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      switch (p.shape) {
        case 'spark': {
          const len = Math.min(18, Math.hypot(p.vx, p.vy) * 0.035) + p.size;
          const a = Math.atan2(p.vy, p.vx);
          ctx.lineWidth = p.size * t;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - Math.cos(a) * len, p.y - Math.sin(a) * len);
          ctx.stroke();
          break;
        }
        case 'shard': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          const s = p.size * (0.5 + t * 0.5);
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.6);
          ctx.lineTo(s * 0.8, s);
          ctx.lineTo(-s * 0.7, s * 0.6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'heart': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.rot) * 0.4);
          heartPath(ctx, 0, -p.size * 0.5, p.size * 1.4);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'ring': {
          const prog = 1 - t;
          ctx.globalAlpha = t * 0.9;
          ctx.lineWidth = 3 * t + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.3 + prog * 1.4), 0, TAU);
          ctx.stroke();
          break;
        }
        case 'dot': {
          drawGlow(ctx, p.x, p.y, p.size * 3, p.color, Math.min(1, t * 1.5));
          break;
        }
      }
    }
    ctx.restore();
  }
}
