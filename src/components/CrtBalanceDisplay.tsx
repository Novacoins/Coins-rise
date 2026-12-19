import React, { useEffect, useRef, useState } from 'react';

interface CrtBalanceDisplayProps {
  formattedValue: string;
  loading?: boolean;
  reducedMotion?: boolean;
  rewardPulseKey?: number;
  lastRewardAmount?: number;
  className?: string;
  showUnit?: boolean;
  unitClassName?: string;
  testId?: string;
}

/**
 * Displays CRT decimal balance with exact precision and animates ONLY newly changed
 * characters cleanly from the right-hand side (never jumping or resetting from the left).
 */
export const CrtBalanceDisplay: React.FC<CrtBalanceDisplayProps> = ({
  formattedValue,
  loading = false,
  reducedMotion = false,
  rewardPulseKey = 0,
  lastRewardAmount = 0,
  className = 'font-mono-tabular text-[22px] sm:text-[28px] md:text-[32px] font-extrabold text-white tracking-tight leading-none',
  showUnit = true,
  unitClassName = 'text-xs sm:text-sm font-extrabold text-[#f5b726] shrink-0',
  testId = 'live-crt-balance',
}) => {
  const prevValueRef = useRef<string>(formattedValue);
  const [changedFromRightMask, setChangedFromRightMask] = useState<Set<number>>(new Set());
  const [highlightBurst, setHighlightBurst] = useState(false);

  useEffect(() => {
    const prev = prevValueRef.current;
    if (prev === formattedValue) return;

    const nextChars = formattedValue.split('');
    const prevChars = prev.split('');
    const nextLen = nextChars.length;
    const prevLen = prevChars.length;

    const changedRightIndices = new Set<number>();
    const maxLen = Math.max(nextLen, prevLen);
    for (let rightIdx = 0; rightIdx < maxLen; rightIdx++) {
      const nextChar = nextChars[nextLen - 1 - rightIdx];
      const prevChar = prevChars[prevLen - 1 - rightIdx];
      if (nextChar !== prevChar && nextChar !== undefined) {
        changedRightIndices.add(rightIdx);
      }
    }

    prevValueRef.current = formattedValue;
    if (changedRightIndices.size > 0 && !reducedMotion) {
      setChangedFromRightMask(changedRightIndices);
      // Major discrete reward (more than tiny per-second mining fractional change)
      if (changedRightIndices.size >= 4 || lastRewardAmount >= 0.01) {
        setHighlightBurst(true);
      }
      const clearTimer = window.setTimeout(() => {
        setChangedFromRightMask(new Set());
        setHighlightBurst(false);
      }, 620);
      return () => window.clearTimeout(clearTimer);
    }
  }, [formattedValue, reducedMotion, lastRewardAmount]);

  useEffect(() => {
    if (!rewardPulseKey || reducedMotion) return;
    setHighlightBurst(true);
    const t = window.setTimeout(() => setHighlightBurst(false), 900);
    return () => window.clearTimeout(t);
  }, [rewardPulseKey, reducedMotion]);

  if (loading) {
    return (
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span data-testid={testId} className={className}>
          Loading…
        </span>
      </div>
    );
  }

  const chars = formattedValue.split('');
  const totalLen = chars.length;

  return (
    <div className="inline-flex items-baseline gap-1.5 flex-wrap">
      <span
        data-testid={testId}
        aria-label={`${formattedValue} CRT`}
        className={`${className} inline-flex items-baseline ${
          highlightBurst ? 'text-[#fef08a] drop-shadow-[0_0_12px_rgba(245,183,38,0.65)]' : ''
        } transition-colors duration-300`}
      >
        {chars.map((ch, idx) => {
          const rightIdx = totalLen - 1 - idx;
          const isChanged = changedFromRightMask.has(rightIdx);
          const isTrailingFraction = rightIdx < 9 && ch !== '.';

          return (
            <span
              key={`pos-${rightIdx}`}
              style={
                isChanged && !reducedMotion
                  ? ({ animationDelay: `${Math.min(rightIdx, 8) * 16}ms` } as React.CSSProperties)
                  : undefined
              }
              className={`inline-block ${
                isChanged && !reducedMotion
                  ? 'animate-crt-digit-tick text-emerald-300'
                  : isTrailingFraction && highlightBurst
                  ? 'text-[#fde68a]'
                  : ''
              }`}
            >
              {ch}
            </span>
          );
        })}
      </span>
      {showUnit && <span className={unitClassName}>CRT</span>}
    </div>
  );
};
