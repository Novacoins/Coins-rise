export type MiningTier = 'plus2' | 'plus5' | 'plus10';

export type PageRoute =
  | 'home'
  | 'profile'
  | 'history'
  | 'daily-reward'
  | 'candletap'
  | 'market-challenges'
  | 'challenge-market-pulse'
  | 'challenge-candle-momentum'
  | 'challenge-three-colour-race'
  | 'challenge-crypto-surge'
  | 'challenge-market-wave'
  | 'challenge-multi-crypto-race'
  | 'achievement'
  | 'tasks'
  | 'mining-boost'
  | 'referral'
  | 'upgrade'
  | 'redeem'
  | 'wallet'
  | 'crypto-market'
  | 'community'
  | 'community-vote'
  | 'support'
  | 'guides'
  | 'about'
  | 'how-it-works'
  | 'team'
  | 'contact'
  | 'faq'
  | 'privacy-policy'
  | 'terms-of-service'
  | 'risk-disclosure'
  | 'cookie-policy'
  | 'settings'
  | 'admin';

export const TIER_CONFIG: Record<
  MiningTier,
  {
    id: MiningTier;
    label: string;
    ratePerSec: number;
    rateText: string;
    colorHex: string;
    activationText: string;
    symbol: 'circle' | 'triangle' | 'star';
    roleLabel: string;
  }
> = {
  plus2: {
    id: 'plus2',
    label: 'Plus 2',
    ratePerSec: 0.000000002,
    rateText: '0.000000002 / sec',
    colorHex: '#ef4444',
    activationText: 'Starting tier',
    symbol: 'circle',
    roleLabel: 'Beginner',
  },
  plus5: {
    id: 'plus5',
    label: 'Plus 5',
    ratePerSec: 0.000000005,
    rateText: '0.000000005 / sec',
    colorHex: '#22c55e',
    activationText: 'After 37 Days',
    symbol: 'triangle',
    roleLabel: 'After 37 Days',
  },
  plus10: {
    id: 'plus10',
    label: 'Plus 10',
    ratePerSec: 0.00000001,
    rateText: '0.000000010 / sec',
    colorHex: '#f5b726',
    activationText: '$5 Upgrade',
    symbol: 'star',
    roleLabel: 'Upgraded',
  },
};

export const PLUS_5_THRESHOLD_DAYS = 37;
export const PLUS_5_THRESHOLD_MS = PLUS_5_THRESHOLD_DAYS * 24 * 60 * 60 * 1000;
export const TAP_REWARD_CRT = 5;
export const TAP_REWARD_UNITS = 5_000_000_000_000n;
export const TAP_COOLDOWN_MS = 1200;
export const DAILY_TAP_LIMIT = 80;
export const REFERRAL_COMMISSION_RATE = 0.05;
export const MAX_COMMUNITY_IMAGES_PER_DAY = 3;
export const CURRENT_TOUR_VERSION = '2.0';
export const DAILY_RESET_TIMEZONE = 'Africa/Lagos';
export const DEFAULT_PUBLIC_SITE_URL = 'https://coins-rise.web.app';
export const CANDLETAP_REWARD_CRT = 5;
export const CANDLETAP_DAILY_ROUND_LIMIT = 50;
export const CANDLETAP_OBSERVE_MS = 5000;
export const CANDLETAP_SETTLE_WINDOW_MS = 5000;
export const THIRD_PARTY_WIDGET_CONSENT_KEY = 'coinsrise_third_party_widgets_consent_v1';

export type CandleTapColor = 'green' | 'red' | 'gold';
export type CandleTapDirection = CandleTapColor | 'up' | 'down';

export interface CandleTapPairConfig {
  id: 'bitcoin' | 'ethereum' | 'solana' | 'ripple' | 'dogecoin';
  symbol: string;
  pairLabel: string;
  coinbaseProduct: string;
  priceDecimals: number;
}

export const CANDLETAP_PAIRS: CandleTapPairConfig[] = [
  { id: 'bitcoin', symbol: 'BTC', pairLabel: 'BTC / USD', coinbaseProduct: 'BTC-USD', priceDecimals: 2 },
  { id: 'ethereum', symbol: 'ETH', pairLabel: 'ETH / USD', coinbaseProduct: 'ETH-USD', priceDecimals: 2 },
  { id: 'solana', symbol: 'SOL', pairLabel: 'SOL / USD', coinbaseProduct: 'SOL-USD', priceDecimals: 2 },
  { id: 'ripple', symbol: 'XRP', pairLabel: 'XRP / USD', coinbaseProduct: 'XRP-USD', priceDecimals: 4 },
  { id: 'dogecoin', symbol: 'DOGE', pairLabel: 'DOGE / USD', coinbaseProduct: 'DOGE-USD', priceDecimals: 5 },
];

export interface CandleBar {
  id?: string;
  timeLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  color?: CandleTapColor;
}

export interface CandleTapRoundSummary {
  roundId: string;
  pair?: string;
  status: 'won' | 'lost' | 'tie';
  prediction: CandleTapDirection;
  actualDirection: CandleTapDirection | 'tie';
  winningColor?: CandleTapColor;
  awardedCrt: number;
  entryPrice: number;
  settlementPrice: number;
  resolvedAt: string;
}

export const MARKET_CHALLENGE_REWARD_CRT = 5;

export type MarketChallengeId =
  | 'market_pulse'
  | 'candle_momentum'
  | 'three_colour_race'
  | 'crypto_surge'
  | 'market_wave'
  | 'multi_crypto_race';

export type MarketChallengeRoute =
  | 'challenge-market-pulse'
  | 'challenge-candle-momentum'
  | 'challenge-three-colour-race'
  | 'challenge-crypto-surge'
  | 'challenge-market-wave'
  | 'challenge-multi-crypto-race';

export interface MarketChallengeCryptoConfig {
  id: 'bitcoin' | 'ethereum' | 'solana' | 'ripple' | 'dogecoin' | 'binancecoin' | 'litecoin';
  symbol: 'BTC' | 'ETH' | 'SOL' | 'XRP' | 'DOGE' | 'BNB' | 'LTC';
  name: string;
  pairLabel: string;
  coinbaseProduct: string;
  priceDecimals: number;
}

export const CHALLENGE_CRYPTO_PAIRS: MarketChallengeCryptoConfig[] = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', pairLabel: 'BTC / USD', coinbaseProduct: 'BTC-USD', priceDecimals: 2 },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', pairLabel: 'ETH / USD', coinbaseProduct: 'ETH-USD', priceDecimals: 2 },
  { id: 'solana', symbol: 'SOL', name: 'Solana', pairLabel: 'SOL / USD', coinbaseProduct: 'SOL-USD', priceDecimals: 2 },
  { id: 'ripple', symbol: 'XRP', name: 'XRP', pairLabel: 'XRP / USD', coinbaseProduct: 'XRP-USD', priceDecimals: 4 },
  { id: 'dogecoin', symbol: 'DOGE', name: 'Dogecoin', pairLabel: 'DOGE / USD', coinbaseProduct: 'DOGE-USD', priceDecimals: 5 },
  { id: 'binancecoin', symbol: 'BNB', name: 'BNB', pairLabel: 'BNB / USD', coinbaseProduct: 'BNB-USD', priceDecimals: 2 },
  { id: 'litecoin', symbol: 'LTC', name: 'Litecoin', pairLabel: 'LTC / USD', coinbaseProduct: 'LTC-USD', priceDecimals: 2 },
];

