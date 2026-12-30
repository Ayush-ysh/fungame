/**
 * Procedural Web Audio sound engine.
 * Every sound is synthesised at runtime — no samples required.
 * An optional looping background track (from media.ts) can be layered on top.
 */

type Listener = () => void;

const LS_SFX = 'midnight-arcade:sfx';
const LS_MUSIC = 'midnight-arcade:music';
const PENTA = [0, 2, 4, 7, 9];

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function readBool(key: string, fallback: boolean) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}
function writeBool(key: string, v: boolean) {
  try {
    localStorage.setItem(key, v ? '1' : '0');
  } catch {
    /* private mode */
  }
}

interface ToneOpts {
  freq: number;
  type?: OscillatorType;
  dur?: number;
  vol?: number;
  attack?: number;
  at?: number;
  slide?: number;
  detune?: number;
  bus?: AudioNode;
  filter?: number;
}

interface NoiseOpts {
  dur?: number;
  vol?: number;
  freq?: number;
  q?: number;
  type?: BiquadFilterType;
  at?: number;
  sweepTo?: number;
  bus?: AudioNode;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private beatBus!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private listeners = new Set<Listener>();
  private track: HTMLAudioElement | null = null;
  private trackSrc: string | null = null;
  private trackVolume = 0.45;
  private lastHover = 0;

