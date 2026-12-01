import React, { useEffect, useState } from 'react';
import { useTheme } from '../components/layout/ThemeContext';
import { ALL_PEN_IDS, DECK_SIZE, DECK_STRUCTURE, PENS, type PenId, type PenRarity } from '../config/pens';
import { profileService, validateDeck } from '../services/profileService';
import {
  PenIcon,
  PenEffectMiniGrid,
  IconAddPen,
  IconRemovePen,
  PenMetaBadges,
  RarityShapeIcon,
  CloseIconButton,
} from '../components/common/PenVisuals';
import { RaritySparkles } from '../components/common/RaritySparkles';
import { soundEngine } from '../audio/soundEngine';

export interface DeckPageProps {
  onDirtyChange?: (dirty: boolean) => void;
  onClose?: () => void;
}

const RARITY_ORDER: PenRarity[] = ['common', 'rare', 'epic', 'legendary'];

const RARITY_BORDER_COLOR: Record<PenRarity, string> = {
  common: 'var(--line-soft)',
  rare: 'var(--sky)',
  epic: 'var(--epic)',
  legendary: 'var(--lav)',
};

const LockIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const DeckPage: React.FC<DeckPageProps> = ({ onDirtyChange, onClose }) => {
  const { dict, language, profile } = useTheme();
  const [draftDeck, setDraftDeck] = useState<PenId[]>(() => [...profile.deck]);
  const [filterRarity, setFilterRarity] = useState<PenRarity | 'all'>('all');
  const [savedNotice, setSavedNotice] = useState(false);
  const [detailPenId, setDetailPenId] = useState<PenId | null>(null);

  const formatDeckStructure = (template: string): string =>
    template
      .replace('{common}', String(DECK_STRUCTURE.common))
      .replace('{rare}', String(DECK_STRUCTURE.rare))
      .replace('{epic}', String(DECK_STRUCTURE.epic))
      .replace('{legendary}', String(DECK_STRUCTURE.legendary));

  useEffect(() => {
    setDraftDeck([...profile.deck]);
  }, [profile.deck]);

  const ownedSet = new Set(profile.collection);
  const deckSet = new Set(draftDeck);
  const validation = validateDeck(draftDeck, profile.collection);

  const hasChanges =
    draftDeck.length !== profile.deck.length ||
    draftDeck.some((id, idx) => id !== profile.deck[idx]);

  useEffect(() => {
    onDirtyChange?.(hasChanges);
  }, [hasChanges, onDirtyChange]);

  useEffect(() => {
    if (!hasChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasChanges]);

  const handleTogglePen = (penId: PenId) => {
    if (!ownedSet.has(penId) || penId === 'chi') {
      soundEngine.play('error');
      return;
    }
    setSavedNotice(false);

    if (deckSet.has(penId)) {
      soundEngine.play('click');
      setDraftDeck((prev) => prev.filter((id) => id !== penId));
      return;
    }

    if (draftDeck.length >= DECK_SIZE) {
      soundEngine.play('error');
      return;
    }

    soundEngine.play('click');
    soundEngine.vibrate(10);
    setDraftDeck((prev) => [...prev, penId]);
  };

  const handleSave = () => {
    if (!validation.valid) {
      soundEngine.play('error');
      return;
    }
    const res = profileService.saveDeck(draftDeck);
    if (res.ok) {
      soundEngine.play('click');
      soundEngine.vibrate(15);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } else {
      soundEngine.play('error');
    }
  };

  const handleReset = () => {
    soundEngine.play('click');
    const updated = profileService.resetDeckToStarter();
    setDraftDeck([...updated.deck]);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const filteredCollection = ALL_PEN_IDS.filter(
    (id) => filterRarity === 'all' || PENS[id].rarity === filterRarity
  ).sort((a, b) => Number(ownedSet.has(b)) - Number(ownedSet.has(a)));

  const disabledReason = !hasChanges
    ? dict.deck.noChanges
    : !validation.valid
      ? formatDeckStructure(dict.deck.requirement)
      : null;

  const renderPenCard = (penId: PenId) => {
    const def = PENS[penId];
    const tr = dict.pens[penId];
    const owned = ownedSet.has(penId);
    const inDeck = owned && deckSet.has(penId);
    const isLegendary = def.rarity === 'legendary';

    return (
      <div
        key={penId}
        className={`cozy-card cozy-rarity-bar cozy-rarity-bar--${def.rarity} deck-pen-card ${owned ? `cozy-tier-card--${def.rarity}` : ''} ${inDeck ? 'cozy-card--selected' : ''} ${owned && isLegendary ? 'cozy-legendary-rainbow' : ''}`}
        onClick={() => {
          if (owned && penId !== 'chi') {
            handleTogglePen(penId);
          } else {
            soundEngine.play('click');
            setDetailPenId(penId);
          }
        }}
        style={{
          padding: 'var(--sp-2) var(--sp-3)',
          backgroundColor: !owned ? 'var(--band)' : inDeck ? 'var(--matcha-soft)' : 'var(--card)',
          opacity: !owned ? 0.55 : inDeck ? 1 : 0.88,
          borderStyle: !owned ? 'dashed' : undefined,
          borderColor: !owned ? 'var(--line-soft)' : undefined,
          outline: inDeck ? '2.5px solid var(--matcha)' : undefined,
          outlineOffset: inDeck ? '-4px' : undefined,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 6,
          cursor: 'pointer',
          position: 'relative',
          overflow: 'hidden',
          ...(owned && (isLegendary || def.rarity === 'epic')
            ? ({ '--cozy-rainbow-bg': inDeck ? 'var(--matcha-soft)' : 'var(--card)' } as React.CSSProperties)
            : {}),
        }}
      >
        {owned && <RaritySparkles rarity={def.rarity} />}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <div style={{ flexShrink: 0, display: 'inline-flex' }}>
              {owned ? (
                <PenIcon penId={penId} size={22} />
              ) : (
                <span
                  aria-hidden="true"
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 999,
                    border: '1.5px dashed var(--line-soft)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                    color: 'var(--ink-3)',
                  }}
                >
                  ?
                </span>
              )}
            </div>
            <span className={`cozy-badge cozy-badge--${def.rarity}`} style={{ fontSize: 10.5, padding: '1px 6px', gap: 3 }}>
              <RarityShapeIcon rarity={def.rarity} size={10} />
              {dict.rarities[def.rarity]}
            </span>
          </div>

          <button
            type="button"
            aria-label={`Info ${tr.name}`}
            title={`Info ${tr.name}`}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.play('click');
              setDetailPenId(penId);
            }}
            style={{
              minWidth: 44,
              minHeight: 44,
              width: 44,
              height: 44,
              margin: '-10px -10px -10px 0',
              border: 'none',
              background: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: 999,
                border: '1.5px solid var(--line-soft)',
                backgroundColor: 'var(--band)',
                color: 'var(--ink)',
                fontSize: 12,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              i
            </span>
          </button>
        </div>

        <strong
          className="text-ui"
          style={{
            fontWeight: 800,
            lineHeight: 1.25,
            color: !owned ? 'var(--ink-2)' : 'var(--ink)',
          }}
        >
          {tr.name}
        </strong>

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          {!owned ? (
            <span
              className="cozy-tag-info cozy-fixed-pill"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 800 }}
              title={dict.deck.lockedRollHint}
            >
              ?
            </span>
          ) : penId === 'chi' ? (
            <span
              className="cozy-tag-info cozy-fixed-pill"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, opacity: 0.9, fontSize: 11 }}
              title={language === 'vi' ? 'Cố định' : 'Fixed'}
            >
              <LockIcon />
              {language === 'vi' ? 'Cố định' : 'Fixed'}
            </span>
          ) : (
            <button
              type="button"
              className={`cozy-btn cozy-btn--sm ${inDeck ? 'cozy-btn--secondary' : 'cozy-btn--primary'}`}
              aria-label={inDeck ? dict.deck.removeFromDeck : dict.deck.addToDeck}
              title={inDeck ? dict.deck.removeFromDeck : dict.deck.addToDeck}
              onClick={(e) => {
                e.stopPropagation();
                handleTogglePen(penId);
              }}
              disabled={!inDeck && draftDeck.length >= DECK_SIZE}
              style={{
                minWidth: 44,
                minHeight: 44,
                padding: '4px 10px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {inDeck ? <IconRemovePen size={16} /> : <IconAddPen size={16} />}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="deck-page-wrap">
      <style>{`
        .deck-page-wrap {
          display: flex;
          flex-direction: column;
          gap: var(--sp-3);
          padding-bottom: 96px;
        }
        @media (min-width: 900px) {
          .deck-page-wrap {
            flex: 1;
            height: 100%;
            min-height: 0;
            padding-bottom: 0;
            overflow: hidden;
          }
        }
        .deck-rarity-chips {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .deck-rarity-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: var(--radius-pill);
          border: 1.5px solid var(--line-soft);
          background-color: var(--card);
          font-size: 12.5px;
          font-weight: 700;
          white-space: nowrap;
        }
        .deck-filter-row {
          display: flex;
          gap: 6px;
          flex-wrap: nowrap;
          overflow-x: auto;
          max-width: 100%;
          padding-bottom: 2px;
        }
        .deck-filter-row .cozy-btn {
          white-space: nowrap;
          flex-shrink: 0;
        }
        .deck-pen-desc {
          margin: 0;
          color: var(--ink-2);
          flex: 1;
        }
        .deck-collection-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: var(--sp-3);
        }
        .deck-two-col {
          display: grid;
          grid-template-columns: minmax(0, 1.45fr) minmax(356px, 1fr);
          gap: var(--sp-4);
          align-items: stretch;
          flex: 1;
          min-height: 0;
          overflow: hidden;
        }
        .deck-selected-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 6px;
        }
        .deck-selected-remove-btn {
          min-width: 44px;
          min-height: 44px;
          padding: 0;
          margin: -6px -4px -6px 0;
          font-size: 11px;
          flex-shrink: 0;
        }
        @media (max-width: 1180px) {
          .deck-selected-grid {
            grid-template-columns: 1fr;
          }
        }
        .deck-collection-panel {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        .deck-collection-scroll {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
        }
        .deck-active-panel {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        .deck-active-scroll {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
        }
        @media (max-width: 1120px) {
          .deck-collection-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 899px) {
          .deck-two-col {
            grid-template-columns: 1fr;
            overflow: visible;
            flex: initial;
          }
          .deck-collection-panel,
          .deck-collection-scroll,
          .deck-active-panel,
          .deck-active-scroll {
            overflow: visible;
          }
          .deck-selected-grid {
            grid-template-columns: 1fr;
            gap: 6px;
          }
          .deck-selected-remove-btn {
            min-height: 44px;
            min-width: 44px;
            padding: 0 12px;
            font-size: 12.5px;
          }
        }
        @media (max-width: 767px) {
          .deck-page-wrap {
            padding-bottom: 48px;
          }
          .deck-collection-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }
          .deck-pen-card {
            min-height: 76px;
            padding: 8px 8px 8px 10px !important;
            gap: 6px !important;
          }
        }
      `}</style>
      {/* Single Header & Compact Rarity Quota Row */}
      <section className="cozy-card" style={{ flexShrink: 0 }}>
        <div className="cozy-card-band" style={{ flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
          <div style={{ minWidth: 0, flex: '1 1 220px' }}>
            <h1 className="text-title">{dict.deck.title}</h1>
            <span className="text-caption">{formatDeckStructure(dict.deck.subtitle)}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`cozy-badge ${validation.valid ? 'cozy-badge--matcha' : 'cozy-badge--coral'}`}>
              {validation.valid ? dict.deck.validDeck : formatDeckStructure(dict.deck.invalidDeck)}
            </span>

            <button
              type="button"
              className="cozy-btn cozy-btn--sm cozy-btn--ghost"
              onClick={handleReset}
              style={{ whiteSpace: 'nowrap' }}
            >
              {dict.deck.resetStarter}
            </button>

            <button
              type="button"
              className={`cozy-btn cozy-btn--sm ${savedNotice ? 'cozy-btn--secondary' : 'cozy-btn--primary'}`}
              disabled={!validation.valid || !hasChanges}
              onClick={handleSave}
              title={disabledReason ?? undefined}
              style={{
                whiteSpace: 'nowrap',
                color: savedNotice ? 'var(--matcha)' : undefined,
                borderColor: savedNotice ? 'var(--matcha)' : undefined,
              }}
            >
              {savedNotice ? dict.deck.deckSaved : dict.deck.saveDeck}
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
        </div>

        <div className="cozy-card-body" style={{ padding: 'var(--sp-2) var(--sp-3)' }}>
          <div className="deck-rarity-chips">
            {RARITY_ORDER.map((rarity) => {
              const currentCount = validation.counts[rarity];
              const targetCount = DECK_STRUCTURE[rarity];
              const isExact = currentCount === targetCount;
              const isOver = currentCount > targetCount;
              return (
                <div
                  key={rarity}
                  className="deck-rarity-chip"
                  style={{
                    backgroundColor: isExact ? 'var(--active)' : isOver ? 'var(--danger)' : 'var(--card)',
                    borderColor: isOver ? 'var(--coral)' : isExact ? 'var(--matcha)' : RARITY_BORDER_COLOR[rarity],
                  }}
                >
                  <span className={`cozy-badge cozy-badge--${rarity}`} style={{ fontSize: 11, padding: '1px 7px', gap: 4 }}>
                    <RarityShapeIcon rarity={rarity} size={11} />
                    {dict.rarities[rarity]}
                  </span>
                  <span className="text-mono tabular-nums" style={{ fontSize: 13, fontWeight: 800 }}>
                    {currentCount}/{targetCount}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Two-column layout: Collection (left) & Active 12-Pen Deck (right) */}
      <div className="deck-two-col">
        {/* Left: Collection */}
        <section className="cozy-card deck-collection-panel">
          <div className="cozy-card-band" style={{ flexWrap: 'wrap', flexShrink: 0 }}>
            <h2 className="text-title">
              {dict.deck.collection} ({profile.collection.length}/{ALL_PEN_IDS.length})
            </h2>
            <div className="deck-filter-row cozy-chip-scroll">
              <button
                type="button"
                className={`cozy-btn cozy-btn--sm ${filterRarity === 'all' ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                onClick={() => {
                  soundEngine.play('click');
                  setFilterRarity('all');
                }}
              >
                {dict.deck.filterAll}
              </button>
              {RARITY_ORDER.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`cozy-btn cozy-btn--sm ${filterRarity === r ? 'cozy-btn--primary' : 'cozy-btn--secondary'}`}
                  onClick={() => {
                    soundEngine.play('click');
                    setFilterRarity(r);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <RarityShapeIcon rarity={r} size={12} />
                  {dict.rarities[r]}
                </button>
              ))}
            </div>
          </div>

          <div className="cozy-card-body deck-collection-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
            {filterRarity === 'all' ? (
              RARITY_ORDER.map((rarity) => {
                const allInGroup = ALL_PEN_IDS.filter((id) => PENS[id].rarity === rarity)
                  .sort((a, b) => Number(ownedSet.has(b)) - Number(ownedSet.has(a)));
                const ownedCount = allInGroup.filter((id) => ownedSet.has(id)).length;
                return (
                  <div key={rarity} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span className={`cozy-badge cozy-badge--${rarity}`} style={{ gap: 5 }}>
                        <RarityShapeIcon rarity={rarity} size={12} />
                        {dict.rarities[rarity]}
                      </span>
                      <span className="text-caption tabular-nums">
                        {ownedCount}/{allInGroup.length}
                      </span>
                    </div>
                    <div className="deck-collection-grid">
                      {allInGroup.map(renderPenCard)}
                    </div>
                  </div>
                );
              })
            ) : (
              (() => {
                const allInGroup = ALL_PEN_IDS.filter((id) => PENS[id].rarity === filterRarity);
                const ownedCount = allInGroup.filter((id) => ownedSet.has(id)).length;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span className={`cozy-badge cozy-badge--${filterRarity}`} style={{ gap: 5 }}>
                        <RarityShapeIcon rarity={filterRarity} size={12} />
                        {dict.rarities[filterRarity]}
                      </span>
                      <span className="text-caption tabular-nums">
                        {ownedCount}/{allInGroup.length}
                      </span>
                    </div>
                    <div className="deck-collection-grid">
                      {filteredCollection.map(renderPenCard)}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </section>

        {/* Right: Active 12-Pen Deck grouped by Rarity */}
        <section className="cozy-card deck-active-panel">
          <div className="cozy-card-band" style={{ flexWrap: 'nowrap', gap: 8, flexShrink: 0 }}>
            <h2 className="text-title" style={{ whiteSpace: 'nowrap', fontSize: 17 }}>
              {dict.deck.currentDeck} ({draftDeck.length}/{DECK_SIZE})
            </h2>
          </div>

          <div className="cozy-card-body deck-active-scroll" style={{ padding: 'var(--sp-2) var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
            <span className="text-caption">{formatDeckStructure(dict.deck.requirement)}</span>

            {RARITY_ORDER.map((rarity) => {
              const pensInGroup = draftDeck.filter((id) => PENS[id].rarity === rarity);
              const target = DECK_STRUCTURE[rarity];
              return (
                <div key={rarity} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={`cozy-badge cozy-badge--${rarity}`} style={{ fontSize: 11, padding: '1px 8px', gap: 4 }}>
                      <RarityShapeIcon rarity={rarity} size={11} />
                      {dict.rarities[rarity]}
                    </span>
                    <span className="text-mono" style={{ fontWeight: 700, fontSize: 12 }}>
                      {pensInGroup.length}/{target}
                    </span>
                  </div>

                  <div className="deck-selected-grid">
                    {pensInGroup.map((penId) => {
                      const tr = dict.pens[penId];
                      return (
                        <div
                          key={penId}
                          className={`cozy-tier-card--${rarity} ${rarity === 'legendary' ? 'cozy-legendary-rainbow' : ''}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 4,
                            padding: '4px 7px',
                            borderRadius: 'var(--radius-tile)',
                            backgroundColor: 'var(--input)',
                            minWidth: 0,
                            position: 'relative',
                            overflow: 'hidden',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                            <div style={{ flexShrink: 0, display: 'inline-flex' }}>
                              <PenIcon penId={penId} size={16} />
                            </div>
                            <strong
                              className="text-caption"
                              style={{
                                color: 'var(--ink)',
                                fontWeight: 800,
                                lineHeight: 1.2,
                                whiteSpace: 'normal',
                                wordBreak: 'break-word',
                              }}
                            >
                              {tr.name}
                            </strong>
                          </div>

                          {penId === 'chi' ? (
                            <span
                              className="cozy-tag-info cozy-fixed-pill"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                opacity: 0.9,
                                fontSize: 10.5,
                                padding: '1px 5px',
                              }}
                            >
                              <LockIcon />
                              {language === 'vi' ? 'Cố định' : 'Fixed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="cozy-btn cozy-btn--sm cozy-btn--secondary deck-selected-remove-btn"
                              aria-label={dict.deck.removeFromDeck}
                              title={dict.deck.removeFromDeck}
                              onClick={() => handleTogglePen(penId)}
                              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <IconRemovePen size={14} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Pen Detail Modal */}
      {detailPenId && (
        <div
          className="cozy-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={dict.pens[detailPenId].name}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundEngine.play('click');
              setDetailPenId(null);
            }
          }}
        >
          <div
            className={`cozy-modal ${PENS[detailPenId].rarity === 'legendary' ? 'cozy-legendary-rainbow' : ''}`}
            style={{ maxWidth: 400 }}
          >
            <div className="cozy-card-band">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <PenIcon penId={detailPenId} size={24} />
                <h3 className="text-title">{dict.pens[detailPenId].name}</h3>
              </div>
              <button
                type="button"
                className="cozy-btn cozy-btn--sm cozy-btn--secondary"
                onClick={() => {
                  soundEngine.play('click');
                  setDetailPenId(null);
                }}
              >
                {dict.app.close}
              </button>
            </div>
            <div className="cozy-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`cozy-badge cozy-badge--${PENS[detailPenId].rarity}`} style={{ gap: 5 }}>
                    <RarityShapeIcon rarity={PENS[detailPenId].rarity} size={13} />
                    {dict.rarities[PENS[detailPenId].rarity]}
                  </span>
                  <PenMetaBadges penId={detailPenId} lang={language} />
                </div>
                <PenEffectMiniGrid penId={detailPenId} size={68} />
              </div>
              <p className="text-body" style={{ margin: 0 }}>
                {dict.pens[detailPenId].effect}
              </p>

              {PENS[detailPenId].counteredBy.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    paddingTop: 'var(--sp-2)',
                    borderTop: '1.5px dashed var(--line-soft)',
                  }}
                >
                  <span
                    className="text-caption"
                    style={{
                      fontWeight: 800,
                      color: 'var(--ink-2)',
                    }}
                  >
                    {language === 'vi' ? 'Khắc chế bởi' : 'Countered by'}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {PENS[detailPenId].counteredBy.map((counterId) => {
                      const counterDef = PENS[counterId];
                      const counterTr = dict.pens[counterId];
                      return (
                        <button
                          key={counterId}
                          type="button"
                          className={`cozy-counter-chip cozy-badge--${counterDef.rarity}`}
                          onClick={() => {
                            soundEngine.play('click');
                            setDetailPenId(counterId);
                          }}
                          title={counterTr.effect}
                        >
                          <PenIcon penId={counterId} size={16} />
                          <span>{counterTr.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
