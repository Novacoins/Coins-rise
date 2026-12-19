import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CandlestickChart,
  Coins,
  History,
  Info,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  CandleTapColor,
  getMarketChallengeDef,
  MarketChallengeId,
  MarketChallengeRoundSummary,
} from '../shared/constants';
import { CARD_VISUALS } from '../lib/cardVisuals';
import { playCandleImpactBoom, playCandleWinFanfare } from '../lib/sound';
import { ChallengeMascotPopup, ChallengePopupData } from '../components/ChallengeMascotPopup';
import { ChallengeCardsGrid, ChallengeDailyProgressItem } from '../components/ChallengeCardsGrid';
import { CrtBalanceDisplay } from '../components/CrtBalanceDisplay';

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
      title: 'Green Bullish',
      stroke: '#4ade80',
      fill: '#22c55e',
      darkFill: '#064e3b',
      midFill: '#16a34a',
      glow: 'rgba(34,197,94,0.55)',
      glowSoft: 'rgba(34,197,94,0.22)',
      btnClass:
        'bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 border-emerald-300/80 text-black shadow-[0_6px_22px_rgba(34,197,94,0.4)]',
    };
  }
  if (col === 'red') {
    return {
      label: 'RED',
      title: 'Red Pressure',
      stroke: '#f87171',
      fill: '#ef4444',
      darkFill: '#7f1d1d',
      midFill: '#dc2626',
      glow: 'rgba(239,68,68,0.55)',
      glowSoft: 'rgba(239,68,68,0.22)',
      btnClass:
        'bg-gradient-to-b from-red-400 via-red-500 to-red-700 border-red-300/80 text-white shadow-[0_6px_22px_rgba(239,68,68,0.4)]',
    };
  }
  return {
    label: 'GOLD',
    title: 'Gold Dominance',
    stroke: '#fef08a',
    fill: '#f5b726',
    darkFill: '#78350f',
    midFill: '#d97706',
    glow: 'rgba(245,183,38,0.62)',
    glowSoft: 'rgba(245,183,38,0.26)',
    btnClass:
      'bg-gradient-to-b from-[#fef08a] via-[#f5b726] to-[#d97706] border-[#fde68a]/90 text-black shadow-[0_6px_22px_rgba(245,183,38,0.45)]',
  };
}

/**
 * Market Challenges Hub Page (shows only the 2 active Market Challenges + CandleTap link)
 */
