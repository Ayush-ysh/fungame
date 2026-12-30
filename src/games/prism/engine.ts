import type { LevelResult, ShellFx } from '../../types';
import { sfx } from '../../audio/sfx';
import { createSurface, drawGlow, roundRect, startLoop, type Surface } from '../../lib/canvas';
import { clamp, fmtInt } from '../../lib/math';
import { Particles } from '../../lib/particles';
import { ARENA_H, ARENA_W, PRISM_LEVELS, type MovingBumper, type PrismLevel, type Vec2 } from './levels';

export interface PrismHudSnapshot {
  shotsLeft: number;
  maxShots: number;
  parShots: number;
  crystalsLeft: number;
  totalCrystals: number;
  score: number;
  rivalScore: number;
  elapsedSec: number;
}

interface SegHit {
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  kind: 'mirror' | 'absorber' | 'bumper' | 'wall';
}

interface PortalHit {
  t: number;
  x: number;
  y: number;
  exitX: number;
  exitY: number;
  color: string;
}

interface TraceEvent {
  type: 'bounce' | 'portal' | 'absorb' | 'crystal';
  x: number;
  y: number;
  dist: number;
  crystalId?: number;
  color?: string;
}

interface TraceResult {
  polylines: Vec2[][];
  totalDist: number;
  events: TraceEvent[];
}

interface ActiveBeam {
  trace: TraceResult;
  progress: number; // distance traveled
  speed: number;
  firedEvents: Set<number>;
  fade: number;
}

function bumperSegment(b: MovingBumper, time: number) {
  const cx = b.cx + Math.sin(time * b.speed + b.phase) * b.ax;
  const cy = b.cy + Math.sin(time * b.speed + b.phase) * b.ay;
  const dx = Math.cos(b.angle) * (b.length / 2);
  const dy = Math.sin(b.angle) * (b.length / 2);
  return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, cx, cy };
}

