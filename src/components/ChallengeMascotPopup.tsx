import React, { useEffect } from 'react';
import { Coins, X } from 'lucide-react';
import { PEPE_CRYPTO_MASCOT_IMG, PEPE_CRYPTO_MASCOT_SAD_IMG } from '../lib/cardVisuals';

export interface ChallengePopupData {
  outcome: 'won' | 'lost';
  challengeName: string;
  selectedAnswer: string;
  correctAnswer: string;
  awardedCrt: number;
  summaryText?: string;
}

interface ChallengeMascotPopupProps {
  result: ChallengePopupData | null;
  reducedMotion?: boolean;
  onComplete: () => void;
  autoCloseMs?: number;
}

const GOLD_PARTICLES: Array<{ px: string; py: string; delay: string; left: string; top: string }> = [
  { px: '-58px', py: '-64px', delay: '0s', left: '26%', top: '36%' },
  { px: '62px', py: '-68px', delay: '0.15s', left: '72%', top: '34%' },
  { px: '-70px', py: '-22px', delay: '0.28s', left: '18%', top: '54%' },
  { px: '74px', py: '-26px', delay: '0.1s', left: '80%', top: '52%' },
  { px: '0px', py: '-78px', delay: '0.22s', left: '50%', top: '18%' },
  { px: '-40px', py: '42px', delay: '0.32s', left: '28%', top: '70%' },
  { px: '44px', py: '44px', delay: '0.18s', left: '70%', top: '72%' },
];

export const ChallengeMascotPopup: React.FC<ChallengeMascotPopupProps> = ({
  result,
  reducedMotion = false,
  onComplete,
  autoCloseMs = 1850,
}) => {
  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => {
      onComplete();
    }, autoCloseMs);
    return () => window.clearTimeout(timer);
  }, [result, autoCloseMs, onComplete]);

  if (!result) return null;

  const isWin = result.outcome === 'won';

  return (
    <div
      role="status"
      aria-live="assertive"
      onClick={onComplete}
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/82 backdrop-blur-sm cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-sm overflow-hidden rounded-3xl p-6 text-center shadow-2xl ${
          !reducedMotion ? 'animate-celebrate-pop' : ''
        } ${
          isWin
            ? 'bg-gradient-to-b from-[#1e1505] via-[#0e0b06] to-[#080704] border-2 border-[#f5b726] shadow-[0_0_52px_rgba(245,183,38,0.45)]'
            : `bg-gradient-to-b from-[#210909] via-[#100807] to-[#080605] border-2 border-red-500/85 shadow-[0_0_46px_rgba(239,68,68,0.38)] ${
                !reducedMotion ? 'animate-candle-boom-shake' : ''
              }`
        }`}
      >
        <button
          type="button"
          onClick={onComplete}
          aria-label="Close result popup"
          className="absolute top-3 right-3 z-20 w-8 h-8 rounded-lg bg-black/60 border border-stone-700/80 flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Gold floating particles on win / red shockwave ring on loss */}
        {isWin && !reducedMotion && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {GOLD_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                className="animate-gold-particle absolute w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#fef08a] to-[#f5b726] shadow-[0_0_10px_rgba(245,183,38,0.95)]"
                style={
                  {
                    left: p.left,
                    top: p.top,
                    animationDelay: p.delay,
                    '--px': p.px,
                    '--py': p.py,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {!isWin && !reducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border-2 border-red-500/80 animate-loss-shockwave"
          />
        )}

        {/* Original Crypto Frog Mascot Portrait (Happy on Win / Gentle Sad on Loss) */}
        <div className="relative z-10 mx-auto w-28 h-28 flex items-center justify-center mb-3">
          {isWin && (
            <div
              aria-hidden="true"
              className={`absolute inset-0 rounded-full border-2 border-dashed border-[#fde68a]/65 ${
                !reducedMotion ? 'animate-victory-halo' : ''
              }`}
            />
          )}
          <div
            className={`relative w-24 h-24 rounded-full overflow-hidden border-2 ${
              !reducedMotion && isWin ? 'animate-frog-celebrate' : ''
            } ${
              isWin
                ? 'border-[#fde68a] shadow-[0_0_30px_rgba(245,183,38,0.65)]'
                : 'border-red-500/80 shadow-[0_0_24px_rgba(239,68,68,0.45)]'
            }`}
          >
            <img
              src={isWin ? PEPE_CRYPTO_MASCOT_IMG : PEPE_CRYPTO_MASCOT_SAD_IMG}
              alt={isWin ? 'Happy Coins Rise crypto mascot' : 'Disappointed Coins Rise crypto mascot'}
              className="w-full h-full object-cover"
            />
          </div>

          {isWin && (
            <div
              className={`absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-gradient-to-br from-[#fef08a] to-[#d97706] border-2 border-[#0e0b06] flex items-center justify-center shadow-[0_0_16px_rgba(245,183,38,0.8)] ${
                !reducedMotion ? 'animate-coin-spin' : ''
              }`}
            >
              <Coins className="w-4 h-4 text-black" />
            </div>
          )}
        </div>

        <div className="relative z-10 space-y-2">
          {isWin ? (
            <>
              <div className="font-display text-xl font-extrabold tracking-wide text-[#fde68a]">
                EXCELLENT! YOU WON!
              </div>
              <div className="font-mono-tabular text-3xl font-black text-emerald-400 drop-shadow-[0_2px_12px_rgba(34,197,94,0.45)]">
                +{result.awardedCrt || 5} CRT
              </div>
              <p className="text-xs font-medium text-stone-200">
                Your CRT balance has been updated.
              </p>
            </>
          ) : (
            <>
              <div className="font-display text-xl font-extrabold tracking-wide text-red-400">
                NOT THIS TIME!
              </div>
              <div className="font-mono-tabular text-lg font-black text-stone-200">
                0 CRT EARNED
              </div>
              <p className="text-xs font-medium text-stone-300">
                Better luck on the next round.
              </p>
            </>
          )}

          <div className="mt-2 rounded-xl bg-black/55 border border-stone-800 px-3 py-2 text-[11px] text-stone-300 flex items-center justify-between gap-2">
            <span>
              Your Pick:{' '}
              <strong className="text-white font-bold">{result.selectedAnswer}</strong>
            </span>
            <span>
              Winner:{' '}
              <strong className={isWin ? 'text-[#fde68a]' : 'text-emerald-300'}>
                {result.correctAnswer}
              </strong>
            </span>
          </div>

          {result.summaryText && (
            <div className="text-[11px] text-stone-400">{result.summaryText}</div>
          )}

          {/* Progress bar showing fast ~1.8s auto-return to next round */}
          <div className="pt-1.5">
            <div className="text-[10px] text-stone-400 mb-1">
              Loading next round automatically…
            </div>
            <div className="h-1 w-full rounded-full bg-stone-800 overflow-hidden">
              <div
                className={`h-full ${isWin ? 'bg-[#f5b726]' : 'bg-red-500'}`}
                style={{
                  width: '100%',
                  transition: `width ${autoCloseMs}ms linear`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
