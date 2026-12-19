import React, { useEffect, useRef, useState } from 'react';
import { formatScaledUnits, MiningTier, toScaledUnits } from '../shared/constants';

interface CrtBalanceDisplayProps {
  formattedValue: string;
  units?: bigint;
  tier?: MiningTier;
  loading?: boolean;
  reducedMotion?: boolean;
  rewardPulseKey?: number;
  lastRewardAmount?: number;
  className?: string;
  showUnit?: boolean;
  unitClassName?: string;
  testId?: string;
}

const DISCRETE_JUMP_THRESHOLD_UNITS = 10_000_000_000n; // 0.01 CRT at 10^12 scale
const ANIM_DURATION_MS = 420;

const LAST_DIGIT_TIER_COLOR: Record<MiningTier, string> = {
  plus2: 'text-red-500',
  plus5: 'text-emerald-400',
  plus10: 'text-[#facc15]',
};

function parseFormattedToUnits(raw: string): bigint {
  const num = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(num)) return 0n;
  return toScaledUnits(num);
}

/**
 * Displays CRT balance as strictly ONE continuous numerical value with exact 9-decimal
 * precision and smooth upward count-up interpolation using BigInt arithmetic.
 * Renders as a single pure-white prefix text node plus ONLY the final displayed digit
 * in the active mining tier colour (Plus 2: Red, Plus 5: Green, Plus 10: Gold/Yellow).
 */
export const CrtBalanceDisplay: React.FC<CrtBalanceDisplayProps> = ({
  formattedValue,
  units,
  tier = 'plus2',
  loading = false,
  reducedMotion = false,
  className = 'font-mono-tabular text-[22px] sm:text-[28px] md:text-[32px] font-extrabold text-white tracking-tight leading-none',
  showUnit = true,
  unitClassName = 'text-xs sm:text-sm font-extrabold text-[#f5b726] shrink-0',
  testId = 'live-crt-balance',
}) => {
  const targetUnits = units !== undefined ? units : parseFormattedToUnits(formattedValue);
  const targetUnitsRef = useRef<bigint>(targetUnits);
  const displayUnitsRef = useRef<bigint>(targetUnits);
  const animStartUnitsRef = useRef<bigint>(targetUnits);
  const animStartMsRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const [displayedText, setDisplayedText] = useState<string>(
    units !== undefined ? formatScaledUnits(units, 9) : formattedValue
  );

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Smoothly interpolate upward on discrete rewards (>= 0.01 CRT) without interrupting
  // an active count-up animation when tiny 1-second auto-mining ticks arrive.
  useEffect(() => {
    const prevDisplayedUnits = displayUnitsRef.current;
    const prevTargetUnits = targetUnitsRef.current;
    targetUnitsRef.current = targetUnits;
    const nextExactText = units !== undefined ? formatScaledUnits(targetUnits, 9) : formattedValue;

    if (prevDisplayedUnits === targetUnits && rafRef.current === null) {
      setDisplayedText((curr) => (curr === nextExactText ? curr : nextExactText));
      return;
    }

    const deltaFromTarget = targetUnits - prevTargetUnits;
    const deltaFromDisplayed = targetUnits - prevDisplayedUnits;

    // Never allow instant visual backward flicker from stale data; snap only on real downward correction
    if (reducedMotion || prevDisplayedUnits === 0n) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      displayUnitsRef.current = targetUnits;
      setDisplayedText(nextExactText);
      return;
    }

    // If a count-up animation is already running and only a tiny tick arrived, let the active
    // animation finish smoothly toward the updated targetUnitsRef.current without restarting it.
    if (rafRef.current !== null && deltaFromTarget >= 0n && deltaFromTarget < DISCRETE_JUMP_THRESHOLD_UNITS) {
      return;
    }

    const isDiscreteIncrease = deltaFromDisplayed >= DISCRETE_JUMP_THRESHOLD_UNITS;
    if (!isDiscreteIncrease) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      displayUnitsRef.current = targetUnits;
      setDisplayedText(nextExactText);
      return;
    }

    animStartUnitsRef.current = prevDisplayedUnits;
    animStartMsRef.current = performance.now();

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    const step = (now: number) => {
      const progress = Math.min(1, (now - animStartMsRef.current) / ANIM_DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      const scaledProgress = BigInt(Math.round(eased * 10_000));
      const endUnits = targetUnitsRef.current;
      const startUnits = animStartUnitsRef.current;
      const totalDelta = endUnits - startUnits;
      const current =
        progress >= 1 || totalDelta <= 0n
          ? endUnits
          : startUnits + (totalDelta * scaledProgress) / 10_000n;

      displayUnitsRef.current = current;
      setDisplayedText(formatScaledUnits(current, 9));

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [targetUnits, formattedValue, units, reducedMotion]);

  if (loading) {
    return (
      <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <span data-testid={testId} className={className}>
          Loading…
        </span>
      </div>
    );
  }

  const lastDigitColor = LAST_DIGIT_TIER_COLOR[tier] || LAST_DIGIT_TIER_COLOR.plus2;
  const safeText = displayedText || '0.000000000';
  const lastChar = safeText.slice(-1);
  const hasTrailingDigit = lastChar >= '0' && lastChar <= '9';
  const whitePrefix = hasTrailingDigit ? safeText.slice(0, -1) : safeText;

  return (
    <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span
        data-testid={testId}
        data-active-tier={tier}
        aria-label={`${safeText} CRT`}
        className={`${className} whitespace-nowrap`}
      >
        <span className="text-white">{whitePrefix}</span>
        {hasTrailingDigit && <span className={lastDigitColor}>{lastChar}</span>}
      </span>
      {showUnit && <span className={unitClassName}>CRT</span>}
    </div>
  );
};
