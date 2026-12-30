import { createSurface, drawGlow, startLoop, type Surface } from '../../lib/canvas';
import { angleDiff, clamp, TAU } from '../../lib/math';
import { sfx } from '../../audio/sfx';

export interface SignalDialState {
  locked: boolean;
  resonance: number; // 0..1
  inZone: boolean;
  canSnap: boolean;
}

export class RadarDialEngine {
  private surface: Surface;
  private level: number;
  private onLock: () => void;
  private onState: (st: SignalDialState) => void;
  private stopLoop: () => void;

  private needle = -Math.PI / 2;
  private target = 0.4;
  private decoy = -1.6;
  private targetSpeed = 0.45;
  private sweetHalfArc = 0.36; // radians
  private resonance = 0;
  private decayRate = 0.14;
  private sweep = 0;
  private time = 0;
  private locked = false;
  private dragging = false;
  private keys = { left: false, right: false };
  private emitTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    level: number,
    onLock: () => void,
    onState: (st: SignalDialState) => void,
  ) {
    this.surface = createSurface(canvas, 2.5);
    this.level = level;
    this.onLock = onLock;
    this.onState = onState;
    this.configure(level);
    this.stopLoop = startLoop((dt) => this.step(dt));
  }

  private configure(level: number) {
    this.targetSpeed = level === 1 ? 0.34 : level === 2 ? 0.56 : 0.78;
    this.sweetHalfArc = level === 1 ? 0.42 : level === 2 ? 0.33 : 0.27;
    this.decayRate = level === 1 ? 0.12 : level === 2 ? 0.2 : 0.28;
    this.target = Math.random() * TAU - Math.PI;
    this.decoy = this.target + Math.PI * 0.85;
  }

  resetForNextPhrase() {
    this.locked = false;
    this.resonance = 0;
    this.target = Math.random() * TAU - Math.PI;
    this.decoy = this.target + Math.PI * (0.7 + Math.random() * 0.6);
    this.onState({ locked: false, resonance: 0, inZone: false, canSnap: false });
  }

  setLocked(v: boolean) {
    this.locked = v;
    if (v) this.resonance = 1;
  }

  setKey(dir: 'left' | 'right', down: boolean) {
    this.keys[dir] = down;
  }

  pointerDown(clientX: number, clientY: number) {
    if (this.locked) return;
    this.dragging = true;
    this.aimAt(clientX, clientY);
  }

  pointerMove(clientX: number, clientY: number) {
    if (!this.dragging || this.locked) return;
    this.aimAt(clientX, clientY);
  }

  pointerUp() {
    this.dragging = false;
  }

  private aimAt(clientX: number, clientY: number) {
    const rect = this.surface.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.surface.w / 2;
    const y = clientY - rect.top - this.surface.h / 2;
    if (Math.hypot(x, y) > 12) {
      this.needle = Math.atan2(y, x);
    }
  }

  trySnapLock(): boolean {
    if (this.locked || this.resonance < 0.65) return false;
    this.locked = true;
    this.resonance = 1;
    sfx.lockOn();
    this.onState({ locked: true, resonance: 1, inZone: true, canSnap: false });
    this.onLock();
    return true;
  }

  dispose() {
    this.stopLoop();
    this.surface.dispose();
  }

  private step(dt: number) {
    this.time += dt;
    this.sweep = (this.sweep + dt * 1.9) % TAU;

    if (!this.locked) {
      if (this.keys.left) this.needle -= 2.3 * dt;
      if (this.keys.right) this.needle += 2.3 * dt;

      // Drifting harmonic frequency target
      const wobble = Math.sin(this.time * 1.3) * 0.35;
      this.target += (this.targetSpeed + wobble * (this.level >= 2 ? 1 : 0.3)) * dt;
      this.decoy -= this.targetSpeed * 0.72 * dt;

      const diff = Math.abs(angleDiff(this.needle, this.target));
      const inZone = diff <= this.sweetHalfArc;
      if (inZone) {
        const proximity = 1 - diff / this.sweetHalfArc;
        this.resonance = clamp(this.resonance + (0.58 + proximity * 0.55) * dt, 0, 1);
      } else {
        this.resonance = clamp(this.resonance - this.decayRate * dt, 0, 1);
      }

      if (this.resonance >= 1) {
        this.locked = true;
        sfx.lockOn();
        this.onState({ locked: true, resonance: 1, inZone: true, canSnap: false });
        this.onLock();
      } else {
        this.emitTimer += dt;
        if (this.emitTimer >= 0.06) {
          this.emitTimer = 0;
          this.onState({
            locked: false,
            resonance: this.resonance,
            inZone,
            canSnap: this.resonance >= 0.65,
          });
        }
      }
    }

    this.draw();
  }

  private draw() {
    const { ctx, w, h } = this.surface;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const r = Math.max(60, Math.min(w, h) * 0.41);

    const diff = Math.abs(angleDiff(this.needle, this.target));
    const prox = clamp(1 - diff / Math.PI, 0, 1);

    // Outer ambient glow
    drawGlow(ctx, cx, cy, r * 1.35, this.locked ? '#6ee7b7' : '#ff6f91', this.locked ? 0.25 : 0.14 + this.resonance * 0.18);

    // Radar backdrop disk
    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    bg.addColorStop(0, this.locked ? 'rgba(20,60,48,0.65)' : 'rgba(58,15,28,0.72)');
    bg.addColorStop(1, 'rgba(18,6,9,0.92)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();

    // Concentric range rings
    for (const f of [0.33, 0.66, 1]) {
      ctx.strokeStyle = f === 1 ? 'rgba(247,231,206,0.3)' : 'rgba(247,231,206,0.1)';
      ctx.lineWidth = f === 1 ? 1.8 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r * f, 0, TAU);
      ctx.stroke();
    }

    // Rotating sweep wedge
    if (!this.locked) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r - 2, this.sweep - 0.5, this.sweep);
      ctx.closePath();
      ctx.fillStyle = 'rgba(247,231,206,0.065)';
      ctx.fill();
      ctx.restore();
    }

    // Decoy ghost harmonic (Level 2 & 3)
    if (this.level >= 2 && !this.locked) {
      ctx.strokeStyle = 'rgba(127,209,255,0.38)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 10, this.decoy - 0.18, this.decoy + 0.18);
      ctx.stroke();
    }

    // Target sweet-spot arc
    if (!this.locked) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,111,145,0.32)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 10, this.target - this.sweetHalfArc, this.target + this.sweetHalfArc);
      ctx.stroke();

      ctx.strokeStyle = '#ff6f91';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 10, this.target - this.sweetHalfArc * 0.72, this.target + this.sweetHalfArc * 0.72);
      ctx.stroke();
      ctx.restore();
    }

    // Resonance progress inner ring
    ctx.strokeStyle = this.locked ? '#6ee7b7' : '#f7e7ce';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, -Math.PI / 2, -Math.PI / 2 + TAU * this.resonance);
    ctx.stroke();

    // Live oscillating carrier wave across center
    ctx.save();
    ctx.beginPath();
    const waveW = r * 1.15;
    const amp = this.locked ? 4 : (1 - prox) * 20 + 4;
    const freq = this.locked ? 0.06 : 0.1 + (1 - prox) * 0.18;
    for (let x = -waveW / 2; x <= waveW / 2; x += 3) {
      const env = Math.cos((x / (waveW / 2)) * (Math.PI / 2));
      const y = Math.sin(x * freq + this.time * 9) * amp * env;
      if (x === -waveW / 2) ctx.moveTo(cx + x, cy + y);
      else ctx.lineTo(cx + x, cy + y);
    }
    ctx.strokeStyle = this.locked ? '#6ee7b7' : '#e8b4a0';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // Player tuner needle
    const nx = cx + Math.cos(this.needle) * (r - 6);
    const ny = cy + Math.sin(this.needle) * (r - 6);
    ctx.strokeStyle = '#fff6e8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    drawGlow(ctx, nx, ny, 18, '#f7e7ce', 0.8);
    ctx.fillStyle = '#fff6e8';
    ctx.beginPath();
    ctx.arc(nx, ny, 6.5, 0, TAU);
    ctx.fill();

    // Center hub
    ctx.fillStyle = '#1c0a10';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = this.locked ? '#6ee7b7' : '#f7e7ce';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
