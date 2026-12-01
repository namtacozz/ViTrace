import React, { useMemo, useState } from 'react';
import { PENS, type MarkType, type PenId } from '../../config/pens';
import { useTheme } from '../layout/ThemeContext';
import {
  ALL_DIRECTIONS,
  BOARD_SIZE,
  CENTER,
  coordKey,
  coordsEqual,
  edgeDistanceFromCell,
  edgeKey,
  edgesEqual,
  edgesShareVertex,
  getEliminatedPlayerCells,
  getShortestPathDirections,
  isEdgeBlocked,
  isEdgeInBounds,
  isInBounds,
  manhattan,
  normalizeEdge,
  stepInDirection,
} from '../../engine/pathfinding';
import {
  TRAP_MARK_TYPES,
  canPlaceTrapAt,
  checkPermanentExitLaw,
  getCompaEdges,
  getKeEdges,
  getMucEdges,
  getMucTranCells,
  getThanEdges,
  isForbiddenOnCenter,
  isPermanentDuration,
} from '../../engine/resolver';
import type {
  Coord,
  Direction,
  EdgeCoord,
  EdgeMark,
  GameState,
  PlayerId,
  PlayerState,
} from '../../engine/types';
import { BoardCastCanvas } from './BoardCastCanvas';

export interface GameBoardProps {
  gameState: GameState;
  viewerId: PlayerId;
  actionMode: 'move' | 'draw' | null;
  canMove?: boolean;
  activePenId: PenId;
  selectedMoveDirection: Direction | null;
  selectedCell: Coord | null;
  selectedSecondaryCell?: Coord | null;
  selectedEdge: EdgeCoord | null;
  selectedCustomEdges?: EdgeCoord[];
  selectedDirection: Direction | null;
  selectedTargetPlayerId: PlayerId | null;
  pingedCoord?: Coord | null;
  pingedEdge?: EdgeCoord | null;
  highlightOverlay?: { cells?: Coord[]; edges?: EdgeCoord[]; color?: string } | null;
  skipAnimations?: boolean;
  isLocked: boolean;
  isAnimating: boolean;
  onSelectMoveDirection: (dir: Direction) => void;
  onSelectDrawCell: (coord: Coord) => void;
  onSelectDrawEdge: (edge: EdgeCoord) => void;
  onSelectDrawDirection: (dir: Direction) => void;
  onSelectDrawPlayer: (playerId: PlayerId) => void;
}

const CHESS_COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;
const CHESS_ROWS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function formatChessCoord(coord: Coord): string {
  const col = CHESS_COLS[coord.x] ?? String(coord.x + 1);
  const row = CHESS_ROWS[coord.y] ?? String(coord.y + 1);
  return `${col}${row}`;
}

export function formatChessEdge(edge: EdgeCoord): string {
  const a = formatChessCoord({ x: edge.x, y: edge.y });
  const b =
    edge.orientation === 'v'
      ? formatChessCoord({ x: edge.x + 1, y: edge.y })
      : formatChessCoord({ x: edge.x, y: edge.y + 1 });
  return `${a}-${b}`;
}

const SEAT_COLORS = [
  { main: 'var(--p0-color)', soft: 'var(--p0-soft)' },
  { main: 'var(--p1-color)', soft: 'var(--p1-soft)' },
  { main: 'var(--p2-color)', soft: 'var(--p2-soft)' },
  { main: 'var(--p3-color)', soft: 'var(--p3-soft)' },
] as const;

export function getSeatColor(seatIndex: number) {
  return SEAT_COLORS[seatIndex % SEAT_COLORS.length];
}

export const PlayerShapeBadge: React.FC<{
  seatIndex: number;
  size?: number;
}> = ({ seatIndex, size = 16 }) => {
  const color = getSeatColor(seatIndex).main;
  const idx = seatIndex % 4;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      stroke="var(--ink)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {idx === 0 && <circle cx="12" cy="12" r="8" />}
      {idx === 1 && <rect x="4.5" y="4.5" width="15" height="15" rx="3" />}
      {idx === 2 && <polygon points="12,3.5 21,19.5 3,19.5" />}
      {idx === 3 && (
        <polygon points="12,2.5 14.9,8.6 21.6,9.5 16.7,14.2 17.9,20.8 12,17.6 6.1,20.8 7.3,14.2 2.4,9.5 9.1,8.6" />
      )}
    </svg>
  );
};

const MarkDoodleIcon: React.FC<{
  type: MarkType;
  color: string;
  strokeColor?: string;
  direction?: Direction;
}> = ({
  type,
  color,
  strokeColor = 'var(--ink)',
  direction = 'right',
}) => {
  switch (type) {
    case 'glue':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M12 4c3 0 4.5 2 5.5 4.2 1.2 1 2.5 2.3 2.2 4.3-.3 2.1-2.2 3-3.5 4.2-1.1 1-1.8 3.3-4.2 3.3s-3.2-2-4.4-3.1C6 15.6 4.2 14.5 4.2 12.2c0-2.1 1.7-3 2.8-4.2C8.2 6.6 9.5 4 12 4z"
            fill={color}
            fillOpacity="0.65"
          />
          <circle cx="10" cy="11" r="1.2" fill="var(--ink)" />
          <circle cx="14.5" cy="13" r="1" fill="var(--ink)" />
        </svg>
      );
    case 'ice':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke={color} strokeWidth="3.2" />
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
          <path d="M9.5 5l2.5 2 2.5-2M9.5 19l2.5-2 2.5 2" />
        </svg>
      );
    case 'wax':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 14c2-4 5-4 7 0s5 4 7 0" stroke={color} strokeWidth="4" />
          <path d="M5 14c2-4 5-4 7 0s5 4 7 0" />
          <path d="M6 9c2-2 4-2 6 0" />
        </svg>
      );
    case 'portal':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="12" rx="7.5" ry="9" fill={color} fillOpacity="0.45" />
          <path d="M12 7a5 5 0 0 1 4 8M12 17a5 5 0 0 1-4-8" />
          <circle cx="12" cy="12" r="1.6" fill={strokeColor} />
        </svg>
      );
    case 'trap':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12,3.5 20.5,19 3.5,19" fill={color} fillOpacity="0.55" />
          <path d="M12 9.5v4" />
          <circle cx="12" cy="16.2" r="1" fill="var(--ink)" />
        </svg>
      );
    case 'arrow': {
      const rotation =
        direction === 'up' ? -90 : direction === 'down' ? 90 : direction === 'left' ? 180 : 0;
      return (
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          <path d="M4 12h13" stroke={color} strokeWidth="4.2" />
          <path d="M4 12h13" />
          <path d="M13 6l6 6-6 6" fill={color} fillOpacity="0.65" />
        </svg>
      );
    }
    case 'sinkhole':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="8" fill={color} fillOpacity="0.55" />
          <path d="M12 8.5a3.5 3.5 0 1 1-3.2 4.9" />
          <circle cx="12" cy="12" r="1.6" fill="var(--ink)" />
        </svg>
      );
    case 'mud':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 15c0-3 3.5-5 8-5s8 2 8 5-3.5 4.5-8 4.5-8-1.5-8-4.5z" fill={color} fillOpacity="0.65" />
          <circle cx="9.5" cy="14.5" r="1.2" fill="var(--ink)" />
          <circle cx="14.5" cy="15.5" r="1" fill="var(--ink)" />
          <circle cx="12.5" cy="7.5" r="1.5" fill={color} fillOpacity="0.7" />
        </svg>
      );
    case 'spike':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 19h17" />
          <polygon points="5,19 8,9.5 11,19" fill={color} fillOpacity="0.65" />
          <polygon points="9.5,19 12,5.5 14.5,19" fill={color} fillOpacity="0.75" />
          <polygon points="13,19 16,9.5 19,19" fill={color} fillOpacity="0.65" />
        </svg>
      );
    case 'quicksand':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="9" rx="8" ry="3.8" fill={color} fillOpacity="0.55" />
          <path d="M6 13.5c2 2 10 2 12 0" />
          <path d="M8.5 17.5c1.5 1.4 5.5 1.4 7 0" />
          <circle cx="12" cy="9" r="1.4" fill="var(--ink)" />
        </svg>
      );
    case 'mine':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5.5" fill={color} fillOpacity="0.65" />
          <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.2 2.2M15.8 15.8L18 18M18 6l-2.2 2.2M8.2 15.8L6 18" />
          <circle cx="12" cy="12" r="1.7" fill="var(--coral)" />
        </svg>
      );
    case 'rainbow_beacon':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12,3.5 19,12 12,20.5 5,12" fill="var(--lav-soft)" />
          <polygon points="12,7 15.5,12 12,17 8.5,12" fill="var(--honey)" />
          <path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2" stroke="var(--sky)" />
        </svg>
      );
    case 'meteor_zone':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--coral)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="7.5" fill="var(--coral-soft)" fillOpacity="0.45" strokeDasharray="3.5 2.5" />
          <circle cx="12" cy="12" r="3" stroke="var(--ink)" />
          <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="var(--ink)" />
        </svg>
      );
    case 'steel_net':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round">
          <rect x="4" y="4" width="16" height="16" rx="2.5" fill="var(--epic-soft)" />
          <path d="M9 4v16M15 4v16M4 9h16M4 15h16" />
        </svg>
      );
    case 'clown_box':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="9" width="14" height="11" rx="2" fill="var(--honey)" />
          <path d="M5 13h14M12 9V5l3-2" />
          <circle cx="15" cy="3" r="1.5" fill="var(--coral)" />
        </svg>
      );
    case 'taixiu':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round">
          <rect x="4" y="4" width="16" height="16" rx="3" fill="var(--sky-soft)" />
          <circle cx="9" cy="9" r="1.3" fill="currentColor" />
          <circle cx="15" cy="9" r="1.3" fill="currentColor" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" />
          <circle cx="9" cy="15" r="1.3" fill="currentColor" />
          <circle cx="15" cy="15" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'red_zone':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--coral)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="3" fill="var(--coral-soft)" />
          <path d="M12 8v8M8 12l4 4 4-4" />
        </svg>
      );
    case 'green_zone':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--matcha)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="3" fill="var(--matcha-soft)" />
          <path d="M12 16V8M8 12l4-4 4 4" />
        </svg>
      );
    case 'black_zone':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="7" fill="var(--band)" />
          <path d="M9 12h6" />
        </svg>
      );
    case 'void_dot':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--lav)" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="6" fill="var(--ink)" />
          <circle cx="12" cy="12" r="8.5" strokeDasharray="3 2" />
        </svg>
      );
    case 'spring_pad':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 18h14M6.5 14.5l11-2-11-2 11-2" />
          <path d="M12 7V3.5M9.5 6L12 3.5 14.5 6" stroke="var(--matcha)" />
        </svg>
      );
  }
};

const StartFlagIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="var(--ink-2)"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 21V4" />
    <path d="M5 4h12l-2.5 4L17 12H5" fill={color} fillOpacity="0.65" />
  </svg>
);

const CenterCrownIcon: React.FC = () => (
  <svg
    width="34"
    height="34"
    viewBox="0 0 36 36"
    fill="none"
    stroke="var(--ink)"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="18" cy="18" r="15.5" stroke="var(--honey-line)" strokeWidth="1.6" strokeDasharray="4 3" />
    <circle cx="18" cy="18" r="11.5" stroke="var(--honey-line)" strokeWidth="1.4" opacity="0.7" />
    <path d="M9.5 23.5L11 14l4.5 4L18 11.5 20.5 18 25 14l1.5 9.5H9.5z" fill="var(--honey)" strokeWidth="2.1" />
    <path d="M11 26h14" strokeWidth="2.1" />
  </svg>
);

const PlayerMascotToken: React.FC<{
  player: PlayerState;
  isViewer: boolean;
  isSelectableTarget: boolean;
  isSelectedTarget: boolean;
  onClick?: () => void;
}> = ({ player, isViewer, isSelectableTarget, isSelectedTarget, onClick }) => {
  const seatColor = getSeatColor(player.seatIndex);
  const idx = player.seatIndex % 4;

  const isDizzy =
    (player.gluedTurns > 0 && !player.gluedJustApplied) ||
    (player.sealedTurns > 0 && !player.sealedJustApplied);
  const isShielded =
    (player.immuneTurns > 0 && !player.immuneJustApplied) ||
    (player.phaseTurns > 0 && !player.phaseJustApplied);
  const isHappy = !isDizzy && manhattan(player.pos, CENTER) <= 2;

  return (
    <button
      type="button"
      onClick={(e) => {
        if (isSelectableTarget && onClick) {
          e.stopPropagation();
          onClick();
        }
      }}
      disabled={!isSelectableTarget}
      aria-label={player.name}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minWidth: isSelectableTarget ? '44px' : undefined,
        minHeight: isSelectableTarget ? '44px' : undefined,
        padding: 0,
        border: isSelectedTarget
          ? '2.5px solid var(--honey-line)'
          : isSelectableTarget
          ? '2.5px dashed var(--matcha)'
          : isViewer
          ? '2px solid var(--ink)'
          : 'none',
        borderRadius: '10px',
        background: isSelectedTarget
          ? 'var(--threshold)'
          : isSelectableTarget
          ? 'var(--matcha-soft)'
          : 'transparent',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: isSelectableTarget ? 'pointer' : 'default',
        opacity: player.eliminated ? 0.35 : 1,
        transition: 'transform 220ms var(--ease-bounce), opacity 180ms var(--ease-out)',
        zIndex: isSelectableTarget ? 11 : isViewer ? 4 : 3,
      }}
    >
      {isSelectableTarget && (
        <span
          style={{
            position: 'absolute',
            bottom: -14,
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'var(--card)',
            color: 'var(--ink)',
            border: '1.5px solid var(--line)',
            borderRadius: '6px',
            padding: '0 4px',
            fontSize: '10px',
            fontWeight: 800,
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 12,
          }}
        >
          {player.name}
        </span>
      )}
      <svg
        width="74%"
        height="74%"
        viewBox="0 0 36 36"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {isShielded && (
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            stroke="var(--sky)"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )}

        {idx === 0 && <circle cx="18" cy="18" r="12.5" fill={seatColor.main} />}
        {idx === 1 && <rect x="6" y="6" width="24" height="24" rx="6" fill={seatColor.main} />}
        {idx === 2 && <polygon points="18,4 32,29 4,29" fill={seatColor.main} />}
        {idx === 3 && (
          <polygon
            points="18,3.5 22.3,12.2 31.8,13.6 24.9,20.3 26.5,29.8 18,25.3 9.5,29.8 11.1,20.3 4.2,13.6 13.7,12.2"
            fill={seatColor.main}
          />
        )}

        {player.eliminated ? (
          <>
            <path d="M13 15l3 3M16 15l-3 3M20 15l3 3M23 15l-3 3" strokeWidth="2" />
            <path d="M15 23h6" strokeWidth="2" />
          </>
        ) : isDizzy ? (
          <>
            <path d="M12.5 15l2.5 2.5M15 15l-2.5 2.5M21 15l2.5 2.5M23.5 15l-2.5 2.5" strokeWidth="1.9" />
            <path d="M14.5 22.5c1.2-1 2.2 1 3.5 0s2.3 1 3.5 0" strokeWidth="1.9" />
          </>
        ) : isHappy ? (
          <>
            <path d="M12.5 16.5c.8-1.3 2.2-1.3 3 0M20.5 16.5c.8-1.3 2.2-1.3 3 0" strokeWidth="2" />
            <path d="M14 21.5c1.5 2 6.5 2 8 0" strokeWidth="2" />
          </>
        ) : (
          <>
            <circle cx="14" cy="17" r="1.3" fill="var(--ink)" stroke="none" />
            <circle cx="22" cy="17" r="1.3" fill="var(--ink)" stroke="none" />
            <path d="M15.5 21.5c1.2 1 3.8 1 5 0" strokeWidth="1.9" />
          </>
        )}
      </svg>
    </button>
  );
};

