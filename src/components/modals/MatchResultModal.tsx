import React, { useMemo, useState } from 'react';
import type { PenId } from '../../config/pens';
import { CENTER, bfsDistance, getEliminatedPlayerCells, manhattan } from '../../engine/pathfinding';
import type { GameState, PlayerId } from '../../engine/types';
import type { MatchRewardResult } from '../../services/profileService';
import { useTheme } from '../layout/ThemeContext';
import { PlayerShapeBadge } from '../board/GameBoard';
import { PenIcon, ViTraceMascot } from '../common/PenVisuals';
import { soundEngine } from '../../audio/soundEngine';
import { telemetryService } from '../../services/telemetryService';

export interface MatchResultModalProps {
  gameState: GameState;
  localPlayerId: PlayerId;
  matchMode?: string;
  localForfeited?: boolean;
  rewardResult: MatchRewardResult | null;
  mostUsedPen?: PenId | null;
  canPlayAgain: boolean;
  onPlayAgain: () => void;
  onBackToHome: () => void;
  onGoToRoll?: () => void;
}

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  gameState,
  localPlayerId,
  matchMode: _matchMode = 'bot',
  localForfeited = false,
  rewardResult,
  mostUsedPen,
  canPlayAgain,
  onPlayAgain,
  onBackToHome,
  onGoToRoll,
}) => {
  const { dict, profile } = useTheme();
  const [reviewingBoard, setReviewingBoard] = useState(false);

  const localPlayer = gameState.players.find((p) => p.id === localPlayerId);
  const isForfeited = Boolean(
    localForfeited ||
      localPlayer?.eliminated ||
      (localPlayer as { forfeited?: boolean } | undefined)?.forfeited
  );
  const didWin = !isForfeited && gameState.winnerId === localPlayerId;
  const titleText = isForfeited
    ? dict.match.youLeftMatch
    : didWin
    ? dict.match.resultVictory
    : gameState.winnerId
    ? dict.match.resultDefeat
    : dict.match.resultDraw;

  const inkEarned = isForfeited ? 0 : (rewardResult?.inkEarned ?? 0);
  const hasBots = Boolean(
    (gameState as GameState & { hasBots?: boolean }).hasBots ??
      gameState.players.some((p) => p.isBot)
  );

  const standings = useMemo(() => {
    const elimCells = getEliminatedPlayerCells(gameState.players);
    return [...gameState.players]
      .map((p) => {
        const isPlayerForfeited = Boolean(
          p.eliminated ||
            (p as { forfeited?: boolean }).forfeited ||
            (localForfeited && p.id === localPlayerId)
        );
        const bfs = bfsDistance(p.pos, CENTER, gameState.edges, {
          ignoreWalls: p.phaseTurns > 0 && !p.phaseJustApplied,
          blockedCells: elimCells,
        });
        const dist = Number.isFinite(bfs) ? bfs : manhattan(p.pos, CENTER);
        return { player: p, dist, isPlayerForfeited };
      })
      .sort((a, b) => {
        if (a.isPlayerForfeited !== b.isPlayerForfeited) return a.isPlayerForfeited ? 1 : -1;
        if (a.player.id === gameState.winnerId) return -1;
        if (b.player.id === gameState.winnerId) return 1;
        return a.dist - b.dist;
      });
  }, [gameState, localForfeited, localPlayerId]);

  if (reviewingBoard) {
    return (
      <div
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 120,
        }}
      >
        <button
          type="button"
          className="cozy-btn cozy-btn--primary cozy-btn--lg"
          style={{ minHeight: '44px' }}
          onClick={() => {
            soundEngine.play('click');
            setReviewingBoard(false);
          }}
        >
          {dict.match.backToResult}
        </button>
      </div>
    );
  }

  return (
    <div className="cozy-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="match-result-title">
      <div className="cozy-modal" style={{ maxWidth: '520px' }}>
        <div
          className="cozy-card-band"
          style={{
            backgroundColor: didWin ? 'var(--threshold)' : isForfeited ? 'var(--coral-soft)' : 'var(--band)',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '6px',
            padding: '16px 20px',
          }}
        >
          <h2 id="match-result-title" className="text-display" style={{ fontSize: '24px', margin: 0 }}>
            {titleText}
          </h2>
          <span className="cozy-badge cozy-badge--honey tabular-nums">
            {dict.match.turnLabel} {gameState.turn}/20
          </span>
        </div>

        <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div
              style={{
                position: 'relative',
                width: '152px',
                height: '132px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg
                width="152"
                height="132"
                viewBox="0 0 152 132"
                fill="none"
                aria-hidden="true"
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
              >
                {didWin ? (
                  <>
                    {/* Static monoline victory rays & sparkles */}
                    <line x1="76" y1="4" x2="76" y2="16" stroke="var(--honey-line)" strokeWidth="2.4" strokeLinecap="round" />
                    <line x1="26" y1="22" x2="36" y2="30" stroke="var(--honey-line)" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="126" y1="22" x2="116" y2="30" stroke="var(--honey-line)" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="10" y1="62" x2="22" y2="62" stroke="var(--honey-line)" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="142" y1="62" x2="130" y2="62" stroke="var(--honey-line)" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="24" y1="104" x2="34" y2="96" stroke="var(--honey-line)" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="128" y1="104" x2="118" y2="96" stroke="var(--honey-line)" strokeWidth="2.2" strokeLinecap="round" />
                    {/* 4-point monoline sparkle stars */}
                    <path d="M24 42l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5z" stroke="var(--matcha)" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M128 40l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5z" stroke="var(--honey-line)" strokeWidth="1.8" strokeLinejoin="round" />
                    <circle cx="114" cy="18" r="2.5" stroke="var(--honey-line)" strokeWidth="1.8" />
                    <circle cx="38" cy="18" r="2.5" stroke="var(--matcha)" strokeWidth="1.8" />
                  </>
                ) : (
                  <>
                    {/* Static calm monoline accents for defeat/forfeit */}
                    <path d="M22 46c6-10 16-16 26-18" stroke="var(--line-soft)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
                    <path d="M130 46c-6-10-16-16-26-18" stroke="var(--line-soft)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
                    <circle cx="18" cy="68" r="2.5" stroke="var(--ink-3)" strokeWidth="1.8" />
                    <circle cx="134" cy="68" r="2.5" stroke="var(--ink-3)" strokeWidth="1.8" />
                    <line x1="24" y1="94" x2="32" y2="90" stroke="var(--line-soft)" strokeWidth="2" strokeLinecap="round" />
                    <line x1="128" y1="94" x2="120" y2="90" stroke="var(--line-soft)" strokeWidth="2" strokeLinecap="round" />
                  </>
                )}
              </svg>
              <div style={{ position: 'relative', zIndex: 1 }}>
                <ViTraceMascot mood={didWin ? 'excited' : 'encourage'} size={112} />
              </div>
            </div>
            {mostUsedPen && (
              <div className="cozy-card cozy-surface-soft" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <PenIcon penId={mostUsedPen} size={20} />
                <div>
                  <div className="text-caption">{dict.match.mostUsedPen}</div>
                  <div className="text-ui" style={{ fontWeight: 800 }}>
                    {dict.pens[mostUsedPen].name}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Full Standings Table */}
          <div className="cozy-card cozy-surface-soft" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div className="text-caption" style={{ fontWeight: 800 }}>
              {dict.match.rankingsTitle}
            </div>
            {standings.map(({ player, dist, isPlayerForfeited }, idx) => {
              const isWinner = !isPlayerForfeited && player.id === gameState.winnerId;
              const isLocal = player.id === localPlayerId;
              return (
                <div
                  key={player.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '4px 6px',
                    borderRadius: '8px',
                    backgroundColor: isWinner ? 'var(--active)' : isLocal && !isPlayerForfeited ? 'var(--threshold)' : 'transparent',
                    border: isLocal && !isPlayerForfeited ? '1.5px solid var(--honey-line)' : 'none',
                    opacity: isPlayerForfeited ? 0.78 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                    <span className="text-ui tabular-nums" style={{ fontWeight: 800, width: '18px' }}>
                      #{idx + 1}
                    </span>
                    <PlayerShapeBadge seatIndex={player.seatIndex} size={15} />
                    <span className="text-ui" style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {player.name}
                    </span>
                    {isLocal && (
                      <span className="cozy-badge cozy-badge--honey" style={{ fontSize: '11px', padding: '0 6px' }}>
                        {dict.match.youBadge}
                      </span>
                    )}
                    {isWinner && (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--honey)" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3.5 17.5L5 8l4.5 4L12 5.5 14.5 12 19 8l1.5 9.5H3.5z" />
                        <path d="M5 20h14" />
                      </svg>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className="text-caption tabular-nums">
                      {dict.match.distanceToCenter.replace('{n}', String(dist))}
                    </span>
                    {isPlayerForfeited && (
                      <span className="cozy-badge cozy-badge--coral" style={{ fontSize: '11px' }}>
                        {dict.match.matchForfeited}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ink Reward Card */}
          <div
            className="cozy-card cozy-card--threshold"
            style={{
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <span className="text-ui" style={{ fontWeight: 800 }}>
                {hasBots
                  ? dict.match.botInkShort.replace('{ink}', String(inkEarned))
                  : dict.match.pvpInkShort.replace('{ink}', String(inkEarned))}
              </span>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="var(--sky-soft)"
                stroke="var(--ink)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2.5C12 2.5 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z" />
              </svg>
            </div>
            {rewardResult?.tooShort && (
              <div className="text-caption">{dict.match.shortMatchNoInk}</div>
            )}
            {rewardResult?.capped && (
              <div className="text-caption">{dict.match.dailyCapNote}</div>
            )}
            <details>
              <summary className="text-caption" style={{ cursor: 'pointer', fontWeight: 700 }}>
                {dict.match.howInkCalculated}
              </summary>
              <div className="text-caption" style={{ marginTop: '4px' }}>
                {dict.home.botRewardNote}
              </div>
            </details>
          </div>

          {/* Actions: Play Again is the ONLY Primary Honey button */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end', alignItems: 'center' }}>
            <button
              type="button"
              className="cozy-btn cozy-btn--secondary"
              style={{ minHeight: '44px' }}
              onClick={() => {
                soundEngine.play('click');
                telemetryService.logPostMatchCta({
                  cta: 'review_board',
                  won: didWin,
                  winReason: gameState.winReason ?? (isForfeited ? 'forfeit' : 'unknown'),
                  hasBots,
                });
                setReviewingBoard(true);
              }}
            >
              {dict.match.reviewBoard}
            </button>
            <button
              type="button"
              className="cozy-btn cozy-btn--secondary"
              style={{ minHeight: '44px' }}
              onClick={() => {
                soundEngine.play('click');
                telemetryService.logPostMatchCta({
                  cta: 'home',
                  won: didWin,
                  winReason: gameState.winReason ?? (isForfeited ? 'forfeit' : 'unknown'),
                  hasBots,
                });
                onBackToHome();
              }}
            >
              {dict.match.backToHome}
            </button>
            {profile.ink >= 100 && onGoToRoll && (
              <button
                type="button"
                className="cozy-btn cozy-btn--secondary"
                style={{ minHeight: '44px' }}
                onClick={() => {
                  soundEngine.play('click');
                  telemetryService.logPostMatchCta({
                    cta: 'roll',
                    won: didWin,
                    winReason: gameState.winReason ?? (isForfeited ? 'forfeit' : 'unknown'),
                    hasBots,
                  });
                  onGoToRoll();
                }}
              >
                {dict.nav.roll}
              </button>
            )}
            {canPlayAgain && (
              <button
                type="button"
                className="cozy-btn cozy-btn--primary"
                style={{ minHeight: '44px', flex: '1 1 130px' }}
                onClick={() => {
                  soundEngine.play('click');
                  telemetryService.logPostMatchCta({
                    cta: 'play_again',
                    won: didWin,
                    winReason: gameState.winReason ?? (isForfeited ? 'forfeit' : 'unknown'),
                    hasBots,
                  });
                  onPlayAgain();
                }}
              >
                {dict.match.playAgain}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