export interface MarketChallengeDef {
  id: MarketChallengeId;
  route: MarketChallengeRoute;
  title: string;
  shortTitle: string;
  shortDesc: string;
  question: string;
  rewardCrt: number;
  dailyLimit: number;
  dataMode: 'simulated' | 'live';
  dataNotice: string;
  accentHex: string;
  howToPlay: string[];
}

export const MARKET_CHALLENGES_CATALOG: MarketChallengeDef[] = [
  {
    id: 'market_pulse',
    route: 'challenge-market-pulse',
    title: 'Market Pulse Challenge',
    shortTitle: 'Market Pulse',
    shortDesc: 'Spot the colour holding the highest active candlestick on the live terminal.',
    question: 'WHICH COLOUR HAS THE HIGHEST ACTIVE CANDLE?',
    rewardCrt: MARKET_CHALLENGE_REWARD_CRT,
    dailyLimit: 30,
    dataMode: 'simulated',
    dataNotice: 'Simulated Visual Market Challenge (Entertainment)',
    accentHex: '#22c55e',
    howToPlay: [
      'Watch the solid Green, Red, and Gold candlesticks move across the terminal.',
      'Locate which colour reaches the highest peak among the active glowing candles.',
      'Tap GREEN, RED, or GOLD for instant verification and +5 CRT on a correct read.',
    ],
  },
  {
    id: 'candle_momentum',
    route: 'challenge-candle-momentum',
    title: 'Candle Momentum Challenge',
    shortTitle: 'Candle Momentum',
    shortDesc: 'Measure strongest upward body gain — not just the tallest wick.',
    question: 'WHICH CANDLE HAS THE STRONGEST UPWARD MOMENTUM?',
    rewardCrt: MARKET_CHALLENGE_REWARD_CRT,
    dailyLimit: 30,
    dataMode: 'simulated',
    dataNotice: 'Simulated Visual Market Challenge (Entertainment)',
    accentHex: '#f5b726',
    howToPlay: [
      'Upward momentum measures percentage body rise: (Close − Open) ÷ Open × 100.',
      'Ignore thin top wicks alone — look for the colour group surging upward fastest.',
      'Tap GREEN, RED, or GOLD to compare the server-verified momentum readout.',
    ],
  },
  {
    id: 'three_colour_race',
    route: 'challenge-three-colour-race',
    title: 'Three-Colour Market Race',
    shortTitle: 'Three-Colour Race',
    shortDesc: 'Track three vertical glowing market towers competing for first place.',
    question: 'WHICH COLOUR IS LEADING THE MARKET?',
    rewardCrt: MARKET_CHALLENGE_REWARD_CRT,
    dailyLimit: 30,
    dataMode: 'simulated',
    dataNotice: 'Simulated Visual Market Challenge (Entertainment)',
    accentHex: '#ef4444',
    howToPlay: [
      'Observe the three animated Green, Red, and Gold glowing market strength towers.',
      'Spot which colour tower holds the top position above the finish benchmark.',
      'Tap GREEN, RED, or GOLD to settle the round immediately.',
    ],
  },
  {
    id: 'crypto_surge',
    route: 'challenge-crypto-surge',
    title: 'Crypto Price Surge Challenge',
    shortTitle: 'Crypto Price Surge',
    shortDesc: 'Compare live real-time coin trends and pick the top gainer.',
    question: 'WHICH CRYPTO IS SURGING THE MOST?',
    rewardCrt: MARKET_CHALLENGE_REWARD_CRT,
    dailyLimit: 30,
    dataMode: 'live',
    dataNotice: 'Live Real Market Data (CoinGecko + Coinbase)',
    accentHex: '#38bdf8',
    howToPlay: [
      'Switch between live cryptocurrency tabs (BTC, ETH, SOL, XRP, DOGE, BNB, LTC).',
      'Inspect each coin’s real USD spot price and live trend chart over the active window.',
      'Tap the cryptocurrency surging with the strongest upward percentage movement.',
    ],
  },
  {
    id: 'market_wave',
    route: 'challenge-market-wave',
    title: 'Market Wave Challenge',
    shortTitle: 'Market Wave',
    shortDesc: 'Read fluid multi-layer Green, Red, and Gold financial waves.',
    question: 'WHICH MARKET WAVE IS AT THE HIGHEST POINT?',
    rewardCrt: MARKET_CHALLENGE_REWARD_CRT,
    dailyLimit: 30,
    dataMode: 'simulated',
    dataNotice: 'Simulated Visual Market Challenge (Entertainment)',
    accentHex: '#a855f7',
    howToPlay: [
      'Follow the three glowing Green, Red, and Gold liquidity waves gliding across the grid.',
      'Identify which colour wave reaches the highest crest on the vertical scale.',
      'Tap GREEN, RED, or GOLD for instant settlement and +5 CRT on a match.',
    ],
  },
  {
    id: 'multi_crypto_race',
    route: 'challenge-multi-crypto-race',
    title: 'Multi-Crypto Market Race',
    shortTitle: 'Multi-Crypto Race',
    shortDesc: 'Scan live sparklines across six major cryptocurrencies in real time.',
    question: 'WHICH CRYPTOCURRENCY HAS THE STRONGEST PRICE MOVEMENT?',
    rewardCrt: MARKET_CHALLENGE_REWARD_CRT,
    dailyLimit: 30,
    dataMode: 'live',
    dataNotice: 'Live Real Market Data (CoinGecko + Coinbase)',
    accentHex: '#10b981',
    howToPlay: [
      'Review real USD prices, directional arrows, and sparkline curves across all six market cards.',
      'Strongest price movement means the highest upward percentage gain in the active observation window.',
      'Select the leading cryptocurrency card to lock in your pick.',
    ],
  },
];

export function getMarketChallengeDef(idOrRoute?: string): MarketChallengeDef {
  return (
    MARKET_CHALLENGES_CATALOG.find((c) => c.id === idOrRoute || c.route === idOrRoute) ||
    MARKET_CHALLENGES_CATALOG[0]
  );
}

export interface MarketChallengeRoundSummary {
  roundId: string;
  challengeId: MarketChallengeId;
  challengeName: string;
  status: 'won' | 'lost';
  selectedAnswer: string;
  correctAnswer: string;
  awardedCrt: number;
  resolvedAt: string;
  summaryText?: string;
}

export function isPrivatePreviewHost(urlOrHost: string): boolean {
  const lower = String(urlOrHost || '').toLowerCase();
  return (
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('0.0.0.0')
  );
}

