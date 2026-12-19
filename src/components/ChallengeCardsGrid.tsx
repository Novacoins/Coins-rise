import React from 'react';
import { BarChart3, Coins, Waves } from 'lucide-react';
import {
  MARKET_CHALLENGES_CATALOG,
  MarketChallengeId,
  PageRoute,
} from '../shared/constants';
import { CARD_VISUALS } from '../lib/cardVisuals';

export interface ChallengeDailyProgressItem {
  challengeId: MarketChallengeId;
  dailyUsed: number;
  dailyLimit: number;
  remainingToday: number;
  totalWins: number;
}

interface ChallengeCardsGridProps {
  onSelectChallenge: (route: PageRoute) => void;
  statsByChallenge?: Record<string, ChallengeDailyProgressItem>;
  reducedMotion?: boolean;
}

const CHALLENGE_ICONS: Record<MarketChallengeId, React.FC<{ className?: string }>> = {
  three_colour_race: BarChart3,
  market_wave: Waves,
};

const MiniChallengePreview: React.FC<{
  id: MarketChallengeId;
  reducedMotion?: boolean;
}> = ({ id, reducedMotion }) => {
  if (id === 'three_colour_race') {
    return (
      <div className="w-full h-11 flex items-end justify-center gap-4 px-4 py-1" aria-hidden="true">
        <div
          className={`w-6 h-6 rounded-t-md bg-gradient-to-t from-emerald-800 via-emerald-500 to-emerald-300 shadow-[0_0_12px_rgba(34,197,94,0.55)] ${
            !reducedMotion ? 'animate-candle-live' : ''
          }`}
          style={{ '--cdur': '2.4s', '--cdelay': '0s' } as React.CSSProperties}
        />
        <div
          className={`w-6 h-4 rounded-t-md bg-gradient-to-t from-red-800 via-red-500 to-red-300 shadow-[0_0_10px_rgba(239,68,68,0.5)] ${
            !reducedMotion ? 'animate-candle-live' : ''
          }`}
          style={{ '--cdur': '2.1s', '--cdelay': '0.3s' } as React.CSSProperties}
        />
        <div
          className={`w-6 h-9 rounded-t-md bg-gradient-to-t from-amber-700 via-[#f5b726] to-[#fef08a] shadow-[0_0_14px_rgba(245,183,38,0.7)] ${
            !reducedMotion ? 'animate-candle-live' : ''
          }`}
          style={{ '--cdur': '2.7s', '--cdelay': '0.15s' } as React.CSSProperties}
        />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 120 42" className="w-full h-11" aria-hidden="true">
      <path
        d="M4 27 Q30 13 60 25 T116 17"
        fill="none"
        stroke="#ef4444"
        strokeWidth="2"
        opacity="0.85"
      />
      <path
        d="M4 22 Q34 8 64 22 T116 11"
        fill="none"
        stroke="#22c55e"
        strokeWidth="2.2"
        opacity="0.92"
      />
      <path
        d="M4 29 Q38 4 68 20 T116 7"
        fill="none"
        stroke="#f5b726"
        strokeWidth="2.5"
      />
      <circle cx="38" cy="14" r="2.2" fill="#fde68a" />
      <circle cx="96" cy="11" r="2.2" fill="#4ade80" />
    </svg>
  );
};

export const ChallengeCardsGrid: React.FC<ChallengeCardsGridProps> = ({
  onSelectChallenge,
  statsByChallenge,
  reducedMotion = false,
}) => {
  return (
    <section className="rounded-2xl bg-[#0e0c08] border border-[#f5b726]/40 p-4 sm:p-5 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#f5b726]">
            MARKET CHALLENGES
          </h2>
          <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded-md px-2 py-0.5 font-mono-tabular">
            +5 CRT / WIN
          </span>
        </div>
        <p className="text-xs text-stone-300 leading-relaxed">
          Two cinematic market challenges — read real-time column strength or fluid wave crests to earn +5 CRT.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {MARKET_CHALLENGES_CATALOG.map((challenge) => {
          const Icon = CHALLENGE_ICONS[challenge.id];
          const progress = statsByChallenge?.[challenge.id];
          const dailyUsed = progress ? progress.dailyUsed : 0;
          const dailyLimit = progress ? progress.dailyLimit : challenge.dailyLimit;

          return (
            <div
              key={challenge.id}
              onClick={() => onSelectChallenge(challenge.route)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectChallenge(challenge.route);
                }
              }}
              className="group relative overflow-hidden rounded-xl border border-[#f5b726]/50 bg-[#120e07] p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[#f5b726] shadow-[0_8px_24px_rgba(0,0,0,0.5)] focus-visible:outline-2 focus-visible:outline-[#f5b726] focus-visible:outline-offset-2"
            >
              <img
                src={CARD_VISUALS.financialCharts}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-18 group-hover:scale-105 transition-transform duration-300"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-[#110d07]/85 to-black/95"
              />

              <div className="relative z-10 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center border border-[#f5b726]/45 bg-black/75 shrink-0"
                      style={{ color: challenge.accentHex }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#fde68a] leading-snug">
                      {challenge.title}
                    </h3>
                  </div>

                  <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#f5b726]/15 border border-[#f5b726]/55 px-2 py-0.5 text-[10px] font-bold text-[#fde68a] font-mono-tabular">
                    <Coins className="w-3 h-3" />+{challenge.rewardCrt} CRT
                  </span>
                </div>

                {/* Live Mini Visual Preview */}
                <div className="rounded-lg bg-black/70 border border-stone-800/90 px-2.5 py-1.5">
                  <MiniChallengePreview id={challenge.id} reducedMotion={reducedMotion} />
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  {challenge.shortDesc}
                </p>
              </div>

              <div className="relative z-10 space-y-2">
                <div className="flex items-center justify-between text-[10.5px] text-stone-400">
                  <span>Interactive Crypto Arena</span>
                  <span className="font-mono-tabular text-stone-300">
                    {dailyUsed}/{dailyLimit} today
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectChallenge(challenge.route);
                  }}
                  className="w-full min-h-[42px] rounded-lg bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black text-xs font-extrabold uppercase tracking-wide shadow-[0_2px_12px_rgba(245,183,38,0.3)] group-hover:brightness-110 transition-all cursor-pointer"
                >
                  Play Now
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
