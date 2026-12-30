/** DPR-aware canvas surface that tracks its CSS box via ResizeObserver. */
export interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
  dispose(): void;
}

export function createSurface(canvas: HTMLCanvasElement, maxDpr = 2.5): Surface {
  const ctx = canvas.getContext('2d', { alpha: true })!;
  const s: Surface = {
    canvas,
    ctx,
    w: 1,
    h: 1,
    dpr: 1,
    dispose: () => ro.disconnect(),
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    s.w = Math.max(1, r.width);
    s.h = Math.max(1, r.height);
    s.dpr = dpr;
    canvas.width = Math.max(1, Math.round(s.w * dpr));
    canvas.height = Math.max(1, Math.round(s.h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  return s;
}

/** Fixed-cap rAF loop. dt is clamped so tab switches never explode physics. */
export function startLoop(step: (dt: number, now: number) => void): () => void {
  let raf = 0;
  let last = performance.now();
  let alive = true;
  const frame = (now: number) => {
    if (!alive) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    step(dt, now);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    alive = false;
    cancelAnimationFrame(raf);
  };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size / 16;
  ctx.beginPath();
  ctx.moveTo(x, y + 4 * s);
  ctx.bezierCurveTo(x, y + 2 * s, x - 2 * s, y - 4 * s, x - 7 * s, y - 4 * s);
  ctx.bezierCurveTo(x - 14 * s, y - 4 * s, x - 14 * s, y + 5 * s, x - 14 * s, y + 5 * s);
  ctx.bezierCurveTo(x - 14 * s, y + 10 * s, x - 8 * s, y + 15 * s, x, y + 20 * s);
  ctx.bezierCurveTo(x + 8 * s, y + 15 * s, x + 14 * s, y + 10 * s, x + 14 * s, y + 5 * s);
  ctx.bezierCurveTo(x + 14 * s, y + 5 * s, x + 14 * s, y - 4 * s, x + 7 * s, y - 4 * s);
  ctx.bezierCurveTo(x + 2 * s, y - 4 * s, x, y + 2 * s, x, y + 4 * s);
  ctx.closePath();
}

/** Cached soft radial glow sprite — far cheaper than shadowBlur per-particle. */
const glowCache = new Map<string, HTMLCanvasElement>();
export function glowSprite(color: string, size = 64): HTMLCanvasElement {
  const key = `${color}|${size}`;
  let c = glowCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, color);
  grd.addColorStop(0.25, color + 'aa');
  grd.addColorStop(1, color + '00');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  glowCache.set(key, c);
  return c;
}

export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 1) {
  const spr = glowSprite(color);
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}