export function resolvePublicReferralBaseUrl(
  currentOrigin?: string,
  configuredPublicUrl?: string
): { baseUrl: string; isUsingFallbackPublicDomain: boolean; isPreviewOrigin: boolean } {
  const originClean = (currentOrigin || '').trim().replace(/\/+$/, '');
  const configClean = (configuredPublicUrl || '').trim().replace(/\/+$/, '');
  const isPreview = isPrivatePreviewHost(originClean);

  if (configClean && /^https?:\/\//i.test(configClean) && !isPrivatePreviewHost(configClean)) {
    return {
      baseUrl: configClean,
      isUsingFallbackPublicDomain: false,
      isPreviewOrigin: isPreview,
    };
  }

  if (originClean && /^https?:\/\//i.test(originClean) && !isPreview) {
    return {
      baseUrl: originClean,
      isUsingFallbackPublicDomain: false,
      isPreviewOrigin: false,
    };
  }

  return {
    baseUrl: DEFAULT_PUBLIC_SITE_URL,
    isUsingFallbackPublicDomain: true,
    isPreviewOrigin: isPreview,
  };
}

export function getConfiguredApiBaseUrl(): string {
  try {
    const raw =
      typeof import.meta !== 'undefined' && (import.meta as any).env
        ? String((import.meta as any).env.VITE_API_BASE_URL || '')
        : '';
    return raw.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  } catch {
    return '';
  }
}

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getConfiguredApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export interface MiningProgressionInfo {
  currentTier: MiningTier;
  startedAt: string;
  plus5ThresholdDays: number;
  plus5ThresholdAt: string;
  plus5Unlocked: boolean;
  plus5UnlockedAt: string;
  plus10Unlocked: boolean;
  plus10UpgradedAt: string;
}

export function buildMiningProgression(params: {
  tier: MiningTier;
  miningStartedAt: string;
  plus5UnlockedAt?: string;
  plus10UpgradedAt?: string;
}): MiningProgressionInfo {
  const startedMs = Date.parse(params.miningStartedAt || '') || Date.now();
  const thresholdIso = new Date(startedMs + PLUS_5_THRESHOLD_MS).toISOString();
  const plus5Unlocked = params.tier === 'plus5' || params.tier === 'plus10' || Boolean(params.plus5UnlockedAt);
  const plus10Unlocked = params.tier === 'plus10' || Boolean(params.plus10UpgradedAt);
  return {
    currentTier: params.tier,
    startedAt: params.miningStartedAt,
    plus5ThresholdDays: PLUS_5_THRESHOLD_DAYS,
    plus5ThresholdAt: thresholdIso,
    plus5Unlocked,
    plus5UnlockedAt: params.plus5UnlockedAt || '',
    plus10Unlocked,
    plus10UpgradedAt: params.plus10UpgradedAt || '',
  };
}

// Integer-scaled arithmetic at 10^-12 CRT resolution (1 CRT = 1,000,000,000,000 units)
export const CRT_UNIT_SCALE = 1_000_000_000_000n;
export const CRT_UNIT_SCALE_NUM = 1_000_000_000_000;

export const TIER_UNITS_PER_SEC: Record<MiningTier, bigint> = {
  plus2: 2_000n,  // 0.000000002 CRT/s
  plus5: 5_000n,  // 0.000000005 CRT/s
  plus10: 10_000n, // 0.000000010 CRT/s
};

function expandDecimalString(raw: string): string {
  const s = raw.trim();
  const match = /^([+-])?(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!match) return '0';
  const sign = match[1] === '-' ? '-' : '';
  const intDigits = match[2] || '0';
  const fracDigits = match[3] || '';
  const exp = match[4] ? parseInt(match[4], 10) : 0;
  let digits = intDigits + fracDigits;
  const decimalPos = intDigits.length + exp;

  if (decimalPos <= 0) {
    return `${sign}0.${'0'.repeat(-decimalPos)}${digits}`;
  }
  if (decimalPos >= digits.length) {
    return `${sign}${digits}${'0'.repeat(decimalPos - digits.length)}`;
  }
  return `${sign}${digits.slice(0, decimalPos)}.${digits.slice(decimalPos)}`;
}

export function toScaledUnits(crt: number | string): bigint {
  if (typeof crt === 'string') {
    const clean = crt.trim();
    if (!clean) return 0n;
    const expanded = expandDecimalString(clean);
    const neg = expanded.startsWith('-');
    const unsigned = neg ? expanded.slice(1) : expanded;
    const [intPart = '0', fracPart = ''] = unsigned.split('.');
    const paddedFrac = fracPart.padEnd(12, '0').slice(0, 12);
    return (neg ? -1n : 1n) * (BigInt(intPart || '0') * CRT_UNIT_SCALE + BigInt(paddedFrac || '0'));
  }
  if (!Number.isFinite(crt) || crt === 0) return 0n;
  const sign = crt < 0 ? -1n : 1n;
  const absStr = Math.abs(crt).toFixed(12);
  const [intPart = '0', fracPart = ''] = absStr.split('.');
  const paddedFrac = fracPart.padEnd(12, '0').slice(0, 12);
  return sign * (BigInt(intPart || '0') * CRT_UNIT_SCALE + BigInt(paddedFrac || '0'));
}

export function fromScaledUnits(units: bigint): number {
  return Number(units) / CRT_UNIT_SCALE_NUM;
}

export function formatScaledUnits(units: bigint, decimals = 9): string {
  const safeDecimals = Math.max(0, Math.min(12, Math.floor(decimals)));
  const neg = units < 0n;
  const absUnits = neg ? -units : units;
  const intPart = absUnits / CRT_UNIT_SCALE;
  if (safeDecimals === 0) {
    return `${neg ? '-' : ''}${intPart.toString()}`;
  }
  const rem = absUnits % CRT_UNIT_SCALE;
  const scaleDown = 10n ** BigInt(12 - safeDecimals);
  const shownFrac = (rem / scaleDown).toString().padStart(safeDecimals, '0');
  return `${neg ? '-' : ''}${intPart.toString()}.${shownFrac}`;
}

export function addCrtExact(a: number | string, b: number | string): number {
  return fromScaledUnits(toScaledUnits(a) + toScaledUnits(b));
}

export function addCrtFormatted(a: number | string, b: number | string, decimals = 9): string {
  return formatScaledUnits(toScaledUnits(a) + toScaledUnits(b), decimals);
}

export function percentOfCrtExact(crt: number | string, basisPoints: number): number {
  const units = toScaledUnits(crt);
  const res = (units * BigInt(basisPoints)) / 10_000n;
  return fromScaledUnits(res);
}

/**
 * Authoritative Africa/Lagos calendar date key ('YYYY-MM-DD').
 * Africa/Lagos is fixed UTC+1 year-round (no DST).
 */
export function getAfricaLagosDateKey(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: DAILY_RESET_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return new Date(date.getTime() + 3600_000).toISOString().slice(0, 10);
  }
}

