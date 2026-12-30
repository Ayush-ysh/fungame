import type { LevelResult, ShellFx } from '../../types';
import { sfx } from '../../audio/sfx';
import { createSurface, drawGlow, roundRect, startLoop, type Surface } from '../../lib/canvas';
import { clamp, fmtInt, lerp } from '../../lib/math';
import { Particles } from '../../lib/particles';
import { generateChart, LANE_COLORS, LANE_KEYS, type GeneratedChart, type Note } from './charts';

export interface RhythmHudSnapshot {
  score: number;
  rivalScore: number;
  combo: number;
  meter: number; // 0..100 (100 = KO bot, 0 = KO player)
  progress: number; // 0..1
  mult: number;
}

interface JudgmentPop {
  text: string;
  color: string;
  age: number;
  lane: number;
}

const PERFECT_W = 0.08;
const GREAT_W = 0.145;
const GOOD_W = 0.22;
const LANE_GLYPHS = ['♥', '✦', '◆', '★'] as const;

export class RhythmEngine {
  private surface: Surface;
  private chart: GeneratedChart;
  private particles = new Particles();
  private fx: ShellFx;
  private onFinish: (r: LevelResult) => void;
  private onHud?: (snap: RhythmHudSnapshot) => void;
  private stopLoop: () => void;

  private songTime = 0;
  private audioOrigin: number | null = null;
  private lastAudioBeat = -1;
  private finished = false;
  private hitStop = 0;
  private beatPulse = 0;
  private hudTimer = 0;

  private laneDown = [false, false, false, false];
  private laneFlash = [0, 0, 0, 0];
  private activePointers = new Map<number, number>(); // pointerId -> lane
  private judgments: JudgmentPop[] = [];

  private score = 0;
  private rivalScore = 0;
  private combo = 0;
  private maxCombo = 0;
  private perfects = 0;
  private greats = 0;
  private goods = 0;
  private misses = 0;
  private meter = 50;
  private visualMeter = 50;

  constructor(
    canvas: HTMLCanvasElement,
    level: number,
    fx: ShellFx,
    onFinish: (r: LevelResult) => void,
    onHud?: (snap: RhythmHudSnapshot) => void,
  ) {
    this.surface = createSurface(canvas, 2.5);
    this.chart = generateChart(level);
    this.fx = fx;
    this.onFinish = onFinish;
    this.onHud = onHud;

    const at = sfx.audioTime();
    if (at !== null) this.audioOrigin = at;

    this.stopLoop = startLoop((dt) => this.step(dt));
  }

  dispose() {
    this.stopLoop();
    this.surface.dispose();
  }

  private geometry() {
    const { w, h } = this.surface;
    const laneCount = 4;
    const maxTrackW = Math.min(w - 28, 460);
    const laneW = maxTrackW / laneCount;
    const trackX = (w - maxTrackW) / 2;
    const stageTop = 18;
    const stageH = 66;
    const trackTop = stageTop + stageH + 14;
    const hitY = h - Math.max(96, Math.min(126, h * 0.17));
    return { w, h, laneCount, maxTrackW, laneW, trackX, stageTop, stageH, trackTop, hitY };
  }

