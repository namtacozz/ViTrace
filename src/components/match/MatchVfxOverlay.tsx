import React from 'react';
import { createPortal } from 'react-dom';
import type { PenId, PenRarity } from '../../config/pens';
import { useTheme } from '../layout/ThemeContext';
import { PlayerShapeBadge } from '../board/GameBoard';
import { PenIcon, RarityShapeIcon } from '../common/PenVisuals';
import { RaritySparkles } from '../common/RaritySparkles';

export interface LegendaryDrawAlertItem {
  id: string;
  playerName: string;
  seatIndex: number;
  penId: PenId;
  rarity?: 'epic' | 'legendary';
}

export interface PenCastCalloutItem {
  id: string;
  playerName: string;
  seatIndex: number;
  penId: PenId;
  rarity: PenRarity;
}

export interface MatchVfxOverlayProps {
  legendaryAlerts: LegendaryDrawAlertItem[];
  castCallouts: PenCastCalloutItem[];
}

export const MatchVfxOverlay: React.FC<MatchVfxOverlayProps> = ({
  legendaryAlerts,
  castCallouts,
}) => {
  const { dict, language } = useTheme();
  if (typeof document === 'undefined') return null;
  if (legendaryAlerts.length === 0 && castCallouts.length === 0) return null;

  const topLegend = legendaryAlerts[0] ?? null;
  const topCast = castCallouts[0] ?? null;
  const isEpicAlert = topLegend?.rarity === 'epic';

  return createPortal(
    <>
      {topLegend && (
        <div
          key={topLegend.id}
          className={`match-legendary-banner ${isEpicAlert ? 'cozy-tier-card--epic' : 'cozy-tier-card--legendary cozy-legendary-rainbow'}`}
          role="status"
          aria-live="polite"
          style={
            isEpicAlert
              ? { backgroundColor: 'var(--epic-soft)', borderColor: 'var(--epic)' }
              : ({ '--cozy-rainbow-bg': 'var(--threshold)' } as React.CSSProperties)
          }
        >
          <RaritySparkles rarity={isEpicAlert ? 'epic' : 'legendary'} />
          <PlayerShapeBadge seatIndex={topLegend.seatIndex} size={18} />
          <PenIcon penId={topLegend.penId} size={22} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, zIndex: 2 }}>
            <span className="text-caption" style={{ fontWeight: 900, color: 'var(--ink)', lineHeight: 1.2 }}>
              {isEpicAlert
                ? language === 'vi'
                  ? `${topLegend.playerName} vừa bốc Sử thi!`
                  : `${topLegend.playerName} drew an Epic!`
                : dict.match.legendaryDrawnBanner.replace('{player}', topLegend.playerName)}
            </span>
            <span className="text-caption" style={{ fontWeight: 800, color: 'var(--ink-2)', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <RarityShapeIcon rarity={isEpicAlert ? 'epic' : 'legendary'} size={9} />
              {dict.pens[topLegend.penId].name}
            </span>
          </div>
        </div>
      )}

      {topCast && (
        <div
          key={topCast.id}
          className={`match-cast-callout cozy-tier-card--${topCast.rarity}${topCast.rarity === 'legendary' ? ' cozy-legendary-rainbow' : ''}`}
          aria-hidden="true"
          style={
            topCast.rarity === 'legendary' || topCast.rarity === 'epic'
              ? ({ '--cozy-rainbow-bg': 'var(--card)' } as React.CSSProperties)
              : undefined
          }
        >
          <PlayerShapeBadge seatIndex={topCast.seatIndex} size={14} />
          <PenIcon penId={topCast.penId} size={18} />
          <span className="text-caption" style={{ fontWeight: 800, color: 'var(--ink)' }}>
            {dict.match.penCastBanner
              .replace('{player}', topCast.playerName)
              .replace('{pen}', dict.pens[topCast.penId].name)}
          </span>
        </div>
      )}
    </>,
    document.body
  );
};
