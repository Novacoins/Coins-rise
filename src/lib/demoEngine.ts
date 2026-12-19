import {
  addCrtExact,
  CandleTapColor,
  computeServerAuthoritativeSettlement,
  CURRENT_TOUR_VERSION,
  DAILY_RESET_TIMEZONE,
  DAILY_REWARD_CRT,
  DAILY_TAP_LIMIT,
  getAfricaLagosDateKey,
  getYesterdayAfricaLagosDateKey,
  MARKET_CHALLENGES_CATALOG,
  MarketChallengeDef,
  MarketChallengeId,
  TAP_COOLDOWN_MS,
  TAP_REWARD_CRT,
  TIER_CONFIG,
} from '../shared/constants';

function requireValidMarketChallenge(idOrRoute?: string): MarketChallengeDef {
  const clean = typeof idOrRoute === 'string' ? idOrRoute.trim().toLowerCase() : '';
  const found = MARKET_CHALLENGES_CATALOG.find((c) => c.id === clean || c.route === clean);
  if (!found) {
    throw new Error('Unknown or removed market challenge.');
  }
  return found;
}

const DEMO_PROFILE_KEY = 'coinsrise_demo_profile_v1';
const DEMO_LEDGER_KEY = 'coinsrise_demo_ledger_v1';
const DEMO_CLAIMS_KEY = 'coinsrise_demo_daily_claims_v1';
const DEMO_ROUNDS_KEY = 'coinsrise_demo_challenges_v1';

interface DemoChallengeRoundStored {
  roundId: string;
  challengeId: MarketChallengeId;
  challengeName: string;
  question: string;
  lockedWinner: CandleTapColor;
  status: 'open' | 'won' | 'lost';
  selectedAnswer?: string;
  correctAnswer?: string;
  awardedCrt?: number;
  resolvedAt?: string;
  createdAtMs: number;
  summaryText: string;
  revealMetrics: any;
  payload: any;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function getOrCreateDemoProfile() {
  const nowIso = new Date().toISOString();
  const todayKey = getAfricaLagosDateKey();
  const existing = readJson<any>(DEMO_PROFILE_KEY, null);
  if (existing && existing.uid) {
    return existing;
  }
  const initial = {
    uid: 'demo_local_miner',
    displayName: 'Local Demo Miner',
    isAnonymous: true,
    linkedEmail: '',
    crtBalance: 0,
    tier: 'plus2',
    miningRatePerSec: TIER_CONFIG.plus2.ratePerSec,
    miningStartedAt: nowIso,
    lastSettledAt: nowIso,
    accumulatedMiningEarnings: 0,
    miningStatus: 'active',
    plus5UnlockedAt: '',
    plus5CelebrationShown: false,
    plus10UpgradedAt: '',
    miningActions: 1,
    tapCount: 0,
    dailyTapCount: 0,
    dailyTapDate: todayKey,
    lastTapAt: '',
    dailyStreak: 0,
    lastDailyClaimDate: '',
    distinctVisitDays: 1,
    lastVisitDate: todayKey,
    approvedCommunityMessages: 0,
    dailyImageUploadCount: 0,
    dailyImageUploadDate: todayKey,
    referralCode: 'DEMO2025',
    invitedBy: '',
    referralAttributedAt: '',
    invitedCount: 0,
    successfulReferrals: 0,
    totalReferralEarnings: 0,
    tourCompleted: true,
    tourVersion: CURRENT_TOUR_VERSION,
    soundEnabled: true,
    reducedMotion: false,
    notificationsEnabled: true,
    challengeStats: {},
    createdAt: nowIso,
  };
  writeJson(DEMO_PROFILE_KEY, initial);
  return initial;
}

function appendDemoLedger(entry: Record<string, any>) {
  const prev = readJson<any[]>(DEMO_LEDGER_KEY, []);
  const next = [entry, ...prev].slice(0, 100);
  writeJson(DEMO_LEDGER_KEY, next);
}

function settleDemoProfile(profile: any) {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const settlement = computeServerAuthoritativeSettlement({
    currentTier: profile.tier || 'plus2',
    miningStartedMs: Date.parse(profile.miningStartedAt || nowIso) || nowMs,
    lastSettledMs: Date.parse(profile.lastSettledAt || nowIso) || nowMs,
    plus5UnlockedAtMs: profile.plus5UnlockedAt ? Date.parse(profile.plus5UnlockedAt) : null,
    nowMs,
  });
  if (settlement.accruedCrt <= 0) return profile;
  const nextBalance = addCrtExact(Number(profile.crtBalance || 0), settlement.accruedCrt);
  const updated = {
    ...profile,
    crtBalance: nextBalance,
    tier: settlement.newTier,
    miningRatePerSec: settlement.newRate,
    lastSettledAt: nowIso,
    accumulatedMiningEarnings: addCrtExact(
      Number(profile.accumulatedMiningEarnings || 0),
      settlement.accruedCrt
    ),
  };
  writeJson(DEMO_PROFILE_KEY, updated);
  return updated;
}

function randomColorIndex(len: number): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % len;
  }
  return Math.floor(Math.random() * len);
}