  sfxOn = readBool(LS_SFX, true);
  musicOn = readBool(LS_MUSIC, true);
  /** Bumped on every change so useSyncExternalStore can detect updates. */
  version = 0;

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  /** Must be called from a user gesture at least once (browser autoplay policy). */
  unlock() {
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      this.master = ctx.createGain();
      this.master.gain.value = 0.8;
      this.sfxBus = ctx.createGain();
      this.beatBus = ctx.createGain();
      this.beatBus.gain.value = 0.85;
      this.sfxBus.connect(this.master);
      this.beatBus.connect(this.master);
      this.master.connect(comp).connect(ctx.destination);
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.musicOn && this.track && this.track.paused) this.track.play().catch(() => {});
  }

  /** Audio-clock seconds if available, else null (games fall back to performance.now). */
  audioTime(): number | null {
    return this.ctx && this.ctx.state === 'running' ? this.ctx.currentTime : null;
  }

  toggleSfx() {
    this.sfxOn = !this.sfxOn;
    writeBool(LS_SFX, this.sfxOn);
    if (this.sfxOn) this.unlock();
    this.emit();
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    writeBool(LS_MUSIC, this.musicOn);
    if (this.track) {
      if (this.musicOn) this.track.play().catch(() => {});
      else this.track.pause();
    }
    this.emit();
  }

  // ───────────────────────── background track slot ─────────────────────────
  setTrack(src: string | null, volume = 0.45) {
    this.trackVolume = volume;
    if (src === this.trackSrc) {
      if (this.track) this.track.volume = volume;
      return;
    }
    this.trackSrc = src;
    const old = this.track;
    if (old) this.fadeOut(old);
    this.track = null;
    if (!src) return;
    const a = new Audio();
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    a.addEventListener('error', () => {
      if (this.track === a) this.track = null;
    });
    a.src = src;
    this.track = a;
    if (this.musicOn) {
      a.play()
        .then(() => this.fadeIn(a))
        .catch(() => {
          /* missing file or autoplay block: silent fallback */
        });
    }
  }

  private fadeIn(a: HTMLAudioElement) {
    const target = this.trackVolume;
    const step = () => {
      if (this.track !== a) return;
      a.volume = Math.min(target, a.volume + 0.03);
      if (a.volume < target) requestAnimationFrame(step);
    };
    step();
  }
  private fadeOut(a: HTMLAudioElement) {
    const step = () => {
      a.volume = Math.max(0, a.volume - 0.04);
      if (a.volume > 0) requestAnimationFrame(step);
      else a.pause();
    };
    step();
  }

  // ───────────────────────── synthesis primitives ─────────────────────────
  private get live() {
    return this.ctx && this.sfxOn ? this.ctx : null;
  }

  private tone(o: ToneOpts) {
    const ctx = this.live;
    if (!ctx) return;
    const at = o.at ?? ctx.currentTime;
    const dur = o.dur ?? 0.15;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, at);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), at + dur);
    if (o.detune) osc.detune.value = o.detune;
    const attack = o.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g).connect(o.bus ?? this.sfxBus);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  private noise(o: NoiseOpts) {
    const ctx = this.live;
    if (!ctx || !this.noiseBuf) return;
    const at = o.at ?? ctx.currentTime;
    const dur = o.dur ?? 0.1;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'highpass';
    f.frequency.setValueAtTime(o.freq ?? 3000, at);
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, at + dur);
    f.Q.value = o.q ?? 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(o.bus ?? this.sfxBus);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.02);
  }

  // ───────────────────────── UI ─────────────────────────
  hover() {
    const now = performance.now();
    if (now - this.lastHover < 60) return;
    this.lastHover = now;
    this.tone({ freq: 2100, dur: 0.035, vol: 0.035 });
  }
  click() {
    this.tone({ freq: 880, type: 'triangle', dur: 0.07, vol: 0.12 });
    this.tone({ freq: 1320, type: 'sine', dur: 0.09, vol: 0.06, at: (this.ctx?.currentTime ?? 0) + 0.025 });
  }
  whoosh() {
    this.noise({ type: 'bandpass', freq: 350, sweepTo: 3200, dur: 0.35, vol: 0.18, q: 1.2 });
  }
  coin() {
    const t = this.ctx?.currentTime ?? 0;
    this.tone({ freq: midiHz(83), type: 'square', dur: 0.08, vol: 0.07, at: t, filter: 4000 });
    this.tone({ freq: midiHz(88), type: 'square', dur: 0.35, vol: 0.07, at: t + 0.08, filter: 4000 });
  }

  // ───────────────────────── gameplay ─────────────────────────
  /** Combo-escalating pentatonic hit tick. quality: 0 perfect, 1 great, 2 good. */
  hit(quality: number, combo: number) {
    const deg = combo % 15;
    const midi = 74 + Math.floor(deg / 5) * 12 + PENTA[deg % 5];
    this.tone({ freq: midiHz(midi), type: 'triangle', dur: 0.12, vol: 0.14 });
    if (quality === 0) this.tone({ freq: midiHz(midi + 12), type: 'sine', dur: 0.16, vol: 0.06 });
    this.noise({ freq: 7000, dur: 0.025, vol: 0.08 });
  }
  miss() {
    this.tone({ freq: 160, slide: 70, type: 'sawtooth', dur: 0.18, vol: 0.07, filter: 900 });
  }
  softTap() {
    this.tone({ freq: 520, type: 'sine', dur: 0.05, vol: 0.04 });
  }
  holdDone() {
    this.tone({ freq: midiHz(88), type: 'sine', dur: 0.25, vol: 0.08 });
    this.tone({ freq: midiHz(95), type: 'sine', dur: 0.3, vol: 0.05 });
  }
  laser() {
    this.tone({ freq: 1500, slide: 260, type: 'square', dur: 0.18, vol: 0.05, filter: 5000 });
    this.noise({ type: 'bandpass', freq: 2500, sweepTo: 600, dur: 0.15, vol: 0.06 });
  }
  ricochet(n: number) {
    const f = 560 * Math.pow(2, Math.min(n, 12) / 7);
    this.tone({ freq: f, slide: f * 1.4, type: 'triangle', dur: 0.09, vol: 0.11 });
    this.noise({ freq: 5000, dur: 0.03, vol: 0.06 });
  }
  bumper() {
    this.tone({ freq: 180, slide: 520, type: 'square', dur: 0.11, vol: 0.07, filter: 1800 });
  }
  portal() {
    this.tone({ freq: 260, slide: 1300, type: 'sine', dur: 0.28, vol: 0.12 });
    this.tone({ freq: 390, slide: 1950, type: 'triangle', dur: 0.24, vol: 0.05 });
  }
  shatter(big = false) {
    this.noise({ type: 'bandpass', freq: 3500, sweepTo: 9000, dur: big ? 0.6 : 0.32, vol: big ? 0.3 : 0.2, q: 0.6 });
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < (big ? 6 : 3); i++) {
      this.tone({ freq: 2400 + Math.random() * 3200, type: 'sine', dur: 0.2 + Math.random() * 0.3, vol: 0.04, at: t + i * 0.025 });
    }
    if (big) this.tone({ freq: 90, slide: 40, type: 'sine', dur: 0.5, vol: 0.3 });
  }
  fizzle() {
    this.noise({ type: 'lowpass', freq: 1800, sweepTo: 200, dur: 0.3, vol: 0.1 });
  }
  beep(final = false) {
    this.tone({ freq: final ? 1320 : 660, type: 'square', dur: final ? 0.45 : 0.13, vol: 0.09, filter: 3500 });
    if (final) this.tone({ freq: 1980, type: 'sine', dur: 0.5, vol: 0.05 });
  }
  tug() {
    this.tone({ freq: 110, slide: 55, type: 'sine', dur: 0.16, vol: 0.3 });
    this.noise({ type: 'lowpass', freq: 700, dur: 0.06, vol: 0.12 });
  }
  goodTap(streak: number) {
    this.hit(0, streak);
    this.tug();
  }
  fakeout() {
    this.tone({ freq: 233, type: 'square', dur: 0.22, vol: 0.06, filter: 1400 });
    this.tone({ freq: 247, type: 'square', dur: 0.22, vol: 0.06, filter: 1400 });
  }
  surge() {
    this.tone({ freq: 110, slide: 880, type: 'sawtooth', dur: 0.55, vol: 0.08, filter: 2600 });
    this.noise({ type: 'bandpass', freq: 300, sweepTo: 5000, dur: 0.55, vol: 0.12 });
  }
  surgeTap(n: number) {
    this.tone({ freq: midiHz(72 + (n % 12)), type: 'square', dur: 0.05, vol: 0.05, filter: 3000 });
  }
  warn() {
    const t = this.ctx?.currentTime ?? 0;
    this.tone({ freq: 440, type: 'sawtooth', dur: 0.14, vol: 0.06, at: t, filter: 1500 });
    this.tone({ freq: 330, type: 'sawtooth', dur: 0.2, vol: 0.06, at: t + 0.15, filter: 1500 });
  }
  lockOn() {
    const t = this.ctx?.currentTime ?? 0;
    this.tone({ freq: 880, type: 'triangle', dur: 0.1, vol: 0.1, at: t });
    this.tone({ freq: 1320, type: 'triangle', dur: 0.25, vol: 0.1, at: t + 0.08 });
  }
  signalLost() {
    this.noise({ type: 'bandpass', freq: 2000, sweepTo: 150, dur: 0.5, vol: 0.18 });
    this.tone({ freq: 400, slide: 90, type: 'sawtooth', dur: 0.45, vol: 0.05, filter: 1200 });
  }
  key() {
    this.tone({ freq: 1100 + Math.random() * 300, type: 'square', dur: 0.03, vol: 0.04, filter: 4000 });
  }
  wordSolved() {
    const t = this.ctx?.currentTime ?? 0;
    [79, 83, 86].forEach((m, i) => this.tone({ freq: midiHz(m), type: 'triangle', dur: 0.2, vol: 0.08, at: t + i * 0.06 }));
  }
  seal() {
    this.noise({ type: 'lowpass', freq: 1400, dur: 0.14, vol: 0.4 });
    this.tone({ freq: 140, slide: 60, type: 'sine', dur: 0.2, vol: 0.25 });
  }
  paper() {
    this.noise({ type: 'bandpass', freq: 1800, sweepTo: 900, dur: 0.5, vol: 0.08, q: 0.5 });
  }
  firework(near = 1) {
    this.noise({ type: 'lowpass', freq: 380, dur: 0.9, vol: 0.28 * near });
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 6; i++) this.noise({ freq: 6000, dur: 0.03, vol: 0.05 * near, at: t + 0.25 + Math.random() * 0.5 });
  }
  launch() {
    this.noise({ type: 'bandpass', freq: 600, sweepTo: 2400, dur: 0.6, vol: 0.05 });
  }
  victory() {
    const t = this.ctx?.currentTime ?? 0;
    [60, 64, 67, 71, 74, 79, 83].forEach((m, i) =>
      this.tone({ freq: midiHz(m), type: 'triangle', dur: 0.7, vol: 0.07, at: t + i * 0.07 }),
    );
    [48, 55, 64, 71].forEach((m) => this.tone({ freq: midiHz(m), type: 'sine', dur: 1.8, vol: 0.06, attack: 0.08, at: t + 0.45 }));
  }
  defeat() {
    const t = this.ctx?.currentTime ?? 0;
    [67, 63, 60, 55].forEach((m, i) => this.tone({ freq: midiHz(m), type: 'triangle', dur: 0.4, vol: 0.08, at: t + i * 0.14 }));
  }
  trophy() {
    const t = this.ctx?.currentTime ?? 0;
    [84, 88, 91, 96].forEach((m, i) => this.tone({ freq: midiHz(m), type: 'sine', dur: 0.4, vol: 0.06, at: t + 0.6 + i * 0.05 }));
  }

  // ───────────────────────── procedural beat (scheduled on audio clock) ─────────────────────────
  kick(at: number) {
    const ctx = this.live;
    if (!ctx) return;
    this.tone({ freq: 150, slide: 42, type: 'sine', dur: 0.22, vol: 0.55, at, bus: this.beatBus });
  }
  snare(at: number) {
    this.noise({ type: 'bandpass', freq: 1900, dur: 0.16, vol: 0.22, at, bus: this.beatBus, q: 0.7 });
    this.tone({ freq: 210, slide: 150, type: 'triangle', dur: 0.08, vol: 0.12, at, bus: this.beatBus });
  }
  hat(at: number, open = false) {
    this.noise({ freq: 8500, dur: open ? 0.12 : 0.035, vol: open ? 0.07 : 0.05, at, bus: this.beatBus });
  }
  bass(midi: number, at: number, dur: number) {
    this.tone({ freq: midiHz(midi), type: 'sawtooth', dur, vol: 0.09, at, filter: 520, bus: this.beatBus });
  }
  pluck(midi: number, at: number) {
    this.tone({ freq: midiHz(midi), type: 'triangle', dur: 0.22, vol: 0.035, at, bus: this.beatBus });
  }
  pad(midis: number[], at: number, dur: number) {
    for (const m of midis) this.tone({ freq: midiHz(m), type: 'triangle', dur, vol: 0.018, attack: 0.15, at, bus: this.beatBus, detune: (Math.random() - 0.5) * 12 });
  }
}

export const sfx = new SoundEngine();