  pressLane(lane: number) {
    if (this.finished || lane < 0 || lane > 3) return;
    if (this.laneDown[lane]) return;
    this.laneDown[lane] = true;
    this.laneFlash[lane] = 1;

    // Find closest unhit note in this lane
    let best: Note | null = null;
    let bestDiff = Infinity;
    for (const n of this.chart.notes) {
      if (n.lane !== lane || n.hit || n.missed) continue;
      const d = Math.abs(n.time - this.songTime);
      if (d <= GOOD_W && d < bestDiff) {
        best = n;
        bestDiff = d;
      }
    }

    const g = this.geometry();
    const cx = g.trackX + lane * g.laneW + g.laneW / 2;

    if (!best) {
      sfx.softTap();
      this.particles.ring(cx, g.hitY, 'rgba(247,231,206,0.35)', 18, 0.22);
      return;
    }

    best.hit = true;
    let label = 'GOOD';
    let color = '#e8b4a0';
    let basePts = 120;
    let push = 2.6;
    let quality = 2;

    if (bestDiff <= PERFECT_W) {
      label = 'PERFECT';
      color = '#f7e7ce';
      basePts = 320;
      push = 5.4;
      quality = 0;
      this.perfects++;
    } else if (bestDiff <= GREAT_W) {
      label = 'GREAT';
      color = '#ff6f91';
      basePts = 220;
      push = 3.9;
      quality = 1;
      this.greats++;
    } else {
      this.goods++;
    }

    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const mult = this.multiplier();
    this.score += basePts * mult;
    this.meter = clamp(this.meter + push + Math.min(2.2, this.combo * 0.05), 0, 100);

    if (best.duration > 0) {
      best.holding = true;
    }

    sfx.hit(quality, this.combo);
    this.judgments.push({ text: label, color, age: 0, lane });
    this.particles.burst(cx, g.hitY, {
      count: quality === 0 ? 22 : 12,
      colors: [color, '#f7e7ce', '#ff6f91'],
      speed: [90, 290],
      size: [1.8, 3.8],
      life: [0.25, 0.65],
      shape: quality === 0 ? 'spark' : 'dot',
    });
    this.particles.ring(cx, g.hitY, color, quality === 0 ? 34 : 24, 0.3);

    if (quality === 0 && this.combo % 10 === 0) {
      this.hitStop = 0.032;
      this.fx.shake(4.5);
      this.fx.flash('rgba(247,231,206,0.12)');
    }

    if (this.meter >= 100) {
      this.finish(true, true);
    }
  }

  releaseLane(lane: number) {
    if (lane < 0 || lane > 3) return;
    this.laneDown[lane] = false;
    for (const n of this.chart.notes) {
      if (n.lane === lane && n.holding && !n.holdCompleted) {
        n.holding = false;
        if (n.holdProgress < 0.78) {
          // Released early: small penalty, no full combo break
          this.meter = clamp(this.meter - 1.5, 0, 100);
        }
      }
    }
  }

  pointerDown(pointerId: number, clientX: number, clientY: number) {
    const rect = this.surface.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const g = this.geometry();
    if (y < g.trackTop) return;
    const lane = Math.floor((x - g.trackX) / g.laneW);
    if (lane >= 0 && lane < 4) {
      this.activePointers.set(pointerId, lane);
      this.pressLane(lane);
    }
  }

  pointerUp(pointerId: number) {
    const lane = this.activePointers.get(pointerId);
    if (lane !== undefined) {
      this.activePointers.delete(pointerId);
      // Only release if no other pointer is holding the same lane
      if (!Array.from(this.activePointers.values()).includes(lane)) {
        this.releaseLane(lane);
      }
    }
  }

  private multiplier() {
    if (this.combo >= 30) return 4;
    if (this.combo >= 20) return 3;
    if (this.combo >= 10) return 2;
    return 1;
  }

  private scheduleAudio() {
    const at = sfx.audioTime();
    if (at === null) return;
    const { beatSec, progression } = this.chart;
    const eighthSec = beatSec / 2;
    const lookAhead = 0.14;
    const curStep = Math.floor((this.songTime + lookAhead) / eighthSec);
    if (curStep <= this.lastAudioBeat) return;
    for (let s = this.lastAudioBeat + 1; s <= curStep; s++) {
      if (s < 0) continue;
      const stepTime = s * eighthSec;
      if (stepTime > this.chart.duration) break;
      const when = at + Math.max(0.005, stepTime - this.songTime);
      const inBar = s % 8;
      const bar = Math.floor(s / 8);
      const chord = progression[bar % progression.length];

      if (inBar === 0 || inBar === 4) sfx.kick(when);
      if (inBar === 2 || inBar === 6) sfx.snare(when);
      sfx.hat(when, inBar === 3 || inBar === 7);

      if (inBar === 0) {
        sfx.pad(chord, when, beatSec * 3.8);
      }
      if (inBar % 2 === 0) {
        sfx.bass(chord[0] - 12, when, beatSec * 0.85);
      } else {
        sfx.pluck(chord[inBar % chord.length] + 12, when);
      }
    }
    this.lastAudioBeat = curStep;
  }

