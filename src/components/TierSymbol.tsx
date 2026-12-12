import React from 'react';
import { MiningTier } from '../shared/constants';

interface TierSymbolProps {
  tier: MiningTier;
  active?: boolean;
  size?: number;
  className?: string;
}

export const TierSymbol: React.FC<TierSymbolProps> = ({
  tier,
  active = false,
  size = 22,
  className = '',
}) => {
  const animClass = active
    ? tier === 'plus2'
      ? 'animate-tier-red'
      : tier === 'plus5'
      ? 'animate-tier-green'
      : 'animate-tier-gold'
    : '';

  if (tier === 'plus2') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-label="Plus 2 Red Circle"
        className={`${animClass} ${className}`}
      >
        <circle
          cx="12"
          cy="12"
          r="8.5"
          stroke="#ef4444"
          strokeWidth="2.6"
          fill={active ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.06)'}
        />
      </svg>
    );
  }

  if (tier === 'plus5') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-label="Plus 5 Green Triangle"
        className={`${animClass} ${className}`}
      >
        <path
          d="M12 4L20.5 19H3.5L12 4Z"
          stroke="#22c55e"
          strokeWidth="2.4"
          strokeLinejoin="round"
          fill={active ? 'rgba(34,197,94,0.2)' : 'rgba(34,197,94,0.06)'}
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-label="Plus 10 Gold Star"
      className={`${animClass} ${className}`}
    >
      <path
        d="M12 2.8L14.85 8.58L21.22 9.51L16.61 14L17.7 20.34L12 17.35L6.3 20.34L7.39 14L2.78 9.51L9.15 8.58L12 2.8Z"
        stroke="#f5b726"
        strokeWidth="2"
        strokeLinejoin="round"
        fill={active ? 'rgba(245,183,38,0.35)' : 'rgba(245,183,38,0.1)'}
      />
    </svg>
  );
};
