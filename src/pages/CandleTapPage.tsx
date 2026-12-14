import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CandlestickChart,
  CheckCircle2,
  Coins,
  History,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  CANDLETAP_DAILY_ROUND_LIMIT,
  CANDLETAP_OBSERVE_MS,
  CANDLETAP_REWARD_CRT,
  CandleBar,
  CandleTapDirection,
  CandleTapRoundSummary,
  formatCrt,
} from '../shared/constants';
import { CARD_VISUALS } from '../lib/cardVisuals';
import { playCandleImpactBoom, playCandleWinFanfare } from '../lib/sound';

type ChallengePhase = 'loading' | 'observing' | 'ready' | 'resolving' | 'settled' | 'error';

interface ActiveRoundState {
  roundId: string;
  pair: string;
  seedCandles: CandleBar[];
  entryPrice: number;
  observeMs: number;
  createdAtMs: number;
}

interface ResolutionOverlayState {
  won: boolean;
  prediction: CandleTapDirection;
  actualDirection: CandleTapDirection;
  entryPrice: number;
  settlementPrice: number;
  awardedCrt: number;
  newBalance: number;
}

export const CandleTapPage: React.FC = () => {
  const { user, liveCrtBalance, apiFetch, refreshSession, navigate, notify, iamSetupRequired } =
    useCoinsRise();

  const [phase, setPhase] = useState<ChallengePhase>('loading');
  const [round, setRound] = useState<ActiveRoundState | null>(null);
  const [revealedClosing, setRevealedClosing] = useState<CandleBar[]>([]);
  const [liveDriftOffset, setLiveDriftOffset] = useState<number>(0);
  const [observeRemainingMs, setObserveRemainingMs] = useState<number>(CANDLETAP_OBSERVE_MS);
  const [dailyUsed, setDailyUsed] = useState<number>(0);
  const [dailyLimit, setDailyLimit] = useState<number>(CANDLETAP_DAILY_ROUND_LIMIT);
  const [totalWins, setTotalWins] = useState<number>(0);
  const [recentRounds, setRecentRounds] = useState<CandleTapRoundSummary[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<ResolutionOverlayState | null>(null);
  const [animatedWinCount, setAnimatedWinCount] = useState<number>(0);
  const [balanceFlash, setBalanceFlash] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const loadStatus = useCallback(async () => {
    if (iamSetupRequired) return;
    try {
      const status = await apiFetch('/api/candletap/status');
      if (typeof status?.dailyUsed === 'number') setDailyUsed(status.dailyUsed);
      if (typeof status?.dailyLimit === 'number') setDailyLimit(status.dailyLimit);
      if (typeof status?.totalWins === 'number') setTotalWins(status.totalWins);
      if (Array.isArray(status?.recentRounds)) setRecentRounds(status.recentRounds);
    } catch {
      // Non-fatal; round endpoint reports authoritative limits
    }
  }, [apiFetch, iamSetupRequired]);

  const startNewRound = useCallback(async () => {
    if (iamSetupRequired) {
      setPhase('error');
      setErrorMsg('Firebase connection setup is required before starting CandleTap rounds.');
      return;
    }

    clearAllTimers();
    setOverlay(null);
    setRevealedClosing([]);
    setLiveDriftOffset(0);
    setErrorMsg(null);
    setPhase('loading');

    try {
      const res = await apiFetch('/api/candletap/round', { method: 'POST' });
      const observeMs = Number(res.observeMs || CANDLETAP_OBSERVE_MS);
      const createdAtMs = Date.now();
      setRound({
        roundId: String(res.roundId),
        pair: String(res.pair || 'CRT / USDT'),
        seedCandles: Array.isArray(res.seedCandles) ? res.seedCandles : [],
        entryPrice: Number(res.entryPrice || 68400),
        observeMs,
        createdAtMs,
      });
      if (typeof res.dailyUsed === 'number') setDailyUsed(res.dailyUsed);
      if (typeof res.dailyLimit === 'number') setDailyLimit(res.dailyLimit);
      setObserveRemainingMs(observeMs);
      setPhase('observing');
    } catch (err: any) {
      setPhase('error');
      setErrorMsg(err?.message || 'Could not load a new market round.');
    }
  }, [apiFetch, clearAllTimers, iamSetupRequired]);

  useEffect(() => {
    loadStatus();
    startNewRound();
  }, [loadStatus, startNewRound]);

  // Smooth observation countdown
  useEffect(() => {
    if (phase !== 'observing' || !round) return;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - round.createdAtMs;
      const left = Math.max(0, round.observeMs - elapsed);
      setObserveRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(interval);
        setPhase('ready');
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [phase, round]);

  // Realistic live micro-movement on active trailing candle while observing or ready
  useEffect(() => {
    if ((phase !== 'observing' && phase !== 'ready') || user?.reducedMotion) {
      setLiveDriftOffset(0);
      return;
    }
    let tick = 0;
    const interval = window.setInterval(() => {
      tick += 1;
      const wave = Math.sin(tick * 0.65) * 14 + Math.cos(tick * 1.15) * 8;
      setLiveDriftOffset(Math.round(wave * 100) / 100);
    }, 420);
    return () => window.clearInterval(interval);
  }, [phase, user?.reducedMotion]);

  // Animated +5 CRT counter inside winning overlay
  useEffect(() => {
    if (!overlay?.won) {
      setAnimatedWinCount(0);
      return;
    }
    if (user?.reducedMotion) {
      setAnimatedWinCount(overlay.awardedCrt);
      return;
    }
    setAnimatedWinCount(0);
    let step = 0;
    const steps = 15;
    const id = window.setInterval(() => {
      step += 1;
      setAnimatedWinCount(Math.min(overlay.awardedCrt, Math.round((overlay.awardedCrt * step) / steps)));
      if (step >= steps) window.clearInterval(id);
    }, 28);
    return () => window.clearInterval(id);
  }, [overlay, user?.reducedMotion]);

  const handlePredict = async (prediction: CandleTapDirection) => {
    if (!round || phase !== 'ready' || submitting) return;
    setSubmitting(true);
    setPhase('resolving');
    setLiveDriftOffset(0);

    try {
      const res = await apiFetch('/api/candletap/resolve', {
        method: 'POST',
        body: JSON.stringify({ roundId: round.roundId, prediction }),
      });

      const closingCandles: CandleBar[] = Array.isArray(res.closingCandles) ? res.closingCandles : [];
      const won = Boolean(res.won);
      const actualDirection: CandleTapDirection =
        res.actualDirection === 'down' ? 'down' : 'up';
      const entryPrice = Number(res.entryPrice || round.entryPrice);
      const settlementPrice = Number(res.settlementPrice || entryPrice);
      const awardedCrt = Number(res.awardedCrt || 0);
      const newBalance = Number(res.crtBalance ?? liveCrtBalance);

      if (typeof res.dailyUsed === 'number') setDailyUsed(res.dailyUsed);
      if (typeof res.dailyLimit === 'number') setDailyLimit(res.dailyLimit);

      const triggerSettlementEffects = async () => {
        setPhase('settled');
        if (won) {
          setTotalWins((w) => w + 1);
          setBalanceFlash(true);
          window.setTimeout(() => setBalanceFlash(false), 1100);
          playCandleWinFanfare(user?.soundEnabled ?? true);
          if (!user?.reducedMotion) {
            confetti({
              particleCount: 110,
              spread: 82,
              origin: { y: 0.48 },
              colors: ['#f5b726', '#fde68a', '#22c55e', '#4ade80'],
            });
          }
          await refreshSession();
          notify('success', `Excellent Prediction! +${awardedCrt} CRT added to your balance.`);
        } else {
          playCandleImpactBoom(user?.soundEnabled ?? true);
          notify('info', 'Market moved opposite this round. 0 CRT awarded; balance unchanged.');
        }

        setRecentRounds((prev) => [
          {
            roundId: round.roundId,
            status: won ? 'won' : 'lost',
            prediction,
            actualDirection,
            awardedCrt,
            entryPrice,
            settlementPrice,
            resolvedAt: String(res.resolvedAt || new Date().toISOString()),
          },
          ...prev.slice(0, 7),
        ]);

        setOverlay({
          won,
          prediction,
          actualDirection,
          entryPrice,
          settlementPrice,
          awardedCrt,
          newBalance,
        });
      };

      if (user?.reducedMotion || closingCandles.length === 0) {
        setRevealedClosing(closingCandles);
        await triggerSettlementEffects();
      } else {
        closingCandles.forEach((_, idx) => {
          const t = window.setTimeout(() => {
            setRevealedClosing(closingCandles.slice(0, idx + 1));
            if (idx === closingCandles.length - 1) {
              triggerSettlementEffects();
            }
          }, (idx + 1) * 210);
          timersRef.current.push(t);
        });
      }
    } catch (err: any) {
      setPhase('ready');
      notify('error', err?.message || 'Could not submit prediction. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayedCandles = useMemo(() => {
    if (!round) return [];
    const base = round.seedCandles.map((c, idx) => {
      if (idx === round.seedCandles.length - 1 && (phase === 'observing' || phase === 'ready')) {
        const liveClose = Math.round((c.close + liveDriftOffset) * 100) / 100;
        return {
          ...c,
          close: liveClose,
          high: Math.max(c.high, liveClose + 8),
          low: Math.min(c.low, liveClose - 8),
        };
      }
      return c;
    });
    return [...base, ...revealedClosing];
  }, [round, revealedClosing, phase, liveDriftOffset]);

  const currentPrice = useMemo(() => {
    if (displayedCandles.length > 0) {
      return displayedCandles[displayedCandles.length - 1].close;
    }
    return round?.entryPrice ?? 0;
  }, [displayedCandles, round?.entryPrice]);

  const priceDelta = round ? currentPrice - round.entryPrice : 0;
  const priceDeltaPct = round && round.entryPrice > 0 ? (priceDelta / round.entryPrice) * 100 : 0;

  // Chart SVG coordinate math
  const chartGeometry = useMemo(() => {
    const W = 680;
    const H = 290;
    const padLeft = 14;
    const padRight = 76;
    const padTop = 22;
    const padBottom = 30;
    const plotW = W - padLeft - padRight;
    const plotH = H - padTop - padBottom;

    if (displayedCandles.length === 0) {
      return {
        W,
        H,
        padLeft,
        padRight,
        padTop,
        padBottom,
        plotW,
        plotH,
        minP: 68000,
        maxP: 69000,
        toY: () => padTop + plotH / 2,
        totalSlots: 23,
        stepX: plotW / 23,
      };
    }

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of displayedCandles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    if (round?.entryPrice) {
      minP = Math.min(minP, round.entryPrice);
      maxP = Math.max(maxP, round.entryPrice);
    }
    const spread = Math.max(40, maxP - minP);
    minP -= spread * 0.14;
    maxP += spread * 0.14;
    const range = maxP - minP || 1;
    const totalSlots = Math.max(23, displayedCandles.length);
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
  }, [displayedCandles, round?.entryPrice]);

  const limitReached = dailyUsed >= dailyLimit;

  return (
    <div
      className={`max-w-4xl mx-auto space-y-4 pb-6 ${
        overlay && !overlay.won && !user?.reducedMotion ? 'animate-candle-boom-shake' : ''
      }`}
    >
      {/* Top Bar: Back Button + Live CRT Balance */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('daily-reward')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#110e08] border border-stone-700/90 hover:border-[#f5b726]/70 text-xs sm:text-sm font-semibold text-stone-100 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#f5b726]" />
          Back to Daily Reward
        </button>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="rounded-xl bg-[#110e08] border border-stone-800 px-3.5 py-2 text-right">
            <div className="text-[10px] text-stone-400">Today&apos;s Rounds</div>
            <div className="font-mono-tabular text-xs sm:text-sm font-bold text-stone-100">
              {dailyUsed} / {dailyLimit}
            </div>
          </div>

          <div
            className={`rounded-xl bg-[#110e08] border border-[#f5b726]/55 px-4 py-2 text-right transition-all ${
              balanceFlash ? 'animate-balance-glow' : ''
            }`}
          >
            <div className="text-[10px] text-[#fde68a] font-medium flex items-center justify-end gap-1">
              <Coins className="w-3 h-3 text-[#f5b726]" />
              Your CRT Balance
            </div>
            <div className="font-mono-tabular text-sm sm:text-base font-extrabold text-white">
              {formatCrt(liveCrtBalance, liveCrtBalance >= 1 ? 4 : 9)}{' '}
              <span className="text-[#f5b726]">CRT</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dark Trading Arena Card */}
      <div className="relative overflow-hidden rounded-2xl bg-[#090805] border border-[#f5b726]/55 p-4 sm:p-5 space-y-4 shadow-[0_14px_36px_rgba(0,0,0,0.75)]">
        <img
          src={CARD_VISUALS.financialCharts}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-12"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0f0c06]/90 via-[#090704]/95 to-[#060503]"
        />

        <div className="relative z-10 space-y-4">
          {/* Header & Live Price Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800/90 pb-3.5">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#f5b726]/25 to-[#8a5d10]/20 border border-[#f5b726]/65 flex items-center justify-center">
                  <CandlestickChart className="w-5 h-5 text-[#f5b726]" />
                </div>
                <div>
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-[#f5b726] leading-tight">
                    CandleTap Market Challenge
                  </h1>
                  <p className="text-xs text-stone-300 mt-0.5">
                    Watch the live candles move, then predict whether the next 5 bars close Higher or Lower.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 bg-black/55 border border-stone-800 rounded-xl px-3.5 py-2 shrink-0">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-stone-400">
                  {round?.pair || 'CRT / USDT'}
                </div>
                <div className="font-mono-tabular text-base sm:text-lg font-extrabold text-white">
                  ${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`font-mono-tabular text-xs font-bold ${
                    priceDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {priceDelta >= 0 ? '+' : ''}
                  {priceDelta.toFixed(2)} ({priceDelta >= 0 ? '+' : ''}
                  {priceDeltaPct.toFixed(2)}%)
                </div>
                <div className="text-[11px] font-bold text-[#f5b726]">
                  Win +{CANDLETAP_REWARD_CRT} CRT
                </div>
              </div>
            </div>
          </div>

          {/* Interactive SVG Candlestick Screen */}
          <div className="relative rounded-2xl bg-[#050504] border border-stone-800/90 p-2 sm:p-3 overflow-hidden">
            {/* Phase banner top-left */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 text-xs">
              <div className="flex items-center gap-2 font-medium">
                {phase === 'observing' && (
                  <span className="text-[#fde68a]">
                    Observing market action… {(observeRemainingMs / 1000).toFixed(1)}s
                  </span>
                )}
                {phase === 'ready' && (
                  <span className="text-emerald-300">
                    Setup locked — Choose UP (Green) or DOWN (Red) below
                  </span>
                )}
                {phase === 'resolving' && (
                  <span className="text-[#f5b726]">Printing settlement candlesticks…</span>
                )}
                {phase === 'settled' && (
                  <span className="text-stone-200">
                    Round settled · Entry ${round?.entryPrice.toFixed(2)}
                  </span>
                )}
                {phase === 'loading' && <span className="text-stone-400">Connecting live candlestick stream…</span>}
                {phase === 'error' && <span className="text-red-400">{errorMsg}</span>}
              </div>

              {round && (
                <div className="font-mono-tabular text-[11px] text-[#fde68a]">
                  Entry Reference: ${round.entryPrice.toFixed(2)}
                </div>
              )}
            </div>

            {phase === 'error' ? (
              <div className="h-[250px] sm:h-[290px] flex flex-col items-center justify-center text-center px-4 space-y-3">
                <ShieldAlert className="w-9 h-9 text-amber-400" />
                <p className="text-sm text-stone-200 max-w-md">{errorMsg}</p>
                {!limitReached && (
                  <button
                    type="button"
                    onClick={startNewRound}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black text-xs font-bold cursor-pointer"
                  >
                    Retry Market Connection
                  </button>
                )}
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${chartGeometry.W} ${chartGeometry.H}`}
                className="w-full h-[230px] sm:h-[290px] select-none"
                role="img"
                aria-label="Live CandleTap candlestick chart"
              >
                <defs>
                  <linearGradient id="ctBgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#141008" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#050504" stopOpacity="0.95" />
                  </linearGradient>
                </defs>

                <rect
                  x={chartGeometry.padLeft}
                  y={chartGeometry.padTop}
                  width={chartGeometry.plotW}
                  height={chartGeometry.plotH}
                  rx="6"
                  fill="url(#ctBgGrad)"
                />

                {/* Horizontal price gridlines + right axis */}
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
                        stroke="#292524"
                        strokeWidth="1"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={chartGeometry.padLeft + chartGeometry.plotW + 8}
                        y={y + 4}
                        fill="#a8a29e"
                        fontSize="10.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {price.toFixed(0)}
                      </text>
                    </g>
                  );
                })}

                {/* Entry Price Dashed Reference Line */}
                {round && (
                  <g>
                    <line
                      x1={chartGeometry.padLeft}
                      x2={chartGeometry.padLeft + chartGeometry.plotW}
                      y1={chartGeometry.toY(round.entryPrice)}
                      y2={chartGeometry.toY(round.entryPrice)}
                      stroke="#f5b726"
                      strokeOpacity="0.85"
                      strokeWidth="1.4"
                      strokeDasharray="6 4"
                    />
                    <rect
                      x={chartGeometry.padLeft + chartGeometry.plotW + 4}
                      y={chartGeometry.toY(round.entryPrice) - 10}
                      width="68"
                      height="20"
                      rx="4"
                      fill="#f5b726"
                    />
                    <text
                      x={chartGeometry.padLeft + chartGeometry.plotW + 38}
                      y={chartGeometry.toY(round.entryPrice) + 3.5}
                      textAnchor="middle"
                      fill="#090704"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {round.entryPrice.toFixed(1)}
                    </text>
                  </g>
                )}

                {/* Vertical separator between setup candles and prediction zone */}
                <line
                  x1={chartGeometry.padLeft + 18 * chartGeometry.stepX}
                  x2={chartGeometry.padLeft + 18 * chartGeometry.stepX}
                  y1={chartGeometry.padTop}
                  y2={chartGeometry.padTop + chartGeometry.plotH}
                  stroke="#f5b726"
                  strokeOpacity="0.28"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />

                {/* Future Prediction Zone shading when waiting */}
                {revealedClosing.length === 0 && (
                  <g>
                    <rect
                      x={chartGeometry.padLeft + 18 * chartGeometry.stepX}
                      y={chartGeometry.padTop}
                      width={chartGeometry.plotW - 18 * chartGeometry.stepX}
                      height={chartGeometry.plotH}
                      fill="#f5b726"
                      fillOpacity="0.04"
                    />
                    <text
                      x={chartGeometry.padLeft + 20.5 * chartGeometry.stepX}
                      y={chartGeometry.padTop + chartGeometry.plotH / 2 - 6}
                      textAnchor="middle"
                      fill="#fde68a"
                      fillOpacity="0.65"
                      fontSize="11"
                      fontWeight="600"
                    >
                      NEXT 5 BARS
                    </text>
                    <text
                      x={chartGeometry.padLeft + 20.5 * chartGeometry.stepX}
                      y={chartGeometry.padTop + chartGeometry.plotH / 2 + 12}
                      textAnchor="middle"
                      fill="#a8a29e"
                      fontSize="10"
                    >
                      UP or DOWN?
                    </text>
                  </g>
                )}

                {/* OHLC Candlesticks */}
                {displayedCandles.map((bar, idx) => {
                  const isUp = bar.close >= bar.open;
                  const bodyColor = isUp ? '#22c55e' : '#ef4444';
                  const wickColor = isUp ? '#4ade80' : '#f87171';
                  const cx = chartGeometry.padLeft + (idx + 0.5) * chartGeometry.stepX;
                  const bodyW = Math.max(6, Math.min(16, chartGeometry.stepX * 0.62));
                  const highY = chartGeometry.toY(bar.high);
                  const lowY = chartGeometry.toY(bar.low);
                  const openY = chartGeometry.toY(bar.open);
                  const closeY = chartGeometry.toY(bar.close);
                  const topY = Math.min(openY, closeY);
                  const bodyH = Math.max(3, Math.abs(closeY - openY));
                  const isSettlementBar = idx >= 18;

                  return (
                    <g key={`${bar.timeLabel}-${idx}`}>
                      {/* Wick */}
                      <line
                        x1={cx}
                        x2={cx}
                        y1={highY}
                        y2={lowY}
                        stroke={wickColor}
                        strokeWidth={isSettlementBar ? '2.1' : '1.6'}
                      />
                      {/* Candle Body */}
                      <rect
                        x={cx - bodyW / 2}
                        y={topY}
                        width={bodyW}
                        height={bodyH}
                        rx="1.5"
                        fill={bodyColor}
                        stroke={isSettlementBar ? '#fef08a' : wickColor}
                        strokeOpacity={isSettlementBar ? 0.65 : 0.35}
                        strokeWidth={isSettlementBar ? '1' : '0.6'}
                      />
                      {/* X-axis sparse timestamps */}
                      {idx % 5 === 0 && (
                        <text
                          x={cx}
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
              </svg>
            )}
          </div>

          {/* Prediction Action Area */}
          {phase === 'settled' ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl bg-black/55 border border-stone-800 px-4 py-3">
              <div className="text-xs sm:text-sm text-stone-200">
                {overlay ? (
                  <span>Round complete. Ready for the next market setup?</span>
                ) : (
                  <span>
                    Last round settled at <strong className="text-white">${currentPrice.toFixed(2)}</strong>.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={startNewRound}
                disabled={limitReached}
                className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-bold text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-4 h-4" />
                {limitReached ? 'Daily Limit Reached' : 'Start Next Round'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handlePredict('up')}
                disabled={phase !== 'ready' || submitting}
                className="min-h-[56px] rounded-xl px-5 py-3 bg-gradient-to-r from-emerald-700 via-emerald-600 to-green-500 text-white border border-emerald-300/50 shadow-[0_6px_22px_rgba(34,197,94,0.28)] hover:brightness-110 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-lg bg-black/25 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-emerald-100" />
                  </div>
                  <div>
                    <div className="text-sm sm:text-base font-extrabold tracking-tight">
                      {phase === 'observing'
                        ? `Observing… ${(observeRemainingMs / 1000).toFixed(1)}s`
                        : phase === 'resolving'
                        ? 'Settling…'
                        : 'Bullish · Green (UP)'}
                    </div>
                    <div className="text-[11px] text-emerald-100/90">
                      Predict market closes higher (+{CANDLETAP_REWARD_CRT} CRT)
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-extrabold bg-black/30 px-2.5 py-1 rounded-lg">
                  UP
                </span>
              </button>

              <button
                type="button"
                onClick={() => handlePredict('down')}
                disabled={phase !== 'ready' || submitting}
                className="min-h-[56px] rounded-xl px-5 py-3 bg-gradient-to-r from-red-800 via-red-600 to-rose-500 text-white border border-red-300/50 shadow-[0_6px_22px_rgba(239,68,68,0.28)] hover:brightness-110 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-lg bg-black/25 flex items-center justify-center shrink-0">
                    <TrendingDown className="w-5 h-5 text-red-100" />
                  </div>
                  <div>
                    <div className="text-sm sm:text-base font-extrabold tracking-tight">
                      {phase === 'observing'
                        ? `Observing… ${(observeRemainingMs / 1000).toFixed(1)}s`
                        : phase === 'resolving'
                        ? 'Settling…'
                        : 'Bearish · Red (DOWN)'}
                    </div>
                    <div className="text-[11px] text-red-100/90">
                      Predict market closes lower (+{CANDLETAP_REWARD_CRT} CRT)
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-extrabold bg-black/30 px-2.5 py-1 rounded-lg">
                  DOWN
                </span>
              </button>
            </div>
          )}

          {/* Rules Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
            <div className="rounded-xl bg-black/45 border border-stone-800/80 px-3.5 py-2.5">
              <div className="font-semibold text-[#fde68a]">1. Observe Live Candles</div>
              <div className="text-stone-400 mt-0.5">
                Watch the 18-bar setup and entry price line settle before locking your call.
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800/80 px-3.5 py-2.5">
              <div className="font-semibold text-emerald-300">2. Win +5 CRT Instant</div>
              <div className="text-stone-400 mt-0.5">
                Correct predictions credit +5 CRT directly to your main Coins Rise balance &amp; ledger.
              </div>
            </div>
            <div className="rounded-xl bg-black/45 border border-stone-800/80 px-3.5 py-2.5">
              <div className="font-semibold text-stone-200">3. Zero Balance Risk</div>
              <div className="text-stone-400 mt-0.5">
                Wrong predictions award 0 CRT and never deduct from your mined CRT balance.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent CandleTap Activity */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#f5b726]" />
            Recent CandleTap Rounds
            <span className="text-xs font-normal text-stone-400 font-mono-tabular">
              ({totalWins} total wins)
            </span>
          </h2>
          <button
            type="button"
            onClick={() => navigate('history')}
            className="text-xs font-semibold text-[#fde68a] hover:underline cursor-pointer"
          >
            View Full CRT History →
          </button>
        </div>

        {recentRounds.length === 0 ? (
          <div className="text-xs text-stone-400 py-3 text-center">
            No completed CandleTap rounds yet. Predict UP or DOWN above to earn +5 CRT per correct call!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recentRounds.map((r) => {
              const won = r.status === 'won';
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
                        <TrendingDown className="w-3.5 h-3.5 text-red-400" />
                      )}
                      Called {r.prediction === 'up' ? 'Bullish UP' : 'Bearish DOWN'} · Closed{' '}
                      {r.actualDirection === 'up' ? 'Higher' : 'Lower'}
                    </div>
                    <div className="text-[11px] text-stone-400 font-mono-tabular mt-0.5">
                      ${r.entryPrice.toFixed(2)} → ${r.settlementPrice.toFixed(2)}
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

      {/* Cinematic Winning & Dramatic Losing Modals */}
      {overlay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={overlay.won ? 'CandleTap Victory Reward' : 'CandleTap Round Missed'}
        >
          {overlay.won ? (
            <div className="animate-celebrate-pop relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#2a1d06] via-[#130e06] to-[#080604] border-2 border-[#f5b726] p-6 text-center shadow-[0_0_70px_rgba(245,183,38,0.45)] overflow-hidden">
              {/* Rotating Golden Light Halo */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-[conic-gradient(from_0deg,rgba(245,183,38,0.28),transparent_40%,rgba(34,197,94,0.22),transparent_80%,rgba(245,183,38,0.28))] blur-md ${
                  !user?.reducedMotion ? 'animate-victory-halo' : ''
                }`}
              />

              {/* Floating Animated Gold Coins */}
              {!user?.reducedMotion && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {[
                    { cx: '-85px', cy: '-95px', delay: '0s', left: '46%', top: '36%' },
                    { cx: '85px', cy: '-92px', delay: '0.2s', left: '54%', top: '36%' },
                    { cx: '-52px', cy: '-115px', delay: '0.45s', left: '38%', top: '42%' },
                    { cx: '58px', cy: '-112px', delay: '0.6s', left: '62%', top: '42%' },
                    { cx: '0px', cy: '-122px', delay: '0.32s', left: '50%', top: '34%' },
                  ].map((c, idx) => (
                    <span
                      key={idx}
                      style={
                        {
                          left: c.left,
                          top: c.top,
                          animationDelay: c.delay,
                          '--cx': c.cx,
                          '--cy': c.cy,
                        } as React.CSSProperties
                      }
                      className="animate-celebrate-coin absolute w-7 h-7 rounded-full bg-gradient-to-br from-[#fef08a] via-[#f5b726] to-[#a16207] border border-[#fef3c7] flex items-center justify-center text-[9px] font-black text-black shadow-[0_0_14px_rgba(245,183,38,0.8)]"
                    >
                      CRT
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setOverlay(null)}
                aria-label="Close victory modal"
                className="absolute top-3.5 right-3.5 z-20 p-2 rounded-lg text-stone-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative z-10 space-y-3.5 pt-2">
                {/* Glowing Golden Trophy Crest */}
                <div className="mx-auto w-22 h-22 rounded-full bg-gradient-to-b from-[#fde68a] via-[#f5b726] to-[#92400e] p-[2px] shadow-[0_0_38px_rgba(245,183,38,0.65)]">
                  <div className="w-full h-full rounded-full bg-[#120d05] flex items-center justify-center">
                    <Trophy className="w-11 h-11 text-[#f5b726] drop-shadow-[0_0_12px_rgba(245,183,38,0.8)]" />
                  </div>
                </div>

                {/* Success Badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-950/75 border border-emerald-400/50 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-[#fde68a]" />
                  Market Prediction Verified
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  Excellent Prediction! You Earned +{overlay.awardedCrt} CRT!
                </h3>

                {/* Large Animated +5 CRT Readout */}
                <div className="py-1">
                  <div className="font-mono-tabular text-4xl sm:text-5xl font-black text-[#f5b726] drop-shadow-[0_0_24px_rgba(245,183,38,0.7)]">
                    +{animatedWinCount} CRT
                  </div>
                </div>

                <div className="rounded-xl bg-black/60 border border-[#f5b726]/35 px-4 py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between text-stone-300">
                    <span>Entry → Settlement</span>
                    <span className="font-mono-tabular text-emerald-300 font-semibold">
                      ${overlay.entryPrice.toFixed(2)} → ${overlay.settlementPrice.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-300">
                    <span>Updated CRT Balance</span>
                    <span className="font-mono-tabular text-white font-bold">
                      {formatCrt(overlay.newBalance, overlay.newBalance >= 1 ? 4 : 9)} CRT
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOverlay(null);
                    if (!limitReached) startNewRound();
                  }}
                  className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-extrabold text-sm hover:brightness-110 cursor-pointer shadow-[0_6px_22px_rgba(245,183,38,0.4)]"
                >
                  Continue
                </button>
              </div>
            </div>
          ) : (
            <div className="animate-celebrate-pop relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#2a0a0a] via-[#140707] to-[#090505] border-2 border-red-500/80 p-6 text-center shadow-[0_0_65px_rgba(239,68,68,0.4)] overflow-hidden">
              {/* Red Boom Shockwave Rings */}
              {!user?.reducedMotion && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="animate-loss-shockwave w-36 h-36 rounded-full border-4 border-red-500/65" />
                </div>
              )}

              <button
                type="button"
                onClick={() => setOverlay(null)}
                aria-label="Close round result"
                className="absolute top-3.5 right-3.5 z-20 p-2 rounded-lg text-stone-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative z-10 space-y-3.5 pt-2">
                <div className="mx-auto w-20 h-20 rounded-full bg-gradient-to-b from-red-500 via-red-700 to-red-950 p-[2px] shadow-[0_0_32px_rgba(239,68,68,0.55)]">
                  <div className="w-full h-full rounded-full bg-[#130606] flex items-center justify-center">
                    <ShieldAlert className="w-10 h-10 text-red-400" />
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-950/80 border border-red-500/45 text-red-300 text-xs font-bold uppercase tracking-wider">
                  Market Impact · Incorrect Prediction
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Market Moved Opposite!
                </h3>

                <div className="font-mono-tabular text-3xl font-black text-red-400">
                  0 CRT Earned
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  You predicted{' '}
                  <strong className="text-white">
                    {overlay.prediction === 'up' ? 'Bullish UP' : 'Bearish DOWN'}
                  </strong>
                  , while the market closed{' '}
                  <strong className="text-red-300">
                    {overlay.actualDirection === 'up' ? 'Higher (UP)' : 'Lower (DOWN)'}
                  </strong>
                  . Your existing CRT balance remains safe with 0 CRT deducted.
                </p>

                <div className="rounded-xl bg-black/60 border border-red-500/30 px-4 py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between text-stone-300">
                    <span>Entry → Settlement</span>
                    <span className="font-mono-tabular text-red-300 font-semibold">
                      ${overlay.entryPrice.toFixed(2)} → ${overlay.settlementPrice.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-300">
                    <span>Protected CRT Balance</span>
                    <span className="font-mono-tabular text-white font-bold">
                      {formatCrt(overlay.newBalance, overlay.newBalance >= 1 ? 4 : 9)} CRT
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOverlay(null);
                    if (!limitReached) startNewRound();
                  }}
                  className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-extrabold text-sm hover:brightness-110 cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4" />
                  {limitReached ? 'Continue' : 'Try Next Round'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
