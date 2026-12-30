import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { finale } from '../../data/finale';
import { sfx } from '../../audio/sfx';
import { createSurface, drawGlow, startLoop } from '../../lib/canvas';
import { clamp, easeInOutCubic, easeOutCubic, lerp, mulberry32, rand, TAU } from '../../lib/math';
import { Particles } from '../../lib/particles';
import { RestartIcon } from '../common/Icons';

interface Palette {
  name: string;
  outer: string;
  inner: string;
  edge: string;
  core: string;
}

const FLOWER_PALETTES: Palette[] = [
  { name: 'ruby', outer: '#b81d45', inner: '#f04a73', edge: '#ff9bb4', core: '#ffe08a' },
  { name: 'blush', outer: '#df557b', inner: '#ff9cb5', edge: '#ffe6ee', core: '#ffd166' },
  { name: 'coral', outer: '#c94f47', inner: '#ff8a6b', edge: '#ffd6be', core: '#fff1b5' },
  { name: 'marigold', outer: '#c97a1d', inner: '#f7b940', edge: '#fff0a8', core: '#7a2c14' },
  { name: 'lilac', outer: '#6f42a6', inner: '#b388eb', edge: '#ead8ff', core: '#ffe69a' },
  { name: 'periwinkle', outer: '#3a5fa8', inner: '#7fa8ff', edge: '#d8e8ff', core: '#ffe38d' },
  { name: 'champagne', outer: '#c9a684', inner: '#f7e7ce', edge: '#fffaf0', core: '#f0a66e' },
];

type PetalShape = 'blossom' | 'dahlia' | 'rosette' | 'cosmos';
const SHAPES: PetalShape[] = ['blossom', 'dahlia', 'rosette', 'cosmos'];

const PETAL_BURST_COLORS = ['#ff6f91', '#ff9cb5', '#ffb38a', '#f7e7ce', '#b388eb', '#7fa8ff', '#f7b940'];

interface SpriteAtlas {
  flowers: HTMLCanvasElement[];
  leaves: HTMLCanvasElement[];
}

function makeFlowerSprite(pal: Palette, shape: PetalShape, size = 96): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = size * 0.44;
  g.translate(size / 2, size / 2);

  const drawPetalRing = (count: number, len: number, width: number, rotOffset: number, innerCol: string, outerCol: string) => {
    for (let i = 0; i < count; i++) {
      g.save();
      g.rotate(rotOffset + (i / count) * TAU);
      const grad = g.createLinearGradient(0, 0, 0, -len);
      grad.addColorStop(0, outerCol);
      grad.addColorStop(0.55, innerCol);
      grad.addColorStop(1, pal.edge);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-width, -len * 0.36, -width * 0.92, -len * 0.96, 0, -len);
      g.bezierCurveTo(width * 0.92, -len * 0.96, width, -len * 0.36, 0, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
  };

  if (shape === 'blossom') {
    drawPetalRing(5, r * 0.98, r * 0.46, -Math.PI / 2, pal.inner, pal.outer);
    drawPetalRing(5, r * 0.54, r * 0.24, -Math.PI / 2 + Math.PI / 5, pal.edge, pal.inner);
  } else if (shape === 'dahlia') {
    drawPetalRing(10, r * 0.98, r * 0.26, 0, pal.outer, pal.outer);
    drawPetalRing(10, r * 0.78, r * 0.24, Math.PI / 10, pal.inner, pal.outer);
    drawPetalRing(8, r * 0.52, r * 0.18, 0.2, pal.edge, pal.inner);
  } else if (shape === 'rosette') {
    // Layered romantic rose
    drawPetalRing(6, r * 0.96, r * 0.54, 0, pal.outer, '#4d0f22');
    drawPetalRing(6, r * 0.78, r * 0.46, 0.52, pal.inner, pal.outer);
    drawPetalRing(5, r * 0.56, r * 0.34, 0.25, pal.edge, pal.inner);
    drawPetalRing(4, r * 0.34, r * 0.24, 0.8, pal.edge, pal.inner);
  } else {
    drawPetalRing(8, r * 1.0, r * 0.21, 0.12, pal.inner, pal.outer);
  }

  // Soft golden stamen center
  const cg = g.createRadialGradient(0, 0, 1, 0, 0, r * 0.24);
  cg.addColorStop(0, '#fffdf4');
  cg.addColorStop(0.55, pal.core);
  cg.addColorStop(1, pal.outer + '00');
  g.fillStyle = cg;
  g.beginPath();
  g.arc(0, 0, r * 0.24, 0, TAU);
  g.fill();

  return c;
}

