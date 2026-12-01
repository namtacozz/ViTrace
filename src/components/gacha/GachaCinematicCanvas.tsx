import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../audio/soundEngine';

export type CinematicRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface GachaCinematicCanvasProps {
  active: boolean;
  rarity: CinematicRarity;
  skipAnimations?: boolean;
  onImpact?: () => void;
  onComplete?: () => void;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface PaletteTokens {
  skyBg: RgbColor;
  cardLight: RgbColor;
  ink: RgbColor;
  ink2: RgbColor;
  sky: RgbColor;
  skySoft: RgbColor;
  epic: RgbColor;
  epicSoft: RgbColor;
  honey: RgbColor;
  coral: RgbColor;
  matcha: RgbColor;
  lav: RgbColor;
  peach: RgbColor;
  rainbow: RgbColor[];
}

interface StardustParticle {
  angle: number;
  dist: number;
  speed: number;
  size: number;
  alpha: number;
  twinklePhase: number;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: RgbColor;
}

interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  color: RgbColor;
  shape: 'spark' | 'shard' | 'ember' | 'star4' | 'dot';
  gravity: number;
  drag: number;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  color: RgbColor;
  bornAt: number;
  duration: number;
  width: number;
}

const PHASE1_MS = 900;
const PHASE2_MS: Record<CinematicRarity, number> = {
  common: 680,
  rare: 1120,
  epic: 1360,
  legendary: 1700,
};

function parseCssColor(raw: string, fallback: RgbColor): RgbColor {
  const s = raw.trim();
  if (!s) return fallback;
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return { r, g, b };
      }
    } else if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return { r, g, b };
      }
    }
  }
  const rgbMatch = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return {
      r: Math.round(Number(rgbMatch[1])),
      g: Math.round(Number(rgbMatch[2])),
      b: Math.round(Number(rgbMatch[3])),
    };
  }
  return fallback;
}

