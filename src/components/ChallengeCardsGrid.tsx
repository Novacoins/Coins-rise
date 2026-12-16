import React from 'react';
import {
  Activity,
  BarChart3,
  CandlestickChart,
  Coins,
  Globe,
  TrendingUp,
  Waves,
} from 'lucide-react';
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
  market_pulse: CandlestickChart,
  candle_momentum: Activity,
  three_colour_race: BarChart3,
  crypto_surge: TrendingUp,
  market_wave: Waves,
  multi_crypto_race: Globe,
};

const MiniChallengePreview: React.FC<{
  id: MarketChallengeId;
  reducedMotion?: boolean;
}> = ({ id, reducedMotion }) => {
  switch (id) {
    case 'market_pulse':
      return (
        <svg viewBox="0 0 110 38" className="w-full h-9" aria-hidden="true">
          {[
            { x: 10, h: 16, y: 16, c: '#22c55e' },
            { x: 26, h: 12, y: 19, c: '#ef4444' },
            { x: 42, h: 20, y: 12, c: '#f5b726' },
            { x: 58, h: 14, y: 17, c: '#22c55e' },
            { x: 74, h: 26, y: 6, c: '#f5b726' },
            { x: 90, h: 15, y: 16, c: '#ef4444' },
          ].map((b, i) => (
            <g
              key={i}
              className={!reducedMotion ? 'animate-candle-live' : ''}
              style={{ '--cdur': `${2.2 + i * 0.25}s`, '--cdelay': `${i * 0.12}s` } as React.CSSProperties}
            >
              <line x1={b.x + 4} y1={b.y - 4} x2={b.x + 4} y2={b.y + b.h + 4} stroke={b.c} strokeWidth="1.4" />
              <rect x={b.x} y={b.y} width="8" height={b.h} rx="1.5" fill={b.c} />
            </g>
          ))}
        </svg>
      );

    case 'candle_momentum':
      return (
        <svg viewBox="0 0 110 38" className="w-full h-9" aria-hidden="true">
          <path
            d="M8 30 L32 24 L56 17 L80 9 L102 5"
            fill="none"
            stroke="#f5b726"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect x="14" y="22" width="8" height="10" rx="1.5" fill="#ef4444" opacity="0.85" />
          <rect x="44" y="14" width="8" height="16" rx="1.5" fill="#22c55e" opacity="0.9" />
          <rect x="74" y="8" width="8" height="22" rx="1.5" fill="#f5b726" />
          <circle cx="102" cy="5" r="3" fill="#fde68a" />
        </svg>
      );

    case 'three_colour_race':
      return (
        <div className="w-full h-9 flex items-end justify-center gap-2.5 px-4" aria-hidden="true">
          <div className="w-5 h-5 rounded-t bg-gradient-to-t from-emerald-700 to-emerald-400 shadow-[0_0_8px_rgba(34,197,94,0.45)]" />
          <div className="w-5 h-3.5 rounded-t bg-gradient-to-t from-red-700 to-red-400 shadow-[0_0_8px_rgba(239,68,68,0.4)]" />
          <div className="w-5 h-8 rounded-t bg-gradient-to-t from-amber-600 to-[#fde68a] shadow-[0_0_10px_rgba(245,183,38,0.65)]" />
        </div>
      );

    case 'crypto_surge':
      return (
        <svg viewBox="0 0 110 38" className="w-full h-9" aria-hidden="true">
          <path
            d="M6 31 Q26 29 40 23 T74 15 T104 6"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M6 31 Q26 29 40 23 T74 15 T104 6 L104 36 L6 36 Z"
            fill="#38bdf8"
            opacity="0.16"
          />
          <circle cx="104" cy="6" r="3.2" fill="#38bdf8" />
        </svg>
      );

    case 'market_wave':
      return (
        <svg viewBox="0 0 110 38" className="w-full h-9" aria-hidden="true">
          <path
            d="M4 24 Q26 10 52 22 T106 16"
            fill="none"
            stroke="#ef4444"
            strokeWidth="1.8"
            opacity="0.8"
          />
          <path
            d="M4 20 Q30 6 58 20 T106 10"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2"
            opacity="0.9"
          />
          <path
            d="M4 26 Q34 2 62 18 T106 6"
            fill="none"
            stroke="#f5b726"
            strokeWidth="2.2"
          />
        </svg>
      );

    case 'multi_crypto_race':
      return (
        <div className="w-full h-9 grid grid-cols-3 gap-1.5 px-2 items-center" aria-hidden="true">
          {[
            { s: 'BTC', up: true },
            { s: 'ETH', up: true },
            { s: 'SOL', up: false },
          ].map((c) => (
            <div
              key={c.s}
              className="rounded border border-stone-700/80 bg-black/60 px-1 py-0.5 text-[9px] font-mono-tabular flex items-center justify-between"
            >
              <span className="text-stone-200 font-bold">{c.s}</span>
              <span className={c.up ? 'text-emerald-400' : 'text-red-400'}>
                {c.up ? '▲' : '▼'}
              </span>
            </div>
          ))}
        </div>
      );
  }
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
          Explore the market, test your instincts and earn CRT through interactive challenges.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
              className="group relative overflow-hidden rounded-xl border border-[#f5b726]/45 bg-[#120e07] p-3.5 flex flex-col justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[#f5b726] shadow-[0_6px_22px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-[#f5b726] focus-visible:outline-offset-2"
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
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-[#f5b726]/40 bg-black/70 shrink-0"
                      style={{ color: challenge.accentHex }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#fde68a] leading-snug">
                      {challenge.title}
                    </h3>
                  </div>

                  <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#f5b726]/15 border border-[#f5b726]/55 px-1.5 py-0.5 text-[10px] font-bold text-[#fde68a] font-mono-tabular">
                    <Coins className="w-3 h-3" />+{challenge.rewardCrt} CRT
                  </span>
                </div>

                {/* Live Mini Visual Preview */}
                <div className="rounded-lg bg-black/65 border border-stone-800/90 px-2 py-1.5">
                  <MiniChallengePreview id={challenge.id} reducedMotion={reducedMotion} />
                </div>

                <p className="text-[11px] text-stone-300 leading-relaxed line-clamp-2">
                  {challenge.shortDesc}
                </p>
              </div>

              <div className="relative z-10 space-y-2">
                <div className="flex items-center justify-between text-[10px] text-stone-400">
                  <span>
                    {challenge.dataMode === 'live' ? 'Real Live Feed' : 'Simulated Visual'}
                  </span>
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
                  className="w-full min-h-[38px] rounded-lg bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black text-xs font-extrabold uppercase tracking-wide shadow-[0_2px_12px_rgba(245,183,38,0.3)] group-hover:brightness-110 transition-all cursor-pointer"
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
