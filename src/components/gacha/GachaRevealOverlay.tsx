import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PENS, type PenId } from '../../config/pens';
import { formatInk, type RarityKey } from '../../config/i18n';
import type { RollResult } from '../../services/profileService';
import { soundEngine } from '../../audio/soundEngine';
import { musicEngine } from '../../audio/musicEngine';
import { useTheme } from '../layout/ThemeContext';
import { CloseIconButton, PenIcon, PenMetaBadges, RarityShapeIcon } from '../common/PenVisuals';
import { RaritySparkles } from '../common/RaritySparkles';
import { GachaCinematicCanvas } from './GachaCinematicCanvas';

export interface GachaRevealOverlayProps {
  open: boolean;
  singleResult: RollResult | null;
  batchResults: RollResult[] | null;
  canRollOne: boolean;
  canRollTen: boolean;
  rollOneCost: number;
  rollTenCost: number;
  skipAnimations?: boolean;
  onClose: () => void;
  onRollOneAgain: () => void;
  onRollTenAgain: () => void;
}

const RARITY_RANK: Record<RarityKey, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
};

const CONFETTI_PALETTE: Record<RarityKey, string[]> = {
  common: [],
  rare: ['var(--sky)', 'var(--sky-soft)', 'var(--honey)'],
  epic: ['var(--epic)', 'var(--honey)', 'var(--peach)', 'var(--epic-soft)'],
  legendary: ['var(--coral)', 'var(--honey)', 'var(--matcha)', 'var(--sky)', 'var(--lav)', 'var(--peach)'],
};

const CONFETTI_COUNTS: Record<RarityKey, number> = {
  common: 0,
  rare: 16,
  epic: 32,
  legendary: 56,
};

function buildConfetti(rarity: RarityKey) {
  const count = CONFETTI_COUNTS[rarity];
  if (count === 0) return [];
  const palette = CONFETTI_PALETTE[rarity];
  const minR = rarity === 'legendary' ? 120 : rarity === 'epic' ? 95 : 78;
  const maxR = rarity === 'legendary' ? 280 : rarity === 'epic' ? 215 : 165;
  return Array.from({ length: count }, (_, idx) => {
    const angle = (idx / count) * Math.PI * 2 + ((idx % 3) - 1) * 0.11;
    const radius = minR + ((idx * 37) % (maxR - minR));
    const cx = `${Math.round(Math.cos(angle) * radius)}px`;
    const cy = `${Math.round(Math.sin(angle) * radius)}px`;
    const crot = `${(idx % 2 === 0 ? 1 : -1) * (160 + (idx % 5) * 45)}deg`;
    const cdelay = `${(idx % 6) * 28}ms`;
    const color = palette[idx % palette.length];
    const isStar = idx % 3 === 0;
    return { cx, cy, crot, cdelay, color, isStar };
  });
}

const SunburstSvg: React.FC<{ rarity: RarityKey }> = ({ rarity }) => {
  if (rarity === 'common') return null;
  const rays = rarity === 'legendary' ? 16 : rarity === 'epic' ? 12 : 8;
  const colors =
    rarity === 'legendary'
      ? ['var(--honey)', 'var(--coral)', 'var(--sky)', 'var(--lav)', 'var(--matcha)']
      : rarity === 'epic'
        ? ['var(--honey)', 'var(--epic)']
        : ['var(--sky)', 'var(--sky-soft)'];

  return (
    <svg className="gacha-sunburst-svg" viewBox="0 0 200 200" aria-hidden="true">
      {Array.from({ length: rays }, (_, i) => {
        const angle = (i / rays) * 360;
        const fill = colors[i % colors.length];
        return (
          <polygon
            key={i}
            points="100,100 91,6 109,6"
            fill={fill}
            fillOpacity={rarity === 'legendary' ? 0.34 : rarity === 'epic' ? 0.26 : 0.2}
            transform={`rotate(${angle} 100 100)`}
          />
        );
      })}
    </svg>
  );
};

