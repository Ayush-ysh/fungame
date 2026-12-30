import type { LevelResult, ShellFx } from '../../types';
import { sfx } from '../../audio/sfx';
import { createSurface, drawGlow, roundRect, startLoop, type Surface } from '../../lib/canvas';
import { clamp, fmtInt, lerp, rand } from '../../lib/math';
import { Particles } from '../../lib/particles';
import { TUG_LEVELS, type TugLevelConfig } from './levels';

export interface TugHudSnapshot {
  timeLeft: number;
  pull: number; // -1 (Devii wins) .. +1 (Bot wins)
  score: number;
  rivalScore: number;
  streak: number;
  ruleLabel: string;
  surgeActive: boolean;
}

type SignalKind = 'GOLD' | 'ICE' | 'ROSE';
const SIGNAL_COLORS: Record<SignalKind, string> = {
  GOLD: '#f7e7ce',
  ROSE: '#ff6f91',
  ICE: '#7fd1ff',
};

interface Prompt {
  word: SignalKind;
  colorKind: SignalKind;
  isTrue: boolean;
  age: number;
  duration: number;
  resolved: boolean;
}

interface PopText {
  text: string;
  color: string;
  age: number;
  y: number;
}

export class TugEngine {
  private surface: Surface;
  private cfg: TugLevelConfig;
  private fx: ShellFx;
  private onFinish: (r: LevelResult) => void;
  private onHud?: (s: TugHudSnapshot) => void;
  private particles = new Particles();
  private stopLoop: () => void;

  private elapsed = 0;
  private hitStop = 0;
  private finished = false;
  private hudTimer = 0;

  private pull = 0; // -1 Devii, +1 Bot
  private visualPull = 0;
  private score = 0;
  private rivalScore = 0;
  private streak = 0;
  private maxStreak = 0;
  private fakeoutsBitten = 0;
  private cleanReads = 0;
  private goodHits = 0;

  private ruleMode: 'TAP_ROSE_GOLD' | 'TAP_ICE' = 'TAP_ROSE_GOLD';
  private ruleBannerTimer = 0;
  private flipped = false;

  private nextPromptIn = 0.6;
  private prompt: Prompt | null = null;
  private usedSurges = new Set<number>();
  private surgeTimer = 0;
  private surgeTaps = 0;
  private pops: PopText[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    level: number,
    fx: ShellFx,
    onFinish: (r: LevelResult) => void,
    onHud?: (s: TugHudSnapshot) => void,
  ) {
    this.surface = createSurface(canvas, 2.5);
    this.cfg = TUG_LEVELS[Math.min(TUG_LEVELS.length - 1, Math.max(0, level - 1))];
    this.fx = fx;
    this.onFinish = onFinish;
    this.onHud = onHud;
    this.stopLoop = startLoop((dt) => this.step(dt));
  }

  dispose() {
    this.stopLoop();
    this.surface.dispose();
  }

  private ruleLabel() {
    if (this.surgeTimer > 0) return 'OVERDRIVE SURGE · MASH NOW!';
    if (this.cfg.stroop) {
      return this.ruleMode === 'TAP_ROSE_GOLD' ? 'MATCH INK COLOR: GOLD OR ROSE' : 'RULE FLIP · TAP ICE INK ONLY';
    }
    return this.ruleMode === 'TAP_ROSE_GOLD' ? 'TAP GOLD / ROSE · IGNORE ICE' : 'RULE FLIP · TAP ICE ONLY';
  }