function makeLeafSprite(hueShift: number, size = 72): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const l = size * 0.44;
  g.translate(size / 2, size / 2);

  const grad = g.createLinearGradient(0, l * 0.5, 0, -l);
  grad.addColorStop(0, hueShift === 0 ? '#122a22' : hueShift === 1 ? '#18362a' : '#20422f');
  grad.addColorStop(0.65, hueShift === 0 ? '#275943' : hueShift === 1 ? '#326d51' : '#3d7b54');
  grad.addColorStop(1, '#68a67d');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, l * 0.7);
  g.bezierCurveTo(-l * 0.56, l * 0.1, -l * 0.52, -l * 0.56, 0, -l);
  g.bezierCurveTo(l * 0.52, -l * 0.56, l * 0.56, l * 0.1, 0, l * 0.7);
  g.closePath();
  g.fill();

  g.strokeStyle = 'rgba(182, 232, 194, 0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, l * 0.6);
  g.lineTo(0, -l * 0.85);
  g.stroke();

  return c;
}

function buildAtlas(): SpriteAtlas {
  const flowers: HTMLCanvasElement[] = [];
  for (let i = 0; i < FLOWER_PALETTES.length; i++) {
    // 3 distinct shapes per palette -> 21 varied botanical sprites
    for (let s = 0; s < 3; s++) {
      flowers.push(makeFlowerSprite(FLOWER_PALETTES[i], SHAPES[(i + s) % SHAPES.length]));
    }
  }
  const leaves = [makeLeafSprite(0), makeLeafSprite(1), makeLeafSprite(2)];
  return { flowers, leaves };
}

interface FlowerItem {
  isLeaf: boolean;
  spriteIdx: number;
  // Normalized/world garden coordinates (wide rolling meadow on y ≈ ground)
  gx: number;
  gy: number;
  gz: number;
  // 3D sculpted heart wreath coordinates (relative to origin, y-up inverted to canvas y-down)
  hx: number;
  hy: number;
  hz: number;
  // Visual parameters
  baseSize: number;
  rot: number;
  rotSpeed: number;
  swayPhase: number;
  swayAmp: number;
  morphDelay: number;
  arcLift: number;
  arcSwirl: number;
  brightness: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface Firefly {
  angle: number;
  radius: number;
  yOff: number;
  speed: number;
  phase: number;
  size: number;
  color: string;
}

interface ProjectedItem {
  item: FlowerItem;
  sx: number;
  sy: number;
  sz: number;
  scale: number;
  rot: number;
  alpha: number;
}

// Timeline constants (seconds)
const T_ACT1_END = 4.0; // Low-angle garden glide
const T_CAM_START = 3.2; // Camera crane sweep begins
const T_CAM_END = 9.0; // Camera arrives straight-on
const T_MORPH_START = 4.6; // Flowers begin rising in staggered spiral arcs
const T_MORPH_END = 10.2; // All flowers lock into the heart wreath
const T_TEXT_START = 9.3; // Inscription blooms inside the heart
const T_TEXT_END = 11.8;

function generateItems(atlas: SpriteAtlas): FlowerItem[] {
  const rng = mulberry32(20261230);
  const items: FlowerItem[] = [];
  const totalFlowers = 660;
  const totalLeaves = 240;

  const pushItem = (isLeaf: boolean, idx: number, total: number) => {
    // Heart parametric curve centered neatly around (0, 0) in world units (~[-320, 320])
    const t = ((idx + rng() * 0.65) / total) * TAU;
    const rawX = 16 * Math.pow(Math.sin(t), 3);
    const rawY = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    // Thick wreath band with clear center sanctuary (rScale < 0.64 kept empty for crisp text)
    const band = isLeaf
      ? 0.67 + Math.pow(rng(), 0.72) * 0.48
      : 0.66 + Math.pow(rng(), 0.85) * 0.42;
    const unit = 19.2 * band;
    // Offset vertically slightly so visual centroid sits near y = 0
    const hx = rawX * unit + (rng() - 0.5) * 14;
    const hy = (rawY - 1.8) * unit + (rng() - 0.5) * 14;
    // Gentle 3D pillowy depth: fuller along the mid-rim, tapered inside/outside
    const rimDist = Math.abs(band - 0.87);
    const hz = (isLeaf ? 16 : -10) + (0.22 - rimDist) * 165 + (rng() - 0.5) * 34;

    // Wide rolling 3D flower meadow plane (camera looks down -Z across ground at y ≈ 220)
    const spreadX = (rng() - 0.5) * 1480;
    const spreadZ = -180 + (rng() - 0.5) * 1380;
    const hill = Math.sin(spreadX * 0.0055) * 32 + Math.cos(spreadZ * 0.005) * 28;
    const gy = 210 + hill + (isLeaf ? 14 : (rng() - 0.5) * 18);

    // Stagger morph slightly by distance from heart bottom tip so it blooms upward organically
    const bottomNorm = clamp((hy + 290) / 580, 0, 1);
    const morphDelay = (1 - bottomNorm) * 1.45 + rng() * 0.85;

    items.push({
      isLeaf,
      spriteIdx: Math.floor(rng() * (isLeaf ? atlas.leaves.length : atlas.flowers.length)),
      gx: spreadX,
      gy,
      gz: spreadZ,
      hx,
      hy,
      hz,
      baseSize: isLeaf ? lerp(42, 68, rng()) : lerp(28, 52, rng()),
      rot: rng() * TAU,
      rotSpeed: (rng() - 0.5) * (isLeaf ? 0.35 : 0.65),
      swayPhase: rng() * TAU,
      swayAmp: lerp(2.5, 6.5, rng()),
      morphDelay,
      arcLift: lerp(70, 240, rng()),
      arcSwirl: (rng() - 0.5) * 160,
      brightness: lerp(0.84, 1.0, rng()),
    });
  };

  for (let i = 0; i < totalLeaves; i++) pushItem(true, i, totalLeaves);
  for (let i = 0; i < totalFlowers; i++) pushItem(false, i, totalFlowers);
  return items;
}

export function FloralHeartGarden() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(0);
  const [revealDone, setRevealDone] = useState(false);

