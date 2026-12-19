import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CandlestickChart,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gift,
  Lock,
  ShieldCheck,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  ACHIEVEMENTS_CATALOG,
  AchievementDefinition,
  DAILY_RESET_TIMEZONE,
  DAILY_REWARD_SCHEDULE,
  getDailyRewardForDay,
  getMsUntilNextAfricaLagosMidnight,
  getVerificationBadgeForCount,
  getYesterdayAfricaLagosDateKey,
  TASKS_CATALOG,
  TIER_CONFIG,
  VERIFICATION_BADGE_INFO,
  VerificationBadgeTier,
} from '../shared/constants';
import { db } from '../lib/firebase';
import { MetallicBadge3D } from '../components/MetallicBadge3D';
import { VerificationBadge } from '../components/IdentityVisuals';
import { SectionMiniGuide } from '../components/SectionMiniGuide';
import { playRewardChime } from '../lib/sound';
import {
  CARD_VISUALS,
  DAILY_DAY_BACKGROUNDS,
  DAILY_GIFT_3D_IMG,
  PEPE_CRYPTO_MASCOT_IMG,
} from '../lib/cardVisuals';
import { ChallengeCardsGrid, ChallengeDailyProgressItem } from '../components/ChallengeCardsGrid';
import { CrtBalanceDisplay } from '../components/CrtBalanceDisplay';