export const GachaRevealOverlay: React.FC<GachaRevealOverlayProps> = ({
  open,
  singleResult,
  batchResults,
  canRollOne,
  canRollTen,
  rollOneCost,
  rollTenCost,
  skipAnimations,
  onClose,
  onRollOneAgain,
  onRollTenAgain,
}) => {
  const { dict, language, profile } = useTheme();
  const effectiveSkip = skipAnimations ?? profile.skipAnimations;

  const isTenMode = Boolean(batchResults && batchResults.length > 1);
  const sortedBatch = useMemo(() => {
    if (!batchResults) return null;
    return [...batchResults].sort((a, b) => RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]);
  }, [batchResults]);

  const legendariesInBatch = useMemo(() => {
    if (!sortedBatch || sortedBatch.length === 0) return [];
    return sortedBatch.filter((r) => r.rarity === 'legendary');
  }, [sortedBatch]);

  const highestBatchRarity = useMemo<RarityKey>(() => {
    if (!sortedBatch || sortedBatch.length === 0) return 'common';
    return sortedBatch.reduce<RarityKey>(
      (best, item) => (RARITY_RANK[item.rarity] > RARITY_RANK[best] ? item.rarity : best),
      'common'
    );
  }, [sortedBatch]);

  const activeSingle = isTenMode ? null : singleResult;
  const cinematicRarity: RarityKey = isTenMode
    ? highestBatchRarity
    : (activeSingle?.rarity ?? 'common');

  // Stage phases:
  // Single: 'cinematic' (rare/epic/legendary meteor) -> 'reveal'; common pops directly to 'reveal'
  // Ten: 'cinematic' (highest rarity meteor) -> 'reveal' (for each legendary) -> 'ten_grid'
  const [phase, setPhase] = useState<'cinematic' | 'reveal' | 'ten_grid'>('reveal');
  const [cinematicActive, setCinematicActive] = useState<boolean>(false);
  const [cinematicRunId, setCinematicRunId] = useState<number>(0);
  const [revealedCount, setRevealedCount] = useState<number>(0);
  const [legendaryStageIdx, setLegendaryStageIdx] = useState<number>(0);
  const impactHandledRef = useRef<boolean>(false);

  useEffect(() => {
    musicEngine.setDuck('gacha', open ? 0.32 : null);
    return () => {
      musicEngine.setDuck('gacha', null);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setCinematicActive(false);
      return;
    }

    impactHandledRef.current = false;
    setLegendaryStageIdx(0);

    if (isTenMode && sortedBatch) {
      if (effectiveSkip) {
        setCinematicActive(false);
        if (legendariesInBatch.length > 0) {
          setPhase('reveal');
          soundEngine.playCaseReveal('legendary');
        } else {
          setPhase('ten_grid');
          setRevealedCount(sortedBatch.length);
          soundEngine.playBatchSummary(highestBatchRarity);
        }
        return;
      }
      setPhase('cinematic');
      setCinematicActive(true);
      setCinematicRunId((id) => id + 1);
      setRevealedCount(0);
      return;
    }

    if (activeSingle) {
      if (effectiveSkip || activeSingle.rarity === 'common') {
        setPhase('reveal');
        setCinematicActive(false);
        soundEngine.playCaseReveal(activeSingle.rarity);
        if (activeSingle.isNew) {
          soundEngine.playNewStamp();
        } else if (activeSingle.refundInk > 0) {
          soundEngine.playInkRefund();
        }
      } else {
        setPhase('cinematic');
        setCinematicActive(true);
        setCinematicRunId((id) => id + 1);
      }
    }
  }, [open, isTenMode, sortedBatch, activeSingle, effectiveSkip, legendariesInBatch.length, highestBatchRarity]);

  const handleCinematicImpact = useCallback(() => {
    if (impactHandledRef.current) return;
    impactHandledRef.current = true;

    if (isTenMode) {
      if (legendariesInBatch.length > 0) {
        setPhase('reveal');
        soundEngine.playCaseReveal('legendary');
      } else {
        setPhase('ten_grid');
        setRevealedCount(effectiveSkip && sortedBatch ? sortedBatch.length : 0);
        soundEngine.playCaseReveal(highestBatchRarity);
      }
      return;
    }

    if (activeSingle) {
      setPhase('reveal');
      soundEngine.playCaseReveal(activeSingle.rarity);
      if (activeSingle.isNew) {
        soundEngine.playNewStamp();
      } else if (activeSingle.refundInk > 0) {
        soundEngine.playInkRefund();
      }
    }
  }, [isTenMode, legendariesInBatch.length, highestBatchRarity, activeSingle, effectiveSkip, sortedBatch]);

  const handleCinematicComplete = useCallback(() => {
    setCinematicActive(false);
  }, []);

  const handleSkipCinematic = useCallback(() => {
    soundEngine.play('click');
    setCinematicActive(false);
    handleCinematicImpact();
  }, [handleCinematicImpact]);

  // Sequential card flip timer for Ten Grid (lowest -> highest rarity with increasing cadence)
  useEffect(() => {
    if (!open || phase !== 'ten_grid' || !sortedBatch) return;
    if (revealedCount >= sortedBatch.length) return;

    const nextItem = sortedBatch[revealedCount];
    const delayMs = effectiveSkip
      ? 0
      : nextItem?.rarity === 'legendary'
        ? 600
        : nextItem?.rarity === 'epic'
          ? 450
          : nextItem?.rarity === 'rare'
            ? 220
            : 90;

    const timer = setTimeout(() => {
      const nextIdx = revealedCount;
      const item = sortedBatch[nextIdx];
      if (item) {
        soundEngine.playCardFlip(nextIdx, item.rarity);
      }
      const nextCount = nextIdx + 1;
      setRevealedCount(nextCount);
      if (nextCount === sortedBatch.length) {
        soundEngine.playBatchSummary(highestBatchRarity);
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [open, phase, sortedBatch, revealedCount, effectiveSkip, highestBatchRarity]);

  // Esc key to skip cinematic or close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phase === 'cinematic') {
          handleSkipCinematic();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, handleSkipCinematic, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const showcaseResult: RollResult | null =
    phase === 'reveal'
      ? isTenMode
        ? (legendariesInBatch[legendaryStageIdx] ?? null)
        : activeSingle
      : null;

  const skipCinematicLabel = language === 'vi' ? 'Bỏ qua' : 'Skip';

  const renderSingleStage = (res: RollResult) => {
    const def = PENS[res.penId];
    const tr = dict.pens[res.penId];
    const isLeg = res.rarity === 'legendary';
    const isEpic = res.rarity === 'epic';
    const isRare = res.rarity === 'rare';
    const confetti = effectiveSkip ? [] : buildConfetti(res.rarity);

    const bannerTitle = isLeg
      ? dict.roll.jackpotTitle
      : isEpic
        ? dict.roll.epicRevealTitle
        : isRare
          ? dict.roll.rareRevealTitle
          : dict.roll.commonRevealTitle;

    const bannerBadgeClass = isLeg
      ? 'cozy-badge--legendary cozy-legendary-rainbow'
      : isEpic
        ? 'cozy-badge--epic'
        : isRare
          ? 'cozy-badge--rare'
          : 'cozy-badge--common';

    const shakeClass =
      !effectiveSkip && phase === 'reveal'
        ? isLeg
          ? 'gacha-stage-shake--legendary'
          : isEpic
            ? 'gacha-stage-shake--epic'
            : isRare
              ? 'gacha-stage-shake--rare'
              : ''
        : '';

    return (
      <div className={`gacha-stage-wrap ${shakeClass}`} onClick={(e) => e.stopPropagation()}>
        <span
          className={`cozy-badge ${bannerBadgeClass}`}
          style={{
            fontSize: isLeg ? 18 : 15,
            padding: '6px 18px',
            fontWeight: 900,
            letterSpacing: '0.03em',
            zIndex: 4,
          }}
        >
          <RarityShapeIcon rarity={res.rarity} size={14} />
          {bannerTitle}
        </span>

            <div className="gacha-vfx-anchor" style={{ width: 280, height: 'auto', minHeight: 260 }}>
              {!effectiveSkip && <SunburstSvg rarity={res.rarity} />}

              {!effectiveSkip && res.rarity !== 'common' && <span className="gacha-shockwave" aria-hidden="true" />}
              {!effectiveSkip && (isEpic || isLeg) && (
                <span className="gacha-shockwave gacha-shockwave--delay1" aria-hidden="true" />
              )}
              {!effectiveSkip && isLeg && (
                <span className="gacha-shockwave gacha-shockwave--delay2" aria-hidden="true" />
              )}

              {confetti.map((cf, idx) => (
                <span
                  key={idx}
                  className="gacha-confetti-piece"
                  aria-hidden="true"
                  style={
                    {
                      '--cx': cf.cx,
                      '--cy': cf.cy,
                      '--crot': cf.crot,
                      '--cdelay': cf.cdelay,
                      backgroundColor: cf.color,
                      borderRadius: cf.isStar ? '999px' : '3px',
                    } as React.CSSProperties
                  }
                />
              ))}

              <div
                className={`gacha-reveal-card cozy-tier-card--${res.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}`}
              >
                <RaritySparkles rarity={res.rarity} />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    gap: 6,
                    zIndex: 2,
                  }}
                >
                  <span
                    className={`cozy-badge cozy-badge--${res.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}`}
                    style={{ fontSize: 11, padding: '2px 8px' }}
                  >
                    <RarityShapeIcon rarity={res.rarity} size={10} />
                    {dict.rarities[res.rarity]}
                  </span>
                  {res.isNew ? (
                    <span className="cozy-badge cozy-badge--matcha" style={{ fontSize: 11, padding: '2px 8px' }}>
                      {dict.roll.newPenBadge}
                    </span>
                  ) : (
                    <span className="cozy-badge cozy-badge--honey" style={{ fontSize: 11, padding: '2px 8px' }}>
                      +{res.refundInk} {dict.app.ink}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    width: 82,
                    height: 82,
                    borderRadius: '999px',
                    border: '2.5px solid var(--line)',
                    backgroundColor:
                      isLeg
                        ? 'var(--lav-soft)'
                        : isEpic
                          ? 'var(--epic-soft)'
                          : isRare
                            ? 'var(--sky-soft)'
                            : 'var(--band)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2,
                  }}
                >
                  <PenIcon penId={res.penId} size={44} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, zIndex: 2 }}>
                  <strong className="text-title" style={{ fontSize: 20, fontWeight: 900 }}>
                    {tr.name}
                  </strong>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <PenMetaBadges penId={def.id} lang={language} compact />
                  </div>
                  <p className="text-caption" style={{ margin: '4px 0 0', color: 'var(--ink-2)', lineHeight: 1.35 }}>
                    {tr.effect}
                  </p>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', zIndex: 4 }}>
              {isTenMode ? (
                <button
                  type="button"
                  className="cozy-btn cozy-btn--lg cozy-btn--primary"
                  onClick={() => {
                    soundEngine.play('click');
                    if (legendaryStageIdx + 1 < legendariesInBatch.length) {
                      setLegendaryStageIdx((i) => i + 1);
                      soundEngine.playCaseReveal('legendary');
                      return;
                    }
                    setPhase('ten_grid');
                    setRevealedCount(effectiveSkip && sortedBatch ? sortedBatch.length : 0);
                  }}
                >
                  {legendaryStageIdx + 1 < legendariesInBatch.length
                    ? `${language === 'vi' ? 'Huyền thoại tiếp' : 'Next Legendary'} (${legendaryStageIdx + 1}/${legendariesInBatch.length})`
                    : dict.roll.tenResultsTitle}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={`cozy-btn cozy-btn--lg cozy-btn--secondary${!canRollOne ? ' cozy-btn--locked' : ''}`}
                    disabled={!canRollOne}
                    onClick={() => {
                      soundEngine.play('click');
                      onRollOneAgain();
                    }}
                  >
                    {dict.roll.rollAgainOne} ({formatInk(rollOneCost, language)})
                  </button>
                  <button
                    type="button"
                    className="cozy-btn cozy-btn--lg cozy-btn--primary"
                    onClick={() => {
                      soundEngine.play('click');
                      onClose();
                    }}
                  >
                    {dict.roll.claimBtn}
                  </button>
                </>
              )}
            </div>
      </div>
    );
  };

  const renderTenGrid = (results: RollResult[]) => {
    const newCount = results.filter((r) => r.isNew).length;
    const refundTotal = results.reduce((sum, r) => sum + r.refundInk, 0);
    const allShown = revealedCount >= results.length;
    const bestRarity = results.reduce<RarityKey>(
      (best, item) => (RARITY_RANK[item.rarity] > RARITY_RANK[best] ? item.rarity : best),
      'common'
    );

    return (
      <div
        className={`gacha-ten-modal ${bestRarity === 'legendary' ? 'cozy-legendary-rainbow' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={dict.roll.tenResultsTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cozy-card-band" style={{ flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong className="text-title">{dict.roll.tenResultsTitle}</strong>
            <span className="cozy-badge cozy-badge--matcha">
              {language === 'vi' ? `${newCount} Bút mới` : `${newCount} New`}
            </span>
            {refundTotal > 0 && (
              <span className="cozy-badge cozy-badge--honey">
                +{formatInk(refundTotal, language)} {dict.app.ink}
              </span>
            )}
          </div>
          <CloseIconButton
            onClick={() => {
              soundEngine.play('click');
              onClose();
            }}
            label={dict.app.close}
          />
        </div>

        <div style={{ padding: 'var(--sp-4)', overflowY: 'auto', flex: 1 }}>
          <div className="gacha-ten-grid">
            {results.map((item, idx) => {
              const isShown = idx < revealedCount;
              const isLeg = item.rarity === 'legendary';
              if (!isShown) {
                const isHiddenEpic = item.rarity === 'epic';
                const isHiddenLeg = item.rarity === 'legendary';
                return (
                  <div
                    key={`hidden-${idx}`}
                    className={`gacha-ten-card gacha-ten-card--hidden${isHiddenLeg ? ' cozy-legendary-rainbow' : ''}`}
                    style={
                      isHiddenLeg
                        ? { borderColor: 'var(--lav)', backgroundColor: 'var(--lav-soft)' }
                        : isHiddenEpic
                          ? { borderColor: 'var(--epic)', backgroundColor: 'var(--epic-soft)' }
                          : undefined
                    }
                  >
                    <span
                      style={{
                        fontSize: 22,
                        fontWeight: 900,
                        color: isHiddenLeg ? 'var(--lav)' : isHiddenEpic ? 'var(--epic)' : 'var(--ink-3)',
                      }}
                    >
                      ?
                    </span>
                  </div>
                );
              }
              return (
                <div
                  key={`ten-${idx}-${item.penId}`}
                  className={`gacha-ten-card cozy-tier-card--${item.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}`}
                >
                  <RaritySparkles rarity={item.rarity} />

                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                      zIndex: 2,
                    }}
                  >
                    <span
                      className={`cozy-badge cozy-badge--${item.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}`}
                      style={{ fontSize: 9.5, padding: '1px 5px' }}
                    >
                      <RarityShapeIcon rarity={item.rarity} size={8} />
                      {dict.rarities[item.rarity]}
                    </span>
                    {item.isNew ? (
                      <span className="cozy-badge cozy-badge--matcha" style={{ fontSize: 9.5, padding: '1px 5px' }}>
                        {dict.roll.newPenBadge}
                      </span>
                    ) : (
                      <span className="cozy-badge cozy-badge--honey" style={{ fontSize: 9.5, padding: '1px 5px' }}>
                        +{item.refundInk}
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '999px',
                      border: '2px solid var(--line)',
                      backgroundColor:
                        isLeg
                          ? 'var(--lav-soft)'
                          : item.rarity === 'epic'
                            ? 'var(--epic-soft)'
                            : item.rarity === 'rare'
                              ? 'var(--sky-soft)'
                              : 'var(--band)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 2,
                    }}
                  >
                    <PenIcon penId={item.penId as PenId} size={24} />
                  </div>

                  <strong
                    className="text-caption"
                    style={{
                      fontWeight: 800,
                      color: 'var(--ink)',
                      fontSize: 12,
                      lineHeight: 1.2,
                      zIndex: 2,
                    }}
                  >
                    {dict.pens[item.penId].name}
                  </strong>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            padding: 'var(--sp-3) var(--sp-4)',
            borderTop: '2px dashed var(--line-soft)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            flexWrap: 'wrap',
            flexShrink: 0,
            backgroundColor: 'var(--band)',
          }}
        >
          {!allShown ? (
            <button
              type="button"
              className="cozy-btn cozy-btn--primary"
              onClick={() => {
                soundEngine.play('click');
                setRevealedCount(results.length);
              }}
            >
              {dict.roll.skipReveal}
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`cozy-btn cozy-btn--secondary${!canRollTen ? ' cozy-btn--locked' : ''}`}
                disabled={!canRollTen}
                onClick={() => {
                  soundEngine.play('click');
                  onRollTenAgain();
                }}
              >
                {dict.roll.rollAgainTen} ({formatInk(rollTenCost, language)})
              </button>
              <button
                type="button"
                className="cozy-btn cozy-btn--primary"
                onClick={() => {
                  soundEngine.play('click');
                  onClose();
                }}
              >
                {dict.roll.claimBtn}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return createPortal(
    <>
      <div
        className="gacha-overlay-backdrop"
        role="presentation"
        onClick={() => {
          if (phase === 'cinematic') {
            handleSkipCinematic();
            return;
          }
          if (phase === 'ten_grid' && batchResults && revealedCount < batchResults.length) {
            setRevealedCount(batchResults.length);
            return;
          }
          onClose();
        }}
      >
        {phase !== 'cinematic' &&
          (showcaseResult
            ? renderSingleStage(showcaseResult)
            : isTenMode && sortedBatch
              ? renderTenGrid(sortedBatch)
              : null)}
      </div>

      {cinematicActive && (
        <GachaCinematicCanvas
          key={cinematicRunId}
          active={cinematicActive}
          rarity={cinematicRarity}
          skipAnimations={effectiveSkip}
          onImpact={handleCinematicImpact}
          onComplete={handleCinematicComplete}
        />
      )}

      {phase === 'cinematic' && (
        <button
          type="button"
          className="cozy-btn cozy-btn--secondary"
          onClick={(e) => {
            e.stopPropagation();
            handleSkipCinematic();
          }}
          style={{
            position: 'fixed',
            top: 'var(--sp-4)',
            right: 'var(--sp-4)',
            zIndex: 1210,
            minHeight: 'var(--touch-min)',
            borderRadius: 'var(--radius-pill)',
            padding: '0 var(--sp-5)',
          }}
        >
          {skipCinematicLabel}
        </button>
      )}
    </>,
    document.body
  );
};