export function getYesterdayAfricaLagosDateKey(date = new Date()): string {
  return getAfricaLagosDateKey(new Date(date.getTime() - 24 * 60 * 60 * 1000));
}

export function getMsUntilNextAfricaLagosMidnight(date = new Date()): number {
  const lagosWall = new Date(date.getTime() + 3600_000);
  const nextLagosMidnightUtcMs =
    Date.UTC(
      lagosWall.getUTCFullYear(),
      lagosWall.getUTCMonth(),
      lagosWall.getUTCDate() + 1,
      0,
      0,
      0
    ) - 3600_000;
  return Math.max(0, nextLagosMidnightUtcMs - date.getTime());
}

/**
 * Deterministic server-authoritative mining accrual & automatic 37-day Plus 2 -> Plus 5 calculation.
 * Uses integer-scaled BigInt arithmetic (10^-12 CRT units) to eliminate floating-point errors.
 * Splits elapsed time cleanly at the exact 37-day boundary and preserves all accrued CRT across tier changes.
 */
export function computeServerAuthoritativeSettlement(params: {
  currentTier?: MiningTier | string;
  miningStartedMs: number;
  lastSettledMs: number;
  plus5UnlockedAtMs?: number | null;
  nowMs: number;
}) {
  const currentTier: MiningTier =
    params.currentTier === 'plus10' || params.currentTier === 'plus5'
      ? params.currentTier
      : 'plus2';
  const miningStartedMs = Number.isFinite(params.miningStartedMs)
    ? Math.floor(params.miningStartedMs)
    : Math.floor(params.nowMs);
  const lastSettledMs = Math.max(
    miningStartedMs,
    Number.isFinite(params.lastSettledMs) ? Math.floor(params.lastSettledMs) : miningStartedMs
  );
  const nowMs = Math.floor(params.nowMs);
  const thresholdMs = miningStartedMs + PLUS_5_THRESHOLD_MS;

  if (nowMs <= lastSettledMs) {
    return {
      accruedUnits: 0n,
      accruedCrt: 0,
      newTier: currentTier,
      newRate: TIER_CONFIG[currentTier].ratePerSec,
      unlockedPlus5Now: false,
      plus5UnlockedAtMs: params.plus5UnlockedAtMs ?? null,
    };
  }

  if (currentTier === 'plus10') {
    const elapsedMs = BigInt(nowMs - lastSettledMs);
    const accruedUnits = (elapsedMs * TIER_UNITS_PER_SEC.plus10) / 1000n;
    return {
      accruedUnits,
      accruedCrt: fromScaledUnits(accruedUnits),
      newTier: 'plus10' as MiningTier,
      newRate: TIER_CONFIG.plus10.ratePerSec,
      unlockedPlus5Now: false,
      plus5UnlockedAtMs: params.plus5UnlockedAtMs ?? null,
    };
  }

  if (nowMs < thresholdMs) {
    const elapsedMs = BigInt(nowMs - lastSettledMs);
    const accruedUnits = (elapsedMs * TIER_UNITS_PER_SEC.plus2) / 1000n;
    return {
      accruedUnits,
      accruedCrt: fromScaledUnits(accruedUnits),
      newTier: 'plus2' as MiningTier,
      newRate: TIER_CONFIG.plus2.ratePerSec,
      unlockedPlus5Now: false,
      plus5UnlockedAtMs: null,
    };
  }

  if (lastSettledMs < thresholdMs) {
    const seg1Ms = BigInt(thresholdMs - lastSettledMs);
    const seg2Ms = BigInt(nowMs - thresholdMs);
    const accruedUnits =
      (seg1Ms * TIER_UNITS_PER_SEC.plus2) / 1000n +
      (seg2Ms * TIER_UNITS_PER_SEC.plus5) / 1000n;
    return {
      accruedUnits,
      accruedCrt: fromScaledUnits(accruedUnits),
      newTier: 'plus5' as MiningTier,
      newRate: TIER_CONFIG.plus5.ratePerSec,
      unlockedPlus5Now: currentTier === 'plus2',
      plus5UnlockedAtMs: thresholdMs,
    };
  }

  const elapsedMs = BigInt(nowMs - lastSettledMs);
  const accruedUnits = (elapsedMs * TIER_UNITS_PER_SEC.plus5) / 1000n;
  return {
    accruedUnits,
    accruedCrt: fromScaledUnits(accruedUnits),
    newTier: 'plus5' as MiningTier,
    newRate: TIER_CONFIG.plus5.ratePerSec,
    unlockedPlus5Now: false,
    plus5UnlockedAtMs: params.plus5UnlockedAtMs ?? thresholdMs,
  };
}

// Progressive 7-Day Daily Reward schedule (resets at Africa/Lagos midnight)
export const DAILY_REWARD_CRT = 200;

export const DAILY_REWARD_SCHEDULE = [
  { day: 1, label: 'Day 1', amountCrt: 200, subtitle: 'Gold Vein Awakening' },
  { day: 2, label: 'Day 2', amountCrt: 250, subtitle: 'ASIC Rig Surge' },
  { day: 3, label: 'Day 3', amountCrt: 300, subtitle: 'Bullion Reserve' },
  { day: 4, label: 'Day 4', amountCrt: 400, subtitle: 'Blockchain Node' },
  { day: 5, label: 'Day 5', amountCrt: 450, subtitle: 'Market Momentum' },
  { day: 6, label: 'Day 6', amountCrt: 500, subtitle: 'Deep Cavern Strike' },
  { day: 7, label: 'Day 7', amountCrt: 600, subtitle: 'Treasury Vault Bonus' },
];

export function getDailyRewardForDay(dayNumber: number): number {
  const safeDay = Number.isFinite(dayNumber) ? Math.max(1, Math.floor(dayNumber)) : 1;
  const idx = (safeDay - 1) % DAILY_REWARD_SCHEDULE.length;
  return DAILY_REWARD_SCHEDULE[idx]?.amountCrt ?? DAILY_REWARD_CRT;
}

// Exact 12 decorative candlesticks with pure single-tier colours:
// Strictly 4 RED (Plus 2 / +2), 4 GREEN (Plus 5 / +5), 4 GOLD (Plus 10 / +10)
export interface DecorativeCandle {
  index: number;
  tier: MiningTier;
  label: '+2' | '+5' | '+10';
  wickTopPct: number;
  bodyBottomPct: number;
  bodyHeightPct: number;
  wickBottomPct: number;
}

