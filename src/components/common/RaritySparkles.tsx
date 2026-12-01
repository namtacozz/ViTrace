import React from 'react';
import type { PenRarity } from '../../config/pens';

interface SparkleSpec {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  size: number;
  delay: string;
  color: string;
}

const EPIC_SPARKLES: SparkleSpec[] = [
  { top: '8%', left: '10%', size: 11, delay: '0s', color: 'var(--honey)' },
  { top: '14%', right: '10%', size: 9, delay: '0.55s', color: 'var(--epic)' },
  { bottom: '12%', right: '14%', size: 10, delay: '1.1s', color: 'var(--honey)' },
];

const LEGENDARY_SPARKLES: SparkleSpec[] = [
  { top: '7%', left: '9%', size: 13, delay: '0s', color: 'var(--honey)' },
  { top: '11%', right: '9%', size: 11, delay: '0.35s', color: 'var(--coral)' },
  { top: '44%', left: '5%', size: 9, delay: '0.7s', color: 'var(--sky)' },
  { top: '48%', right: '6%', size: 10, delay: '1.05s', color: 'var(--lav)' },
  { bottom: '10%', left: '13%', size: 11, delay: '0.5s', color: 'var(--matcha)' },
  { bottom: '9%', right: '12%', size: 12, delay: '1.35s', color: 'var(--honey)' },
];

export const RaritySparkles: React.FC<{ rarity: PenRarity }> = ({ rarity }) => {
  if (rarity !== 'epic' && rarity !== 'legendary') return null;
  const specs = rarity === 'legendary' ? LEGENDARY_SPARKLES : EPIC_SPARKLES;

  return (
    <span className="rarity-sparkle-layer" aria-hidden="true">
      {specs.map((sp, idx) => (
        <svg
          key={idx}
          className="rarity-sparkle-star"
          width={sp.size}
          height={sp.size}
          viewBox="0 0 24 24"
          style={{
            top: sp.top,
            bottom: sp.bottom,
            left: sp.left,
            right: sp.right,
            animationDelay: sp.delay,
          }}
        >
          <path
            d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4Z"
            fill={sp.color}
            stroke="var(--ink)"
            strokeWidth="1.2"
          />
        </svg>
      ))}
    </span>
  );
};