function getPreviewShapeCells(
  penId: PenId,
  anchor: Coord,
  dir: Direction | null,
  viewerPos: Coord,
  edges: readonly EdgeMark[],
  players: readonly PlayerState[]
): Coord[] {
  const effectiveDir = dir ?? 'right';
  switch (penId) {
    case 'bang':
    case 'gio_thoi':
    case 'but_xoa':
      return [0, 1, 2]
        .map((i) => stepInDirection(anchor, effectiveDir, i))
        .filter((c) => isInBounds(c));
    case 'muc_tran':
      return getMucTranCells(anchor, effectiveDir, players);
    case 'but_neon': {
      const cells: Coord[] = [];
      for (let i = 0; i < BOARD_SIZE; i++) {
        const c = stepInDirection(anchor, effectiveDir, i);
        if (!isInBounds(c)) break;
        cells.push(c);
      }
      return cells;
    }
    case 'tay':
    case 'gom':
    case 'thien_thach':
    case 'sao_chep': {
      const cells: Coord[] = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const c = { x: anchor.x + dx, y: anchor.y + dy };
          if (isInBounds(c)) cells.push(c);
        }
      }
      return cells;
    }
    case 'cong':
    case 'cau_vong':
      return isInBounds(anchor) && !coordsEqual(anchor, CENTER) ? [anchor] : [];
    case 'xuyen_giay':
    case 'chi_kim': {
      const c = stepInDirection(viewerPos, effectiveDir, 1);
      return isInBounds(c) ? [c] : [];
    }
    case 'buoc_nhay': {
      const out: Coord[] = [];
      let curr = viewerPos;
      for (let i = 1; i <= 2; i++) {
        if (isEdgeBlocked(edges, curr, effectiveDir)) break;
        const next = stepInDirection(curr, effectiveDir, 1);
        if (!isInBounds(next) || coordsEqual(next, CENTER)) break;
        out.push(next);
        curr = next;
      }
      return out;
    }
    default:
      return isInBounds(anchor) ? [anchor] : [];
  }
}

function getEdgePreviewList(
  penId: PenId,
  origin: EdgeCoord,
  dir: Direction | null
): EdgeCoord[] {
  if (penId === 'ke') {
    return getKeEdges(origin, dir ?? undefined).filter(isEdgeInBounds);
  }
  if (penId === 'muc') {
    return getMucEdges(origin, dir ?? undefined).filter(isEdgeInBounds);
  }
  if (penId === 'than') {
    return getThanEdges(origin, dir ?? 'right').filter(isEdgeInBounds);
  }
  return isEdgeInBounds(origin) ? [origin] : [];
}

function getPhanPreviewEdges(cell: Coord, dir: Direction = 'right'): EdgeCoord[] {
  const sides: readonly Direction[] =
    dir === 'up' || dir === 'down' ? ['left', 'right'] : ['up', 'down'];
  const out: EdgeCoord[] = [];
  for (const s of sides) {
    const e = normalizeEdge(cell, s);
    if (e && isEdgeInBounds(e)) out.push(e);
  }
  return out;
}

const GAP_PX = 8;

function getEdgeBoxStyle(e: EdgeCoord): React.CSSProperties {
  if (e.orientation === 'v') {
    return {
      position: 'absolute',
      left: `calc(${e.x + 1} * (100% + ${GAP_PX}px) / ${BOARD_SIZE} - ${GAP_PX / 2}px)`,
      top: `calc(${e.y} * (100% + ${GAP_PX}px) / ${BOARD_SIZE})`,
      height: `calc((100% - ${(BOARD_SIZE - 1) * GAP_PX}px) / ${BOARD_SIZE})`,
      width: '18px',
      transform: 'translateX(-50%)',
    };
  }
  return {
    position: 'absolute',
    top: `calc(${e.y + 1} * (100% + ${GAP_PX}px) / ${BOARD_SIZE} - ${GAP_PX / 2}px)`,
    left: `calc(${e.x} * (100% + ${GAP_PX}px) / ${BOARD_SIZE})`,
    width: `calc((100% - ${(BOARD_SIZE - 1) * GAP_PX}px) / ${BOARD_SIZE})`,
    height: '18px',
    transform: 'translateY(-50%)',
  };
}

