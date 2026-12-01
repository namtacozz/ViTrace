import React from 'react';
import { PENS, type PenId } from '../../config/pens';
import { soundEngine } from '../../audio/soundEngine';
import { PenIcon, PenMetaBadges } from '../common/PenVisuals';
import { RaritySparkles } from '../common/RaritySparkles';
import { useTheme } from '../layout/ThemeContext';

export interface ActionChoiceModalProps {
  open: boolean;
  canMove: boolean;
  currentPenId: PenId;
  onChooseMove: () => void;
  onChooseDraw: () => void;
}

export const ActionChoiceModal: React.FC<ActionChoiceModalProps> = ({
  open,
  canMove,
  currentPenId,
  onChooseMove,
  onChooseDraw,
}) => {
  const { dict, language } = useTheme();
  if (!open) return null;

  const penT = dict.pens[currentPenId];
  const penRarity = PENS[currentPenId]?.rarity ?? 'common';
  const isLegendaryPen = penRarity === 'legendary';

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={dict.match.actionChoiceTitle}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 25,
        backgroundColor: 'var(--backdrop)',
        borderRadius: 'var(--radius-card)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        gap: '12px',
      }}
    >
      <div
        className="cozy-card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '16px',
          backgroundColor: 'var(--card)',
          border: 'var(--stroke-hud) solid var(--line)',
          boxShadow: '0 4px 0 var(--line-soft)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <h3 className="text-title" style={{ margin: 0, textAlign: 'center', fontSize: '17px' }}>
          {dict.match.actionChoiceTitle}
        </h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '10px',
          }}
        >
          {/* Card 1: Move (Đi) */}
          <button
            type="button"
            disabled={!canMove}
            onClick={() => {
              soundEngine.play('click');
              onChooseMove();
            }}
            className="cozy-card"
            style={{
              minHeight: '112px',
              padding: '14px 10px',
              backgroundColor: canMove ? 'var(--active)' : 'var(--band)',
              border: `2.5px solid ${canMove ? 'var(--matcha)' : 'var(--line-soft)'}`,
              borderRadius: 'var(--radius-tile)',
              boxShadow: canMove ? '0 3px 0 var(--line-soft)' : 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: canMove ? 'pointer' : 'not-allowed',
              opacity: canMove ? 1 : 0.55,
              color: 'var(--ink)',
            }}
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 19V5" />
              <path d="M5 12l7-7 7 7" />
            </svg>
            <span className="text-ui" style={{ fontWeight: 900, fontSize: '16px' }}>
              {dict.match.moveAction}
            </span>
            <span className="text-caption" style={{ color: 'var(--ink-2)', textAlign: 'center', lineHeight: 1.25 }}>
              {dict.match.actionChoiceMoveDesc}
            </span>
          </button>

          {/* Card 2: Draw (Vẽ) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onChooseDraw();
            }}
            className={`cozy-card cozy-tier-card--${penRarity}${isLegendaryPen ? ' cozy-legendary-rainbow' : ''}`}
            style={{
              minHeight: '112px',
              padding: '14px 10px',
              backgroundColor: 'var(--threshold)',
              borderRadius: 'var(--radius-tile)',
              boxShadow: '0 3px 0 var(--line-soft)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer',
              color: 'var(--ink)',
              ...(isLegendaryPen || penRarity === 'epic'
                ? ({ '--cozy-rainbow-bg': 'var(--threshold)' } as React.CSSProperties)
                : {}),
            }}
          >
            <RaritySparkles rarity={penRarity} />
            <PenIcon penId={currentPenId} size={28} />
            <span className="text-ui" style={{ fontWeight: 900, fontSize: '16px' }}>
              {dict.match.drawAction} ({penT.name})
            </span>
            <PenMetaBadges penId={currentPenId} lang={language} compact />
            <span
              className="text-caption"
              title={penT.effect}
              style={{
                color: 'var(--ink-2)',
                textAlign: 'center',
                lineHeight: 1.3,
                fontSize: '11.5px',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {penT.effect || dict.match.actionChoiceDrawDesc}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
