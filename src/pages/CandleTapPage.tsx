import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CandlestickChart,
  CheckCircle2,
  Coins,
  History,
  Info,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  CANDLETAP_DAILY_ROUND_LIMIT,
  CANDLETAP_PAIRS,
  CANDLETAP_REWARD_CRT,
  CandleBar,
  CandleTapColor,
  CandleTapDirection,
  CandleTapPairConfig,
  CandleTapRoundSummary,
  formatCrt,
} from '../shared/constants';
import { CARD_VISUALS, CRYPTO_FROG_MASCOT_IMG } from '../lib/cardVisuals';
import { playCandleImpactBoom, playCandleWinFanfare } from '../lib/sound';

type ChallengePhase = 'loading' | 'open' | 'resolving' | 'settled' | 'error';

interface ActiveRoundState {
  roundId: string;
  coinId: CandleTapPairConfig['id'];
  pair: string;
  priceDecimals: number;
  seedCandles: CandleBar[];
  referencePrice: number;
  change24h: number | null;
  dataSource: string;
  marketUpdatedAt: string;
  createdAtMs: number;
}

interface ResolutionOverlayState {
  outcome: 'won' | 'lost';
  pair: string;
  selection: CandleTapColor;
  winningColor: CandleTapColor;
  awardedCrt: number;
  newBalance: number;
}