  const replay = () => {
    sfx.whoosh();
    timeRef.current = 0;
    setRevealDone(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = createSurface(canvas, 2);
    const atlas = buildAtlas();
    const items = generateItems(atlas);
    const particles = new Particles();
    const projected: ProjectedItem[] = new Array(items.length);

    const stars: Star[] = Array.from({ length: 120 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.72,
      r: rand(0.6, 1.9),
      phase: Math.random() * TAU,
      speed: rand(1.0, 2.8),
    }));

    const fireflies: Firefly[] = Array.from({ length: 34 }, () => ({
      angle: Math.random() * TAU,
      radius: rand(170, 390),
      yOff: rand(-230, 230),
      speed: rand(0.18, 0.45) * (Math.random() < 0.5 ? 1 : -1),
      phase: Math.random() * TAU,
      size: rand(1.8, 3.8),
      color: Math.random() < 0.55 ? '#ffe39f' : '#ff9cb5',
    }));

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointer.ty = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    const onTap = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      sfx.softTap();
      particles.burst(px, py, {
        count: 26,
        colors: PETAL_BURST_COLORS,
        speed: [70, 290],
        size: [3.2, 6.2],
        life: [0.85, 1.75],
        shape: 'shard',
        gravity: 95,
        drag: 1.4,
      });
      particles.burst(px, py, {
        count: 10,
        colors: ['#fff6e8', '#ffe39f', '#ff9cb5'],
        speed: [50, 170],
        size: [1.8, 3.2],
        life: [0.55, 1.1],
        shape: 'dot',
        drag: 2.0,
      });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerdown', onTap);

    let markedDone = false;

    const stop = startLoop((dt) => {
      timeRef.current += dt;
      const t = timeRef.current;

      if (!markedDone && t >= T_TEXT_END) {
        markedDone = true;
        setRevealDone(true);
      } else if (markedDone && t < T_TEXT_START) {
        markedDone = false;
      }

      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 2.8);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 2.8);
      particles.update(dt);

      const { ctx, w, h } = s;

      // ── Velvet twilight sky backdrop ──
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0a0308');
      sky.addColorStop(0.5, '#1d0812');
      sky.addColorStop(1, '#2b0d18');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Horizon & twilight aura
      const camProg = easeInOutCubic(clamp((t - T_CAM_START) / (T_CAM_END - T_CAM_START), 0, 1));
      const heartBloom = easeOutCubic(clamp((t - (T_MORPH_START + 2.2)) / 3.8, 0, 1));
      drawGlow(ctx, w * 0.5, h * lerp(0.42, 0.48, camProg), Math.max(w, h) * 0.42, '#ff6f91', 0.08 + heartBloom * 0.14);
      drawGlow(ctx, w * 0.3, h * 0.25, Math.max(w, h) * 0.3, '#b388eb', 0.06);
      drawGlow(ctx, w * 0.72, h * 0.32, Math.max(w, h) * 0.28, '#f7b940', 0.055);

      // Twinkling stars
      for (const st of stars) {
        const tw = 0.3 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
        ctx.globalAlpha = tw;
        ctx.fillStyle = '#fff6e8';
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ── 3D Camera Choreography ──
      // Act 1: low gliding oblique view over rolling flower garden
      // Act 2: smooth crane lift & orbit straight-on to face the floral heart
      const idleTiltX = camProg > 0.85 ? pointer.x * 0.16 : 0;
      const idleTiltY = camProg > 0.85 ? pointer.y * 0.11 : 0;

      const act1Drift = Math.sin(t * 0.42) * 0.18;
      const glideZ = lerp(640, 180, clamp(t / T_ACT1_END, 0, 1));

      const heartScale = Math.min(w * 0.42, h * 0.335) / 315;
      const fov = Math.min(w, h) * 0.92;
      // Pull camera back far enough so the entire heart wreath fits cleanly with breathing room
      const endCamZ = (fov * 1.15) / Math.max(0.55, heartScale * 1.15);

      const camX = lerp(Math.sin(t * 0.32) * 140, 0, camProg);
      const camY = lerp(52, 0, camProg);
      const camZ = lerp(glideZ, endCamZ, camProg);
      const pitch = lerp(0.54, 0, camProg) + idleTiltY; // positive looks downward into garden plane
      const yaw = lerp(act1Drift, 0, camProg) + idleTiltX;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const cx = w / 2;
      const cy = h * 0.445;

      // Subtle garden ground glow in Act 1 fading into midnight velvet as heart forms
      if (camProg < 0.96) {
        const gg = ctx.createRadialGradient(cx, h * 0.82, 0, cx, h * 0.82, Math.max(w, h) * 0.65);
        gg.addColorStop(0, `rgba(42, 88, 62, ${(1 - camProg) * 0.24})`);
        gg.addColorStop(0.55, `rgba(28, 36, 30, ${(1 - camProg) * 0.16})`);
        gg.addColorStop(1, 'rgba(18, 6, 9, 0)');
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle gentle heartbeat once heart has bloomed
      const beat = t > T_MORPH_END ? 1 + Math.sin(t * 2.2) * 0.018 : 1;

      // ── Transform & project all blossoms & leaves ──
      let count = 0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const mRaw = clamp((t - (T_MORPH_START + it.morphDelay)) / (T_MORPH_END - T_MORPH_START - 2.1), 0, 1);
        const m = easeInOutCubic(mRaw);

        // Organic swirl arc while flowers rise out of the garden into the heart
        const arc = Math.sin(m * Math.PI);
        const breezeX = Math.sin(t * 1.1 + it.swayPhase) * it.swayAmp * (1 - m * 0.65);
        const breezeY = Math.cos(t * 0.9 + it.swayPhase * 1.3) * it.swayAmp * 0.55 * (1 - m * 0.65);

        const wx = lerp(it.gx, it.hx * beat, m) + Math.cos(it.swayPhase + m * 2.8) * it.arcSwirl * arc + breezeX;
        const wy = lerp(it.gy, it.hy * beat, m) - it.arcLift * arc + breezeY;
        const wz = lerp(it.gz, it.hz * beat, m) + Math.sin(it.swayPhase + m * 2.2) * it.arcSwirl * 0.55 * arc;

        // Translate relative to camera
        const dx = wx - camX;
        const dy = wy - camY;
        const dz = wz - camZ;

        // Rotate by yaw (Y axis) then pitch (X axis)
        const rx = dx * cosY - dz * sinY;
        const rz1 = dx * sinY + dz * cosY;
        const ry = dy * cosP - rz1 * sinP;
        const rz = dy * sinP + rz1 * cosP;

        // Camera looks along -Z, so items in front have rz < -25
        const depth = -rz;
        if (depth < 40 || depth > 2200) continue;

        const scale = fov / depth;
        const sx = cx + rx * scale;
        const sy = cy + ry * scale;
        const drawR = it.baseSize * scale;

        if (sx < -drawR * 2 || sx > w + drawR * 2 || sy < -drawR * 2 || sy > h + drawR * 2) continue;

        const fogAlpha = clamp(1 - (depth - 420) / 1450, 0.14, 1);
        const nearFade = clamp((depth - 40) / 90, 0, 1);
        projected[count++] = {
          item: it,
          sx,
          sy,
          sz: depth,
          scale,
          rot: it.rot + t * it.rotSpeed * 0.4 + arc * 1.1,
          alpha: fogAlpha * nearFade * it.brightness,
        };
      }

      // Painter's algorithm sort: farthest first
      const active = projected.slice(0, count);
      active.sort((a, b) => b.sz - a.sz);

      // Soft warm inner sanctuary glow behind the floral heart
      if (heartBloom > 0.01) {
        drawGlow(ctx, cx, cy, Math.min(w, h) * 0.34, '#3d1020', heartBloom * 0.72);
        drawGlow(ctx, cx, cy, Math.min(w, h) * 0.24, '#ff6f91', heartBloom * 0.2);
      }

      // Draw leaves & blossoms
      for (let i = 0; i < count; i++) {
        const p = active[i];
        const it = p.item;
        const sprite = it.isLeaf ? atlas.leaves[it.spriteIdx] : atlas.flowers[it.spriteIdx];
        const sz = it.baseSize * p.scale;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.sx, p.sy);
        ctx.rotate(p.rot);
        ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }

      // Floating golden fireflies orbiting the garden & heart
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of fireflies) {
        const ang = f.angle + t * f.speed;
        const rad = f.radius * lerp(1.5, heartScale * 0.95, camProg);
        const fx = cx + Math.cos(ang) * rad;
        const fy = cy + f.yOff * lerp(0.8, heartScale, camProg) + Math.sin(t * 2.1 + f.phase) * 22;
        const pulse = 0.45 + 0.55 * Math.sin(t * 3.4 + f.phase);
        drawGlow(ctx, fx, fy, f.size * 5.2, f.color, pulse * 0.65);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#fff9eb';
        ctx.beginPath();
        ctx.arc(fx, fy, f.size * 0.55, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // ── Inscription inside the Floral Heart ("I love you / forever and ever") ──
      const textProg = easeOutCubic(clamp((t - T_TEXT_START) / (T_TEXT_END - T_TEXT_START), 0, 1));
      if (textProg > 0.005) {
        ctx.save();
        const textScale = lerp(0.88, 1, textProg);
        // Responsive font sizes guaranteed to stay inside the hollow of the heart wreath
        const innerSpan = Math.min(w * 0.42, h * 0.34);
        const f1 = Math.max(22, Math.min(54, innerSpan * 0.21));
        const f2 = Math.max(15, Math.min(34, innerSpan * 0.132));
        const textY = cy + innerSpan * 0.04;

        ctx.translate(cx, textY);
        ctx.scale(textScale, textScale);
        ctx.globalAlpha = textProg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Warm champagne outer halo
        ctx.shadowColor = 'rgba(255, 111, 145, 0.72)';
        ctx.shadowBlur = 24;

        const g1 = ctx.createLinearGradient(-innerSpan * 0.4, -f1, innerSpan * 0.4, f1);
        g1.addColorStop(0, '#fff7e8');
        g1.addColorStop(0.5, '#f7e7ce');
        g1.addColorStop(1, '#ffb3c6');
        ctx.fillStyle = g1;
        ctx.font = `italic 600 ${f1}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillText(finale.garden.line1, 0, -f2 * 0.78);

        ctx.shadowColor = 'rgba(247, 231, 206, 0.55)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#f7e7ce';
        ctx.font = `italic 500 ${f2}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillText(finale.garden.line2, 0, f1 * 0.42);

        // Delicate gilt divider flourish below text
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(247, 231, 206, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-f2 * 1.4, f1 * 0.92);
        ctx.lineTo(f2 * 1.4, f1 * 0.92);
        ctx.stroke();

        ctx.restore();
      }

      // Click/tap petal bursts
      particles.draw(ctx);
    });

    return () => {
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onTap);
      stop();
      s.dispose();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 h-full w-full">
      <canvas ref={canvasRef} className="h-full w-full cursor-pointer" aria-label="3D flower garden transforming into a floral heart" />

      {/* Subtle caption & replay control */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex flex-col items-center gap-2 px-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: revealDone ? 0.9 : 0.45, y: 0 }}
          transition={{ duration: 0.7 }}
          className="font-mono text-[10px] tracking-[0.24em] text-champagne/70 uppercase"
        >
          {revealDone ? finale.garden.caption : 'Watch the garden bloom…'}
        </motion.div>
        {revealDone && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={replay}
            className="pointer-events-auto glass flex items-center gap-1.5 rounded-full px-4 py-1.5 font-mono text-[10px] font-medium tracking-[0.2em] text-champagne/90 uppercase transition hover:border-champagne/40 hover:text-champagne"
          >
            <RestartIcon size={13} />
            Replay Reveal
          </motion.button>
        )}
      </div>
    </div>
  );
}