export const DECORATIVE_12_CANDLES: DecorativeCandle[] = [
  { index: 1, tier: 'plus2', label: '+2', wickBottomPct: 8, bodyBottomPct: 14, bodyHeightPct: 20, wickTopPct: 42 },
  { index: 2, tier: 'plus5', label: '+5', wickBottomPct: 16, bodyBottomPct: 22, bodyHeightPct: 26, wickTopPct: 55 },
  { index: 3, tier: 'plus2', label: '+2', wickBottomPct: 12, bodyBottomPct: 18, bodyHeightPct: 22, wickTopPct: 48 },
  { index: 4, tier: 'plus10', label: '+10', wickBottomPct: 24, bodyBottomPct: 30, bodyHeightPct: 34, wickTopPct: 72 },
  { index: 5, tier: 'plus5', label: '+5', wickBottomPct: 19, bodyBottomPct: 25, bodyHeightPct: 28, wickTopPct: 61 },
  { index: 6, tier: 'plus2', label: '+2', wickBottomPct: 15, bodyBottomPct: 21, bodyHeightPct: 24, wickTopPct: 53 },
  { index: 7, tier: 'plus10', label: '+10', wickBottomPct: 28, bodyBottomPct: 35, bodyHeightPct: 36, wickTopPct: 79 },
  { index: 8, tier: 'plus5', label: '+5', wickBottomPct: 22, bodyBottomPct: 29, bodyHeightPct: 30, wickTopPct: 67 },
  { index: 9, tier: 'plus2', label: '+2', wickBottomPct: 18, bodyBottomPct: 24, bodyHeightPct: 25, wickTopPct: 57 },
  { index: 10, tier: 'plus10', label: '+10', wickBottomPct: 32, bodyBottomPct: 39, bodyHeightPct: 38, wickTopPct: 85 },
  { index: 11, tier: 'plus5', label: '+5', wickBottomPct: 27, bodyBottomPct: 34, bodyHeightPct: 32, wickTopPct: 74 },
  { index: 12, tier: 'plus10', label: '+10', wickBottomPct: 36, bodyBottomPct: 43, bodyHeightPct: 42, wickTopPct: 93 },
];

// Approved CRT-to-USD illustrative estimation policy table
export interface CrtConversionBracket {
  id: string;
  usd: number;
  usdLabel: string;
  crtThreshold: number;
  crtLabel: string;
}

export const CRT_TO_USD_RANGES: CrtConversionBracket[] = [
  { id: 'usd_1000', usd: 1000, usdLabel: '$1,000', crtThreshold: 2000000, crtLabel: '2,000,000' },
  { id: 'usd_600', usd: 600, usdLabel: '$600', crtThreshold: 1000000, crtLabel: '1,000,000' },
  { id: 'usd_500', usd: 500, usdLabel: '$500', crtThreshold: 800000, crtLabel: '800,000' },
  { id: 'usd_400', usd: 400, usdLabel: '$400', crtThreshold: 600000, crtLabel: '600,000' },
  { id: 'usd_300', usd: 300, usdLabel: '$300', crtThreshold: 400000, crtLabel: '400,000' },
  { id: 'usd_200', usd: 200, usdLabel: '$200', crtThreshold: 300000, crtLabel: '300,000' },
  { id: 'usd_100', usd: 100, usdLabel: '$100', crtThreshold: 200000, crtLabel: '200,000' },
];

export function computeIllustrativeUsdEstimate(crtBalance: number): {
  usd: number;
  formattedUsd: string;
  matchedBracketId: string | null;
} {
  const bal = Math.max(0, Number.isFinite(crtBalance) ? crtBalance : 0);
  let usd = 0;
  if (bal < 200000) {
    usd = (bal / 200000) * 100;
  } else if (bal < 300000) {
    usd = 100 + ((bal - 200000) / 100000) * 100;
  } else if (bal < 400000) {
    usd = 200 + ((bal - 300000) / 100000) * 100;
  } else if (bal < 600000) {
    usd = 300 + ((bal - 400000) / 200000) * 100;
  } else if (bal < 800000) {
    usd = 400 + ((bal - 600000) / 200000) * 100;
  } else if (bal < 1000000) {
    usd = 500 + ((bal - 800000) / 200000) * 100;
  } else if (bal < 2000000) {
    usd = 600 + ((bal - 1000000) / 1000000) * 400;
  } else {
    usd = 1000 + ((bal - 2000000) / 2000000) * 1000;
  }

  const matched = CRT_TO_USD_RANGES.find((b) => bal >= b.crtThreshold) || null;
  const formattedUsd = usd.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return {
    usd,
    formattedUsd: `$${formattedUsd}`,
    matchedBracketId: matched ? matched.id : 'below_100',
  };
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  metal: 'bronze' | 'silver' | 'gold' | 'platinum';
  target: number;
  rewardCrt: number;
  metric:
    | 'miningActions'
    | 'tapCount'
    | 'dailyStreak'
    | 'distinctVisitDays'
    | 'successfulReferrals'
    | 'approvedCommunityMessages'
    | 'plus10'
    | 'crtBalance';
  nextActionRoute: PageRoute;
  nextActionLabel: string;
}

export const ACHIEVEMENTS_CATALOG: AchievementDefinition[] = [
  {
    id: 'junior_miner',
    name: 'Junior Miner',
    description: 'First valid mining action recorded by backend.',
    metal: 'bronze',
    target: 1,
    rewardCrt: 25,
    metric: 'miningActions',
    nextActionRoute: 'home',
    nextActionLabel: 'Start Mining',
  },
  {
    id: 'journey_miner',
    name: 'Journey Miner',
    description: 'First successful valid mining tap (+5 CRT).',
    metal: 'bronze',
    target: 1,
    rewardCrt: 25,
    metric: 'tapCount',
    nextActionRoute: 'home',
    nextActionLabel: 'Mine Gold Vein',
  },
  {
    id: 'gold_collector',
    name: 'Gold Collector',
    description: 'Complete 500 valid mining taps.',
    metal: 'silver',
    target: 500,
    rewardCrt: 100,
    metric: 'tapCount',
    nextActionRoute: 'home',
    nextActionLabel: 'Mine Gold Vein',
  },
  {
    id: 'master_miner',
    name: 'Master Miner',
    description: 'Complete 1,000 valid mining taps.',
    metal: 'gold',
    target: 1000,
    rewardCrt: 250,
    metric: 'tapCount',
    nextActionRoute: 'home',
    nextActionLabel: 'Mine Gold Vein',
  },
  {
    id: 'daily_visitor',
    name: 'Daily Visitor',
    description: '7 consecutive eligible daily reward claims.',
    metal: 'silver',
    target: 7,
    rewardCrt: 150,
    metric: 'dailyStreak',
    nextActionRoute: 'daily-reward',
    nextActionLabel: 'Open Daily Reward',
  },
  {
    id: 'dedicated_member',
    name: 'Dedicated Member',
    description: 'Visits on 30 distinct eligible days (max 1/day).',
    metal: 'gold',
    target: 30,
    rewardCrt: 300,
    metric: 'distinctVisitDays',
    nextActionRoute: 'home',
    nextActionLabel: 'Check In Daily',
  },
  {
    id: 'referral_star',
    name: 'Referral Star',
    description: '10 successful referrals based on qualifying activity.',
    metal: 'gold',
    target: 10,
    rewardCrt: 200,
    metric: 'successfulReferrals',
    nextActionRoute: 'referral',
    nextActionLabel: 'Invite Friends',
  },
  {
    id: 'community_member',
    name: 'Community Member',
    description: '20 approved community messages (spam/rejected excluded).',
    metal: 'silver',
    target: 20,
    rewardCrt: 100,
    metric: 'approvedCommunityMessages',
    nextActionRoute: 'community',
    nextActionLabel: 'Join Community',
  },
  {
    id: 'mining_champion',
    name: 'Mining Champion',
    description: 'Reach Plus 10 after verified $5 upgrade.',
    metal: 'platinum',
    target: 1,
    rewardCrt: 500,
    metric: 'plus10',
    nextActionRoute: 'upgrade',
    nextActionLabel: 'View Upgrade',
  },
  {
    id: 'crt_millionaire',
    name: 'CRT Millionaire',
    description: 'Reach 2,000,000,000 CRT using authoritative eligible balance.',
    metal: 'platinum',
    target: 2000000000,
    rewardCrt: 1000,
    metric: 'crtBalance',
    nextActionRoute: 'home',
    nextActionLabel: 'Keep Mining',
  },
];

