import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  MiningTier,
  PLUS_5_THRESHOLD_DAYS,
  PLUS_5_THRESHOLD_MS,
  TIER_CONFIG,
} from '../shared/constants';
import { TierSymbol } from '../components/TierSymbol';
import { CrtBalanceDisplay } from '../components/CrtBalanceDisplay';

function formatRateExact(perSec: number, seconds: number): string {
  return (perSec * seconds).toFixed(9);
}

function formatDurationCompact(ms: number): string {
  const safe = Math.max(0, ms);
  const totalMinutes = Math.floor(safe / (60 * 1000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function formatDateReadable(isoOrMs: string | number | null | undefined): string {
  if (!isoOrMs) return 'Not yet started';
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return 'Not available';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

interface TierHeaderProps {
  tier: 'plus2' | 'plus5';
  title: string;
  subtitle: string;
  onClose: () => void;
}

const TierPageHeader: React.FC<TierHeaderProps> = ({ tier, title, subtitle, onClose }) => {
  const isPlus5 = tier === 'plus5';
  const accentText = isPlus5 ? 'text-emerald-400' : 'text-red-400';
  const badgeBox = isPlus5
    ? 'bg-emerald-950/60 border-emerald-500/60'
    : 'bg-red-950/55 border-red-500/60';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to Home"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/70 border border-[#f5b726]/40 hover:border-[#f5b726] text-xs font-semibold text-[#fde68a] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close tier information page"
          title="Close and return Home"
          className="w-9 h-9 rounded-xl bg-black/75 border border-stone-700 hover:border-[#f5b726]/70 text-stone-200 hover:text-[#fde68a] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-3.5">
        <div className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center shrink-0 ${badgeBox}`}>
          <TierSymbol tier={tier} active size={30} />
        </div>
        <div className="min-w-0">
          <div className={`text-[10.5px] font-bold uppercase tracking-wider ${accentText}`}>
            {isPlus5 ? 'Tier 2 · Green Triangle' : 'Tier 1 · Red Circle'}
          </div>
          <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#f5b726] leading-tight">
            {title}
          </h1>
          <p className="text-xs text-stone-300 mt-0.5">{subtitle}</p>
        </div>
      </div>
    </div>
  );
};

export const Plus2InfoPage: React.FC = () => {
  const {
    user,
    liveCrtFormatted9,
    liveCrtUnits,
    plus5ProgressPct,
    plus5RemainingLabel,
    navigate,
    loading,
  } = useCoinsRise();

  const activeTier: MiningTier = user?.tier || 'plus2';
  const activeCfg = TIER_CONFIG[activeTier];
  const plus2Cfg = TIER_CONFIG.plus2;
  const plus5Cfg = TIER_CONFIG.plus5;

  const startedMs = Date.parse(user?.miningStartedAt || user?.createdAt || '') || 0;
  const nowMs = Date.now();
  const elapsedMs = startedMs > 0 ? Math.max(0, Math.min(PLUS_5_THRESHOLD_MS, nowMs - startedMs)) : 0;
  const remainingMs = startedMs > 0 ? Math.max(0, PLUS_5_THRESHOLD_MS - (nowMs - startedMs)) : PLUS_5_THRESHOLD_MS;
  const unlockTargetMs = startedMs > 0 ? startedMs + PLUS_5_THRESHOLD_MS : 0;
  const pctRounded = Math.max(0, Math.min(100, plus5ProgressPct));

  const isCurrentlyPlus2 = activeTier === 'plus2';
  const hasProgressedPastPlus2 = activeTier === 'plus5' || activeTier === 'plus10';

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-6">
      <div className="rounded-2xl bg-gradient-to-b from-[#1a1207] via-[#100c06] to-[#0b0905] border border-[#f5b726]/55 p-4 sm:p-6 space-y-5 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
        <TierPageHeader
          tier="plus2"
          title="PLUS 2 – STARTING MINING TIER"
          subtitle="Automatic 24/7 entry mining tier for every Coins Rise account."
          onClose={() => navigate('home')}
        />

        {/* Dynamic Actual User Status Banner */}
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            isCurrentlyPlus2
              ? 'bg-gradient-to-r from-red-950/45 via-[#150d08] to-emerald-950/35 border-red-500/55'
              : activeTier === 'plus5'
              ? 'bg-gradient-to-r from-emerald-950/50 to-[#0e140f] border-emerald-500/55'
              : 'bg-gradient-to-r from-amber-950/50 to-[#141007] border-[#f5b726]/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isCurrentlyPlus2 ? (
                <span className="w-2.5 h-2.5 rounded-full bg-red-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="text-xs sm:text-sm font-extrabold text-white tracking-wide">
                {isCurrentlyPlus2
                  ? 'YOU ARE CURRENTLY ON PLUS 2'
                  : `YOU HAVE PROGRESSED TO ${activeCfg.label.toUpperCase()}`}
              </span>
            </div>
            <span
              className={`font-mono-tabular text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                isCurrentlyPlus2
                  ? 'bg-red-950/70 border-red-500/50 text-red-200'
                  : activeTier === 'plus5'
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
                  : 'bg-amber-950/70 border-[#f5b726]/55 text-[#fde68a]'
              }`}
            >
              Active: {activeCfg.rateText}
            </span>
          </div>

          <p className="text-xs text-stone-200 leading-relaxed">
            {isCurrentlyPlus2
              ? `Your account is actively mining 24/7 on Plus 2 (${plus2Cfg.rateText}). Continue automatic mining to progress toward the Plus 5 tier automatically after ${PLUS_5_THRESHOLD_DAYS} days.`
              : `Your account started on Plus 2 and is now actively mining on ${activeCfg.label} (${activeCfg.rateText}). Plus 2 is completed and preserved in your mining history.`}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
            <span className="text-[11px] text-stone-300">Live Unified CRT Balance</span>
            <CrtBalanceDisplay
              formattedValue={liveCrtFormatted9}
              units={liveCrtUnits}
              tier={activeTier}
              loading={loading && !user}
              reducedMotion={Boolean(user?.reducedMotion)}
              className="font-mono-tabular text-sm sm:text-base font-extrabold text-white"
              unitClassName="text-[11px] font-bold text-[#f5b726]"
            />
          </div>
        </div>

        {/* Live Progress to Plus 5 */}
        <div className="rounded-2xl bg-black/55 border border-emerald-500/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#fde68a]">
              <Calendar className="w-4 h-4 text-emerald-400" />
              {hasProgressedPastPlus2
                ? 'Plus 2 → Plus 5 Progression Complete'
                : `Your Progress Toward Plus 5 (${PLUS_5_THRESHOLD_DAYS} Days)`}
            </div>
            <span className="font-mono-tabular text-xs font-extrabold text-emerald-400">
              {hasProgressedPastPlus2 ? '100%' : `${pctRounded.toFixed(1)}%`}
            </span>
          </div>

          <div className="h-3 rounded-full bg-stone-900 border border-stone-700/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-[#f5b726] transition-all duration-500"
              style={{ width: `${hasProgressedPastPlus2 ? 100 : Math.max(2, pctRounded)}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#100d07] border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">Current Tier</div>
              <div className="font-bold text-white mt-0.5">{activeCfg.label}</div>
            </div>
            <div className="rounded-xl bg-[#100d07] border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">Elapsed Time</div>
              <div className="font-mono-tabular font-bold text-emerald-300 mt-0.5">
                {startedMs > 0 ? formatDurationCompact(elapsedMs) : 'Loading…'}
              </div>
            </div>
            <div className="rounded-xl bg-[#100d07] border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">
                {hasProgressedPastPlus2 ? 'Status' : 'Remaining to Plus 5'}
              </div>
              <div className="font-mono-tabular font-bold text-[#fde68a] mt-0.5">
                {hasProgressedPastPlus2
                  ? 'Unlocked'
                  : startedMs > 0
                  ? plus5RemainingLabel
                  : 'Loading…'}
              </div>
            </div>
          </div>

          {!hasProgressedPastPlus2 && startedMs > 0 && (
            <div className="text-[11px] text-stone-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#f5b726] shrink-0" />
              <span>
                Estimated Plus 5 unlock:{' '}
                <strong className="text-white">{formatDateReadable(unlockTargetMs)}</strong> (
                {formatDurationCompact(remainingMs)} remaining).
              </span>
            </div>
          )}
        </div>

        {/* Rate & Accumulation Breakdown */}
        <div className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#f5b726] flex items-center gap-2">
            <Zap className="w-4 h-4" />
            Plus 2 Mining Rate &amp; CRT Accumulation
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl bg-black/55 border border-red-500/35 p-3">
              <div className="text-[10.5px] text-stone-400">Per Second</div>
              <div className="font-mono-tabular font-bold text-red-300 mt-0.5">
                {formatRateExact(plus2Cfg.ratePerSec, 1)}
              </div>
            </div>
            <div className="rounded-xl bg-black/55 border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">Per Minute</div>
              <div className="font-mono-tabular font-bold text-white mt-0.5">
                {formatRateExact(plus2Cfg.ratePerSec, 60)}
              </div>
            </div>
            <div className="rounded-xl bg-black/55 border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">Per Hour</div>
              <div className="font-mono-tabular font-bold text-white mt-0.5">
                {formatRateExact(plus2Cfg.ratePerSec, 3600)}
              </div>
            </div>
            <div className="rounded-xl bg-black/55 border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">Per Day (24h)</div>
              <div className="font-mono-tabular font-bold text-[#fde68a] mt-0.5">
                {formatRateExact(plus2Cfg.ratePerSec, 86400)}
              </div>
            </div>
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            Over a full {PLUS_5_THRESHOLD_DAYS}-day starting cycle, Plus 2 automatic mining accrues{' '}
            <strong className="font-mono-tabular text-white">
              {formatRateExact(plus2Cfg.ratePerSec, 86400 * PLUS_5_THRESHOLD_DAYS)} CRT
            </strong>{' '}
            passively in the background, calculated strictly from authoritative server timestamps.
            Manual miner taps (+5 CRT), Daily Rewards (+200 CRT), challenges, and referral bonuses
            stack right on top of this single unified balance.
          </p>
        </div>

        {/* Detailed Explanations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#0e0b06] border border-stone-800 p-4 space-y-1.5">
            <h3 className="font-bold text-[#fde68a] text-sm">What Plus 2 Means</h3>
            <p className="text-stone-300 leading-relaxed">
              Plus 2 is the starting mining tier assigned automatically to every new Coins Rise
              account. It requires no upgrade payment and begins accruing CRT from the moment your
              account is initialized.
            </p>
          </div>
          <div className="rounded-xl bg-[#0e0b06] border border-stone-800 p-4 space-y-1.5">
            <h3 className="font-bold text-[#fde68a] text-sm">How Automatic Mining Works</h3>
            <p className="text-stone-300 leading-relaxed">
              Your miner runs 24/7 using server-side time differences rather than keeping your
              screen open. Whenever you return or settle, exact CRT accrued since your last
              checkpoint is credited straight to your live balance.
            </p>
          </div>
          <div className="rounded-xl bg-[#0e0b06] border border-stone-800 p-4 space-y-1.5 sm:col-span-2">
            <h3 className="font-bold text-[#fde68a] text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Requirements to Progress From Plus 2 to Plus 5
            </h3>
            <ul className="text-stone-300 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>
                Reach <strong className="text-white">{PLUS_5_THRESHOLD_DAYS} days</strong> of
                elapsed mining time from your server-recorded start date (
                <strong className="text-white">
                  {startedMs > 0 ? formatDateReadable(startedMs) : 'Account start'}
                </strong>
                ).
              </li>
              <li>
                No manual activation fee or reset is required — once Day {PLUS_5_THRESHOLD_DAYS} is
                reached, your account upgrades automatically from{' '}
                <strong className="font-mono-tabular text-red-300">{plus2Cfg.rateText}</strong> to{' '}
                <strong className="font-mono-tabular text-emerald-300">{plus5Cfg.rateText}</strong>{' '}
                (2.5× faster).
              </li>
              <li>
                If you want faster mining before Day {PLUS_5_THRESHOLD_DAYS}, you can optionally
                view the existing Plus 10 upgrade page at any time.
              </li>
            </ul>
          </div>
        </div>

        {/* Helpful View-Only Actions (No Tier Activation Button) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#f5b726]/20">
          <button
            type="button"
            onClick={() => navigate('plus5-info')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/65 border border-emerald-500/55 text-xs font-bold text-emerald-200 transition-colors cursor-pointer"
          >
            View Plus 5 Tier Details
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-4 py-2.5 rounded-xl bg-black/75 hover:bg-stone-900 border border-[#f5b726]/45 text-xs font-bold text-[#fde68a] transition-colors cursor-pointer"
          >
            Return to Homepage
          </button>
        </div>
      </div>
    </div>
  );
};

export const Plus5InfoPage: React.FC = () => {
  const {
    user,
    liveCrtFormatted9,
    liveCrtUnits,
    plus5ProgressPct,
    plus5RemainingLabel,
    navigate,
    loading,
  } = useCoinsRise();

  const activeTier: MiningTier = user?.tier || 'plus2';
  const activeCfg = TIER_CONFIG[activeTier];
  const plus2Cfg = TIER_CONFIG.plus2;
  const plus5Cfg = TIER_CONFIG.plus5;
  const plus10Cfg = TIER_CONFIG.plus10;

  const plus5Unlocked = activeTier === 'plus5' || activeTier === 'plus10';
  const isPlus10 = activeTier === 'plus10';

  const startedMs = Date.parse(user?.miningStartedAt || user?.createdAt || '') || 0;
  const nowMs = Date.now();
  const elapsedMs = startedMs > 0 ? Math.max(0, Math.min(PLUS_5_THRESHOLD_MS, nowMs - startedMs)) : 0;
  const remainingMs = startedMs > 0 ? Math.max(0, PLUS_5_THRESHOLD_MS - (nowMs - startedMs)) : PLUS_5_THRESHOLD_MS;
  const unlockTargetMs = startedMs > 0 ? startedMs + PLUS_5_THRESHOLD_MS : 0;
  const pctRounded = Math.max(0, Math.min(100, plus5ProgressPct));

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-6">
      <div className="rounded-2xl bg-gradient-to-b from-[#0b1910] via-[#0d100a] to-[#090805] border border-emerald-500/55 p-4 sm:p-6 space-y-5 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
        <TierPageHeader
          tier="plus5"
          title="PLUS 5 – ADVANCED MINING TIER"
          subtitle={`Accelerated 24/7 mining rate unlocked automatically after ${PLUS_5_THRESHOLD_DAYS} days.`}
          onClose={() => navigate('home')}
        />

        {/* Dynamic Locked / Unlocked Banner */}
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            plus5Unlocked
              ? 'bg-gradient-to-r from-emerald-950/60 via-[#0e1911] to-[#1a1407] border-emerald-400/70'
              : 'bg-gradient-to-r from-[#1a1207] via-[#130f08] to-[#0d130f] border-[#f5b726]/55'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {plus5Unlocked ? (
                <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-[#f5b726] shrink-0" />
              )}
              <span
                className={`text-xs sm:text-sm font-extrabold tracking-wide ${
                  plus5Unlocked ? 'text-emerald-300' : 'text-[#fde68a]'
                }`}
              >
                {isPlus10
                  ? 'CONGRATULATIONS! PLUS 5 UNLOCKED · PLUS 10 ACTIVE'
                  : plus5Unlocked
                  ? 'CONGRATULATIONS! PLUS 5 UNLOCKED'
                  : 'PLUS 5 NOT YET UNLOCKED'}
              </span>
            </div>
            <span
              className={`font-mono-tabular text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                plus5Unlocked
                  ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-200'
                  : 'bg-black/70 border-stone-700 text-stone-200'
              }`}
            >
              {isPlus10
                ? `Active: ${plus10Cfg.rateText}`
                : plus5Unlocked
                ? `Active: ${plus5Cfg.rateText}`
                : `Current: ${activeCfg.label} (${activeCfg.rateText})`}
            </span>
          </div>

          <p className="text-xs text-stone-200 leading-relaxed">
            {isPlus10
              ? `Your account has unlocked Plus 5 and is currently upgraded to Plus 10 (${plus10Cfg.rateText}).`
              : plus5Unlocked
              ? `You are actively mining at the accelerated Plus 5 rate (${plus5Cfg.rateText}) — 2.5× faster than Plus 2. Automatic mining runs 24/7 with no reset to your CRT balance.`
              : 'Continue mining and completing your required progress to unlock the Plus 5 tier.'}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
            <span className="text-[11px] text-stone-300">Live Unified CRT Balance</span>
            <CrtBalanceDisplay
              formattedValue={liveCrtFormatted9}
              units={liveCrtUnits}
              tier={activeTier}
              loading={loading && !user}
              reducedMotion={Boolean(user?.reducedMotion)}
              className="font-mono-tabular text-sm sm:text-base font-extrabold text-white"
              unitClassName="text-[11px] font-bold text-[#f5b726]"
            />
          </div>
        </div>

        {/* Progress Bar */}
        <div className="rounded-2xl bg-black/55 border border-emerald-500/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-300">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              {plus5Unlocked
                ? `Plus 5 Unlock Requirement Complete (${PLUS_5_THRESHOLD_DAYS} Days)`
                : `Progress Toward Plus 5 Unlock (${PLUS_5_THRESHOLD_DAYS} Days)`}
            </div>
            <span className="font-mono-tabular text-xs font-extrabold text-emerald-400">
              {plus5Unlocked ? '100%' : `${pctRounded.toFixed(1)}%`}
            </span>
          </div>

          <div className="h-3 rounded-full bg-stone-900 border border-stone-700/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-green-300 transition-all duration-500"
              style={{ width: `${plus5Unlocked ? 100 : Math.max(2, pctRounded)}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#0b100c] border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">Current Tier Status</div>
              <div className="font-bold text-white mt-0.5">{activeCfg.label}</div>
            </div>
            <div className="rounded-xl bg-[#0b100c] border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">
                {plus5Unlocked ? 'Unlocked On' : 'Elapsed Time'}
              </div>
              <div className="font-mono-tabular font-bold text-emerald-300 mt-0.5">
                {plus5Unlocked
                  ? user?.plus5UnlockedAt
                    ? formatDateReadable(user.plus5UnlockedAt)
                    : isPlus10
                    ? 'Passed via Plus 10'
                    : 'Unlocked'
                  : startedMs > 0
                  ? formatDurationCompact(elapsedMs)
                  : 'Loading…'}
              </div>
            </div>
            <div className="rounded-xl bg-[#0b100c] border border-stone-800 p-3">
              <div className="text-[10.5px] text-stone-400">
                {plus5Unlocked ? 'Active Mining Rate' : 'Remaining Time'}
              </div>
              <div className="font-mono-tabular font-bold text-[#fde68a] mt-0.5">
                {plus5Unlocked
                  ? activeCfg.rateText
                  : startedMs > 0
                  ? plus5RemainingLabel
                  : 'Loading…'}
              </div>
            </div>
          </div>

          {!plus5Unlocked && startedMs > 0 && (
            <div className="text-[11px] text-stone-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Target unlock date:{' '}
                <strong className="text-white">{formatDateReadable(unlockTargetMs)}</strong> (
                {formatDurationCompact(remainingMs)} left). Plus 5 unlocks automatically — it cannot
                be activated manually before Day {PLUS_5_THRESHOLD_DAYS}.
              </span>
            </div>
          )}
        </div>

        {/* Comparison: Plus 2 vs Plus 5 */}
        <div className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#f5b726] flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-400" />
            How Plus 5 Differs From Plus 2
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-black/55 border border-red-500/35 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-red-300">
                <TierSymbol tier="plus2" size={16} />
                Plus 2 (Starting Tier)
              </div>
              <div className="font-mono-tabular text-sm font-bold text-white">
                {plus2Cfg.rateText}
              </div>
              <div className="text-stone-300 font-mono-tabular">
                {formatRateExact(plus2Cfg.ratePerSec, 3600)} CRT / hr
              </div>
              <div className="text-stone-400 font-mono-tabular">
                {formatRateExact(plus2Cfg.ratePerSec, 86400)} CRT / day
              </div>
            </div>

            <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/55 p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <TierSymbol tier="plus5" active={plus5Unlocked} size={16} />
                Plus 5 (2.5× Faster)
              </div>
              <div className="font-mono-tabular text-sm font-bold text-white">
                {plus5Cfg.rateText}
              </div>
              <div className="text-emerald-200 font-mono-tabular">
                {formatRateExact(plus5Cfg.ratePerSec, 3600)} CRT / hr
              </div>
              <div className="text-emerald-300 font-mono-tabular">
                {formatRateExact(plus5Cfg.ratePerSec, 86400)} CRT / day
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Qualification & Next Step */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#0c110d] border border-stone-800 p-4 space-y-1.5">
            <h3 className="font-bold text-[#fde68a] text-sm">What Plus 5 Means &amp; Qualification</h3>
            <p className="text-stone-300 leading-relaxed">
              Plus 5 rewards active long-term Coins Rise miners with a 2.5× higher automatic rate.
              You qualify automatically after{' '}
              <strong className="text-white">{PLUS_5_THRESHOLD_DAYS} days</strong> from your mining
              start date, validated server-side with no payment required.
            </p>
          </div>
          <div className="rounded-xl bg-[#0c110d] border border-stone-800 p-4 space-y-1.5">
            <h3 className="font-bold text-[#fde68a] text-sm">What Happens After Reaching Plus 5</h3>
            <p className="text-stone-300 leading-relaxed">
              Your automatic mining speed permanently increases to{' '}
              <strong className="font-mono-tabular text-emerald-300">{plus5Cfg.rateText}</strong>{' '}
              while keeping your full balance, streaks, and history intact. Beyond Plus 5, the
              optional <strong className="text-[#fde68a]">Plus 10</strong> tier (
              <strong className="font-mono-tabular text-white">{plus10Cfg.rateText}</strong>) is
              available via the existing Upgrade page.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-emerald-500/20">
          {plus5Unlocked && !isPlus10 ? (
            <button
              type="button"
              onClick={() => navigate('upgrade')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black text-xs font-extrabold hover:brightness-110 transition-all cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              Explore Plus 10 Upgrade
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('plus2-info')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-950/45 hover:bg-red-950/70 border border-red-500/45 text-xs font-bold text-red-200 transition-colors cursor-pointer"
            >
              View Plus 2 Details
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-4 py-2.5 rounded-xl bg-black/75 hover:bg-stone-900 border border-[#f5b726]/45 text-xs font-bold text-[#fde68a] transition-colors cursor-pointer"
          >
            Return to Homepage
          </button>
        </div>
      </div>
    </div>
  );
};