  private step(dt: number) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.draw();
      return;
    }

    if (!this.finished) {
      const at = sfx.audioTime();
      if (at !== null && this.audioOrigin !== null) {
        const audioSong = at - this.audioOrigin;
        // Gently follow audio clock while staying smooth
        this.songTime = Math.abs(audioSong - this.songTime) < 0.15 ? audioSong : this.songTime + dt;
      } else {
        if (at !== null && this.audioOrigin === null) {
          this.audioOrigin = at - this.songTime;
        }
        this.songTime += dt;
      }

      this.scheduleAudio();
      const beatFrac = (this.songTime % this.chart.beatSec) / this.chart.beatSec;
      this.beatPulse = Math.pow(1 - beatFrac, 3);

      // Bot steady pressure & scoring
      this.meter = clamp(this.meter - this.chart.config.botPressure * dt, 0, 100);
      const progress = clamp(this.songTime / this.chart.duration, 0, 1);
      const targetBotScore = this.chart.notes.length * this.chart.config.botScorePerNote * progress * 0.9;
      this.rivalScore = Math.max(this.rivalScore, targetBotScore);

      // Update hold beats & missed notes
      const g = this.geometry();
      for (const n of this.chart.notes) {
        if (!n.hit && !n.missed && this.songTime - n.time > GOOD_W) {
          n.missed = true;
          this.misses++;
          this.combo = 0;
          this.meter = clamp(this.meter - 4.8, 0, 100);
          sfx.miss();
          this.judgments.push({ text: 'MISS', color: '#7fd1ff', age: 0, lane: n.lane });
          this.fx.shake(3.5);
          this.fx.flash('rgba(127,209,255,0.12)');
        }
        if (n.holding && n.duration > 0) {
          n.holdProgress = clamp((this.songTime - n.time) / n.duration, 0, 1);
          this.score += 180 * this.multiplier() * dt;
          this.meter = clamp(this.meter + 3.2 * dt, 0, 100);
          if (Math.random() < 0.45) {
            const cx = g.trackX + n.lane * g.laneW + g.laneW / 2;
            this.particles.burst(cx, g.hitY, {
              count: 1,
              colors: [LANE_COLORS[n.lane], '#f7e7ce'],
              speed: [30, 120],
              size: [1.5, 3],
              life: [0.18, 0.35],
              shape: 'dot',
            });
          }
          if (n.holdProgress >= 1 && !n.holdCompleted) {
            n.holdCompleted = true;
            n.holding = false;
            this.score += 240 * this.multiplier();
            this.meter = clamp(this.meter + 3.5, 0, 100);
            sfx.holdDone();
          }
        }
      }

      if (this.meter <= 0) {
        this.finish(false, false);
      } else if (this.meter >= 100) {
        this.finish(true, true);
      } else if (this.songTime >= this.chart.duration) {
        this.finish(this.meter >= 50, false);
      }
    }

    this.visualMeter = lerp(this.visualMeter, this.meter, Math.min(1, dt * 8));
    for (let i = 0; i < 4; i++) {
      this.laneFlash[i] = Math.max(0, this.laneFlash[i] - dt * 5);
    }
    for (let i = this.judgments.length - 1; i >= 0; i--) {
      this.judgments[i].age += dt;
      if (this.judgments[i].age > 0.65) this.judgments.splice(i, 1);
    }
    this.particles.update(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08 && this.onHud) {
      this.hudTimer = 0;
      this.onHud({
        score: Math.round(this.score),
        rivalScore: Math.round(this.rivalScore),
        combo: this.combo,
        meter: this.meter,
        progress: clamp(this.songTime / this.chart.duration, 0, 1),
        mult: this.multiplier(),
      });
    }

    this.draw();
  }

  private finish(won: boolean, knockout: boolean) {
    if (this.finished) return;
    this.finished = true;
    const totalJudged = Math.max(1, this.perfects + this.greats + this.goods + this.misses);
    const acc = Math.round(((this.perfects + this.greats * 0.8 + this.goods * 0.5) / totalJudged) * 100);
    const finalScore = Math.round(this.score + (knockout ? 1800 : 0));
    const botScore = Math.round(this.rivalScore);
    const diff = finalScore - botScore;
    const margin = knockout
      ? 'KO Victory!'
      : `${diff >= 0 ? '+' : ''}${fmtInt(diff)} pts`;

    if (knockout) {
      this.fx.shake(12);
      this.fx.flash('rgba(247,231,206,0.3)');
    }

    window.setTimeout(() => {
      this.onFinish({
        gameId: 'rhythm',
        level: this.chart.config.level,
        won,
        score: finalScore,
        rivalScore: botScore,
        combo: this.maxCombo,
        timeMs: Math.round(this.songTime * 1000),
        margin,
        stats: [
          { label: 'Accuracy', value: `${acc}%` },
          { label: 'Perfects', value: `${this.perfects}` },
          { label: 'Stage', value: `${Math.round(this.meter)}%` },
        ],
        flags: won && knockout ? ['knockout'] : [],
      });
    }, knockout ? 480 : 280);
  }

  private draw() {
    const { ctx } = this.surface;
    const g = this.geometry();
    ctx.clearRect(0, 0, g.w, g.h);

    // ── Head-to-head push meter stage ──
    const stageX = Math.max(16, (g.w - Math.min(g.w - 32, 560)) / 2);
    const stageW = Math.min(g.w - 32, 560);
    ctx.save();
    roundRect(ctx, stageX, g.stageTop, stageW, g.stageH, 20);
    const stageBg = ctx.createLinearGradient(stageX, 0, stageX + stageW, 0);
    stageBg.addColorStop(0, 'rgba(255,111,145,0.22)');
    stageBg.addColorStop(0.5, 'rgba(28,10,16,0.78)');
    stageBg.addColorStop(1, 'rgba(127,209,255,0.2)');
    ctx.fillStyle = stageBg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(247,231,206,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Stage bar track
    const barX = stageX + 20;
    const barW = stageW - 40;
    const barY = g.stageTop + 34;
    const barH = 12;
    roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();

    const split = barX + (barW * this.visualMeter) / 100;
    // Devii left fill
    roundRect(ctx, barX, barY, Math.max(6, split - barX), barH, 6);
    const dGrad = ctx.createLinearGradient(barX, 0, split, 0);
    dGrad.addColorStop(0, '#ff6f91');
    dGrad.addColorStop(1, '#f7e7ce');
    ctx.fillStyle = dGrad;
    ctx.fill();
    // Bot right fill
    if (barX + barW - split > 4) {
      roundRect(ctx, split, barY, barX + barW - split, barH, 6);
      ctx.fillStyle = 'rgba(127,209,255,0.55)';
      ctx.fill();
    }
    // Center tick
    ctx.strokeStyle = 'rgba(247,231,206,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(barX + barW / 2, barY - 4);
    ctx.lineTo(barX + barW / 2, barY + barH + 4);
    ctx.stroke();

    // Glowing duel clash marker
    drawGlow(ctx, split, barY + barH / 2, 22 + this.beatPulse * 8, '#f7e7ce', 0.7);
    ctx.fillStyle = '#fff6e8';
    ctx.beginPath();
    ctx.arc(split, barY + barH / 2, 8 + this.beatPulse * 2, 0, Math.PI * 2);
    ctx.fill();

    // Stage labels
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ff9bb4';
    ctx.textAlign = 'left';
    ctx.fillText(`DEVII · ${Math.round(this.visualMeter)}%`, barX, g.stageTop + 21);
    ctx.fillStyle = '#7fd1ff';
    ctx.textAlign = 'right';
    ctx.fillText(`AYUSH BOT · KO AT 100%`, barX + barW, g.stageTop + 21);
    ctx.restore();

    // ── Rhythm track ──
    ctx.save();
    roundRect(ctx, g.trackX, g.trackTop, g.maxTrackW, g.h - g.trackTop - 12, 22);
    const trackBg = ctx.createLinearGradient(0, g.trackTop, 0, g.h);
    trackBg.addColorStop(0, 'rgba(18,6,9,0.52)');
    trackBg.addColorStop(0.75, 'rgba(38,11,20,0.84)');
    trackBg.addColorStop(1, 'rgba(18,6,9,0.92)');
    ctx.fillStyle = trackBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(247,231,206,${0.14 + this.beatPulse * 0.14})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.clip();

    // Beat grid lines
    const { approachTime, beatSec } = this.chart.config.approachTime ? { approachTime: this.chart.config.approachTime, beatSec: this.chart.beatSec } : { approachTime: 1.5, beatSec: 0.5 };
    const travelDist = g.hitY - g.trackTop;
    const firstBeat = Math.floor(this.songTime / beatSec);
    for (let b = firstBeat; b < firstBeat + 10; b++) {
      const bt = b * beatSec;
      const dt = bt - this.songTime;
      if (dt < -0.1 || dt > approachTime) continue;
      const y = g.hitY - (dt / approachTime) * travelDist;
      const isBar = b % 4 === 0;
      ctx.strokeStyle = isBar ? 'rgba(247,231,206,0.13)' : 'rgba(247,231,206,0.045)';
      ctx.lineWidth = isBar ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(g.trackX, y);
      ctx.lineTo(g.trackX + g.maxTrackW, y);
      ctx.stroke();
    }

    // Lane dividers & press glow
    for (let i = 0; i < 4; i++) {
      const lx = g.trackX + i * g.laneW;
      if (i > 0) {
        ctx.strokeStyle = 'rgba(247,231,206,0.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, g.trackTop);
        ctx.lineTo(lx, g.h);
        ctx.stroke();
      }
      if (this.laneFlash[i] > 0 || this.laneDown[i]) {
        const a = Math.max(this.laneFlash[i] * 0.28, this.laneDown[i] ? 0.16 : 0);
        const lg = ctx.createLinearGradient(0, g.trackTop, 0, g.hitY + 40);
        lg.addColorStop(0, 'transparent');
        lg.addColorStop(1, LANE_COLORS[i]);
        ctx.globalAlpha = a;
        ctx.fillStyle = lg;
        ctx.fillRect(lx, g.trackTop, g.laneW, g.h - g.trackTop);
        ctx.globalAlpha = 1;
      }
    }

    // Chord connector lines
    const chordPairs = new Map<number, Note[]>();
    for (const n of this.chart.notes) {
      if (!n.chordGroup || n.hit || n.missed) continue;
      const dt = n.time - this.songTime;
      if (dt < -GOOD_W || dt > approachTime) continue;
      const list = chordPairs.get(n.chordGroup) ?? [];
      list.push(n);
      chordPairs.set(n.chordGroup, list);
    }
    chordPairs.forEach((pair) => {
      if (pair.length < 2) return;
      const [a, b] = pair;
      const y = g.hitY - ((a.time - this.songTime) / approachTime) * travelDist;
      const ax = g.trackX + a.lane * g.laneW + g.laneW / 2;
      const bx = g.trackX + b.lane * g.laneW + g.laneW / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(247,231,206,0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(ax, y);
      ctx.lineTo(bx, y);
      ctx.stroke();
      ctx.restore();
    });

    // Notes & hold ribbons
    for (const n of this.chart.notes) {
      if (n.missed || (n.hit && !n.holding && n.holdCompleted)) continue;
      if (n.hit && n.duration === 0) continue;
      const dtStart = n.time - this.songTime;
      const dtEnd = n.time + n.duration - this.songTime;
      if (dtEnd < -0.25 || dtStart > approachTime + 0.1) continue;

      const lx = g.trackX + n.lane * g.laneW;
      const padX = Math.max(8, g.laneW * 0.12);
      const nw = g.laneW - padX * 2;
      const color = LANE_COLORS[n.lane];

      // Hold ribbon
      if (n.duration > 0) {
        const yHead = n.holding ? g.hitY : g.hitY - (dtStart / approachTime) * travelDist;
        const yTail = Math.max(g.trackTop - 10, g.hitY - (dtEnd / approachTime) * travelDist);
        if (yHead > yTail) {
          const rw = nw * 0.42;
          const rx = lx + (g.laneW - rw) / 2;
          roundRect(ctx, rx, yTail, rw, yHead - yTail, 8);
          ctx.fillStyle = color;
          ctx.globalAlpha = n.holding ? 0.85 : 0.48;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#fff6e8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Note head
      if (!n.hit || n.holding) {
        const y = n.holding ? g.hitY : g.hitY - (dtStart / approachTime) * travelDist;
        drawGlow(ctx, lx + g.laneW / 2, y, 28, color, 0.38);
        roundRect(ctx, lx + padX, y - 10, nw, 20, 7);
        const ng = ctx.createLinearGradient(0, y - 10, 0, y + 10);
        ng.addColorStop(0, '#fff6e8');
        ng.addColorStop(0.45, color);
        ng.addColorStop(1, '#581529');
        ctx.fillStyle = ng;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,246,232,0.75)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Hit line & key receptors
    const hitGlow = 0.25 + this.beatPulse * 0.35;
    ctx.strokeStyle = `rgba(247,231,206,${0.6 + this.beatPulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(g.trackX, g.hitY);
    ctx.lineTo(g.trackX + g.maxTrackW, g.hitY);
    ctx.stroke();
    drawGlow(ctx, g.trackX + g.maxTrackW / 2, g.hitY, g.maxTrackW * 0.45, '#ff6f91', hitGlow * 0.35);

    for (let i = 0; i < 4; i++) {
      const lx = g.trackX + i * g.laneW;
      const cx = lx + g.laneW / 2;
      const down = this.laneDown[i];
      const padH = g.w < 540 ? 64 : 50;
      roundRect(ctx, lx + 6, g.hitY + 12, g.laneW - 12, padH, 14);
      ctx.fillStyle = down ? `${LANE_COLORS[i]}55` : 'rgba(247,231,206,0.065)';
      ctx.fill();
      ctx.strokeStyle = down ? LANE_COLORS[i] : 'rgba(247,231,206,0.22)';
      ctx.lineWidth = down ? 2.2 : 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 18px "Outfit", sans-serif';
      ctx.fillStyle = down ? '#fff6e8' : LANE_COLORS[i];
      ctx.fillText(LANE_GLYPHS[i], cx, g.hitY + 12 + padH * 0.4);

      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = down ? '#fff6e8' : 'rgba(247,231,206,0.48)';
      ctx.fillText(LANE_KEYS[i], cx, g.hitY + 12 + padH * 0.78);

      // Receptor cap on hit line
      ctx.beginPath();
      ctx.arc(cx, g.hitY, down ? 9 : 6, 0, Math.PI * 2);
      ctx.fillStyle = down ? LANE_COLORS[i] : 'rgba(247,231,206,0.45)';
      ctx.fill();
    }

    // Center combo watermark
    if (this.combo >= 3) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pop = 1 + this.beatPulse * 0.08;
      ctx.translate(g.trackX + g.maxTrackW / 2, g.trackTop + travelDist * 0.42);
      ctx.scale(pop, pop);
      ctx.font = '600 58px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = 'rgba(247,231,206,0.16)';
      ctx.fillText(`${this.combo}`, 0, 0);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255,111,145,0.45)';
      ctx.fillText(`COMBO ×${this.multiplier()}`, 0, 34);
      ctx.restore();
    }

    // Judgment pops
    for (const j of this.judgments) {
      const t = j.age / 0.65;
      const cx = g.trackX + j.lane * g.laneW + g.laneW / 2;
      const y = g.hitY - 40 - t * 34;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = j.color;
      ctx.fillText(j.text, cx, y);
      ctx.restore();
    }

    ctx.restore(); // end track clip

    this.particles.draw(ctx);
  }
}