export interface TaskDefinition {
  id: string;
  title: string;
  description: string;
  eligibility: string;
  target: number;
  metric: 'tapCount' | 'dailyStreak' | 'approvedCommunityMessages' | 'successfulReferrals' | 'tourCompleted';
  rewardCrt: number | null;
  route: PageRoute;
}

export const TASKS_CATALOG: TaskDefinition[] = [
  {
    id: 'complete_tour',
    title: 'Complete Platform Walkthrough',
    description: 'Finish or review the Coins Rise first-visit guided tour.',
    eligibility: 'Active Coins Rise session',
    target: 1,
    metric: 'tourCompleted',
    rewardCrt: 10,
    route: 'support',
  },
  {
    id: 'first_10_taps',
    title: 'Strike the Gold Vein 10 Times',
    description: 'Trigger 10 server-validated mining rewards (+5 CRT each).',
    eligibility: 'Cooldown-verified taps only',
    target: 10,
    metric: 'tapCount',
    rewardCrt: 25,
    route: 'home',
  },
  {
    id: 'three_day_streak',
    title: '3-Day Check-In Streak',
    description: 'Claim your progressive Daily Reward for 3 consecutive Africa/Lagos days.',
    eligibility: 'Server-time atomic claims',
    target: 3,
    metric: 'dailyStreak',
    rewardCrt: 50,
    route: 'daily-reward',
  },
  {
    id: 'community_intro',
    title: 'Post 3 Approved Community Messages',
    description: 'Participate constructively in Community Chat.',
    eligibility: 'Only moderation-approved messages count',
    target: 3,
    metric: 'approvedCommunityMessages',
    rewardCrt: 30,
    route: 'community',
  },
  {
    id: 'first_qualified_referral',
    title: 'Refer 1 Qualifying Miner',
    description: 'Invite a friend who completes their first valid tap or daily claim.',
    eligibility: 'No self-referrals or duplicate accounts',
    target: 1,
    metric: 'successfulReferrals',
    rewardCrt: 40,
    route: 'referral',
  },
];

// Exact 10 curated CoinGecko assets: BTC, ETH, BNB, SOL, USDT, TRX, LTC, XRP, DOGE, USDC
export const MARKET_ASSET_IDS = [
  'bitcoin',
  'ethereum',
  'binancecoin',
  'solana',
  'tether',
  'tron',
  'litecoin',
  'ripple',
  'dogecoin',
  'usd-coin',
] as const;

export const TRADINGVIEW_SYMBOLS = [
  { label: 'BTC / USD', symbol: 'BINANCE:BTCUSDT', id: 'bitcoin' },
  { label: 'ETH / USD', symbol: 'BINANCE:ETHUSDT', id: 'ethereum' },
  { label: 'BNB / USD', symbol: 'BINANCE:BNBUSDT', id: 'binancecoin' },
  { label: 'SOL / USD', symbol: 'BINANCE:SOLUSDT', id: 'solana' },
  { label: 'USDT / USD', symbol: 'CRYPTO:USDTUSD', id: 'tether' },
  { label: 'TRX / USD', symbol: 'BINANCE:TRXUSDT', id: 'tron' },
  { label: 'LTC / USD', symbol: 'BINANCE:LTCUSDT', id: 'litecoin' },
  { label: 'XRP / USD', symbol: 'BINANCE:XRPUSDT', id: 'ripple' },
  { label: 'DOGE / USD', symbol: 'BINANCE:DOGEUSDT', id: 'dogecoin' },
  { label: 'USDC / USD', symbol: 'CRYPTO:USDCUSD', id: 'usd-coin' },
];

export interface LeftMenuItem {
  id: PageRoute;
  label: string;
}

// Complete 27-item navigation menu (all core destinations + CandleTap Market Challenge + Settings; NO Logout!)
export const LEFT_MENU_ITEMS: LeftMenuItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'profile', label: 'My Profile' },
  { id: 'history', label: 'History' },
  { id: 'daily-reward', label: 'Daily Reward' },
  { id: 'candletap', label: 'CandleTap Market Challenge' },
  { id: 'market-challenges', label: 'Market Challenges' },
  { id: 'achievement', label: 'Achievements' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'mining-boost', label: 'Mining Boost' },
  { id: 'referral', label: 'Referral' },
  { id: 'upgrade', label: 'Upgrade' },
  { id: 'redeem', label: 'Redeem' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'crypto-market', label: 'Crypto Market' },
  { id: 'community', label: 'Community' },
  { id: 'community-vote', label: 'Community Vote' },
  { id: 'support', label: 'Help and Support' },
  { id: 'guides', label: 'Guides' },
  { id: 'about', label: 'About Coins Rise' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'team', label: 'Our Team' },
  { id: 'contact', label: 'Contact' },
  { id: 'faq', label: 'FAQ' },
  { id: 'privacy-policy', label: 'Privacy Policy' },
  { id: 'terms-of-service', label: 'Terms of Service' },
  { id: 'risk-disclosure', label: 'Risk Disclosure' },
  { id: 'cookie-policy', label: 'Cookie Policy' },
  { id: 'settings', label: 'Settings' },
];

// Exact 5 fixed bottom nav items in exact order
export const BOTTOM_NAV_ITEMS: LeftMenuItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'daily-reward', label: 'Daily Reward' },
  { id: 'referral', label: 'Referral' },
  { id: 'redeem', label: 'Redeem' },
  { id: 'profile', label: 'Profile' },
];

export function formatCrt(value: number | string, decimals = 9): string {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return decimals > 0 ? `0.${'0'.repeat(decimals)}` : '0';
  }
  return formatScaledUnits(toScaledUnits(value), decimals);
}

export function formatCommissionCrt(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0.0000';
  if (value >= 0.01) return formatCrt(value, 4);
  if (value >= 0.000000001) return formatCrt(value, 9);
  return formatCrt(value, 11);
}

// --- Profile Identity, World Countries, 22 Mining/Finance Avatars & Verification Badges ---