function formatCountdown(ms: number): string {
  const diffSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const DailyRewardPage: React.FC = () => {
  const {
    user,
    firebaseUser,
    liveCrtFormatted9,
    apiFetch,
    refreshSession,
    navigate,
    notify,
    iamSetupRequired,
    demoMode,
    rewardPulseKey,
    lastRewardEvent,
    lagosTodayKey,
    nextDailyRewardCrt,
    nextDailyScheduleDay,
  } = useCoinsRise();
  const [claiming, setClaiming] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [justClaimedAmount, setJustClaimedAmount] = useState<number | null>(null);
  const [claimCelebration, setClaimCelebration] = useState<{
    amount: number;
    dayNum: number;
    streak: number;
  } | null>(null);
  const [giftImgError, setGiftImgError] = useState(false);
  const [countdown, setCountdown] = useState(() => formatCountdown(getMsUntilNextAfricaLagosMidnight()));
  const [previousClaims, setPreviousClaims] = useState<any[]>([]);
  const [loadingClaims, setLoadingClaims] = useState(true);
  const [challengeStats, setChallengeStats] = useState<
    Record<string, ChallengeDailyProgressItem>
  >({});

  const todayKey = lagosTodayKey;
  const yesterdayKey = getYesterdayAfricaLagosDateKey();
  const claimedToday = user?.lastDailyClaimDate === todayKey;
  const currentStreak = user?.dailyStreak || 0;
  const completedDaysInCycle = claimedToday
    ? ((Math.max(1, currentStreak) - 1) % 7) + 1
    : user?.lastDailyClaimDate === yesterdayKey
    ? currentStreak % 7
    : 0;
  const displayDayNum = claimedToday ? ((Math.max(1, currentStreak) - 1) % 7) + 1 : nextDailyScheduleDay;
  const displayRewardAmount = claimedToday
    ? getDailyRewardForDay(displayDayNum)
    : nextDailyRewardCrt;

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(formatCountdown(getMsUntilNextAfricaLagosMidnight()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (demoMode) {
      apiFetch('/api/user/daily-claims')
        .then((res) => setPreviousClaims(res?.claims || []))
        .catch(() => {})
        .finally(() => setLoadingClaims(false));
      return;
    }
    if (!firebaseUser?.uid || iamSetupRequired) {
      setLoadingClaims(false);
      return;
    }
    const uid = firebaseUser.uid;
    getDocs(
      query(
        collection(db, `users/${uid}/dailyClaims`),
        where('userId', '==', uid),
        orderBy('claimedAt', 'desc'),
        limit(14)
      )
    )
      .then((snap) => setPreviousClaims(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch(() =>
        apiFetch('/api/user/daily-claims')
          .then((res) => setPreviousClaims(res?.claims || []))
          .catch(() => {})
      )
      .finally(() => setLoadingClaims(false));
  }, [firebaseUser?.uid, user?.lastDailyClaimDate, iamSetupRequired, demoMode, apiFetch]);

  useEffect(() => {
    if ((!firebaseUser?.uid && !demoMode) || (iamSetupRequired && !demoMode)) return;
    apiFetch('/api/challenges/summary')
      .then((res) => {
        if (Array.isArray(res?.challenges)) {
          const map: Record<string, ChallengeDailyProgressItem> = {};
          res.challenges.forEach((c: ChallengeDailyProgressItem) => {
            map[c.challengeId] = c;
          });
          setChallengeStats(map);
        }
      })
      .catch(() => {});
  }, [firebaseUser?.uid, iamSetupRequired, demoMode, apiFetch]);

  const handleCollect = async () => {
    if (claiming || claimedToday) return;
    setClaiming(true);
    setRevealing(true);
    try {
      const res = await apiFetch('/api/daily/claim', { method: 'POST' });
      playRewardChime(user?.soundEnabled ?? true);
      const awarded = res.rewardAmount || nextDailyRewardCrt;
      const dayNum = res.scheduleDay || nextDailyScheduleDay;
      const streak = res.streakDay || currentStreak + 1;
      setJustClaimedAmount(awarded);
      setClaimCelebration({ amount: awarded, dayNum, streak });
      if (!user?.reducedMotion) {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.52 },
          colors: ['#f5b726', '#fde68a', '#22c55e'],
        });
      }
      if (!demoMode) {
        await refreshSession();
      } else {
        apiFetch('/api/user/daily-claims')
          .then((cRes) => setPreviousClaims(cRes?.claims || []))
          .catch(() => {});
      }
      notify(
        'success',
        `Collected +${awarded} CRT Daily Reward (Day ${dayNum} · ${streak}d streak)!`
      );
    } catch (err: any) {
      notify('error', err?.message || 'Could not claim daily reward.');
    } finally {
      setTimeout(() => setRevealing(false), 650);
      setClaiming(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Daily Reward Eligibility Banner */}
      <div
        className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
          claimedToday
            ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
            : 'bg-gradient-to-r from-[#241906] via-[#171208] to-[#0e1a10] border-[#f5b726]/65 text-[#fde68a]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Gift className="w-4 h-4 text-[#f5b726] shrink-0" />
          <span className="font-semibold">
            {claimedToday
              ? `Day ${displayDayNum} Reward (+${displayRewardAmount} CRT) claimed for ${todayKey} (${DAILY_RESET_TIMEZONE}). Next claim opens in ${countdown}.`
              : `Day ${nextDailyScheduleDay} Daily Reward (+${nextDailyRewardCrt} CRT) is ready to collect right now!`}
          </span>
        </div>
        <span className="font-mono-tabular font-bold text-white shrink-0">
          +{displayRewardAmount} CRT
        </span>
      </div>

      <div className="relative overflow-hidden rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-4 sm:p-5 space-y-5">
        {/* Subtle Vault Atmosphere Backdrop */}
        <img
          src={CARD_VISUALS.treasureVault}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#110e08]/85 via-[#0d0a06]/92 to-[#090704]"
        />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2.5">
                <span className="cr-nav-tile-clip inline-flex w-9 h-9 p-[1.5px] bg-gradient-to-b from-[#f3c75a] via-[#b8821d] to-[#593b0a] shrink-0">
                  <span className="cr-nav-inner-clip w-full h-full bg-[#0a0704] flex items-center justify-center overflow-hidden">
                    {!giftImgError ? (
                      <img
                        src={DAILY_GIFT_3D_IMG}
                        alt="3D Daily Reward gift"
                        referrerPolicy="no-referrer"
                        onError={() => setGiftImgError(true)}
                        className="cr-nav-icon-mask w-7 h-7 object-contain scale-115"
                      />
                    ) : (
                      <Gift className="w-5 h-5 text-[#f5b726]" />
                    )}
                  </span>
                </span>
                7-Day Daily Rewards
              </h1>
              <p className="text-xs text-stone-300 mt-1">
                Atomic server-time check-ins awarding an exact <strong className="text-[#fde68a]">+200 CRT</strong> per daily claim · Resets daily at{' '}
                <strong className="text-white">00:00 {DAILY_RESET_TIMEZONE}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-xl bg-black/65 border border-stone-800 px-3 py-2 text-right">
                <div className="text-[10px] text-stone-400">Next Reset ({DAILY_RESET_TIMEZONE})</div>
                <div className="font-mono-tabular text-sm font-bold text-[#fde68a] flex items-center gap-1 justify-end">
                  <Clock className="w-3.5 h-3.5 text-[#f5b726]" />
                  {countdown}
                </div>
              </div>
              <div className="rounded-xl bg-black/65 border border-[#f5b726]/35 px-3.5 py-2 text-right">
                <div className="text-[10px] text-stone-400">Streak</div>
                <div className="font-mono-tabular text-sm font-bold text-white flex items-center gap-1 justify-end">
                  <Flame className="w-4 h-4 text-amber-400" />
                  {currentStreak}d
                </div>
              </div>
            </div>
          </div>

          {/* Interactive 3D Gold Vault Reveal Card */}
          <div className="relative overflow-hidden rounded-2xl border border-[#f5b726]/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#140e06]/90 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
            <img
              src={CARD_VISUALS.goldBars}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#140e06]/92 via-[#110c05]/82 to-[#0d160e]/88"
            />

            <div className="relative z-10 flex items-center gap-4">
              <div
                className={`cr-nav-tile-clip relative w-16 h-16 sm:w-18 sm:h-18 p-[2px] bg-gradient-to-b from-[#f3c75a] via-[#b8821d] to-[#593b0a] shrink-0 shadow-[0_0_24px_rgba(245,183,38,0.34)] transition-transform duration-700 ${
                  revealing && !user?.reducedMotion ? 'animate-[spin_0.75s_ease-in-out_infinite] scale-110' : ''
                }`}
              >
                <div className="cr-nav-inner-clip w-full h-full bg-[radial-gradient(ellipse_at_50%_55%,rgba(218,154,32,0.28)_0%,rgba(24,17,7,0.8)_62%,#070503_100%)] flex items-center justify-center overflow-hidden">
                  {!giftImgError ? (
                    <img
                      src={DAILY_GIFT_3D_IMG}
                      alt="3D Daily Reward treasure gift box"
                      referrerPolicy="no-referrer"
                      onError={() => setGiftImgError(true)}
                      className="cr-nav-icon-mask w-14 h-14 object-contain scale-115 pointer-events-none select-none"
                    />
                  ) : (
                    <Gift className="w-8 h-8 text-[#f5b726]" />
                  )}
                </div>
                {!claimedToday && (
                  <span className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#110e08] z-20" />
                )}
              </div>

              <div className="space-y-1">
                <div className="text-xs text-[#fde68a] font-semibold">
                  {claimedToday
                    ? `Day ${displayDayNum} Collected (${todayKey} · ${DAILY_RESET_TIMEZONE})`
                    : `Day ${nextDailyScheduleDay} Reward Available`}
                </div>
                <div className="font-mono-tabular text-2xl sm:text-3xl font-extrabold text-white">
                  +{justClaimedAmount ?? displayRewardAmount}{' '}
                  <span className="text-[#f5b726]">CRT</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCollect}
              disabled={claiming || claimedToday || (iamSetupRequired && !demoMode)}
              className={`relative z-10 min-h-[48px] px-6 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                claimedToday
                  ? 'bg-emerald-950/75 border border-emerald-500/45 text-emerald-300 cursor-default'
                  : 'bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black hover:brightness-110 disabled:opacity-50 shadow-[0_4px_16px_rgba(245,183,38,0.3)]'
              }`}
            >
              {claimedToday ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Claimed · Next in {countdown}
                </>
              ) : claiming ? (
                'Unlocking Vault…'
              ) : (
                <>
                  <Coins className="w-5 h-5" />
                  Collect +{nextDailyRewardCrt} CRT
                </>
              )}
            </button>
          </div>

          {/* 7-Day Progressive Streak Calendar with Distinct Realistic Visual Backgrounds */}
          <div>
            <h2 className="text-sm font-semibold text-stone-100 mb-3">
              7-Day Reward Schedule (+200 CRT Daily) &amp; CandleTap Challenge
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DAILY_REWARD_SCHEDULE.map((item) => {
                const completedInCycle = completedDaysInCycle >= item.day;
                const isToday = !claimedToday && item.day === nextDailyScheduleDay;
                const bg = DAILY_DAY_BACKGROUNDS[item.day] || DAILY_DAY_BACKGROUNDS[1];

                return (
                  <div
                    key={item.day}
                    className={`relative overflow-hidden rounded-xl border p-3 text-center flex flex-col justify-between min-h-[118px] transition-all ${
                      completedInCycle
                        ? 'border-emerald-500/70 shadow-[0_4px_16px_rgba(34,197,94,0.2)]'
                        : isToday
                        ? 'border-[#f5b726] ring-1 ring-[#f5b726]/60 shadow-[0_0_20px_rgba(245,183,38,0.28)]'
                        : 'border-stone-700/80'
                    }`}
                  >
                    <img
                      src={bg.src}
                      alt={bg.alt}
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover brightness-75 contrast-105"
                    />
                    {/* Dark readable contrast overlay */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 ${
                        completedInCycle
                          ? 'bg-gradient-to-t from-black/95 via-emerald-950/65 to-black/55'
                          : isToday
                          ? 'bg-gradient-to-t from-black/92 via-[#1c1304]/68 to-black/45'
                          : 'bg-gradient-to-t from-black/94 via-black/74 to-black/55'
                      }`}
                    />

                    <div className="relative z-10 space-y-0.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-stone-200 drop-shadow">
                        {item.label}
                      </div>
                      <div className="text-[9.5px] text-stone-300/90 leading-tight truncate">
                        {item.subtitle}
                      </div>
                    </div>

                    <div className="relative z-10 my-1">
                      <div className="font-mono-tabular text-lg font-extrabold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                        +{item.amountCrt}
                      </div>
                      <div className="text-[10px] font-bold text-[#fde68a]">CRT</div>
                    </div>

                    <div className="relative z-10 text-[10px] font-bold uppercase tracking-wide">
                      {completedInCycle ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          Collected
                        </span>
                      ) : isToday ? (
                        <span className="text-[#fde68a]">Ready</span>
                      ) : (
                        <span className="text-stone-400">Upcoming</span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* 8th Feature Card: CandleTap Market Challenge */}
              <button
                type="button"
                onClick={() => navigate('candletap')}
                className="group relative overflow-hidden rounded-xl border border-[#f5b726]/85 p-3 text-center flex flex-col justify-between min-h-[118px] cursor-pointer transition-all hover:-translate-y-0.5 shadow-[0_0_24px_rgba(245,183,38,0.28)] focus-visible:outline-2 focus-visible:outline-[#f5b726] focus-visible:outline-offset-2"
              >
                <img
                  src={CARD_VISUALS.financialCharts}
                  alt="Dark crypto candlestick trading charts"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover brightness-80 contrast-110 transition-transform duration-300 group-hover:scale-105"
                />
                {/* Subtle animated gold glow border aura */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_0_20px_rgba(245,183,38,0.4)] ${
                    !user?.reducedMotion ? 'animate-candle-card-aura' : ''
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-[#1c1304]/78 to-black/50"
                />

                <div className="relative z-10 flex items-center justify-center gap-1.5">
                  <svg viewBox="0 0 28 22" className="w-6 h-5 shrink-0" aria-hidden="true">
                    <line x1="6" y1="2" x2="6" y2="20" stroke="#4ade80" strokeWidth="1.5" />
                    <rect x="3.5" y="6" width="5" height="9" rx="1" fill="#22c55e" />
                    <line x1="14" y1="4" x2="14" y2="19" stroke="#f87171" strokeWidth="1.5" />
                    <rect x="11.5" y="7" width="5" height="7" rx="1" fill="#ef4444" />
                    <line x1="22" y1="1" x2="22" y2="17" stroke="#fde68a" strokeWidth="1.5" />
                    <rect x="19.5" y="4" width="5" height="8" rx="1" fill="#f5b726" />
                  </svg>
                  <CandlestickChart className="w-4 h-4 text-[#fde68a] shrink-0 hidden sm:block" />
                </div>

                <div className="relative z-10 my-1 space-y-0.5">
                  <div className="text-[11px] font-extrabold tracking-tight text-[#fde68a] leading-tight">
                    CandleTap Market Challenge
                  </div>
                  <p className="text-[9.5px] text-stone-200/95 leading-snug">
                    Read the market movement and earn CRT rewards.
                  </p>
                </div>

                <span className="relative z-10 inline-flex items-center justify-center w-full py-1 px-2 rounded-lg bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black text-[10px] font-extrabold uppercase tracking-wide shadow-[0_2px_10px_rgba(245,183,38,0.35)] group-hover:brightness-110">
                  Explore Now
                </span>
              </button>
            </div>
          </div>

          <p className="text-xs text-white border-t border-stone-800/90 pt-3 leading-relaxed">
            Daily rewards award an exact <strong className="text-[#fde68a]">+200 CRT</strong> once per {DAILY_RESET_TIMEZONE} day across your 7-day streak cycle using atomic <code className="text-white font-mono">dailyClaims</code> protection, preserving prior claims and recording every reward in History.
          </p>
        </div>
      </div>

      {/* SECTION UNDERNEATH: MARKET CHALLENGES (Two Interactive Challenges) */}
      <ChallengeCardsGrid
        onSelectChallenge={navigate}
        statsByChallenge={challengeStats}
        reducedMotion={Boolean(user?.reducedMotion)}
      />

      {/* Previous Daily Rewards List */}
      <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#f5b726]" />
            Daily Reward History
          </h2>
          <span className="text-[11px] text-stone-400">Latest 14 verified claims</span>
        </div>

        {loadingClaims ? (
          <div className="text-xs text-stone-400 py-4 text-center">Loading claim history…</div>
        ) : previousClaims.length === 0 ? (
          <div className="text-xs text-stone-400 py-4 text-center">
            No previous daily reward claims recorded yet. Collect +{nextDailyRewardCrt} CRT above to start your streak!
          </div>
        ) : (
          <div className="space-y-2">
            {previousClaims.map((c) => (
              <div
                key={c.id}
                className="rounded-xl bg-black/40 border border-stone-800 px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-white">
                    Day {c.scheduleDay || c.streakDay} Claim · Streak {c.streakDay} ({c.dateKey} {c.timezone || 'UTC'})
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {new Date(c.claimedAt).toLocaleString()}
                  </div>
                </div>
                <div className="font-mono-tabular font-bold text-[#f5b726]">
                  +{c.rewardAmount ?? c.amountCrt} CRT
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Daily Reward Claimed Popup with Flanking Smiling Pepe-Style Characters */}
      {claimCelebration && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daily reward claimed celebration"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative flex items-center justify-center max-w-lg w-full">
            {/* Left Smiling Pepe Character (balanced outer left flank, never overlaps box content) */}
            <div
              aria-hidden="true"
              className={`hidden sm:flex shrink-0 -mr-4 z-20 w-24 h-24 rounded-full p-[2px] bg-gradient-to-br from-[#fef08a] via-[#f5b726] to-[#78350f] shadow-[0_0_28px_rgba(245,183,38,0.5)] overflow-hidden ${
                !user?.reducedMotion ? 'animate-side-mascot' : ''
              }`}
            >
              <img
                src={PEPE_CRYPTO_MASCOT_IMG}
                alt=""
                className="w-full h-full rounded-full object-cover scale-x-[-1]"
              />
            </div>

            {/* Black & Gold Reward Card */}
            <div className="relative max-w-sm w-full rounded-3xl bg-gradient-to-b from-[#1e1506] via-[#120d05] to-[#0a0804] border-2 border-[#f5b726]/85 p-5 sm:p-6 text-center shadow-[0_0_55px_rgba(245,183,38,0.38)] overflow-hidden animate-celebrate-pop space-y-4 z-10">
              {/* Ambient radial glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(245,183,38,0.38)_0%,rgba(245,183,38,0)_70%)]"
              />

              <button
                type="button"
                onClick={() => setClaimCelebration(null)}
                aria-label="Close reward celebration"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/60 border border-stone-700 text-stone-300 hover:text-white flex items-center justify-center cursor-pointer z-20"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Opening Treasure Box + Flanking Mobile Characters + Rising Gold Coins */}
              <div className="relative h-32 flex items-center justify-center pt-2 gap-3">
                {/* Mobile Left Smiling Pepe (kept strictly beside chest, zero text overlap) */}
                <div
                  aria-hidden="true"
                  className={`sm:hidden w-14 h-14 rounded-full p-[1.5px] bg-gradient-to-br from-[#fef08a] to-[#b45309] shadow-[0_0_18px_rgba(245,183,38,0.45)] overflow-hidden shrink-0 ${
                    !user?.reducedMotion ? 'animate-side-mascot' : ''
                  }`}
                >
                  <img
                    src={PEPE_CRYPTO_MASCOT_IMG}
                    alt=""
                    className="w-full h-full rounded-full object-cover scale-x-[-1]"
                  />
                </div>

                <div className="relative flex items-center justify-center">
                  {!user?.reducedMotion &&
                    [
                      { cx: '-42px', cy: '-66px', delay: '0s' },
                      { cx: '44px', cy: '-68px', delay: '0.28s' },
                      { cx: '-18px', cy: '-82px', delay: '0.52s' },
                      { cx: '20px', cy: '-78px', delay: '0.78s' },
                    ].map((c, idx) => (
                      <span
                        key={idx}
                        style={
                          {
                            '--cx': c.cx,
                            '--cy': c.cy,
                            animationDelay: c.delay,
                          } as React.CSSProperties
                        }
                        className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-gradient-to-br from-[#fef9c3] via-[#f5b726] to-[#92400e] border border-[#fde68a] shadow-[0_0_12px_rgba(245,183,38,0.9)] animate-celebrate-coin"
                      />
                    ))}

                  <svg viewBox="0 0 120 110" className="w-28 h-28 relative z-10 drop-shadow-[0_10px_22px_rgba(245,183,38,0.45)]" aria-hidden="true">
                    <defs>
                      <linearGradient id="crChestBody" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#92400e" />
                        <stop offset="50%" stopColor="#b45309" />
                        <stop offset="100%" stopColor="#451a03" />
                      </linearGradient>
                      <linearGradient id="crChestGold" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fef08a" />
                        <stop offset="55%" stopColor="#f5b726" />
                        <stop offset="100%" stopColor="#b45309" />
                      </linearGradient>
                    </defs>
                    <polygon points="24,52 96,52 108,16 12,16" fill="#fde047" opacity="0.22" />
                    <circle cx="42" cy="52" r="9" fill="url(#crChestGold)" stroke="#fef9c3" strokeWidth="1.2" />
                    <circle cx="60" cy="48" r="10" fill="url(#crChestGold)" stroke="#fef9c3" strokeWidth="1.2" />
                    <circle cx="78" cy="52" r="9" fill="url(#crChestGold)" stroke="#fef9c3" strokeWidth="1.2" />
                    <rect x="20" y="54" width="80" height="40" rx="7" fill="url(#crChestBody)" stroke="url(#crChestGold)" strokeWidth="3" />
                    <rect x="20" y="54" width="80" height="8" fill="url(#crChestGold)" opacity="0.9" />
                    <rect x="52" y="52" width="16" height="18" rx="3" fill="url(#crChestGold)" stroke="#451a03" strokeWidth="1.5" />
                    <circle cx="60" cy="61" r="2.6" fill="#451a03" />
                    <g className={user?.reducedMotion ? '' : 'animate-chest-lid'}>
                      <path
                        d="M18 50 C20 26, 100 26, 102 50 Z"
                        fill="url(#crChestBody)"
                        stroke="url(#crChestGold)"
                        strokeWidth="3"
                      />
                      <rect x="54" y="31" width="12" height="18" rx="2" fill="url(#crChestGold)" />
                    </g>
                  </svg>
                </div>

                {/* Mobile Right Smiling Pepe (kept strictly beside chest, zero text overlap) */}
                <div
                  aria-hidden="true"
                  className={`sm:hidden w-14 h-14 rounded-full p-[1.5px] bg-gradient-to-br from-[#fef08a] to-[#b45309] shadow-[0_0_18px_rgba(245,183,38,0.45)] overflow-hidden shrink-0 ${
                    !user?.reducedMotion ? 'animate-side-mascot' : ''
                  }`}
                  style={{ animationDelay: '0.35s' }}
                >
                  <img
                    src={PEPE_CRYPTO_MASCOT_IMG}
                    alt=""
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              </div>

              <div className="relative z-10 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-400/50 text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
                  Day {claimCelebration.dayNum} · {claimCelebration.streak}d Streak
                </div>
                <h2 className="font-display text-2xl font-bold text-[#fde68a]">
                  Daily Reward Claimed!
                </h2>
                <div className="font-mono-tabular text-4xl font-extrabold text-white drop-shadow-[0_2px_12px_rgba(245,183,38,0.45)]">
                  +{claimCelebration.amount} <span className="text-[#f5b726]">CRT</span>
                </div>
                <p className="text-xs text-emerald-300 font-semibold">
                  Added to your balance
                </p>

                <div className="pt-1 flex justify-center">
                  <div className="rounded-xl bg-black/70 border border-[#f5b726]/40 px-3 py-1.5 inline-flex flex-col items-center">
                    <span className="text-[9px] uppercase tracking-wider text-stone-400">
                      Updated Balance
                    </span>
                    <CrtBalanceDisplay
                      formattedValue={liveCrtFormatted9}
                      reducedMotion={Boolean(user?.reducedMotion)}
                      rewardPulseKey={rewardPulseKey}
                      lastRewardAmount={lastRewardEvent?.amountCrt || claimCelebration.amount}
                      className="font-mono-tabular text-sm font-extrabold text-[#fde68a]"
                      unitClassName="text-[11px] font-bold text-[#f5b726]"
                      testId="daily-popup-crt-balance"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setClaimCelebration(null)}
                className="relative z-10 w-full py-3 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-extrabold text-sm hover:brightness-110 cursor-pointer shadow-[0_6px_20px_rgba(245,183,38,0.35)]"
              >
                Continue Mining
              </button>
            </div>

            {/* Right Smiling Pepe Character (balanced outer right flank, never overlaps box content) */}
            <div
              aria-hidden="true"
              className={`hidden sm:flex shrink-0 -ml-4 z-20 w-24 h-24 rounded-full p-[2px] bg-gradient-to-br from-[#fef08a] via-[#f5b726] to-[#78350f] shadow-[0_0_28px_rgba(245,183,38,0.5)] overflow-hidden ${
                !user?.reducedMotion ? 'animate-side-mascot' : ''
              }`}
              style={{ animationDelay: '0.35s' }}
            >
              <img
                src={PEPE_CRYPTO_MASCOT_IMG}
                alt=""
                className="w-full h-full rounded-full object-cover"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AchievementsPage: React.FC = () => {
  const { user, firebaseUser, navigate, apiFetch, refreshSession, notify, iamSetupRequired } =
    useCoinsRise();
  const [achStateMap, setAchStateMap] = useState<
    Record<string, { unlocked: boolean; rewardClaimed?: boolean; unlockedAt?: string; claimedAt?: string }>
  >({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [achievementCelebration, setAchievementCelebration] = useState<{
    id: string;
    name: string;
    metal: AchievementDefinition['metal'];
    rewardCrt: number;
  } | null>(null);

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) return;
    const uid = firebaseUser.uid;
    getDocs(query(collection(db, `users/${uid}/achievements`), where('userId', '==', uid)))
      .then((snap) => {
        const next: Record<
          string,
          { unlocked: boolean; rewardClaimed?: boolean; unlockedAt?: string; claimedAt?: string }
        > = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          next[d.id] = {
            unlocked: Boolean(data.unlocked),
            rewardClaimed: Boolean(data.rewardClaimed),
            unlockedAt: data.unlockedAt,
            claimedAt: data.claimedAt,
          };
        });
        setAchStateMap(next);
      })
      .catch(() =>
        apiFetch('/api/user/achievements')
          .then((res) => {
            const next: Record<
              string,
              { unlocked: boolean; rewardClaimed?: boolean; unlockedAt?: string; claimedAt?: string }
            > = {};
            (res?.achievements || []).forEach((data: any) => {
              next[data.id] = {
                unlocked: Boolean(data.unlocked),
                rewardClaimed: Boolean(data.rewardClaimed),
                unlockedAt: data.unlockedAt,
                claimedAt: data.claimedAt,
              };
            });
            setAchStateMap(next);
          })
          .catch(() => {})
      );
  }, [firebaseUser?.uid, user?.tapCount, user?.dailyStreak, user?.tier, user?.crtBalance, iamSetupRequired, apiFetch]);

  const getMetricValue = (metric: (typeof ACHIEVEMENTS_CATALOG)[number]['metric']): number => {
    if (!user) return 0;
    switch (metric) {
      case 'miningActions':
        return user.miningActions || 1;
      case 'tapCount':
        return user.tapCount || 0;
      case 'dailyStreak':
        return user.dailyStreak || 0;
      case 'distinctVisitDays':
        return user.distinctVisitDays || 1;
      case 'successfulReferrals':
        return user.successfulReferrals || 0;
      case 'approvedCommunityMessages':
        return user.approvedCommunityMessages || 0;
      case 'plus10':
        return user.tier === 'plus10' ? 1 : 0;
      case 'crtBalance':
        return user.crtBalance || 0;
    }
  };

  const handleClaimAchievement = async (ach: AchievementDefinition) => {
    setClaimingId(ach.id);
    try {
      const res = await apiFetch('/api/achievements/claim', {
        method: 'POST',
        body: JSON.stringify({ achievementId: ach.id }),
      });
      const awarded = Number(res?.rewardCrt ?? ach.rewardCrt);
      setAchStateMap((prev) => ({
        ...prev,
        [ach.id]: {
          ...prev[ach.id],
          unlocked: true,
          rewardClaimed: true,
          claimedAt: new Date().toISOString(),
        },
      }));
      playRewardChime(user?.soundEnabled ?? true);
      setAchievementCelebration({
        id: ach.id,
        name: ach.name,
        metal: ach.metal,
        rewardCrt: awarded,
      });
      if (!user?.reducedMotion) {
        confetti({
          particleCount: 65,
          spread: 68,
          origin: { y: 0.56 },
          colors: ['#f5b726', '#fde68a', '#22c55e'],
        });
      }
      await refreshSession();
      notify('success', `${ach.name} reward claimed: +${awarded} CRT!`);
    } catch (err: any) {
      notify('error', err?.message || 'Could not claim achievement reward.');
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <SectionMiniGuide section="achievement" />

      {(() => {
        const unlockedCount = ACHIEVEMENTS_CATALOG.filter(
          (a) => achStateMap[a.id]?.unlocked || getMetricValue(a.metric) >= a.target
        ).length;
        const effectiveCount = Math.max(unlockedCount, user?.completedAchievementsCount || 0);
        const earnedTier =
          user?.verificationBadgeTier || getVerificationBadgeForCount(effectiveCount);
        const badgeOrder: Array<Exclude<VerificationBadgeTier, ''>> = ['black', 'yellow', 'green', 'blue'];

        return (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
                  <Trophy className="w-6 h-6" />
                  Achievements &amp; Badges
                </h1>
                <p className="text-xs text-stone-400 mt-1">
                  Server-validated milestones saved in Firestore. Each unlocked badge awards a one-time CRT bonus with duplicate-claim protection.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                {earnedTier && <VerificationBadge tier={earnedTier} size="md" showLabel />}
                <div className="text-xs font-mono-tabular text-stone-200 bg-black/50 border border-stone-800 px-3 py-2 rounded-xl">
                  Unlocked:{' '}
                  <strong className="text-[#f5b726]">{effectiveCount}</strong> / {ACHIEVEMENTS_CATALOG.length}
                </div>
              </div>
            </div>

            {/* Verification Badge Progression Strip (7, 8, 9, 10) */}
            <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#fde68a] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#f5b726]" />
                  Verification Badge Milestones (Server-Verified)
                </span>
                <span className="text-[11px] text-stone-400">
                  {earnedTier
                    ? `Current Badge: ${VERIFICATION_BADGE_INFO[earnedTier].label}`
                    : `Complete ${Math.max(0, 7 - effectiveCount)} more achievement${7 - effectiveCount === 1 ? '' : 's'} to earn Black Verification`}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {badgeOrder.map((tierKey) => {
                  const info = VERIFICATION_BADGE_INFO[tierKey];
                  const unlockedBadge = effectiveCount >= info.threshold;
                  const isCurrent = earnedTier === tierKey;
                  return (
                    <div
                      key={tierKey}
                      className={`rounded-xl border px-3 py-2 flex items-center gap-2.5 text-xs ${
                        isCurrent
                          ? 'bg-[#f5b726]/14 border-[#f5b726]/70'
                          : unlockedBadge
                          ? 'bg-emerald-950/25 border-emerald-500/40'
                          : 'bg-black/45 border-stone-800 opacity-75'
                      }`}
                    >
                      <VerificationBadge tier={tierKey} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{info.label}</div>
                        <div className="text-[10px] text-stone-400">
                          {info.threshold}/10 {unlockedBadge ? '· Earned' : '· Locked'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {ACHIEVEMENTS_CATALOG.map((ach) => {
          const current = getMetricValue(ach.metric);
          const serverRecord = achStateMap[ach.id];
          const unlocked = Boolean(serverRecord?.unlocked) || current >= ach.target;
          const claimed = Boolean(serverRecord?.rewardClaimed);
          const pct = Math.min(100, (current / ach.target) * 100);
          const remaining = Math.max(0, ach.target - current);

          return (
            <div
              key={ach.id}
              className={`rounded-2xl border p-4 flex gap-4 items-start transition-colors ${
                unlocked
                  ? 'bg-gradient-to-br from-[#17130a] to-[#0d110c] border-[#f5b726]/65'
                  : 'bg-[#0e0c08] border-stone-800/90'
              }`}
            >
              <MetallicBadge3D metal={ach.metal} unlocked={unlocked} achievementId={ach.id} />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white leading-tight">{ach.name}</h2>
                    <div className="text-[11px] text-stone-300 capitalize mt-0.5">
                      {ach.metal} Tier ·{' '}
                      <span className="text-[#f5b726] font-mono-tabular font-semibold">
                        Reward: +{ach.rewardCrt} CRT
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      claimed
                        ? 'text-emerald-400'
                        : unlocked
                        ? 'text-[#fde68a]'
                        : 'text-stone-400'
                    }`}
                  >
                    {claimed ? 'Claimed' : unlocked ? 'Unlocked' : 'In Progress'}
                  </span>
                </div>

                <p className="text-xs text-stone-300 leading-snug">{ach.description}</p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-stone-400">
                    <span>
                      {Math.min(current, ach.target).toLocaleString()} / {ach.target.toLocaleString()}
                    </span>
                    <span>{pct.toFixed(pct > 0 && pct < 1 ? 2 : 0)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        unlocked ? 'bg-emerald-400' : 'bg-[#f5b726]'
                      }`}
                      style={{ width: `${Math.max(2, pct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 gap-2">
                  <span className="text-[11px] text-stone-400">
                    {claimed
                      ? 'Reward added to ledger'
                      : unlocked
                      ? 'Ready to claim'
                      : `Remaining: ${remaining.toLocaleString()}`}
                  </span>

                  {claimed ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Claimed
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      disabled={claimingId === ach.id || iamSetupRequired}
                      onClick={() => handleClaimAchievement(ach)}
                      className="px-3 py-1.5 rounded-lg bg-[#f5b726] hover:bg-[#fbbf24] text-black text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {claimingId === ach.id ? 'Claiming…' : `Claim +${ach.rewardCrt} CRT`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate(ach.nextActionRoute)}
                      className="text-xs font-semibold text-[#f5b726] hover:underline cursor-pointer"
                    >
                      {ach.nextActionLabel} →
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Glowing Black-and-Gold Achievement Claimed Celebration Modal (only shown after verified server claim) */}
      {achievementCelebration && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Achievement claimed celebration"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative max-w-sm w-full rounded-3xl bg-gradient-to-b from-[#1e1506] via-[#120d05] to-[#090704] border-2 border-[#f5b726]/80 p-6 text-center shadow-[0_0_55px_rgba(245,183,38,0.36)] overflow-hidden animate-celebrate-pop space-y-4">
            {/* Ambient radial gold spotlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(245,183,38,0.34)_0%,rgba(245,183,38,0)_70%)]"
            />

            <button
              type="button"
              onClick={() => setAchievementCelebration(null)}
              aria-label="Close achievement celebration"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/60 border border-stone-700 text-stone-300 hover:text-white flex items-center justify-center cursor-pointer z-20"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Illuminated Metallic Trophy Pedestal + Unlocked Crest */}
            <div className="relative h-32 flex items-center justify-center pt-1">
              {!user?.reducedMotion &&
                [
                  { cx: '-46px', cy: '-62px', delay: '0s' },
                  { cx: '46px', cy: '-64px', delay: '0.32s' },
                  { cx: '-20px', cy: '-80px', delay: '0.58s' },
                  { cx: '22px', cy: '-78px', delay: '0.84s' },
                ].map((c, idx) => (
                  <span
                    key={idx}
                    style={
                      {
                        '--cx': c.cx,
                        '--cy': c.cy,
                        animationDelay: c.delay,
                      } as React.CSSProperties
                    }
                    className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-gradient-to-br from-[#fef9c3] via-[#f5b726] to-[#92400e] border border-[#fde68a] shadow-[0_0_12px_rgba(245,183,38,0.9)] animate-celebrate-coin"
                  />
                ))}

              <div className="relative z-10 flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-gradient-to-b from-[#2b1f09] to-[#0d0904] border-2 border-[#f5b726]/70 shadow-[0_0_32px_rgba(245,183,38,0.4)] flex items-center justify-center">
                  <MetallicBadge3D
                    metal={achievementCelebration.metal}
                    unlocked
                    achievementId={achievementCelebration.id}
                  />
                </div>
                <div className="-mt-3 px-2.5 py-0.5 rounded-md bg-gradient-to-r from-[#b45309] via-[#f5b726] to-[#b45309] text-black text-[10px] font-extrabold uppercase tracking-wider border border-[#fef08a]/70 shadow-md inline-flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  <span>{achievementCelebration.metal} Tier</span>
                </div>
              </div>
            </div>

            <div className="relative z-10 space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[#fde68a]">
                Achievement Claimed!
              </h2>
              <div className="text-sm font-bold text-white">
                {achievementCelebration.name}
              </div>
              <div className="font-mono-tabular text-4xl font-extrabold text-white drop-shadow-[0_2px_12px_rgba(245,183,38,0.45)] pt-0.5">
                +{achievementCelebration.rewardCrt} <span className="text-[#f5b726]">CRT</span>
              </div>
              <p className="text-xs text-emerald-300 font-semibold">
                Added to your balance
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAchievementCelebration(null)}
              className="relative z-10 w-full py-3 rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-extrabold text-sm hover:brightness-110 cursor-pointer shadow-[0_6px_20px_rgba(245,183,38,0.35)]"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const TasksPage: React.FC = () => {
  const { user, firebaseUser, apiFetch, refreshSession, notify, navigate, iamSetupRequired } = useCoinsRise();
  const [claimedTasks, setClaimedTasks] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser?.uid || iamSetupRequired) return;
    const uid = firebaseUser.uid;
    getDocs(query(collection(db, `users/${uid}/tasks`), where('userId', '==', uid)))
      .then((snap) => {
        const map: Record<string, boolean> = {};
        snap.docs.forEach((d) => {
          if (d.data().rewardStatus === 'claimed') map[d.id] = true;
        });
        setClaimedTasks(map);
      })
      .catch(() =>
        apiFetch('/api/user/tasks')
          .then((res) => {
            const map: Record<string, boolean> = {};
            (res?.tasks || []).forEach((d: any) => {
              if (d.rewardStatus === 'claimed') map[d.id] = true;
            });
            setClaimedTasks(map);
          })
          .catch(() => {})
      );
  }, [firebaseUser?.uid, iamSetupRequired, apiFetch]);

  const getProgress = (metric: (typeof TASKS_CATALOG)[number]['metric']): number => {
    if (!user) return 0;
    switch (metric) {
      case 'tapCount':
        return user.tapCount || 0;
      case 'dailyStreak':
        return user.dailyStreak || 0;
      case 'approvedCommunityMessages':
        return user.approvedCommunityMessages || 0;
      case 'successfulReferrals':
        return user.successfulReferrals || 0;
      case 'tourCompleted':
        return user.tourCompleted ? 1 : 0;
    }
  };

  const handleClaim = async (taskId: string) => {
    setBusyId(taskId);
    try {
      const res = await apiFetch('/api/tasks/claim', {
        method: 'POST',
        body: JSON.stringify({ taskId }),
      });
      setClaimedTasks((p) => ({ ...p, [taskId]: true }));
      playRewardChime(user?.soundEnabled ?? true);
      await refreshSession();
      notify('success', `Task reward claimed: +${res.rewardCrt} CRT!`);
    } catch (err: any) {
      notify('error', err?.message || 'Task claim could not be verified.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/40 p-5">
        <h1 className="font-display text-2xl font-bold text-[#f5b726]">Mining Tasks</h1>
        <p className="text-xs text-stone-400 mt-1">
          Every task is verified server-side against your real Coins Rise activity ledger—no client-only claims.
        </p>
      </div>

      <div className="space-y-3">
        {TASKS_CATALOG.map((task) => {
          const progress = Math.min(task.target, getProgress(task.metric));
          const eligible = progress >= task.target;
          const claimed = claimedTasks[task.id] ?? false;

          return (
            <div
              key={task.id}
              className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">{task.title}</h2>
                </div>
                <p className="text-xs text-stone-300">{task.description}</p>
                <div className="text-[11px] text-stone-400">
                  Eligibility: {task.eligibility} · Progress:{' '}
                  <span className="font-mono-tabular text-stone-200">
                    {progress} / {task.target}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-stone-400">Reward</div>
                  <div className="font-mono-tabular text-sm font-bold text-[#f5b726]">
                    {task.rewardCrt !== null ? `+${task.rewardCrt} CRT` : 'To be announced'}
                  </div>
                </div>

                {claimed ? (
                  <span className="px-3.5 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs font-semibold text-emerald-300">
                    Claimed
                  </span>
                ) : task.rewardCrt === null ? (
                  <span className="px-3.5 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-stone-400">
                    Budget Pending
                  </span>
                ) : eligible ? (
                  <button
                    type="button"
                    disabled={busyId === task.id || iamSetupRequired}
                    onClick={() => handleClaim(task.id)}
                    className="px-4 py-2.5 rounded-xl bg-[#f5b726] hover:bg-[#fbbf24] text-black font-bold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {busyId === task.id ? 'Validating…' : 'Claim Reward'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(task.route)}
                    className="px-4 py-2.5 rounded-xl border border-[#f5b726]/40 text-[#f5b726] hover:bg-[#f5b726]/10 text-xs font-semibold cursor-pointer"
                  >
                    Go Complete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const MiningBoostPage: React.FC = () => {
  const { user, navigate } = useCoinsRise();
  const activeTier = user?.tier || 'plus2';

  const boosts = [
    {
      name: 'Plus 5 Automatic Tier Boost',
      effect: `2.67× starter rate (${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec)`,
      duration: 'Permanent after 37 days',
      eligibility: 'All miners automatically at Day 37',
      status: activeTier === 'plus5' || activeTier === 'plus10' ? 'Unlocked' : 'Auto-Pending (37 Days)',
      actionLabel: 'Check Progress',
      route: 'home' as const,
    },
    {
      name: 'Plus 10 Permanent Tier Upgrade',
      effect: `5× starter mining rate (${TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT/sec)`,
      duration: 'Permanent immediately after verified $5 payment',
      eligibility: 'Available for Plus 2 & Plus 5 miners ($5 USD)',
      status: activeTier === 'plus10' ? 'Active' : 'Available via Upgrade',
      actionLabel: 'View Upgrade',
      route: 'upgrade' as const,
    },
    {
      name: 'Temporary Timed Power Boosters',
      effect: 'Short-duration multiplier packs',
      duration: 'Configurable by platform owner',
      eligibility: 'Requires owner-approved boost economics & payment verification',
      status: 'Setup Required (Owner Economics Pending)',
      actionLabel: 'View Support',
      route: 'support' as const,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/40 p-5">
        <h1 className="font-display text-2xl font-bold text-[#f5b726] flex items-center gap-2">
          <Zap className="w-6 h-6" />
          Mining Boost
        </h1>
        <p className="text-xs text-stone-400 mt-1">
          Transparent boost availability, effects, durations, and server-validated eligibility. No unapproved boost charges are active.
        </p>
      </div>

      <div className="space-y-3">
        {boosts.map((b) => (
          <div
            key={b.name}
            className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">{b.name}</h2>
              <div className="text-xs text-[#fde68a]">Effect: {b.effect}</div>
              <div className="text-xs text-stone-400">
                Duration: {b.duration} · Eligibility: {b.eligibility}
              </div>
              <div className="text-xs font-medium text-emerald-400 pt-0.5 flex items-center gap-1.5">
                {b.status.includes('Setup Required') ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className={b.status.includes('Setup Required') ? 'text-amber-300' : 'text-emerald-300'}>
                  {b.status}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate(b.route)}
              className="px-4 py-2.5 rounded-xl border border-[#f5b726]/45 text-xs font-semibold text-[#fde68a] hover:bg-[#f5b726]/15 whitespace-nowrap cursor-pointer"
            >
              {b.actionLabel}
            </button>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-black/40 border border-stone-800 p-4 text-xs text-stone-400 flex items-center gap-2">
        <Clock className="w-4 h-4 text-[#f5b726] shrink-0" />
        <span>All active mining rates and boosts are enforced strictly by trusted backend settlement calculations.</span>
      </div>
    </div>
  );
};
