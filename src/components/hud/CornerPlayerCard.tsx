import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PENS, type PenId, type PenRarity } from '../../config/pens';
import { CENTER, bfsDistance, getEliminatedPlayerCells, manhattan } from '../../engine/pathfinding';
import type { EdgeMark, PlayerState } from '../../engine/types';
import { soundEngine } from '../../audio/soundEngine';
import { PlayerShapeBadge, getSeatColor } from '../board/GameBoard';
import { CloseIconButton, PenIcon, PenMetaBadges } from '../common/PenVisuals';
import { RaritySparkles } from '../common/RaritySparkles';
import { useTheme } from '../layout/ThemeContext';

export type CornerPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface CornerPlayerCardProps {
  player: PlayerState;
  allPlayers: PlayerState[];
  edges: EdgeMark[];
  isViewer: boolean;
  isLocked: boolean;
  cornerPosition: CornerPosition;
  revealedPenIds?: PenId[];
  highlightLegendaryDrawn?: boolean;
}

const getRarityBadgeClass = (rarity: PenRarity): string => {
  if (rarity === 'legendary') return 'cozy-badge--legendary';
  if (rarity === 'epic') return 'cozy-badge--epic';
  if (rarity === 'rare') return 'cozy-badge--rare';
  return 'cozy-badge--common';
};