function rgba(c: RgbColor, a: number): string {
  const clamped = Math.max(0, Math.min(1, a));
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${clamped.toFixed(3)})`;
}

function luminance(c: RgbColor): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

function readPaletteTokens(): PaletteTokens {
  const style =
    typeof window !== 'undefined' && typeof document !== 'undefined'
      ? window.getComputedStyle(document.documentElement)
      : null;
  const get = (name: string, fb: RgbColor): RgbColor =>
    style ? parseCssColor(style.getPropertyValue(name), fb) : fb;

  const canvas = get('--canvas', { r: 24, g: 24, b: 24 });
  const ink = get('--ink', { r: 52, g: 41, b: 35 });
  const ink2 = get('--ink-2', { r: 74, g: 58, b: 49 });
  const card = get('--card', { r: 255, g: 253, b: 248 });
  const sky = get('--sky', { r: 122, g: 184, b: 232 });
  const skySoft = get('--sky-soft', { r: 203, g: 230, b: 251 });
  const epic = get('--epic', { r: 200, g: 123, b: 40 });
  const epicSoft = get('--epic-soft', { r: 251, g: 228, b: 194 });
  const honey = get('--honey', { r: 247, g: 202, b: 99 });
  const coral = get('--coral', { r: 228, g: 107, b: 122 });
  const matcha = get('--matcha', { r: 125, g: 179, b: 107 });
  const lav = get('--lav', { r: 185, g: 164, b: 224 });
  const peach = get('--peach', { r: 242, g: 166, b: 121 });

  // Warm dark sky backdrop: pick darker of --canvas (dark mode) or --ink (light mode), never pure black
  const rawDark = luminance(canvas) < luminance(ink) ? canvas : ink;
  const skyBg: RgbColor = {
    r: Math.max(24, Math.min(48, rawDark.r)),
    g: Math.max(22, Math.min(42, rawDark.g)),
    b: Math.max(20, Math.min(38, rawDark.b)),
  };

  // Bright highlight tint for flash/cores
  const cardLight: RgbColor = luminance(card) > 150 ? card : { r: 250, g: 242, b: 230 };

  return {
    skyBg,
    cardLight,
    ink,
    ink2,
    sky,
    skySoft,
    epic,
    epicSoft,
    honey,
    coral,
    matcha,
    lav,
    peach,
    rainbow: [coral, honey, matcha, sky, lav, peach],
  };
}

function getTierColors(tier: CinematicRarity, p: PaletteTokens): RgbColor[] {
  switch (tier) {
    case 'common':
      return [p.cardLight, p.honey, p.skySoft];
    case 'rare':
      return [p.sky, p.skySoft, p.cardLight];
    case 'epic':
      return [p.epic, p.honey, p.peach, p.epicSoft];
    case 'legendary':
      return p.rainbow;
  }
}

function buildLightningBolt(
  x0: number,
  y0: number,
  angle: number,
  length: number,
  segments: number,
  jitter: number,
  color: RgbColor,
  bornAt: number,
  duration: number,
  width: number
): LightningBolt {
  const points: Array<{ x: number; y: number }> = [{ x: x0, y: y0 }];
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const spread = i === segments ? 0 : (Math.random() - 0.5) * 2 * jitter * (1 - t * 0.35);
    points.push({
      x: x0 + Math.cos(angle) * length * t + perpX * spread,
      y: y0 + Math.sin(angle) * length * t + perpY * spread,
    });
  }
  return { points, color, bornAt, duration, width };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rot: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRuneRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  sides: number,
  color: RgbColor,
  alpha: number,
  lineWidth: number
): void {
  if (alpha <= 0.01 || radius <= 2) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = lineWidth;

  // Outer & inner concentric rings
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = rgba(color, alpha * 0.65);
  ctx.lineWidth = Math.max(1, lineWidth * 0.65);
  ctx.stroke();

  // Inscribed geometric polygon
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const px = Math.cos(a) * radius * 0.86;
    const py = Math.sin(a) * radius * 0.86;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = rgba(color, alpha * 0.85);
  ctx.lineWidth = Math.max(1.2, lineWidth * 0.75);
  ctx.stroke();

  // Star-like inner chord & rune tick marks
  const tickCount = sides * 2;
  ctx.beginPath();
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2;
    const r0 = radius * 0.86;
    const r1 = radius;
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
  }
  ctx.strokeStyle = rgba(color, alpha * 0.75);
  ctx.lineWidth = Math.max(1, lineWidth * 0.6);
  ctx.stroke();

  ctx.restore();
}

export const GachaCinematicCanvas: React.FC<GachaCinematicCanvasProps> = ({
  active,
  rarity,
  skipAnimations = false,
  onImpact,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onImpactRef = useRef(onImpact);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onImpactRef.current = onImpact;
  }, [onImpact]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (skipAnimations || prefersReducedMotion) {
      const id = window.setTimeout(() => {
        onImpactRef.current?.();
        onCompleteRef.current?.();
      }, 0);
      return () => window.clearTimeout(id);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onImpactRef.current?.();
      onCompleteRef.current?.();
      return;
    }

    const palette = readPaletteTokens();
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const rayCount = 16;
    let maxRayR = Math.hypot(width, height) * 0.68;
    let cachedRayGradients: CanvasGradient[] = [];
    const buildRayGradients = () => {
      maxRayR = Math.hypot(width, height) * 0.68;
      cachedRayGradients = Array.from({ length: rayCount }, (_, i) => {
        const rayColor = palette.rainbow[i % palette.rainbow.length];
        const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, maxRayR);
        grad.addColorStop(0, rgba(palette.cardLight, 0.36));
        grad.addColorStop(0.35, rgba(rayColor, 0.28));
        grad.addColorStop(1, rgba(rayColor, 0));
        return grad;
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildRayGradients();
    };
    resize();
    window.addEventListener('resize', resize);

    // Determine fake-out upgrade drama (~25%)
    let fakeoutInitialTier: CinematicRarity | null = null;
    if (rarity === 'epic' && Math.random() < 0.25) {
      fakeoutInitialTier = 'rare';
    } else if (rarity === 'legendary' && Math.random() < 0.25) {
      fakeoutInitialTier = Math.random() < 0.7 ? 'epic' : 'rare';
    }

    // Build swirling stardust field (~40 particles on mobile, 72 on desktop)
    const maxDim = Math.max(width, height);
    const stardustCount = width < 640 ? 40 : 72;
    const stardust: StardustParticle[] = Array.from({ length: stardustCount }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 60 + Math.random() * (maxDim * 0.58),
      speed: (0.28 + Math.random() * 0.55) * (Math.random() < 0.5 ? 1 : -1),
      size: 1.2 + Math.random() * 2.4,
      alpha: 0.25 + Math.random() * 0.65,
      twinklePhase: Math.random() * Math.PI * 2,
    }));

    const trailParticles: TrailParticle[] = [];
    const explosionParticles: ExplosionParticle[] = [];
    const lightningBolts: LightningBolt[] = [];

    const totalMs = PHASE1_MS + PHASE2_MS[rarity];
    let startTime = performance.now();
    let lastTime = startTime;
    let hiddenAt: number | null = null;
    let fakeoutCracked = false;
    let impactTriggered = false;
    let completed = false;
    let rafId = 0;

    soundEngine.playMeteorWhoosh();

    const spawnExplosion = (cx: number, cy: number, nowElapsed: number) => {
      const colors = getTierColors(rarity, palette);

      if (rarity === 'common') {
        // 28 crisp ink sparks
        for (let i = 0; i < 28; i++) {
          const angle = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
          const speed = 170 + Math.random() * 260;
          explosionParticles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 3 + Math.random() * 4.5,
            rot: angle,
            vrot: (Math.random() - 0.5) * 6,
            life: 0,
            maxLife: 0.42 + Math.random() * 0.24,
            color: colors[i % colors.length],
            shape: 'spark',
            gravity: 140,
            drag: 0.94,
          });
        }
        return;
      }

      if (rarity === 'rare') {
        // 90 sapphire crystal shards
        for (let i = 0; i < 90; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 150 + Math.random() * 460;
          explosionParticles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 4 + Math.random() * 8,
            rot: angle,
            vrot: (Math.random() - 0.5) * 9,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.5,
            color: colors[i % colors.length],
            shape: i % 4 === 0 ? 'spark' : 'shard',
            gravity: 160,
            drag: 0.95,
          });
        }
        return;
      }

      if (rarity === 'epic') {
        // 170 amber-gold embers
        for (let i = 0; i < 170; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 140 + Math.random() * 580;
          explosionParticles.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 3.5 + Math.random() * 7.5,
            rot: angle,
            vrot: (Math.random() - 0.5) * 10,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.65,
            color: colors[i % colors.length],
            shape: i % 3 === 0 ? 'spark' : i % 5 === 0 ? 'shard' : 'ember',
            gravity: 190,
            drag: 0.955,
          });
        }
        // Golden lightning streaks radiating from impact
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
          lightningBolts.push(
            buildLightningBolt(
              cx,
              cy,
              a,
              150 + Math.random() * 190,
              7,
              22,
              i % 2 === 0 ? palette.honey : palette.epic,
              nowElapsed,
              380 + Math.random() * 160,
              2.6
            )
          );
        }
        return;
      }

      // Legendary: 300 prismatic rainbow particles & 4-point stars with gravity/drag physics
      for (let i = 0; i < 300; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 130 + Math.random() * 720;
        const shapeRoll = i % 5;
        const shape: ExplosionParticle['shape'] =
          shapeRoll === 0 || shapeRoll === 1
            ? 'star4'
            : shapeRoll === 2
              ? 'shard'
              : shapeRoll === 3
                ? 'spark'
                : 'dot';
        explosionParticles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: shape === 'star4' ? 6 + Math.random() * 10 : 3.5 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
          life: 0,
          maxLife: 0.78 + Math.random() * 0.88,
          color: palette.rainbow[i % palette.rainbow.length],
          shape,
          gravity: 240,
          drag: 0.962,
        });
      }
      // Prismatic lightning bursts on impact
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        lightningBolts.push(
          buildLightningBolt(
            cx,
            cy,
            a,
            190 + Math.random() * 230,
            8,
            26,
            palette.rainbow[i % palette.rainbow.length],
            nowElapsed,
            420 + Math.random() * 180,
            3
          )
        );
      }
    };

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const cx = width * 0.5;
      const cy = height * 0.5;

      ctx.clearRect(0, 0, width, height);

      // Compute backdrop alpha (fade in during phase 1, fade out during phase 2)
      let bgAlpha = 0.85;
      if (elapsed < 160) {
        bgAlpha = (elapsed / 160) * 0.85;
      } else if (elapsed > PHASE1_MS) {
        const p2 = Math.min(1, (elapsed - PHASE1_MS) / PHASE2_MS[rarity]);
        // Fade backdrop away quickly once card pops in so reveal card shines cleanly
        bgAlpha = Math.max(0, 0.85 * Math.pow(1 - p2, 1.7));
      }

      if (bgAlpha > 0.005) {
        ctx.fillStyle = rgba(palette.skyBg, bgAlpha);
        ctx.fillRect(0, 0, width, height);
      }

      // Phase 1: Swirling stardust + meteor streaking from top-right to center
      if (elapsed < PHASE1_MS) {
        const t = Math.min(1, elapsed / PHASE1_MS);
        const visualTier: CinematicRarity =
          fakeoutInitialTier && t < 0.55 ? fakeoutInitialTier : rarity;
        const activeColors = getTierColors(visualTier, palette);
        const primaryColor = activeColors[0];
        const secondaryColor = activeColors[1] ?? palette.honey;

        // Swirling stardust
        for (const s of stardust) {
          s.angle += s.speed * dt;
          const pull = 1 - t * 0.24;
          const sx = cx + Math.cos(s.angle) * s.dist * pull;
          const sy = cy + Math.sin(s.angle) * s.dist * pull;
          const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.008 + s.twinklePhase);
          ctx.fillStyle = rgba(palette.cardLight, s.alpha * twinkle * (bgAlpha / 0.85));
          ctx.beginPath();
          ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Curved meteor flight from top-right to center with accelerating dive
        const easeT = t < 0.55 ? Math.pow(t / 0.55, 1.25) * 0.55 : 0.55 + Math.pow((t - 0.55) / 0.45, 1.45) * 0.45;
        const startX = width * 0.94;
        const startY = height * 0.06;
        const ctrlX = width * 0.62;
        const ctrlY = height * 0.14;
        const inv = 1 - easeT;
        const mx = inv * inv * startX + 2 * inv * easeT * ctrlX + easeT * easeT * cx;
        const my = inv * inv * startY + 2 * inv * easeT * ctrlY + easeT * easeT * cy;

        // Trigger fake-out crack at 55% flight
        if (fakeoutInitialTier && !fakeoutCracked && t >= 0.55) {
          fakeoutCracked = true;
          soundEngine.playFakeoutCrack();
          const boltCount = rarity === 'legendary' ? 10 : 7;
          for (let i = 0; i < boltCount; i++) {
            const a = (i / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
            lightningBolts.push(
              buildLightningBolt(
                mx,
                my,
                a,
                95 + Math.random() * 115,
                6,
                18,
                rarity === 'legendary' ? palette.rainbow[i % palette.rainbow.length] : palette.honey,
                elapsed,
                300,
                3.2
              )
            );
          }
          // Burst of crack sparks around meteor head
          for (let i = 0; i < 36; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 120 + Math.random() * 260;
            trailParticles.push({
              x: mx,
              y: my,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              life: 0,
              maxLife: 0.34 + Math.random() * 0.18,
              size: 3 + Math.random() * 5,
              color:
                rarity === 'legendary'
                  ? palette.rainbow[i % palette.rainbow.length]
                  : palette.honey,
            });
          }
        }

        // Emit meteor trail sparks each frame
        const emitCount = visualTier === 'legendary' ? 7 : visualTier === 'epic' ? 5 : 3;
        for (let i = 0; i < emitCount; i++) {
          const jitterAngle = Math.random() * Math.PI * 2;
          const jitterSpd = 18 + Math.random() * 75;
          trailParticles.push({
            x: mx + (Math.random() - 0.5) * 14,
            y: my + (Math.random() - 0.5) * 14,
            vx: Math.cos(jitterAngle) * jitterSpd + 45,
            vy: Math.sin(jitterAngle) * jitterSpd - 35,
            life: 0,
            maxLife: 0.25 + Math.random() * 0.28,
            size: 2.5 + Math.random() * (visualTier === 'legendary' ? 6.5 : 4.5),
            color: activeColors[Math.floor(Math.random() * activeColors.length)],
          });
        }

        // Draw tapered comet tail behind meteor
        const tailSteps = 14;
        for (let i = tailSteps; i >= 1; i--) {
          const prevT = Math.max(0, easeT - i * 0.022);
          const pinv = 1 - prevT;
          const tx = pinv * pinv * startX + 2 * pinv * prevT * ctrlX + prevT * prevT * cx;
          const ty = pinv * pinv * startY + 2 * pinv * prevT * ctrlY + prevT * prevT * cy;
          const frac = 1 - i / tailSteps;
          const r = (visualTier === 'legendary' ? 28 : visualTier === 'epic' ? 22 : 17) * frac;
          const c =
            visualTier === 'legendary'
              ? palette.rainbow[i % palette.rainbow.length]
              : i % 2 === 0
                ? primaryColor
                : secondaryColor;
          ctx.fillStyle = rgba(c, frac * 0.42);
          ctx.beginPath();
          ctx.arc(tx, ty, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw meteor outer glow + hot core
        const headRadius =
          visualTier === 'legendary' ? 32 : visualTier === 'epic' ? 26 : visualTier === 'rare' ? 21 : 16;
        const glow = ctx.createRadialGradient(mx, my, 2, mx, my, headRadius * 2.4);
        glow.addColorStop(0, rgba(palette.cardLight, 0.98));
        glow.addColorStop(0.35, rgba(primaryColor, 0.85));
        glow.addColorStop(0.7, rgba(secondaryColor, 0.32));
        glow.addColorStop(1, rgba(secondaryColor, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, my, headRadius * 2.4, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 4-point star flare at meteor head
        ctx.fillStyle = rgba(palette.cardLight, 0.95);
        drawFourPointStar(ctx, mx, my, headRadius * 1.45, headRadius * 0.32, elapsed * 0.01);

        // Brief flash right after fake-out crack
        if (fakeoutCracked && t >= 0.55 && t < 0.67) {
          const flashAlpha = (1 - (t - 0.55) / 0.12) * 0.34;
          ctx.fillStyle = rgba(
            rarity === 'legendary' ? palette.cardLight : palette.honey,
            flashAlpha
          );
          ctx.fillRect(0, 0, width, height);
        }
      }

      // Trigger Phase 2 impact at 900ms
      if (elapsed >= PHASE1_MS && !impactTriggered) {
        impactTriggered = true;
        spawnExplosion(cx, cy, elapsed);
        onImpactRef.current?.();
      }

      // Phase 2: Impact explosion, rune rings, prism rays, flash
      if (elapsed >= PHASE1_MS) {
        const p2Elapsed = elapsed - PHASE1_MS;
        const p2Dur = PHASE2_MS[rarity];
        const p2 = Math.min(1, p2Elapsed / p2Dur);
        const easeOut = 1 - Math.pow(1 - p2, 3);
        const fade = Math.max(0, 1 - Math.pow(p2, 1.45));

        // Legendary 16 sweeping prism rays + impact flash (using cached radial gradients)
        if (rarity === 'legendary') {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(p2Elapsed * 0.0007);
          ctx.globalAlpha = fade;
          for (let i = 0; i < rayCount; i++) {
            const a = (i / rayCount) * Math.PI * 2;
            const spread = 0.065;
            ctx.fillStyle = cachedRayGradients[i];
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, maxRayR, a - spread, a + spread);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Impact flash (fades over first 280ms)
          if (p2Elapsed < 280) {
            const flashA = Math.pow(1 - p2Elapsed / 280, 1.8) * 0.68;
            ctx.fillStyle = rgba(palette.cardLight, flashA);
            ctx.fillRect(0, 0, width, height);
          }

          // 3 counter-rotating magic circles
          const baseR = Math.min(width, height) * 0.36;
          drawRuneRing(
            ctx,
            cx,
            cy,
            baseR * (0.35 + easeOut * 0.92),
            p2Elapsed * 0.0014,
            8,
            palette.honey,
            fade * 0.85,
            3
          );
          drawRuneRing(
            ctx,
            cx,
            cy,
            baseR * (0.24 + easeOut * 0.68),
            -p2Elapsed * 0.0021,
            6,
            palette.lav,
            fade * 0.8,
            2.4
          );
          drawRuneRing(
            ctx,
            cx,
            cy,
            baseR * (0.16 + easeOut * 0.45),
            p2Elapsed * 0.0029,
            12,
            palette.sky,
            fade * 0.75,
            2
          );
        } else if (rarity === 'epic') {
          // 2 counter-rotating rune rings
          const baseR = Math.min(width, height) * 0.31;
          drawRuneRing(
            ctx,
            cx,
            cy,
            baseR * (0.32 + easeOut * 0.85),
            p2Elapsed * 0.0015,
            8,
            palette.honey,
            fade * 0.82,
            2.8
          );
          drawRuneRing(
            ctx,
            cx,
            cy,
            baseR * (0.2 + easeOut * 0.56),
            -p2Elapsed * 0.0023,
            6,
            palette.epic,
            fade * 0.78,
            2.2
          );
          if (p2Elapsed < 180) {
            ctx.fillStyle = rgba(palette.honey, (1 - p2Elapsed / 180) * 0.3);
            ctx.fillRect(0, 0, width, height);
          }
        } else if (rarity === 'rare') {
          // 1 rotating geometric rune ring
          const baseR = Math.min(width, height) * 0.27;
          drawRuneRing(
            ctx,
            cx,
            cy,
            baseR * (0.3 + easeOut * 0.82),
            p2Elapsed * 0.0016,
            6,
            palette.sky,
            fade * 0.85,
            2.6
          );
        } else {
          // Common crisp ink shockwave ring
          ctx.strokeStyle = rgba(palette.cardLight, fade * 0.65);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, 34 + easeOut * 140, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Update & draw trail particles
      for (let i = trailParticles.length - 1; i >= 0; i--) {
        const tp = trailParticles[i];
        tp.life += dt;
        if (tp.life >= tp.maxLife) {
          trailParticles.splice(i, 1);
          continue;
        }
        tp.x += tp.vx * dt;
        tp.y += tp.vy * dt;
        const a = 1 - tp.life / tp.maxLife;
        ctx.fillStyle = rgba(tp.color, a * 0.9);
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, tp.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw explosion particles
      for (let i = explosionParticles.length - 1; i >= 0; i--) {
        const ep = explosionParticles[i];
        ep.life += dt;
        if (ep.life >= ep.maxLife) {
          explosionParticles.splice(i, 1);
          continue;
        }
        const dragStep = Math.pow(ep.drag, dt * 60);
        ep.vx *= dragStep;
        ep.vy = ep.vy * dragStep + ep.gravity * dt;
        ep.x += ep.vx * dt;
        ep.y += ep.vy * dt;
        ep.rot += ep.vrot * dt;

        const lifeFrac = 1 - ep.life / ep.maxLife;
        const alpha = Math.min(1, lifeFrac * 1.35);

        ctx.fillStyle = rgba(ep.color, alpha);

        if (ep.shape === 'star4') {
          drawFourPointStar(ctx, ep.x, ep.y, ep.size * (0.5 + 0.5 * lifeFrac), ep.size * 0.26, ep.rot);
        } else if (ep.shape === 'shard') {
          ctx.save();
          ctx.translate(ep.x, ep.y);
          ctx.rotate(ep.rot);
          ctx.beginPath();
          ctx.moveTo(ep.size * 1.2, 0);
          ctx.lineTo(0, ep.size * 0.55);
          ctx.lineTo(-ep.size * 1.1, 0);
          ctx.lineTo(0, -ep.size * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (ep.shape === 'spark') {
          ctx.save();
          ctx.translate(ep.x, ep.y);
          ctx.rotate(Math.atan2(ep.vy, ep.vx));
          ctx.fillRect(-ep.size * 1.4, -ep.size * 0.28, ep.size * 2.8, ep.size * 0.56);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, ep.size * (0.45 + 0.55 * lifeFrac), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw active lightning bolts
      for (let i = lightningBolts.length - 1; i >= 0; i--) {
        const bolt = lightningBolts[i];
        const age = elapsed - bolt.bornAt;
        if (age >= bolt.duration) {
          lightningBolts.splice(i, 1);
          continue;
        }
        const a = Math.max(0, 1 - age / bolt.duration);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let j = 0; j < bolt.points.length; j++) {
          const pt = bolt.points[j];
          if (j === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = rgba(bolt.color, a * 0.92);
        ctx.lineWidth = bolt.width * (0.6 + 0.6 * a);
        ctx.stroke();

        ctx.strokeStyle = rgba(palette.cardLight, a * 0.9);
        ctx.lineWidth = Math.max(1, bolt.width * 0.42);
        ctx.stroke();
        ctx.restore();
      }

      if (elapsed < totalMs) {
        if (!document.hidden) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      } else if (!completed) {
        completed = true;
        ctx.clearRect(0, 0, width, height);
        onCompleteRef.current?.();
      }
    };

    const handleVisibilityChange = () => {
      if (completed) return;
      if (document.hidden) {
        hiddenAt = performance.now();
        window.cancelAnimationFrame(rafId);
      } else if (hiddenAt !== null) {
        const pausedDuration = performance.now() - hiddenAt;
        startTime += pausedDuration;
        lastTime += pausedDuration;
        hiddenAt = null;
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      hiddenAt = performance.now();
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [active, rarity, skipAnimations]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 1205,
      }}
    />
  );
};
