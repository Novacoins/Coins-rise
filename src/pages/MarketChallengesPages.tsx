import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CandlestickChart,
  Coins,
  History,
  Info,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  CandleBar,
  CandleTapColor,
  getMarketChallengeDef,
  MarketChallengeId,
  MarketChallengeRoundSummary,
} from '../shared/constants';
import { CARD_VISUALS } from '../lib/cardVisuals';
import { playCandleImpactBoom, playCandleWinFanfare } from '../lib/sound';
import { ChallengeMascotPopup, ChallengePopupData } from '../components/ChallengeMascotPopup';
import { ChallengeCardsGrid, ChallengeDailyProgressItem } from '../components/ChallengeCardsGrid';

interface LiveChallengeCoinItem {
  id: string;
  symbol: string;
  name: string;
  pairLabel: string;
  priceDecimals: number;
  price: number;
  change24h: number;
  sparkline: number[];
  normalizedCurve: number[];
  updatedAt: string;
}

interface ActiveChallengeRound {
  roundId: string;
  challengeId: MarketChallengeId;
  challengeName: string;
  question: string;
  dataMode: 'simulated' | 'live';
  dataSource: string;
  marketUpdatedAt: string;
  rewardCrt: number;
  createdAtMs: number;
  payload: any;
}

function formatUsdPrice(price: number, decimals: number): string {
  if (!Number.isFinite(price)) return '$0.00';
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatClock(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'Live';
  return new Date(t).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getColorMeta(col: CandleTapColor) {
  if (col === 'green') {
    return {
      label: 'GREEN',
      stroke: '#4ade80',
      fill: '#22c55e',
      darkFill: '#15803d',
      glow: 'rgba(34,197,94,0.45)',
      btnClass:
        'bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 border-emerald-300/75 text-black shadow-[0_6px_22px_rgba(34,197,94,0.38)]',
    };
  }
  if (col === 'red') {
    return {
      label: 'RED',
      stroke: '#f87171',
      fill: '#ef4444',
      darkFill: '#b91c1c',
      glow: 'rgba(239,68,68,0.45)',
      btnClass:
        'bg-gradient-to-b from-red-400 via-red-500 to-red-700 border-red-300/75 text-white shadow-[0_6px_22px_rgba(239,68,68,0.38)]',
    };
  }
  return {
    label: 'GOLD',
    stroke: '#fde68a',
    fill: '#f5b726',
    darkFill: '#b45309',
    glow: 'rgba(245,183,38,0.48)',
    btnClass:
      'bg-gradient-to-b from-[#fef08a] via-[#f5b726] to-[#d97706] border-[#fde68a]/85 text-black shadow-[0_6px_22px_rgba(245,183,38,0.4)]',
  };
}

/**
 * Market Challenges Hub Page (accessible from Left Menu -> Market Challenges)
 */
export const MarketChallengesHubPage: React.FC = () => {
  const { user, liveCrtFormatted9, navigate, apiFetch, iamSetupRequired } = useCoinsRise();
  const [statsByChallenge, setStatsByChallenge] = useState<
    Record<string, ChallengeDailyProgressItem>
  >({});

  useEffect(() => {
    if (iamSetupRequired) return;
    apiFetch('/api/challenges/summary')
      .then((res) => {
        if (Array.isArray(res?.challenges)) {
          const map: Record<string, ChallengeDailyProgressItem> = {};
          res.challenges.forEach((c: ChallengeDailyProgressItem) => {
            map[c.challengeId] = c;
          });
          setStatsByChallenge(map);
        }
      })
      .catch(() => {});
  }, [apiFetch, iamSetupRequired]);

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-6">
      <div className="relative overflow-hidden rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5">
        <img
          src={CARD_VISUALS.financialCharts}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/92 via-[#110d07]/85 to-black/75"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => navigate('daily-reward')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fde68a] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Daily Reward
            </button>
            <h1 className="font-display text-2xl font-extrabold text-[#f5b726]">
              Coins Rise Market Challenges
            </h1>
            <p className="text-xs text-stone-300 max-w-xl">
              Six fast interactive market challenges plus CandleTap. Every verified win credits +5 CRT straight into your unified Coins Rise balance.
            </p>
          </div>
          <div className="rounded-xl bg-black/70 border border-[#f5b726]/50 px-3.5 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Unified CRT</div>
            <div className="font-mono-tabular text-base font-extrabold text-[#f5b726]">
              {liveCrtFormatted9} CRT
            </div>
          </div>
        </div>
      </div>

      {/* Quick Link Card for CandleTap Market Challenge */}
      <button
        type="button"
        onClick={() => navigate('candletap')}
        className="w-full rounded-xl bg-[#110e08] border border-[#f5b726]/55 hover:border-[#f5b726] p-3.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#f5b726]/15 border border-[#f5b726]/50 flex items-center justify-center text-[#f5b726] shrink-0">
            <CandlestickChart className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#fde68a]">CandleTap Market Challenge</div>
            <div className="text-xs text-stone-300 truncate">
              Original 3-colour highest candle chart arena (+5 CRT per win)
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-lg bg-[#f5b726] text-black text-xs font-extrabold px-3 py-1.5">
          Open
        </span>
      </button>

      <ChallengeCardsGrid
        onSelectChallenge={navigate}
        statsByChallenge={statsByChallenge}
        reducedMotion={Boolean(user?.reducedMotion)}
      />
    </div>
  );
};

// =========================================================================
// Shared Interactive Market Challenge Arena (Powers all 6 individual pages)
// =========================================================================
export const MarketChallengeArenaPage: React.FC<{ challengeId: MarketChallengeId }> = ({
  challengeId,
}) => {
  const def = useMemo(() => getMarketChallengeDef(challengeId), [challengeId]);
  const {
    user,
    liveCrtFormatted9,
    apiFetch,
    refreshSession,
    navigate,
    notify,
    iamSetupRequired,
  } = useCoinsRise();

  const [phase, setPhase] = useState<'loading' | 'open' | 'resolving' | 'error'>('loading');
  const [round, setRound] = useState<ActiveChallengeRound | null>(null);
  const [dailyUsed, setDailyUsed] = useState<number>(0);
  const [dailyLimit, setDailyLimit] = useState<number>(def.dailyLimit);
  const [totalWins, setTotalWins] = useState<number>(0);
  const [recentRounds, setRecentRounds] = useState<MarketChallengeRoundSummary[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [popup, setPopup] = useState<ChallengePopupData | null>(null);
  const [balanceFlash, setBalanceFlash] = useState<boolean>(false);

  // Visual state for individual challenge mechanics
  const [candlesStream, setCandlesStream] = useState<Array<CandleBar & { momentumPct?: number }>>([]);
  const [peakCandleId, setPeakCandleId] = useState<string | null>(null);
  const [raceTowers, setRaceTowers] = useState<Array<{ color: CandleTapColor; level: number; displayLevel: number }>>([]);
  const [waveTick, setWaveTick] = useState<number>(0);
  const [activeCryptoTab, setActiveCryptoTab] = useState<string>('BTC');
  const [liveCoins, setLiveCoins] = useState<LiveChallengeCoinItem[]>([]);
  const [revealSummary, setRevealSummary] = useState<any>(null);

  const submittingRef = useRef<boolean>(false);
  const candleStepRef = useRef<number>(0);

  const loadChallengeStatus = useCallback(async () => {
    if (iamSetupRequired) return;
    try {
      const status = await apiFetch(`/api/challenges/${challengeId}/status`);
      if (typeof status?.dailyUsed === 'number') setDailyUsed(status.dailyUsed);
      if (typeof status?.dailyLimit === 'number') setDailyLimit(status.dailyLimit);
      if (typeof status?.totalWins === 'number') setTotalWins(status.totalWins);
      if (Array.isArray(status?.recentRounds)) setRecentRounds(status.recentRounds);
    } catch {
      // Non-fatal
    }
  }, [apiFetch, challengeId, iamSetupRequired]);

  const startNewRound = useCallback(
    async (preservePopup = false) => {
      if (iamSetupRequired) {
        setPhase('error');
        setErrorMsg('Firebase connection setup is required before starting challenge rounds.');
        return;
      }

      submittingRef.current = false;
      setSubmitting(false);
      setSelectedChoice(null);
      if (!preservePopup) {
        setPopup(null);
        setRevealSummary(null);
      }
      setErrorMsg(null);
      setPhase('loading');

      try {
        const res = await apiFetch('/api/challenges/round', {
          method: 'POST',
          body: JSON.stringify({ challengeId }),
        });

        const nextRound: ActiveChallengeRound = {
          roundId: String(res.roundId),
          challengeId,
          challengeName: String(res.challengeName || def.title),
          question: String(res.question || def.question),
          dataMode: res.dataMode === 'live' ? 'live' : 'simulated',
          dataSource: String(res.dataSource || def.dataNotice),
          marketUpdatedAt: String(res.marketUpdatedAt || new Date().toISOString()),
          rewardCrt: Number(res.rewardCrt || 5),
          createdAtMs: Number(res.createdAtMs || Date.now()),
          payload: res.payload || {},
        };

        setRound(nextRound);
        if (typeof res.dailyUsed === 'number') setDailyUsed(res.dailyUsed);
        if (typeof res.dailyLimit === 'number') setDailyLimit(res.dailyLimit);

        // Hydrate specific challenge state
        if (challengeId === 'market_pulse' || challengeId === 'candle_momentum') {
          const list = Array.isArray(res.payload?.candles) ? res.payload.candles : [];
          setCandlesStream(list);
          setPeakCandleId(res.payload?.peakCandleId ? String(res.payload.peakCandleId) : null);
          candleStepRef.current = 0;
        } else if (challengeId === 'three_colour_race') {
          const towers = Array.isArray(res.payload?.towers) ? res.payload.towers : [];
          setRaceTowers(
            towers.map((t: any) => ({
              color: t.color as CandleTapColor,
              level: Number(t.level || 60),
              displayLevel: Number(t.level || 60),
            }))
          );
        } else if (challengeId === 'crypto_surge' || challengeId === 'multi_crypto_race') {
          const coins = Array.isArray(res.payload?.coins) ? res.payload.coins : [];
          setLiveCoins(coins);
          if (coins.length > 0 && !coins.some((c: LiveChallengeCoinItem) => c.symbol === activeCryptoTab)) {
            setActiveCryptoTab(coins[0].symbol);
          }
        }

        setPhase('open');
      } catch (err: any) {
        setPhase('error');
        setErrorMsg(
          err?.message ||
            'Unable to start challenge round right now. Please retry.'
        );
      }
    },
    [activeCryptoTab, apiFetch, challengeId, def.dataNotice, def.question, def.title, iamSetupRequired]
  );

  useEffect(() => {
    setRound(null);
    setPopup(null);
    setRevealSummary(null);
    loadChallengeStatus();
    startNewRound(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeId, iamSetupRequired]);

  // Live continuous animation loop for simulated charts (1s candlestick stream / 240ms race & wave)
  useEffect(() => {
    if (phase !== 'open' || !round || user?.reducedMotion) return;

    if (challengeId === 'market_pulse' || challengeId === 'candle_momentum') {
      const id = window.setInterval(() => {
        candleStepRef.current += 1;
        const step = candleStepRef.current;

        setCandlesStream((prev) => {
          if (prev.length < 6) return prev;
          const isPulse = challengeId === 'market_pulse';

          if (isPulse) {
            const peakBar = prev.find((b) => b.id === peakCandleId);
            const maxBarHigh = prev.reduce((m, b) => Math.max(m, b.high), 1120);
            const minBarLow = prev.reduce((m, b) => Math.min(m, b.low), 1000);
            const spread = Math.max(20, maxBarHigh - minBarLow);

            const shifted = prev.slice(1).map((b, idx) => {
              const isPeak = b.id === peakCandleId;
              const wave = Math.sin(step * 0.8 + idx * 0.7);
              if (isPeak) {
                const newHigh = maxBarHigh + Math.max(0, wave * spread * 0.015);
                const span = Math.max(spread * 0.2, Math.abs(b.close - b.open));
                const bodyTop = newHigh - spread * 0.06;
                const bodyBot = Math.max(minBarLow + 4, bodyTop - span);
                return {
                  ...b,
                  high: newHigh,
                  low: Math.max(minBarLow, bodyBot - 3),
                  open: b.color === 'red' ? bodyTop : bodyBot,
                  close: b.color === 'red' ? bodyBot : bodyTop,
                };
              }
              const delta = wave * spread * 0.028;
              const cap = peakBar ? peakBar.high - spread * 0.1 : maxBarHigh - 10;
              const nextHigh = Math.min(cap, Math.max(minBarLow + 18, b.high + delta));
              const span = Math.max(spread * 0.14, Math.min(spread * 0.34, Math.abs(b.close - b.open) + delta * 0.2));
              const bodyTop = nextHigh - spread * 0.06;
              const bodyBot = Math.max(minBarLow + 4, bodyTop - span);
              return {
                ...b,
                high: nextHigh,
                low: Math.max(minBarLow, bodyBot - 3),
                open: b.color === 'red' ? bodyTop : bodyBot,
                close: b.color === 'red' ? bodyBot : bodyTop,
              };
            });

            // Append live moving rightmost candle while preserving server-locked winner peak
            const cols: CandleTapColor[] = ['green', 'red', 'gold'];
            const nextCol = cols[step % 3];
            const peakIdx = shifted.findIndex((b) => b.id === peakCandleId);
            const recyclePeak = peakIdx !== -1 && peakIdx <= 2 && peakBar;
            const newHigh = recyclePeak
              ? peakBar!.high
              : minBarLow + spread * (0.45 + ((step * 17) % 35) / 100);
            const newSpan = spread * 0.22;
            const bodyTop = newHigh - spread * 0.06;
            const bodyBot = Math.max(minBarLow + 4, bodyTop - newSpan);
            const appendedId = recyclePeak ? peakBar!.id : `live_${Date.now()}_${step}`;

            const appended: CandleBar = {
              id: appendedId,
              timeLabel: `${String(new Date().getUTCHours()).padStart(2, '0')}:${String(
                new Date().getUTCMinutes()
              ).padStart(2, '0')}`,
              open: nextCol === 'red' && !recyclePeak ? bodyTop : bodyBot,
              high: newHigh,
              low: Math.max(minBarLow, bodyBot - 3),
              close: nextCol === 'red' && !recyclePeak ? bodyBot : bodyTop,
              color: recyclePeak ? peakBar!.color : nextCol,
            };

            const nextList = [...shifted, appended];
            return nextList;
          }

          // Candle Momentum: rotate bars horizontally & softly oscillate while preserving percentage spreads
          const first = prev[0];
          const rotated = [
            ...prev.slice(1).map((bar, idx) => {
              const pulse = 1 + Math.sin(step * 0.9 + idx * 0.6) * 0.002;
              return {
                ...bar,
                open: Math.round(bar.open * pulse * 100) / 100,
                close: Math.round(bar.close * pulse * 100) / 100,
                high: Math.round(bar.high * pulse * 100) / 100,
                low: Math.round(bar.low * pulse * 100) / 100,
              };
            }),
            first,
          ];
          return rotated;
        });
      }, 1000);
      return () => window.clearInterval(id);
    }

    if (challengeId === 'three_colour_race') {
      const id = window.setInterval(() => {
        setRaceTowers((prev) =>
          prev.map((t, idx) => {
            const jitter = Math.sin(Date.now() / 240 + idx * 2.1) * 3.8;
            return {
              ...t,
              displayLevel: Math.max(20, Math.min(98, t.level + jitter)),
            };
          })
        );
      }, 220);
      return () => window.clearInterval(id);
    }

    if (challengeId === 'market_wave') {
      const id = window.setInterval(() => {
        setWaveTick((v) => v + 1);
      }, 90);
      return () => window.clearInterval(id);
    }

    // Live quotes subtle refresh for Crypto Surge / Multi-Crypto Market Race
    if (challengeId === 'crypto_surge' || challengeId === 'multi_crypto_race') {
      const id = window.setInterval(() => {
        apiFetch('/api/challenges/live-market')
          .then((res) => {
            if (Array.isArray(res?.coins) && res.coins.length > 0) {
              setLiveCoins((prev) =>
                prev.map((p) => {
                  const match = res.coins.find((c: any) => c.symbol === p.symbol);
                  if (!match) return p;
                  return {
                    ...p,
                    price: Number(match.price || p.price),
                    change24h: Number(match.change24h ?? p.change24h),
                    updatedAt: String(match.updatedAt || p.updatedAt),
                  };
                })
              );
            }
          })
          .catch(() => {});
      }, 12_000);
      return () => window.clearInterval(id);
    }
  }, [apiFetch, challengeId, peakCandleId, phase, round, user?.reducedMotion]);

  const handleSelectOption = async (selection: string) => {
    if (!round || phase !== 'open' || submittingRef.current) return;
    if (dailyUsed >= dailyLimit) {
      notify('error', `Daily limit (${dailyLimit} rounds) reached for ${def.title}.`);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSelectedChoice(selection.toUpperCase());
    setPhase('resolving');

    try {
      const settled = await apiFetch('/api/challenges/resolve', {
        method: 'POST',
        body: JSON.stringify({
          challengeId,
          roundId: round.roundId,
          selection,
        }),
      });

      const won = Boolean(settled?.won);
      if (typeof settled?.dailyUsed === 'number') setDailyUsed(settled.dailyUsed);
      if (typeof settled?.dailyLimit === 'number') setDailyLimit(settled.dailyLimit);
      if (typeof settled?.totalWins === 'number') setTotalWins(settled.totalWins);
      if (settled?.revealMetrics) setRevealSummary(settled.revealMetrics);

      setRecentRounds((prev) => [
        {
          roundId: String(settled.roundId || round.roundId),
          challengeId,
          challengeName: def.title,
          status: won ? 'won' : 'lost',
          selectedAnswer: String(settled.selectedAnswer || selection.toUpperCase()),
          correctAnswer: String(settled.correctAnswer || ''),
          awardedCrt: Number(settled.awardedCrt || 0),
          resolvedAt: String(settled.resolvedAt || new Date().toISOString()),
          summaryText: String(settled.summaryText || ''),
        },
        ...prev.slice(0, 9),
      ]);

      if (won) {
        playCandleWinFanfare(user?.soundEnabled ?? true);
        if (!user?.reducedMotion) {
          confetti({
            particleCount: 44,
            spread: 62,
            origin: { y: 0.56 },
            colors: ['#f5b726', '#fde68a', '#22c55e', '#ffffff'],
          });
        }
        setBalanceFlash(true);
        window.setTimeout(() => setBalanceFlash(false), 1100);
        refreshSession();
      } else {
        playCandleImpactBoom(user?.soundEnabled ?? true);
      }

      setPopup({
        outcome: won ? 'won' : 'lost',
        challengeName: def.title,
        selectedAnswer: String(settled.selectedAnswer || selection.toUpperCase()),
        correctAnswer: String(settled.correctAnswer || ''),
        awardedCrt: Number(settled.awardedCrt || 0),
        summaryText: String(settled.summaryText || ''),
      });
    } catch (err: any) {
      submittingRef.current = false;
      setSubmitting(false);
      setPhase('open');
      notify('error', err?.message || 'Unable to verify your answer. Please retry.');
    }
  };

  const handlePopupDone = useCallback(() => {
    setPopup(null);
    startNewRound(true);
  }, [startNewRound]);

  const remainingToday = Math.max(0, dailyLimit - dailyUsed);
  const dailyReached = remainingToday <= 0;

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-6">
      {/* Shared Fast Win/Loss Mascot Popup (~1.85s auto-return) */}
      <ChallengeMascotPopup
        result={popup}
        reducedMotion={Boolean(user?.reducedMotion)}
        onComplete={handlePopupDone}
        autoCloseMs={1850}
      />

      {/* Top Navigation & Individual Challenge Counter Strip */}
      <div className="relative overflow-hidden rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-4 space-y-3">
        <img
          src={CARD_VISUALS.financialCharts}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-18"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#110e08]/85 via-[#0d0a06]/92 to-[#090704]"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('daily-reward')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fde68a] hover:underline cursor-pointer min-h-[36px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              onClick={() => navigate('market-challenges')}
              className="text-xs text-stone-300 hover:text-[#fde68a] cursor-pointer underline-offset-2 hover:underline"
            >
              All 6 Challenges
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                def.dataMode === 'live'
                  ? 'bg-emerald-950/65 border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-950/60 border-[#f5b726]/45 text-[#fde68a]'
              }`}
            >
              {def.dataNotice}
            </span>
            <button
              type="button"
              onClick={() => startNewRound(false)}
              disabled={phase === 'loading' || submitting}
              className="inline-flex items-center gap-1 rounded-lg bg-black/70 border border-stone-700 hover:border-[#f5b726]/60 px-2.5 py-1 text-[11px] font-semibold text-stone-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${phase === 'loading' ? 'animate-spin' : ''}`} />
              New Round
            </button>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#f5b726]">
              {def.title}
            </h1>
            <p className="text-xs text-stone-300 mt-0.5">{def.shortDesc}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-black/70 border border-stone-800 px-3 py-1.5 text-right">
              <div className="text-[10px] uppercase tracking-wider text-stone-400">
                Today&apos;s Rounds
              </div>
              <div className="font-mono-tabular text-xs font-bold text-white">
                {dailyUsed} / {dailyLimit} ({remainingToday} left)
              </div>
            </div>

            <div
              className={`rounded-xl bg-black/75 border px-3 py-1.5 text-right transition-all ${
                balanceFlash
                  ? 'border-emerald-400 shadow-[0_0_24px_rgba(34,197,94,0.45)] animate-balance-glow'
                  : 'border-[#f5b726]/55'
              }`}
            >
              <div className="text-[10px] uppercase tracking-wider text-stone-400 flex items-center justify-end gap-1">
                <Coins className="w-3 h-3 text-[#f5b726]" />
                CRT Balance
              </div>
              <div className="font-mono-tabular text-sm font-extrabold text-[#f5b726]">
                {liveCrtFormatted9} CRT
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Challenge Arena Box */}
      <div className="rounded-2xl bg-[#0b0906] border border-[#f5b726]/45 p-4 sm:p-5 space-y-4">
        {phase === 'error' ? (
          <div className="rounded-xl bg-red-950/35 border border-red-500/45 p-5 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
            <div className="text-sm font-bold text-white">Market Challenge Unavailable</div>
            <p className="text-xs text-stone-300 max-w-md mx-auto">
              {errorMsg || 'Unable to load this challenge round right now.'}
            </p>
            <button
              type="button"
              onClick={() => startNewRound(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#f5b726] text-black text-xs font-extrabold px-4 py-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Connection
            </button>
          </div>
        ) : phase === 'loading' || !round ? (
          <div className="py-16 text-center space-y-2">
            <RefreshCw className="w-7 h-7 text-[#f5b726] animate-spin mx-auto" />
            <div className="text-xs text-stone-300">
              {def.dataMode === 'live'
                ? 'Connecting to real CoinGecko & Coinbase live feeds…'
                : 'Generating verified market challenge state…'}
            </div>
          </div>
        ) : (
          <>
            {/* Question Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/90 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  Reward: +5 CRT · Wins: {totalWins}
                </div>
                <div className="text-sm sm:text-base font-extrabold text-white tracking-wide mt-0.5">
                  {round.question}
                </div>
              </div>
              <div className="text-[11px] font-mono-tabular text-stone-400">
                Source: {round.dataSource} · {formatClock(round.marketUpdatedAt)}
              </div>
            </div>

            {/* 1) MARKET PULSE CHALLENGE & 2) CANDLE MOMENTUM CHALLENGE */}
            {(challengeId === 'market_pulse' || challengeId === 'candle_momentum') && (
              <CandlestickChallengeBoard
                challengeId={challengeId}
                candles={candlesStream}
                revealSummary={revealSummary}
              />
            )}

            {/* 3) THREE-COLOUR MARKET RACE */}
            {challengeId === 'three_colour_race' && (
              <ThreeColourRaceBoard
                towers={raceTowers}
                revealSummary={revealSummary}
              />
            )}

            {/* 4) CRYPTO PRICE SURGE CHALLENGE */}
            {challengeId === 'crypto_surge' && (
              <CryptoSurgeBoard
                coins={liveCoins}
                activeSymbol={activeCryptoTab}
                onSelectTab={setActiveCryptoTab}
                onPickCoin={handleSelectOption}
                selectedChoice={selectedChoice}
                submitting={submitting}
                dailyReached={dailyReached}
                windowLabel={String(round.payload?.windowLabel || 'Live 60m Market Window')}
                revealSummary={revealSummary}
              />
            )}

            {/* 5) MARKET WAVE CHALLENGE */}
            {challengeId === 'market_wave' && (
              <MarketWaveBoard
                waves={Array.isArray(round.payload?.waves) ? round.payload.waves : []}
                waveTick={waveTick}
                revealSummary={revealSummary}
              />
            )}

            {/* 6) MULTI-CRYPTO MARKET RACE */}
            {challengeId === 'multi_crypto_race' && (
              <MultiCryptoRaceBoard
                coins={liveCoins}
                onPickCoin={handleSelectOption}
                selectedChoice={selectedChoice}
                submitting={submitting}
                dailyReached={dailyReached}
                windowLabel={String(round.payload?.windowLabel || 'Live 60m Market Window')}
                revealSummary={revealSummary}
              />
            )}

            {/* Action Selection Buttons for Colour-Based Challenges (1, 2, 3, 5) */}
            {(challengeId === 'market_pulse' ||
              challengeId === 'candle_momentum' ||
              challengeId === 'three_colour_race' ||
              challengeId === 'market_wave') && (
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {(['green', 'red', 'gold'] as CandleTapColor[]).map((col) => {
                  const meta = getColorMeta(col);
                  const isPicked = selectedChoice === col.toUpperCase();
                  return (
                    <button
                      key={col}
                      type="button"
                      disabled={submitting || dailyReached || phase !== 'open'}
                      onClick={() => handleSelectOption(col)}
                      className={`min-h-[52px] rounded-xl border-2 px-3 py-3 text-xs sm:text-sm font-black tracking-wide uppercase transition-all cursor-pointer active:scale-95 disabled:opacity-50 ${
                        meta.btnClass
                      } ${isPicked ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : ''}`}
                    >
                      {submitting && isPicked ? 'Checking…' : meta.label}
                    </button>
                  );
                })}
              </div>
            )}

            {dailyReached && (
              <div className="rounded-xl bg-amber-950/45 border border-amber-500/45 p-3 text-center text-xs text-amber-200">
                Daily limit ({dailyLimit} rounds) reached for {def.title}. Counter resets automatically at 00:00 Africa/Lagos.
              </div>
            )}
          </>
        )}
      </div>

      {/* Beginner-Friendly HOW TO PLAY Section */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#fde68a]">
          <Info className="w-4 h-4 text-[#f5b726]" />
          HOW TO PLAY · {def.title.toUpperCase()}
        </div>
        <ul className="space-y-1.5 text-xs text-stone-300">
          {def.howToPlay.map((step, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-0.5 w-4 h-4 rounded-md bg-[#f5b726]/20 border border-[#f5b726]/50 text-[#fde68a] font-mono-tabular text-[10px] font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Individual Per-Challenge Recent Round History */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#f5b726]" />
            Recent {def.shortTitle} History
          </div>
          <button
            type="button"
            onClick={() => navigate('history')}
            className="text-xs font-semibold text-[#fde68a] hover:underline cursor-pointer"
          >
            Open Full CRT Ledger →
          </button>
        </div>

        {recentRounds.length === 0 ? (
          <div className="text-xs text-stone-400 py-3 text-center">
            No rounds recorded yet for {def.title}. Pick an option above to start playing!
          </div>
        ) : (
          <div className="space-y-2">
            {recentRounds.map((item) => (
              <div
                key={item.roundId}
                className="rounded-xl bg-black/50 border border-stone-800/90 px-3 py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    Picked {item.selectedAnswer} · Winner: {item.correctAnswer}
                  </div>
                  <div className="text-[11px] text-stone-400 truncate">
                    {item.summaryText ? `${item.summaryText} · ` : ''}
                    {new Date(item.resolvedAt).toLocaleString()}
                  </div>
                </div>
                <div
                  className={`font-mono-tabular font-extrabold shrink-0 ${
                    item.status === 'won' ? 'text-emerald-400' : 'text-stone-400'
                  }`}
                >
                  {item.status === 'won' ? `+${item.awardedCrt} CRT` : '0 CRT'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// Challenge Visual Components (1..6)
// =========================================================================

const CandlestickChallengeBoard: React.FC<{
  challengeId: MarketChallengeId;
  candles: Array<CandleBar & { momentumPct?: number }>;
  revealSummary: any;
}> = ({ challengeId, candles, revealSummary }) => {
  const minLow = useMemo(
    () => (candles.length ? Math.min(...candles.map((c) => c.low)) : 95),
    [candles]
  );
  const maxHigh = useMemo(
    () => (candles.length ? Math.max(...candles.map((c) => c.high)) : 120),
    [candles]
  );
  const span = Math.max(1, maxHigh - minLow);
  const scaleLabels = [0, 0.25, 0.5, 0.75, 1].map((r) => (maxHigh - span * r).toFixed(2));

  return (
    <div className="space-y-2.5">
      {challengeId === 'candle_momentum' && (
        <div className="rounded-lg bg-black/55 border border-[#f5b726]/30 px-3 py-1.5 text-[11px] text-stone-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Momentum Score = <strong className="text-[#fde68a]">(Close − Open) ÷ Open × 100</strong>
          </span>
          <span className="text-stone-400">Look for strongest body surge, not thin decoy wicks</span>
        </div>
      )}

      <div className="relative rounded-xl bg-[#060503] border border-[#f5b726]/30 p-3">
        <svg viewBox="0 0 600 220" className="w-full h-52 sm:h-60" role="img" aria-label="Three-colour candlestick chart">
          {[0.15, 0.35, 0.55, 0.75, 0.92].map((r, i) => (
            <g key={i}>
              <line
                x1="12"
                y1={20 + r * 175}
                x2="532"
                y2={20 + r * 175}
                stroke="rgba(245,183,38,0.12)"
                strokeDasharray="3 4"
              />
              <text
                x="540"
                y={24 + r * 175}
                fill="#9ca3af"
                fontSize="10"
                fontFamily="monospace"
              >
                {scaleLabels[i] || ''}
              </text>
            </g>
          ))}

          {candles.map((bar, idx) => {
            const count = Math.max(1, candles.length);
            const slotW = 515 / count;
            const cx = 18 + idx * slotW + slotW / 2;
            const bodyW = Math.min(20, Math.max(11, slotW * 0.56));
            const yOf = (val: number) => 20 + ((maxHigh - val) / span) * 175;
            const yHigh = yOf(bar.high);
            const yLow = yOf(bar.low);
            const yTop = yOf(Math.max(bar.open, bar.close));
            const yBot = yOf(Math.min(bar.open, bar.close));
            const rectH = Math.max(8, yBot - yTop);
            const col: CandleTapColor =
              bar.color === 'red' || bar.color === 'gold' ? bar.color : 'green';
            const meta = getColorMeta(col);

            return (
              <g key={bar.id || idx}>
                <line
                  x1={cx}
                  y1={yHigh}
                  x2={cx}
                  y2={yLow}
                  stroke={meta.stroke}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <rect
                  x={cx - bodyW / 2}
                  y={yTop}
                  width={bodyW}
                  height={rectH}
                  rx="2.5"
                  fill={meta.fill}
                  stroke={meta.stroke}
                  strokeWidth="1"
                  style={{ filter: `drop-shadow(0 0 6px ${meta.glow})` }}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {challengeId === 'candle_momentum' && revealSummary?.scores && (
        <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono-tabular">
          {(['green', 'red', 'gold'] as CandleTapColor[]).map((c) => (
            <div key={c} className="rounded-lg bg-black/60 border border-stone-800 px-2 py-1">
              <span className="text-stone-400 uppercase">{c}: </span>
              <span className="text-[#fde68a] font-bold">
                +{Number(revealSummary.scores[c] || 0).toFixed(2)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ThreeColourRaceBoard: React.FC<{
  towers: Array<{ color: CandleTapColor; level: number; displayLevel: number }>;
  revealSummary: any;
}> = ({ towers }) => {
  return (
    <div className="rounded-xl bg-[#060503] border border-[#f5b726]/30 p-4 sm:p-5 space-y-3">
      <div className="relative h-56 flex items-end justify-around gap-4 border-b border-stone-800 pb-2 px-4">
        {/* Horizontal race benchmark lines */}
        <div className="pointer-events-none absolute inset-x-4 top-6 border-t border-dashed border-[#f5b726]/35" />
        <div className="pointer-events-none absolute inset-x-4 top-1/2 border-t border-dashed border-stone-800" />

        {towers.map((tower) => {
          const meta = getColorMeta(tower.color);
          const heightPct = Math.max(18, Math.min(96, tower.displayLevel));
          return (
            <div key={tower.color} className="flex flex-col items-center justify-end h-full w-24">
              <div className="text-[11px] font-mono-tabular font-bold text-stone-200 mb-1.5">
                {meta.label}
              </div>
              <div className="w-full h-44 bg-black/75 border border-stone-800 rounded-xl p-1.5 flex items-end">
                <div
                  className="w-full rounded-lg transition-all duration-200 relative overflow-hidden"
                  style={{
                    height: `${heightPct}%`,
                    background: `linear-gradient(to top, ${meta.darkFill}, ${meta.fill}, ${meta.stroke})`,
                    boxShadow: `0 0 24px ${meta.glow}`,
                  }}
                >
                  <div className="absolute inset-x-0 top-1 h-1.5 bg-white/45 rounded-full mx-1" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-center text-[11px] text-stone-400">
        Track the highest illuminated market strength tower against the dashed top benchmark.
      </div>
    </div>
  );
};

const MarketWaveBoard: React.FC<{
  waves: Array<{ color: CandleTapColor; peakLevel: number; phaseOffset: number; frequency: number }>;
  waveTick: number;
  revealSummary: any;
}> = ({ waves, waveTick }) => {
  const buildWavePath = (
    peakLevel: number,
    phaseOffset: number,
    frequency: number
  ) => {
    const pts: string[] = [];
    const steps = 36;
    const baseAmplitude = 18;
    const crestY = 195 - (peakLevel / 100) * 160;
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * 580 + 10;
      const t = (i / steps) * Math.PI * 2 * frequency + phaseOffset + waveTick * 0.14;
      const env = Math.sin((i / steps) * Math.PI);
      const y = crestY + 26 - (Math.sin(t) * 0.5 + 0.5) * baseAmplitude * env - env * 22;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="rounded-xl bg-[#060503] border border-[#f5b726]/30 p-3 space-y-2">
      <svg viewBox="0 0 600 220" className="w-full h-52 sm:h-60" role="img" aria-label="Three-colour financial wave chart">
        {[40, 80, 120, 160].map((y) => (
          <line
            key={y}
            x1="10"
            y1={y}
            x2="590"
            y2={y}
            stroke="rgba(255,255,255,0.06)"
            strokeDasharray="4 4"
          />
        ))}

        {waves.map((w) => {
          const meta = getColorMeta(w.color);
          const linePath = buildWavePath(w.peakLevel, w.phaseOffset, w.frequency);
          const areaPath = `${linePath} L 590 212 L 10 212 Z`;
          return (
            <g key={w.color}>
              <path d={areaPath} fill={meta.fill} opacity="0.14" />
              <path
                d={linePath}
                fill="none"
                stroke={meta.stroke}
                strokeWidth="3.5"
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 8px ${meta.glow})` }}
              />
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-center gap-5 text-[11px] font-bold">
        <span className="text-emerald-400">● GREEN WAVE</span>
        <span className="text-red-400">● RED WAVE</span>
        <span className="text-[#fde68a]">● GOLD WAVE</span>
      </div>
    </div>
  );
};

const CryptoSurgeBoard: React.FC<{
  coins: LiveChallengeCoinItem[];
  activeSymbol: string;
  onSelectTab: (sym: string) => void;
  onPickCoin: (sym: string) => void;
  selectedChoice: string | null;
  submitting: boolean;
  dailyReached: boolean;
  windowLabel: string;
  revealSummary: any;
}> = ({
  coins,
  activeSymbol,
  onSelectTab,
  onPickCoin,
  selectedChoice,
  submitting,
  dailyReached,
  windowLabel,
  revealSummary,
}) => {
  const activeCoin = coins.find((c) => c.symbol === activeSymbol) || coins[0];
  if (!activeCoin) return null;

  const curve = activeCoin.normalizedCurve?.length >= 2 ? activeCoin.normalizedCurve : [0, 0];
  const minV = Math.min(...curve, -0.2);
  const maxV = Math.max(...curve, 0.2);
  const spanV = Math.max(0.05, maxV - minV);
  const isUp = curve[curve.length - 1] >= curve[0];
  const lineColor = isUp ? '#4ade80' : '#f87171';

  const pathD = curve
    .map((val, idx) => {
      const x = 14 + (idx / Math.max(1, curve.length - 1)) * 572;
      const y = 175 - ((val - minV) / spanV) * 145;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-3">
      {/* Selectable Real Crypto Pair Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {coins.map((c) => {
          const active = c.symbol === activeCoin.symbol;
          return (
            <button
              key={c.symbol}
              type="button"
              onClick={() => onSelectTab(c.symbol)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                active
                  ? 'bg-[#f5b726] text-black border-[#fde68a]'
                  : 'bg-black/65 text-stone-200 border-stone-700 hover:border-[#f5b726]/60'
              }`}
            >
              {c.pairLabel}
            </button>
          );
        })}
      </div>

      {/* Live Inspected Coin Price & Real Curve Panel */}
      <div className="rounded-xl bg-[#060503] border border-[#f5b726]/30 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-stone-300">{activeCoin.name} ({activeCoin.pairLabel})</div>
            <div className="font-mono-tabular text-2xl font-black text-white">
              {formatUsdPrice(activeCoin.price, activeCoin.priceDecimals)}
            </div>
          </div>
          <div className="text-right text-[11px] font-mono-tabular">
            <div className={activeCoin.change24h >= 0 ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
              24H Context: {activeCoin.change24h >= 0 ? '+' : ''}
              {activeCoin.change24h.toFixed(2)}%
            </div>
            <div className="text-stone-400">{windowLabel}</div>
          </div>
        </div>

        <svg viewBox="0 0 600 190" className="w-full h-44" role="img" aria-label={`${activeCoin.symbol} live trend chart`}>
          <line x1="14" y1="95" x2="586" y2="95" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 4" />
          <path d={`${pathD} L 586 185 L 14 185 Z`} fill={lineColor} opacity="0.14" />
          <path d={pathD} fill="none" stroke={lineColor} strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>

      {Array.isArray(revealSummary?.rankings) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-mono-tabular">
          {revealSummary.rankings.slice(0, 4).map((r: any, idx: number) => (
            <div key={r.symbol} className="rounded-lg bg-black/60 border border-stone-800 px-2 py-1 flex items-center justify-between">
              <span className="text-stone-300 font-bold">#{idx + 1} {r.symbol}</span>
              <span className={r.change1h >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                {r.change1h >= 0 ? '+' : ''}{Number(r.change1h).toFixed(2)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Coin Selection Buttons */}
      <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
        {coins.map((c) => {
          const picked = selectedChoice === c.symbol;
          return (
            <button
              key={c.symbol}
              type="button"
              disabled={submitting || dailyReached}
              onClick={() => onPickCoin(c.symbol)}
              className={`min-h-[46px] rounded-xl border font-extrabold text-xs tracking-wide transition-all cursor-pointer active:scale-95 disabled:opacity-50 ${
                picked
                  ? 'bg-[#f5b726] text-black border-white ring-2 ring-[#fde68a]'
                  : 'bg-[#151109] hover:bg-[#1e170c] text-[#fde68a] border-[#f5b726]/45'
              }`}
            >
              {c.symbol}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const MultiCryptoRaceBoard: React.FC<{
  coins: LiveChallengeCoinItem[];
  onPickCoin: (sym: string) => void;
  selectedChoice: string | null;
  submitting: boolean;
  dailyReached: boolean;
  windowLabel: string;
  revealSummary: any;
}> = ({
  coins,
  onPickCoin,
  selectedChoice,
  submitting,
  dailyReached,
  windowLabel,
  revealSummary,
}) => {
  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-black/55 border border-emerald-500/35 px-3 py-2 text-[11px] text-stone-300 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-emerald-300">Strongest Movement</strong> = highest upward % move over{' '}
          <span className="text-white font-mono-tabular">{windowLabel}</span>
        </span>
        <span className="text-stone-400">Tap any card to submit your pick</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {coins.map((coin) => {
          const curve = coin.normalizedCurve?.length >= 2 ? coin.normalizedCurve : [0, 0];
          const minV = Math.min(...curve);
          const maxV = Math.max(...curve);
          const span = Math.max(0.01, maxV - minV);
          const is24hUp = coin.change24h >= 0;
          const isPicked = selectedChoice === coin.symbol;
          const stroke = is24hUp ? '#4ade80' : '#f87171';

          const sparkD = curve
            .map((v, idx) => {
              const x = 4 + (idx / Math.max(1, curve.length - 1)) * 132;
              const y = 34 - ((v - minV) / span) * 28;
              return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(' ');

          return (
            <button
              key={coin.symbol}
              type="button"
              disabled={submitting || dailyReached}
              onClick={() => onPickCoin(coin.symbol)}
              className={`rounded-xl border p-3 text-left transition-all cursor-pointer active:scale-98 disabled:opacity-50 space-y-2 ${
                isPicked
                  ? 'bg-[#1f1708] border-[#f5b726] ring-2 ring-[#fde68a]'
                  : 'bg-[#070604] border-stone-800 hover:border-[#f5b726]/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-white">{coin.symbol} / USD</div>
                  <div className="text-[10px] text-stone-400">{coin.name}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold ${
                    is24hUp
                      ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/40'
                      : 'bg-red-950/70 text-red-400 border border-red-500/40'
                  }`}
                >
                  {is24hUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {is24hUp ? '+' : ''}
                  {coin.change24h.toFixed(2)}%
                </span>
              </div>

              <div className="font-mono-tabular text-base font-black text-[#fde68a]">
                {formatUsdPrice(coin.price, coin.priceDecimals)}
              </div>

              <div className="rounded-lg bg-black/70 border border-stone-800/80 px-1.5 py-1">
                <svg viewBox="0 0 140 38" className="w-full h-9" aria-hidden="true">
                  <path d={sparkD} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </div>

              <div className="w-full rounded-lg bg-[#f5b726]/15 border border-[#f5b726]/45 py-1 text-center text-[11px] font-extrabold text-[#fde68a] uppercase">
                Select {coin.symbol}
              </div>
            </button>
          );
        })}
      </div>

      {Array.isArray(revealSummary?.rankings) && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px] font-mono-tabular">
          {revealSummary.rankings.map((r: any) => (
            <div key={r.symbol} className="rounded-lg bg-black/60 border border-stone-800 px-2 py-1 text-center">
              <div className="text-stone-300 font-bold">{r.symbol}</div>
              <div className={r.change1h >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                {r.change1h >= 0 ? '+' : ''}{Number(r.change1h).toFixed(2)}%
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