export const CornerPlayerCard: React.FC<CornerPlayerCardProps> = ({
  player,
  allPlayers,
  edges,
  isViewer,
  isLocked,
  cornerPosition,
  revealedPenIds,
  highlightLegendaryDrawn = false,
}) => {
  const { dict, language } = useTheme();
  const [tooltip, setTooltip] = useState<{
    penId: PenId;
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const [deckOpen, setDeckOpen] = useState(false);

  const showPenTooltip = (penId: PenId, targetEl: HTMLElement) => {
    const rect = targetEl.getBoundingClientRect();
    const tooltipWidth = 250;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    const preferRight = cornerPosition === 'top-right' || cornerPosition === 'bottom-right';
    const rawLeft = preferRight ? rect.right - tooltipWidth : rect.left;
    const left = Math.max(12, Math.min(vw - tooltipWidth - 12, rawLeft));

    const preferAbove =
      cornerPosition === 'bottom-left' ||
      cornerPosition === 'bottom-right' ||
      rect.bottom + 150 > vh;

    if (preferAbove) {
      setTooltip({ penId, left, bottom: Math.max(12, vh - rect.top + 6) });
    } else {
      setTooltip({ penId, left, top: Math.max(12, rect.bottom + 6) });
    }
  };

  const hidePenTooltip = (penId: PenId) => {
    setTooltip((prev) => (prev && prev.penId === penId ? null : prev));
  };

  const seatColor = getSeatColor(player.seatIndex);
  const elimCells = getEliminatedPlayerCells(allPlayers);
  const rawBfs = bfsDistance(player.pos, CENTER, edges, {
    ignoreWalls: player.phaseTurns > 0 && !player.phaseJustApplied,
    blockedCells: elimCells,
  });
  const dist = Number.isFinite(rawBfs) ? rawBfs : manhattan(player.pos, CENTER);
  const distTooltip = dict.match.distanceToCenter.replace('{n}', String(dist));

  const currentPenT = dict.pens[player.currentPen];
  const currentPenDef = PENS[player.currentPen];

  const activeTooltipPen = tooltip ? PENS[tooltip.penId] : null;
  const activeTooltipT = tooltip ? dict.pens[tooltip.penId] : null;

  const revealedSet = useMemo(() => {
    const base = revealedPenIds && revealedPenIds.length > 0 ? revealedPenIds : [player.currentPen];
    return new Set<PenId>([...base, player.currentPen]);
  }, [revealedPenIds, player.currentPen]);

  const rarityCounts = useMemo(() => {
    const counts: Record<PenRarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (const pid of player.deck) {
      const def = PENS[pid];
      if (def) counts[def.rarity]++;
    }
    return counts;
  }, [player.deck]);

  const revealedCount = useMemo(() => {
    if (isViewer) return player.deck.length;
    return player.deck.filter((pid) => revealedSet.has(pid)).length;
  }, [isViewer, player.deck, revealedSet]);

  return (
    <>
      <div
        className={`cozy-card vitrace-corner-card${highlightLegendaryDrawn ? ' cozy-legendary-rainbow match-corner-legendary-alert' : ''}`}
        style={{
          position: 'relative',
          padding: '8px 10px',
          backgroundColor: isViewer ? 'var(--threshold)' : 'var(--card)',
          border: `2.5px solid ${isViewer ? 'var(--line)' : 'var(--line-soft)'}`,
          borderLeft: `5px solid ${seatColor.main}`,
          opacity: player.eliminated ? 0.58 : 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          minWidth: 0,
          ...(highlightLegendaryDrawn
            ? ({ '--cozy-rainbow-bg': isViewer ? 'var(--threshold)' : 'var(--card)' } as React.CSSProperties)
            : {}),
        }}
      >
        {/* Top Row: Shape, Name, Lock, Distance */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            <PlayerShapeBadge seatIndex={player.seatIndex} size={15} />
            <span
              className="text-ui"
              style={{
                fontWeight: 800,
                fontSize: '13px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {player.name}
            </span>
            {isViewer && (
              <span className="cozy-badge cozy-badge--honey" style={{ fontSize: '10px', padding: '1px 5px' }}>
                {dict.match.youBadge}
              </span>
            )}
            {player.isBot && (
              <span className="cozy-badge cozy-badge--common" style={{ fontSize: '10px', padding: '1px 5px' }}>
                {dict.lobby.botTag}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            {isLocked && !player.eliminated && (
              <span
                className="cozy-badge cozy-badge--matcha"
                style={{ fontSize: '10px', padding: '1px 6px' }}
                title={dict.match.lockedAction}
              >
                ✓
              </span>
            )}
            <span
              className="cozy-tag-info tabular-nums"
              title={distTooltip}
              aria-label={distTooltip}
              style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px' }}
            >
              {language === 'vi' ? `Cách Tâm: ${dist}` : `Dist: ${dist}`}
            </span>
          </div>
        </div>

        {/* Status Chips (if any) */}
        {(player.eliminated ||
          player.gluedTurns > 0 ||
          player.sealedTurns > 0 ||
          player.immuneTurns > 0 ||
          player.phaseTurns > 0 ||
          (player.silencedTurns ?? 0) > 0 ||
          (player.stunnedTurns ?? 0) > 0 ||
          (player.drawOnlyTurns ?? 0) > 0 ||
          (player.swiftMoveTurns ?? 0) > 0 ||
          (player.bonusMoveTurns ?? 0) > 0) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {player.eliminated && (
              <span className="cozy-badge cozy-badge--coral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                {dict.match.statusAfk}
              </span>
            )}
            {player.gluedTurns > 0 && (
              <span className="cozy-badge cozy-badge--peach" style={{ fontSize: '10px', padding: '1px 6px' }}>
                {dict.match.statusGlued} ({player.gluedTurns})
              </span>
            )}
            {player.sealedTurns > 0 && (
              <span className="cozy-badge cozy-badge--coral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                {dict.match.statusSealed} ({player.sealedTurns})
              </span>
            )}
            {player.immuneTurns > 0 && (
              <span className="cozy-badge cozy-badge--sky" style={{ fontSize: '10px', padding: '1px 6px' }}>
                {dict.match.statusTracing} ({player.immuneTurns})
              </span>
            )}
            {player.phaseTurns > 0 && (
              <span className="cozy-badge cozy-badge--legendary" style={{ fontSize: '10px', padding: '1px 6px' }}>
                {dict.match.statusGhost} ({player.phaseTurns})
              </span>
            )}
            {(player.silencedTurns ?? 0) > 0 && (
              <span className="cozy-badge cozy-badge--coral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                Nghẽn ({player.silencedTurns})
              </span>
            )}
            {(player.stunnedTurns ?? 0) > 0 && (
              <span className="cozy-badge cozy-badge--coral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                Choáng ({player.stunnedTurns})
              </span>
            )}
            {(player.drawOnlyTurns ?? 0) > 0 && (
              <span className="cozy-badge cozy-badge--peach" style={{ fontSize: '10px', padding: '1px 6px' }}>
                Neo ({player.drawOnlyTurns})
              </span>
            )}
            {(player.swiftMoveTurns ?? 0) > 0 && (
              <span className="cozy-badge cozy-badge--sky" style={{ fontSize: '10px', padding: '1px 6px' }}>
                +1 Ô ({player.swiftMoveTurns})
              </span>
            )}
            {(player.bonusMoveTurns ?? 0) > 0 && (
              <span className="cozy-badge cozy-badge--sky" style={{ fontSize: '10px', padding: '1px 6px' }}>
                +1 Bước ({player.bonusMoveTurns})
              </span>
            )}
          </div>
        )}

        {/* Compact Row: Held Pen Chip + Compact View Deck Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div
            role="group"
            tabIndex={0}
            data-testid={`held-pen-${player.id}`}
            aria-label={`${dict.match.penHeldLabel}: ${currentPenT.name}`}
            className={`cozy-tier-card--${currentPenDef.rarity}${currentPenDef.rarity === 'legendary' ? ' cozy-legendary-rainbow' : ''}`}
            onMouseEnter={(e) => showPenTooltip(player.currentPen, e.currentTarget)}
            onMouseLeave={() => hidePenTooltip(player.currentPen)}
            onFocus={(e) => showPenTooltip(player.currentPen, e.currentTarget)}
            onBlur={() => hidePenTooltip(player.currentPen)}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: '44px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
              padding: '4px 8px',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'var(--band)',
              cursor: 'help',
              ...(currentPenDef.rarity === 'legendary' || currentPenDef.rarity === 'epic'
                ? ({ '--cozy-rainbow-bg': 'var(--band)' } as React.CSSProperties)
                : {}),
            }}
          >
            <RaritySparkles rarity={currentPenDef.rarity} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <PenIcon penId={player.currentPen} size={18} />
              <span
                className="text-caption"
                style={{
                  fontWeight: 800,
                  color: 'var(--ink)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentPenT.name}
              </span>
            </div>
            <span
              className={`cozy-badge ${getRarityBadgeClass(currentPenDef.rarity)}`}
              style={{ fontSize: '10px', padding: '1px 6px', flexShrink: 0 }}
            >
              {dict.rarities[currentPenDef.rarity]}
            </span>
          </div>

          <button
            type="button"
            className="cozy-btn cozy-btn--secondary cozy-fixed-pill"
            title={dict.match.viewDeckBtn}
            aria-label={`${dict.match.viewDeckBtn} (${player.deck.length})`}
            style={{
              minHeight: '44px',
              minWidth: '44px',
              padding: '0 8px',
              gap: '4px',
              fontSize: '12px',
              fontWeight: 800,
            }}
            onClick={() => {
              soundEngine.play('click');
              setDeckOpen(true);
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <path d="M9 4v16M13 9h4M13 13h4" />
            </svg>
            <span className="tabular-nums">{player.deck.length}</span>
          </button>
        </div>

      </div>

      {/* Hover / Focus Pen Description Tooltip (Portal + Fixed to bypass overflow:hidden) */}
      {tooltip &&
        activeTooltipPen &&
        activeTooltipT &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            className="cozy-card"
            style={{
              position: 'fixed',
              zIndex: 1300,
              width: '250px',
              left: `${tooltip.left}px`,
              ...(tooltip.top !== undefined ? { top: `${tooltip.top}px` } : {}),
              ...(tooltip.bottom !== undefined ? { bottom: `${tooltip.bottom}px` } : {}),
              padding: '10px 12px',
              backgroundColor: 'var(--card)',
              border: '2px solid var(--line)',
              borderRadius: 'var(--radius-tile)',
              boxShadow: '0 3px 0 var(--line-soft)',
              pointerEvents: 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <PenIcon penId={tooltip.penId} size={18} />
                <span className="text-ui" style={{ fontWeight: 800, fontSize: '13px' }}>
                  {activeTooltipT.name}
                </span>
              </div>
              <span className={`cozy-badge ${getRarityBadgeClass(activeTooltipPen.rarity)}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                {dict.rarities[activeTooltipPen.rarity]}
              </span>
            </div>
            <div style={{ marginBottom: '6px' }}>
              <PenMetaBadges penId={tooltip.penId} lang={language} compact />
            </div>
            <p className="text-caption" style={{ margin: 0, color: 'var(--ink-2)', lineHeight: 1.35 }}>
              {activeTooltipT.effect}
            </p>
          </div>,
          document.body
        )}

      {/* Deck Modal (Fixed Overlay, never expands card or page height) */}
      {deckOpen && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={dict.match.deckModalTitle.replace('{name}', player.name)}
          style={{ zIndex: 1120 }}
          onClick={() => setDeckOpen(false)}
        >
          <div
            className="cozy-modal"
            style={{
              maxWidth: '520px',
              width: '92vw',
              maxHeight: '82dvh',
              backgroundColor: 'var(--card)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cozy-card-band" style={{ flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <PlayerShapeBadge seatIndex={player.seatIndex} size={18} />
                <h3 className="text-title" style={{ margin: 0, fontSize: '16px' }}>
                  {dict.match.deckModalTitle.replace('{name}', player.name)}
                </h3>
              </div>
              <CloseIconButton onClick={() => setDeckOpen(false)} label={dict.app.close} />
            </div>

            <div
              className="cozy-card-body"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                overflowY: 'auto',
                minHeight: 0,
              }}
            >
              {/* Rarity Summary (shown for opponents as fog-of-war intel, and helpful for self too) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="cozy-badge cozy-badge--common" style={{ fontSize: '11.5px' }}>
                    {dict.rarities.common}: {rarityCounts.common}
                  </span>
                  <span className="cozy-badge cozy-badge--rare" style={{ fontSize: '11.5px' }}>
                    {dict.rarities.rare}: {rarityCounts.rare}
                  </span>
                  <span className="cozy-badge cozy-badge--epic" style={{ fontSize: '11.5px' }}>
                    {dict.rarities.epic}: {rarityCounts.epic}
                  </span>
                  <span className="cozy-badge cozy-badge--legendary" style={{ fontSize: '11.5px' }}>
                    {dict.rarities.legendary}: {rarityCounts.legendary}
                  </span>
                </div>
                {!isViewer && (
                  <span className="cozy-tag-info tabular-nums" style={{ fontSize: '11.5px', fontWeight: 700 }}>
                    {dict.match.revealedCountLabel
                      .replace('{n}', String(revealedCount))
                      .replace('{total}', String(player.deck.length))}
                  </span>
                )}
              </div>

              {/* 12-Pen Deck Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: '8px',
                }}
              >
                {player.deck.map((pid, idx) => {
                  const isRevealed = isViewer || revealedSet.has(pid);
                  if (!isRevealed) {
                    return (
                      <div
                        key={`hidden-${idx}`}
                        aria-label={dict.match.unknownPenLabel}
                        style={{
                          padding: '10px',
                          borderRadius: 'var(--radius-tile)',
                          backgroundColor: 'var(--band)',
                          border: '1.5px dashed var(--line-soft)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '4px',
                          minHeight: '76px',
                          color: 'var(--ink-3)',
                        }}
                      >
                        <span style={{ fontSize: '20px', fontWeight: 900, lineHeight: 1 }}>?</span>
                        <span className="text-caption" style={{ fontWeight: 700 }}>
                          {dict.match.unknownPenLabel}
                        </span>
                      </div>
                    );
                  }

                  const def = PENS[pid];
                  const pT = dict.pens[pid];
                  const isCurrent = pid === player.currentPen;
                  const isLegendary = def.rarity === 'legendary';
                  const cardBg = isCurrent ? 'var(--threshold)' : 'var(--input)';
                  return (
                    <div
                      key={`${pid}-${idx}`}
                      title={pT.effect}
                      className={`cozy-tier-card--${def.rarity}${isLegendary ? ' cozy-legendary-rainbow' : ''}`}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-tile)',
                        backgroundColor: cardBg,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        ...(isLegendary || def.rarity === 'epic'
                          ? ({ '--cozy-rainbow-bg': cardBg } as React.CSSProperties)
                          : {}),
                      }}
                    >
                      <RaritySparkles rarity={def.rarity} />
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
                          <PenIcon penId={pid} size={16} />
                          <span
                            className="text-caption"
                            style={{
                              fontWeight: 800,
                              color: 'var(--ink)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {pT.name}
                          </span>
                        </div>
                        <span
                          className={`cozy-badge ${getRarityBadgeClass(def.rarity)}`}
                          style={{ fontSize: '9.5px', padding: '1px 5px', flexShrink: 0 }}
                        >
                          {dict.rarities[def.rarity]}
                        </span>
                      </div>
                      <PenMetaBadges penId={pid} lang={language} compact />
                      <p
                        className="text-caption"
                        style={{
                          margin: 0,
                          fontSize: '11px',
                          color: 'var(--ink-2)',
                          lineHeight: 1.3,
                        }}
                      >
                        {pT.effect}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