  trigger(clientX?: number, clientY?: number) {
    if (this.finished) return;
    const { w, h } = this.surface;
    const cx = w / 2;
    const cy = h * 0.56;

    // Overdrive Surge mash!
    if (this.surgeTimer > 0) {
      this.surgeTaps++;
      this.pull = clamp(this.pull - 0.085, -1, 1);
      this.score += 75;
      sfx.surgeTap(this.surgeTaps);
      this.fx.shake(2.5);
      this.particles.burst(cx, cy, {
        count: 6,
        colors: ['#f7e7ce', '#ff6f91'],
        speed: [80, 260],
        size: [2, 4],
        life: [0.2, 0.45],
        shape: 'spark',
      });
      if (this.pull <= -1) this.finish(true);
      return;
    }

    // If clicked outside shrinking hitbox ring on pointer tap, still allow generous margin
    if (clientX !== undefined && clientY !== undefined && this.prompt && !this.prompt.resolved) {
      const rect = this.surface.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const baseR = Math.min(w, h) * 0.24 * this.cfg.hitboxScale;
      const dist = Math.hypot(px - cx, py - cy);
      if (dist > baseR + 90) {
        return; // Accidental edge tap
      }
    }

    if (!this.prompt || this.prompt.resolved) {
      // Early / phantom tap penalty
      this.pull = clamp(this.pull + 0.045, -1, 1);
      sfx.softTap();
      this.pops.push({ text: 'WAIT', color: '#e8b4a0', age: 0, y: cy - 60 });
      return;
    }

    const p = this.prompt;
    p.resolved = true;

    if (p.isTrue) {
      const speedFactor = clamp(1 - p.age / p.duration, 0.25, 1);
      this.streak++;
      if (this.streak > this.maxStreak) this.maxStreak = this.streak;
      this.goodHits++;
      const gain = 0.14 + speedFactor * 0.09 + Math.min(0.08, this.streak * 0.01);
      this.pull = clamp(this.pull - gain, -1, 1);
      this.score += Math.round(180 + speedFactor * 160 + this.streak * 25);
      sfx.goodTap(this.streak);
      this.hitStop = 0.035;
      this.fx.shake(5.5);
      this.fx.flash('rgba(247,231,206,0.14)');
      this.pops.push({ text: speedFactor > 0.6 ? 'SNAPPED!' : 'PULL!', color: '#f7e7ce', age: 0, y: cy - 75 });
      this.particles.burst(cx, cy, {
        count: 20,
        colors: ['#ff6f91', '#f7e7ce', '#e8b4a0'],
        speed: [90, 320],
        size: [2, 4.5],
        life: [0.3, 0.7],
        shape: 'spark',
      });
    } else {
      // Bit a fakeout!
      this.fakeoutsBitten++;
      this.streak = 0;
      this.pull = clamp(this.pull + 0.2, -1, 1);
      this.rivalScore += 220;
      sfx.fakeout();
      this.fx.shake(9);
      this.fx.flash('rgba(127,209,255,0.22)');
      this.pops.push({ text: 'BLUFFED!', color: '#7fd1ff', age: 0, y: cy - 75 });
    }

    this.prompt = null;
    this.nextPromptIn = rand(this.cfg.minGap, this.cfg.maxGap);
    if (this.pull <= -1) this.finish(true);
    else if (this.pull >= 1) this.finish(false);
  }

  private spawnPrompt() {
    const isFake = Math.random() < this.cfg.fakeoutChance;
    const goodKinds: SignalKind[] = this.ruleMode === 'TAP_ROSE_GOLD' ? ['GOLD', 'ROSE'] : ['ICE'];
    const badKinds: SignalKind[] = this.ruleMode === 'TAP_ROSE_GOLD' ? ['ICE'] : ['GOLD', 'ROSE'];
    const pickFrom = (arr: SignalKind[]) => arr[Math.floor(Math.random() * arr.length)];
    const colorKind = isFake ? pickFrom(badKinds) : pickFrom(goodKinds);
    let word: SignalKind = colorKind;
    if (this.cfg.stroop && Math.random() < 0.72) {
      word = isFake ? pickFrom(goodKinds) : pickFrom(badKinds);
    }
    this.prompt = {
      word,
      colorKind,
      isTrue: !isFake,
      age: 0,
      duration: this.cfg.promptWindow,
      resolved: false,
    };
  }

