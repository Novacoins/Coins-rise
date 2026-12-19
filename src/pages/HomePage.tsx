import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Calendar,
  ChevronRight,
  Info,
  Pickaxe,
  Settings,
  X,
} from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  computeIllustrativeUsdEstimate,
  countryCodeToFlag,
  CRT_TO_USD_RANGES,
  DAILY_RESET_TIMEZONE,
  DAILY_TAP_LIMIT,
  DECORATIVE_12_CANDLES,
  formatCrt,
  formatScaledUnits,
  MiningTier,
  resolveApiUrl,
  TAP_COOLDOWN_MS,
  TIER_CONFIG,
} from '../shared/constants';
import { TierSymbol } from '../components/TierSymbol';
import { InteractiveMiner, MinerPhase } from '../components/InteractiveMiner';
import { MinerAvatarBadge, VerificationBadge } from '../components/IdentityVisuals';
import { CrtBalanceDisplay } from '../components/CrtBalanceDisplay';
import { CinematicMarketChartIcon } from '../components/CinematicMarketChartIcon';
import { playPickaxeStrike } from '../lib/sound';
import { DAILY_GIFT_3D_IMG } from '../lib/cardVisuals';

const CRT_BALANCE_CANDLE_ICON_URL =
  'https://i.postimg.cc/RZvFcRVY/file-00000000026081f4b7f2e86bfc7fddc7.png';

const CandlestickFallbackSvg: React.FC = () => (
  <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
    <rect x="7" y="18" width="4" height="8" rx="1" fill="#ef4444" />
    <line x1="9" y1="15" x2="9" y2="28" stroke="#fca5a5" strokeWidth="1.2" />
    <rect x="16" y="13" width="4.5" height="12" rx="1" fill="#22c55e" />
    <line x1="18.25" y1="10" x2="18.25" y2="27" stroke="#86efac" strokeWidth="1.2" />
    <rect x="25" y="7" width="5" height="17" rx="1" fill="#f5b726" />
    <line x1="27.5" y1="4.5" x2="27.5" y2="27" stroke="#fde68a" strokeWidth="1.2" />
  </svg>
);

const GoldCoinGleamSvg: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <defs>
      <radialGradient id="crPopupCoin" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="55%" stopColor="#f5b726" />
        <stop offset="100%" stopColor="#92400e" />
      </radialGradient>
    </defs>
    <circle cx="12" cy="12" r="9.5" fill="url(#crPopupCoin)" stroke="#fde68a" strokeWidth="1.3" />
    <circle cx="12" cy="12" r="6.2" fill="none" stroke="#fef08a" strokeOpacity="0.65" strokeWidth="0.9" />
    <path d="M12 8.2v7.6M9.5 10.6h5M9.5 13.4h5" stroke="#78350f" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

interface StrikeBurst {
  id: number;
  x: number;
  y: number;
  flyDx: number;
  flyDy: number;
  impacted: boolean;
  verified: boolean;
}