export const GameBoard: React.FC<GameBoardProps> = ({
  gameState,
  viewerId,
  actionMode,
  canMove = true,
  activePenId,
  selectedMoveDirection,
  selectedCell,
  selectedSecondaryCell = null,
  selectedEdge,
  selectedCustomEdges = [],
  selectedDirection,
  selectedTargetPlayerId,
  pingedCoord = null,
  pingedEdge = null,
  highlightOverlay = null,
  skipAnimations = false,
  isLocked,
  isAnimating,
  onSelectMoveDirection,
  onSelectDrawCell,
  onSelectDrawEdge,
  onSelectDrawDirection,
  onSelectDrawPlayer,
}) => {
  const { dict } = useTheme();
  const [hoveredCell, setHoveredCell] = useState<Coord | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<EdgeCoord | null>(null);
  const [hoveredDirection, setHoveredDirection] = useState<Direction | null>(null);
  const [edgeAnchorCell, setEdgeAnchorCell] = useState<Coord | null>(null);
  const [shakenDir, setShakenDir] = useState<Direction | null>(null);

  const viewer = gameState.players.find((p) => p.id === viewerId) ?? gameState.players[0];
  const pen = PENS[activePenId];
  const isFullMapRange = pen.range >= 9;
  const isFinished = gameState.status === 'finished';
  const isTugOfWar = gameState.status === 'tug_of_war';
  const isBoardInteractive = !isFinished && !isTugOfWar;

  const showBoardVfx = isAnimating && !skipAnimations && gameState.lastTurnEvents.length > 0;
  const hasLegendaryCastThisTurn = useMemo(() => {
    if (!showBoardVfx) return false;
    return Object.values(gameState.lastTurnActions ?? {}).some(
      (act) => act.type === 'draw' && act.penId && PENS[act.penId]?.rarity === 'legendary'
    );
  }, [showBoardVfx, gameState.lastTurnActions]);

  const vfxRipples = useMemo(() => {
    if (!showBoardVfx) return [];
    const list: Array<{ key: string; coord: Coord; color: string; size?: number }> = [];
    gameState.lastTurnEvents.forEach((ev, idx) => {
      if (ev.type === 'mark_created') {
        const c =
          ev.mark.type === 'ice'
            ? 'var(--sky)'
            : ev.mark.type === 'portal' || ev.mark.type === 'rainbow_beacon'
              ? 'var(--lav)'
              : ev.mark.type === 'trap' ||
                  ev.mark.type === 'spike' ||
                  ev.mark.type === 'mine' ||
                  ev.mark.type === 'meteor_zone'
                ? 'var(--coral)'
                : ev.mark.type === 'mud' || ev.mark.type === 'quicksand'
                  ? 'var(--peach)'
                  : ev.mark.type === 'glue' || ev.mark.type === 'sinkhole'
                    ? 'var(--ink-2)'
                    : 'var(--honey)';
        list.push({ key: `mc-${idx}`, coord: ev.mark.pos, color: c });
      } else if (ev.type === 'mark_erased' || ev.type === 'glue_triggered') {
        list.push({ key: `me-${idx}`, coord: ev.pos, color: 'var(--coral)' });
      } else if (ev.type === 'trap_triggered') {
        list.push({ key: `tt-${idx}`, coord: ev.trapPos, color: 'var(--coral)', size: 54 });
      } else if (ev.type === 'sinkhole_triggered') {
        list.push({ key: `sh-${idx}`, coord: ev.pos, color: 'var(--lav)', size: 54 });
      } else if (ev.type === 'teleport') {
        list.push({ key: `tf-${idx}`, coord: ev.from, color: 'var(--sky)' });
        list.push({ key: `tto-${idx}`, coord: ev.to, color: 'var(--lav)', size: 56 });
      } else if (ev.type === 'status_applied' || ev.type === 'mirror_reflected') {
        const targetId = ev.type === 'status_applied' ? ev.targetId : ev.by;
        const tp = gameState.players.find((pl) => pl.id === targetId);
        if (tp) {
          list.push({ key: `st-${idx}`, coord: tp.pos, color: 'var(--lav)', size: 52 });
        }
      }
    });
    return list;
  }, [showBoardVfx, gameState.lastTurnEvents, gameState.players]);

  const vfxEdgeFlashes = useMemo(() => {
    if (!showBoardVfx) return [];
    const list: Array<{ key: string; edge: EdgeCoord }> = [];
    gameState.lastTurnEvents.forEach((ev, idx) => {
      if (ev.type === 'edge_created') {
        list.push({ key: `ec-${idx}`, edge: ev.edge });
      }
    });
    return list;
  }, [showBoardVfx, gameState.lastTurnEvents]);

  const isMoveMode = isBoardInteractive && (actionMode === 'move' || actionMode === null) && canMove && !isLocked && !isAnimating;
  const isEdgeDrawMode =
    isBoardInteractive &&
    actionMode === 'draw' &&
    !isLocked &&
    !isAnimating &&
    (pen.targetType === 'edge' || pen.targetType === 'edge_and_direction' || pen.targetType === 'edge_path');
  const isCellDrawMode =
    isBoardInteractive &&
    actionMode === 'draw' &&
    !isLocked &&
    !isAnimating &&
    (pen.targetType === 'cell' || pen.targetType === 'cell_and_direction' || pen.targetType === 'two_cells');
  const isPlayerTargetMode =
    isBoardInteractive &&
    actionMode === 'draw' &&
    !isLocked &&
    !isAnimating &&
    (pen.targetType === 'player' || pen.targetType === 'player_and_action');
  const isDirectionOnlyMode =
    isBoardInteractive && actionMode === 'draw' && !isLocked && !isAnimating && pen.targetType === 'direction';

  const evaluateCellTarget = (
    coord: Coord
  ): { valid: boolean; reason?: 'range' | 'center' | 'occupied' } => {
    if (!isCellDrawMode || !viewer) return { valid: false };
    if ((gameState.removedCells ?? []).some((rc) => coordsEqual(rc, coord))) {
      return { valid: false, reason: 'occupied' };
    }
    const dist = manhattan(viewer.pos, coord);
    if (!isFullMapRange && dist > pen.range) return { valid: false, reason: 'range' };

    if (pen.id === 'but_gay') {
      if (coordsEqual(coord, CENTER)) return { valid: false, reason: 'center' };
      const dx = Math.abs(coord.x - viewer.pos.x);
      const dy = Math.abs(coord.y - viewer.pos.y);
      if (dx !== 1 || dy !== 1) return { valid: false, reason: 'range' };
      const hasPlayer = gameState.players.some((p) => !p.eliminated && coordsEqual(p.pos, coord));
      if (hasPlayer) return { valid: false, reason: 'occupied' };
      return { valid: true };
    }

    if (pen.id === 'cam_ung') {
      const m = gameState.marks.find((mk) => coordsEqual(mk.pos, coord));
      if (!m || m.type === 'portal' || m.type === 'rainbow_beacon' || m.type === 'void_dot') {
        return { valid: false, reason: 'occupied' };
      }
      const visible = !m.hidden || m.ownerId === viewer.id || Boolean(gameState.revealTurns && gameState.revealTurns > 0);
      if (!visible) return { valid: false, reason: 'occupied' };
      return { valid: true };
    }

    const isTrapPlacementPen =
      (pen.markType && TRAP_MARK_TYPES.has(pen.markType)) || pen.id === 'bang' || pen.id === 'muc_tran';
    if (isTrapPlacementPen) {
      if (!canPlaceTrapAt(gameState, coord)) {
        return { valid: false, reason: 'occupied' };
      }
      return { valid: true };
    }

    const isCenter = coordsEqual(coord, CENTER);
    if (isCenter && pen.markType && isForbiddenOnCenter(pen.markType)) {
      return { valid: false, reason: 'center' };
    }

    if (pen.id === 'cau_vong' || pen.id === 'cong' || pen.id === 'ma_luong') {
      if (isCenter) return { valid: false, reason: 'center' };
      const hasPlayer = gameState.players.some((p) => !p.eliminated && coordsEqual(p.pos, coord));
      if (hasPlayer) return { valid: false, reason: 'occupied' };
      if (pen.id === 'cong' && gameState.marks.some((m) => coordsEqual(m.pos, coord))) {
        return { valid: false, reason: 'occupied' };
      }
    }

    if (pen.id === 'thien_thach' && isCenter) {
      return { valid: false, reason: 'center' };
    }

    return { valid: true };
  };

  const evaluateEdgeTarget = (
    edge: EdgeCoord,
    dir: Direction | null
  ): { valid: boolean; reason?: 'range' | 'exit_law'; previewEdges: EdgeCoord[] } => {
    if (!viewer) return { valid: false, previewEdges: [] };
    if (!isFullMapRange && edgeDistanceFromCell(viewer.pos, edge) > pen.range) {
      return { valid: false, reason: 'range', previewEdges: [edge] };
    }
    if (pen.id === 'cua_cat') {
      const exists = gameState.edges.some((em) => edgesEqual(em, edge));
      return { valid: exists, previewEdges: exists ? [edge] : [] };
    }
    const previewEdges = getEdgePreviewList(pen.id, edge, dir);
    let simulatedEdges: EdgeMark[] = [...gameState.edges];
    for (const pe of previewEdges) {
      simulatedEdges = [
        ...simulatedEdges.filter((em) => !edgesEqual(em, pe)),
        {
          id: `preview-${edgeKey(pe)}`,
          x: pe.x,
          y: pe.y,
          orientation: pe.orientation,
          ownerId: viewer.id,
          ownerSeat: viewer.seatIndex,
          remainingTurns: pen.duration,
          maxTurns: pen.duration,
        },
      ];
    }
    if (
      isPermanentDuration(pen.duration) &&
      !checkPermanentExitLaw(simulatedEdges, gameState.players, gameState.removedCells)
    ) {
      return { valid: false, reason: 'exit_law', previewEdges };
    }
    return { valid: true, previewEdges };
  };

  // All valid/invalid edges in range for Edge Wall Draw mode (#48)
  const candidateEdgesInRange = useMemo(() => {
    if (!isEdgeDrawMode || !viewer) return [];
    const list: Array<{ edge: EdgeCoord; valid: boolean; reason?: 'range' | 'exit_law' }> = [];
    const pushEdgeIfCandidate = (e: EdgeCoord) => {
      if (pen.id === 'but_tuong') {
        const already = selectedCustomEdges.some((se) => edgesEqual(se, e));
        if (already) {
          list.push({ edge: e, valid: true });
          return;
        }
        if (selectedCustomEdges.length >= 4) return;
        const canAttach =
          selectedCustomEdges.length === 0
            ? edgeDistanceFromCell(viewer.pos, e) === 0
            : edgesShareVertex(selectedCustomEdges[selectedCustomEdges.length - 1], e);
        if (!canAttach) return;
        const res = evaluateEdgeTarget(e, selectedDirection ?? hoveredDirection);
        list.push({ edge: e, valid: res.valid, reason: res.reason });
        return;
      }
      if (isFullMapRange || edgeDistanceFromCell(viewer.pos, e) <= pen.range) {
        const res = evaluateEdgeTarget(e, selectedDirection ?? hoveredDirection);
        list.push({ edge: e, valid: res.valid, reason: res.reason });
      }
    };
    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE - 1; x++) {
        pushEdgeIfCandidate({ x, y, orientation: 'v' });
      }
    }
    for (let y = 0; y < BOARD_SIZE - 1; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        pushEdgeIfCandidate({ x, y, orientation: 'h' });
      }
    }
    return list;
  }, [isEdgeDrawMode, viewer, pen, isFullMapRange, gameState.edges, gameState.players, selectedDirection, hoveredDirection, selectedCustomEdges]);

  // Ghost preview for edges
  const edgeGhostPreview = useMemo(() => {
    if (!isEdgeDrawMode || !viewer) {
      return { keys: new Set<string>(), valid: true, reasonText: null as string | null };
    }
    const anchor = hoveredEdge ?? selectedEdge;
    if (!anchor) {
      return { keys: new Set<string>(), valid: true, reasonText: null as string | null };
    }
    const activeDir = selectedDirection ?? hoveredDirection;
    const evalRes = evaluateEdgeTarget(anchor, activeDir);
    return {
      keys: new Set(evalRes.previewEdges.map(edgeKey)),
      valid: evalRes.valid,
      reasonText: evalRes.reason === 'exit_law' ? dict.match.exitLawBlocked : null,
    };
  }, [isEdgeDrawMode, viewer, hoveredEdge, selectedEdge, selectedDirection, hoveredDirection, dict]);

  // Compute ghost preview cells & validity for cell/direction pens
  const ghostPreview = useMemo(() => {
    if (!viewer || isLocked || isAnimating || actionMode !== 'draw' || isEdgeDrawMode) {
      return { keys: new Set<string>(), valid: true, reasonText: null as string | null };
    }

    const activeDir = selectedDirection ?? hoveredDirection;
    if (isDirectionOnlyMode && activeDir) {
      const cells = getPreviewShapeCells(
        pen.id,
        viewer.pos,
        activeDir,
        viewer.pos,
        gameState.edges,
        gameState.players
      );
      return {
        keys: new Set(cells.map(coordKey)),
        valid: cells.length > 0,
        reasonText: null,
      };
    }

    const anchor = hoveredCell ?? selectedCell;
    if (!isCellDrawMode || !anchor) {
      return { keys: new Set<string>(), valid: true, reasonText: null as string | null };
    }

    const evalRes = evaluateCellTarget(anchor);
    const dirForShape = selectedCell && coordsEqual(anchor, selectedCell) ? activeDir : null;
    const cells = getPreviewShapeCells(
      pen.id,
      anchor,
      dirForShape,
      viewer.pos,
      gameState.edges,
      gameState.players
    );
    const keys = new Set(cells.map(coordKey));
    if (pen.id === 'sao_chep' && selectedCell && !coordsEqual(anchor, selectedCell)) {
      for (const sc of getPreviewShapeCells('sao_chep', selectedCell, null, viewer.pos, gameState.edges, gameState.players)) {
        keys.add(coordKey(sc));
      }
    }
    if (keys.size === 0) keys.add(coordKey(anchor));

    let reasonText: string | null = null;
    if (!evalRes.valid) {
      if (evalRes.reason === 'center') reasonText = dict.match.centerForbidden;
      else if (evalRes.reason === 'range') reasonText = dict.pens[pen.id].rangeLabel;
    }

    return { keys, valid: evalRes.valid, reasonText };
  }, [
    viewer,
    isLocked,
    isAnimating,
    actionMode,
    isEdgeDrawMode,
    isDirectionOnlyMode,
    isCellDrawMode,
    selectedDirection,
    hoveredDirection,
    hoveredCell,
    selectedCell,
    pen,
    gameState.edges,
    gameState.players,
    dict,
  ]);

  // Ghost preview edges for cell_and_direction edge-wall pens (compa, phan) and edge_path (but_tuong)
  const compaGhostEdges = useMemo(() => {
    if (pen.id === 'but_tuong' && selectedCustomEdges.length > 0) {
      return selectedCustomEdges;
    }
    if (!isCellDrawMode) return [];
    const anchor = selectedCell ?? hoveredCell;
    if (!anchor) return [];
    const dir = selectedDirection ?? hoveredDirection ?? 'right';
    if (pen.id === 'compa') {
      return getCompaEdges(anchor, dir);
    }
    if (pen.id === 'phan') {
      return getPhanPreviewEdges(anchor, dir);
    }
    if (pen.id === 'but_neon') {
      const neonEdges: EdgeCoord[] = [];
      for (let i = 0; i < BOARD_SIZE; i++) {
        const c = stepInDirection(anchor, dir, i);
        if (!isInBounds(c)) break;
        if (dir === 'up' || dir === 'down') {
          const l = normalizeEdge(c, 'left');
          const r = normalizeEdge(c, 'right');
          if (l) neonEdges.push(l);
          if (r) neonEdges.push(r);
        } else {
          const u = normalizeEdge(c, 'up');
          const d = normalizeEdge(c, 'down');
          if (u) neonEdges.push(u);
          if (d) neonEdges.push(d);
        }
      }
      return neonEdges;
    }
    return [];
  }, [isCellDrawMode, pen.id, selectedCell, hoveredCell, selectedDirection, hoveredDirection, selectedCustomEdges]);

  // Default auto-move direction (#26) + walkable adjacent cells
  const defaultAutoDir: Direction | null = useMemo(() => {
    if (!isMoveMode || !viewer) return null;
    const dirs = getShortestPathDirections(viewer.pos, CENTER, gameState.edges, {
      ignoreWalls: viewer.phaseTurns > 0 && !viewer.phaseJustApplied,
      blockedCells: getEliminatedPlayerCells(gameState.players, gameState.removedCells),
    });
    return dirs[0] ?? null;
  }, [isMoveMode, viewer, gameState.edges, gameState.players, gameState.removedCells]);

  const { walkableMoveOverlays, blockedMoveOverlays } = useMemo(() => {
    if (!isMoveMode || !viewer) {
      return {
        walkableMoveOverlays: [] as Array<{ dir: Direction; pos: Coord; arrow: string; isAutoDefault: boolean }>,
        blockedMoveOverlays: [] as Array<{ dir: Direction; pos: Coord; arrow: string }>,
      };
    }
    const canPhase = viewer.phaseTurns > 0 && !viewer.phaseJustApplied;
    const walkable: Array<{ dir: Direction; pos: Coord; arrow: string; isAutoDefault: boolean }> = [];
    const blocked: Array<{ dir: Direction; pos: Coord; arrow: string }> = [];

    for (const dir of ALL_DIRECTIONS) {
      const next = stepInDirection(viewer.pos, dir);
      if (!isInBounds(next)) continue;
      const arrow = dir === 'up' ? '▲' : dir === 'down' ? '▼' : dir === 'left' ? '◀' : '▶';
      const blockedByEdge = !canPhase && isEdgeBlocked(gameState.edges, viewer.pos, dir);
      const hasEliminated = gameState.players.some((p) => p.eliminated && coordsEqual(p.pos, next));
      const isRemoved = (gameState.removedCells ?? []).some((rc) => coordsEqual(rc, next));
      if (blockedByEdge || hasEliminated || isRemoved) {
        blocked.push({ dir, pos: next, arrow });
        continue;
      }
      walkable.push({
        dir,
        pos: next,
        arrow,
        isAutoDefault: dir === defaultAutoDir,
      });
    }
    return { walkableMoveOverlays: walkable, blockedMoveOverlays: blocked };
  }, [isMoveMode, viewer, gameState.edges, gameState.players, gameState.removedCells, defaultAutoDir]);

  // Player trail lookup (#41)
  const trailMap = useMemo(() => {
    const map = new Map<string, { seatIndex: number; opacity: number }>();
    for (const p of gameState.players) {
      if (p.eliminated || !Array.isArray(p.trail)) continue;
      const len = p.trail.length;
      p.trail.forEach((tc, i) => {
        const key = coordKey(tc);
        const opacity = 0.22 + ((i + 1) / Math.max(1, len)) * 0.33;
        map.set(key, { seatIndex: p.seatIndex, opacity });
      });
    }
    return map;
  }, [gameState.players]);

  const renderDirectionOverlay = (anchor: Coord, allowedDirs?: readonly Direction[]) => {
    const dirs: Array<{ dir: Direction; dx: number; dy: number; arrow: string }> = [
      { dir: 'up', dx: 0, dy: -1, arrow: '▲' },
      { dir: 'down', dx: 0, dy: 1, arrow: '▼' },
      { dir: 'left', dx: -1, dy: 0, arrow: '◀' },
      { dir: 'right', dx: 1, dy: 0, arrow: '▶' },
    ];
    return dirs
      .filter((d) => !allowedDirs || allowedDirs.includes(d.dir))
      .map(({ dir, dx, dy, arrow }) => {
        const tx = anchor.x + dx;
        const ty = anchor.y + dy;
        if (!isInBounds({ x: tx, y: ty })) return null;
        const isSelectedDir = selectedDirection === dir;
        return (
          <button
            key={`dir-${dir}-${tx}-${ty}`}
            type="button"
            aria-label={dict.match[dir]}
            onMouseEnter={() => setHoveredDirection(dir)}
            onMouseLeave={() => setHoveredDirection(null)}
            onClick={() => onSelectDrawDirection(dir)}
            style={{
              gridColumn: tx + 1,
              gridRow: ty + 1,
              zIndex: 12,
              border: isSelectedDir ? '2.5px solid var(--ink)' : '2px solid var(--sky)',
              borderRadius: '10px',
              backgroundColor: isSelectedDir ? 'var(--honey)' : 'var(--sky-soft)',
              color: isSelectedDir ? 'var(--on-accent)' : 'var(--ink)',
              fontWeight: 800,
              fontSize: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              margin: '2px',
            }}
          >
            {arrow}
          </button>
        );
      });
  };

  // Mobile-friendly 4-edge selector around tapped cell (#47, >=44x44px with clear arrows)
  const renderCellEdgePicker = (cell: Coord) => {
    const sides: Array<{ side: Direction; dx: number; dy: number; arrow: string; label: string }> = [
      { side: 'up', dx: 0, dy: -1, arrow: '▲', label: dict.match.up },
      { side: 'down', dx: 0, dy: 1, arrow: '▼', label: dict.match.down },
      { side: 'left', dx: -1, dy: 0, arrow: '◀', label: dict.match.left },
      { side: 'right', dx: 1, dy: 0, arrow: '▶', label: dict.match.right },
    ];
    return sides.map(({ side, dx, dy, arrow, label }) => {
      const edge = normalizeEdge(cell, side);
      if (!edge) return null;
      const evalRes = evaluateEdgeTarget(edge, null);
      if (!evalRes.valid) return null;
      const tx = cell.x + dx;
      const ty = cell.y + dy;
      if (tx < 0 || tx >= BOARD_SIZE || ty < 0 || ty >= BOARD_SIZE) return null;
      return (
        <button
          key={`pick-edge-${side}`}
          type="button"
          aria-label={label}
          onClick={() => {
            setEdgeAnchorCell(null);
            onSelectDrawEdge(edge);
          }}
          style={{
            gridColumn: tx + 1,
            gridRow: ty + 1,
            zIndex: 14,
            minWidth: '44px',
            minHeight: '44px',
            justifySelf: 'center',
            alignSelf: 'center',
            border: 'none',
            background: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <span
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '8px',
              border: '2px solid var(--matcha)',
              backgroundColor: 'var(--matcha-soft)',
              color: 'var(--ink)',
              fontWeight: 800,
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {arrow}
          </span>
        </button>
      );
    });
  };

  const cells: React.ReactNode[] = [];
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      const coord = { x, y };
      const key = coordKey(coord);
      const isCenter = coordsEqual(coord, CENTER);
      const cornerPlayer = gameState.players.find((p) => coordsEqual(p.startCorner, coord));

      const isRevealedByDaQuang = (gameState.revealTurns ?? 0) > 0;
      const visibleMarks = gameState.marks.filter(
        (m) =>
          coordsEqual(m.pos, coord) &&
          (!m.hidden || m.ownerId === viewerId || isRevealedByDaQuang)
      );
      const mark = visibleMarks.find((m) => !m.hidden) ?? visibleMarks[visibleMarks.length - 1];
      const markOwner = mark ? gameState.players.find((p) => p.id === mark.ownerId) : undefined;
      const markSeatColor = markOwner ? getSeatColor(markOwner.seatIndex) : null;
      const playersHere = gameState.players.filter((p) => coordsEqual(p.pos, coord));
      const trailInfo = trailMap.get(key);

      const evalResult = isCellDrawMode ? evaluateCellTarget(coord) : { valid: false };
      const isSelected =
        (selectedCell !== null && coordsEqual(selectedCell, coord)) ||
        (selectedSecondaryCell !== null && coordsEqual(selectedSecondaryCell, coord));
      const isRemoved = (gameState.removedCells ?? []).some((rc) => coordsEqual(rc, coord));
      const isBlackoutHidden =
        Boolean(gameState.blackoutTurns && gameState.blackoutTurns > 0) &&
        gameState.blackoutCasterId !== viewerId &&
        viewer !== undefined &&
        (Math.abs(coord.x - viewer.pos.x) > 1 || Math.abs(coord.y - viewer.pos.y) > 1);
      const isGhost = ghostPreview.keys.has(key);
      const isEdgeAnchor = edgeAnchorCell !== null && coordsEqual(edgeAnchorCell, coord);
      const isPinged = pingedCoord !== null && coordsEqual(pingedCoord, coord);

      let bg = 'var(--board-cell)';
      if (isRemoved) {
        bg = 'var(--ink)';
      } else if (isBlackoutHidden) {
        bg = 'var(--ink-2)';
      } else if (isCenter) {
        bg = 'var(--threshold)';
      } else if (markSeatColor) {
        bg = markSeatColor.soft;
      } else if (cornerPlayer) {
        bg = getSeatColor(cornerPlayer.seatIndex).soft;
      }

      if (!isRemoved && (isSelected || isEdgeAnchor)) {
        bg = 'var(--honey)';
      } else if (!isRemoved && isGhost) {
        bg = ghostPreview.valid ? 'var(--matcha-soft)' : 'var(--coral-soft)';
      } else if (!isRemoved && isCellDrawMode && evalResult.valid && !markSeatColor) {
        bg = 'var(--active)';
      }

      const isDimmed =
        isCellDrawMode &&
        !isSelected &&
        !isGhost &&
        !evalResult.valid;
      const canTapCellForEdge =
        isEdgeDrawMode &&
        viewer &&
        (isFullMapRange || manhattan(viewer.pos, coord) <= pen.range + 1);

      const markOpacity = mark
        ? mark.remainingTurns >= 999
          ? 1
          : Math.max(0.45, mark.remainingTurns / Math.max(1, mark.maxTurns ?? mark.remainingTurns))
        : 1;
      const markExpiring = Boolean(mark && mark.remainingTurns === 1);

      cells.push(
        <div
          key={key}
          role={(isCellDrawMode && evalResult.valid) || canTapCellForEdge ? 'button' : undefined}
          tabIndex={(isCellDrawMode && evalResult.valid) || canTapCellForEdge ? 0 : undefined}
          title={
            isCellDrawMode && evalResult.reason === 'center'
              ? dict.match.centerForbidden
              : undefined
          }
          aria-label={isCenter ? `${dict.match.centerCell} (${x},${y})` : `(${x},${y})`}
          onMouseEnter={() => {
            if (isCellDrawMode) setHoveredCell(coord);
          }}
          onMouseLeave={() => {
            if (isCellDrawMode) setHoveredCell((prev) => (prev && coordsEqual(prev, coord) ? null : prev));
          }}
          onClick={() => {
            if (isCellDrawMode && evalResult.valid) {
              onSelectDrawCell(coord);
            } else if (canTapCellForEdge) {
              setEdgeAnchorCell((prev) => (prev && coordsEqual(prev, coord) ? null : coord));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              if (isCellDrawMode && evalResult.valid) {
                e.preventDefault();
                onSelectDrawCell(coord);
              } else if (canTapCellForEdge) {
                e.preventDefault();
                setEdgeAnchorCell((prev) => (prev && coordsEqual(prev, coord) ? null : coord));
              }
            }
          }}
          className={isPinged ? 'cozy-cell-ping' : isCenter ? 'cozy-center-pulse' : undefined}
          style={{
            gridColumn: x + 1,
            gridRow: y + 1,
            position: 'relative',
            backgroundColor: bg,
            border: isSelected || isEdgeAnchor
              ? '2.5px solid var(--ink)'
              : isGhost
              ? `2px dashed ${ghostPreview.valid ? 'var(--matcha)' : 'var(--coral)'}`
              : isCellDrawMode && evalResult.valid
              ? '2px solid var(--matcha)'
              : isCenter
              ? '2.5px solid var(--honey-line)'
              : markSeatColor
              ? `2px solid ${markSeatColor.main}`
              : '1.5px solid var(--board-grid)',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: (isCellDrawMode && evalResult.valid) || canTapCellForEdge ? 'pointer' : 'default',
            transition: 'background-color 120ms var(--ease-out)',
            overflow: isPlayerTargetMode && playersHere.some((p) => p.id !== viewerId && !p.eliminated) ? 'visible' : 'hidden',
            minWidth: 0,
            minHeight: 0,
          }}
        >
          {isDimmed && !isCenter && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: 'var(--dim-cell)',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            />
          )}
          {cornerPlayer && !isCenter && playersHere.length === 0 && !mark && (
            <span
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                opacity: 0.75,
              }}
            >
              <StartFlagIcon color={getSeatColor(cornerPlayer.seatIndex).main} />
            </span>
          )}

          {trailInfo && playersHere.length === 0 && !mark && !isCenter && (
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '999px',
                backgroundColor: getSeatColor(trailInfo.seatIndex).main,
                opacity: trailInfo.opacity,
                pointerEvents: 'none',
              }}
            />
          )}

          {isCenter && playersHere.length === 0 && !mark && <CenterCrownIcon />}

          {isSelected && isCellDrawMode && pen.targetType === 'two_cells' && (
            <div
              style={{
                position: 'absolute',
                inset: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                zIndex: 6,
                backgroundColor: 'var(--honey)',
                borderRadius: '6px',
              }}
            >
              <MarkDoodleIcon type="portal" color="var(--sky)" strokeColor="var(--on-accent)" />
            </div>
          )}

          {mark && (
            <div
              className={markExpiring ? 'cozy-edge-expiring' : undefined}
              style={{
                position: 'absolute',
                inset: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '6px',
                border: mark.hidden ? '1.5px dashed var(--ink)' : 'none',
                opacity: markExpiring ? undefined : markOpacity,
                pointerEvents: 'none',
              }}
            >
              <MarkDoodleIcon
                type={mark.type}
                color={markSeatColor ? markSeatColor.main : 'var(--ink-2)'}
                direction={mark.direction}
              />
              {mark.type === 'portal' && mark.activatesInTurns && mark.activatesInTurns > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 1,
                    right: 2,
                    fontSize: '9px',
                    fontWeight: 800,
                    color: 'var(--ink)',
                    backgroundColor: 'var(--honey)',
                    borderRadius: '4px',
                    padding: '0 3px',
                    lineHeight: '12px',
                  }}
                >
                  {mark.activatesInTurns}
                </span>
              )}
              {visibleMarks.length > 1 && (
                <span
                  style={{
                    position: 'absolute',
                    bottom: 1,
                    right: 2,
                    fontSize: '9px',
                    fontWeight: 800,
                    color: 'var(--ink)',
                    backgroundColor: 'var(--honey)',
                    borderRadius: '4px',
                    padding: '0 3px',
                    lineHeight: '12px',
                  }}
                >
                  ×{visibleMarks.length}
                </span>
              )}
            </div>
          )}

          {playersHere.length > 0 && (
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                display: playersHere.length > 1 ? 'grid' : 'flex',
                gridTemplateColumns: playersHere.length > 1 ? 'repeat(2, minmax(0, 1fr))' : undefined,
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1px',
                padding: playersHere.length > 1 ? '2px' : 0,
              }}
            >
              {playersHere.map((p) => {
                const canTarget = isPlayerTargetMode && p.id !== viewerId && !p.eliminated;
                return (
                  <PlayerMascotToken
                    key={p.id}
                    player={p}
                    isViewer={p.id === viewerId}
                    isSelectableTarget={canTarget}
                    isSelectedTarget={selectedTargetPlayerId === p.id}
                    onClick={() => onSelectDrawPlayer(p.id)}
                  />
                );
              })}
            </div>
          )}
        </div>
      );
    }
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
      <style>{`
        .vitrace-board-frame {
          width: 100%;
          max-width: var(--vitrace-board-size);
          min-width: 220px;
          aspect-ratio: 1 / 1;
          padding: 8px;
        }
        @media (min-width: 768px) {
          .vitrace-board-frame {
            padding: 10px;
          }
        }
        @media (orientation: landscape) and (max-height: 640px) {
          .vitrace-board-frame {
            padding: 6px;
          }
        }
        @media (orientation: landscape) and (max-height: 480px) {
          .vitrace-board-frame {
            padding: 4px;
            max-width: min(var(--vitrace-board-size), calc(100dvh - 14px));
          }
        }
      `}</style>
      <div
        className={`cozy-card vitrace-board-frame${hasLegendaryCastThisTurn ? ' cozy-legendary-rainbow board-vfx-legendary-border' : ''}`}
        style={{
          backgroundColor: 'var(--band)',
          backgroundImage:
            'linear-gradient(to right, var(--board-grid) 1px, transparent 1px), linear-gradient(to bottom, var(--board-grid) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
          border: 'var(--stroke-hud) solid var(--line)',
          borderRadius: 'var(--radius-card)',
          margin: '0 auto',
          ...(hasLegendaryCastThisTurn
            ? ({ '--cozy-rainbow-bg': 'var(--band)' } as React.CSSProperties)
            : {}),
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '16px minmax(0, 1fr) 16px',
            gridTemplateRows: '16px minmax(0, 1fr) 16px',
            gap: '2px',
            width: '100%',
            height: '100%',
          }}
        >
          {/* Top Columns A..I */}
          <div
            aria-hidden="true"
            style={{
              gridColumn: 2,
              gridRow: 1,
              display: 'grid',
              gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
              gap: `${GAP_PX}px`,
              alignItems: 'center',
              justifyItems: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: '10.5px',
              fontWeight: 800,
              color: 'var(--ink-3)',
              userSelect: 'none',
            }}
          >
            {CHESS_COLS.map((col) => (
              <span key={`top-${col}`}>{col}</span>
            ))}
          </div>

          {/* Left Rows 1..9 */}
          <div
            aria-hidden="true"
            style={{
              gridColumn: 1,
              gridRow: 2,
              display: 'grid',
              gridTemplateRows: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
              gap: `${GAP_PX}px`,
              alignItems: 'center',
              justifyItems: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: '10.5px',
              fontWeight: 800,
              color: 'var(--ink-3)',
              userSelect: 'none',
            }}
          >
            {CHESS_ROWS.map((row) => (
              <span key={`left-${row}`}>{row}</span>
            ))}
          </div>

          {/* Center 9x9 Interactive Board Container */}
          <div
            style={{
              gridColumn: 2,
              gridRow: 2,
              position: 'relative',
              width: '100%',
              height: '100%',
            }}
          >
            {/* 9x9 Cells Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
                gap: `${GAP_PX}px`,
                width: '100%',
                height: '100%',
              }}
            >
              {cells}

              {/* Temporary Log Hover Cell Highlight Overlay */}
              {highlightOverlay?.cells?.map((hc) => (
                <div
                  key={`hl-cell-${hc.x}-${hc.y}`}
                  aria-hidden="true"
                  style={{
                    gridColumn: hc.x + 1,
                    gridRow: hc.y + 1,
                    zIndex: 11,
                    pointerEvents: 'none',
                    borderRadius: '8px',
                    backgroundColor: highlightOverlay.color ?? 'var(--sky-soft)',
                    border: '2.5px solid var(--sky)',
                    opacity: 0.72,
                  }}
                />
              ))}

            {walkableMoveOverlays.map(({ dir, pos, arrow, isAutoDefault }) => {
              const isSelectedMove = selectedMoveDirection === dir;
              return (
                <button
                  key={`move-${dir}`}
                  type="button"
                  className={!skipAnimations && !isSelectedMove ? 'cozy-cell-pulse' : undefined}
                  aria-label={dict.match[dir]}
                  onClick={() => onSelectMoveDirection(dir)}
                  style={{
                    gridColumn: pos.x + 1,
                    gridRow: pos.y + 1,
                    zIndex: 8,
                    position: 'relative',
                    border: isSelectedMove
                      ? '2.5px solid var(--ink)'
                      : isAutoDefault
                      ? '2.5px dashed var(--honey-line)'
                      : '2px solid var(--matcha)',
                    borderRadius: '10px',
                    backgroundColor: isSelectedMove
                      ? 'var(--honey)'
                      : isAutoDefault
                      ? 'var(--threshold)'
                      : 'var(--active)',
                    color: isSelectedMove ? 'var(--on-accent)' : 'var(--ink)',
                    fontWeight: 800,
                    fontSize: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    margin: '2px',
                    padding: 0,
                  }}
                >
                  <span style={{ lineHeight: 1 }}>{arrow}</span>
                </button>
              );
            })}

            {blockedMoveOverlays.map(({ dir, pos, arrow }) => {
              const isShaking = shakenDir === dir;
              return (
                <button
                  key={`blocked-${dir}`}
                  type="button"
                  className={isShaking ? 'cozy-animate-shake' : undefined}
                  aria-label={`${dict.match[dir]} (${dict.match.exitLawBlocked})`}
                  onClick={() => {
                    setShakenDir(dir);
                    window.setTimeout(() => {
                      setShakenDir((prev) => (prev === dir ? null : prev));
                    }, 380);
                  }}
                  style={{
                    gridColumn: pos.x + 1,
                    gridRow: pos.y + 1,
                    zIndex: 7,
                    position: 'relative',
                    border: '1.5px dashed var(--line-soft)',
                    borderRadius: '10px',
                    backgroundColor: 'transparent',
                    color: 'var(--ink-3)',
                    fontWeight: 800,
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'not-allowed',
                    opacity: 0.45,
                    margin: '4px',
                    padding: 0,
                  }}
                >
                  <span style={{ lineHeight: 1, textDecoration: 'line-through' }}>{arrow}</span>
                </button>
              );
            })}

            {/* Cell-tap 4-edge picker for mobile (#47) */}
            {isEdgeDrawMode && edgeAnchorCell && renderCellEdgePicker(edgeAnchorCell)}

            {/* Direction overlays */}
            {pen.targetType === 'cell_and_direction' &&
              selectedCell &&
              isCellDrawMode &&
              renderDirectionOverlay(selectedCell)}
            {pen.targetType === 'edge_and_direction' &&
              selectedEdge &&
              isEdgeDrawMode &&
              renderDirectionOverlay(
                { x: selectedEdge.x, y: selectedEdge.y },
                pen.id === 'muc'
                  ? selectedEdge.orientation === 'h'
                    ? ['left', 'right']
                    : ['up', 'down']
                  : ALL_DIRECTIONS
              )}
            {isDirectionOnlyMode &&
              viewer &&
              renderDirectionOverlay(
                viewer.pos,
                pen.id === 'loc_xoay' ? ['left', 'right'] : ALL_DIRECTIONS
              )}
          </div>

          {/* Active Edge Walls Layer (#46, #49 — hand-drawn wavy SVG strokes) */}
          {gameState.edges.map((edge) => {
            const seatColor = getSeatColor(edge.ownerSeat);
            const ratio = Math.max(0.88, edge.remainingTurns / Math.max(1, edge.maxTurns));
            const expiring = edge.remainingTurns === 1;
            const isVertical = edge.orientation === 'v';
            const isPingedEdge = pingedEdge ? edgesEqual(pingedEdge, edge) : false;
            return (
              <div
                key={edge.id}
                className={isPingedEdge ? 'cozy-cell-ping' : undefined}
                style={{
                  ...getEdgeBoxStyle(edge),
                  zIndex: 9,
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: ratio,
                }}
              >
                <svg
                  width={isVertical ? '14' : '100%'}
                  height={isVertical ? '100%' : '14'}
                  viewBox={isVertical ? '0 0 14 44' : '0 0 44 14'}
                  preserveAspectRatio="none"
                  style={{ overflow: 'visible', display: 'block' }}
                >
                  {isVertical ? (
                    <>
                      <path
                        d="M7 2 C8.8 14 5.2 30 7 42"
                        fill="none"
                        stroke="var(--edge-outline)"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={expiring ? '7 3' : undefined}
                        className={!skipAnimations ? 'cozy-edge-draw' : undefined}
                      />
                      <path
                        d="M7 2 C8.8 14 5.2 30 7 42"
                        fill="none"
                        stroke={seatColor.main}
                        strokeWidth="8"
                        strokeLinecap="round"
                        className={!skipAnimations ? 'cozy-edge-draw' : undefined}
                      />
                    </>
                  ) : (
                    <>
                      <path
                        d="M2 7 C14 5.2 30 8.8 42 7"
                        fill="none"
                        stroke="var(--edge-outline)"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={expiring ? '7 3' : undefined}
                        className={!skipAnimations ? 'cozy-edge-draw' : undefined}
                      />
                      <path
                        d="M2 7 C14 5.2 30 8.8 42 7"
                        fill="none"
                        stroke={seatColor.main}
                        strokeWidth="8"
                        strokeLinecap="round"
                        className={!skipAnimations ? 'cozy-edge-draw' : undefined}
                      />
                    </>
                  )}
                </svg>
              </div>
            );
          })}

          {/* Interactive Candidate Edge Bars & Ghost Previews (#47, #48) */}
          {isEdgeDrawMode &&
            candidateEdgesInRange.map(({ edge, valid, reason }) => {
              const key = edgeKey(edge);
              const isSelected = selectedEdge ? edgesEqual(selectedEdge, edge) : false;
              const isGhost = edgeGhostPreview.keys.has(key);
              const isVertical = edge.orientation === 'v';

              let barBg = valid ? 'var(--matcha-soft)' : 'var(--coral-soft)';
              let barBorder = valid ? '2px solid var(--matcha)' : '1.5px dashed var(--coral)';
              if (isSelected) {
                barBg = 'var(--honey)';
                barBorder = '2.5px solid var(--ink)';
              } else if (isGhost) {
                barBg = edgeGhostPreview.valid ? 'var(--matcha)' : 'var(--coral)';
                barBorder = '2px solid var(--ink)';
              }

              return (
                <button
                  key={`cand-${key}`}
                  type="button"
                  disabled={!valid}
                  title={reason === 'exit_law' ? dict.match.exitLawBlocked : undefined}
                  aria-label={`edge-${key}`}
                  onMouseEnter={() => setHoveredEdge(edge)}
                  onMouseLeave={() =>
                    setHoveredEdge((prev) => (prev && edgesEqual(prev, edge) ? null : prev))
                  }
                  onClick={() => {
                    if (valid) {
                      setEdgeAnchorCell(null);
                      onSelectDrawEdge(edge);
                    }
                  }}
                  style={{
                    ...getEdgeBoxStyle(edge),
                    zIndex: isSelected || isGhost ? 10 : 7,
                    padding: 0,
                    border: 'none',
                    background: 'transparent',
                    cursor: valid ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span
                    style={{
                      width: isVertical ? '8px' : '100%',
                      height: isVertical ? '100%' : '8px',
                      borderRadius: '999px',
                      backgroundColor: barBg,
                      border: barBorder,
                      opacity: valid ? 0.92 : 0.55,
                    }}
                  />
                </button>
              );
            })}
          {/* Compa 3-wall Ghost Preview */}
          {compaGhostEdges.map((ce) => {
            const isVertical = ce.orientation === 'v';
            return (
              <div
                key={`compa-ghost-${edgeKey(ce)}`}
                aria-hidden="true"
                style={{
                  ...getEdgeBoxStyle(ce),
                  zIndex: 10,
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    width: isVertical ? '8px' : '100%',
                    height: isVertical ? '100%' : '8px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--matcha)',
                    border: '2px dashed var(--ink)',
                    opacity: 0.85,
                  }}
                />
              </div>
            );
          })}

          {/* Temporary Log Hover Edge Highlight Overlay */}
          {highlightOverlay?.edges?.map((he, idx) => {
            const isVertical = he.orientation === 'v';
            return (
              <div
                key={`hl-edge-${idx}-${edgeKey(he)}`}
                aria-hidden="true"
                style={{
                  ...getEdgeBoxStyle(he),
                  zIndex: 12,
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    width: isVertical ? '10px' : '100%',
                    height: isVertical ? '100%' : '10px',
                    borderRadius: '999px',
                    backgroundColor: highlightOverlay.color ?? 'var(--honey)',
                    border: '2px solid var(--ink)',
                    opacity: 0.88,
                  }}
                />
              </div>
            );
          })}
          {/* Board Cast & Impact VFX Layer (pointer-events: none) */}
          <BoardCastCanvas gameState={gameState} active={showBoardVfx} />
          {showBoardVfx && (
            <div className="board-vfx-layer" aria-hidden="true">
              {vfxRipples.map((vr) => (
                <span
                  key={`${gameState.turn}-${vr.key}`}
                  className="board-vfx-ripple"
                  style={{
                    left: `${((vr.coord.x + 0.5) / BOARD_SIZE) * 100}%`,
                    top: `${((vr.coord.y + 0.5) / BOARD_SIZE) * 100}%`,
                    borderColor: vr.color,
                    width: vr.size ? `${vr.size}px` : undefined,
                    height: vr.size ? `${vr.size}px` : undefined,
                  }}
                />
              ))}
              {vfxEdgeFlashes.map((ve) => {
                const isVertical = ve.edge.orientation === 'v';
                return (
                  <div
                    key={`${gameState.turn}-${ve.key}`}
                    style={{
                      ...getEdgeBoxStyle(ve.edge),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span
                      className="board-vfx-edge-flash"
                      style={{
                        width: isVertical ? '10px' : '100%',
                        height: isVertical ? '100%' : '10px',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

          {/* Right Rows 1..9 */}
          <div
            aria-hidden="true"
            style={{
              gridColumn: 3,
              gridRow: 2,
              display: 'grid',
              gridTemplateRows: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
              gap: `${GAP_PX}px`,
              alignItems: 'center',
              justifyItems: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: '10.5px',
              fontWeight: 800,
              color: 'var(--ink-3)',
              userSelect: 'none',
            }}
          >
            {CHESS_ROWS.map((row) => (
              <span key={`right-${row}`}>{row}</span>
            ))}
          </div>

          {/* Bottom Columns A..I */}
          <div
            aria-hidden="true"
            style={{
              gridColumn: 2,
              gridRow: 3,
              display: 'grid',
              gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
              gap: `${GAP_PX}px`,
              alignItems: 'center',
              justifyItems: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: '10.5px',
              fontWeight: 800,
              color: 'var(--ink-3)',
              userSelect: 'none',
            }}
          >
            {CHESS_COLS.map((col) => (
              <span key={`bot-${col}`}>{col}</span>
            ))}
          </div>
        </div>
      </div>

      {isEdgeDrawMode && (
        <span className="text-caption" style={{ textAlign: 'center' }}>
          {dict.match.pickEdgeHint}
        </span>
      )}

      {(ghostPreview.reasonText || edgeGhostPreview.reasonText) && (
        <span className="cozy-badge cozy-badge--coral">
          {ghostPreview.reasonText ?? edgeGhostPreview.reasonText}
        </span>
      )}
    </div>
  );
};