export type GenderValue = '' | 'male' | 'female' | 'prefer_not_to_say';

export const GENDER_OPTIONS: Array<{ value: Exclude<GenderValue, ''>; label: string }> = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export type VerificationBadgeTier = '' | 'black' | 'yellow' | 'green' | 'blue';

export const VERIFICATION_BADGE_INFO: Record<
  Exclude<VerificationBadgeTier, ''>,
  { tier: Exclude<VerificationBadgeTier, ''>; label: string; threshold: number; description: string }
> = {
  black: {
    tier: 'black',
    label: 'Obsidian Verified',
    threshold: 7,
    description: 'Awarded automatically at 7 completed achievements',
  },
  yellow: {
    tier: 'yellow',
    label: 'Gold Verified',
    threshold: 8,
    description: 'Awarded automatically at 8 completed achievements',
  },
  green: {
    tier: 'green',
    label: 'Emerald Verified',
    threshold: 9,
    description: 'Awarded automatically at 9 completed achievements',
  },
  blue: {
    tier: 'blue',
    label: 'Apex Blue Verified',
    threshold: 10,
    description: 'Awarded automatically when all 10 achievements are completed',
  },
};

export function getVerificationBadgeForCount(unlockedCount: number): VerificationBadgeTier {
  const count = Number.isFinite(unlockedCount) ? Math.floor(unlockedCount) : 0;
  if (count >= 10) return 'blue';
  if (count === 9) return 'green';
  if (count === 8) return 'yellow';
  if (count === 7) return 'black';
  return '';
}

export interface MiningAvatarDef {
  id: string;
  name: string;
  category: 'Mining' | 'Bullion' | 'Crypto' | 'Vault';
  accentHex: string;
}

export const MINING_AVATARS: MiningAvatarDef[] = [
  { id: 'candlestick_crest', name: 'Candle Crest', category: 'Crypto', accentHex: '#f5b726' },
  { id: 'bullion_bar', name: '24K Bullion Bar', category: 'Bullion', accentHex: '#fde047' },
  { id: 'pickaxe_emblem', name: 'Crossed Pickaxes', category: 'Mining', accentHex: '#fbbf24' },
  { id: 'hardhat_beacon', name: 'Headlamp Helmet', category: 'Mining', accentHex: '#f59e0b' },
  { id: 'diamond_vein', name: 'Ore Crystal', category: 'Mining', accentHex: '#38bdf8' },
  { id: 'vault_door', name: 'Treasury Vault', category: 'Vault', accentHex: '#eab308' },
  { id: 'blockchain_hex', name: 'Chain Node', category: 'Crypto', accentHex: '#22c55e' },
  { id: 'bitcoin_orb', name: 'Sovereign Mint', category: 'Bullion', accentHex: '#f5b726' },
  { id: 'bull_surge', name: 'Market Bull', category: 'Crypto', accentHex: '#22c55e' },
  { id: 'rig_processor', name: 'ASIC Miner Core', category: 'Mining', accentHex: '#38bdf8' },
  { id: 'gold_nugget', name: 'Raw Gold Nugget', category: 'Bullion', accentHex: '#fbbf24' },
  { id: 'prospector_compass', name: 'Survey Compass', category: 'Mining', accentHex: '#d97706' },
  { id: 'shield_treasury', name: 'Obsidian Shield', category: 'Vault', accentHex: '#94a3b8' },
  { id: 'ethereum_prism', name: 'Ledger Prism', category: 'Crypto', accentHex: '#60a5fa' },
  { id: 'mine_lantern', name: 'Cavern Lantern', category: 'Mining', accentHex: '#f59e0b' },
  { id: 'ore_cart', name: 'Gold Ore Cart', category: 'Mining', accentHex: '#ca8a04' },
  { id: 'imperial_crown', name: 'Reserve Crown', category: 'Bullion', accentHex: '#fde68a' },
  { id: 'scale_balance', name: 'Mint Scale', category: 'Vault', accentHex: '#f5b726' },
  { id: 'drill_bit', name: 'Shaft Auger', category: 'Mining', accentHex: '#cbd5e1' },
  { id: 'key_ledger', name: 'Vault Cipher Key', category: 'Vault', accentHex: '#fbbf24' },
  { id: 'golden_eagle', name: 'Reserve Crest', category: 'Bullion', accentHex: '#f5b726' },
  { id: 'stellar_bar', name: 'Platinum Seal', category: 'Vault', accentHex: '#bae6fd' },
];

export const DEFAULT_AVATAR_ID = 'candlestick_crest';

export function isValidAvatarId(avatarId: string): boolean {
  return MINING_AVATARS.some((a) => a.id === avatarId);
}