export const HomePage: React.FC = () => {
  const {
    user,
    liveCrtBalance,
    liveCrtUnits,
    liveCrtFormatted9,
    navigate,
    apiFetch,
    notify,
    syncUserFromServer,
    iamSetupRequired,
    rewardPulseKey,
    lastRewardEvent,
    plus5RemainingLabel,
    plus5ProgressPct,
    loading,
    lagosTodayKey,
    nextDailyRewardCrt,
    nextDailyScheduleDay,
    offline,
    preloadBrainChallenge,
  } = useCoinsRise();

  const [precisionModalOpen, setPrecisionModalOpen] = useState(false);
  const [minerPhase, setMinerPhase] = useState<MinerPhase>('ready');
  const [tapPending, setTapPending] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [bursts, setBursts] = useState<StrikeBurst[]>([]);
  const [balancePulse, setBalancePulse] = useState(false);
  const [depositFlash, setDepositFlash] = useState(false);
  const [liveBtcQuote, setLiveBtcQuote] = useState<{ price: number; change24h: number } | null>(null);
  const [candleIconError, setCandleIconError] = useState(false);
  const phaseTimersRef = useRef<number[]>([]);
  const balanceTargetRef = useRef<HTMLDivElement>(null);
  const lastHandledTransferRef = useRef<number>(0);

  const clearPhaseTimers = () => {
    phaseTimersRef.current.forEach((id) => window.clearTimeout(id));
    phaseTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearPhaseTimers();
      setBursts([]);
    };
  }, []);

  // Pulse balance bar whenever any unified reward (daily reward, challenge, tap, etc.) arrives
  useEffect(() => {
    if (!lastRewardEvent || lastRewardEvent.timestamp === lastHandledTransferRef.current) return;
    lastHandledTransferRef.current = lastRewardEvent.timestamp;
    setBalancePulse(true);
    const t = window.setTimeout(() => setBalancePulse(false), 950);
    return () => window.clearTimeout(t);
  }, [lastRewardEvent]);

  // Optional live BTC market reference pill ONLY if CoinGecko API returns valid data
  useEffect(() => {
    let active = true;
    fetch(resolveApiUrl('/api/market/assets'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.assets?.length) return;
        const btc = data.assets.find((a: any) => a.id === 'bitcoin');
        if (btc && Number.isFinite(Number(btc.current_price))) {
          setLiveBtcQuote({
            price: Number(btc.current_price),
            change24h: Number(btc.price_change_percentage_24h || 0),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Quietly preload today's Daily Brain Challenge so opening the page is instantaneous
  useEffect(() => {
    if (!user?.uid || iamSetupRequired || offline) return;
    const t = window.setTimeout(() => {
      preloadBrainChallenge();
    }, 350);
    return () => window.clearTimeout(t);
  }, [user?.uid, iamSetupRequired, offline, preloadBrainChallenge]);

  const activeTier: MiningTier = user?.tier || 'plus2';
  const activeTierCfg = TIER_CONFIG[activeTier];
  const soundEnabled = user?.soundEnabled ?? true;
  const reducedMotion = user?.reducedMotion ?? false;

  const usdEstimate = useMemo(
    () => computeIllustrativeUsdEstimate(liveCrtBalance),
    [liveCrtBalance]
  );

  const todayValidTaps =
    user?.dailyTapDate === lagosTodayKey ? user?.dailyTapCount || 0 : 0;
  const remainingValidTaps = Math.max(0, DAILY_TAP_LIMIT - todayValidTaps);

  const dailyLimitReached = remainingValidTaps <= 0;

  const handleMinerTap = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const now = Date.now();
    if (dailyLimitReached) {
      notify(
        'info',
        `Daily digging limit of ${DAILY_TAP_LIMIT} valid taps reached (0 Valid Taps Today). Resets at midnight ${DAILY_RESET_TIMEZONE} time.`
      );
      return;
    }
    if (tapPending || now < cooldownUntil) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;
    const impactX = Number.isFinite(clickX) && clickX > 46 && clickX < 88 ? clickX : 66;
    const impactY = Number.isFinite(clickY) && clickY > 30 && clickY < 80 ? clickY : 60;

    let flyDx = -72;
    let flyDy = -195;
    if (balanceTargetRef.current) {
      const balRect = balanceTargetRef.current.getBoundingClientRect();
      const startClientX = rect.left + (impactX / 100) * rect.width;
      const startClientY = rect.top + (impactY / 100) * rect.height;
      flyDx = Math.round(balRect.left + balRect.width * 0.45 - startClientX);
      flyDy = Math.round(balRect.top + balRect.height * 0.5 - startClientY);
    }

    setTapPending(true);
    clearPhaseTimers();

    const strikeId = now;
    const contactX = 69;
    const contactY = 72;
    setBursts((prev) => [
      ...prev.slice(-3),
      { id: strikeId, x: impactX, y: impactY, flyDx, flyDy, impacted: false, verified: false },
    ]);

    // 4-Stage Natural Digging Motion:
    // Stage 1 (0ms): Pickaxe Raised -> Stage 2 (140ms): Smooth Downward Swing ->
    // Stage 3 (290ms): Visible Contact with Gold Vein + Sparks/Fragments -> Stage 4 (490ms): Gradual Recovery -> Ready (670ms)
    setMinerPhase('windup');

    const tSwing = window.setTimeout(() => {
      setMinerPhase('swing');
    }, 140);

    const tStrike = window.setTimeout(() => {
      setMinerPhase('strike');
      setDepositFlash(true);
      playPickaxeStrike(soundEnabled);
      setBursts((prev) =>
        prev.map((b) =>
          b.id === strikeId ? { ...b, x: contactX, y: contactY, impacted: true } : b
        )
      );
    }, 290);

    const tRecover = window.setTimeout(() => {
      setDepositFlash(false);
      setMinerPhase('recover');
    }, 490);

    const tReady = window.setTimeout(() => {
      setMinerPhase('ready');
    }, 670);

    phaseTimersRef.current.push(tSwing, tStrike, tRecover, tReady);

    const reqId = `${now}_${Math.random().toString(36).slice(2, 9)}`;
    try {
      const res = await apiFetch('/api/mining/tap', {
        method: 'POST',
        body: JSON.stringify({ clientRequestId: reqId }),
      });

      setCooldownUntil(now + TAP_COOLDOWN_MS);
      if (res?.user) {
        syncUserFromServer(res.user);
      }

      setBursts((prev) =>
        prev.map((b) => (b.id === strikeId ? { ...b, impacted: true, verified: true } : b))
      );

      if (res?.awardedCrt) {
        window.setTimeout(() => {
          setBalancePulse(true);
          window.setTimeout(() => setBalancePulse(false), 850);
        }, 560);
      }

      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== strikeId));
      }, 1150);
    } catch (err: any) {
      clearPhaseTimers();
      setDepositFlash(false);
      setMinerPhase('ready');
      setBursts((prev) => prev.filter((b) => b.id !== strikeId));
      if (err?.code === 'TAP_COOLDOWN' || err?.code === 'DAILY_TAP_LIMIT') {
        const waitMs = err?.payload?.waitMs || TAP_COOLDOWN_MS;
        setCooldownUntil(Date.now() + waitMs);
        notify('info', err.message);
      } else {
        notify('error', err?.message || 'Tap could not be verified by backend.');
      }
    } finally {
      setTapPending(false);
    }
  };

  return (
    <div className="space-y-1.5 sm:space-y-2 max-w-5xl mx-auto">
      {/* 2. Realistic 12-Candlestick Tier Chart (4 Red +2, 4 Green +5, 4 Gold +10; NO 1-12 labels; 3D Daily Reward Icon ONLY) */}
      <section
        aria-label="Coins Rise 12-candlestick tier progression chart and CRT to USD conversion reference"
        className="rounded-2xl bg-[#0b0906] border border-[#f5b726]/45 p-2 sm:p-3 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
      >
        {/* Chart Top Header: 3D Daily Reward Icon ONLY (no text beside it) + optional live BTC market pill */}
        <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-stone-800/80">
          <button
            type="button"
            onClick={() => navigate('daily-reward')}
            title={`Open Day ${nextDailyScheduleDay} Daily Reward (+${nextDailyRewardCrt} CRT)`}
            aria-label={`Open Day ${nextDailyScheduleDay} Daily Reward (+${nextDailyRewardCrt} CRT)`}
            className="cr-nav-tile-clip relative w-9 h-9 p-[1.5px] bg-gradient-to-b from-[#f3c75a] via-[#b8821d] to-[#593b0a] shadow-[0_3px_10px_rgba(245,183,38,0.28)] cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
          >
            <span className="cr-nav-inner-clip w-full h-full bg-[#0a0704] flex items-center justify-center overflow-hidden">
              <img
                src={DAILY_GIFT_3D_IMG}
                alt="3D Daily Reward gift box icon"
                referrerPolicy="no-referrer"
                className="cr-nav-icon-mask w-7 h-7 object-contain scale-110 pointer-events-none select-none"
              />
            </span>
          </button>

          <div className="flex items-center gap-2">
            {liveBtcQuote && (
              <button
                type="button"
                onClick={() => navigate('crypto-market')}
                className="text-[10px] sm:text-[11px] font-mono-tabular px-2 py-0.5 rounded-md bg-black/60 border border-stone-700 text-stone-200 hover:border-[#f5b726]/50 cursor-pointer"
                title="Live CoinGecko market reference (separate from CRT points)"
              >
                BTC/USD: ${liveBtcQuote.price.toLocaleString()}{' '}
                <span className={liveBtcQuote.change24h >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                  ({liveBtcQuote.change24h >= 0 ? '+' : ''}
                  {liveBtcQuote.change24h.toFixed(1)}%)
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2 items-stretch">
          {/* Main Expanded Clickable Candlestick Plot -> Navigates directly to CandleTap Market Challenge */}
          <button
            type="button"
            onClick={() => navigate('candletap')}
            aria-label="Open CandleTap Market Challenge from candlestick chart"
            title="Tap anywhere on chart to enter CandleTap Market Challenge"
            className="col-span-8 sm:col-span-9 group relative rounded-xl bg-gradient-to-b from-[#07150d]/80 via-[#0d0a06] to-[#080704] border border-stone-800/90 hover:border-[#f5b726]/70 pt-3 pb-2 px-1.5 sm:px-3 overflow-hidden text-left cursor-pointer transition-all duration-200 shadow-[inset_0_0_24px_rgba(245,183,38,0.06)] focus-visible:outline-2 focus-visible:outline-[#f5b726]"
          >
            {/* Subtle top prompt inside chart so users know tapping launches CandleTap */}
            <div className="flex items-center justify-between gap-2 pb-1 px-0.5 relative z-20">
              <span className="text-[9px] sm:text-[10.5px] font-semibold text-stone-300/90 truncate">
                Visual Tier Preview
              </span>
              <span className="text-[9px] sm:text-[10.5px] font-bold text-[#fde68a] group-hover:text-[#f5b726] transition-colors whitespace-nowrap">
                Tap chart to enter CandleTap →
              </span>
            </div>

            {/* Subtle horizontal market reference gridlines */}
            <div
              aria-hidden="true"
              className="absolute inset-x-2 top-7 bottom-3 flex flex-col justify-between pointer-events-none opacity-20"
            >
              <div className="border-b border-dashed border-stone-600" />
              <div className="border-b border-dashed border-stone-600" />
              <div className="border-b border-dashed border-stone-600" />
              <div className="border-b border-dashed border-stone-600" />
            </div>

            {/* Continuously drifting wave layer */}
            <svg
              viewBox="0 0 600 140"
              preserveAspectRatio="none"
              aria-hidden="true"
              className={`absolute inset-x-0 top-5 h-[calc(100%-1.25rem)] w-full pointer-events-none opacity-50 ${
                reducedMotion ? '' : 'animate-chart-drift'
              }`}
            >
              <defs>
                <linearGradient id="crWaveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f5b726" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#f5b726" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 112 L48 98 L96 105 L150 82 L205 90 L265 65 L320 74 L380 48 L440 56 L505 28 L555 37 L600 14 L600 140 L0 140 Z"
                fill="url(#crWaveFill)"
              />
              <path
                d="M0 112 L48 98 L96 105 L150 82 L205 90 L265 65 L320 74 L380 48 L440 56 L505 28 L555 37 L600 14"
                fill="none"
                stroke="#f5b726"
                strokeOpacity="0.58"
                strokeWidth="1.7"
              />
            </svg>

            {/* Exact 12 Realistic Candlesticks (4 Red +2, 4 Green +5, 4 Gold +10; depth & glow; whole plot opens CandleTap) */}
            <div className="grid grid-cols-12 gap-1 sm:gap-2 items-stretch h-[112px] sm:h-[136px] lg:h-[152px] relative z-10 pointer-events-none">
              {DECORATIVE_12_CANDLES.map((candle, idx) => {
                const bodyColor =
                  candle.tier === 'plus2'
                    ? 'bg-gradient-to-b from-red-400 via-red-600 to-red-900 border-red-300/80 shadow-[0_6px_14px_rgba(239,68,68,0.48)]'
                    : candle.tier === 'plus5'
                    ? 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-900 border-emerald-200/80 shadow-[0_6px_14px_rgba(34,197,94,0.48)]'
                    : 'bg-gradient-to-b from-[#fef08a] via-[#f5b726] to-[#9a5c07] border-[#fde68a]/90 shadow-[0_6px_16px_rgba(245,183,38,0.58)]';
                const wickColor =
                  candle.tier === 'plus2'
                    ? 'bg-red-400/95 shadow-[0_0_6px_rgba(248,113,113,0.75)]'
                    : candle.tier === 'plus5'
                    ? 'bg-emerald-400/95 shadow-[0_0_6px_rgba(52,211,153,0.75)]'
                    : 'bg-[#fde68a]/95 shadow-[0_0_8px_rgba(253,230,138,0.85)]';
                const labelColor =
                  candle.tier === 'plus2'
                    ? 'text-red-400'
                    : candle.tier === 'plus5'
                    ? 'text-emerald-400'
                    : 'text-[#fde68a]';

                return (
                  <div
                    key={candle.index}
                    style={
                      reducedMotion
                        ? undefined
                        : ({
                            '--cdur': `${2.9 + (idx % 4) * 0.45}s`,
                            '--cdelay': `${(idx % 5) * 0.32}s`,
                          } as React.CSSProperties)
                    }
                    className={`relative h-full w-full ${
                      reducedMotion ? '' : 'animate-candle-live'
                    }`}
                  >
                    {/* Tier value above upper wick */}
                    <span
                      style={{ bottom: `${Math.min(93, candle.wickTopPct + 1.5)}%` }}
                      className={`absolute left-1/2 -translate-x-1/2 text-[9px] sm:text-[11px] font-bold tabular-nums leading-none whitespace-nowrap ${labelColor}`}
                    >
                      {candle.label}
                    </span>

                    {/* Thin vertical upper & lower wick */}
                    <span
                      style={{
                        bottom: `${candle.wickBottomPct}%`,
                        height: `${Math.max(6, candle.wickTopPct - candle.wickBottomPct)}%`,
                      }}
                      className={`absolute left-1/2 -translate-x-1/2 w-[1.5px] sm:w-[2px] rounded-full ${wickColor}`}
                    />

                    {/* Realistic candlestick body with inner sheen */}
                    <span
                      style={{
                        bottom: `${candle.bodyBottomPct}%`,
                        height: `${candle.bodyHeightPct}%`,
                      }}
                      className={`absolute left-[10%] right-[10%] rounded-[3px] border transition-transform duration-200 group-hover:scale-[1.03] ${bodyColor}`}
                    />
                  </div>
                );
              })}
            </div>
          </button>

          {/* Right: Compact Vertical CRT-to-USD Illustrative Brackets */}
          <div className="col-span-4 sm:col-span-3 rounded-xl bg-[#110d07] border border-stone-800/90 px-1.5 sm:px-2 py-1.5 flex flex-col justify-between">
            <div className="text-[9.5px] sm:text-[11px] font-bold text-[#f5b726] text-center border-b border-stone-800 pb-0.5">
              CRT to USD (Est.)
            </div>

            <div className="flex-1 flex flex-col justify-evenly py-0.5 space-y-0.5">
              {CRT_TO_USD_RANGES.map((row) => {
                const isMatch = usdEstimate.matchedBracketId === row.id;
                return (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between gap-1 px-1 py-0.5 rounded text-[8.5px] sm:text-[10.5px] font-mono-tabular ${
                      isMatch
                        ? 'bg-emerald-950/60 border border-[#f5b726]/65 text-[#fde68a] font-bold underline decoration-[#f5b726] underline-offset-2'
                        : 'text-stone-300'
                    }`}
                  >
                    <span className="truncate">{row.crtLabel}</span>
                    <span className={isMatch ? 'text-emerald-300' : 'text-[#f5b726]'}>
                      {row.usdLabel}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="text-[8px] sm:text-[9px] text-stone-400 text-center border-t border-stone-800 pt-0.5 leading-tight">
              {usdEstimate.matchedBracketId === 'below_100'
                ? 'Est. < $100 · Estimate'
                : 'Policy estimate'}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Auto-Mining Status Strip directly underneath Candlestick Chart (ONLY active tier blinks) */}
      <section
        aria-label="Automatic mining status"
        className="rounded-xl bg-[#110d07] border border-[#f5b726]/45 px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Settings
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f5b726] shrink-0 ${
              reducedMotion ? '' : 'animate-[spin_9s_linear_infinite]'
            }`}
          />
          <span className="text-[11px] sm:text-xs font-semibold text-stone-100 whitespace-nowrap">
            Auto Mining · 24/7
          </span>
          <span className="font-mono-tabular text-[10px] sm:text-xs text-[#fde68a] truncate">
            ({activeTierCfg.rateText})
          </span>
        </div>

        {/* Three Interactive Tier Symbols: ONLY active symbol blinks/glows */}
        <div
          className="flex items-center gap-1.5 shrink-0"
          aria-label="Active mining tier symbols"
        >
          <button
            type="button"
            onClick={() => navigate('plus2-info')}
            aria-label="Open Plus 2 tier information"
            title="View Plus 2 – Starting Mining Tier"
            className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95 focus-visible:outline-1 focus-visible:outline-[#f5b726]"
          >
            <TierSymbol tier="plus2" active={activeTier === 'plus2'} size={18} />
          </button>
          <button
            type="button"
            onClick={() => navigate('plus5-info')}
            aria-label="Open Plus 5 tier information"
            title="View Plus 5 – Advanced Mining Tier"
            className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95 focus-visible:outline-1 focus-visible:outline-emerald-400"
          >
            <TierSymbol tier="plus5" active={activeTier === 'plus5'} size={18} />
          </button>
          <button
            type="button"
            onClick={() => navigate('upgrade')}
            aria-label="Open Plus 10 upgrade information"
            title="View Plus 10 Upgrade"
            className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer transition-transform hover:scale-110 active:scale-95 focus-visible:outline-1 focus-visible:outline-[#f5b726]"
          >
            <TierSymbol tier="plus10" active={activeTier === 'plus10'} size={18} />
          </button>
        </div>
      </section>

      {/* 4. CRT Balance & Estimated Value Section immediately above Interactive Miner */}
      <section
        id="home-crt-balance"
        ref={balanceTargetRef}
        aria-label="CRT Balance and Estimated Value"
        className={`rounded-2xl bg-gradient-to-r from-[#171107] via-[#100c06] to-[#0e1710] border border-[#f5b726]/55 px-3 sm:px-4 py-2.5 sm:py-3 space-y-2 shadow-[0_6px_20px_rgba(0,0,0,0.55)] transition-all ${
          balancePulse && !reducedMotion ? 'animate-balance-glow' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#f5b726]/15">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className="text-[11px] sm:text-xs text-stone-200 font-semibold leading-none truncate">
              Coins Rise Token (CRT) Balance
            </span>
            <button
              type="button"
              onClick={() => setPrecisionModalOpen(true)}
              aria-label="Information explaining CRT precision and estimated dollar value"
              title="Estimated dollar value explanation"
              className="text-[#f5b726]/90 hover:text-[#fde68a] cursor-pointer shrink-0"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
            {user && !iamSetupRequired && (
              <span
                aria-label="Automatic mining active"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/75 border border-emerald-500/55 text-[9px] sm:text-[10px] font-bold tracking-wider text-emerald-300 uppercase leading-none shrink-0"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${
                    reducedMotion ? '' : 'animate-mining-pulse'
                  }`}
                />
                MINING · ACTIVE
              </span>
            )}
          </div>

          {user && (
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/55 border border-[#f5b726]/35 hover:border-[#f5b726]/80 transition-colors cursor-pointer shrink-0 max-w-[46%]"
              title="Open Profile & Verification Badges"
            >
              <MinerAvatarBadge avatarId={user.avatarId} tier={user.tier} size="xs" />
              <span className="text-[10.5px] sm:text-xs font-semibold text-[#fde68a] truncate">
                {user.displayName}
              </span>
              <VerificationBadge tier={user.verificationBadgeTier} size="sm" />
              {user.countryCode && (
                <span className="text-xs leading-none shrink-0" aria-hidden="true">
                  {countryCodeToFlag(user.countryCode)}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            {/* Single clean circular gold ring around candlestick badge */}
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-[#f5b726]/85 bg-[#0b0804] overflow-hidden flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(245,183,38,0.34)]">
              {!candleIconError ? (
                <img
                  src={CRT_BALANCE_CANDLE_ICON_URL}
                  alt="Coins Rise candlestick badge"
                  referrerPolicy="no-referrer"
                  onError={() => setCandleIconError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <CandlestickFallbackSvg />
              )}
            </div>
            <div className="min-w-0 flex-1 relative">
              <div className="relative flex items-baseline gap-1.5 whitespace-nowrap min-h-[28px] sm:min-h-[34px]">
                <CrtBalanceDisplay
                  formattedValue={liveCrtFormatted9}
                  units={liveCrtUnits}
                  tier={activeTier}
                  loading={loading && !user}
                  reducedMotion={reducedMotion}
                  rewardPulseKey={rewardPulseKey}
                  lastRewardAmount={lastRewardEvent?.amountCrt || 0}
                />
                {lastRewardEvent && balancePulse && !reducedMotion && (
                  <span
                    key={lastRewardEvent.timestamp}
                    className="pointer-events-none absolute -top-6 right-0 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/95 border border-emerald-400/75 text-[10.5px] font-mono-tabular font-extrabold text-emerald-300 shadow-[0_0_12px_rgba(34,197,94,0.45)] whitespace-nowrap animate-reward-transfer"
                  >
                    +{lastRewardEvent.amountCrt} CRT
                  </span>
                )}
              </div>
              {iamSetupRequired && !user && (
                <div className="text-[10px] text-amber-300 leading-tight mt-0.5">
                  Sync paused: server IAM setup required on <code className="text-amber-200">coins-rise</code>.
                </div>
              )}
            </div>
          </div>

          {/* Live Estimated Dollar Value (Strictly 2 Decimals) + Market Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPrecisionModalOpen(true)}
              className="rounded-xl bg-gradient-to-r from-emerald-950/85 via-emerald-900/45 to-amber-950/75 border border-[#f5b726]/50 px-2.5 py-1.5 text-right cursor-pointer hover:border-[#f5b726]"
              title="Estimated USD value calculated dynamically from your live CRT balance"
            >
              <div className="text-[8.5px] sm:text-[9.5px] font-semibold uppercase tracking-wider text-emerald-300 leading-none flex items-center justify-end gap-1">
                <span>Est. Value</span>
                <Info className="w-2.5 h-2.5 text-emerald-200" />
              </div>
              <div
                data-testid="live-usd-estimate"
                className="font-mono-tabular text-xs sm:text-sm font-bold text-[#fde68a] leading-tight mt-0.5"
              >
                {usdEstimate.formattedUsd}
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('crypto-market')}
              aria-label="Open Crypto Market charts and live coin prices"
              title="Open Crypto Market"
              className="rounded-lg shrink-0 cursor-pointer transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f5b726]"
            >
              <CinematicMarketChartIcon reducedMotion={reducedMotion} />
            </button>
          </div>
        </div>
      </section>

      {/* 5. Interactive Realistic Human Miner Digging Scene */}
      <section
        id="home-miner-section"
        aria-label="Interactive gold mine scene"
        className="relative rounded-2xl overflow-hidden border border-[#f5b726]/55 bg-[#090704] shadow-2xl"
      >
        <button
          type="button"
          onClick={handleMinerTap}
          disabled={tapPending}
          aria-label="Tap the miner to dig for gold and earn +5 CRT"
          className="relative block w-full h-[184px] sm:h-[222px] lg:h-[248px] overflow-hidden cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#f5b726]"
        >
          {/* Steady underground mine rock/cavern backdrop (NEVER moves or shakes) */}
          <img
            src="/assets/images/miner-cave-bg.jpg"
            alt="Underground gold mine cavern with gold ore vein and mine cart"
            className="w-full h-full object-cover object-center pointer-events-none"
          />

          {/* Contrast vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 pointer-events-none" />

          {/* Realistic Human Miner positioned cleanly on cavern floor facing right gold vein */}
          <div className="absolute left-[14%] sm:left-[21%] bottom-[7%] w-[48%] sm:w-[36%] h-[86%] pointer-events-none">
            <InteractiveMiner phase={minerPhase} reducedMotion={reducedMotion} />
          </div>

          {/* Reactive Gold Ore Deposit right at pickaxe contact point */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-[64%] sm:left-[61%] bottom-[8%] w-20 sm:w-24 h-12 transition-transform duration-150 ${
              depositFlash && !reducedMotion
                ? 'scale-105 brightness-135 translate-y-0.5'
                : 'scale-100 brightness-100'
            }`}
          >
            <svg viewBox="0 0 110 56" className="w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]">
              <defs>
                <linearGradient id="crOreRock" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#57534e" />
                  <stop offset="60%" stopColor="#292524" />
                  <stop offset="100%" stopColor="#1c1917" />
                </linearGradient>
                <linearGradient id="crGoldVein" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#f5b726" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
              </defs>
              <path
                d="M12 52 L22 24 L48 12 L78 18 L98 34 L104 52 Z"
                fill="url(#crOreRock)"
                stroke="#44403c"
                strokeWidth="1.5"
              />
              <path
                d="M36 26 L50 18 L66 25 L58 34 L42 36 Z"
                fill="url(#crGoldVein)"
              />
              <path
                d="M66 32 L78 27 L88 38 L72 42 Z"
                fill="url(#crGoldVein)"
              />
              <circle cx="49" cy="24" r="3.5" fill="#fef9c3" opacity={depositFlash ? 0.95 : 0.45} />
            </svg>
          </div>

          {/* Strike Rock Chips, Broken Gold Chunks, Dust Clouds, Gold Vein Flash & Verified +5 CRT */}
          {bursts.map((burst) => (
            <React.Fragment key={burst.id}>
              {/* Luminous gold vein flash on ore wall at impact point */}
              {burst.impacted && !reducedMotion && (
                <div
                  style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
                  className="absolute z-15 w-14 h-14 rounded-full bg-[radial-gradient(circle,rgba(254,240,138,0.85)_0%,rgba(245,183,38,0.45)_45%,rgba(245,183,38,0)_75%)] pointer-events-none animate-vein-glow"
                />
              )}

              {/* Small gold nugget appearing at strike impact */}
              {burst.impacted && !reducedMotion && (
                <div
                  style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
                  className="absolute z-20 -translate-x-1/2 -translate-y-1/2 pointer-events-none animate-nugget-pop"
                >
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-br from-[#fef08a] via-[#f5b726] to-[#92400e] border border-amber-200 shadow-[0_0_16px_rgba(245,183,38,0.95)]" />
                </div>
              )}

              {/* Broken falling gold chunks tumbling onto cavern floor */}
              {burst.impacted &&
                !reducedMotion &&
                [
                  { gx: '-14px', gy: '44px' },
                  { gx: '16px', gy: '48px' },
                  { gx: '4px', gy: '52px' },
                ].map((chunk, idx) => (
                  <span
                    key={`gold-${idx}`}
                    style={
                      {
                        left: `${burst.x}%`,
                        top: `${burst.y}%`,
                        '--gx': chunk.gx,
                        '--gy': chunk.gy,
                      } as React.CSSProperties
                    }
                    className="absolute z-20 w-2.5 h-2 rounded-[3px] bg-gradient-to-br from-[#fef08a] via-[#f5b726] to-[#b45309] border border-amber-200/80 shadow-[0_0_8px_rgba(245,183,38,0.9)] pointer-events-none animate-gold-chunk"
                  />
                ))}

              {/* Small rocks flying off ore wall */}
              {burst.impacted &&
                !reducedMotion &&
                [
                  { rx: '-30px', ry: '20px' },
                  { rx: '24px', ry: '26px' },
                  { rx: '-18px', ry: '-26px' },
                  { rx: '14px', ry: '-20px' },
                ].map((chip, idx) => (
                  <span
                    key={`chip-${idx}`}
                    style={
                      {
                        left: `${burst.x}%`,
                        top: `${burst.y}%`,
                        '--rx': chip.rx,
                        '--ry': chip.ry,
                      } as React.CSSProperties
                    }
                    className="absolute z-10 w-2 h-1.5 rounded-[2px] bg-stone-400 border border-amber-500/50 pointer-events-none animate-rock-chip"
                  />
                ))}

              {/* Dust particles & gold sparks */}
              {burst.impacted &&
                !reducedMotion &&
                [
                  { dx: '-24px', dy: '-18px' },
                  { dx: '22px', dy: '-24px' },
                  { dx: '28px', dy: '10px' },
                ].map((dust, idx) => (
                  <span
                    key={`dust-${idx}`}
                    style={
                      {
                        left: `${burst.x}%`,
                        top: `${burst.y}%`,
                        '--dx': dust.dx,
                        '--dy': dust.dy,
                      } as React.CSSProperties
                    }
                    className="absolute z-10 w-4 h-4 rounded-full bg-amber-200/35 blur-[2px] pointer-events-none animate-dust-cloud"
                  />
                ))}

              {burst.impacted &&
                !reducedMotion &&
                [
                  { tx: '-34px', ty: '-36px' },
                  { tx: '30px', ty: '-42px' },
                  { tx: '44px', ty: '-12px' },
                  { tx: '-26px', ty: '18px' },
                  { tx: '12px', ty: '-52px' },
                ].map((sp, i) => (
                  <span
                    key={`spark-${i}`}
                    style={
                      {
                        left: `${burst.x}%`,
                        top: `${burst.y}%`,
                        '--tx': sp.tx,
                        '--ty': sp.ty,
                      } as React.CSSProperties
                    }
                    className="absolute z-20 w-2 h-2 rounded-full bg-[#fde68a] shadow-[0_0_10px_#f5b726] pointer-events-none animate-spark"
                  />
                ))}

              {/* Dynamic Server-Verified Glowing +5 CRT Reward Travelling Directly to Balance Bar */}
              {burst.verified && (
                <div
                  style={
                    {
                      left: `${burst.x}%`,
                      top: `${burst.y}%`,
                      '--fly-dx': `${burst.flyDx}px`,
                      '--fly-dy': `${burst.flyDy}px`,
                    } as React.CSSProperties
                  }
                  className="absolute z-30 pointer-events-none animate-fly-balance"
                >
                  <div className="px-3 py-1 rounded-xl bg-black/92 border border-[#f5b726] text-[#fde68a] font-mono-tabular text-sm sm:text-base font-extrabold shadow-[0_0_24px_rgba(245,183,38,0.85)] whitespace-nowrap flex items-center gap-1.5">
                    <GoldCoinGleamSvg />
                    +5 CRT
                  </div>
                </div>
              )}
            </React.Fragment>
          ))}

          {/* Clear bottom instruction & descending server-verified daily valid tap counter (80 -> 0) */}
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[10.5px] sm:text-xs text-stone-200 pointer-events-none">
            <span
              className={`inline-flex items-center gap-1.5 bg-black/80 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border font-semibold ${
                dailyLimitReached
                  ? 'border-amber-500/60 text-amber-200'
                  : 'border-[#f5b726]/40 text-[#fde68a]'
              }`}
            >
              <Pickaxe className="w-3.5 h-3.5 text-[#f5b726] shrink-0" />
              {dailyLimitReached
                ? `Limit reached · Resets midnight ${DAILY_RESET_TIMEZONE}`
                : tapPending
                ? 'Verifying strike…'
                : 'Tap the miner to earn +5 CRT'}
            </span>
            <span
              data-testid="daily-valid-taps"
              className={`bg-black/85 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-lg border font-mono-tabular font-semibold shrink-0 ${
                dailyLimitReached
                  ? 'border-amber-500/50 text-amber-300'
                  : 'border-[#f5b726]/35 text-stone-100'
              }`}
            >
              {remainingValidTaps} {remainingValidTaps === 1 ? 'Valid Tap' : 'Valid Taps'} Today
            </span>
          </div>
        </button>
      </section>

      {/* 6. Mining Tier Cards (Plus 2, Plus 5, Plus 10) */}
      <section aria-label="Mining tiers" className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {(['plus2', 'plus5', 'plus10'] as MiningTier[]).map((tierId) => {
          const cfg = TIER_CONFIG[tierId];
          const isActive = activeTier === tierId;
          const borderStyle =
            tierId === 'plus2'
              ? isActive
                ? 'border-red-500 bg-gradient-to-b from-red-950/35 to-[#100a08] shadow-[0_0_16px_rgba(239,68,68,0.22)]'
                : 'border-red-500/35 bg-[#100c09]'
              : tierId === 'plus5'
              ? isActive
                ? 'border-emerald-500 bg-gradient-to-b from-emerald-950/35 to-[#0a100b] shadow-[0_0_16px_rgba(34,197,94,0.22)]'
                : 'border-emerald-500/35 bg-[#0c100d]'
              : isActive
              ? 'border-[#f5b726] bg-gradient-to-b from-amber-950/40 to-[#120e07] shadow-[0_0_16px_rgba(245,183,38,0.25)]'
              : 'border-[#f5b726]/40 bg-[#120e07]';

          return (
            <button
              key={tierId}
              type="button"
              onClick={() =>
                navigate(
                  tierId === 'plus2'
                    ? 'plus2-info'
                    : tierId === 'plus5'
                    ? 'plus5-info'
                    : 'upgrade'
                )
              }
              className={`rounded-xl border px-1.5 py-1.5 sm:px-3 sm:py-2 text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-0.5 ${borderStyle}`}
            >
              <div className="flex items-center justify-center gap-1">
                <TierSymbol tier={tierId} active={isActive} size={15} />
                <span className="text-[11px] sm:text-sm font-bold text-white whitespace-nowrap">
                  {cfg.label}
                </span>
              </div>
              <div className="text-[8.5px] sm:text-[11px] text-stone-300 leading-tight">
                {cfg.activationText}
              </div>
              <div className="font-mono-tabular text-[8.5px] sm:text-[11px] font-semibold text-stone-100">
                {cfg.rateText}
              </div>
              <div
                className={`text-[8.5px] sm:text-[11px] font-bold ${
                  isActive
                    ? tierId === 'plus2'
                      ? 'text-red-400'
                      : tierId === 'plus5'
                      ? 'text-emerald-400'
                      : 'text-[#f5b726]'
                    : 'text-stone-500'
                }`}
              >
                {isActive ? '(Active)' : tierId === 'plus10' ? 'Tap to Upgrade' : 'Standby'}
              </div>
            </button>
          );
        })}
      </section>

      {/* 7. Progress Indicator Toward 37-Day Plus 5 Milestone */}
      <section
        id="home-mining-progress"
        aria-label="Progress to Plus 5"
        className="rounded-xl bg-[#110d07] border border-[#f5b726]/40 px-2.5 sm:px-3 py-1.5 flex items-center gap-2"
      >
        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f5b726] shrink-0" />
        <span className="text-[10.5px] sm:text-xs font-medium text-stone-200 whitespace-nowrap">
          {activeTier === 'plus2'
            ? 'Progress to Plus 5'
            : activeTier === 'plus5'
            ? 'Plus 5 Active'
            : 'Plus 10 Active'}
        </span>
        <div className="flex-1 h-2 sm:h-2.5 rounded-full bg-stone-900 border border-stone-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              activeTier === 'plus10'
                ? 'bg-gradient-to-r from-[#f5b726] to-[#fde68a]'
                : 'bg-gradient-to-r from-emerald-600 to-emerald-400'
            }`}
            style={{ width: `${Math.max(4, plus5ProgressPct)}%` }}
          />
        </div>
        <span className="text-[10.5px] sm:text-xs font-bold text-[#f5b726] whitespace-nowrap font-mono-tabular">
          {plus5RemainingLabel}
        </span>
      </section>

      {/* 8. Daily Brain Challenge Discovery Card */}
      {(() => {
        const brainDoneToday = Boolean(user?.dailyBrainLastDate && user.dailyBrainLastDate === lagosTodayKey);
        const brainStreak = user?.dailyBrainStreak || 0;
        return (
          <section id="home-daily-brain-challenge" aria-label="Daily Brain Challenge">
            <button
              type="button"
              onClick={() => navigate('daily-brain-challenge')}
              className={`w-full text-left rounded-xl border px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 transition-all cursor-pointer group ${
                brainDoneToday
                  ? 'bg-gradient-to-r from-[#0e1510] via-[#0c0a07] to-[#120e07] border-emerald-500/45 hover:border-emerald-400'
                  : 'bg-gradient-to-r from-[#191207] via-[#120e07] to-[#0c140e] border-[#f5b726]/60 hover:border-[#fde68a] shadow-[0_4px_18px_rgba(245,183,38,0.14)]'
              }`}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#f5b726]/15 border border-[#f5b726]/55 flex items-center justify-center shrink-0">
                  <Brain className="w-5 h-5 text-[#f5b726]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-[#fde68a]">
                      Daily Brain Challenge
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${
                        brainDoneToday
                          ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-300'
                          : 'bg-[#f5b726]/18 border-[#f5b726]/60 text-[#fde68a]'
                      }`}
                    >
                      {brainDoneToday ? 'Completed Today' : 'Up to +50 CRT'}
                    </span>
                  </div>
                  <div className="text-[10.5px] sm:text-xs text-stone-300 truncate mt-0.5">
                    {brainDoneToday
                      ? `Completed · ${brainStreak} day streak · View breakdown & come back tomorrow`
                      : '5 timed crypto & finance questions · Score points & earn daily CRT'}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#f5b726] text-black font-bold text-[11px] sm:text-xs shrink-0 group-hover:brightness-110">
                <span>{brainDoneToday ? 'Review' : 'Play'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </section>
        );
      })()}

      {/* Full-Precision CRT & Estimate Policy Modal */}
      {precisionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="CRT balance precision and estimated value policy"
        >
          <div className="max-w-md w-full bg-[#110e09] border border-[#f5b726]/50 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#f5b726]">
                CRT Balance &amp; Estimate Details
              </h3>
              <button
                type="button"
                onClick={() => setPrecisionModalOpen(false)}
                aria-label="Close precision details"
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-xl bg-black/50 border border-stone-800 p-3.5 space-y-2">
              <div className="text-xs text-stone-400">Live Interpolated Balance</div>
              <div className="font-mono-tabular text-lg font-bold text-white break-all">
                {formatScaledUnits(liveCrtUnits, 12)} CRT
              </div>
              <div className="text-xs text-stone-400 pt-1 border-t border-stone-800">
                Last Server-Settled Balance:{' '}
                <span className="font-mono-tabular text-stone-200">
                  {formatCrt(user?.crtBalance || 0, 12)} CRT
                </span>
              </div>
              <div className="text-xs text-stone-400">
                Active Tier:{' '}
                <span className="text-[#f5b726] font-semibold">
                  {activeTierCfg.label}
                </span>{' '}
                (<span className="font-mono-tabular">{activeTierCfg.rateText}</span>)
              </div>
              <div className="text-xs text-stone-400">
                Manual Tap Strike:{' '}
                <span className="font-mono-tabular text-[#fde68a] font-semibold">
                  +5 CRT / tap
                </span>
              </div>
              <div className="text-xs text-stone-400">
                Estimated Dollar Value:{' '}
                <span className="font-mono-tabular text-emerald-300 font-semibold">
                  {usdEstimate.formattedUsd} USD (Estimate)
                </span>
              </div>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              The dollar amount shown is an <strong className="text-white">estimate</strong> calculated from the configured Coins Rise conversion brackets and is not a guaranteed cash value. Coins Rise Token (CRT) accrues 24/7 automatically via server-side timestamp calculations, and Plus 5 activates automatically at the exact 37-day milestone.
            </p>
            <button
              type="button"
              onClick={() => setPrecisionModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