export const MarketChallengesHubPage: React.FC = () => {
  const {
    user,
    liveCrtFormatted9,
    navigate,
    apiFetch,
    iamSetupRequired,
    demoMode,
    rewardPulseKey,
    lastRewardEvent,
  } = useCoinsRise();
  const [statsByChallenge, setStatsByChallenge] = useState<
    Record<string, ChallengeDailyProgressItem>
  >({});

  useEffect(() => {
    if (iamSetupRequired && !demoMode) return;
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
  }, [apiFetch, iamSetupRequired, demoMode]);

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
              Two high-precision market challenges plus CandleTap. Every verified win credits +5 CRT straight into your unified Coins Rise balance.
            </p>
          </div>
          <div className="rounded-xl bg-black/75 border border-[#f5b726]/50 px-3.5 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Unified CRT</div>
            <CrtBalanceDisplay
              formattedValue={liveCrtFormatted9}
              reducedMotion={Boolean(user?.reducedMotion)}
              rewardPulseKey={rewardPulseKey}
              lastRewardAmount={lastRewardEvent?.amountCrt || 0}
              className="font-mono-tabular text-base font-extrabold text-[#f5b726]"
              unitClassName="text-xs font-bold text-[#fde68a]"
            />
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
// Shared Interactive Market Challenge Arena (Three-Colour Race & Market Wave)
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
    demoMode,
    rewardPulseKey,
    lastRewardEvent,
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

  const [raceTowers, setRaceTowers] = useState<Array<{ color: CandleTapColor; level: number }>>([]);
  const [animPhaseMs, setAnimPhaseMs] = useState<number>(0);
  const [revealSummary, setRevealSummary] = useState<any>(null);

  const submittingRef = useRef<boolean>(false);

  const loadChallengeStatus = useCallback(async () => {
    if (iamSetupRequired && !demoMode) return;
    try {
      const status = await apiFetch(`/api/challenges/${challengeId}/status`);
      if (typeof status?.dailyUsed === 'number') setDailyUsed(status.dailyUsed);
      if (typeof status?.dailyLimit === 'number') setDailyLimit(status.dailyLimit);
      if (typeof status?.totalWins === 'number') setTotalWins(status.totalWins);
      if (Array.isArray(status?.recentRounds)) setRecentRounds(status.recentRounds);
    } catch {
      // Non-fatal
    }
  }, [apiFetch, challengeId, iamSetupRequired, demoMode]);

  const startNewRound = useCallback(
    async (preservePopup = false) => {
      if (iamSetupRequired && !demoMode) {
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

        if (challengeId === 'three_colour_race') {
          const towers = Array.isArray(res.payload?.towers) ? res.payload.towers : [];
          setRaceTowers(
            towers.map((t: any) => ({
              color: t.color as CandleTapColor,
              level: Number(t.level || 60),
            }))
          );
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
    [apiFetch, challengeId, def.dataNotice, def.question, def.title, iamSetupRequired, demoMode]
  );

  useEffect(() => {
    setRound(null);
    setPopup(null);
    setRevealSummary(null);
    loadChallengeStatus();
    startNewRound(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeId, iamSetupRequired, demoMode]);

  // Smooth 60fps requestAnimationFrame loop for both Three-Colour Race & Market Wave
  useEffect(() => {
    if (phase !== 'open' || !round || user?.reducedMotion) return;
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setAnimPhaseMs(now - start);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, round, user?.reducedMotion]);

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
        if (!demoMode) {
          refreshSession();
        }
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
      <ChallengeMascotPopup
        result={popup}
        reducedMotion={Boolean(user?.reducedMotion)}
        onComplete={handlePopupDone}
        autoCloseMs={1850}
      />

      {/* Top Navigation & Counter Strip */}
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
              Market Challenges
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-md px-2 py-0.5 text-[10px] font-bold border bg-amber-950/60 border-[#f5b726]/45 text-[#fde68a]">
              {demoMode ? 'Demo Mode · Local' : def.dataNotice}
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
              className={`rounded-xl bg-black/80 border px-3 py-1.5 text-right transition-all ${
                balanceFlash
                  ? 'border-emerald-400 shadow-[0_0_24px_rgba(34,197,94,0.45)] animate-balance-glow'
                  : 'border-[#f5b726]/55'
              }`}
            >
              <div className="text-[10px] uppercase tracking-wider text-stone-400 flex items-center justify-end gap-1">
                <Coins className="w-3 h-3 text-[#f5b726]" />
                CRT Balance
              </div>
              <CrtBalanceDisplay
                formattedValue={liveCrtFormatted9}
                reducedMotion={Boolean(user?.reducedMotion)}
                rewardPulseKey={rewardPulseKey}
                lastRewardAmount={lastRewardEvent?.amountCrt || 0}
                className="font-mono-tabular text-sm font-extrabold text-[#f5b726]"
                unitClassName="text-xs font-bold text-[#fde68a]"
                testId="challenge-crt-balance"
              />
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
              Generating live market challenge state…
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
                {round.dataSource} · {formatClock(round.marketUpdatedAt)}
              </div>
            </div>

            {challengeId === 'three_colour_race' ? (
              <ThreeColourRaceBoard
                towers={raceTowers}
                animPhaseMs={animPhaseMs}
                reducedMotion={Boolean(user?.reducedMotion)}
                selectedChoice={selectedChoice}
                revealSummary={revealSummary}
              />
            ) : (
              <MarketWaveBoard
                waves={Array.isArray(round.payload?.waves) ? round.payload.waves : []}
                animPhaseMs={animPhaseMs}
                reducedMotion={Boolean(user?.reducedMotion)}
                selectedChoice={selectedChoice}
                revealSummary={revealSummary}
              />
            )}

            {/* Responsive High-Contrast Selection Buttons */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-1">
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

            {dailyReached && (
              <div className="rounded-xl bg-amber-950/45 border border-amber-500/45 p-3 text-center text-xs text-amber-200">
                Daily limit ({dailyLimit} rounds) reached for {def.title}. Counter resets automatically at 00:00 Africa/Lagos.
              </div>
            )}
          </>
        )}
      </div>

      {/* HOW TO PLAY Section */}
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
// A. Three-Colour Market Race — Cinematic 3D Crypto Columns Upgrade
// =========================================================================

const ThreeColourRaceBoard: React.FC<{
  towers: Array<{ color: CandleTapColor; level: number }>;
  animPhaseMs: number;
  reducedMotion: boolean;
  selectedChoice: string | null;
  revealSummary: any;
}> = ({ towers, animPhaseMs, reducedMotion, selectedChoice, revealSummary }) => {
  const tSec = animPhaseMs / 1000;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_15%,rgba(245,183,38,0.12)_0%,rgba(12,10,7,0.96)_60%,#050402_100%)] border border-[#f5b726]/35 p-4 sm:p-6 space-y-3 shadow-[inset_0_0_40px_rgba(0,0,0,0.8)]">
      {/* Subtle 3D trading floor horizon glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 bottom-10 h-14 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(245,183,38,0.12)_0%,transparent_70%)] blur-md"
      />

      <div className="relative h-64 sm:h-72 flex items-end justify-around gap-3 sm:gap-8 border-b border-[#f5b726]/25 pb-3 px-2 sm:px-6">
        {/* Market Scale Benchmark Gridlines */}
        {[
          { pct: '12%', label: 'LEADER LINE', gold: true },
          { pct: '38%', label: '75 IDX', gold: false },
          { pct: '64%', label: '50 IDX', gold: false },
        ].map((grid, i) => (
          <div
            key={i}
            style={{ top: grid.pct }}
            className={`pointer-events-none absolute inset-x-2 border-t border-dashed flex justify-end ${
              grid.gold ? 'border-[#f5b726]/45' : 'border-stone-800/80'
            }`}
          >
            <span
              className={`-mt-2.5 text-[9px] font-mono-tabular px-1.5 rounded bg-black/75 ${
                grid.gold ? 'text-[#fde68a]' : 'text-stone-500'
              }`}
            >
              {grid.label}
            </span>
          </div>
        ))}

        {towers.map((tower, idx) => {
          const meta = getColorMeta(tower.color);
          const waveOffset = reducedMotion
            ? 0
            : Math.sin(tSec * (2.2 + idx * 0.45) + idx * 1.9) * 3.2 +
              Math.cos(tSec * 1.3 + idx) * 1.4;
          const displayLevel = Math.max(22, Math.min(96, tower.level + waveOffset));
          const isPicked = selectedChoice === tower.color.toUpperCase();
          const finalScore = revealSummary?.levels?.[tower.color];

          return (
            <div key={tower.color} className="relative flex flex-col items-center justify-end h-full w-24 sm:w-28">
              {/* Live Crypto Market Index Pill */}
              <div className="mb-2 text-center space-y-0.5">
                <div className="text-[11px] sm:text-xs font-extrabold tracking-wider text-stone-100">
                  {meta.label}
                </div>
                <div
                  className="font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-md bg-black/75 border border-stone-800"
                  style={{ color: meta.stroke }}
                >
                  {typeof finalScore === 'number' ? finalScore.toFixed(1) : displayLevel.toFixed(1)} IDX
                </div>
              </div>

              {/* 3D Illuminated Glass-Chamber Column */}
              <div
                className={`relative w-full h-44 sm:h-48 rounded-2xl bg-gradient-to-b from-black/85 via-[#090806]/90 to-black/95 border p-1.5 flex items-end overflow-hidden transition-shadow ${
                  isPicked
                    ? 'border-white ring-2 ring-[#fde68a]/80'
                    : 'border-stone-800/90'
                }`}
                style={{
                  boxShadow: `inset 0 0 18px ${meta.glowSoft}`,
                }}
              >
                {/* Rising 3D Column Body */}
                <div
                  className="relative w-full rounded-xl overflow-hidden will-change-transform"
                  style={{
                    height: `${displayLevel}%`,
                    background: `linear-gradient(135deg, ${meta.stroke} 0%, ${meta.fill} 36%, ${meta.midFill} 72%, ${meta.darkFill} 100%)`,
                    boxShadow: `0 0 28px ${meta.glow}, inset 0 1px 0 rgba(255,255,255,0.55)`,
                  }}
                >
                  {/* Vertical 3D metallic edge highlight */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1.5 w-2 rounded-full bg-gradient-to-r from-white/40 to-transparent"
                  />
                  {/* Specular glowing crown at top of column */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-1 top-1 h-2 rounded-full bg-white/65 blur-[0.5px]"
                  />
                  {/* Subtle ambient particles drifting inside column */}
                  {!reducedMotion && (
                    <>
                      <span
                        className="absolute left-1/4 bottom-2 w-1.5 h-1.5 rounded-full bg-white/75 animate-gold-particle"
                        style={{ '--px': '4px', '--py': '-38px', animationDelay: `${idx * 0.35}s` } as React.CSSProperties}
                      />
                      <span
                        className="absolute right-1/4 bottom-5 w-1 h-1 rounded-full bg-white/60 animate-gold-particle"
                        style={{ '--px': '-5px', '--py': '-42px', animationDelay: `${0.7 + idx * 0.25}s` } as React.CSSProperties}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Column Floor Reflection Glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none mt-1.5 h-2 w-4/5 rounded-full blur-sm opacity-75"
                style={{ backgroundColor: meta.fill }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-300 px-1">
        <span>
          Track the three live glowing columns — select the colour leading above the benchmark.
        </span>
        <span className="font-mono-tabular text-[#fde68a] font-semibold">
          Correct Read = +5 CRT
        </span>
      </div>
    </div>
  );
};

// =========================================================================
// B. Market Wave Challenge — Cinematic Smooth Multi-Harmonic Financial Waves
// =========================================================================

const MarketWaveBoard: React.FC<{
  waves: Array<{ color: CandleTapColor; peakLevel: number; phaseOffset: number; frequency: number }>;
  animPhaseMs: number;
  reducedMotion: boolean;
  selectedChoice: string | null;
  revealSummary: any;
}> = ({ waves, animPhaseMs, reducedMotion, selectedChoice, revealSummary }) => {
  const tSec = reducedMotion ? 0 : animPhaseMs / 1000;

  const waveShapes = useMemo(() => {
    const steps = 72;
    return waves.map((w) => {
      const crestY = 200 - (w.peakLevel / 100) * 165;
      const pts: Array<{ x: number; y: number }> = [];
      let highestPt = { x: 300, y: 210 };

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = 14 + u * 572;
        const envelope = Math.pow(Math.sin(u * Math.PI), 0.78);
        const carrier =
          Math.sin(u * Math.PI * 2 * w.frequency + w.phaseOffset + tSec * 2.15) * 0.65 +
          Math.cos(u * Math.PI * 3.2 + w.phaseOffset * 1.4 - tSec * 1.45) * 0.35;
        const lift = envelope * (28 + carrier * 13);
        const y = Math.max(18, Math.min(208, crestY + 30 - lift));
        pts.push({ x, y });
        if (y < highestPt.y) {
          highestPt = { x, y };
        }
      }

      const linePath = pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      const areaPath = `${linePath} L 586 218 L 14 218 Z`;

      return {
        ...w,
        linePath,
        areaPath,
        highestPt,
      };
    });
  }, [waves, tSec]);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_20%,rgba(245,183,38,0.1)_0%,rgba(9,7,5,0.98)_65%,#050402_100%)] border border-[#f5b726]/35 p-3.5 sm:p-5 space-y-3 shadow-[inset_0_0_36px_rgba(0,0,0,0.85)]">
      <svg
        viewBox="0 0 600 230"
        className="w-full h-56 sm:h-64"
        role="img"
        aria-label="Three-colour smooth glowing cryptocurrency wave chart"
      >
        <defs>
          {(['green', 'red', 'gold'] as CandleTapColor[]).map((col) => {
            const meta = getColorMeta(col);
            return (
              <linearGradient key={col} id={`mwArea-${col}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={meta.fill} stopOpacity="0.34" />
                <stop offset="65%" stopColor={meta.fill} stopOpacity="0.08" />
                <stop offset="100%" stopColor={meta.fill} stopOpacity="0" />
              </linearGradient>
            );
          })}
        </defs>

        {/* Precision Market Grid Lines & Scale Labels */}
        {[
          { y: 36, label: '90%' },
          { y: 80, label: '70%' },
          { y: 124, label: '50%' },
          { y: 168, label: '30%' },
        ].map((row) => (
          <g key={row.y}>
            <line
              x1="14"
              y1={row.y}
              x2="554"
              y2={row.y}
              stroke="rgba(245,183,38,0.11)"
              strokeDasharray="4 5"
            />
            <text
              x="560"
              y={row.y + 3.5}
              fill="#78716c"
              fontSize="10"
              fontFamily="monospace"
            >
              {row.label}
            </text>
          </g>
        ))}

        {/* Vertical Market Time Guides */}
        {[128, 242, 356, 470].map((vx) => (
          <line
            key={vx}
            x1={vx}
            y1="20"
            x2={vx}
            y2="216"
            stroke="rgba(255,255,255,0.04)"
            strokeDasharray="3 6"
          />
        ))}

        {/* Fluid Translucent Gradients & Glowing Curve Strokes */}
        {waveShapes.map((w) => {
          const meta = getColorMeta(w.color);
          const isPicked = selectedChoice === w.color.toUpperCase();
          return (
            <g key={w.color}>
              <path d={w.areaPath} fill={`url(#mwArea-${w.color})`} />
              {/* Outer soft luminance aura */}
              <path
                d={w.linePath}
                fill="none"
                stroke={meta.glow}
                strokeWidth={isPicked ? '9' : '6.5'}
                strokeLinecap="round"
                opacity="0.45"
              />
              {/* Crisp core wave curve */}
              <path
                d={w.linePath}
                fill="none"
                stroke={meta.stroke}
                strokeWidth={isPicked ? '4.2' : '3.2'}
                strokeLinecap="round"
              />
              {/* Luminous Crest Beacon at Wave Peak */}
              <circle
                cx={w.highestPt.x}
                cy={w.highestPt.y}
                r="6.5"
                fill={meta.fill}
                opacity="0.32"
              />
              <circle
                cx={w.highestPt.x}
                cy={w.highestPt.y}
                r="3.2"
                fill="#ffffff"
                stroke={meta.stroke}
                strokeWidth="1.8"
              />
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold px-1">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-emerald-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#22c55e]" />
            GREEN WAVE
            {typeof revealSummary?.peaks?.green === 'number' && (
              <span className="font-mono-tabular text-stone-300">({revealSummary.peaks.green}%)</span>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 text-red-400">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400 shadow-[0_0_8px_#ef4444]" />
            RED WAVE
            {typeof revealSummary?.peaks?.red === 'number' && (
              <span className="font-mono-tabular text-stone-300">({revealSummary.peaks.red}%)</span>
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#fde68a]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f5b726] shadow-[0_0_8px_#f5b726]" />
            GOLD WAVE
            {typeof revealSummary?.peaks?.gold === 'number' && (
              <span className="font-mono-tabular text-stone-300">({revealSummary.peaks.gold}%)</span>
            )}
          </span>
        </div>
        <span className="text-stone-400 font-normal">
          Pick whichever glowing wave reaches highest
        </span>
      </div>
    </div>
  );
};