  private step(dt: number) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.draw();
      return;
    }

    if (!this.finished) {
      this.elapsed += dt;
      if (this.ruleBannerTimer > 0) this.ruleBannerTimer -= dt;

      // Mid-round Rule Flip (levels 3 & 4)
      if (this.cfg.ruleFlip && !this.flipped && this.elapsed >= this.cfg.durationSec * 0.48) {
        this.flipped = true;
        this.ruleMode = 'TAP_ICE';
        this.ruleBannerTimer = 1.6;
        this.prompt = null;
        this.nextPromptIn = 1.1;
        sfx.warn();
        this.fx.flash('rgba(127,209,255,0.2)');
      }

      // Check Overdrive Surge triggers
      for (const st of this.cfg.surgeTimes) {
        if (!this.usedSurges.has(st) && this.elapsed >= st) {
          this.usedSurges.add(st);
          this.surgeTimer = 2.8;
          this.surgeTaps = 0;
          this.prompt = null;
          sfx.surge();
          this.fx.shake(7);
          this.fx.flash('rgba(247,231,206,0.22)');
        }
      }

      if (this.surgeTimer > 0) {
        this.surgeTimer -= dt;
        // Bot fiercely pulls during surge!
        this.pull = clamp(this.pull + 0.34 * dt, -1, 1);
        this.rivalScore += 140 * dt;
        if (this.surgeTimer <= 0) {
          this.nextPromptIn = 0.6;
        }
      } else {
        // Steady bot tug pressure
        this.pull = clamp(this.pull + this.cfg.botPullPerSec * dt, -1, 1);
        const progress = clamp(this.elapsed / this.cfg.durationSec, 0, 1);
        this.rivalScore = Math.max(this.rivalScore, this.cfg.rivalScoreTarget * progress * 0.92);

        if (this.prompt) {
          this.prompt.age += dt;
          if (this.prompt.age >= this.prompt.duration) {
            const p = this.prompt;
            const cy = this.surface.h * 0.56;
            if (!p.isTrue) {
              // Successfully ignored fake-out!
              this.cleanReads++;
              this.streak++;
              if (this.streak > this.maxStreak) this.maxStreak = this.streak;
              this.pull = clamp(this.pull - 0.09, -1, 1);
              this.score += 140 + this.streak * 15;
              this.pops.push({ text: 'CLEAN READ!', color: '#f7e7ce', age: 0, y: cy - 75 });
              sfx.lockOn();
            } else {
              // Missed a real signal
              this.streak = 0;
              this.pull = clamp(this.pull + 0.14, -1, 1);
              this.rivalScore += 160;
              this.pops.push({ text: 'MISSED', color: '#7fd1ff', age: 0, y: cy - 75 });
              sfx.miss();
            }
            this.prompt = null;
            this.nextPromptIn = rand(this.cfg.minGap, this.cfg.maxGap);
          }
        } else {
          this.nextPromptIn -= dt;
          if (this.nextPromptIn <= 0) this.spawnPrompt();
        }
      }

      if (this.pull <= -1) this.finish(true);
      else if (this.pull >= 1) this.finish(false);
      else if (this.elapsed >= this.cfg.durationSec) {
        this.finish(this.pull <= 0);
      }
    }

    this.visualPull = lerp(this.visualPull, this.pull, Math.min(1, dt * 10));
    for (let i = this.pops.length - 1; i >= 0; i--) {
      this.pops[i].age += dt;
      if (this.pops[i].age > 0.7) this.pops.splice(i, 1);
    }
    this.particles.update(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08 && this.onHud) {
      this.hudTimer = 0;
      this.onHud({
        timeLeft: Math.max(0, this.cfg.durationSec - this.elapsed),
        pull: this.pull,
        score: Math.round(this.score),
        rivalScore: Math.round(this.rivalScore),
        streak: this.streak,
        ruleLabel: this.ruleLabel(),
        surgeActive: this.surgeTimer > 0,
      });
    }

    this.draw();
  }

  private finish(won: boolean) {
    if (this.finished) return;
    this.finished = true;
    const crownBonus = won ? Math.round(Math.max(0, -this.pull) * 800 + 400) : 0;
    const finalScore = Math.round(this.score + crownBonus);
    const botScore = Math.round(this.rivalScore);
    const diff = finalScore - botScore;
    const flags: string[] = [];
    if (won && this.fakeoutsBitten === 0) flags.push('noFakeouts');
    const margin =
      this.pull <= -1 ? 'Crown Captured!' : `${diff >= 0 ? '+' : ''}${fmtInt(diff)} pts`;

    window.setTimeout(() => {
      this.onFinish({
        gameId: 'tug',
        level: this.cfg.level,
        won,
        score: finalScore,
        rivalScore: botScore,
        combo: this.maxStreak,
        timeMs: Math.round(this.elapsed * 1000),
        margin,
        stats: [
          { label: 'Reads', value: `${this.goodHits + this.cleanReads}` },
          { label: 'Bluffs', value: `${this.fakeoutsBitten}` },
          { label: 'Rope', value: `${Math.round((-this.pull + 1) * 50)}%` },
        ],
        flags,
      });
    }, 320);
  }

  private draw() {
    const { ctx, w, h } = this.surface;
    ctx.clearRect(0, 0, w, h);

    // ── Rope & Crown Stage (upper band) ──
    const ropeY = Math.max(54, h * 0.17);
    const padX = Math.max(36, w * 0.08);
    const ropeL = padX;
    const ropeR = w - padX;
    const ropeW = ropeR - ropeL;
    const crownX = ropeL + ropeW * ((this.visualPull + 1) / 2);

    // Side danger glows
    drawGlow(ctx, ropeL, ropeY, 90, '#ff6f91', 0.28 + Math.max(0, -this.visualPull) * 0.35);
    drawGlow(ctx, ropeR, ropeY, 90, '#7fd1ff', 0.25 + Math.max(0, this.visualPull) * 0.35);

    // Rope track
    roundRect(ctx, ropeL, ropeY - 4, ropeW, 8, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();

    // Tension gradient rope
    ctx.save();
    ctx.strokeStyle = this.surgeTimer > 0 ? '#f7e7ce' : '#e8b4a0';
    ctx.lineWidth = this.surgeTimer > 0 ? 5 : 3.5;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = this.visualPull * 45;
    ctx.beginPath();
    ctx.moveTo(ropeL, ropeY);
    ctx.lineTo(ropeR, ropeY);
    ctx.stroke();
    ctx.restore();

    // Center line
    ctx.strokeStyle = 'rgba(247,231,206,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, ropeY - 18);
    ctx.lineTo(w / 2, ropeY + 18);
    ctx.stroke();

    // Side badges
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff9bb4';
    ctx.fillText('DEVII', ropeL, ropeY - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7fd1ff';
    ctx.fillText('AYUSH BOT', ropeR, ropeY - 22);

    // Crown marker
    drawGlow(ctx, crownX, ropeY, 40, this.visualPull <= 0 ? '#ff6f91' : '#7fd1ff', 0.55);
    ctx.save();
    ctx.translate(crownX, ropeY);
    ctx.fillStyle = '#f7e7ce';
    ctx.strokeStyle = '#d9a86c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.lineTo(-22, -10);
    ctx.lineTo(-9, 1);
    ctx.lineTo(0, -16);
    ctx.lineTo(9, 1);
    ctx.lineTo(22, -10);
    ctx.lineTo(18, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // ── Central Signal Ring Arena ──
    const cx = w / 2;
    const cy = h * 0.56;
    const baseR = Math.min(w, h) * 0.23 * this.cfg.hitboxScale;

    // Outer ambient ring
    ctx.strokeStyle = 'rgba(247,231,206,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.18, 0, Math.PI * 2);
    ctx.stroke();

    if (this.surgeTimer > 0) {
      const pulse = 1 + Math.sin(this.elapsed * 26) * 0.08;
      drawGlow(ctx, cx, cy, baseR * 1.7 * pulse, '#f7e7ce', 0.42);
      ctx.strokeStyle = '#f7e7ce';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(247,231,206,0.14)';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#ff6f91';
      ctx.fillText('OVERDRIVE SURGE', cx, cy - 22);
      ctx.font = '700 42px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = '#fff6e8';
      ctx.fillText('MASH!', cx, cy + 12);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f7e7ce';
      ctx.fillText(`${this.surgeTimer.toFixed(1)}s · ${this.surgeTaps} TAPS`, cx, cy + 48);
    } else if (this.ruleBannerTimer > 0) {
      drawGlow(ctx, cx, cy, baseR * 1.4, '#7fd1ff', 0.35);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillStyle = '#7fd1ff';
      ctx.fillText('RULE FLIPPED!', cx, cy - 12);
      ctx.font = '600 28px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = '#f7e7ce';
      ctx.fillText('Tap ICE only now', cx, cy + 20);
    } else if (this.prompt) {
      const p = this.prompt;
      const frac = clamp(1 - p.age / p.duration, 0, 1);
      const shrinkR = Math.max(46, baseR * (0.45 + 0.55 * frac));
      const color = SIGNAL_COLORS[p.colorKind];

      drawGlow(ctx, cx, cy, shrinkR * 1.65, color, 0.42);
      ctx.fillStyle = `${color}22`;
      ctx.beginPath();
      ctx.arc(cx, cy, shrinkR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, shrinkR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 34px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = color;
      ctx.fillText(p.word, cx, cy - 2);

      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(247,231,206,0.65)';
      ctx.fillText(this.cfg.stroop ? 'OBEY INK COLOR' : p.isTrue ? 'CHECK RULE' : 'HOLD?', cx, cy + 32);
    } else {
      ctx.strokeStyle = 'rgba(247,231,206,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(247,231,206,0.45)';
      ctx.fillText('READ SIGNAL...', cx, cy);
    }

    // Pop texts
    for (const pop of this.pops) {
      const t = pop.age / 0.7;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.textAlign = 'center';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, cx, pop.y - t * 38);
      ctx.restore();
    }

    this.particles.draw(ctx);
  }
}
