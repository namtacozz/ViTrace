import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PENS, type PenId } from '../../config/pens';
import type { Coord, Direction, EdgeCoord, GameState, PlayerId } from '../../engine/types';
import { soundEngine } from '../../audio/soundEngine';
import { profileService } from '../../services/profileService';
import { useTheme } from '../layout/ThemeContext';
import {
  formatChessCoord,
  formatChessEdge,
} from '../board/GameBoard';
import { ActionChoiceModal, type ActionChoiceModalProps } from './ActionChoiceModal';
import {
  ChatLogPanel,
  type ChatLogPanelProps,
  type ChatMessageItem,
  type MatchLogEntry,
} from './ChatLogPanel';
import { CornerPlayerCard, type CornerPlayerCardProps, type CornerPosition } from './CornerPlayerCard';

export { ActionChoiceModal, ChatLogPanel, CornerPlayerCard };
export type {
  ActionChoiceModalProps,
  ChatLogPanelProps,
  ChatMessageItem,
  CornerPlayerCardProps,
  CornerPosition,
  MatchLogEntry,
};

const CozySwitch: React.FC<{
  checked: boolean;
  label: string;
  onLabel: string;
  offLabel: string;
  onToggle: () => void;
}> = ({ checked, label, onLabel, offLabel, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className="cozy-btn cozy-btn--secondary"
    style={{
      minHeight: '44px',
      justifyContent: 'space-between',
      width: '100%',
      padding: '6px 12px',
    }}
  >
    <span className="text-ui" style={{ fontWeight: 700 }}>{label}</span>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <span className="text-caption" style={{ fontWeight: 700 }}>
        {checked ? onLabel : offLabel}
      </span>
      <span
        aria-hidden="true"
        style={{
          width: '44px',
          height: '26px',
          borderRadius: '999px',
          border: '2px solid var(--line)',
          backgroundColor: checked ? 'var(--matcha)' : 'var(--band)',
          position: 'relative',
          display: 'inline-block',
          transition: 'background-color 150ms ease-out',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '2px',
            left: checked ? '20px' : '2px',
            width: '18px',
            height: '18px',
            borderRadius: '999px',
            backgroundColor: 'var(--card)',
            border: '2px solid var(--line)',
            transition: 'left 150ms ease-out',
          }}
        />
      </span>
    </span>
  </button>
);

export interface MatchTopBarProps {
  turn: number;
  maxTurns?: number;
  secondsLeft: number;
  maxSeconds?: number;
  isRookieTimer?: boolean;
  isAnimating: boolean;
  isFinished: boolean;
  isTugOfWar?: boolean;
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
  onModalChange?: (open: boolean) => void;
  onLeaveConfirm: () => void;
}

export const MatchTopBar: React.FC<MatchTopBarProps> = ({
  turn,
  maxTurns = 20,
  secondsLeft,
  maxSeconds = 60,
  isRookieTimer = false,
  isAnimating,
  isFinished,
  menuOpen: controlledMenuOpen,
  onMenuOpenChange,
  onModalChange,
  onLeaveConfirm,
}) => {
  const { dict, language, muted, toggleMute, profile } = useTheme();
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const menuOpen = controlledMenuOpen ?? internalMenuOpen;
  const setMenuOpen = (open: boolean) => {
    setInternalMenuOpen(open);
    onMenuOpenChange?.(open);
  };

  useEffect(() => {
    onModalChange?.(menuOpen || confirmOpen);
  }, [menuOpen, confirmOpen, onModalChange]);

  const isUrgent = !isFinished && !isAnimating && secondsLeft <= 5 && secondsLeft > 0;
  const timerRatio = isAnimating ? 1 : Math.max(0, Math.min(1, secondsLeft / Math.max(1, maxSeconds)));

  return (
    <>
      <header
        className="cozy-card cozy-surface-soft vitrace-topbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          padding: '6px 12px',
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: 'var(--card)',
          width: '100%',
        }}
      >
        {/* Left: Turn counter (or Finished summary) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          {isFinished ? (
            <span className="cozy-badge cozy-badge--honey tabular-nums" style={{ fontSize: '12.5px' }}>
              {language === 'vi' ? 'Kết thúc' : 'Finished'} · {dict.match.turnLabel} {turn}/{maxTurns}
            </span>
          ) : (
            <>
              <span className="cozy-badge cozy-badge--honey tabular-nums" style={{ fontSize: '12.5px' }}>
                {dict.match.turnLabel} {turn}/{maxTurns}
              </span>
              {isRookieTimer && turn === 1 && (
                <span className="cozy-badge cozy-badge--sky" style={{ fontSize: '12px' }}>
                  {dict.match.rookieTimerBadge}
                </span>
              )}
            </>
          )}
        </div>

        {/* Center: 60s Turn Timer right above the map */}
        <div
          aria-label={dict.match.turnTimerLabel}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '3px',
            minWidth: '92px',
          }}
        >
          <span
            className={`cozy-badge tabular-nums ${
              isUrgent ? 'cozy-badge--coral cozy-timer-urgent' : isAnimating ? 'cozy-badge--sky' : 'cozy-badge--honey'
            }`}
            style={{
              fontSize: '15px',
              fontWeight: 900,
              padding: '3px 14px',
              border: '2px solid var(--line)',
            }}
          >
            {isFinished ? '0s' : isAnimating ? '...' : `${secondsLeft}s`}
          </span>
          <div
            style={{
              width: '100%',
              height: '4px',
              borderRadius: '999px',
              backgroundColor: 'var(--band)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${timerRatio * 100}%`,
                height: '100%',
                backgroundColor: isUrgent ? 'var(--coral)' : isAnimating ? 'var(--sky)' : 'var(--honey)',
                transition: 'width 200ms linear',
              }}
            />
          </div>
        </div>

        {/* Right: Single Menu ≡ Button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="cozy-btn cozy-btn--secondary"
            style={{ minHeight: '44px', minWidth: '44px', padding: '0 12px' }}
            aria-label={dict.match.menuTitle}
            onClick={() => {
              soundEngine.play('click');
              setMenuOpen(true);
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
        </div>
      </header>

      {/* Solid Match Menu Modal */}
      {menuOpen && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-menu-title"
          style={{ zIndex: 1150, backgroundColor: 'var(--backdrop)' }}
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="cozy-modal"
            style={{ maxWidth: '360px', backgroundColor: 'var(--card)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cozy-card-band">
              <h3 id="match-menu-title" className="text-title">
                {dict.match.menuTitle}
              </h3>
              <button
                type="button"
                className="cozy-btn cozy-btn--secondary"
                style={{ minHeight: '44px', minWidth: '44px', padding: '0 10px' }}
                aria-label={dict.app.close}
                onClick={() => setMenuOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <CozySwitch
                checked={!muted}
                label={dict.settings.soundLabel}
                onLabel={dict.match.switchOn}
                offLabel={dict.match.switchOff}
                onToggle={() => toggleMute()}
              />

              <CozySwitch
                checked={profile.skipAnimations}
                label={dict.match.skipAnimations}
                onLabel={dict.match.switchOn}
                offLabel={dict.match.switchOff}
                onToggle={() => {
                  soundEngine.play('click');
                  profileService.updatePreferences({ skipAnimations: !profile.skipAnimations });
                }}
              />

              <CozySwitch
                checked={profile.skipTutorialHints}
                label={dict.match.hideHints}
                onLabel={dict.match.switchOn}
                offLabel={dict.match.switchOff}
                onToggle={() => {
                  soundEngine.play('click');
                  profileService.updatePreferences({ skipTutorialHints: !profile.skipTutorialHints });
                }}
              />

              <hr className="cozy-divider" />

              <button
                type="button"
                className="cozy-btn cozy-btn--danger"
                style={{ minHeight: '44px' }}
                onClick={() => {
                  soundEngine.play('click');
                  setMenuOpen(false);
                  setConfirmOpen(true);
                }}
              >
                {dict.match.leaveConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Solid Forfeit Confirmation Modal */}
      {confirmOpen && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-confirm-title"
          style={{
            zIndex: 1200,
            backgroundColor: 'var(--backdrop)',
            paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="cozy-modal" style={{ maxWidth: '400px', backgroundColor: 'var(--card)' }}>
            <div className="cozy-card-band">
              <h3 id="leave-confirm-title" className="text-title">
                {dict.match.leaveMatch}
              </h3>
            </div>
            <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <p className="text-body" style={{ margin: 0 }}>
                {dict.match.leaveMatchWarning}
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="cozy-btn cozy-btn--secondary"
                  style={{ minHeight: '44px' }}
                  onClick={() => {
                    soundEngine.play('click');
                    setConfirmOpen(false);
                  }}
                >
                  {dict.match.stayInMatch}
                </button>
                <button
                  type="button"
                  className="cozy-btn cozy-btn--danger"
                  style={{ minHeight: '44px' }}
                  onClick={() => {
                    soundEngine.play('click');
                    setConfirmOpen(false);
                    onLeaveConfirm();
                  }}
                >
                  {dict.match.leaveConfirmBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export interface MatchHudProps {
  gameState: GameState;
  viewerId: PlayerId;
  secondsLeft: number;
  maxSeconds?: number;
  isRookieTimer?: boolean;
  isAnimating: boolean;
  lockedPlayerIds: ReadonlySet<PlayerId>;
  actionMode: 'move' | 'draw' | null;
  selectedMoveDirection: Direction | null;
  selectedCell: Coord | null;
  selectedSecondaryCell?: Coord | null;
  selectedEdge: EdgeCoord | null;
  selectedDirection: Direction | null;
  selectedTargetPlayerId?: PlayerId | null;
  canMove: boolean;
  canConfirm: boolean;
  isLocked: boolean;
  onSelectMode: (mode: 'move' | 'draw') => void;
  onCancelSelection: () => void;
  onConfirm: () => void;
  onUnlockChoice: () => void;
  onRechoose?: () => void;
  onLeaveConfirm: () => void;
  onPingAction?: (target?: Coord, targetEdge?: EdgeCoord) => void;
  onModalOpenChange?: (open: boolean) => void;
  logEntries?: MatchLogEntry[];
  chatMessages?: ChatMessageItem[];
  onSendChat?: (text: string) => void;
  onHoverLogCoords?: (
    overlay: { cells?: Coord[]; edges?: EdgeCoord[]; color?: string } | null
  ) => void;
  revealedPensByPlayer?: Record<string, PenId[]>;
  highlightedLegendaryPlayerIds?: ReadonlySet<PlayerId>;
  children?: React.ReactNode;
}

export const MatchHud: React.FC<MatchHudProps> = ({
  gameState,
  viewerId,
  secondsLeft,
  maxSeconds = 60,
  isRookieTimer = false,
  isAnimating,
  lockedPlayerIds,
  actionMode,
  selectedMoveDirection,
  selectedCell,
  selectedSecondaryCell = null,
  selectedEdge,
  selectedDirection,
  selectedTargetPlayerId,
  canMove,
  canConfirm,
  isLocked,
  onSelectMode,
  onCancelSelection,
  onConfirm,
  onUnlockChoice,
  onRechoose,
  onLeaveConfirm,
  onModalOpenChange,
  logEntries,
  chatMessages,
  onSendChat,
  onHoverLogCoords,
  revealedPensByPlayer,
  highlightedLegendaryPlayerIds,
  children,
}) => {
  const { dict, language } = useTheme();
  const [topBarModalOpen, setTopBarModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [forceChoiceModal, setForceChoiceModal] = useState(false);
  const [internalLogs, setInternalLogs] = useState<MatchLogEntry[]>([]);
  const [internalChat, setInternalChat] = useState<ChatMessageItem[]>([]);
  const loggedTurnRef = useRef<number>(0);

  useEffect(() => {
    onModalOpenChange?.(topBarModalOpen);
  }, [topBarModalOpen, onModalOpenChange]);

  const viewer = gameState.players.find((p) => p.id === viewerId) ?? gameState.players[0];
  const isFinished = gameState.status === 'finished';
  const isTugOfWar = gameState.status === 'tug_of_war';

  // Reset forceChoiceModal when turn advances
  useEffect(() => {
    setForceChoiceModal(false);
  }, [gameState.turn]);

  // Accumulate fallback match logs from gameState.lastTurnActions
  useEffect(() => {
    const actions = Object.values(gameState.lastTurnActions ?? {});
    if (actions.length === 0) return;
    const resolvedTurn = Math.max(1, gameState.turn - (isFinished ? 0 : 1));
    if (loggedTurnRef.current >= resolvedTurn) return;
    loggedTurnRef.current = resolvedTurn;

    const newEntries: MatchLogEntry[] = actions.map((act, idx) => {
      const p = gameState.players.find((pl) => pl.id === act.playerId);
      const seatIndex = p?.seatIndex ?? 0;
      const playerName = p?.name ?? act.playerId;

      let text = '';
      let coordLabel = act.affected?.coordLabel;
      const cells: Coord[] = act.affected?.cells ? [...act.affected.cells] : [];
      const edges: EdgeCoord[] = act.affected?.edges ? [...act.affected.edges] : [];

      if (act.type === 'move') {
        const dirText = act.direction ? dict.match[act.direction] : dict.match.moveAction;
        text = `${dict.match.moveAction}: ${dirText}`;
      } else if (act.type === 'auto') {
        const dirText = act.direction ? dict.match[act.direction] : dict.match.autoMovedDir;
        text = `${dict.match.autoMovedDir}: ${dirText}`;
      } else if (act.type === 'forfeit') {
        text = dict.match.matchForfeited;
      } else {
        const penName = act.penId ? dict.pens[act.penId]?.name ?? act.penId : dict.match.drawAction;
        text = penName;
        if (act.target && cells.length === 0) cells.push(act.target);
        if (act.targetEdge && edges.length === 0) edges.push(act.targetEdge);
        if (!coordLabel) {
          if (cells.length > 0) coordLabel = cells.map(formatChessCoord).join(', ');
          else if (edges.length > 0) coordLabel = edges.map(formatChessEdge).join(', ');
        }
      }

      return {
        id: `t${resolvedTurn}-${act.playerId}-${idx}`,
        turn: resolvedTurn,
        playerId: act.playerId,
        playerName,
        seatIndex,
        text,
        penId: act.penId,
        coordLabel,
        coords: cells.length > 0 ? cells : undefined,
        edges: edges.length > 0 ? edges : undefined,
      };
    });

    setInternalLogs((prev) => [...prev, ...newEntries]);
  }, [gameState.lastTurnActions, gameState.turn, gameState.players, isFinished, dict]);

  const viewerPenDef = viewer ? PENS[viewer.currentPen] : PENS.chi;
  const viewerPenT = viewer ? dict.pens[viewer.currentPen] : dict.pens.chi;

  let instructionText = dict.match.instrPickMoveOrDraw;
  if (isAnimating) {
    instructionText = dict.match.instrResolving;
  } else if (isLocked) {
    instructionText = dict.match.instrLocked;
  } else if (actionMode === 'move') {
    instructionText = selectedMoveDirection
      ? dict.match.lockReadyMove.replace('{dir}', dict.match[selectedMoveDirection])
      : dict.match.pickMoveHint;
  } else if (actionMode === 'draw') {
    const isStep2 =
      (viewerPenDef.targetType === 'cell_and_direction' && Boolean(selectedCell) && !selectedDirection) ||
      (viewerPenDef.targetType === 'edge_and_direction' && Boolean(selectedEdge) && !selectedDirection) ||
      (viewerPenDef.targetType === 'two_cells' && Boolean(selectedCell) && !selectedSecondaryCell);
    if (isStep2 && viewerPenT.step2Hint) {
      instructionText = viewerPenT.step2Hint;
    } else {
      instructionText = viewerPenT.step1Hint;
    }
  }

  let lockButtonLabel = dict.match.lockInBtn;
  if (isAnimating) {
    lockButtonLabel = language === 'vi' ? 'Đang xử lý...' : 'Resolving...';
  } else if (isLocked) {
    lockButtonLabel = `✓ ${dict.match.lockedAction}`;
  } else if (canConfirm && actionMode === 'draw' && selectedTargetPlayerId) {
    const targetPlayer = gameState.players.find((p) => p.id === selectedTargetPlayerId);
    if (targetPlayer) {
      lockButtonLabel = `${dict.match.lockInBtn} (${targetPlayer.name})`;
    }
  }

  const showChoiceModal =
    Boolean(viewer) &&
    !viewer?.eliminated &&
    !isFinished &&
    !isTugOfWar &&
    !isAnimating &&
    !isLocked &&
    (actionMode === null || forceChoiceModal);

  const orderedPlayers = useMemo(
    () => [...gameState.players].sort((a, b) => a.seatIndex - b.seatIndex),
    [gameState.players]
  );

  const cornerPlayers = useMemo(() => {
    const tl = orderedPlayers.find((p) => p.startCorner.x === 0 && p.startCorner.y === 0) ?? null;
    const tr = orderedPlayers.find((p) => p.startCorner.x === 8 && p.startCorner.y === 0) ?? null;
    const bl = orderedPlayers.find((p) => p.startCorner.x === 0 && p.startCorner.y === 8) ?? null;
    const br = orderedPlayers.find((p) => p.startCorner.x === 8 && p.startCorner.y === 8) ?? null;
    return { tl, tr, bl, br };
  }, [orderedPlayers]);

  const activeLogs = logEntries ?? internalLogs;
  const activeChat = chatMessages ?? internalChat;

  const handleSendChat = (text: string) => {
    if (onSendChat) {
      onSendChat(text);
      return;
    }
    setInternalChat((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}-${prev.length}`,
        senderId: viewer?.id,
        senderName: viewer?.name ?? 'Player',
        seatIndex: viewer?.seatIndex,
        text,
        timestamp: Date.now(),
      },
    ]);
  };

  return (
    <div
      className="vitrace-match-shell"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        width: "100%",
        maxWidth: "1400px",
        margin: "0 auto",
        padding: "8px 12px",
        minHeight: "100dvh",
      }}
    >
      <style>{`
        .vitrace-hud-layout {
          display: flex;
          flex-direction: column;
          gap: 10px;
          flex: 1;
          min-height: 0;
        }
        .vitrace-left-col,
        .vitrace-right-col {
          display: contents;
        }
        .vitrace-desktop-card {
          display: none;
        }
        .vitrace-center-col {
          order: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          width: 100%;
          min-width: 0;
        }
        .vitrace-action-control-box {
          order: 2;
        }
        .vitrace-mobile-players {
          order: 3;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 6px;
          width: 100%;
        }
        .vitrace-chatlog-wrap {
          order: 4;
          display: flex;
          flex-direction: column;
          min-height: 0;
        }
        .vitrace-board-stage {
          position: relative;
          display: flex;
          justify-content: center;
          width: 100%;
          max-width: var(--vitrace-board-size);
        }
        @media (min-width: 1024px) {
          .vitrace-match-shell {
            height: 100dvh;
            max-height: 100dvh;
            overflow: hidden;
          }
          .vitrace-hud-layout {
            display: grid;
            grid-template-columns: minmax(230px, 275px) minmax(0, auto) minmax(250px, 300px);
            justify-content: center;
            align-items: stretch;
            gap: 14px;
            height: 100%;
            min-height: 0;
            overflow: hidden;
          }
          .vitrace-mobile-players {
            display: none;
          }
          .vitrace-desktop-card {
            display: block;
          }
          .vitrace-left-col {
            order: unset;
            grid-column: 1;
            display: grid;
            grid-template-rows: auto 1fr auto;
            gap: 10px;
            min-width: 0;
            height: 100%;
            min-height: 0;
            overflow: hidden;
          }
          .vitrace-center-col {
            order: unset;
            grid-column: 2;
            justify-content: center;
            height: 100%;
            min-height: 0;
          }
          .vitrace-right-col {
            order: unset;
            grid-column: 3;
            display: grid;
            grid-template-rows: auto minmax(0, 1fr) auto;
            gap: 10px;
            min-width: 0;
            height: 100%;
            min-height: 0;
            overflow: hidden;
          }
          .vitrace-action-control-box {
            order: unset;
            align-self: center;
            width: 100%;
          }
          .vitrace-chatlog-wrap {
            order: unset;
            height: 100%;
            min-height: 0;
            overflow: hidden;
          }
        }
      `}</style>

      <div className="vitrace-hud-layout">
        {/* LEFT COLUMN: Top-Left (0,0), Action Control Box (middle), Bottom-Left (0,8) */}
        <aside className="vitrace-left-col">
          <div className="vitrace-desktop-card">
            {cornerPlayers.tl ? (
              <CornerPlayerCard
                player={cornerPlayers.tl}
                allPlayers={gameState.players}
                edges={gameState.edges}
                isViewer={cornerPlayers.tl.id === viewerId}
                isLocked={lockedPlayerIds.has(cornerPlayers.tl.id)}
                cornerPosition="top-left"
                revealedPenIds={revealedPensByPlayer?.[cornerPlayers.tl.id]}
                highlightLegendaryDrawn={highlightedLegendaryPlayerIds?.has(cornerPlayers.tl.id)}
              />
            ) : (
              <div aria-hidden="true" />
            )}
          </div>

          <div className="vitrace-action-control-box">
            {viewer && !isFinished && !isTugOfWar && (
              <div
                className="cozy-card cozy-surface-soft"
                style={{
                  padding: "10px",
                  backgroundColor: "var(--card)",
                  border: "var(--stroke-card) solid var(--line)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button
                    type="button"
                    className="cozy-btn cozy-btn--secondary"
                    style={{ minHeight: "44px", fontWeight: 800 }}
                    disabled={isAnimating || secondsLeft <= 0}
                    onClick={() => {
                      soundEngine.play("click");
                      if (isLocked) {
                        onUnlockChoice();
                      }
                      onCancelSelection();
                      onRechoose?.();
                      setForceChoiceModal(true);
                    }}
                  >
                    {dict.match.rechooseBtn}
                  </button>

                  <button
                    type="button"
                    className={`cozy-btn ${canConfirm && !isLocked ? "cozy-btn--primary" : ""}`}
                    style={{
                      minHeight: "44px",
                      fontWeight: 800,
                      backgroundColor: isLocked
                        ? "var(--matcha-soft)"
                        : canConfirm
                        ? undefined
                        : "var(--band)",
                      color: canConfirm || isLocked ? "var(--ink)" : "var(--ink-2)",
                      borderColor: isLocked
                        ? "var(--matcha)"
                        : canConfirm
                        ? undefined
                        : "var(--line-soft)",
                    }}
                    disabled={isAnimating || isLocked || !canConfirm}
                    onClick={() => {
                      onConfirm();
                    }}
                  >
                    {lockButtonLabel}
                  </button>
                </div>

                <div
                  className="text-caption"
                  style={{
                    color: "var(--ink-2)",
                    fontWeight: 700,
                    textAlign: "center",
                    padding: "4px 6px",
                    borderRadius: "8px",
                    backgroundColor: "var(--band)",
                  }}
                >
                  {instructionText}
                </div>
              </div>
            )}
          </div>

          <div className="vitrace-desktop-card">
            {cornerPlayers.bl ? (
              <CornerPlayerCard
                player={cornerPlayers.bl}
                allPlayers={gameState.players}
                edges={gameState.edges}
                isViewer={cornerPlayers.bl.id === viewerId}
                isLocked={lockedPlayerIds.has(cornerPlayers.bl.id)}
                cornerPosition="bottom-left"
                revealedPenIds={revealedPensByPlayer?.[cornerPlayers.bl.id]}
                highlightLegendaryDrawn={highlightedLegendaryPlayerIds?.has(cornerPlayers.bl.id)}
              />
            ) : (
              <div aria-hidden="true" />
            )}
          </div>
        </aside>

        {/* CENTER COLUMN: 60s Timer Bar (top) + Centered 9x9 Map + ActionChoiceModal */}
        <main className="vitrace-center-col">
          <div style={{ width: "100%", maxWidth: "var(--vitrace-board-size)" }}>
            <MatchTopBar
              turn={gameState.turn}
              secondsLeft={secondsLeft}
              maxSeconds={maxSeconds}
              isRookieTimer={isRookieTimer}
              isAnimating={isAnimating}
              isFinished={isFinished}
              isTugOfWar={isTugOfWar}
              menuOpen={menuOpen}
              onMenuOpenChange={setMenuOpen}
              onModalChange={setTopBarModalOpen}
              onLeaveConfirm={onLeaveConfirm}
            />
          </div>

          <div className="vitrace-board-stage">
            {children}
            {viewer && (
              <ActionChoiceModal
                open={showChoiceModal}
                canMove={canMove}
                currentPenId={viewer.currentPen}
                onChooseMove={() => {
                  setForceChoiceModal(false);
                  onSelectMode("move");
                }}
                onChooseDraw={() => {
                  setForceChoiceModal(false);
                  onSelectMode("draw");
                }}
              />
            )}
          </div>
        </main>

        {/* Mobile / Tablet Player Cards */}
        <div className="vitrace-mobile-players">
          {orderedPlayers.map((p, idx) => {
            const corner: CornerPosition =
              idx === 0
                ? "top-left"
                : idx === 1
                ? "top-right"
                : idx === 2
                ? "bottom-left"
                : "bottom-right";
            return (
              <CornerPlayerCard
                key={p.id}
                player={p}
                allPlayers={gameState.players}
                edges={gameState.edges}
                isViewer={p.id === viewerId}
                isLocked={lockedPlayerIds.has(p.id)}
                cornerPosition={corner}
                revealedPenIds={revealedPensByPlayer?.[p.id]}
                highlightLegendaryDrawn={highlightedLegendaryPlayerIds?.has(p.id)}
              />
            );
          })}
        </div>

        {/* RIGHT COLUMN: Top-Right (8,0), Chat & Match Log (middle), Bottom-Right (8,8) */}
        <aside className="vitrace-right-col">
          <div className="vitrace-desktop-card">
            {cornerPlayers.tr ? (
              <CornerPlayerCard
                player={cornerPlayers.tr}
                allPlayers={gameState.players}
                edges={gameState.edges}
                isViewer={cornerPlayers.tr.id === viewerId}
                isLocked={lockedPlayerIds.has(cornerPlayers.tr.id)}
                cornerPosition="top-right"
                revealedPenIds={revealedPensByPlayer?.[cornerPlayers.tr.id]}
                highlightLegendaryDrawn={highlightedLegendaryPlayerIds?.has(cornerPlayers.tr.id)}
              />
            ) : (
              <div aria-hidden="true" />
            )}
          </div>

          <div className="vitrace-chatlog-wrap">
            <ChatLogPanel
              logs={activeLogs}
              chatMessages={activeChat}
              onSendChat={handleSendChat}
              onHoverLogCoords={onHoverLogCoords}
              disabled={isFinished}
            />
          </div>

          <div className="vitrace-desktop-card">
            {cornerPlayers.br ? (
              <CornerPlayerCard
                player={cornerPlayers.br}
                allPlayers={gameState.players}
                edges={gameState.edges}
                isViewer={cornerPlayers.br.id === viewerId}
                isLocked={lockedPlayerIds.has(cornerPlayers.br.id)}
                cornerPosition="bottom-right"
                revealedPenIds={revealedPensByPlayer?.[cornerPlayers.br.id]}
                highlightLegendaryDrawn={highlightedLegendaryPlayerIds?.has(cornerPlayers.br.id)}
              />
            ) : (
              <div aria-hidden="true" />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