export const SUPPORT_CATEGORIES = [
  'Account & Profile',
  'Mining & Mining Tiers',
  'CRT Balance & Earnings',
  'Daily Rewards',
  'Referrals & Commissions',
  'Redeem & Payments',
  'Community Chat',
  'Achievements & Badges',
  'Technical Problems',
  'Notifications',
  'Other Questions',
  'General Questions',
  'Automatic CRT Mining',
  'Plus 2, Plus 5, and Plus 10 Tiers',
  'Manual Mining Tap Rewards',
  'Tasks and Promotions',
  'Wallet and Balance History',
  'Crypto Market and Live Charts',
  'Community Vote and Proposals',
  'Security, Scams, or Suspicious Activity',
  'Feedback and Feature Suggestions',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const LEGACY_SUPPORT_CATEGORIES: readonly string[] = [
  'Account Registration and Login',
  'Profile and Account Settings',
  'Mining Balance or Calculation Issues',
  'Upgrades and Payments',
  'Daily Rewards and Streak Issues',
  'Achievements and Verification Badges',
  'Redemptions and Withdrawals',
  'Community Chat and Uploads',
  'Bug Report or Technical Error',
  'Other Issues',
];

export function isValidSupportCategory(category: string): boolean {
  return (
    (SUPPORT_CATEGORIES as readonly string[]).includes(category) ||
    LEGACY_SUPPORT_CATEGORIES.includes(category)
  );
}

export function countryCodeToFlag(code: string): string {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '';
  return String.fromCodePoint(
    127397 + clean.charCodeAt(0),
    127397 + clean.charCodeAt(1)
  );
}

export interface WorldCountry {
  code: string;
  name: string;
  flag: string;
}

const RAW_WORLD_COUNTRIES: Array<[string, string]> = [
  ['AF', 'Afghanistan'], ['AL', 'Albania'], ['DZ', 'Algeria'], ['AD', 'Andorra'],
  ['AO', 'Angola'], ['AG', 'Antigua and Barbuda'], ['AR', 'Argentina'], ['AM', 'Armenia'],
  ['AU', 'Australia'], ['AT', 'Austria'], ['AZ', 'Azerbaijan'], ['BS', 'Bahamas'],
  ['BH', 'Bahrain'], ['BD', 'Bangladesh'], ['BB', 'Barbados'], ['BY', 'Belarus'],
  ['BE', 'Belgium'], ['BZ', 'Belize'], ['BJ', 'Benin'], ['BT', 'Bhutan'],
  ['BO', 'Bolivia'], ['BA', 'Bosnia and Herzegovina'], ['BW', 'Botswana'], ['BR', 'Brazil'],
  ['BN', 'Brunei'], ['BG', 'Bulgaria'], ['BF', 'Burkina Faso'], ['BI', 'Burundi'],
  ['CV', 'Cabo Verde'], ['KH', 'Cambodia'], ['CM', 'Cameroon'], ['CA', 'Canada'],
  ['CF', 'Central African Republic'], ['TD', 'Chad'], ['CL', 'Chile'], ['CN', 'China'],
  ['CO', 'Colombia'], ['KM', 'Comoros'], ['CG', 'Congo'], ['CD', 'Congo (DRC)'],
  ['CR', 'Costa Rica'], ['CI', "Côte d'Ivoire"], ['HR', 'Croatia'], ['CU', 'Cuba'],
  ['CY', 'Cyprus'], ['CZ', 'Czechia'], ['DK', 'Denmark'], ['DJ', 'Djibouti'],
  ['DM', 'Dominica'], ['DO', 'Dominican Republic'], ['EC', 'Ecuador'], ['EG', 'Egypt'],
  ['SV', 'El Salvador'], ['GQ', 'Equatorial Guinea'], ['ER', 'Eritrea'], ['EE', 'Estonia'],
  ['SZ', 'Eswatini'], ['ET', 'Ethiopia'], ['FJ', 'Fiji'], ['FI', 'Finland'],
  ['FR', 'France'], ['GA', 'Gabon'], ['GM', 'Gambia'], ['GE', 'Georgia'],
  ['DE', 'Germany'], ['GH', 'Ghana'], ['GR', 'Greece'], ['GD', 'Grenada'],
  ['GT', 'Guatemala'], ['GN', 'Guinea'], ['GW', 'Guinea-Bissau'], ['GY', 'Guyana'],
  ['HT', 'Haiti'], ['HN', 'Honduras'], ['HK', 'Hong Kong'], ['HU', 'Hungary'],
  ['IS', 'Iceland'], ['IN', 'India'], ['ID', 'Indonesia'], ['IR', 'Iran'],
  ['IQ', 'Iraq'], ['IE', 'Ireland'], ['IL', 'Israel'], ['IT', 'Italy'],
  ['JM', 'Jamaica'], ['JP', 'Japan'], ['JO', 'Jordan'], ['KZ', 'Kazakhstan'],
  ['KE', 'Kenya'], ['KI', 'Kiribati'], ['KP', 'Korea (North)'], ['KR', 'Korea (South)'],
  ['KW', 'Kuwait'], ['KG', 'Kyrgyzstan'], ['LA', 'Laos'], ['LV', 'Latvia'],
  ['LB', 'Lebanon'], ['LS', 'Lesotho'], ['LR', 'Liberia'], ['LY', 'Libya'],
  ['LI', 'Liechtenstein'], ['LT', 'Lithuania'], ['LU', 'Luxembourg'], ['MG', 'Madagascar'],
  ['MW', 'Malawi'], ['MY', 'Malaysia'], ['MV', 'Maldives'], ['ML', 'Mali'],
  ['MT', 'Malta'], ['MH', 'Marshall Islands'], ['MR', 'Mauritania'], ['MU', 'Mauritius'],
  ['MX', 'Mexico'], ['FM', 'Micronesia'], ['MD', 'Moldova'], ['MC', 'Monaco'],
  ['MN', 'Mongolia'], ['ME', 'Montenegro'], ['MA', 'Morocco'], ['MZ', 'Mozambique'],
  ['MM', 'Myanmar'], ['NA', 'Namibia'], ['NR', 'Nauru'], ['NP', 'Nepal'],
  ['NL', 'Netherlands'], ['NZ', 'New Zealand'], ['NI', 'Nicaragua'], ['NE', 'Niger'],
  ['NG', 'Nigeria'], ['MK', 'North Macedonia'], ['NO', 'Norway'], ['OM', 'Oman'],
  ['PK', 'Pakistan'], ['PW', 'Palau'], ['PS', 'Palestine'], ['PA', 'Panama'],
  ['PG', 'Papua New Guinea'], ['PY', 'Paraguay'], ['PE', 'Peru'], ['PH', 'Philippines'],
  ['PL', 'Poland'], ['PT', 'Portugal'], ['QA', 'Qatar'], ['RO', 'Romania'],
  ['RU', 'Russia'], ['RW', 'Rwanda'], ['KN', 'Saint Kitts and Nevis'], ['LC', 'Saint Lucia'],
  ['VC', 'Saint Vincent and the Grenadines'], ['WS', 'Samoa'], ['SM', 'San Marino'],
  ['ST', 'São Tomé and Príncipe'], ['SA', 'Saudi Arabia'], ['SN', 'Senegal'],
  ['RS', 'Serbia'], ['SC', 'Seychelles'], ['SL', 'Sierra Leone'], ['SG', 'Singapore'],
  ['SK', 'Slovakia'], ['SI', 'Slovenia'], ['SB', 'Solomon Islands'], ['SO', 'Somalia'],
  ['ZA', 'South Africa'], ['SS', 'South Sudan'], ['ES', 'Spain'], ['LK', 'Sri Lanka'],
  ['SD', 'Sudan'], ['SR', 'Suriname'], ['SE', 'Sweden'], ['CH', 'Switzerland'],
  ['SY', 'Syria'], ['TW', 'Taiwan'], ['TJ', 'Tajikistan'], ['TZ', 'Tanzania'],
  ['TH', 'Thailand'], ['TL', 'Timor-Leste'], ['TG', 'Togo'], ['TO', 'Tonga'],
  ['TT', 'Trinidad and Tobago'], ['TN', 'Tunisia'], ['TR', 'Turkey'], ['TM', 'Turkmenistan'],
  ['TV', 'Tuvalu'], ['UG', 'Uganda'], ['UA', 'Ukraine'], ['AE', 'United Arab Emirates'],
  ['GB', 'United Kingdom'], ['US', 'United States'], ['UY', 'Uruguay'], ['UZ', 'Uzbekistan'],
  ['VU', 'Vanuatu'], ['VA', 'Vatican City'], ['VE', 'Venezuela'], ['VN', 'Vietnam'],
  ['YE', 'Yemen'], ['ZM', 'Zambia'], ['ZW', 'Zimbabwe'],
];

export const WORLD_COUNTRIES: WorldCountry[] = RAW_WORLD_COUNTRIES.map(([code, name]) => ({
  code,
  name,
  flag: countryCodeToFlag(code),
}));

export function getCountryByCode(code?: string): WorldCountry | null {
  if (!code) return null;
  const clean = code.trim().toUpperCase();
  return WORLD_COUNTRIES.find((c) => c.code === clean) || null;
}