function formatPairPrice(price: number, decimals: number): string {
  if (!Number.isFinite(price)) return '$0.00';
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatTimeClock(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'Just now';
  return new Date(t).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatUtcShortClock(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatChoiceLabel(choice: CandleTapDirection | string): string {
  const lower = String(choice || '').toLowerCase();
  if (lower === 'green' || lower === 'up') return 'GREEN – UP';
  if (lower === 'red' || lower === 'down') return 'RED – DOWN';
  if (lower === 'gold' || lower === 'yellow') return 'GOLD – GOLD CANDLE';
  return String(choice || '').toUpperCase();
}

function getCandleColor(bar: CandleBar): CandleTapColor {
  if (bar.color === 'green' || bar.color === 'red' || bar.color === 'gold') {
    return bar.color;
  }
  return bar.close >= bar.open ? 'green' : 'red';
}

export const CandleTapPage: React.FC = () => {
  const {
    user,
    liveCrtFormatted9,
    liveCrtBalance,
    apiFetch,
    refreshSession,
    navigate,
    notify,
    iamSetupRequired,
  } = useCoinsRise();

  const [selectedCoinId, setSelectedCoinId] = useState<CandleTapPairConfig['id']>('bitcoin');
  const [phase, setPhase] = useState<ChallengePhase>('loading');
  const [round, setRound] = useState<ActiveRoundState | null>(null);
  const [chartStream, setChartStream] = useState<{ candles: CandleBar[]; peakId: string | null }>({
    candles: [],
    peakId: null,
  });
  const [peakColorRef, setPeakColorRef] = useState<CandleTapColor>('green');
  const [peakHighBound, setPeakHighBound] = useState<number>(0);
  const [floorBound, setFloorBound] = useState<number>(0);
  const [revealedPeakId, setRevealedPeakId] = useState<string | null>(null);

  const [liveSpotPrice, setLiveSpotPrice] = useState<number | null>(null);
  const [liveChange24h, setLiveChange24h] = useState<number | null>(null);
  const [marketUpdatedAt, setMarketUpdatedAt] = useState<string>('');
  const [dataSource, setDataSource] = useState<string>('Coinbase Live + CoinGecko');
  const [dailyUsed, setDailyUsed] = useState<number>(0);
  const [dailyLimit, setDailyLimit] = useState<number>(CANDLETAP_DAILY_ROUND_LIMIT);
  const [totalWins, setTotalWins] = useState<number>(0);
  const [recentRounds, setRecentRounds] = useState<CandleTapRoundSummary[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [selectedChoice, setSelectedChoice] = useState<CandleTapColor | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<ResolutionOverlayState | null>(null);
  const [balanceFlash, setBalanceFlash] = useState<boolean>(false);

  const submittingRef = useRef<boolean>(false);
  const timersRef = useRef<number[]>([]);
  const tickCounterRef = useRef<number>(0);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const activePairConfig = useMemo(
    () => CANDLETAP_PAIRS.find((p) => p.id === selectedCoinId) || CANDLETAP_PAIRS[0],
    [selectedCoinId]
  );

  const loadStatus = useCallback(async () => {
    if (iamSetupRequired) return;
    try {
      const status = await apiFetch('/api/candletap/status');
      if (typeof status?.dailyUsed === 'number') setDailyUsed(status.dailyUsed);
      if (typeof status?.dailyLimit === 'number') setDailyLimit(status.dailyLimit);
      if (typeof status?.totalWins === 'number') setTotalWins(status.totalWins);
      if (Array.isArray(status?.recentRounds)) setRecentRounds(status.recentRounds);
    } catch {
      // Non-fatal
    }
  }, [apiFetch, iamSetupRequired]);

  const startNewRound = useCallback(
    async (coinIdOverride?: CandleTapPairConfig['id'], preserveOverlay = false) => {
      const targetCoinId = coinIdOverride || selectedCoinId;
      if (iamSetupRequired) {
        setPhase('error');
        setErrorMsg('Firebase connection setup is required before starting CandleTap rounds.');
        return;
      }

      clearAllTimers();
      submittingRef.current = false;
      setSubmitting(false);
      setSelectedChoice(null);
      setRevealedPeakId(null);
      if (!preserveOverlay) {
        setOverlay(null);
      }
      setErrorMsg(null);
      setPhase('loading');

      try {
        const res = await apiFetch('/api/candletap/round', {
          method: 'POST',
          body: JSON.stringify({ coinId: targetCoinId }),
        });

        const seedCandles: CandleBar[] = Array.isArray(res.seedCandles)
          ? res.seedCandles.map((c: CandleBar, idx: number) => ({
              ...c,
              id: c.id || `seed_${res.roundId}_${idx}`,
              color: getCandleColor(c),
            }))
          : [];

        let maxIdx = 0;
        let maxHigh = -Infinity;
        let minLow = Infinity;
        seedCandles.forEach((c, idx) => {
          if (c.high > maxHigh) {
            maxHigh = c.high;
            maxIdx = idx;
          }
          if (c.low < minLow) {
            minLow = c.low;
          }
        });

        const peakBar = seedCandles[maxIdx];
        const peakCol = peakBar ? getCandleColor(peakBar) : 'green';
        const refPrice = Number(res.referencePrice || res.entryPrice || 0);
        const priceDecimals = Number(res.priceDecimals || 2);
        const change24h = typeof res.change24h === 'number' ? res.change24h : null;
        const source = String(res.dataSource || 'Coinbase Live + CoinGecko');
        const updatedAt = String(res.marketUpdatedAt || new Date().toISOString());

        tickCounterRef.current = 0;
        setPeakColorRef(peakCol);
        setPeakHighBound(Number.isFinite(maxHigh) ? maxHigh : refPrice * 1.003);
        setFloorBound(Number.isFinite(minLow) ? minLow : refPrice * 0.997);
        setChartStream({ candles: seedCandles, peakId: peakBar?.id || null });

        setRound({
          roundId: String(res.roundId),
          coinId: (res.coinId || targetCoinId) as CandleTapPairConfig['id'],
          pair: String(res.pair || 'BTC / USD'),
          priceDecimals,
          seedCandles,
          referencePrice: refPrice,
          change24h,
          dataSource: source,
          marketUpdatedAt: updatedAt,
          createdAtMs: Number(res.createdAtMs || Date.now()),
        });
        setLiveSpotPrice(refPrice);
        setLiveChange24h(change24h);
        setMarketUpdatedAt(updatedAt);
        setDataSource(source);
        if (typeof res.dailyUsed === 'number') setDailyUsed(res.dailyUsed);
        if (typeof res.dailyLimit === 'number') setDailyLimit(res.dailyLimit);
        setPhase('open');
      } catch (err: any) {
        setPhase('error');
        setErrorMsg(err?.message || 'Unable to reach live crypto market data. Please retry.');
      }
    },
    [apiFetch, clearAllTimers, iamSetupRequired, selectedCoinId]
  );

  useEffect(() => {
    loadStatus();
    startNewRound(selectedCoinId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCoinId, iamSetupRequired]);

  // Continuous 1-second right-to-left + up-and-down live candle movement
  useEffect(() => {
    if (
      (phase !== 'open' && phase !== 'settled') ||
      !round ||
      chartStream.candles.length === 0 ||
      user?.reducedMotion
    ) {
      return;
    }

    const id = window.setInterval(() => {
      tickCounterRef.current += 1;
      const step = tickCounterRef.current;

      setChartStream((prevState) => {
        const prev = prevState.candles;
        if (prev.length < 6) return prevState;

        const spread = Math.max(peakHighBound - floorBound, round.referencePrice * 0.002);
        const capNonPeak = floorBound + spread * 0.91;

        const peakIdx = prev.findIndex((b) => b.id === prevState.peakId);
        const needFreshPeakBar = peakIdx !== -1 && peakIdx <= 2;

        const shifted = prev.slice(1).map((bar, idx) => {
          const isPeak = bar.id === prevState.peakId;
          const phaseWave = Math.sin(step * 0.85 + idx * 0.72);
          const col = getCandleColor(bar);
          const delta = spread * (isPeak ? 0.015 : 0.032) * phaseWave;

          if (isPeak) {
            const newHigh = peakHighBound + Math.max(0, delta * 0.45);
            const bodySpan = Math.max(spread * 0.18, Math.abs(bar.close - bar.open));
            const upperWick = spread * 0.07;
            const bodyTop = newHigh - upperWick;
            const bodyBottom = Math.max(floorBound + spread * 0.08, bodyTop - bodySpan);
            return {
              ...bar,
              high: newHigh,
              low: Math.max(floorBound, bodyBottom - spread * 0.06),
              open: col === 'red' ? bodyTop : bodyBottom,
              close: col === 'red' ? bodyBottom : bodyTop,
            };
          }

          const nextHigh = Math.min(capNonPeak, Math.max(floorBound + spread * 0.28, bar.high + delta));
          const bodySpan = Math.max(
            spread * 0.14,
            Math.min(spread * 0.36, Math.abs(bar.close - bar.open) + delta * 0.25)
          );
          const upperWick = spread * 0.07;
          const bodyTop = nextHigh - upperWick;
          const bodyBottom = Math.max(floorBound + spread * 0.05, bodyTop - bodySpan);
          return {
            ...bar,
            high: nextHigh,
            low: Math.max(floorBound, bodyBottom - spread * 0.06),
            open: col === 'red' ? bodyTop : bodyBottom,
            close: col === 'red' ? bodyBottom : bodyTop,
          };
        });

        const colors: CandleTapColor[] = ['green', 'red', 'gold'];
        const lastBar = shifted[shifted.length - 1];
        const nextId = `live_${round.roundId}_${step}`;
        let nextColor: CandleTapColor;
        let nextHigh: number;

        if (needFreshPeakBar) {
          nextColor = peakColorRef;
          nextHigh = peakHighBound;
        } else {
          const prevColors = shifted.slice(-3).map((b) => getCandleColor(b));
          const candidatePool = colors.filter((c) => c !== prevColors[prevColors.length - 1]);
          nextColor =
            candidatePool[(step + Math.floor(Math.abs(Math.sin(step) * 10))) % candidatePool.length] ||
            colors[step % 3];
          const waveRatio = 0.48 + 0.37 * (0.5 + 0.5 * Math.sin(step * 1.17 + 0.4));
          nextHigh = Math.min(capNonPeak, floorBound + spread * waveRatio);
        }

        const nextBodySpan = spread * (0.2 + 0.14 * (0.5 + 0.5 * Math.cos(step * 0.9)));
        const upperWick = spread * 0.075;
        const bodyTop = nextHigh - upperWick;
        const bodyBottom = Math.max(floorBound + spread * 0.06, bodyTop - nextBodySpan);
        const nextLow = Math.max(floorBound, bodyBottom - spread * 0.06);

        const incoming: CandleBar = {
          id: nextId,
          timeLabel: formatUtcShortClock(Date.now() + step * 60_000),
          open: nextColor === 'red' ? bodyTop : bodyBottom,
          close: nextColor === 'red' ? bodyBottom : bodyTop,
          high: nextHigh,
          low: nextLow,
          color: nextColor,
        };

        if (!needFreshPeakBar && lastBar) {
          const anchor = (lastBar.close + bodyBottom) / 2;
          incoming.low = Math.min(incoming.low, Math.max(floorBound, anchor - spread * 0.08));
        }

        return {
          candles: [...shifted, incoming],
          peakId: needFreshPeakBar ? nextId : prevState.peakId,
        };
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    phase,
    round,
    chartStream.candles.length,
    peakColorRef,
    peakHighBound,
    floorBound,
    user?.reducedMotion,
  ]);

  // Real external market ticker polling (Coinbase + CoinGecko) for price reference bar
  useEffect(() => {
    if (!round) return;
    let cancelled = false;

    const pollQuote = async () => {
      try {
        const q = await apiFetch(`/api/candletap/quote?coinId=${encodeURIComponent(round.coinId)}`);
        if (cancelled) return;
        const price = Number(q?.price);
        if (Number.isFinite(price) && price > 0) {
          setLiveSpotPrice(price);
        }
        if (typeof q?.change24h === 'number') {
          setLiveChange24h(q.change24h);
        }
        if (q?.updatedAt) {
          setMarketUpdatedAt(String(q.updatedAt));
        }
        if (q?.dataSource) {
          setDataSource(String(q.dataSource));
        }
      } catch {
        // Non-fatal background quote poll miss
      }
    };

    const id = window.setInterval(pollQuote, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [round, apiFetch]);

  // Auto-close Win/Loss popup after ~2 seconds and return seamlessly to next live round
  useEffect(() => {
    if (!overlay) return;
    const autoCloseId = window.setTimeout(() => {
      setOverlay(null);
      if (dailyUsed < dailyLimit) {
        startNewRound(selectedCoinId, false);
      }
    }, 2100);

    return () => {
      window.clearTimeout(autoCloseId);
    };
  }, [overlay, dailyUsed, dailyLimit, selectedCoinId, startNewRound]);

  const handleSelectColor = async (selection: CandleTapColor) => {
    if (!round || phase !== 'open' || submittingRef.current || dailyUsed >= dailyLimit) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSelectedChoice(selection);
    setPhase('resolving');
    if (chartStream.peakId) {
      setRevealedPeakId(chartStream.peakId);
    }

    try {
      const res = await apiFetch('/api/candletap/resolve', {
        method: 'POST',
        body: JSON.stringify({ roundId: round.roundId, selection }),
      });

      const won = Boolean(res.won);
      const winningColor = (res.winningColor || res.actualDirection || 'green') as CandleTapColor;
      const awardedCrt = Number(res.awardedCrt || 0);
      const newBalance = Number(res.crtBalance ?? liveCrtBalance);
      const nextUsed = typeof res.dailyUsed === 'number' ? res.dailyUsed : dailyUsed + 1;
      const nextLimit = typeof res.dailyLimit === 'number' ? res.dailyLimit : dailyLimit;

      setDailyUsed(nextUsed);
      setDailyLimit(nextLimit);
      setPhase('settled');

      setOverlay({
        outcome: won ? 'won' : 'lost',
        pair: round.pair,
        selection,
        winningColor,
        awardedCrt,
        newBalance,
      });

      setRecentRounds((prev) => [
        {
          roundId: round.roundId,
          pair: round.pair,
          status: won ? 'won' : 'lost',
          prediction: selection,
          actualDirection: winningColor,
          winningColor,
          awardedCrt,
          entryPrice: Number(res.entryPrice || round.referencePrice),
          settlementPrice: Number(res.settlementPrice || peakHighBound),
          resolvedAt: String(res.resolvedAt || new Date().toISOString()),
        },
        ...prev.slice(0, 7),
      ]);

      if (won) {
        setTotalWins((w) => w + 1);
        setBalanceFlash(true);
        const flashTimer = window.setTimeout(() => setBalanceFlash(false), 1200);
        timersRef.current.push(flashTimer);
        playCandleWinFanfare(user?.soundEnabled ?? true);
        if (!user?.reducedMotion) {
          confetti({
            particleCount: 85,
            spread: 74,
            origin: { y: 0.45 },
            colors: ['#f5b726', '#fde047', '#22c55e', '#4ade80'],
          });
        }
        refreshSession().catch(() => {});
      } else {
        playCandleImpactBoom(user?.soundEnabled ?? true);
      }
    } catch (err: any) {
      submittingRef.current = false;
      setSubmitting(false);
      setSelectedChoice(null);
      setRevealedPeakId(null);
      if (String(err?.message || '').toLowerCase().includes('limit')) {
        await loadStatus();
        setPhase('error');
        setErrorMsg(err?.message || 'Daily 50-round limit reached.');
      } else {
        setPhase('open');
        notify('error', err?.message || 'Could not settle round. Please try again.');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const currentPrice = liveSpotPrice ?? round?.referencePrice ?? 0;
  const activeDecimals = round?.priceDecimals ?? activePairConfig.priceDecimals;
  const limitReached = dailyUsed >= dailyLimit;
  const remainingToday = Math.max(0, dailyLimit - dailyUsed);

  const chartGeometry = useMemo(() => {
    const W = 700;
    const H = 300;
    const padLeft = 14;
    const padRight = 82;
    const padTop = 24;
    const padBottom = 30;
    const plotW = W - padLeft - padRight;
    const plotH = H - padTop - padBottom;

    if (chartStream.candles.length === 0) {
      return {
        W,
        H,
        padLeft,
        padRight,
        padTop,
        padBottom,
        plotW,
        plotH,
        minP: 0,
        maxP: 100,
        toY: () => padTop + plotH / 2,
        totalSlots: 16,
        stepX: plotW / 16,
      };
    }

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of chartStream.candles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }

    const spread = Math.max(maxP - minP, (round?.referencePrice || 1) * 0.0008);
    minP -= spread * 0.14;
    maxP += spread * 0.16;
    const range = maxP - minP || 1;
    const totalSlots = chartStream.candles.length;
    const stepX = plotW / totalSlots;
    const toY = (price: number) => padTop + ((maxP - price) / range) * plotH;

    return {
      W,
      H,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      minP,
      maxP,
      toY,
      totalSlots,
      stepX,
    };
  }, [chartStream.candles, round?.referencePrice]);

  return (
    <div
      className={`max-w-4xl mx-auto space-y-4 pb-6 ${
        overlay?.outcome === 'lost' && !user?.reducedMotion ? 'animate-candle-boom-shake' : ''
      }`}
    >
      {/* Top Bar: Back Navigation + 50/Day Round Counter + Live CRT Balance */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => navigate('daily-reward')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#110e08] border border-stone-700/90 hover:border-[#f5b726]/70 text-xs sm:text-sm font-semibold text-stone-100 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#f5b726]" />
          Back to Daily Reward
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            data-testid="candletap-round-counter"
            className="rounded-xl bg-[#110e08] border border-stone-800 px-3.5 py-1.5 text-right"
          >
            <div className="text-[9.5px] uppercase tracking-wider text-stone-400 font-semibold">
              TODAY&apos;S ROUNDS
            </div>
            <div className="font-mono-tabular text-xs sm:text-sm font-bold text-stone-100">
              {dailyUsed} / {dailyLimit}{' '}
              <span className="text-[10.5px] font-medium text-[#fde68a]">
                · {remainingToday} LEFT
              </span>
            </div>
          </div>

          <div
            className={`rounded-xl bg-[#110e08] border border-[#f5b726]/55 px-3.5 py-1.5 text-right transition-all ${
              balanceFlash ? 'animate-balance-glow' : ''
            }`}
          >
            <div className="text-[9.5px] text-[#fde68a] font-medium flex items-center justify-end gap-1">
              <Coins className="w-3 h-3 text-[#f5b726]" />
              Your CRT Balance
            </div>
            <div
              data-testid="candletap-user-balance"
              className="font-mono-tabular text-sm sm:text-base font-extrabold text-white"
            >
              {liveCrtFormatted9} <span className="text-[#f5b726]">CRT</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Cinematic Trading Terminal Card */}
      <div className="relative overflow-hidden rounded-2xl bg-[#070604] border border-[#f5b726]/60 p-3 sm:p-5 space-y-3.5 shadow-[0_18px_46px_rgba(0,0,0,0.86)]">
        <img
          src={CARD_VISUALS.financialCharts}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15"
        />
        <div
          aria-hidden="true"
          className="animate-trading-aura pointer-events-none absolute -top-24 -left-16 w-[440px] h-[280px] rounded-full bg-[radial-gradient(circle,rgba(245,183,38,0.22),transparent_68%)] blur-2xl"
        />
        <div
          aria-hidden="true"
          className="animate-trading-aura pointer-events-none absolute -bottom-24 -right-12 w-[420px] h-[260px] rounded-full bg-[radial-gradient(circle,rgba(34,197,94,0.14),transparent_70%)] blur-2xl"
          style={{ animationDelay: '-4.2s' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#130f07]/88 via-[#080604]/92 to-[#040403]/98"
        />

        <div className="relative z-10 space-y-3.5">
          {/* Header + Real External Crypto Market Price Reference */}
          <div className="flex flex-col gap-3 border-b border-stone-800/90 pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f5b726]/30 to-[#8a5d10]/20 border border-[#f5b726]/70 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(245,183,38,0.22)]">
                  <CandlestickChart className="w-5 h-5 text-[#f5b726]" />
                </div>
                <div>
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-[#f5b726] leading-tight">
                    CandleTap Market Challenge
                  </h1>
                  <p className="text-[11px] sm:text-xs text-stone-300 mt-0.5">
                    Pick the colour of the <strong className="text-white">highest active candle</strong> to win +{CANDLETAP_REWARD_CRT} CRT
                  </p>
                </div>
              </div>

              {/* Real Live Market Ticker Reference */}
              <div className="flex items-center justify-between sm:justify-end gap-3.5 bg-black/75 border border-stone-800 rounded-xl px-3.5 py-2 shrink-0">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">
                    Live {round?.pair || activePairConfig.pairLabel}
                  </div>
                  <div
                    data-testid="candletap-live-price"
                    className="font-mono-tabular text-base sm:text-xl font-extrabold text-white"
                  >
                    {currentPrice > 0 ? formatPairPrice(currentPrice, activeDecimals) : '—'}
                  </div>
                </div>
                <div className="text-right">
                  {liveChange24h !== null ? (
                    <div
                      className={`font-mono-tabular text-xs font-bold ${
                        liveChange24h >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      24h: {liveChange24h >= 0 ? '+' : ''}
                      {liveChange24h.toFixed(2)}%
                    </div>
                  ) : (
                    <div className="text-[11px] font-semibold text-emerald-300">Live Spot</div>
                  )}
                  <div className="text-[11px] font-bold text-[#f5b726]">
                    Reward +{CANDLETAP_REWARD_CRT} CRT
                  </div>
                </div>
              </div>
            </div>

            {/* Pair Selector + Real Feed Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select trading pair">
                {CANDLETAP_PAIRS.map((p) => {
                  const selected = selectedCoinId === p.id;
                  const disabledSwitch = phase === 'resolving';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={disabledSwitch}
                      onClick={() => setSelectedCoinId(p.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold font-mono-tabular border transition-all cursor-pointer disabled:opacity-50 ${
                        selected
                          ? 'bg-[#f5b726] text-black border-[#fde68a] shadow-[0_0_12px_rgba(245,183,38,0.35)]'
                          : 'bg-black/65 text-stone-300 border-stone-800 hover:border-[#f5b726]/60 hover:text-white'
                      }`}
                    >
                      {p.symbol}/USD
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-[10.5px] sm:text-[11px] text-stone-400">
                <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {dataSource}
                </span>
                {marketUpdatedAt && (
                  <span className="font-mono-tabular text-stone-400">
                    · {formatTimeClock(marketUpdatedAt)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Cinematic Live 3-Colour Moving Candlestick Terminal */}
          <div className="relative rounded-2xl bg-[#040403] border border-[#f5b726]/25 p-2 sm:p-3 overflow-hidden shadow-[inset_0_0_42px_rgba(0,0,0,0.9)]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 text-xs">
              <div className="font-semibold">
                {phase === 'loading' && (
                  <span className="text-stone-400">Syncing live chart challenge…</span>
                )}
                {phase === 'open' && (
                  <span className="text-[#fde68a]">
                    Selection Point Active — Tap the colour of the highest candle
                  </span>
                )}
                {phase === 'resolving' && (
                  <span className="text-emerald-300">Confirming selection…</span>
                )}
                {phase === 'settled' && overlay && (
                  <span className={overlay.outcome === 'won' ? 'text-emerald-300' : 'text-red-300'}>
                    Highest Candle: {formatChoiceLabel(overlay.winningColor)}
                  </span>
                )}
                {phase === 'error' && <span className="text-red-400">{errorMsg}</span>}
              </div>

              <div className="flex items-center gap-3 text-[10.5px] font-semibold">
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shadow-[0_0_6px_#22c55e]" />
                  Green
                </span>
                <span className="inline-flex items-center gap-1 text-red-400">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-500 shadow-[0_0_6px_#ef4444]" />
                  Red
                </span>
                <span className="inline-flex items-center gap-1 text-[#fde047]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#f5b726] shadow-[0_0_6px_#f5b726]" />
                  Gold
                </span>
              </div>
            </div>

            {phase === 'error' ? (
              <div className="h-[245px] sm:h-[300px] flex flex-col items-center justify-center text-center px-4 space-y-3">
                <ShieldAlert className="w-9 h-9 text-amber-400" />
                <p className="text-sm text-stone-200 max-w-md">{errorMsg}</p>
                {!limitReached && (
                  <button
                    type="button"
                    onClick={() => startNewRound()}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black text-xs font-bold cursor-pointer"
                  >
                    Retry Live Market Feed
                  </button>
                )}
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${chartGeometry.W} ${chartGeometry.H}`}
                className="w-full h-[238px] sm:h-[300px] select-none"
                role="img"
                aria-label="Live 3-colour moving cryptocurrency candlestick challenge chart"
              >
                <defs>
                  <linearGradient id="ctDarkDeskBg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#171208" stopOpacity="0.62" />
                    <stop offset="55%" stopColor="#090704" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#030302" stopOpacity="1" />
                  </linearGradient>

                  <linearGradient id="ctActiveZoneBg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f5b726" stopOpacity="0.09" />
                    <stop offset="100%" stopColor="#f5b726" stopOpacity="0.015" />
                  </linearGradient>

                  {/* 3 Solid Luminous Candle Gradients */}
                  <linearGradient id="candleGreenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4ade80" />
                    <stop offset="52%" stopColor="#22c55e" />
                    <stop offset="100%" stopColor="#15803d" />
                  </linearGradient>
                  <linearGradient id="candleRedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f87171" />
                    <stop offset="52%" stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#991b1b" />
                  </linearGradient>
                  <linearGradient id="candleGoldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="48%" stopColor="#f5b726" />
                    <stop offset="100%" stopColor="#a16207" />
                  </linearGradient>

                  <filter id="candleGlowSoft" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="0" stdDeviation="2.4" floodColor="#f5b726" floodOpacity="0.24" />
                  </filter>

                  <clipPath id="ctPlotClip">
                    <rect
                      x={chartGeometry.padLeft}
                      y={0}
                      width={chartGeometry.plotW}
                      height={chartGeometry.H}
                    />
                  </clipPath>
                </defs>

                {/* Main Terminal Plot Area */}
                <rect
                  x={chartGeometry.padLeft}
                  y={chartGeometry.padTop}
                  width={chartGeometry.plotW}
                  height={chartGeometry.plotH}
                  rx="8"
                  fill="url(#ctDarkDeskBg)"
                  stroke="#292217"
                  strokeWidth="1"
                />

                {/* Right-Side Active Challenge Focus Backdrop */}
                <rect
                  x={chartGeometry.padLeft + chartGeometry.plotW * 0.56}
                  y={chartGeometry.padTop + 2}
                  width={chartGeometry.plotW * 0.435}
                  height={chartGeometry.plotH - 4}
                  rx="6"
                  fill="url(#ctActiveZoneBg)"
                  stroke="#f5b726"
                  strokeOpacity="0.18"
                  strokeDasharray="4 4"
                />

                {/* Vertical Financial Grid Lines */}
                {[0.2, 0.4, 0.6, 0.8].map((rx) => {
                  const gx = chartGeometry.padLeft + rx * chartGeometry.plotW;
                  return (
                    <line
                      key={rx}
                      x1={gx}
                      x2={gx}
                      y1={chartGeometry.padTop}
                      y2={chartGeometry.padTop + chartGeometry.plotH}
                      stroke="#1f1a12"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Horizontal Price Grid Lines & Axis Labels */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = chartGeometry.padTop + ratio * chartGeometry.plotH;
                  const price =
                    chartGeometry.maxP - ratio * (chartGeometry.maxP - chartGeometry.minP);
                  return (
                    <g key={ratio}>
                      <line
                        x1={chartGeometry.padLeft}
                        x2={chartGeometry.padLeft + chartGeometry.plotW}
                        y1={y}
                        y2={y}
                        stroke="#292217"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={chartGeometry.padLeft + chartGeometry.plotW + 8}
                        y={y + 4}
                        fill="#a8a29e"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {price.toFixed(
                          activeDecimals >= 4 ? 4 : activeDecimals === 2 && price < 500 ? 2 : 0
                        )}
                      </text>
                    </g>
                  );
                })}

                {/* Solid 3-Colour Moving Candlesticks (smoothly gliding right-to-left) */}
                <g clipPath="url(#ctPlotClip)">
                  {chartStream.candles.map((bar, idx) => {
                    const col = getCandleColor(bar);
                    const fillUrl =
                      col === 'green'
                        ? 'url(#candleGreenFill)'
                        : col === 'red'
                          ? 'url(#candleRedFill)'
                          : 'url(#candleGoldFill)';
                    const wickStroke =
                      col === 'green' ? '#86efac' : col === 'red' ? '#fca5a5' : '#fef08a';
                    const edgeStroke =
                      col === 'green' ? '#4ade80' : col === 'red' ? '#f87171' : '#fde047';

                    const cx = chartGeometry.padLeft + (idx + 0.5) * chartGeometry.stepX;
                    const bodyW = Math.max(11, Math.min(24, chartGeometry.stepX * 0.64));
                    const highY = chartGeometry.toY(bar.high);
                    const lowY = chartGeometry.toY(bar.low);
                    const openY = chartGeometry.toY(bar.open);
                    const closeY = chartGeometry.toY(bar.close);
                    const topY = Math.min(openY, closeY);
                    const bodyH = Math.max(8, Math.abs(closeY - openY));
                    const isRevealedPeak = Boolean(revealedPeakId && bar.id === revealedPeakId);

                    return (
                      <g
                        key={bar.id || idx}
                        style={{
                          transform: `translateX(${cx}px)`,
                          transition: user?.reducedMotion
                            ? undefined
                            : 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      >
                        {/* Post-selection highlight outline on true highest candle */}
                        {isRevealedPeak && (
                          <rect
                            x={-bodyW / 2 - 4}
                            y={Math.max(chartGeometry.padTop + 2, highY - 5)}
                            width={bodyW + 8}
                            height={Math.min(chartGeometry.plotH - 4, lowY - highY + 10)}
                            rx="4"
                            fill="none"
                            stroke="#fde047"
                            strokeWidth="1.8"
                            strokeDasharray="3 2"
                          />
                        )}

                        {/* Upper & Lower Wicks */}
                        <line
                          x1={0}
                          x2={0}
                          y1={highY}
                          y2={lowY}
                          stroke={wickStroke}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          style={{
                            transition: user?.reducedMotion ? undefined : 'all 650ms ease',
                          }}
                        />

                        {/* Rich Solid Candle Body */}
                        <rect
                          x={-bodyW / 2}
                          y={topY}
                          width={bodyW}
                          height={bodyH}
                          rx="2.5"
                          fill={fillUrl}
                          stroke={isRevealedPeak ? '#ffffff' : edgeStroke}
                          strokeOpacity={isRevealedPeak ? 0.95 : 0.72}
                          strokeWidth={isRevealedPeak ? '1.6' : '0.9'}
                          filter="url(#candleGlowSoft)"
                          style={{
                            transition: user?.reducedMotion ? undefined : 'all 650ms ease',
                          }}
                        />

                        {/* Subtle vertical 3D specular highlight inside candle body */}
                        <rect
                          x={-bodyW / 2 + 2}
                          y={topY + 2}
                          width={Math.max(2, bodyW * 0.22)}
                          height={Math.max(2, bodyH - 4)}
                          rx="1"
                          fill="#ffffff"
                          fillOpacity="0.18"
                          style={{
                            transition: user?.reducedMotion ? undefined : 'all 650ms ease',
                          }}
                        />

                        {isRevealedPeak && (
                          <g>
                            <rect
                              x={-21}
                              y={Math.max(4, highY - 21)}
                              width="42"
                              height="15"
                              rx="4"
                              fill="#f5b726"
                            />
                            <text
                              x={0}
                              y={Math.max(14, highY - 11)}
                              textAnchor="middle"
                              fill="#090704"
                              fontSize="8.5"
                              fontWeight="800"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              HIGHEST
                            </text>
                          </g>
                        )}

                        {idx % 3 === 0 && (
                          <text
                            x={0}
                            y={chartGeometry.H - 8}
                            textAnchor="middle"
                            fill="#78716c"
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {bar.timeLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}
          </div>

          {/* Balanced 3-Option Horizontal Selection Row (Mobile & Desktop) */}
          {limitReached && phase !== 'settled' ? (
            <div className="rounded-xl bg-amber-950/35 border border-[#f5b726]/45 px-4 py-3 text-center text-xs sm:text-sm text-[#fde68a] font-semibold">
              Daily limit of {dailyLimit} rounds reached. Counter resets automatically at midnight (Africa/Lagos).
            </div>
          ) : (
            <div
              className="grid grid-cols-3 gap-2 sm:gap-3"
              data-testid="candletap-action-row"
            >
              {/* OPTION 1: GREEN – UP */}
              <button
                type="button"
                data-testid="candletap-btn-green"
                onClick={() => handleSelectColor('green')}
                disabled={phase !== 'open' || submitting || limitReached}
                className={`min-h-[76px] sm:min-h-[80px] rounded-xl px-2 sm:px-4 py-2.5 bg-gradient-to-b from-emerald-600 via-emerald-700 to-emerald-900 text-white border shadow-[0_6px_22px_rgba(34,197,94,0.3)] hover:brightness-115 active:scale-[0.95] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer transition-all duration-150 flex flex-col items-center justify-center gap-1 text-center ${
                  selectedChoice === 'green'
                    ? 'border-[#fde047] ring-2 ring-emerald-300/80 shadow-[0_0_24px_rgba(34,197,94,0.6)]'
                    : 'border-emerald-300/60'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-black/30 border border-emerald-300/35 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-200" />
                </div>
                <div className="text-[10.5px] sm:text-sm font-extrabold tracking-tight leading-tight text-white">
                  GREEN – UP
                </div>
                <div className="text-[9.5px] sm:text-[11px] font-semibold text-emerald-100/90">
                  +{CANDLETAP_REWARD_CRT} CRT
                </div>
              </button>

              {/* OPTION 2: RED – DOWN */}
              <button
                type="button"
                data-testid="candletap-btn-red"
                onClick={() => handleSelectColor('red')}
                disabled={phase !== 'open' || submitting || limitReached}
                className={`min-h-[76px] sm:min-h-[80px] rounded-xl px-2 sm:px-4 py-2.5 bg-gradient-to-b from-red-600 via-red-700 to-red-950 text-white border shadow-[0_6px_22px_rgba(239,68,68,0.3)] hover:brightness-115 active:scale-[0.95] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer transition-all duration-150 flex flex-col items-center justify-center gap-1 text-center ${
                  selectedChoice === 'red'
                    ? 'border-[#fde047] ring-2 ring-red-300/80 shadow-[0_0_24px_rgba(239,68,68,0.6)]'
                    : 'border-red-300/60'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-black/30 border border-red-300/35 flex items-center justify-center shrink-0">
                  <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-red-200" />
                </div>
                <div className="text-[10.5px] sm:text-sm font-extrabold tracking-tight leading-tight text-white">
                  RED – DOWN
                </div>
                <div className="text-[9.5px] sm:text-[11px] font-semibold text-red-100/90">
                  +{CANDLETAP_REWARD_CRT} CRT
                </div>
              </button>

              {/* OPTION 3: GOLD – GOLD CANDLE */}
              <button
                type="button"
                data-testid="candletap-btn-gold"
                onClick={() => handleSelectColor('gold')}
                disabled={phase !== 'open' || submitting || limitReached}
                className={`min-h-[76px] sm:min-h-[80px] rounded-xl px-2 sm:px-4 py-2.5 bg-gradient-to-b from-[#fde047] via-[#eab308] to-[#a16207] text-black border shadow-[0_6px_22px_rgba(245,183,38,0.36)] hover:brightness-110 active:scale-[0.95] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer transition-all duration-150 flex flex-col items-center justify-center gap-1 text-center ${
                  selectedChoice === 'gold'
                    ? 'border-white ring-2 ring-[#fef08a]/90 shadow-[0_0_26px_rgba(245,183,38,0.75)]'
                    : 'border-[#fef08a]/80'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-black/15 border border-black/25 flex items-center justify-center shrink-0">
                  <CandlestickChart className="w-4 h-4 sm:w-5 sm:h-5 text-[#271802]" />
                </div>
                <div className="text-[10.5px] sm:text-sm font-black tracking-tight leading-tight text-[#1a1002]">
                  GOLD – GOLD CANDLE
                </div>
                <div className="text-[9.5px] sm:text-[11px] font-bold text-[#2b1a03]">
                  +{CANDLETAP_REWARD_CRT} CRT
                </div>
              </button>
            </div>
          )}

          {/* Rules & Entertainment Distinction Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
            <div className="rounded-xl bg-black/50 border border-stone-800/85 px-3.5 py-2.5">
              <div className="font-semibold text-[#fde68a]">1. Spot Highest Candle Colour</div>
              <div className="text-stone-400 mt-0.5">
                Watch the live green, red, and gold candles and tap the colour of the highest active candle.
              </div>
            </div>
            <div className="rounded-xl bg-black/50 border border-stone-800/85 px-3.5 py-2.5">
              <div className="font-semibold text-emerald-300">2. Instant +5 CRT Win</div>
              <div className="text-stone-400 mt-0.5">
                Correct picks add +5 CRT immediately. Wrong picks add 0 CRT and never deduct your balance.
              </div>
            </div>
            <div className="rounded-xl bg-black/50 border border-stone-800/85 px-3.5 py-2.5">
              <div className="font-semibold text-stone-200 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#f5b726]" />
                Entertainment Notice
              </div>
              <div className="text-stone-400 mt-0.5">
                CandleTap is an interactive entertainment game (50 rounds/day), separate from real financial trading.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent CandleTap Round History */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#f5b726]" />
            Recent CandleTap Rounds
            <span className="text-xs font-normal text-stone-400 font-mono-tabular">
              ({totalWins} total wins)
            </span>
          </h2>
          <div className="flex items-center gap-3">
            {phase === 'settled' && !limitReached && (
              <button
                type="button"
                onClick={() => startNewRound()}
                className="text-xs font-bold text-emerald-300 hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Next Round
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('history')}
              className="text-xs font-semibold text-[#fde68a] hover:underline cursor-pointer"
            >
              View Full CRT History →
            </button>
          </div>
        </div>

        {recentRounds.length === 0 ? (
          <div className="text-xs text-stone-400 py-3 text-center">
            No completed CandleTap rounds yet. Tap GREEN – UP, RED – DOWN, or GOLD – GOLD CANDLE above!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recentRounds.map((r) => {
              const won = r.status === 'won';
              const winCol = r.winningColor || r.actualDirection;
              return (
                <div
                  key={r.roundId}
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between text-xs ${
                    won
                      ? 'bg-emerald-950/25 border-emerald-500/35'
                      : 'bg-red-950/20 border-red-500/30'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      {won ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-red-400" />
                      )}
                      {r.pair || 'BTC / USD'} · {formatChoiceLabel(r.prediction)}
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5">
                      Highest candle: <strong className="text-stone-200">{formatChoiceLabel(winCol)}</strong>
                    </div>
                  </div>
                  <div
                    className={`font-mono-tabular font-extrabold ${
                      won ? 'text-[#f5b726]' : 'text-stone-400'
                    }`}
                  >
                    {won ? `+${r.awardedCrt} CRT` : '0 CRT'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Instant ~2-Second Cryptocurrency Win & Loss Popups */}
      {overlay && (
        <div
          data-testid="candletap-result-popup"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={overlay.outcome === 'won' ? 'CandleTap Win Reward' : 'CandleTap Loss Result'}
        >
          {overlay.outcome === 'won' ? (
            <div
              data-testid="candletap-win-popup"
              className="animate-celebrate-pop relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#2b1d05] via-[#130e06] to-[#080604] border-2 border-[#f5b726] p-6 text-center shadow-[0_0_75px_rgba(245,183,38,0.52)] overflow-hidden"
            >
              {/* Gold ambient aura */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[conic-gradient(from_0deg,rgba(245,183,38,0.34),transparent_42%,rgba(34,197,94,0.22),transparent_80%,rgba(245,183,38,0.34))] blur-md ${
                  !user?.reducedMotion ? 'animate-victory-halo' : ''
                }`}
              />

              {/* Gold celebratory particles */}
              {!user?.reducedMotion && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {[
                    { px: '-74px', py: '-78px', delay: '0s', left: '45%', top: '42%' },
                    { px: '76px', py: '-76px', delay: '0.15s', left: '55%', top: '42%' },
                    { px: '-48px', py: '-96px', delay: '0.32s', left: '36%', top: '46%' },
                    { px: '52px', py: '-94px', delay: '0.46s', left: '64%', top: '46%' },
                    { px: '-12px', py: '-104px', delay: '0.22s', left: '50%', top: '38%' },
                    { px: '28px', py: '-86px', delay: '0.58s', left: '48%', top: '48%' },
                  ].map((p, idx) => (
                    <span
                      key={idx}
                      style={
                        {
                          left: p.left,
                          top: p.top,
                          animationDelay: p.delay,
                          '--px': p.px,
                          '--py': p.py,
                        } as React.CSSProperties
                      }
                      className="animate-gold-particle absolute w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#fef08a] to-[#f5b726] shadow-[0_0_10px_rgba(245,183,38,0.9)]"
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setOverlay(null);
                  if (!limitReached) startNewRound(selectedCoinId, false);
                }}
                aria-label="Close win popup"
                className="absolute top-3.5 right-3.5 z-20 p-2 rounded-lg text-stone-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative z-10 space-y-3 pt-1">
                {/* Stylish Pepe-Inspired Crypto Mascot Portrait + Spinning 3D Gold Crypto Coin */}
                <div className="relative mx-auto w-36 h-28 flex items-center justify-center">
                  <div className="w-28 h-28 rounded-full bg-gradient-to-b from-[#fde68a] via-[#f5b726] to-[#92400e] p-[3px] shadow-[0_0_40px_rgba(245,183,38,0.72)]">
                    <div className="w-full h-full rounded-full bg-[#090704] overflow-hidden flex items-center justify-center">
                      <img
                        src={CRYPTO_FROG_MASCOT_IMG}
                        alt="Pepe-inspired green crypto frog mascot portrait"
                        className={`w-full h-full object-cover ${
                          !user?.reducedMotion ? 'animate-frog-celebrate' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Animated Spinning Cryptocurrency Coin */}
                  <div
                    aria-hidden="true"
                    className={`absolute -right-1 bottom-0 w-12 h-12 rounded-full bg-gradient-to-br from-[#fef9c3] via-[#f5b726] to-[#92400e] border-2 border-[#fef08a] shadow-[0_0_24px_rgba(245,183,38,0.9)] flex flex-col items-center justify-center ${
                      !user?.reducedMotion ? 'animate-coin-spin' : ''
                    }`}
                  >
                    <span className="text-[10px] font-black tracking-tight text-[#2b1a03] leading-none">
                      CRT
                    </span>
                    <span className="text-[8px] font-extrabold text-[#451a03] leading-none mt-0.5">
                      COIN
                    </span>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-950/85 border border-emerald-400/60 text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  YOU WIN!
                </div>

                <div className="font-mono-tabular text-4xl sm:text-5xl font-black text-[#f5b726] drop-shadow-[0_0_24px_rgba(245,183,38,0.8)]">
                  +{overlay.awardedCrt} CRT
                </div>

                <p className="text-xs sm:text-sm text-stone-200 font-medium">
                  Correct highest candle:{' '}
                  <strong className="text-[#fde047]">{formatChoiceLabel(overlay.winningColor)}</strong>
                </p>

                <div className="rounded-xl bg-black/60 border border-[#f5b726]/35 px-4 py-2 text-xs flex items-center justify-between text-stone-300">
                  <span>Updated Balance</span>
                  <span className="font-mono-tabular text-white font-bold">
                    {formatCrt(overlay.newBalance, overlay.newBalance >= 1 ? 4 : 9)} CRT
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div
              data-testid="candletap-loss-popup"
              className="animate-celebrate-pop relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#2b0909] via-[#150707] to-[#080404] border-2 border-red-500/85 p-6 text-center shadow-[0_0_68px_rgba(239,68,68,0.45)] overflow-hidden"
            >
              {!user?.reducedMotion && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="animate-loss-shockwave w-36 h-36 rounded-full border-4 border-red-500/65" />
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setOverlay(null);
                  if (!limitReached) startNewRound(selectedCoinId, false);
                }}
                aria-label="Close loss popup"
                className="absolute top-3.5 right-3.5 z-20 p-2 rounded-lg text-stone-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative z-10 space-y-3 pt-1">
                <div className="mx-auto w-20 h-20 rounded-full bg-gradient-to-b from-red-500 via-red-700 to-red-950 p-[2px] shadow-[0_0_32px_rgba(239,68,68,0.6)]">
                  <div className="w-full h-full rounded-full bg-[#130606] flex items-center justify-center">
                    <XCircle className="w-10 h-10 text-red-400" />
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-950/85 border border-red-500/50 text-red-300 text-xs font-extrabold uppercase tracking-wider">
                  LOSS — WRONG CANDLE
                </div>

                <div className="font-mono-tabular text-3xl sm:text-4xl font-black text-red-400">
                  0 CRT
                </div>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  You selected <strong className="text-white">{formatChoiceLabel(overlay.selection)}</strong>,
                  but the highest active candle was{' '}
                  <strong className="text-[#fde047]">{formatChoiceLabel(overlay.winningColor)}</strong>.
                </p>

                <div className="rounded-xl bg-black/60 border border-red-500/35 px-4 py-2 text-xs flex items-center justify-between text-stone-300">
                  <span>Protected Balance (No Deduction)</span>
                  <span className="font-mono-tabular text-white font-bold">
                    {formatCrt(overlay.newBalance, overlay.newBalance >= 1 ? 4 : 9)} CRT
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
