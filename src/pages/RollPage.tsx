import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../components/layout/ThemeContext';
import { ALL_PEN_IDS, PENS, type PenId } from '../config/pens';
import { formatInk, type RarityKey } from '../config/i18n';
import { ECONOMY_CONFIG } from '../config/economy';
import { profileService, type PlayerProfile, type RollResult } from '../services/profileService';
import { CloseIconButton, PenIcon, RarityShapeIcon } from '../components/common/PenVisuals';
import { RaritySparkles } from '../components/common/RaritySparkles';
import { GachaRevealOverlay } from '../components/gacha/GachaRevealOverlay';
import { soundEngine } from '../audio/soundEngine';
import { telemetryService } from '../services/telemetryService';

export interface RollPageProps {
  onGoToHome?: () => void;
  onClose?: () => void;
}

type ReelPhase = 'idle' | 'spinning' | 'revealed';

const REEL_TOTAL_CARDS = 56;
const REEL_TARGET_INDEX = 44;
const REEL_START_INDEX = 14;
const REEL_CARD_WIDTH = 128;
const REEL_CARD_GAP = 10;
const REEL_STEP = REEL_CARD_WIDTH + REEL_CARD_GAP;
const REEL_SPIN_MS = 2800;

const RARITY_RANK: Record<RarityKey, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
};

const PENS_BY_RARITY: Record<RarityKey, PenId[]> = {
  common: ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'common'),
  rare: ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'rare'),
  epic: ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'epic'),
  legendary: ALL_PEN_IDS.filter((id) => PENS[id].rarity === 'legendary'),
};

function pickWeightedRarity(): RarityKey {
  const r = Math.random();
  const legRate = ECONOMY_CONFIG.roll.rates.legendary;
  const epicRate = ECONOMY_CONFIG.roll.rates.epic;
  const rareRate = ECONOMY_CONFIG.roll.rates.rare;
  if (r < legRate) return 'legendary';
  if (r < legRate + epicRate) return 'epic';
  if (r < legRate + epicRate + rareRate) return 'rare';
  return 'common';
}

function pickRandomPenForRarity(rarity: RarityKey, avoidId?: PenId): PenId {
  const pool = PENS_BY_RARITY[rarity];
  if (pool.length === 0) return ALL_PEN_IDS[0];
  if (pool.length === 1) return pool[0];
  let chosen = pool[Math.floor(Math.random() * pool.length)];
  if (avoidId && chosen === avoidId) {
    chosen = pool[(pool.indexOf(chosen) + 1) % pool.length];
  }
  return chosen;
}

function buildReelStrip(winningPenId: PenId): PenId[] {
  const strip: PenId[] = [];
  const winRarity = PENS[winningPenId].rarity;
  // Near-miss tease next to target slot when winning common/rare (~25%)
  const teaseSide = Math.random() < 0.5 ? REEL_TARGET_INDEX - 1 : REEL_TARGET_INDEX + 1;
  const shouldTease = (winRarity === 'common' || winRarity === 'rare') && Math.random() < 0.25;
  const teaseRarity: RarityKey = Math.random() < 0.35 ? 'legendary' : 'epic';

  for (let i = 0; i < REEL_TOTAL_CARDS; i += 1) {
    if (i === REEL_TARGET_INDEX) {
      strip.push(winningPenId);
    } else if (shouldTease && i === teaseSide) {
      strip.push(pickRandomPenForRarity(teaseRarity, winningPenId));
    } else {
      const prev = i > 0 ? strip[i - 1] : undefined;
      strip.push(pickRandomPenForRarity(pickWeightedRarity(), prev));
    }
  }
  return strip;
}

function getReelOffsetPx(index: number, subOffsetPx = 0): number {
  return -(index * REEL_STEP + REEL_CARD_WIDTH / 2 + subOffsetPx);
}

const InfoCircleIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
);

