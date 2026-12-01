import React, { useEffect, useRef } from 'react';
import { PENS, type PenId } from '../../config/pens';
import { BOARD_SIZE } from '../../engine/pathfinding';
import type { Coord, EdgeCoord, GameState, PlayerId } from '../../engine/types';

export interface BoardCastCanvasProps {
  gameState: GameState;
  active: boolean;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface BoardPalette {
  seats: RgbColor[];
  honey: RgbColor;
  epic: RgbColor;
  sky: RgbColor;
  coral: RgbColor;
  matcha: RgbColor;
  lav: RgbColor;
  peach: RgbColor;
  cardLight: RgbColor;
  ink: RgbColor;
  rainbow: RgbColor[];
}

interface ArcEffect {
  from: Coord;
  to: Coord;
  color: RgbColor;
  duration: number;
  isLegendary: boolean;
}

interface ShockwaveEffect {
  center: Coord;
  maxRadiusCells: number;
  color: RgbColor;
  secondaryColor: RgbColor;
  rings: number;
  delayMs: number;
  duration: number;
  isRainbow: boolean;
}

interface MeteorDropEffect {
  target: Coord;
  duration: number;
  color: RgbColor;
}

interface EdgeFlashEffect {
  edge: EdgeCoord;
  color: RgbColor;
  duration: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  delaySec: number;
  color: RgbColor;
  shape: 'spark' | 'star4' | 'dot';
  gravity: number;
  drag: number;
}

interface PrismBurstEffect {
  center: Coord;
  duration: number;
}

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

function readBoardPalette(): BoardPalette {
  const style =
    typeof window !== 'undefined' && typeof document !== 'undefined'
      ? window.getComputedStyle(document.documentElement)
      : null;
  const get = (name: string, fb: RgbColor): RgbColor =>
    style ? parseCssColor(style.getPropertyValue(name), fb) : fb;

  const coral = get('--coral', { r: 228, g: 107, b: 122 });
  const sky = get('--sky', { r: 122, g: 184, b: 232 });
  const matcha = get('--matcha', { r: 125, g: 179, b: 107 });
  const lav = get('--lav', { r: 185, g: 164, b: 224 });
  const honey = get('--honey', { r: 247, g: 202, b: 99 });
  const epic = get('--epic', { r: 200, g: 123, b: 40 });
  const peach = get('--peach', { r: 242, g: 166, b: 121 });
  const ink = get('--ink', { r: 52, g: 41, b: 35 });
  const card = get('--card', { r: 255, g: 253, b: 248 });
  const cardLum = 0.2126 * card.r + 0.7152 * card.g + 0.0722 * card.b;
  const cardLight: RgbColor = cardLum > 150 ? card : { r: 250, g: 242, b: 230 };

  const p0 = get('--p0-color', coral);
  const p1 = get('--p1-color', sky);
  const p2 = get('--p2-color', matcha);
  const p3 = get('--p3-color', lav);

  return {
    seats: [p0, p1, p2, p3],
    honey,
    epic,
    sky,
    coral,
    matcha,
    lav,
    peach,
    cardLight,
    ink,
    rainbow: [coral, honey, matcha, sky, lav, peach],
  };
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

function isAreaErasurePen(penId: PenId | undefined): boolean {
  return (
    penId === 'tay' ||
    penId === 'gom' ||
    penId === 'dai_tay' ||
    penId === 'thien_thach' ||
    penId === 'min_muc' ||
    penId === 'muc_tran'
  );
}

export const BoardCastCanvas: React.FC<BoardCastCanvasProps> = ({ gameState, active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const events = gameState.lastTurnEvents ?? [];
    const actions = Object.values(gameState.lastTurnActions ?? {});
    if (events.length === 0 && actions.length === 0) return;

    const palette = readBoardPalette();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let width = canvas.clientWidth || 360;
    let height = canvas.clientHeight || 360;

    const syncSize = () => {
      width = Math.max(1, canvas.clientWidth || 360);
      height = Math.max(1, canvas.clientHeight || 360);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncSize();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncSize);
      resizeObserver.observe(canvas);
    }

    const cellPx = (c: Coord): { x: number; y: number } => ({
      x: ((c.x + 0.5) / BOARD_SIZE) * width,
      y: ((c.y + 0.5) / BOARD_SIZE) * height,
    });

    const edgeSegmentPx = (e: EdgeCoord): { x0: number; y0: number; x1: number; y1: number; mx: number; my: number } => {
      if (e.orientation === 'v') {
        const x = ((e.x + 1) / BOARD_SIZE) * width;
        const y0 = (e.y / BOARD_SIZE) * height;
        const y1 = ((e.y + 1) / BOARD_SIZE) * height;
        return { x0: x, y0, x1: x, y1, mx: x, my: (y0 + y1) * 0.5 };
      }
      const y = ((e.y + 1) / BOARD_SIZE) * height;
      const x0 = (e.x / BOARD_SIZE) * width;
      const x1 = ((e.x + 1) / BOARD_SIZE) * width;
      return { x0, y0: y, x1, y1: y, mx: (x0 + x1) * 0.5, my: y };
    };

    const getPlayerColor = (playerId: PlayerId): RgbColor => {
      const player = gameState.players.find((p) => p.id === playerId);
      if (!player) return palette.honey;
      return palette.seats[player.seatIndex % palette.seats.length];
    };

    const getPlayerPos = (playerId: PlayerId): Coord => {
      const player = gameState.players.find((p) => p.id === playerId);
      return player ? player.pos : { x: 4, y: 4 };
    };

    const arcs: ArcEffect[] = [];
    const shockwaves: ShockwaveEffect[] = [];
    const meteorDrops: MeteorDropEffect[] = [];
    const edgeFlashes: EdgeFlashEffect[] = [];
    const prismBursts: PrismBurstEffect[] = [];
    const particles: BurstParticle[] = [];

    const spawnBurst = (
      px: number,
      py: number,
      count: number,
      colors: RgbColor[],
      opts?: {
        speedMin?: number;
        speedMax?: number;
        sizeMin?: number;
        sizeMax?: number;
        shape?: BurstParticle['shape'] | 'mixed_legendary';
        delaySec?: number;
        gravity?: number;
      }
    ) => {
      const speedMin = opts?.speedMin ?? 55;
      const speedMax = opts?.speedMax ?? 185;
      const sizeMin = opts?.sizeMin ?? 2.5;
      const sizeMax = opts?.sizeMax ?? 5.5;
      const delaySec = opts?.delaySec ?? 0;
      const gravity = opts?.gravity ?? 95;

      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        let shape: BurstParticle['shape'] = 'spark';
        if (opts?.shape === 'mixed_legendary') {
          shape = i % 3 === 0 || i % 3 === 1 ? 'star4' : 'spark';
        } else if (opts?.shape) {
          shape = opts.shape;
        }
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          rot: angle,
          vrot: (Math.random() - 0.5) * 10,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.42,
          delaySec,
          color: colors[i % colors.length],
          shape,
          gravity,
          drag: 0.94,
        });
      }
    };

    let hasLegendaryCast = false;
    const legendaryCenters: Coord[] = [];
    const erasedCoords: Coord[] = [];

    // 1. Inspect lastTurnActions for area casts, meteors, and Legendary pen casts
    for (const act of actions) {
      if (act.type !== 'draw' || !act.penId) continue;
      const def = PENS[act.penId];
      if (!def) continue;

      const actorColor = getPlayerColor(act.playerId);
      const centerCoord: Coord =
        act.target ??
        (act.targetEdge ? { x: act.targetEdge.x, y: act.targetEdge.y } : undefined) ??
        (act.affected?.cells?.[0]) ??
        getPlayerPos(act.playerId);

      if (def.rarity === 'legendary') {
        hasLegendaryCast = true;
        legendaryCenters.push(centerCoord);
      }

      if (act.penId === 'thien_thach') {
        meteorDrops.push({
          target: centerCoord,
          duration: 260,
          color: palette.epic,
        });
        shockwaves.push({
          center: centerCoord,
          maxRadiusCells: 2.35,
          color: palette.coral,
          secondaryColor: palette.honey,
          rings: 3,
          delayMs: 240,
          duration: 820,
          isRainbow: true,
        });
        const pt = cellPx(centerCoord);
        spawnBurst(pt.x, pt.y, 44, palette.rainbow, {
          speedMin: 80,
          speedMax: 260,
          sizeMin: 4,
          sizeMax: 9,
          shape: 'mixed_legendary',
          delaySec: 0.24,
          gravity: 130,
        });
      } else if (isAreaErasurePen(act.penId)) {
        const isFullMap = act.penId === 'dai_tay';
        shockwaves.push({
          center: isFullMap ? { x: 4, y: 4 } : centerCoord,
          maxRadiusCells: isFullMap ? 5.2 : 2.1,
          color: def.rarity === 'legendary' ? palette.honey : actorColor,
          secondaryColor: palette.epic,
          rings: isFullMap ? 3 : 2,
          delayMs: 0,
          duration: 760,
          isRainbow: def.rarity === 'legendary',
        });
        const pt = cellPx(isFullMap ? { x: 4, y: 4 } : centerCoord);
        spawnBurst(
          pt.x,
          pt.y,
          isFullMap ? 38 : 24,
          def.rarity === 'legendary' ? palette.rainbow : [actorColor, palette.honey, palette.cardLight],
          {
            speedMin: 70,
            speedMax: isFullMap ? 270 : 190,
            sizeMin: 3,
            sizeMax: 6.5,
            shape: def.rarity === 'legendary' ? 'mixed_legendary' : 'spark',
          }
        );
      } else if (
        act.penId === 'sao_chep' ||
        act.penId === 're_muc' ||
        act.penId === 'loc_xoay' ||
        act.penId === 'thu_dien' ||
        act.penId === 'nam_cham' ||
        act.penId === 'hao_quang' ||
        act.penId === 'da_quang' ||
        act.penId === 'dong_ho_cat' ||
        act.penId === 'but_xoa' ||
        act.penId === 'but_xoa_tuong' ||
        act.penId === 'ma_luong' ||
        act.penId === 'benh_dich' ||
        act.penId === 'xieng_xich'
      ) {
        const isGlobalCenter =
          act.penId === 're_muc' ||
          act.penId === 'loc_xoay' ||
          act.penId === 'thu_dien' ||
          act.penId === 'xieng_xich';
        const effectCenter = isGlobalCenter ? { x: 4, y: 4 } : centerCoord;
        const ringColor =
          def.rarity === 'legendary'
            ? palette.lav
            : def.rarity === 'epic'
              ? palette.epic
              : actorColor;
        shockwaves.push({
          center: effectCenter,
          maxRadiusCells: isGlobalCenter ? 4.4 : 1.75,
          color: ringColor,
          secondaryColor: palette.honey,
          rings: def.rarity === 'legendary' ? 3 : 2,
          delayMs: 0,
          duration: 720,
          isRainbow: def.rarity === 'legendary',
        });
        const pt = cellPx(effectCenter);
        spawnBurst(
          pt.x,
          pt.y,
          def.rarity === 'legendary' ? 30 : 20,
          def.rarity === 'legendary' ? palette.rainbow : [ringColor, palette.honey, palette.cardLight],
          {
            speedMin: 60,
            speedMax: isGlobalCenter ? 240 : 175,
            sizeMin: 2.6,
            sizeMax: 5.8,
            shape: def.rarity === 'legendary' ? 'mixed_legendary' : 'star4',
          }
        );
      }
    }

    // 2. Inspect lastTurnEvents
    for (const ev of events) {
      if (ev.type === 'teleport') {
        const isLeg = PENS[ev.pen]?.rarity === 'legendary';
        const color = isLeg ? palette.lav : getPlayerColor(ev.playerId);
        arcs.push({
          from: ev.from,
          to: ev.to,
          color,
          duration: 760,
          isLegendary: isLeg,
        });
        const fromPt = cellPx(ev.from);
        const toPt = cellPx(ev.to);
        spawnBurst(fromPt.x, fromPt.y, 12, isLeg ? palette.rainbow : [color, palette.cardLight], {
          speedMin: 40,
          speedMax: 120,
          shape: isLeg ? 'mixed_legendary' : 'dot',
        });
        spawnBurst(toPt.x, toPt.y, 18, isLeg ? palette.rainbow : [color, palette.honey], {
          speedMin: 55,
          speedMax: 165,
          shape: isLeg ? 'mixed_legendary' : 'spark',
          delaySec: 0.18,
        });
      } else if (ev.type === 'edge_created') {
        const color = getPlayerColor(ev.by);
        edgeFlashes.push({
          edge: {
            x: ev.edge.x,
            y: ev.edge.y,
            orientation: ev.edge.orientation,
          },
          color,
          duration: 620,
        });
        const seg = edgeSegmentPx(ev.edge);
        spawnBurst(seg.mx, seg.my, 14, [color, palette.honey, palette.cardLight], {
          speedMin: 40,
          speedMax: 145,
          sizeMin: 2.2,
          sizeMax: 4.8,
          shape: 'spark',
        });
      } else if (ev.type === 'mark_created') {
        const color = getPlayerColor(ev.by);
        const pt = cellPx(ev.mark.pos);
        shockwaves.push({
          center: ev.mark.pos,
          maxRadiusCells: 1.05,
          color,
          secondaryColor: palette.honey,
          rings: 1,
          delayMs: 0,
          duration: 560,
          isRainbow: ev.mark.type === 'rainbow_beacon' || ev.mark.type === 'meteor_zone',
        });
        spawnBurst(pt.x, pt.y, 16, [color, palette.honey, palette.cardLight], {
          speedMin: 45,
          speedMax: 150,
          sizeMin: 2.4,
          sizeMax: 5.2,
          shape: 'spark',
        });
      } else if (ev.type === 'mark_erased') {
        erasedCoords.push(ev.pos);
      } else if (ev.type === 'edge_erased') {
        erasedCoords.push({ x: ev.edge.x, y: ev.edge.y });
      } else if (ev.type === 'pen_drawn' && PENS[ev.usedPen]?.rarity === 'legendary') {
        hasLegendaryCast = true;
        if (legendaryCenters.length === 0) {
          legendaryCenters.push(getPlayerPos(ev.by));
        }
      } else if (ev.type === 'trap_triggered' || ev.type === 'sinkhole_triggered') {
        const pos = ev.type === 'trap_triggered' ? ev.trapPos : ev.pos;
        const pt = cellPx(pos);
        shockwaves.push({
          center: pos,
          maxRadiusCells: 1.35,
          color: palette.coral,
          secondaryColor: palette.honey,
          rings: 2,
          delayMs: 0,
          duration: 640,
          isRainbow: false,
        });
        spawnBurst(pt.x, pt.y, 18, [palette.coral, palette.honey, palette.peach], {
          speedMin: 60,
          speedMax: 170,
        });
      } else if (ev.type === 'mirror_reflected') {
        const pos = getPlayerPos(ev.by);
        const pt = cellPx(pos);
        shockwaves.push({
          center: pos,
          maxRadiusCells: 1.4,
          color: palette.sky,
          secondaryColor: palette.lav,
          rings: 2,
          delayMs: 0,
          duration: 620,
          isRainbow: false,
        });
        spawnBurst(pt.x, pt.y, 16, [palette.sky, palette.lav, palette.cardLight], {
          speedMin: 50,
          speedMax: 155,
        });
      }
    }

    // Fallback shockwave if erasures occurred without explicit area action metadata
    if (erasedCoords.length >= 2 && shockwaves.length === 0) {
      const avgX = erasedCoords.reduce((s, c) => s + c.x, 0) / erasedCoords.length;
      const avgY = erasedCoords.reduce((s, c) => s + c.y, 0) / erasedCoords.length;
      const center = { x: avgX, y: avgY };
      shockwaves.push({
        center,
        maxRadiusCells: 1.9,
        color: palette.honey,
        secondaryColor: palette.epic,
        rings: 2,
        delayMs: 0,
        duration: 700,
        isRainbow: false,
      });
      const pt = cellPx(center);
      spawnBurst(pt.x, pt.y, 22, [palette.honey, palette.epic, palette.cardLight], {
        speedMin: 60,
        speedMax: 175,
      });
    }

    // 3. Rainbow star explosion whenever a Legendary pen is cast!
    if (hasLegendaryCast) {
      const targets = legendaryCenters.length > 0 ? legendaryCenters : [{ x: 4, y: 4 }];
      for (const center of targets) {
        const pt = cellPx(center);
        prismBursts.push({ center, duration: 1150 });
        shockwaves.push({
          center,
          maxRadiusCells: 2.9,
          color: palette.honey,
          secondaryColor: palette.lav,
          rings: 3,
          delayMs: 0,
          duration: 1050,
          isRainbow: true,
        });
        spawnBurst(pt.x, pt.y, 64, palette.rainbow, {
          speedMin: 75,
          speedMax: 290,
          sizeMin: 4.5,
          sizeMax: 10.5,
          shape: 'mixed_legendary',
          gravity: 135,
        });
      }
    }

    const totalMs = hasLegendaryCast ? 1350 : 1050;
    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      const cellSize = Math.min(width, height) / BOARD_SIZE;

      // Draw Legendary prism ray bursts
      for (const pb of prismBursts) {
        if (elapsed >= pb.duration) continue;
        const p = elapsed / pb.duration;
        const fade = Math.max(0, 1 - Math.pow(p, 1.4));
        const pt = cellPx(pb.center);
        const maxR = cellSize * (1.2 + (1 - Math.pow(1 - p, 3)) * 2.8);
        const rays = 12;

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(elapsed * 0.0012);
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2;
          const col = palette.rainbow[i % palette.rainbow.length];
          const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, maxR);
          grad.addColorStop(0, rgba(palette.cardLight, 0.48 * fade));
          grad.addColorStop(0.45, rgba(col, 0.34 * fade));
          grad.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, maxR, a - 0.09, a + 0.09);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw incoming meteor drops (thien_thach)
      for (const md of meteorDrops) {
        if (elapsed >= md.duration) continue;
        const t = elapsed / md.duration;
        const targetPt = cellPx(md.target);
        const startX = Math.min(width, targetPt.x + cellSize * 3.4);
        const startY = Math.max(0, targetPt.y - cellSize * 3.6);
        const mx = startX + (targetPt.x - startX) * (t * t);
        const my = startY + (targetPt.y - startY) * (t * t);

        const grad = ctx.createLinearGradient(startX, startY, mx, my);
        grad.addColorStop(0, rgba(palette.epic, 0));
        grad.addColorStop(0.6, rgba(palette.coral, 0.72));
        grad.addColorStop(1, rgba(palette.cardLight, 0.96));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX + (mx - startX) * 0.25, startY + (my - startY) * 0.25);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.fillStyle = rgba(palette.honey, 0.95);
        ctx.beginPath();
        ctx.arc(mx, my, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw expanding shockwave rings
      for (const sw of shockwaves) {
        const localElapsed = elapsed - sw.delayMs;
        if (localElapsed < 0 || localElapsed >= sw.duration) continue;
        const pt = cellPx(sw.center);

        for (let rIdx = 0; rIdx < sw.rings; rIdx++) {
          const ringDelay = rIdx * 85;
          const re = localElapsed - ringDelay;
          if (re < 0) continue;
          const dur = Math.max(120, sw.duration - ringDelay);
          const t = Math.min(1, re / dur);
          const easeOut = 1 - Math.pow(1 - t, 3);
          const radius = cellSize * (0.28 + easeOut * sw.maxRadiusCells);
          const alpha = Math.max(0, (1 - t) * 0.9);
          const col = sw.isRainbow
            ? palette.rainbow[(rIdx * 2 + Math.floor(elapsed / 90)) % palette.rainbow.length]
            : rIdx % 2 === 0
              ? sw.color
              : sw.secondaryColor;

          ctx.save();
          ctx.strokeStyle = rgba(col, alpha);
          ctx.lineWidth = Math.max(1.5, (4.8 - rIdx) * (1 - t * 0.55));
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw edge creation flash streaks
      for (const ef of edgeFlashes) {
        if (elapsed >= ef.duration) continue;
        const t = elapsed / ef.duration;
        const alpha = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
        const seg = edgeSegmentPx(ef.edge);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(ef.color, alpha * 0.88);
        ctx.lineWidth = 10 * (0.5 + 0.5 * alpha);
        ctx.beginPath();
        ctx.moveTo(seg.x0, seg.y0);
        ctx.lineTo(seg.x1, seg.y1);
        ctx.stroke();

        ctx.strokeStyle = rgba(palette.cardLight, alpha * 0.92);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(seg.x0, seg.y0);
        ctx.lineTo(seg.x1, seg.y1);
        ctx.stroke();
        ctx.restore();
      }

      // Draw glowing curved teleport arcs
      for (const arc of arcs) {
        if (elapsed >= arc.duration) continue;
        const t = elapsed / arc.duration;
        const p0 = cellPx(arc.from);
        const p2 = cellPx(arc.to);
        const dx = p2.x - p0.x;
        const dy = p2.y - p0.y;
        const dist = Math.hypot(dx, dy) || 1;
        const lift = Math.min(cellSize * 2.2, dist * 0.36 + 24);
        const nx = -dy / dist;
        const ny = dx / dist;
        const ctrlX = (p0.x + p2.x) * 0.5 + nx * lift;
        const ctrlY = (p0.y + p2.y) * 0.5 + ny * lift;

        const headT = Math.min(1, t * 1.55);
        const tailT = Math.max(0, headT - 0.55);
        const fade = t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.4) : 1;

        ctx.save();
        ctx.lineCap = 'round';
        const steps = 18;
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = tailT + (headT - tailT) * (i / steps);
          const inv = 1 - u;
          const x = inv * inv * p0.x + 2 * inv * u * ctrlX + u * u * p2.x;
          const y = inv * inv * p0.y + 2 * inv * u * ctrlY + u * u * p2.y;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const arcColor = arc.isLegendary
          ? palette.rainbow[Math.floor(elapsed / 60) % palette.rainbow.length]
          : arc.color;
        ctx.strokeStyle = rgba(arcColor, fade * 0.88);
        ctx.lineWidth = arc.isLegendary ? 7 : 5;
        ctx.stroke();

        ctx.strokeStyle = rgba(palette.cardLight, fade * 0.92);
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Comet head along curve
        if (headT < 1) {
          const inv = 1 - headT;
          const hx = inv * inv * p0.x + 2 * inv * headT * ctrlX + headT * headT * p2.x;
          const hy = inv * inv * p0.y + 2 * inv * headT * ctrlY + headT * headT * p2.y;
          ctx.fillStyle = rgba(palette.cardLight, 0.96);
          drawFourPointStar(ctx, hx, hy, arc.isLegendary ? 11 : 8, 2.8, elapsed * 0.015);
        }

        // Departure & arrival rings
        const ringR = cellSize * (0.25 + t * 0.55);
        ctx.strokeStyle = rgba(arcColor, fade * 0.7);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        if (headT > 0.75) {
          ctx.beginPath();
          ctx.arc(p2.x, p2.y, ringR * 1.15, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Update & draw ink sparks / rainbow stars
      const elapsedSec = elapsed / 1000;
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        if (elapsedSec < pt.delaySec) continue;
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const dragStep = Math.pow(pt.drag, dt * 60);
        pt.vx *= dragStep;
        pt.vy = pt.vy * dragStep + pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;

        const frac = 1 - pt.life / pt.maxLife;
        ctx.fillStyle = rgba(pt.color, Math.min(1, frac * 1.3));

        if (pt.shape === 'star4') {
          drawFourPointStar(ctx, pt.x, pt.y, pt.size * (0.45 + 0.55 * frac), pt.size * 0.28, pt.rot);
        } else if (pt.shape === 'spark') {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(Math.atan2(pt.vy, pt.vx));
          ctx.fillRect(-pt.size * 1.3, -pt.size * 0.3, pt.size * 2.6, pt.size * 0.6);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * frac), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (elapsed < totalMs) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, gameState.turn, gameState.lastTurnEvents, gameState.lastTurnActions, gameState.players]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 14,
      }}
    />
  );
};
