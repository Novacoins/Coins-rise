import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useCoinsRise } from '../context/CoinsRiseContext';
import {
  BRAIN_CHALLENGE_BASE_CRT,
  BRAIN_CHALLENGE_MAX_CRT,
  BRAIN_CHALLENGE_PER_CORRECT_CRT,
  BRAIN_CHALLENGE_QUESTION_COUNT,
  DailyBrainChallengeTodayResponse,
  DailyBrainResultSummary,
  getMsUntilNextAfricaLagosMidnight,
} from '../shared/constants';
import { playCandleWinFanfare, playRewardChime } from '../lib/sound';

type ChallengePhase = 'ready' | 'active' | 'submitting' | 'results';

interface AnswerRecord {
  questionId: string;
  selectedIndex: number;
}

function formatCountdownHms(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const DailyBrainChallengePage: React.FC = () => {
  const {
    user,
    apiFetch,
    syncUserFromServer,
    notify,
    navigate,
    iamSetupRequired,
    lagosTodayKey,
    brainChallengeCache,
    setBrainChallengeCache,
    connectionError,
  } = useCoinsRise();

  const matchingCache =
    brainChallengeCache &&
    user?.uid &&
    brainChallengeCache.uid === user.uid &&
    brainChallengeCache.dateKey === lagosTodayKey
      ? brainChallengeCache
      : null;

  const [loading, setLoading] = useState(!matchingCache);
  const [errorMsg, setErrorMsg] = useState('');
  const [setupRequired, setSetupRequired] = useState(false);
  const [challengeData, setChallengeData] = useState<DailyBrainChallengeTodayResponse | null>(
    matchingCache?.data || null
  );

  const [phase, setPhase] = useState<ChallengePhase>(
    matchingCache?.data?.completedToday && matchingCache?.data?.todayResult ? 'results' : 'ready'
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [timeLeft, setTimeLeft] = useState(25);
  const [gradedResult, setGradedResult] = useState<DailyBrainResultSummary | null>(
    matchingCache?.data?.completedToday && matchingCache?.data?.todayResult
      ? matchingCache.data.todayResult
      : null
  );
  const [resetCountdownMs, setResetCountdownMs] = useState(
    () => matchingCache?.data?.nextResetMs || getMsUntilNextAfricaLagosMidnight()
  );

  const advanceLockRef = useRef(false);
  const activeFetchAbortRef = useRef<AbortController | null>(null);
  const hasHydratedRef = useRef(Boolean(matchingCache));

  const applyChallengePayload = useCallback(
    (res: DailyBrainChallengeTodayResponse, resetQuizState: boolean) => {
      setChallengeData(res);
      setBrainChallengeCache(res);
      setResetCountdownMs(res.nextResetMs || getMsUntilNextAfricaLagosMidnight());
      if (res.completedToday && res.todayResult) {
        setGradedResult(res.todayResult);
        setPhase('results');
      } else if (resetQuizState) {
        setGradedResult(null);
        setPhase('ready');
        setCurrentIdx(0);
        setSelectedOption(null);
        setAnswers([]);
      }
      hasHydratedRef.current = true;
    },
    [setBrainChallengeCache]
  );

  const loadTodayChallenge = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (activeFetchAbortRef.current) {
        activeFetchAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeFetchAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 15_000);

      const isSilent = Boolean(opts?.silent && hasHydratedRef.current);
      if (!isSilent) {
        setLoading(true);
      }
      setErrorMsg('');
      setSetupRequired(false);
      try {
        const res = await apiFetch<DailyBrainChallengeTodayResponse>('/api/brain-challenge/today', {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        applyChallengePayload(res, !isSilent);
      } catch (err: any) {
        if (activeFetchAbortRef.current !== controller) return;
        if (isSilent) {
          // Keep already-cached valid questions visible on background refresh error
          return;
        }
        setSetupRequired(Boolean(err?.payload?.setupRequired));
        if (err?.code === 'REQUEST_TIMEOUT') {
          setErrorMsg(
            'Loading today’s Daily Brain Challenge timed out. Please check your connection and tap Retry.'
          );
        } else {
          setErrorMsg(
            err?.message ||
              'Unable to load today’s Daily Brain Challenge from the server. Please try again shortly.'
          );
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (activeFetchAbortRef.current === controller) {
          activeFetchAbortRef.current = null;
          setLoading(false);
        }
      }
    },
    [apiFetch, applyChallengePayload]
  );

  useEffect(() => {
    if (iamSetupRequired) {
      setLoading(false);
      return;
    }
    if (!user?.uid && connectionError) {
      setErrorMsg(connectionError);
      setLoading(false);
      return;
    }
    if (matchingCache && Date.now() - matchingCache.fetchedAt < 2 * 60 * 1000) {
      setLoading(false);
      return;
    }
    loadTodayChallenge({ silent: Boolean(matchingCache) });
    return () => {
      if (activeFetchAbortRef.current) {
        activeFetchAbortRef.current.abort();
      }
    };
    // Intentionally run once per mount/session change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iamSetupRequired, user?.uid, connectionError]);

  // Live 1s countdown to next Africa/Lagos midnight
  useEffect(() => {
    const timer = window.setInterval(() => {
      setResetCountdownMs(getMsUntilNextAfricaLagosMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const questions = challengeData?.questions || [];
  const activeQuestion = questions[currentIdx] || null;

  const submitAnswersToServer = useCallback(
    async (finalAnswers: AnswerRecord[]) => {
      if (!challengeData) return;
      setPhase('submitting');
      try {
        const res = await apiFetch<any>('/api/brain-challenge/submit', {
          method: 'POST',
          body: JSON.stringify({
            dateKey: challengeData.dateKey,
            answers: finalAnswers,
          }),
        });
        if (res?.user) {
          syncUserFromServer(res.user);
        }
        const summary: DailyBrainResultSummary = {
          dateKey: res.dateKey,
          title: res.title,
          theme: res.theme,
          score: res.score,
          totalQuestions: res.totalQuestions,
          accuracyPct: res.accuracyPct,
          awardedCrt: res.awardedCrt,
          completedAt: res.completedAt,
          apiSource: res.apiSource,
          gradedAnswers: res.gradedAnswers || [],
        };
        setGradedResult(summary);
        setPhase('results');
        const optimisticCompleted: DailyBrainChallengeTodayResponse = {
          ...challengeData,
          completedToday: true,
          questions: [],
          todayResult: summary,
          stats: {
            ...challengeData.stats,
            currentStreak: Number(res.currentStreak ?? challengeData.stats.currentStreak),
            totalCompleted: Math.max(
              challengeData.stats.totalCompleted + 1,
              Number(res.user?.dailyBrainTotalCompleted || 0)
            ),
            bestScore: Math.max(challengeData.stats.bestScore, Number(res.score || 0)),
            totalCrtEarned: Math.max(
              challengeData.stats.totalCrtEarned + Number(res.awardedCrt || 0),
              Number(res.user?.dailyBrainTotalCrt || 0)
            ),
          },
        };
        setChallengeData(optimisticCompleted);
        setBrainChallengeCache(optimisticCompleted);
        if (res.score >= 4) {
          playCandleWinFanfare(user?.soundEnabled ?? true);
        } else {
          playRewardChime(user?.soundEnabled ?? true);
        }
        notify(
          'success',
          `Daily Brain Challenge completed! ${res.score}/${res.totalQuestions} correct · +${res.awardedCrt} CRT credited.`
        );
        // Refresh full history & stats quietly
        apiFetch<DailyBrainChallengeTodayResponse>('/api/brain-challenge/today')
          .then((fresh) => {
            setChallengeData(fresh);
            setBrainChallengeCache(fresh);
          })
          .catch(() => {});
      } catch (err: any) {
        if (err?.code === 'ALREADY_COMPLETED' || err?.code === 'CHALLENGE_DAY_ROLLED_OVER') {
          notify('info', err.message);
          await loadTodayChallenge();
        } else {
          notify('error', err?.message || 'Could not submit your answers. Please retry.');
          setPhase('active');
        }
      } finally {
        advanceLockRef.current = false;
      }
    },
    [
      challengeData,
      apiFetch,
      syncUserFromServer,
      notify,
      user?.soundEnabled,
      loadTodayChallenge,
      setBrainChallengeCache,
    ]
  );

  const commitQuestionChoice = useCallback(
    (chosenIdx: number) => {
      if (phase !== 'active' || !activeQuestion || advanceLockRef.current) return;
      advanceLockRef.current = true;
      setSelectedOption(chosenIdx);

      const nextAnswers: AnswerRecord[] = [
        ...answers.filter((a) => a.questionId !== activeQuestion.id),
        { questionId: activeQuestion.id, selectedIndex: chosenIdx },
      ];
      setAnswers(nextAnswers);

      const isLast = currentIdx >= questions.length - 1;
      window.setTimeout(() => {
        if (isLast) {
          submitAnswersToServer(nextAnswers);
        } else {
          const nextIndex = currentIdx + 1;
          setCurrentIdx(nextIndex);
          setSelectedOption(null);
          setTimeLeft(questions[nextIndex]?.timeLimitSeconds || 25);
          advanceLockRef.current = false;
        }
      }, 550);
    },
    [phase, activeQuestion, answers, currentIdx, questions, submitAnswersToServer]
  );

  // Per-question countdown timer during active challenge
  useEffect(() => {
    if (phase !== 'active' || !activeQuestion || selectedOption !== null) return;
    if (timeLeft <= 0) {
      commitQuestionChoice(-1);
      return;
    }
    const timer = window.setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, activeQuestion, selectedOption, timeLeft, commitQuestionChoice]);

  const startChallenge = () => {
    if (!questions.length) return;
    advanceLockRef.current = false;
    setCurrentIdx(0);
    setSelectedOption(null);
    setAnswers([]);
    setTimeLeft(questions[0]?.timeLimitSeconds || 25);
    setPhase('active');
  };

  const streakCount =
    user?.dailyBrainStreak || challengeData?.stats?.currentStreak || 0;
  const totalCompleted =
    user?.dailyBrainTotalCompleted || challengeData?.stats?.totalCompleted || 0;
  const totalBrainCrt =
    user?.dailyBrainTotalCrt ?? challengeData?.stats?.totalCrtEarned ?? 0;
  const bestScore = challengeData?.stats?.bestScore ?? (gradedResult?.score || 0);

  const timerPct = useMemo(() => {
    const limit = activeQuestion?.timeLimitSeconds || 25;
    return Math.max(0, Math.min(100, (timeLeft / Math.max(1, limit)) * 100));
  }, [timeLeft, activeQuestion?.timeLimitSeconds]);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#161108] via-[#0e0b06] to-[#08120c] border border-[#f5b726]/50 p-4 sm:p-5 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/55 border border-stone-700/80 hover:border-[#f5b726]/60 text-xs font-semibold text-stone-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#f5b726]" />
            Back to Home
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {challengeData?.dateKey && (
              <span className="px-2.5 py-1 rounded-lg bg-black/60 border border-[#f5b726]/35 text-[11px] font-mono-tabular text-[#fde68a]">
                {challengeData.dateKey} · Lagos
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-[11px] font-semibold text-emerald-300">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              {streakCount} Day Streak
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#f5b726]/15 border border-[#f5b726]/65 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(245,183,38,0.2)]">
              <Brain className="w-6 h-6 text-[#f5b726]" />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#f5b726]">
                Daily Brain Challenge
              </h1>
              <p className="text-xs text-stone-300 mt-0.5 leading-relaxed">
                {challengeData?.title || 'Daily Crypto, Finance & Market Intelligence Quiz'}
                {challengeData?.theme ? ` — ${challengeData.theme}` : ''}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/55 border border-stone-800 px-3 py-2 text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-stone-400">
              Reward Pool Today
            </div>
            <div className="font-mono-tabular text-sm font-extrabold text-[#fde68a]">
              +{challengeData?.baseRewardCrt ?? BRAIN_CHALLENGE_BASE_CRT} to +{challengeData?.maxRewardCrt ?? BRAIN_CHALLENGE_MAX_CRT} CRT
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/35 p-8 text-center space-y-3">
          <Brain className="w-9 h-9 text-[#f5b726] mx-auto animate-pulse" />
          <div className="text-sm font-semibold text-white">
            Loading Today’s Verified Daily Brain Challenge…
          </div>
          <p className="text-xs text-stone-400">
            Fetching today’s server-validated questions and your challenge streak.
          </p>
        </div>
      )}

      {/* Honest API Error / Setup State */}
      {!loading && errorMsg && (
        <div className="rounded-2xl bg-[#161008] border border-amber-500/45 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f5b726]">
            <Lock className="w-4 h-4 shrink-0" />
            {setupRequired ? 'Server API Configuration Required' : 'Challenge Temporarily Unavailable'}
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">{errorMsg}</p>
          <button
            type="button"
            onClick={() => loadTodayChallenge()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f5b726] text-black font-bold text-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry Loading Challenge
          </button>
        </div>
      )}

      {/* Ready Screen */}
      {!loading && !errorMsg && phase === 'ready' && challengeData && (
        <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl bg-black/50 border border-stone-800 p-3">
              <div className="text-stone-400 text-[11px]">Challenge Format</div>
              <div className="text-white font-bold mt-0.5">
                {challengeData.questionCount || BRAIN_CHALLENGE_QUESTION_COUNT} Multiple-Choice
              </div>
              <div className="text-[11px] text-stone-400 mt-0.5">Fresh daily edition</div>
            </div>
            <div className="rounded-xl bg-black/50 border border-stone-800 p-3">
              <div className="text-stone-400 text-[11px]">Countdown Timer</div>
              <div className="text-[#fde68a] font-bold mt-0.5">
                {questions[0]?.timeLimitSeconds || 25} Seconds / Question
              </div>
              <div className="text-[11px] text-stone-400 mt-0.5">Auto-locks on timeout</div>
            </div>
            <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/35 p-3">
              <div className="text-emerald-300 text-[11px]">CRT Scoring Formula</div>
              <div className="text-white font-bold mt-0.5 font-mono-tabular">
                +{challengeData.baseRewardCrt} + ({challengeData.perCorrectCrt} × Score)
              </div>
              <div className="text-[11px] text-emerald-200/80 mt-0.5">
                Up to +{challengeData.maxRewardCrt} CRT + 5% ref bonus
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-black/45 border border-stone-800 p-3.5 text-xs text-stone-300 space-y-1">
            <div className="font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#f5b726]" />
              Rules &amp; Fair Play
            </div>
            <p className="leading-relaxed">
              Answer all {challengeData.questionCount} questions before the timer expires on each card. Correct answers are graded securely on the Coins Rise server and credited directly to your auditable CRT balance once per Africa/Lagos day.
            </p>
          </div>

          <button
            type="button"
            onClick={startChallenge}
            className="w-full min-h-[50px] rounded-xl bg-gradient-to-r from-[#f5b726] to-[#fde68a] text-black font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer shadow-[0_6px_22px_rgba(245,183,38,0.28)]"
          >
            <Play className="w-4 h-4 fill-black" />
            Start Today’s Brain Challenge
          </button>
        </div>
      )}

      {/* Active Quiz Arena */}
      {!loading && !errorMsg && phase === 'active' && activeQuestion && (
        <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/55 p-4 sm:p-5 space-y-4">
          {/* Top Progress + Timer Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#fde68a] font-mono-tabular">
                  Question {currentIdx + 1} / {questions.length}
                </span>
                <span className="px-2 py-0.5 rounded bg-black/60 border border-stone-700 text-[10px] uppercase tracking-wider text-stone-300">
                  {activeQuestion.topic}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                    activeQuestion.difficulty === 'hard'
                      ? 'bg-red-950/60 border border-red-500/40 text-red-300'
                      : activeQuestion.difficulty === 'medium'
                      ? 'bg-amber-950/60 border border-[#f5b726]/40 text-[#fde68a]'
                      : 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  {activeQuestion.difficulty}
                </span>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 font-mono-tabular font-extrabold px-2.5 py-1 rounded-lg border ${
                  timeLeft <= 6
                    ? 'bg-red-950/70 border-red-500/60 text-red-300 animate-pulse'
                    : 'bg-black/60 border-[#f5b726]/45 text-[#fde68a]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {timeLeft}s
              </div>
            </div>

            {/* Question Step Indicators */}
            <div className="grid grid-cols-5 gap-1.5">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`h-1.5 rounded-full transition-colors ${
                    idx < currentIdx
                      ? 'bg-emerald-400'
                      : idx === currentIdx
                      ? 'bg-[#f5b726]'
                      : 'bg-stone-800'
                  }`}
                />
              ))}
            </div>

            {/* Live Countdown Bar */}
            <div className="h-1.5 w-full rounded-full bg-stone-900 overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${
                  timeLeft <= 6 ? 'bg-red-500' : 'bg-gradient-to-r from-[#f5b726] to-emerald-400'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>

          {/* Question Prompt */}
          <div className="rounded-xl bg-black/50 border border-stone-800 p-4">
            <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
              {activeQuestion.prompt}
            </h2>
          </div>

          {/* 4 Multiple-Choice Options */}
          <div className="grid grid-cols-1 gap-2.5">
            {activeQuestion.options.map((option, optIdx) => {
              const letter = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);
              const isChosen = selectedOption === optIdx;
              const isLocked = selectedOption !== null;
              return (
                <button
                  key={`${activeQuestion.id}_${optIdx}`}
                  type="button"
                  disabled={isLocked}
                  onClick={() => commitQuestionChoice(optIdx)}
                  className={`w-full text-left rounded-xl border px-4 py-3.5 flex items-center gap-3 transition-all cursor-pointer disabled:cursor-default ${
                    isChosen
                      ? 'bg-[#f5b726]/20 border-[#f5b726] text-[#fde68a] shadow-[0_0_18px_rgba(245,183,38,0.22)]'
                      : isLocked
                      ? 'bg-black/30 border-stone-800/70 text-stone-500 opacity-65'
                      : 'bg-black/55 border-stone-700/80 hover:border-[#f5b726]/70 hover:bg-[#1a1409] text-stone-100'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono-tabular text-xs font-extrabold shrink-0 border ${
                      isChosen
                        ? 'bg-[#f5b726] border-[#fde68a] text-black'
                        : 'bg-black/70 border-stone-700 text-[#f5b726]'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="text-xs sm:text-sm font-medium leading-snug">{option}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Submitting State */}
      {!loading && phase === 'submitting' && (
        <div className="rounded-2xl bg-[#110e08] border border-[#f5b726]/45 p-8 text-center space-y-3">
          <Sparkles className="w-9 h-9 text-[#f5b726] mx-auto animate-spin" />
          <div className="text-sm font-bold text-white">
            Grading Your Answers &amp; Crediting CRT…
          </div>
          <p className="text-xs text-stone-400">
            Recording your score on the Coins Rise server ledger.
          </p>
        </div>
      )}

      {/* Results & Answer Review */}
      {!loading && !errorMsg && phase === 'results' && gradedResult && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#171208] via-[#0e0c07] to-[#0a160f] border border-[#f5b726]/55 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6 text-[#f5b726]" />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider font-bold text-emerald-300">
                    Completed for {gradedResult.dateKey}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Score: {gradedResult.score} / {gradedResult.totalQuestions} Correct ({gradedResult.accuracyPct}%)
                  </h2>
                </div>
              </div>

              <div className="rounded-xl bg-[#f5b726]/15 border border-[#f5b726]/65 px-4 py-2.5 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[#fde68a]">Reward Earned</div>
                <div className="font-mono-tabular text-lg font-extrabold text-[#f5b726]">
                  +{gradedResult.awardedCrt} CRT
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-black/55 border border-stone-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-stone-300 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#f5b726]" />
                Come back tomorrow for a fresh challenge! Next reset:
              </span>
              <span className="font-mono-tabular font-bold text-[#fde68a]">
                {formatCountdownHms(resetCountdownMs)}
              </span>
            </div>

            {/* Verified Answer Breakdown */}
            {Array.isArray(gradedResult.gradedAnswers) && gradedResult.gradedAnswers.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[#f5b726]">
                  Verified Question &amp; Explanation Breakdown
                </div>
                {gradedResult.gradedAnswers.map((item, idx) => {
                  const chosenText =
                    item.selectedIndex >= 0 && item.options[item.selectedIndex]
                      ? item.options[item.selectedIndex]
                      : 'Timed Out / No Answer';
                  const correctText = item.options[item.correctIndex] || '';
                  return (
                    <div
                      key={item.questionId || idx}
                      className={`rounded-xl border p-3.5 space-y-1.5 text-xs ${
                        item.isCorrect
                          ? 'bg-emerald-950/25 border-emerald-500/40'
                          : 'bg-red-950/20 border-red-500/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-white leading-snug">
                          {idx + 1}. {item.prompt}
                        </div>
                        {item.isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        )}
                      </div>
                      <div className="text-[11px] flex flex-wrap gap-x-3 gap-y-1">
                        <span className={item.isCorrect ? 'text-emerald-300' : 'text-red-300'}>
                          Your Answer: <strong>{chosenText}</strong>
                        </span>
                        {!item.isCorrect && (
                          <span className="text-emerald-300">
                            Correct Answer: <strong>{correctText}</strong>
                          </span>
                        )}
                      </div>
                      {item.explanation && (
                        <p className="text-[11px] text-stone-300 leading-relaxed">{item.explanation}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => navigate('daily-reward')}
                className="px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-bold text-xs cursor-pointer"
              >
                Open Daily Reward
              </button>
              <button
                type="button"
                onClick={() => navigate('history')}
                className="px-4 py-2.5 rounded-xl border border-[#f5b726]/45 text-[#fde68a] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                View CRT Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Challenge Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#0e0c08] border border-stone-800 p-3">
          <div className="text-[11px] text-stone-400">Challenges Completed</div>
          <div className="font-mono-tabular text-lg font-extrabold text-white mt-0.5">
            {totalCompleted}
          </div>
        </div>
        <div className="rounded-xl bg-[#0e0c08] border border-stone-800 p-3">
          <div className="text-[11px] text-stone-400">Best Score</div>
          <div className="font-mono-tabular text-lg font-extrabold text-[#fde68a] mt-0.5">
            {bestScore} / {BRAIN_CHALLENGE_QUESTION_COUNT}
          </div>
        </div>
        <div className="rounded-xl bg-[#0e0c08] border border-stone-800 p-3">
          <div className="text-[11px] text-stone-400">Current Streak</div>
          <div className="font-mono-tabular text-lg font-extrabold text-emerald-400 mt-0.5">
            {streakCount} {streakCount === 1 ? 'Day' : 'Days'}
          </div>
        </div>
        <div className="rounded-xl bg-[#0e0c08] border border-stone-800 p-3">
          <div className="text-[11px] text-stone-400">Total CRT Earned</div>
          <div className="font-mono-tabular text-lg font-extrabold text-[#f5b726] mt-0.5">
            +{totalBrainCrt} CRT
          </div>
        </div>
      </div>

      {/* Challenge History */}
      {challengeData?.history && challengeData.history.length > 0 && (
        <div className="rounded-2xl bg-[#0e0c08] border border-stone-800 p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#f5b726]" />
            Recent Daily Brain Challenge History
          </h3>
          <div className="space-y-2">
            {challengeData.history.map((h) => (
              <div
                key={h.dateKey}
                className="rounded-xl bg-black/45 border border-stone-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{h.title}</div>
                  <div className="text-[11px] text-stone-400">
                    {h.dateKey} · Score {h.score}/{h.totalQuestions} ({h.accuracyPct}%)
                  </div>
                </div>
                <div className="font-mono-tabular font-bold text-[#f5b726] shrink-0">
                  +{h.awardedCrt} CRT
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