function raySegment(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { t: number; x: number; y: number; nx: number; ny: number } | null {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = x1 - ox;
  const qpy = y1 - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;
  if (t > 1.5 && u >= 0 && u <= 1) {
    const len = Math.hypot(sx, sy) || 1;
    let nx = -sy / len;
    let ny = sx / len;
    if (nx * dx + ny * dy > 0) {
      nx = -nx;
      ny = -ny;
    }
    return { t, x: ox + dx * t, y: oy + dy * t, nx, ny };
  }
  return null;
}

function rayCircle(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  r: number,
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / 2;
  if (t1 > 1.5) return t1;
  const t2 = (-b + disc) / 2;
  if (t2 > 1.5) return t2;
  return null;
}

export class PrismEngine {
  private surface: Surface;
  private level: PrismLevel;
  private fx: ShellFx;
  private onFinish: (r: LevelResult) => void;
  private onHud?: (s: PrismHudSnapshot) => void;
  private particles = new Particles();
  private stopLoop: () => void;

  private time = 0;
  private elapsed = 0;
  private hitStop = 0;
  private finished = false;
  private aimAngle = -Math.PI / 4;
  private aiming = false;
  private keys = { left: false, right: false };

  private aliveCrystals = new Set<number>();
  private shotsUsed = 0;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private activeBeam: ActiveBeam | null = null;
  private hudTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    levelNum: number,
    fx: ShellFx,
    onFinish: (r: LevelResult) => void,
    onHud?: (s: PrismHudSnapshot) => void,
  ) {
    this.surface = createSurface(canvas, 2.5);
    this.level = PRISM_LEVELS[Math.min(PRISM_LEVELS.length - 1, Math.max(0, levelNum - 1))];
    this.fx = fx;
    this.onFinish = onFinish;
    this.onHud = onHud;
    this.level.crystals.forEach((c) => this.aliveCrystals.add(c.id));

    // Initial friendly aim toward first crystal
    const c0 = this.level.crystals[0];
    if (c0) {
      this.aimAngle = Math.atan2(c0.y - this.level.emitter.y, c0.x - this.level.emitter.x);
    }
    this.stopLoop = startLoop((dt) => this.step(dt));
  }

  dispose() {
    this.stopLoop();
    this.surface.dispose();
  }

  private viewport() {
    const { w, h } = this.surface;
    const pad = 16;
    const scale = Math.min((w - pad * 2) / ARENA_W, (h - pad * 2) / ARENA_H);
    const ox = (w - ARENA_W * scale) / 2;
    const oy = (h - ARENA_H * scale) / 2;
    return { w, h, scale, ox, oy };
  }

  private toArena(clientX: number, clientY: number): Vec2 {
    const rect = this.surface.canvas.getBoundingClientRect();
    const vp = this.viewport();
    return {
      x: (clientX - rect.left - vp.ox) / vp.scale,
      y: (clientY - rect.top - vp.oy) / vp.scale,
    };
  }

  setKey(dir: 'left' | 'right', down: boolean) {
    this.keys[dir] = down;
  }

  nudgeAim(deltaRad: number) {
    if (this.finished || this.activeBeam) return;
    this.aimAngle += deltaRad;
  }

  pointerDown(clientX: number, clientY: number) {
    if (this.finished || this.activeBeam) return;
    this.aiming = true;
    const p = this.toArena(clientX, clientY);
    this.aimAngle = Math.atan2(p.y - this.level.emitter.y, p.x - this.level.emitter.x);
  }

  pointerMove(clientX: number, clientY: number) {
    if (this.finished || !this.aiming || this.activeBeam) return;
    const p = this.toArena(clientX, clientY);
    this.aimAngle = Math.atan2(p.y - this.level.emitter.y, p.x - this.level.emitter.x);
  }

  pointerUp() {
    // Keep aim locked on release — zero finger-lift jitter on phones!
    this.aiming = false;
  }

  fire() {
    if (this.finished || this.activeBeam || this.shotsUsed >= this.level.maxShots) return;
    this.shotsUsed++;
    sfx.laser();
    const trace = this.traceRay(this.level.emitter.x, this.level.emitter.y, this.aimAngle, 8, true);
    this.activeBeam = {
      trace,
      progress: 0,
      speed: 1450,
      firedEvents: new Set(),
      fade: 1,
    };
    this.fx.shake(3.5);
  }

  private traceRay(startX: number, startY: number, angle: number, maxBounces: number, includeCrystals: boolean): TraceResult {
    let ox = startX;
    let oy = startY;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    let totalDist = 0;

    const polylines: Vec2[][] = [[{ x: ox, y: oy }]];
    const events: TraceEvent[] = [];
    const hitCrystalIds = new Set<number>();

    const walls = [
      { x1: 12, y1: 12, x2: ARENA_W - 12, y2: 12 },
      { x1: ARENA_W - 12, y1: 12, x2: ARENA_W - 12, y2: ARENA_H - 12 },
      { x1: ARENA_W - 12, y1: ARENA_H - 12, x2: 12, y2: ARENA_H - 12 },
      { x1: 12, y1: ARENA_H - 12, x2: 12, y2: 12 },
    ];

    for (let bounce = 0; bounce <= maxBounces; bounce++) {
      let segHit: SegHit | null = null;
      const checkSeg = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        kind: SegHit['kind'],
      ) => {
        const h = raySegment(ox, oy, dx, dy, x1, y1, x2, y2);
        if (h && (!segHit || h.t < segHit.t)) {
          segHit = { ...h, kind };
        }
      };

      for (const m of this.level.mirrors) {
        checkSeg(m.x1, m.y1, m.x2, m.y2, m.kind === 'absorber' ? 'absorber' : 'mirror');
      }
      for (const b of this.level.bumpers) {
        const s = bumperSegment(b, this.time);
        checkSeg(s.x1, s.y1, s.x2, s.y2, 'bumper');
      }
      for (const w of walls) {
        checkSeg(w.x1, w.y1, w.x2, w.y2, 'wall');
      }

      let portalHit: PortalHit | null = null;
      for (const p of this.level.portals) {
        const ta = rayCircle(ox, oy, dx, dy, p.ax, p.ay, p.radius);
        if (ta !== null && (!portalHit || ta < portalHit.t)) {
          portalHit = { t: ta, x: ox + dx * ta, y: oy + dy * ta, exitX: p.bx, exitY: p.by, color: p.color };
        }
        const tb = rayCircle(ox, oy, dx, dy, p.bx, p.by, p.radius);
        if (tb !== null && (!portalHit || tb < portalHit.t)) {
          portalHit = { t: tb, x: ox + dx * tb, y: oy + dy * tb, exitX: p.ax, exitY: p.ay, color: p.color };
        }
      }

      const segT = segHit ? (segHit as SegHit).t : Infinity;
      const porT = portalHit ? portalHit.t : Infinity;
      const limitT = Math.min(segT, porT, 1600);

      // Piercing crystal checks along this segment
      if (includeCrystals) {
        const cHits: { t: number; id: number; x: number; y: number; color: string }[] = [];
        for (const c of this.level.crystals) {
          if (!this.aliveCrystals.has(c.id) || hitCrystalIds.has(c.id)) continue;
          const tc = rayCircle(ox, oy, dx, dy, c.x, c.y, c.r + 4);
          if (tc !== null && tc < limitT) {
            cHits.push({ t: tc, id: c.id, x: c.x, y: c.y, color: c.color });
          }
        }
        cHits.sort((a, b) => a.t - b.t);
        for (const ch of cHits) {
          hitCrystalIds.add(ch.id);
          events.push({ type: 'crystal', x: ch.x, y: ch.y, dist: totalDist + ch.t, crystalId: ch.id, color: ch.color });
        }
      }

      if (portalHit && porT < segT) {
        polylines[polylines.length - 1].push({ x: portalHit.x, y: portalHit.y });
        totalDist += porT;
        events.push({ type: 'portal', x: portalHit.x, y: portalHit.y, dist: totalDist, color: portalHit.color });
        ox = portalHit.exitX + dx * 32;
        oy = portalHit.exitY + dy * 32;
        polylines.push([{ x: ox, y: oy }]);
        continue;
      }

      if (segHit) {
        const sh = segHit as SegHit;
        polylines[polylines.length - 1].push({ x: sh.x, y: sh.y });
        totalDist += sh.t;
        if (sh.kind === 'absorber') {
          events.push({ type: 'absorb', x: sh.x, y: sh.y, dist: totalDist });
          break;
        }
        events.push({ type: 'bounce', x: sh.x, y: sh.y, dist: totalDist, color: sh.kind === 'bumper' ? '#7fd1ff' : '#f7e7ce' });
        const dot = dx * sh.nx + dy * sh.ny;
        dx = dx - 2 * dot * sh.nx;
        dy = dy - 2 * dot * sh.ny;
        ox = sh.x + sh.nx * 2;
        oy = sh.y + sh.ny * 2;
        continue;
      }

      break;
    }

    return { polylines, totalDist, events };
  }

  private step(dt: number) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.draw();
      return;
    }

    this.time += dt;
    if (!this.finished) this.elapsed += dt;

    if (this.keys.left) this.aimAngle -= 1.45 * dt;
    if (this.keys.right) this.aimAngle += 1.45 * dt;

    if (this.activeBeam) {
      const b = this.activeBeam;
      if (b.progress < b.trace.totalDist) {
        b.progress = Math.min(b.trace.totalDist, b.progress + b.speed * dt);
        let bouncesSoFar = 0;
        b.trace.events.forEach((ev, idx) => {
          if (ev.type === 'bounce') bouncesSoFar++;
          if (ev.dist <= b.progress && !b.firedEvents.has(idx)) {
            b.firedEvents.add(idx);
            if (ev.type === 'crystal' && ev.crystalId !== undefined) {
              this.aliveCrystals.delete(ev.crystalId);
              this.combo++;
              if (this.combo > this.maxCombo) this.maxCombo = this.combo;
              this.score += 450 + bouncesSoFar * 180 + (this.combo - 1) * 100;
              sfx.shatter(this.aliveCrystals.size === 0);
              this.hitStop = 0.048;
              this.fx.shake(this.aliveCrystals.size === 0 ? 10 : 6);
              this.fx.flash('rgba(247,231,206,0.18)');
              this.particles.burst(ev.x, ev.y, {
                count: 26,
                colors: [ev.color ?? '#ff6f91', '#f7e7ce', '#ffffff'],
                speed: [90, 360],
                size: [3, 7],
                life: [0.45, 1.05],
                shape: 'shard',
                gravity: 220,
              });
              this.particles.ring(ev.x, ev.y, ev.color ?? '#ff6f91', 42, 0.45);
            } else if (ev.type === 'bounce') {
              sfx.ricochet(bouncesSoFar);
              this.particles.burst(ev.x, ev.y, {
                count: 10,
                colors: [ev.color ?? '#f7e7ce', '#e8b4a0'],
                speed: [60, 200],
                size: [1.8, 3.5],
                life: [0.22, 0.5],
                shape: 'spark',
              });
            } else if (ev.type === 'portal') {
              sfx.portal();
              this.particles.ring(ev.x, ev.y, ev.color ?? '#7fd1ff', 36, 0.4);
            } else if (ev.type === 'absorb') {
              sfx.fizzle();
              this.particles.burst(ev.x, ev.y, {
                count: 14,
                colors: ['#7a1a33', '#ff6f91'],
                speed: [40, 140],
                size: [2, 4],
                life: [0.3, 0.6],
                shape: 'dot',
              });
            }
          }
        });
      } else {
        b.fade -= dt * 2.1;
        if (b.fade <= 0) {
          this.activeBeam = null;
          if (this.aliveCrystals.size === 0) {
            this.finish(true);
          } else if (this.shotsUsed >= this.level.maxShots) {
            this.finish(false);
          } else {
            this.combo = 0;
          }
        }
      }
    }

    this.particles.update(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08 && this.onHud) {
      this.hudTimer = 0;
      this.onHud({
        shotsLeft: this.level.maxShots - this.shotsUsed,
        maxShots: this.level.maxShots,
        parShots: this.level.parShots,
        crystalsLeft: this.aliveCrystals.size,
        totalCrystals: this.level.crystals.length,
        score: Math.round(this.score),
        rivalScore: this.level.rivalScore,
        elapsedSec: this.elapsed,
      });
    }

    this.draw();
  }

  private finish(won: boolean) {
    if (this.finished) return;
    this.finished = true;
    const shotsUnused = this.level.maxShots - this.shotsUsed;
    const timeBonus = won ? Math.max(0, Math.round((this.level.parTimeSec - this.elapsed) * 35)) : 0;
    const finalScore = Math.round(this.score + (won ? shotsUnused * 320 + timeBonus : 0));
    const underPar = won && this.shotsUsed <= this.level.parShots;
    const diff = finalScore - this.level.rivalScore;
    const margin = underPar
      ? `Par ${this.shotsUsed}/${this.level.parShots}!`
      : `${diff >= 0 ? '+' : ''}${fmtInt(diff)} pts`;

    window.setTimeout(() => {
      this.onFinish({
        gameId: 'prism',
        level: this.level.level,
        won,
        score: finalScore,
        rivalScore: this.level.rivalScore,
        combo: this.maxCombo,
        timeMs: Math.round(this.elapsed * 1000),
        margin,
        stats: [
          { label: 'Shots', value: `${this.shotsUsed}/${this.level.maxShots}` },
          { label: 'Par', value: `${this.level.parShots}` },
          { label: 'Left', value: `${this.aliveCrystals.size}` },
        ],
        flags: underPar ? ['underPar'] : [],
      });
    }, 340);
  }

  private draw() {
    const { ctx } = this.surface;
    const vp = this.viewport();
    ctx.clearRect(0, 0, vp.w, vp.h);

    ctx.save();
    ctx.translate(vp.ox, vp.oy);
    ctx.scale(vp.scale, vp.scale);

    // Arena frame
    roundRect(ctx, 10, 10, ARENA_W - 20, ARENA_H - 20, 26);
    const bg = ctx.createRadialGradient(ARENA_W / 2, ARENA_H / 2, 40, ARENA_W / 2, ARENA_H / 2, 620);
    bg.addColorStop(0, 'rgba(48,14,25,0.82)');
    bg.addColorStop(1, 'rgba(18,6,9,0.94)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(247,231,206,0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Subtle polar grid
    ctx.strokeStyle = 'rgba(247,231,206,0.035)';
    ctx.lineWidth = 1;
    for (let x = 100; x < ARENA_W; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x, ARENA_H - 12);
      ctx.stroke();
    }
    for (let y = 100; y < ARENA_H; y += 100) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(ARENA_W - 12, y);
      ctx.stroke();
    }

    // Portals
    for (const p of this.level.portals) {
      for (const [px, py] of [
        [p.ax, p.ay],
        [p.bx, p.by],
      ]) {
        drawGlow(ctx, px, py, p.radius * 2.2, p.color, 0.35);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(this.time * 1.8);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = `${p.color}28`;
        ctx.beginPath();
        ctx.arc(px, py, p.radius - 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mirrors & absorbers
    for (const m of this.level.mirrors) {
      const abs = m.kind === 'absorber';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = abs ? 'rgba(122,26,51,0.85)' : '#f7e7ce';
      ctx.lineWidth = abs ? 10 : 7;
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
      ctx.strokeStyle = abs ? '#ff6f91' : '#e8b4a0';
      ctx.lineWidth = abs ? 2 : 3;
      ctx.setLineDash(abs ? [8, 6] : []);
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Moving bumpers
    for (const b of this.level.bumpers) {
      const s = bumperSegment(b, this.time);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(127,209,255,0.28)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.strokeStyle = '#7fd1ff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Target crystals
    for (const c of this.level.crystals) {
      if (!this.aliveCrystals.has(c.id)) continue;
      const pulse = 1 + Math.sin(this.time * 4 + c.id) * 0.08;
      drawGlow(ctx, c.x, c.y, c.r * 2.4 * pulse, c.color, 0.42);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(this.time * 0.5 + c.id);
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.moveTo(0, -c.r);
      ctx.lineTo(c.r * 0.78, 0);
      ctx.lineTo(0, c.r);
      ctx.lineTo(-c.r * 0.78, 0);
      ctx.closePath();
      const cg = ctx.createLinearGradient(-c.r, -c.r, c.r, c.r);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.45, c.color);
      cg.addColorStop(1, '#581529');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = '#f7e7ce';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Live dotted aiming sightline
    if (!this.activeBeam && !this.finished) {
      const preview = this.traceRay(this.level.emitter.x, this.level.emitter.y, this.aimAngle, 3, false);
      ctx.save();
      ctx.strokeStyle = 'rgba(247,231,206,0.52)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -this.time * 48;
      for (const poly of preview.polylines) {
        if (poly.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active firing laser beam
    if (this.activeBeam) {
      const b = this.activeBeam;
      let rem = b.progress;
      ctx.save();
      ctx.globalAlpha = clamp(b.fade, 0, 1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      let headX = this.level.emitter.x;
      let headY = this.level.emitter.y;

      for (const poly of b.trace.polylines) {
        if (rem <= 0 || poly.length < 2) break;
        const pts: Vec2[] = [poly[0]];
        for (let i = 1; i < poly.length; i++) {
          const segLen = Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y);
          if (rem >= segLen) {
            pts.push(poly[i]);
            rem -= segLen;
            headX = poly[i].x;
            headY = poly[i].y;
          } else {
            const t = segLen > 0 ? rem / segLen : 0;
            headX = poly[i - 1].x + (poly[i].x - poly[i - 1].x) * t;
            headY = poly[i - 1].y + (poly[i].y - poly[i - 1].y) * t;
            pts.push({ x: headX, y: headY });
            rem = 0;
            break;
          }
        }
        // Wide rose-gold glow
        ctx.strokeStyle = '#ff6f91';
        ctx.lineWidth = 12;
        ctx.globalAlpha = 0.28 * clamp(b.fade, 0, 1);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
        // Crisp champagne core
        ctx.strokeStyle = '#fff6e8';
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = clamp(b.fade, 0, 1);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }

      if (b.progress < b.trace.totalDist) {
        drawGlow(ctx, headX, headY, 32, '#fff6e8', 0.9);
      }
      ctx.restore();
    }

    // Emitter cannon
    const em = this.level.emitter;
    drawGlow(ctx, em.x, em.y, 44, '#e8b4a0', 0.35);
    ctx.save();
    ctx.translate(em.x, em.y);
    ctx.rotate(this.aimAngle);
    roundRect(ctx, -6, -7, 30, 14, 5);
    ctx.fillStyle = '#e8b4a0';
    ctx.fill();
    ctx.strokeStyle = '#fff6e8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#240912';
    ctx.beginPath();
    ctx.arc(em.x, em.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f7e7ce';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ff6f91';
    ctx.beginPath();
    ctx.arc(em.x, em.y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Particles in arena space
    this.particles.draw(ctx);

    ctx.restore();
  }
}