export const RollPage: React.FC<RollPageProps> = ({ onGoToHome, onClose }) => {
  const { dict, language, profile } = useTheme();
  const [reelPhase, setReelPhase] = useState<ReelPhase>('idle');
  const [reelStrip, setReelStrip] = useState<PenId[]>(() => buildReelStrip(ALL_PEN_IDS[0]));
  const [lastRoll, setLastRoll] = useState<RollResult | null>(null);
  const [batchResults, setBatchResults] = useState<RollResult[] | null>(null);
  const [frozenProfile, setFrozenProfile] = useState<PlayerProfile | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showRevealOverlay, setShowRevealOverlay] = useState(false);
  const [pointerTick, setPointerTick] = useState(false);
  const displayProfile = frozenProfile ?? profile;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerTickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const currentXRef = useRef<number>(getReelOffsetPx(REEL_START_INDEX));
  const targetXRef = useRef<number>(getReelOffsetPx(REEL_TARGET_INDEX));
  const isTenSpinRef = useRef<boolean>(false);
  const showcaseRarityRef = useRef<RarityKey>('common');
  const lastTickIndexRef = useRef<number>(REEL_START_INDEX);
  const [, setViewportWidth] = useState<number>(0);

  useLayoutEffect(() => {
    if (trackRef.current && reelPhase !== 'spinning') {
      trackRef.current.style.transition = 'none';
      trackRef.current.style.transform = `translateX(${currentXRef.current}px)`;
    }
  }, [reelPhase, reelStrip]);

  const clearScheduled = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pointerTickTimerRef.current) {
      clearTimeout(pointerTickTimerRef.current);
      pointerTickTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setViewportWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setViewportWidth(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    return () => {
      clearScheduled();
    };
  }, []);

  const rollCost = ECONOMY_CONFIG.roll.cost;
  const rollTenCost = rollCost * 10;
  const rareMax = ECONOMY_CONFIG.roll.pity.rareOrHigherMax;
  const epicMax = ECONOMY_CONFIG.roll.pity.epicOrHigherMax;
  const legMax = ECONOMY_CONFIG.roll.pity.legendaryMax;
  const pityEpic = (displayProfile as { pityEpic?: number }).pityEpic ?? 0;

  const isSpinning = reelPhase === 'spinning';
  const hasEnoughInk = displayProfile.ink >= rollCost;
  const hasEnoughInkTen = displayProfile.ink >= rollTenCost;
  const canRoll = hasEnoughInk && !isSpinning;
  const canRollTen = hasEnoughInkTen && !isSpinning;
  const missingInk = Math.max(0, rollCost - displayProfile.ink);

  const lockedLabel = language === 'vi' ? `Thiếu ${missingInk} Mực` : `Need ${missingInk} more Ink`;
  const skipLabel = language === 'vi' ? 'Bỏ qua' : 'Skip';
  const inkCostText = `${formatInk(rollCost, language)} ${dict.app.ink}`;
  const tenCostText = `${formatInk(rollTenCost, language)} ${dict.app.ink}`;

  const rareRemaining = Math.max(1, rareMax - displayProfile.pityRare);
  const epicRemaining = Math.max(1, epicMax - pityEpic);
  const legRemaining = Math.max(1, legMax - displayProfile.pityLegendary);
  const rarePct = Math.min(100, Math.round((displayProfile.pityRare / rareMax) * 100));
  const epicPct = Math.min(100, Math.round((pityEpic / epicMax) * 100));
  const legPct = Math.min(100, Math.round((displayProfile.pityLegendary / legMax) * 100));

  // Nearest guarantee for the single-line strip below action buttons
  let nearestLabel = dict.roll.pityRareRemaining.replace('{n}', String(rareRemaining));
  let nearestPct = rarePct;
  let nearestCount = `${displayProfile.pityRare}/${rareMax}`;
  let nearestColor = 'var(--sky)';

  if (legRemaining <= epicRemaining && legRemaining <= rareRemaining) {
    nearestLabel = dict.roll.pityLegendaryRemaining.replace('{n}', String(legRemaining));
    nearestPct = legPct;
    nearestCount = `${displayProfile.pityLegendary}/${legMax}`;
    nearestColor = 'var(--lav)';
  } else if (epicRemaining <= rareRemaining) {
    nearestLabel =
      language === 'vi'
        ? `Còn ${epicRemaining} lần nữa chắc chắn có Sử thi trở lên`
        : `${epicRemaining} more rolls until guaranteed Epic or higher`;
    nearestPct = epicPct;
    nearestCount = `${pityEpic}/${epicMax}`;
    nearestColor = 'var(--epic)';
  }

  const finishReveal = () => {
    clearScheduled();
    setPointerTick(false);
    setFrozenProfile(null);
    // Smoothly snap winning card dead-center under pointer
    const exactTargetX = getReelOffsetPx(REEL_TARGET_INDEX, 0);
    currentXRef.current = exactTargetX;
    if (trackRef.current) {
      trackRef.current.style.transition = 'transform 160ms var(--ease-out)';
      trackRef.current.style.transform = `translateX(${exactTargetX}px)`;
    }
    setReelPhase('revealed');
    timerRef.current = setTimeout(() => {
      setShowRevealOverlay(true);
    }, 220);
  };

  const startReelSpin = (showcasePenId: PenId, rarity: RarityKey, durationMs: number, isTenBatch: boolean) => {
    clearScheduled();
    isTenSpinRef.current = isTenBatch;
    showcaseRarityRef.current = rarity;
    setShowRevealOverlay(false);

    const strip = buildReelStrip(showcasePenId);
    const startX = getReelOffsetPx(REEL_START_INDEX, 0);
    const subOffset = Math.round((Math.random() - 0.5) * 44);
    const targetX = getReelOffsetPx(REEL_TARGET_INDEX, subOffset);
    currentXRef.current = startX;
    targetXRef.current = targetX;
    lastTickIndexRef.current = REEL_START_INDEX;

    setReelStrip(strip);
    setReelPhase('spinning');

    if (trackRef.current) {
      trackRef.current.style.transition = 'none';
      trackRef.current.style.transform = `translateX(${startX}px)`;
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / durationMs);
      const baseEase = 1 - Math.pow(1 - t, 4.2);
      const settle = t > 0.9 ? Math.sin(((t - 0.9) / 0.1) * Math.PI) * 0.0035 * (1 - t) * 10 : 0;
      const eased = Math.min(1.004, baseEase + settle);
      const currentX = startX + (targetX - startX) * eased;
      currentXRef.current = currentX;

      if (trackRef.current) {
        trackRef.current.style.transform = `translateX(${currentX}px)`;
      }

      const currentCardIdx = Math.round((-currentX - REEL_CARD_WIDTH / 2) / REEL_STEP);
      if (currentCardIdx !== lastTickIndexRef.current) {
        lastTickIndexRef.current = currentCardIdx;
        const cardPenId = strip[currentCardIdx];
        const cardRarity = cardPenId ? PENS[cardPenId]?.rarity : undefined;
        soundEngine.playReelTick(Math.max(0, 1 - t), cardRarity);
        setPointerTick(true);
        if (pointerTickTimerRef.current) clearTimeout(pointerTickTimerRef.current);
        pointerTickTimerRef.current = setTimeout(() => setPointerTick(false), 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentXRef.current = targetX;
        if (trackRef.current) {
          trackRef.current.style.transform = `translateX(${targetX}px)`;
        }
        finishReveal();
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleRoll = () => {
    if (!hasEnoughInk) {
      soundEngine.play('error');
      return;
    }
    if (isSpinning) return;

    const snapshot = profile;
    const result = profileService.rollPen();
    if (!result) {
      soundEngine.play('error');
      return;
    }

    soundEngine.play('click');
    soundEngine.vibrate(12);
    telemetryService.logGachaRoll({
      batchSize: 1,
      newCount: result.isNew ? 1 : 0,
      duplicateRefundTotal: result.refundInk,
      inkAfter: result.profile.ink,
      collectionSize: result.profile.collection.length,
    });
    setLastRoll(result);
    setBatchResults(null);

    if (profile.skipAnimations) {
      clearScheduled();
      setFrozenProfile(null);
      const strip = buildReelStrip(result.penId);
      const exactTargetX = getReelOffsetPx(REEL_TARGET_INDEX, 0);
      currentXRef.current = exactTargetX;
      setReelStrip(strip);
      setReelPhase('revealed');
      setShowRevealOverlay(true);
      return;
    }

    setFrozenProfile(snapshot);
    startReelSpin(result.penId, result.rarity, REEL_SPIN_MS, false);
  };

  const handleRollTen = () => {
    if (!hasEnoughInkTen) {
      soundEngine.play('error');
      return;
    }
    if (isSpinning) return;

    const results = profileService.rollMany(10);
    if (!results || results.length === 0) {
      soundEngine.play('error');
      return;
    }

    let showcase = results[0];
    for (const item of results) {
      const itemRank = RARITY_RANK[item.rarity];
      const bestRank = RARITY_RANK[showcase.rarity];
      if (itemRank > bestRank || (itemRank === bestRank && item.isNew && !showcase.isNew)) {
        showcase = item;
      }
    }

    soundEngine.play('click');
    soundEngine.vibrate(12);
    const latestProfile = results[results.length - 1].profile;
    telemetryService.logGachaRoll({
      batchSize: 10,
      newCount: results.filter((r) => r.isNew).length,
      duplicateRefundTotal: results.reduce((sum, r) => sum + r.refundInk, 0),
      inkAfter: latestProfile.ink,
      collectionSize: latestProfile.collection.length,
    });
    clearScheduled();
    setFrozenProfile(null);
    const strip = buildReelStrip(showcase.penId);
    const exactTargetX = getReelOffsetPx(REEL_TARGET_INDEX, 0);
    currentXRef.current = exactTargetX;
    setReelStrip(strip);
    setReelPhase('revealed');
    setLastRoll(showcase);
    setBatchResults(results);
    setShowRevealOverlay(true);
  };

  const handleSkip = () => {
    if (reelPhase !== 'spinning') return;
    clearScheduled();
    const exactTargetX = getReelOffsetPx(REEL_TARGET_INDEX, 0);
    currentXRef.current = exactTargetX;
    if (trackRef.current) {
      trackRef.current.style.transition = 'none';
      trackRef.current.style.transform = `translateX(${exactTargetX}px)`;
    }
    finishReveal();
  };

  return (
    <div className="roll-page-shell">
      <style>{`
        .roll-pill-ink {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: var(--radius-pill);
          border: 2px solid var(--line);
          background-color: var(--card);
          font-size: 13px;
          font-weight: 700;
          color: var(--ink);
        }
        .roll-pill-collection {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: var(--radius-pill);
          border: 2px solid var(--sky);
          background-color: var(--sky-soft);
          font-size: 13px;
          font-weight: 800;
          color: var(--ink);
        }
        .roll-btn-stack {
          display: flex;
          flex-direction: column;
          align-items: center;
          line-height: 1.15;
          gap: 2px;
        }
        .roll-btn-main {
          font-size: 15px;
          font-weight: 800;
        }
        .roll-btn-sub {
          font-size: 11.5px;
          font-weight: 700;
          color: var(--ink-2);
        }
        .roll-action-btn {
          min-width: 220px;
          padding: 10px 24px;
        }
        .roll-pity-inline {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .roll-pity-bar-wrap {
          width: 120px;
          flex-shrink: 0;
        }
        .roll-winner-pill {
          position: absolute;
          top: -11px;
          left: 50%;
          transform: translateX(-50%);
          white-space: nowrap;
          font-size: 10px;
          padding: 1px 8px;
          z-index: 3;
        }
        .roll-reel-viewport {
          padding-top: 16px;
        }
        .roll-reel-card {
          position: relative;
        }
        .roll-reel-card--winner {
          transform: scale(1.1);
          box-shadow: none;
        }
        .roll-reel-card--common.roll-reel-card--winner {
          border-color: var(--ink-3);
        }
        .roll-reel-card--rare.roll-reel-card--winner {
          border-color: var(--sky);
        }
        .roll-reel-card--epic.roll-reel-card--winner {
          border-color: var(--epic);
        }
        .roll-reel-card--legendary.roll-reel-card--winner {
          border-color: var(--lav);
        }
        @media (max-width: 599px) {
          .roll-action-btn {
            width: 100%;
            min-width: 0;
          }
        }
      `}</style>

      {/* 1. Compact 1-row Top Bar */}
      <header className="roll-topbar">
        <h1 className="text-title" style={{ margin: 0, fontSize: 22 }}>
          {dict.roll.title}
        </h1>

        <div className="roll-topbar-right">
          <span className="roll-pill-ink tabular-nums">
            <span style={{ color: 'var(--ink-2)' }}>{dict.app.ink}</span>
            <strong>{formatInk(displayProfile.ink, language)}</strong>
          </span>

          <span className="roll-pill-collection tabular-nums">
            {language === 'vi' ? 'Bộ sưu tập' : 'Collection'} {displayProfile.collection.length}/{ALL_PEN_IDS.length}
          </span>

          <button
            type="button"
            className="cozy-btn cozy-btn--sm cozy-btn--secondary"
            onClick={() => {
              soundEngine.play('click');
              setShowDetailsModal(true);
            }}
            style={{ minHeight: 44, borderRadius: 'var(--radius-pill)', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <InfoCircleIcon />
            <span>{dict.roll.detailsBtn}</span>
          </button>

          {onClose && (
            <CloseIconButton
              onClick={() => {
                soundEngine.play('click');
                onClose();
              }}
              label={dict.app.close}
            />
          )}
        </div>
      </header>

      {/* 2. Centered CS:GO Case-Opening Reel (Hero) */}
      <section className="roll-reel-shell" aria-label={dict.roll.title}>
        <div
          className="sr-only"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            overflow: 'hidden',
            clip: 'rect(0 0 0 0)',
            whiteSpace: 'nowrap',
          }}
        >
          {reelPhase === 'revealed' && lastRoll
            ? batchResults && batchResults.length > 1
              ? language === 'vi'
                ? `Kết quả quay 10 lần: nổi bật ${dict.pens[lastRoll.penId].name} (${dict.rarities[lastRoll.rarity]}), nhận ${batchResults.filter((r) => r.isNew).length} bút mới, hoàn ${batchResults.reduce((sum, r) => sum + r.refundInk, 0)} Mực.`
                : `10x roll result: highlighted ${dict.pens[lastRoll.penId].name} (${dict.rarities[lastRoll.rarity]}), ${batchResults.filter((r) => r.isNew).length} new pens, +${batchResults.reduce((sum, r) => sum + r.refundInk, 0)} Ink refunded.`
              : language === 'vi'
                ? `Kết quả: ${dict.pens[lastRoll.penId].name}, độ hiếm ${dict.rarities[lastRoll.rarity]}, ${lastRoll.isNew ? 'Bút mới' : `Trùng, hoàn ${lastRoll.refundInk} Mực`}.`
                : `Result: ${dict.pens[lastRoll.penId].name}, ${dict.rarities[lastRoll.rarity]}, ${lastRoll.isNew ? 'New pen' : `Duplicate, +${lastRoll.refundInk} Ink`}.`
            : ''}
        </div>
        <div ref={viewportRef} className="roll-reel-viewport" aria-live="off">
          <div
            className={`roll-reel-pointer${pointerTick ? ' roll-reel-pointer--tick' : ''}${reelPhase === 'revealed' && lastRoll?.rarity === 'legendary' ? ' roll-reel-pointer--jackpot' : ''}`}
            aria-hidden="true"
          />

          <div
            ref={trackRef}
            className="roll-reel-track"
            style={{
              transition: 'none',
            }}
          >
            {reelStrip.map((penId, idx) => {
              const def = PENS[penId];
              const isWinner = reelPhase === 'revealed' && idx === REEL_TARGET_INDEX;
              const isLeg = def.rarity === 'legendary';
              return (
                <div
                  key={`${idx}-${penId}`}
                  className={`roll-reel-card roll-reel-card--${def.rarity} cozy-tier-card--${def.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}${isWinner ? ' roll-reel-card--winner' : ''}`}
                >
                  <RaritySparkles rarity={def.rarity} />

                  {isWinner && lastRoll && (
                    <span
                      className={`cozy-badge roll-winner-pill ${lastRoll.isNew ? 'cozy-badge--matcha' : 'cozy-badge--honey'}`}
                    >
                      {lastRoll.isNew ? dict.roll.newPenBadge : `+${lastRoll.refundInk}`}
                    </span>
                  )}

                  <div className="roll-reel-card-icon" style={{ zIndex: 2 }}>
                    <PenIcon penId={penId} size={28} />
                  </div>
                  <span className="roll-reel-card-name" style={{ zIndex: 2 }}>{dict.pens[penId].name}</span>
                  <span
                    className={`cozy-badge cozy-badge--${def.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}`}
                    style={{ fontSize: 10, padding: '1px 7px', display: 'inline-flex', alignItems: 'center', gap: 3, zIndex: 2 }}
                  >
                    <RarityShapeIcon rarity={def.rarity} size={9} />
                    {dict.rarities[def.rarity]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Two Action Buttons Directly Below the Reel */}
      <div className="roll-actions-row">
        {isSpinning ? (
          <button
            type="button"
            className="cozy-btn cozy-btn--lg cozy-btn--primary roll-btn-primary roll-action-btn"
            onClick={handleSkip}
          >
            <span className="roll-btn-main">{skipLabel}</span>
          </button>
        ) : (
          <button
            type="button"
            className={`cozy-btn cozy-btn--lg cozy-btn--primary roll-btn-primary roll-action-btn${!hasEnoughInk ? ' cozy-btn--locked' : ''}`}
            disabled={!canRoll}
            onClick={handleRoll}
          >
            <span className="roll-btn-stack">
              <span className="roll-btn-main">
                {!hasEnoughInk ? lockedLabel : dict.roll.rollOne}
              </span>
              {hasEnoughInk && <span className="roll-btn-sub">{inkCostText}</span>}
            </span>
          </button>
        )}

        <button
          type="button"
          className={`cozy-btn cozy-btn--lg cozy-btn--secondary roll-btn-secondary roll-action-btn${!hasEnoughInkTen ? ' cozy-btn--locked' : ''}`}
          disabled={!canRollTen}
          onClick={handleRollTen}
        >
          <span className="roll-btn-stack">
            <span className="roll-btn-main">{dict.roll.rollTen}</span>
            <span className="roll-btn-sub">{tenCostText}</span>
          </span>
        </button>

        {!hasEnoughInk && onGoToHome && !isSpinning && (
          <button
            type="button"
            className="cozy-btn cozy-btn--sm cozy-btn--soft"
            onClick={() => {
              soundEngine.play('click');
              onGoToHome();
            }}
            style={{ minHeight: 44 }}
          >
            {dict.roll.playOneToEarn}
          </button>
        )}
      </div>

      {/* 4. Single Nearest-Guarantee Line Below the Buttons */}
      <div className="roll-pity-strip">
        <div className="roll-pity-inline">
          <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
            {nearestLabel}
          </span>
          <div className="cozy-progress roll-pity-bar-wrap" style={{ height: 8 }}>
            <div
              className="cozy-progress-fill"
              style={{ width: `${nearestPct}%`, backgroundColor: nearestColor }}
            />
          </div>
          <strong className="text-mono tabular-nums" style={{ fontSize: 12.5 }}>
            {nearestCount}
          </strong>
        </div>
      </div>

      {/* 5. Details Modal / Popover */}
      {showDetailsModal && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={dict.roll.detailsBtn}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundEngine.play('click');
              setShowDetailsModal(false);
            }
          }}
        >
          <div className="cozy-modal roll-details-popover">
            <div className="cozy-card-band">
              <strong className="text-title">{dict.roll.detailsBtn}</strong>
              <CloseIconButton
                onClick={() => {
                  soundEngine.play('click');
                  setShowDetailsModal(false);
                }}
                label={dict.app.close}
              />
            </div>

            <div style={{ padding: 'var(--sp-4)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
              {/* (a) 4-tier drop rates */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong className="text-ui">{dict.roll.ratesSectionTitle}</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="cozy-badge cozy-badge--common" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <RarityShapeIcon rarity="common" size={10} />
                    {dict.rarities.common} {Number((ECONOMY_CONFIG.roll.rates.common * 100).toFixed(1))}%
                  </span>
                  <span className="cozy-badge cozy-badge--rare" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <RarityShapeIcon rarity="rare" size={10} />
                    {dict.rarities.rare} {Number((ECONOMY_CONFIG.roll.rates.rare * 100).toFixed(1))}%
                  </span>
                  <span className="cozy-badge cozy-badge--epic" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <RarityShapeIcon rarity="epic" size={10} />
                    {dict.rarities.epic} {Number((ECONOMY_CONFIG.roll.rates.epic * 100).toFixed(1))}%
                  </span>
                  <span className="cozy-badge cozy-badge--legendary cozy-legendary-rainbow" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <RarityShapeIcon rarity="legendary" size={10} />
                    {dict.rarities.legendary} {Number((ECONOMY_CONFIG.roll.rates.legendary * 100).toFixed(1))}%
                  </span>
                </div>
              </div>

              {/* (b) All 3 pity guarantee bars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong className="text-ui">{dict.roll.pityGuaranteedTitle}</strong>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
                    <span className="text-caption">
                      {dict.roll.pityRareRemaining.replace('{n}', String(rareRemaining))}
                    </span>
                    <strong className="text-mono tabular-nums">{displayProfile.pityRare}/{rareMax}</strong>
                  </div>
                  <div className="cozy-progress">
                    <div className="cozy-progress-fill" style={{ width: `${rarePct}%`, backgroundColor: 'var(--sky)' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
                    <span className="text-caption">
                      {language === 'vi'
                        ? `Còn ${epicRemaining} lần nữa chắc chắn có Sử thi trở lên`
                        : `${epicRemaining} more rolls until guaranteed Epic or higher`}
                    </span>
                    <strong className="text-mono tabular-nums">{pityEpic}/{epicMax}</strong>
                  </div>
                  <div className="cozy-progress">
                    <div className="cozy-progress-fill" style={{ width: `${epicPct}%`, backgroundColor: 'var(--epic)' }} />
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
                    <span className="text-caption">
                      {dict.roll.pityLegendaryRemaining.replace('{n}', String(legRemaining))}
                    </span>
                    <strong className="text-mono tabular-nums">{displayProfile.pityLegendary}/{legMax}</strong>
                  </div>
                  <div className="cozy-progress">
                    <div className="cozy-progress-fill" style={{ width: `${legPct}%`, backgroundColor: 'var(--lav)' }} />
                  </div>
                </div>
              </div>

              {/* (c) Duplicate ink refunds */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong className="text-ui">{dict.roll.refundSectionTitle}</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="cozy-tag-info">{dict.rarities.common}: +{ECONOMY_CONFIG.roll.duplicateRefund.common}</span>
                  <span className="cozy-tag-info">{dict.rarities.rare}: +{ECONOMY_CONFIG.roll.duplicateRefund.rare}</span>
                  <span className="cozy-tag-info">{dict.rarities.epic}: +{ECONOMY_CONFIG.roll.duplicateRefund.epic}</span>
                  <span className="cozy-tag-info">{dict.rarities.legendary}: +{ECONOMY_CONFIG.roll.duplicateRefund.legendary}</span>
                </div>
              </div>

              {/* (d) Recent roll history */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong className="text-ui">{dict.roll.recentRollsTitle}</strong>
                {displayProfile.rollHistory.length === 0 ? (
                  <span className="text-caption" style={{ color: 'var(--ink-2)' }}>
                    {language === 'vi' ? 'Chưa có lượt Roll nào.' : 'No roll history yet.'}
                  </span>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {displayProfile.rollHistory.map((entry, idx) => {
                      const def = PENS[entry.penId];
                      const isLeg = def.rarity === 'legendary';
                      return (
                        <div
                          key={`${entry.at}-${idx}`}
                          className={`cozy-card cozy-rarity-bar cozy-rarity-bar--${def.rarity}`}
                          style={{
                            padding: '6px 10px',
                            backgroundColor: 'var(--band)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <PenIcon penId={entry.penId} size={20} />
                            <strong className="text-ui" style={{ fontSize: 13 }}>
                              {dict.pens[entry.penId].name}
                            </strong>
                            <span
                              className={`cozy-badge cozy-badge--${def.rarity}${isLeg ? ' cozy-legendary-rainbow' : ''}`}
                              style={{ fontSize: 10, padding: '1px 6px', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                            >
                              <RarityShapeIcon rarity={def.rarity} size={9} />
                              {dict.rarities[def.rarity]}
                            </span>
                          </div>
                          {entry.isNew ? (
                            <span className="cozy-badge cozy-badge--matcha" style={{ fontSize: 10 }}>
                              {dict.roll.newPenBadge}
                            </span>
                          ) : (
                            <span className="cozy-badge cozy-badge--honey" style={{ fontSize: 10 }}>
                              +{entry.refund}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Fullscreen CS:GO Jackpot / 10x Reveal Overlay */}
      <GachaRevealOverlay
        open={showRevealOverlay}
        singleResult={lastRoll}
        batchResults={batchResults}
        canRollOne={hasEnoughInk}
        canRollTen={hasEnoughInkTen}
        rollOneCost={rollCost}
        rollTenCost={rollTenCost}
        skipAnimations={profile.skipAnimations}
        onClose={() => setShowRevealOverlay(false)}
        onRollOneAgain={() => {
          setShowRevealOverlay(false);
          handleRoll();
        }}
        onRollTenAgain={() => {
          setShowRevealOverlay(false);
          handleRollTen();
        }}
      />
    </div>
  );
};