export async function handleDemoApiRequest(path: string, init: RequestInit = {}): Promise<any> {
  const body =
    typeof init.body === 'string' && init.body.trim()
      ? (() => {
          try {
            return JSON.parse(init.body as string);
          } catch {
            return {};
          }
        })()
      : {};

  let profile = getOrCreateDemoProfile();
  const now = new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const todayKey = getAfricaLagosDateKey(now);
  const yesterdayKey = getYesterdayAfricaLagosDateKey(now);

  if (path === '/api/mining/settle') {
    profile = settleDemoProfile(profile);
    return { user: profile, serverTime: nowIso };
  }

  if (path === '/api/user/preferences') {
    profile = { ...profile, ...body };
    writeJson(DEMO_PROFILE_KEY, profile);
    return { user: profile, serverTime: nowIso };
  }

  if (path === '/api/mining/tap') {
    if (profile.lastTapAt) {
      const lastTapMs = Date.parse(profile.lastTapAt) || 0;
      if (nowMs - lastTapMs < TAP_COOLDOWN_MS) {
        const waitMs = TAP_COOLDOWN_MS - (nowMs - lastTapMs);
        const err = new Error(`Pickaxe recharging (${(waitMs / 1000).toFixed(1)}s).`);
        (err as any).code = 'TAP_COOLDOWN';
        (err as any).payload = { waitMs };
        throw err;
      }
    }
    const todayTaps = profile.dailyTapDate === todayKey ? Number(profile.dailyTapCount || 0) : 0;
    if (todayTaps >= DAILY_TAP_LIMIT) {
      const err = new Error(`Daily limit of ${DAILY_TAP_LIMIT} valid taps reached (DEMO MODE).`);
      (err as any).code = 'DAILY_TAP_LIMIT';
      throw err;
    }

    profile = settleDemoProfile(profile);
    const prevBalance = Number(profile.crtBalance || 0);
    const nextBalance = addCrtExact(prevBalance, TAP_REWARD_CRT);
    const nextTapCount = Number(profile.tapCount || 0) + 1;
    const nextDailyTap = todayTaps + 1;

    profile = {
      ...profile,
      crtBalance: nextBalance,
      tapCount: nextTapCount,
      dailyTapCount: nextDailyTap,
      dailyTapDate: todayKey,
      lastTapAt: nowIso,
      miningActions: Number(profile.miningActions || 0) + 1,
    };
    writeJson(DEMO_PROFILE_KEY, profile);
    appendDemoLedger({
      transactionId: `demo_tap_${nowMs}`,
      userId: profile.uid,
      eventType: 'tap_reward',
      amount: TAP_REWARD_CRT,
      timestamp: nowIso,
      sourceId: body.clientRequestId || `demo_${nowMs}`,
      status: 'demo_local',
      description: `Demo Miner Strike #${nextDailyTap} (+5 CRT · Browser Only)`,
      previousBalance: prevBalance,
      newBalance: nextBalance,
      balanceAfter: nextBalance,
    });
    return { user: profile, awardedCrt: TAP_REWARD_CRT, serverTime: nowIso };
  }

  if (path === '/api/daily/claim') {
    const claims = readJson<any[]>(DEMO_CLAIMS_KEY, []);
    if (profile.lastDailyClaimDate === todayKey || claims.some((c) => c.dateKey === todayKey)) {
      const err = new Error(`Daily reward already claimed for today (${DAILY_RESET_TIMEZONE}).`);
      (err as any).code = 'ALREADY_CLAIMED';
      throw err;
    }
    profile = settleDemoProfile(profile);
    const nextStreak = profile.lastDailyClaimDate === yesterdayKey ? (profile.dailyStreak || 0) + 1 : 1;
    const scheduleDay = ((nextStreak - 1) % 7) + 1;
    const rewardAmount = DAILY_REWARD_CRT;
    const prevBalance = Number(profile.crtBalance || 0);
    const nextBalance = addCrtExact(prevBalance, rewardAmount);

    profile = {
      ...profile,
      crtBalance: nextBalance,
      dailyStreak: nextStreak,
      lastDailyClaimDate: todayKey,
    };
    writeJson(DEMO_PROFILE_KEY, profile);

    const claimRecord = {
      id: todayKey,
      userId: profile.uid,
      dateKey: todayKey,
      streakDay: nextStreak,
      scheduleDay,
      rewardAmount,
      timezone: DAILY_RESET_TIMEZONE,
      claimedAt: nowIso,
    };
    writeJson(DEMO_CLAIMS_KEY, [claimRecord, ...claims].slice(0, 30));
    appendDemoLedger({
      transactionId: `demo_daily_${todayKey}`,
      userId: profile.uid,
      eventType: 'daily_reward',
      amount: rewardAmount,
      timestamp: nowIso,
      sourceId: todayKey,
      status: 'demo_local',
      description: `Demo Day ${scheduleDay} Daily Reward (+${rewardAmount} CRT · Browser Only)`,
      previousBalance: prevBalance,
      newBalance: nextBalance,
      balanceAfter: nextBalance,
    });

    return {
      user: profile,
      rewardAmount,
      streakDay: nextStreak,
      scheduleDay,
      dateKey: todayKey,
      serverTime: nowIso,
    };
  }

  if (path === '/api/user/daily-claims') {
    return { claims: readJson<any[]>(DEMO_CLAIMS_KEY, []), serverTime: nowIso };
  }

  if (path.startsWith('/api/user/ledger')) {
    return { entries: readJson<any[]>(DEMO_LEDGER_KEY, []), serverTime: nowIso };
  }

  if (path === '/api/challenges/summary') {
    const stats = profile.challengeStats || {};
    return {
      dateKey: todayKey,
      challenges: MARKET_CHALLENGES_CATALOG.map((def) => {
        const entry = stats[def.id] || {};
        const dailyUsed = entry.dateKey === todayKey ? Number(entry.roundsToday || 0) : 0;
        return {
          challengeId: def.id,
          route: def.route,
          title: def.title,
          rewardCrt: def.rewardCrt,
          dailyUsed,
          dailyLimit: def.dailyLimit,
          remainingToday: Math.max(0, def.dailyLimit - dailyUsed),
          totalWins: Number(entry.wins || 0),
        };
      }),
      serverTime: nowIso,
    };
  }

  const statusMatch = path.match(/^\/api\/challenges\/([^/]+)\/status$/);
  if (statusMatch) {
    const def = requireValidMarketChallenge(statusMatch[1]);
    const stats = profile.challengeStats?.[def.id] || {};
    const dailyUsed = stats.dateKey === todayKey ? Number(stats.roundsToday || 0) : 0;
    const allRounds = readJson<DemoChallengeRoundStored[]>(DEMO_ROUNDS_KEY, []);
    const recentRounds = allRounds
      .filter((r) => r.challengeId === def.id && (r.status === 'won' || r.status === 'lost'))
      .slice(0, 10);
    return {
      challengeId: def.id,
      challengeName: def.title,
      dailyUsed,
      dailyLimit: def.dailyLimit,
      remainingToday: Math.max(0, def.dailyLimit - dailyUsed),
      rewardCrt: def.rewardCrt,
      totalWins: Number(stats.wins || 0),
      recentRounds,
      serverTime: nowIso,
    };
  }

  if (path === '/api/challenges/round') {
    const def = requireValidMarketChallenge(body.challengeId);
    const stats = profile.challengeStats?.[def.id] || {};
    const dailyUsed = stats.dateKey === todayKey ? Number(stats.roundsToday || 0) : 0;
    if (dailyUsed >= def.dailyLimit) {
      throw new Error(`Daily limit (${def.dailyLimit} rounds) reached for ${def.title} in Demo Mode.`);
    }

    const colors: CandleTapColor[] = ['green', 'red', 'gold'];
    const lockedWinner = colors[randomColorIndex(colors.length)];
    const runners = colors.filter((c) => c !== lockedWinner);
    const roundId = `demo_${def.id}_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    let payload: any = {};
    let revealMetrics: any = {};
    let summaryText = '';

    if (def.id === 'three_colour_race') {
      const levels: Record<CandleTapColor, number> = { green: 60, red: 60, gold: 60 };
      levels[lockedWinner] = 85 + randomColorIndex(9);
      levels[runners[0]] = 67 + randomColorIndex(9);
      levels[runners[1]] = 49 + randomColorIndex(11);
      payload = {
        towers: colors.map((color) => ({
          color,
          level: levels[color],
          velocity: Math.round((0.85 + (levels[color] - 50) * 0.06) * 100) / 100,
        })),
      };
      revealMetrics = { levels };
      summaryText = `${lockedWinner.toUpperCase()} led the market columns (${levels[lockedWinner]} pts)`;
    } else {
      const peaks: Record<CandleTapColor, number> = { green: 60, red: 60, gold: 60 };
      peaks[lockedWinner] = 85 + randomColorIndex(9);
      peaks[runners[0]] = 66 + randomColorIndex(9);
      peaks[runners[1]] = 47 + randomColorIndex(11);
      payload = {
        waves: colors.map((color, idx) => ({
          color,
          peakLevel: peaks[color],
          phaseOffset: idx * 1.45,
          frequency: 0.9 + idx * 0.18,
        })),
      };
      revealMetrics = { peaks };
      summaryText = `${lockedWinner.toUpperCase()} wave reached highest crest (${peaks[lockedWinner]}%)`;
    }

    const stored: DemoChallengeRoundStored = {
      roundId,
      challengeId: def.id,
      challengeName: def.title,
      question: def.question,
      lockedWinner,
      status: 'open',
      createdAtMs: nowMs,
      summaryText,
      revealMetrics,
      payload,
    };
    const rounds = readJson<DemoChallengeRoundStored[]>(DEMO_ROUNDS_KEY, []);
    writeJson(DEMO_ROUNDS_KEY, [stored, ...rounds].slice(0, 40));

    return {
      roundId,
      challengeId: def.id,
      challengeName: def.title,
      question: def.question,
      dataMode: 'simulated',
      dataSource: 'Demo Mode (Browser Local)',
      marketUpdatedAt: nowIso,
      rewardCrt: def.rewardCrt,
      dailyUsed,
      dailyLimit: def.dailyLimit,
      remainingToday: Math.max(0, def.dailyLimit - dailyUsed),
      createdAtMs: nowMs,
      payload,
      serverTime: nowIso,
    };
  }

  if (path === '/api/challenges/resolve') {
    const def = requireValidMarketChallenge(body.challengeId);
    const rounds = readJson<DemoChallengeRoundStored[]>(DEMO_ROUNDS_KEY, []);
    const idx = rounds.findIndex((r) => r.roundId === body.roundId);
    if (idx === -1) throw new Error('Challenge round not found.');
    const round = rounds[idx];
    if (round.status !== 'open') {
      throw new Error('This round has already been settled.');
    }

    const sel = String(body.selection || '').toLowerCase();
    if (sel !== 'green' && sel !== 'red' && sel !== 'gold') {
      throw new Error('Selection must be green, red, or gold.');
    }

    const won = sel === round.lockedWinner;
    const awardedCrt = won ? def.rewardCrt : 0;

    profile = settleDemoProfile(profile);
    const prevBalance = Number(profile.crtBalance || 0);
    const nextBalance = won ? addCrtExact(prevBalance, awardedCrt) : prevBalance;

    const statsMap = { ...(profile.challengeStats || {}) };
    const prevEntry = statsMap[def.id] || {};
    const prevToday = prevEntry.dateKey === todayKey ? Number(prevEntry.roundsToday || 0) : 0;
    const nextDailyUsed = prevToday + 1;
    const nextWins = Number(prevEntry.wins || 0) + (won ? 1 : 0);

    statsMap[def.id] = {
      dateKey: todayKey,
      roundsToday: nextDailyUsed,
      wins: nextWins,
      lastPlayedAt: nowIso,
    };
    profile = {
      ...profile,
      crtBalance: nextBalance,
      challengeStats: statsMap,
    };
    writeJson(DEMO_PROFILE_KEY, profile);

    rounds[idx] = {
      ...round,
      status: won ? 'won' : 'lost',
      selectedAnswer: sel.toUpperCase(),
      correctAnswer: round.lockedWinner.toUpperCase(),
      awardedCrt,
      resolvedAt: nowIso,
    };
    writeJson(DEMO_ROUNDS_KEY, rounds);

    if (won) {
      appendDemoLedger({
        transactionId: `demo_ch_${round.roundId}`,
        userId: profile.uid,
        eventType: 'market_challenge_reward',
        challengeId: def.id,
        challengeName: def.title,
        roundId: round.roundId,
        amount: awardedCrt,
        timestamp: nowIso,
        sourceId: round.roundId,
        status: 'demo_local',
        description: `Demo ${def.title} Win (+${awardedCrt} CRT · Browser Only)`,
        previousBalance: prevBalance,
        newBalance: nextBalance,
        balanceAfter: nextBalance,
      });
    }

    return {
      roundId: round.roundId,
      challengeId: def.id,
      challengeName: def.title,
      status: won ? 'won' : 'lost',
      won,
      selectedAnswer: sel.toUpperCase(),
      correctAnswer: round.lockedWinner.toUpperCase(),
      awardedCrt,
      crtBalance: nextBalance,
      dailyUsed: nextDailyUsed,
      dailyLimit: def.dailyLimit,
      remainingToday: Math.max(0, def.dailyLimit - nextDailyUsed),
      totalWins: nextWins,
      revealMetrics: round.revealMetrics,
      summaryText: round.summaryText,
      dataSource: 'Demo Mode (Browser Local)',
      resolvedAt: nowIso,
      serverTime: nowIso,
    };
  }

  throw new Error('This section requires an active live Coins Rise backend connection.');
}
