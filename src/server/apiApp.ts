import crypto from 'crypto';
import express, { Express, Request, Response, NextFunction } from 'express';
import nodemailer from 'nodemailer';
import { initializeApp, getApps, getApp, cert, ServiceAccount } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { GoogleGenAI } from '@google/genai';
import {
  ACHIEVEMENTS_CATALOG,
  addCrtExact,
  BRAIN_CHALLENGE_BASE_CRT,
  BRAIN_CHALLENGE_MAX_CRT,
  BRAIN_CHALLENGE_PER_CORRECT_CRT,
  BRAIN_CHALLENGE_QUESTION_COUNT,
  buildMiningProgression,
  CANDLETAP_DAILY_ROUND_LIMIT,
  CANDLETAP_OBSERVE_MS,
  CANDLETAP_PAIRS,
  CANDLETAP_REWARD_CRT,
  CANDLETAP_SETTLE_WINDOW_MS,
  CandleBar,
  CandleTapColor,
  CandleTapDirection,
  CandleTapPairConfig,
  CHALLENGE_CRYPTO_PAIRS,
  computeIllustrativeUsdEstimate,
  computeServerAuthoritativeSettlement,
  DAILY_RESET_TIMEZONE,
  DAILY_TAP_LIMIT,
  DEFAULT_AVATAR_ID,
  getAfricaLagosDateKey,
  getCountryByCode,
  getDailyRewardForDay,
  getMarketChallengeDef,
  getMsUntilNextAfricaLagosMidnight,
  getVerificationBadgeForCount,
  getYesterdayAfricaLagosDateKey,
  isValidAvatarId,
  isValidSupportCategory,
  MARKET_ASSET_IDS,
  MARKET_CHALLENGE_REWARD_CRT,
  MARKET_CHALLENGES_CATALOG,
  MarketChallengeDef,
  MarketChallengeId,
  MAX_COMMUNITY_IMAGES_PER_DAY,
  MINIMUM_REDEEM_CRT,
  MiningTier,
  percentOfCrtExact,
  RedemptionMethod,
  RedemptionStatus,
  REFERRAL_COMMISSION_RATE,
  resolvePublicReferralBaseUrl,
  TAP_COOLDOWN_MS,
  TAP_REWARD_CRT,
  TASKS_CATALOG,
  TIER_CONFIG,
  VerificationBadgeTier,
} from '../shared/constants';

export const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID?.trim() || 'coins-rise';
export const STORAGE_BUCKET =
  process.env.FIREBASE_STORAGE_BUCKET?.trim() || 'coins-rise.firebasestorage.app';
const MIN_AUTO_MINING_QUALIFY_CRT = 0.000000010; // >= 5 seconds active Plus 2 mining (0.000000002/sec)

let firebaseCredentialMode: 'service-account' | 'adc' | 'error' = 'adc';
let firebaseCredentialNotice = '';

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const decoded = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed && typeof parsed.client_email === 'string' && typeof parsed.private_key === 'string') {
        return {
          projectId: parsed.project_id || FIREBASE_PROJECT_ID,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
      firebaseCredentialNotice =
        'FIREBASE_SERVICE_ACCOUNT_JSON is missing required client_email or private_key fields.';
    } catch {
      firebaseCredentialNotice =
        'FIREBASE_SERVICE_ACCOUNT_JSON could not be parsed as valid JSON or base64 JSON.';
    }
    return null;
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (clientEmail && privateKey) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

function getFirebaseServices() {
  let adminApp;
  if (getApps().length) {
    adminApp = getApp();
  } else {
    const serviceAccount = parseServiceAccountFromEnv();
    if (serviceAccount) {
      firebaseCredentialMode = 'service-account';
      adminApp = initializeApp({
        credential: cert(serviceAccount),
        projectId: serviceAccount.projectId || FIREBASE_PROJECT_ID,
        storageBucket: STORAGE_BUCKET,
      });
    } else {
      firebaseCredentialMode = firebaseCredentialNotice ? 'error' : 'adc';
      adminApp = initializeApp({
        projectId: FIREBASE_PROJECT_ID,
        storageBucket: STORAGE_BUCKET,
      });
    }
  }
  return {
    adminAuth: getAuth(adminApp),
    adminDb: getFirestore(adminApp),
    adminStorage: getStorage(adminApp),
  };
}

interface AuthedRequest extends Request {
  user?: DecodedIdToken;
}

// In-memory rate limit, recent chat spam tracker, & CoinGecko cache (bounded)
const rateBuckets = new Map<string, number[]>();
const idempotencySeen = new Map<string, number>();
const recentChatTexts = new Map<string, { text: string; ts: number }>();
const recentSupportTickets = new Map<string, { fingerprint: string; ts: number }>();

interface CachedMarket {
  fetchedAt: number;
  assets: any[];
}
let marketCache: CachedMarket | null = null;
const coinbaseCandlesCache = new Map<string, { fetchedAt: number; candles: CandleBar[] }>();
const coinbaseSpotCache = new Map<string, { fetchedAt: number; price: number }>();
const coingeckoOhlcCache = new Map<string, { fetchedAt: number; candles: CandleBar[] }>();
const inFlightBrainChallenge = new Map<string, Promise<any>>();
const brainDeckCache = new Map<string, { deck: any; cachedAt: number }>();
const brainModelCooldownUntil = new Map<string, number>();
const BRAIN_MODEL_COOLDOWN_MS = 30 * 60 * 1000;
const BRAIN_MODEL_TIMEOUT_MS = 12_000;
const BRAIN_DECK_CACHE_MAX_ENTRIES = 3;

function cacheBrainDeck(dateKey: string, deck: any) {
  if (!deck || !Array.isArray(deck.questions) || deck.questions.length === 0) return;
  brainDeckCache.delete(dateKey);
  brainDeckCache.set(dateKey, { deck, cachedAt: Date.now() });
  while (brainDeckCache.size > BRAIN_DECK_CACHE_MAX_ENTRIES) {
    const oldestKey = brainDeckCache.keys().next().value;
    if (!oldestKey) break;
    brainDeckCache.delete(oldestKey);
  }
}

function resolveBrainChallengeProvider(): {
  mode: 'external_api' | 'gemini' | 'unconfigured';
  externalUrl: string;
  externalKey: string;
  geminiKey: string;
} {
  const externalKey =
    process.env.DAILY_BRAIN_CHALLENGE_API_KEY?.trim() ||
    process.env.BRAIN_CHALLENGE_API_KEY?.trim() ||
    process.env.TRIVIA_API_KEY?.trim() ||
    process.env.QUIZ_API_KEY?.trim() ||
    '';
  const externalUrl = process.env.DAILY_BRAIN_CHALLENGE_API_URL?.trim() || '';
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';

  if (externalKey && externalUrl) {
    return { mode: 'external_api', externalUrl, externalKey, geminiKey };
  }
  if (geminiKey) {
    return { mode: 'gemini', externalUrl: '', externalKey, geminiKey };
  }
  return { mode: 'unconfigured', externalUrl: '', externalKey: '', geminiKey: '' };
}

function resolveCandleTapPair(coinIdRaw?: unknown): CandleTapPairConfig {
  const clean = typeof coinIdRaw === 'string' ? coinIdRaw.trim().toLowerCase() : '';
  return CANDLETAP_PAIRS.find((p) => p.id === clean) || CANDLETAP_PAIRS[0];
}

function computePollLifecycleStatus(
  pollData: Record<string, any>,
  nowMs: number
): 'upcoming' | 'active' | 'closed' {
  const closesMs = pollData.closesAt ? Date.parse(String(pollData.closesAt)) : null;
  if (
    !pollData.active ||
    pollData.status === 'closed' ||
    (closesMs !== null && Number.isFinite(closesMs) && nowMs > closesMs)
  ) {
    return 'closed';
  }
  const opensMs = pollData.opensAt ? Date.parse(String(pollData.opensAt)) : null;
  if (opensMs !== null && Number.isFinite(opensMs) && nowMs < opensMs) {
    return 'upcoming';
  }
  return 'active';
}

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(key, list);
  return true;
}

function generateReferralCode(uid: string): string {
  const hash = crypto.createHash('sha256').update(uid).digest('hex').toUpperCase();
  return `CR${hash.slice(0, 8)}`;
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function sanitizeDocIdSegment(input: string, maxLen = 80): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen) || 'evt';
}

function toMs(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof (val as any)?.toMillis === 'function') return (val as any).toMillis();
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : Date.now();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function calculateMiningSettlement(userData: FirebaseFirestore.DocumentData, nowMs: number) {
  const miningStartedMs = toMs(userData.miningStartedAt);
  const lastSettledMs = Math.max(miningStartedMs, toMs(userData.lastSettledAt));
  return computeServerAuthoritativeSettlement({
    currentTier: (userData.tier as MiningTier) || 'plus2',
    miningStartedMs,
    lastSettledMs,
    plus5UnlockedAtMs: userData.plus5UnlockedAt ? toMs(userData.plus5UnlockedAt) : null,
    nowMs,
  });
}

function resolveWeb3FormsAccessKey(): string {
  const candidates = [
    'WEB3FORMS_ACCESS_KEY',
    'WEB3FORMS_KEY',
    'WEB3FORMS_API_KEY',
    'WEB3FORM_ACCESS_KEY',
    'WEB3FORM_KEY',
    'WEB3FORM_API_KEY',
    'WEB3_FORMS_ACCESS_KEY',
    'WEB3_FORMS_KEY',
    'VITE_WEB3FORMS_ACCESS_KEY',
    'VITE_WEB3FORMS_KEY',
    'SUPPORT_WEB3FORMS_ACCESS_KEY',
    'SUPPORT_WEB3FORMS_KEY',
    'CONTACT_WEB3FORMS_KEY',
    'WEB3FORMS',
    'ACCESS_KEY',
  ];
  for (const name of candidates) {
    const val = process.env[name]?.trim();
    if (val) return val;
  }
  for (const [key, raw] of Object.entries(process.env)) {
    if (!raw || !raw.trim()) continue;
    if (/WEB3.*FORM|WEB3FORM|W3F.*KEY/i.test(key)) {
      return raw.trim();
    }
  }
  return '';
}

function buildIntegrationStatus() {
  const configuredPublicUrl =
    process.env.PUBLIC_APP_URL?.trim() || process.env.VITE_PUBLIC_SITE_URL?.trim() || '';
  const appUrl = process.env.APP_URL?.trim() || '';
  const resolved = resolvePublicReferralBaseUrl(appUrl, configuredPublicUrl);
  return {
    coingeckoConfigured: true,
    coingeckoApiKeyConfigured: Boolean(process.env.COINGECKO_API_KEY?.trim()),
    dailyBrainChallengeConfigured: resolveBrainChallengeProvider().mode !== 'unconfigured',
    openaiModerationConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    paymentConfigured: Boolean(
      process.env.PAYMENT_PROVIDER_KEY?.trim() && process.env.PAYMENT_WEBHOOK_SECRET?.trim()
    ),
    supportEmailConfigured: Boolean(
      resolveWeb3FormsAccessKey() ||
        (process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) ||
        process.env.RESEND_API_KEY?.trim()
    ),
    redemptionConfigured: false,
    dailyResetTimezone: DAILY_RESET_TIMEZONE,
    publicAppUrl: resolved.baseUrl,
  };
}

function handleFirestoreAdminError(err: unknown, res: Response) {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('7 PERMISSION_DENIED') ||
    msg.includes('Could not load the default credentials') ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('Unable to detect a Project Id')
  ) {
    const isMissingCreds =
      msg.includes('Could not load the default credentials') ||
      msg.includes('Unable to detect a Project Id');
    return res.status(503).json({
      error: 'IAM_SETUP_REQUIRED',
      projectId: FIREBASE_PROJECT_ID,
      message: isMissingCreds
        ? 'Backend Firebase Admin credentials are missing. Add FIREBASE_SERVICE_ACCOUNT_JSON in Render Environment Variables.'
        : 'Server-side Firestore access requires granting the backend service account Firestore permissions on project coins-rise.',
      details: firebaseCredentialNotice || msg,
    });
  }
  console.error('Backend error:', err);
  return res.status(500).json({ error: 'INTERNAL_ERROR', message: msg });
}

interface PreparedReferralCommission {
  inviterUid: string;
  referredUid: string;
  inviterRef: FirebaseFirestore.DocumentReference;
  referralRef: FirebaseFirestore.DocumentReference;
  commissionLedgerRef: FirebaseFirestore.DocumentReference;
  inviterData: FirebaseFirestore.DocumentData;
  referralData: FirebaseFirestore.DocumentData;
  commission: number;
  eligibleAmount: number;
  sourceEventId: string;
  qualifiesReferral: boolean;
  description: string;
}

const BANNED_PATTERNS = [
  /\b(kill\s+yourself|kys|bomb\s+threat|doxx|ssn\s*[:=]|credit\s*card\s*number|i\s+will\s+hurt\s+you)\b/i,
  /\b(send\s+seed\s+phrase|private\s+key\s+required|double\s+your\s+crypto|guaranteed\s+100x|free\s+airdrop\s+claim\s+now|dm\s+for\s+wallet\s+sync|connect\s+wallet\s+to\s+claim)\b/i,
  /\b(official\s+coins\s*rise\s+(admin|support|moderator)|dm\s+me\s+for\s+payout|send\s+fee\s+to\s+unlock\s+withdraw)\b/i,
  /\b(fuck|fucking|shit|bitch|asshole|bastard|cunt|whore|slut|dickhead|motherfucker|nigger|faggot|retard)\b/i,
  /(https?:\/\/\S+){2,}|\b(bit\.ly|tinyurl\.com|t\.me\/\S*airdrop)\b/i,
];

async function moderateContentServer(text: string): Promise<{
  status: 'approved' | 'rejected';
  reason?: string;
  usedOpenAi: boolean;
}> {
  for (const rx of BANNED_PATTERNS) {
    if (rx.test(text)) {
      return {
        status: 'rejected',
        reason: 'Blocked by Coins Rise safety policy (harassment, scam, or harmful content).',
        usedOpenAi: false,
      };
    }
  }

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (!openAiKey) {
    return { status: 'approved', usedOpenAi: false };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch('https://api.openai.com/v1/moderations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({ model: 'omni-moderation-latest', input: text }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!resp.ok) {
      return { status: 'approved', usedOpenAi: false };
    }
    const json = (await resp.json()) as any;
    const flagged = Boolean(json?.results?.[0]?.flagged);
    if (flagged) {
      return {
        status: 'rejected',
        reason: 'Flagged by Coins Rise community safety policy.',
        usedOpenAi: true,
      };
    }
    return { status: 'approved', usedOpenAi: true };
  } catch {
    return { status: 'approved', usedOpenAi: false };
  }
}

function isAllowedCorsOrigin(origin: string): boolean {
  const clean = origin.trim().replace(/\/+$/, '').toLowerCase();
  if (!clean) return false;

  const exactAllowed = new Set<string>([
    'https://coinsrise.online',
    'https://www.coinsrise.online',
    'https://coins-rise-a2d48.web.app',
    'https://coins-rise-a2d48.firebaseapp.com',
    'https://coins-rise.web.app',
    'https://coins-rise.firebaseapp.com',
  ]);

  const envOrigins = [
    process.env.PUBLIC_APP_URL,
    process.env.VITE_PUBLIC_SITE_URL,
    process.env.APP_URL,
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
  ];
  for (const candidate of envOrigins) {
    const norm = String(candidate || '').trim().replace(/\/+$/, '').toLowerCase();
    if (norm && /^https?:\/\//.test(norm)) {
      exactAllowed.add(norm);
    }
  }

  if (exactAllowed.has(clean)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(clean)) return true;
  if (/^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9.-]+\.run\.app$/.test(clean)) return true;
  return false;
}

export function createApiApp(): Express {
  const { adminAuth, adminDb, adminStorage } = getFirebaseServices();
  const OWNER_ADMIN_EMAIL = (process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() || '').toLowerCase();

  const app = express();
  app.set('trust proxy', 1);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqOrigin = req.headers.origin;
    if (typeof reqOrigin === 'string' && reqOrigin.length > 0) {
      if (isAllowedCorsOrigin(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Authorization, Content-Type, X-Requested-With, Idempotency-Key'
        );
        res.setHeader('Access-Control-Max-Age', '86400');
      } else if (req.method === 'OPTIONS') {
        return res.status(403).json({
          error: 'ORIGIN_NOT_ALLOWED',
          message: 'Origin is not permitted by Coins Rise CORS policy.',
        });
      }
    }
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  });

  app.use(express.json({ limit: '512kb' }));

  async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    if (firebaseCredentialNotice && firebaseCredentialMode === 'error') {
      return res.status(503).json({
        error: 'IAM_SETUP_REQUIRED',
        projectId: FIREBASE_PROJECT_ID,
        message: 'Backend Firebase Admin credentials are misconfigured.',
        details: firebaseCredentialNotice,
      });
    }
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing Bearer token.' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Empty auth token.' });
    }
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      req.user = decoded;
      return next();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid Firebase ID token.';
      if (
        msg.includes('Could not load the default credentials') ||
        msg.includes('Unable to detect a Project Id')
      ) {
        return handleFirestoreAdminError(err, res);
      }
      return res.status(401).json({
        error: 'INVALID_TOKEN',
        message: msg,
      });
    }
  }

  async function isUserAdmin(decoded: DecodedIdToken | undefined, uid: string): Promise<boolean> {
    if (!uid) return false;
    if (
      OWNER_ADMIN_EMAIL &&
      decoded?.email_verified &&
      decoded.email?.toLowerCase() === OWNER_ADMIN_EMAIL
    ) {
      try {
        await adminDb.doc(`admins/${uid}`).set(
          { uid, email: decoded.email, grantedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch {
        // Ignore if IAM error handles downstream
      }
      return true;
    }
    const adminSnap = await adminDb.doc(`admins/${uid}`).get();
    return adminSnap.exists;
  }

  async function deleteStorageUrlIfOwned(imageUrl?: string): Promise<void> {
    if (!imageUrl || typeof imageUrl !== 'string') return;
    const marker = '/o/';
    const idx = imageUrl.indexOf(marker);
    if (idx === -1) return;
    try {
      const encodedPath = imageUrl.slice(idx + marker.length).split('?')[0];
      const objectPath = decodeURIComponent(encodedPath);
      if (!objectPath.startsWith('communityUploads/')) return;
      await adminStorage.bucket(STORAGE_BUCKET).file(objectPath).delete({ ignoreNotFound: true });
    } catch {
      // Non-fatal
    }
  }

  async function hydrateMessageAuthors(messages: any[]): Promise<any[]> {
    const uids = Array.from(
      new Set(messages.map((m) => String(m.authorUid || '')).filter(Boolean))
    );
    if (uids.length === 0) return messages;
    try {
      const refs = uids.map((id) => adminDb.doc(`users/${id}`));
      const snaps = await adminDb.getAll(...refs);
      const map = new Map<string, any>();
      snaps.forEach((s) => {
        if (s.exists) map.set(s.id, s.data());
      });
      return messages.map((m) => {
        const profile = map.get(m.authorUid);
        if (!profile) return m;
        const country = getCountryByCode(profile.countryCode);
        return {
          ...m,
          authorName: profile.displayName || m.authorName,
          authorTier: profile.tier || m.authorTier,
          authorAvatarId: profile.avatarId || m.authorAvatarId || DEFAULT_AVATAR_ID,
          authorCountryCode: profile.countryCode || m.authorCountryCode || '',
          authorCountryFlag: country?.flag || m.authorCountryFlag || '',
          authorVerificationBadge:
            typeof profile.verificationBadgeTier === 'string'
              ? profile.verificationBadgeTier
              : m.authorVerificationBadge || '',
        };
      });
    } catch {
      return messages;
    }
  }

  async function evaluateAchievementsTx(
    tx: FirebaseFirestore.Transaction,
    uid: string,
    metrics: {
      miningActions: number;
      tapCount: number;
      dailyStreak: number;
      distinctVisitDays: number;
      successfulReferrals: number;
      approvedCommunityMessages: number;
      tier: MiningTier;
      crtBalance: number;
    },
    existingUnlockedIds: Set<string>,
    nowIso: string
  ): Promise<{ unlockedCount: number; verificationBadgeTier: VerificationBadgeTier }> {
    let unlockedCount = 0;

    for (const ach of ACHIEVEMENTS_CATALOG) {
      let progress = 0;
      switch (ach.metric) {
        case 'miningActions':
          progress = metrics.miningActions;
          break;
        case 'tapCount':
          progress = metrics.tapCount;
          break;
        case 'dailyStreak':
          progress = metrics.dailyStreak;
          break;
        case 'distinctVisitDays':
          progress = metrics.distinctVisitDays;
          break;
        case 'successfulReferrals':
          progress = metrics.successfulReferrals;
          break;
        case 'approvedCommunityMessages':
          progress = metrics.approvedCommunityMessages;
          break;
        case 'plus10':
          progress = metrics.tier === 'plus10' ? 1 : 0;
          break;
        case 'crtBalance':
          progress = metrics.crtBalance;
          break;
      }

      const alreadyUnlocked = existingUnlockedIds.has(ach.id);
      const unlocked = alreadyUnlocked || progress >= ach.target;
      if (unlocked) {
        unlockedCount += 1;
      }

      const achRef = adminDb.doc(`users/${uid}/achievements/${ach.id}`);
      if (unlocked && !alreadyUnlocked) {
        tx.set(
          achRef,
          {
            userId: uid,
            achievementId: ach.id,
            unlocked: true,
            progress: Math.min(progress, ach.target),
            target: ach.target,
            rewardCrt: ach.rewardCrt,
            rewardClaimed: false,
            rewardStatus: 'eligible',
            unlockedAt: nowIso,
          },
          { merge: true }
        );
      } else if (!alreadyUnlocked) {
        tx.set(
          achRef,
          {
            userId: uid,
            achievementId: ach.id,
            unlocked: false,
            progress: Math.min(progress, ach.target),
            target: ach.target,
            rewardCrt: ach.rewardCrt,
            rewardStatus: 'locked',
          },
          { merge: true }
        );
      }
    }

    return {
      unlockedCount,
      verificationBadgeTier: getVerificationBadgeForCount(unlockedCount),
    };
  }

  /**
   * Phase 1 (READ ONLY — MUST run BEFORE any tx.set/tx.update in the transaction):
   * Reads direct inviter (single-level only), referral doc, and deterministic commission ledger doc.
   */
  async function readReferralCommissionStateTx(
    tx: FirebaseFirestore.Transaction,
    params: {
      referredUid: string;
      inviterUid: string;
      eligibleAmount: number;
      sourceEventId: string;
      qualifiesReferral: boolean;
      description: string;
    }
  ): Promise<PreparedReferralCommission | null> {
    const { referredUid, inviterUid, eligibleAmount, sourceEventId, qualifiesReferral, description } = params;
    if (!inviterUid || inviterUid === referredUid || eligibleAmount <= 0) return null;

    const commission = percentOfCrtExact(eligibleAmount, Math.round(REFERRAL_COMMISSION_RATE * 10_000));
    if (commission <= 0 && !qualifiesReferral) return null;

    const safeEvent = sanitizeDocIdSegment(sourceEventId, 72);
    const ledgerId = `ref_${sanitizeDocIdSegment(referredUid, 36)}_${safeEvent}`;
    const inviterRef = adminDb.doc(`users/${inviterUid}`);
    const referralRef = adminDb.doc(`users/${inviterUid}/referrals/${referredUid}`);
    const commissionLedgerRef = adminDb.doc(`users/${inviterUid}/ledger/${ledgerId}`);

    const [inviterSnap, referralSnap, ledgerSnap] = await Promise.all([
      tx.get(inviterRef),
      tx.get(referralRef),
      tx.get(commissionLedgerRef),
    ]);

    if (!inviterSnap.exists || !referralSnap.exists) return null;
    if (ledgerSnap.exists) return null; // Idempotent guard against duplicate commission payouts

    const inviterData = inviterSnap.data()!;
    const referralData = referralSnap.data()!;
    if (referralData.status === 'reversed') return null;
    if (inviterData.invitedBy === referredUid) return null; // Mutual loop guard

    const wasQualified = referralData.status === 'qualified';
    if (!wasQualified && !qualifiesReferral) {
      return null; // Inviter receives 5% commission ONLY after referred user meets qualifying mining requirements
    }

    return {
      inviterUid,
      referredUid,
      inviterRef,
      referralRef,
      commissionLedgerRef,
      inviterData,
      referralData,
      commission,
      eligibleAmount,
      sourceEventId,
      qualifiesReferral,
      description,
    };
  }

  /**
   * Phase 2 (WRITE ONLY — executes AFTER all transaction reads):
   * Credits 5% direct commission ONLY to direct inviter (strictly single-level) and updates referral qualification.
   */
  function writeReferralCommissionTx(
    tx: FirebaseFirestore.Transaction,
    prep: PreparedReferralCommission | null,
    nowIso: string
  ) {
    if (!prep) return;
    const wasQualified = prep.referralData.status === 'qualified';
    const shouldQualifyNow = !wasQualified && prep.qualifiesReferral;
    if (!wasQualified && !shouldQualifyNow) return;
    const nextStatus = 'qualified';

    const inviterPrevBal = Number(prep.inviterData.crtBalance || 0);
    const newInviterBal = addCrtExact(inviterPrevBal, prep.commission);
    const nextEligible = addCrtExact(Number(prep.referralData.eligibleEarnings || 0), prep.eligibleAmount);
    const nextCommission = addCrtExact(Number(prep.referralData.commissionEarned || 0), prep.commission);

    tx.update(prep.referralRef, {
      status: nextStatus,
      eligibleEarnings: nextEligible,
      commissionEarned: nextCommission,
      ...(shouldQualifyNow ? { qualifiedAt: prep.referralData.qualifiedAt || nowIso } : {}),
      updatedAt: nowIso,
    });

    tx.update(prep.inviterRef, {
      crtBalance: newInviterBal,
      ...(shouldQualifyNow ? { successfulReferrals: (prep.inviterData.successfulReferrals || 0) + 1 } : {}),
      totalReferralEarnings: addCrtExact(Number(prep.inviterData.totalReferralEarnings || 0), prep.commission),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (prep.commission > 0) {
      tx.set(prep.commissionLedgerRef, {
        transactionId: prep.commissionLedgerRef.id,
        userId: prep.inviterUid,
        eventType: 'referral_commission',
        amount: prep.commission,
        timestamp: nowIso,
        sourceId: prep.sourceEventId,
        referredUid: prep.referredUid,
        status: 'approved',
        description: prep.description || '5% direct referral commission',
        previousBalance: inviterPrevBal,
        newBalance: newInviterBal,
        balanceAfter: newInviterBal,
      });
    }

    if (shouldQualifyNow) {
      const qualNotifRef = adminDb.doc(
        `users/${prep.inviterUid}/notifications/ref_qual_${sanitizeDocIdSegment(prep.referredUid, 64)}`
      );
      const friendLabel =
        sanitizeText(prep.referralData.referredName, 48) || `Miner ${prep.referredUid.slice(0, 6).toUpperCase()}`;
      tx.set(qualNotifRef, {
        userId: prep.inviterUid,
        title: 'Referral Qualified (+5% Commission Active)',
        body: `${friendLabel} completed qualifying mining activity. You now earn 5% commission on their eligible CRT rewards.`,
        read: false,
        createdAt: nowIso,
      });
    }
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      projectId: FIREBASE_PROJECT_ID,
      integrations: buildIntegrationStatus(),
      serverTime: new Date().toISOString(),
    });
  });

  // 1. Initialize or fetch user session + settle automatic 24/7 mining + optional one-time initial referral attribution
  app.post('/api/session/init', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    const requestedRefCode = sanitizeText(req.body?.referralCode, 24).toUpperCase();
    const rawDeviceId = sanitizeText(req.body?.deviceId, 80);
    const deviceId = /^[a-zA-Z0-9_-]{8,80}$/.test(rawDeviceId) ? rawDeviceId : '';

    try {
      const configRef = adminDb.doc('config/platform');
      const configSnap = await configRef.get();
      if (!configSnap.exists) {
        await configRef.set({
          crtToUsdPolicyEnabled: false,
          crtToUsdLabel: 'Estimated value unavailable',
          dailyResetTimezone: DAILY_RESET_TIMEZONE,
          redemptionEnabled: false,
          updatedAt: nowIso,
        });
      }

      const isAdminCaller = await isUserAdmin(req.user, uid);

      let candidateInviterUid = '';
      if (requestedRefCode && /^[A-Z0-9_-]{4,24}$/.test(requestedRefCode)) {
        const inviterQuery = await adminDb
          .collection('users')
          .where('referralCode', '==', requestedRefCode)
          .limit(1)
          .get();
        if (!inviterQuery.empty && inviterQuery.docs[0].id !== uid) {
          candidateInviterUid = inviterQuery.docs[0].id;
        }
      }

      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(
        achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id)
      );

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);

        if (!userSnap.exists) {
          let linkedInviterUid = '';
          let linkedInviterData: FirebaseFirestore.DocumentData | null = null;
          let linkedInviterRef: FirebaseFirestore.DocumentReference | null = null;

          if (candidateInviterUid && candidateInviterUid !== uid) {
            linkedInviterRef = adminDb.doc(`users/${candidateInviterUid}`);
            const inviterSnap = await tx.get(linkedInviterRef);
            if (inviterSnap.exists && inviterSnap.data()!.invitedBy !== uid) {
              linkedInviterUid = candidateInviterUid;
              linkedInviterData = inviterSnap.data()!;
            }
          }

          const initialDisplayName = req.user!.name || `Miner ${uid.slice(0, 6).toUpperCase()}`;
          const initialUser = {
            uid,
            displayName: initialDisplayName,
            isAnonymous: req.user!.firebase?.sign_in_provider === 'anonymous',
            linkedEmail: req.user!.email || '',
            gender: '',
            countryCode: '',
            avatarId: DEFAULT_AVATAR_ID,
            completedAchievementsCount: 1,
            verificationBadgeTier: '' as VerificationBadgeTier,
            crtBalance: 0,
            tier: 'plus2' as MiningTier,
            miningRatePerSec: TIER_CONFIG.plus2.ratePerSec,
            miningStartedAt: nowIso,
            lastSettledAt: nowIso,
            accumulatedMiningEarnings: 0,
            miningStatus: 'active' as const,
            miningProgression: buildMiningProgression({
              tier: 'plus2',
              miningStartedAt: nowIso,
            }),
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
            referralCode: generateReferralCode(uid),
            invitedBy: linkedInviterUid,
            referralAttributedAt: linkedInviterUid ? nowIso : '',
            invitedCount: 0,
            successfulReferrals: 0,
            totalReferralEarnings: 0,
            tourCompleted: false,
            tourVersion: '1.0',
            soundEnabled: true,
            reducedMotion: false,
            notificationsEnabled: true,
            role: isAdminCaller ? 'admin' : 'user',
            deviceId,
            lastDeviceSeenAt: nowIso,
            createdAt: nowIso,
            updatedAt: FieldValue.serverTimestamp(),
          };
          const achMeta = await evaluateAchievementsTx(
            tx,
            uid,
            {
              miningActions: 1,
              tapCount: 0,
              dailyStreak: 0,
              distinctVisitDays: 1,
              successfulReferrals: 0,
              approvedCommunityMessages: 0,
              tier: 'plus2',
              crtBalance: 0,
            },
            existingUnlockedIds,
            nowIso
          );
          initialUser.completedAchievementsCount = achMeta.unlockedCount;
          initialUser.verificationBadgeTier = achMeta.verificationBadgeTier;
          tx.set(userRef, initialUser);

          if (linkedInviterUid && linkedInviterRef && linkedInviterData) {
            tx.update(linkedInviterRef, {
              invitedCount: (linkedInviterData.invitedCount || 0) + 1,
              updatedAt: FieldValue.serverTimestamp(),
            });
            tx.set(adminDb.doc(`users/${linkedInviterUid}/referrals/${uid}`), {
              inviterUid: linkedInviterUid,
              referredUid: uid,
              referredName: initialDisplayName,
              status: 'pending',
              eligibleEarnings: 0,
              commissionEarned: 0,
              createdAt: nowIso,
            });
          }

          return { ...initialUser, updatedAt: nowIso };
        }

        const data = userSnap.data()!;
        const settlement = calculateMiningSettlement(data, nowMs);

        // Read referral commission state BEFORE any transaction writes
        const preparedRef =
          data.invitedBy && settlement.accruedCrt >= 0.000000001
            ? await readReferralCommissionStateTx(tx, {
                referredUid: uid,
                inviterUid: data.invitedBy,
                eligibleAmount: settlement.accruedCrt,
                sourceEventId: `auto_init_${nowMs}`,
                qualifiesReferral: settlement.accruedCrt >= MIN_AUTO_MINING_QUALIFY_CRT,
                description: `5% commission from referred miner automatic mining`,
              })
            : null;

        const isNewVisitDay = data.lastVisitDate !== todayKey;
        const nextVisitDays = (data.distinctVisitDays || 0) + (isNewVisitDay ? 1 : 0);
        const nextDailyTapCount = data.dailyTapDate === todayKey ? data.dailyTapCount || 0 : 0;
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextAccumulatedMining = addCrtExact(
          Number(data.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        const nextMiningActions = (data.miningActions || 0) + (settlement.accruedCrt > 0 ? 1 : 0);
        const nextPlus5UnlockedAt =
          settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs
            ? new Date(settlement.plus5UnlockedAtMs).toISOString()
            : data.plus5UnlockedAt || '';

        const updates: Record<string, any> = {
          crtBalance: nextBalance,
          tier: settlement.newTier,
          miningRatePerSec: settlement.newRate,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: 'active',
          miningProgression: buildMiningProgression({
            tier: settlement.newTier,
            miningStartedAt: data.miningStartedAt || data.createdAt || nowIso,
            plus5UnlockedAt: nextPlus5UnlockedAt,
            plus10UpgradedAt: data.plus10UpgradedAt || '',
          }),
          distinctVisitDays: nextVisitDays,
          lastVisitDate: todayKey,
          dailyTapCount: nextDailyTapCount,
          dailyTapDate: todayKey,
          miningActions: nextMiningActions,
          isAnonymous: (() => {
            const identities = (req.user!.firebase?.identities || {}) as Record<string, unknown>;
            const signInProv = req.user!.firebase?.sign_in_provider || '';
            const hasLinked =
              Boolean(identities['google.com']) ||
              Boolean(identities['password']) ||
              Boolean(signInProv && signInProv !== 'anonymous');
            if (hasLinked) return false;
            return data.isAnonymous === false ? false : true;
          })(),
          linkedEmail: req.user!.email || data.linkedEmail || '',
          ...(deviceId && !data.deviceId ? { deviceId } : {}),
          lastDeviceSeenAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        };

        if (settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs) {
          updates.plus5UnlockedAt = nextPlus5UnlockedAt;
          const notifRef = adminDb.collection(`users/${uid}/notifications`).doc();
          tx.set(notifRef, {
            userId: uid,
            title: 'Plus 5 Tier Unlocked!',
            body: `37 days completed — your automatic mining rate increased to ${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec.`,
            read: false,
            createdAt: nowIso,
          });
          const tierLedgerRef = adminDb.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
          tx.set(tierLedgerRef, {
            transactionId: tierLedgerRef.id,
            userId: uid,
            eventType: 'tier_change',
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${uid}`,
            status: 'approved',
            description: `Automatic 37-day progression: Plus 2 -> Plus 5 (${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec)`,
            previousBalance: nextBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
        }

        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: nextMiningActions,
            tapCount: data.tapCount || 0,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: nextVisitDays,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: settlement.newTier,
            crtBalance: nextBalance,
          },
          existingUnlockedIds,
          nowIso
        );

        updates.completedAchievementsCount = achMeta.unlockedCount;
        updates.verificationBadgeTier = achMeta.verificationBadgeTier;
        updates.avatarId = data.avatarId || DEFAULT_AVATAR_ID;
        updates.gender = data.gender || '';
        updates.countryCode = data.countryCode || '';
        if (isAdminCaller) updates.role = 'admin';

        tx.update(userRef, updates);

        if (settlement.accruedCrt >= 0.000000001) {
          const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: 'auto_mining',
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_${nowMs}`,
            status: 'approved',
            description: `24/7 automatic mining settlement (${TIER_CONFIG[settlement.newTier].label})`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
        }

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return { ...data, ...updates, updatedAt: nowIso };
      });

      const latestConfig = (await configRef.get()).data();
      return res.json({
        user: result,
        isAdmin: isAdminCaller,
        platformConfig: latestConfig,
        integrations: buildIntegrationStatus(),
        serverTime: nowIso,
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 2. Periodic/On-demand server mining settlement
  app.post('/api/mining/settle', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    if (!checkRateLimit(`settle:${uid}`, 30, 60_000)) {
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many settlement requests.' });
    }
    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    try {
      const updated = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const snap = await tx.get(userRef);
        if (!snap.exists) throw new Error('PROFILE_NOT_FOUND');
        const data = snap.data()!;
        const settlement = calculateMiningSettlement(data, nowMs);

        const preparedRef =
          data.invitedBy && settlement.accruedCrt >= 0.000000001
            ? await readReferralCommissionStateTx(tx, {
                referredUid: uid,
                inviterUid: data.invitedBy,
                eligibleAmount: settlement.accruedCrt,
                sourceEventId: `auto_settle_${nowMs}`,
                qualifiesReferral: settlement.accruedCrt >= MIN_AUTO_MINING_QUALIFY_CRT,
                description: `5% commission from referred miner automatic mining`,
              })
            : null;

        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextAccumulatedMining = addCrtExact(
          Number(data.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        const nextPlus5UnlockedAt =
          settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs
            ? new Date(settlement.plus5UnlockedAtMs).toISOString()
            : data.plus5UnlockedAt || '';

        const updates: Record<string, any> = {
          crtBalance: nextBalance,
          tier: settlement.newTier,
          miningRatePerSec: settlement.newRate,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: 'active',
          miningProgression: buildMiningProgression({
            tier: settlement.newTier,
            miningStartedAt: data.miningStartedAt || data.createdAt || nowIso,
            plus5UnlockedAt: nextPlus5UnlockedAt,
            plus10UpgradedAt: data.plus10UpgradedAt || '',
          }),
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs) {
          updates.plus5UnlockedAt = nextPlus5UnlockedAt;
          tx.set(adminDb.collection(`users/${uid}/notifications`).doc(), {
            userId: uid,
            title: 'Plus 5 Tier Unlocked!',
            body: `37 days completed — your automatic mining rate increased to ${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec.`,
            read: false,
            createdAt: nowIso,
          });
          const tierLedgerRef = adminDb.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
          tx.set(tierLedgerRef, {
            transactionId: tierLedgerRef.id,
            userId: uid,
            eventType: 'tier_change',
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${uid}`,
            status: 'approved',
            description: `Automatic 37-day progression: Plus 2 -> Plus 5 (${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec)`,
            previousBalance: nextBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
        }
        tx.update(userRef, updates);

        if (settlement.accruedCrt >= 0.000000001) {
          const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: 'auto_mining',
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_${nowMs}`,
            status: 'approved',
            description: `24/7 automatic mining settlement (${TIER_CONFIG[settlement.newTier].label})`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
        }

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return { ...data, ...updates, accruedCrt: settlement.accruedCrt, updatedAt: nowIso };
      });
      return res.json({ user: updated, serverTime: nowIso });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 3. Server-validated +5 CRT Tap Reward with cooldown, daily cap & idempotency
  app.post('/api/mining/tap', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const clientRequestId = sanitizeText(req.body?.clientRequestId, 80);
    if (!clientRequestId || !/^[a-zA-Z0-9_-]{4,80}$/.test(clientRequestId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid or missing clientRequestId.' });
    }
    const idemKey = `tap:${uid}:${clientRequestId}`;
    if (idempotencySeen.has(idemKey)) {
      return res.status(409).json({ error: 'DUPLICATE_REQUEST', message: 'Duplicate tap request ignored.' });
    }
    if (!checkRateLimit(`tap:${uid}`, 95, 60_000)) {
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Tap rate limit reached. Slow down briefly.' });
    }

    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    try {
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const tapLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`tap_${clientRequestId}`);
        const [snap, tapSnap] = await Promise.all([tx.get(userRef), tx.get(tapLedgerRef)]);
        if (!snap.exists) throw new Error('PROFILE_NOT_FOUND');
        if (tapSnap.exists) throw new Error('DUPLICATE_REQUEST');
        const data = snap.data()!;

        if (data.lastTapAt) {
          const lastTapMs = toMs(data.lastTapAt);
          if (nowMs - lastTapMs < TAP_COOLDOWN_MS) {
            throw new Error(`COOLDOWN:${TAP_COOLDOWN_MS - (nowMs - lastTapMs)}`);
          }
        }

        const todayKey = getAfricaLagosDateKey(now);
        const currentDailyTapCount = data.dailyTapDate === todayKey ? data.dailyTapCount || 0 : 0;
        if (currentDailyTapCount >= DAILY_TAP_LIMIT) {
          throw new Error('DAILY_LIMIT');
        }

        // Phase 1 READS ONLY (MUST execute before evaluateAchievementsTx and any tx.set/tx.update)
        const preparedRef = data.invitedBy
          ? await readReferralCommissionStateTx(tx, {
              referredUid: uid,
              inviterUid: data.invitedBy,
              eligibleAmount: TAP_REWARD_CRT,
              sourceEventId: `tap_${clientRequestId}`,
              qualifiesReferral: true,
              description: `5% commission from referred miner tap reward`,
            })
          : null;

        const settlement = calculateMiningSettlement(data, nowMs);
        const newTapCount = (data.tapCount || 0) + 1;
        const newDailyTapCount = currentDailyTapCount + 1;
        const nextMiningActions = (data.miningActions || 0) + 1;
        const prevBalance = Number(data.crtBalance || 0);
        const settledBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextBalance = addCrtExact(settledBalance, TAP_REWARD_CRT);
        const nextAccumulatedMining = addCrtExact(
          Number(data.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );
        const nextPlus5UnlockedAt =
          settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs
            ? new Date(settlement.plus5UnlockedAtMs).toISOString()
            : data.plus5UnlockedAt || '';

        const updates: Record<string, any> = {
          crtBalance: nextBalance,
          tier: settlement.newTier,
          miningRatePerSec: settlement.newRate,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: 'active',
          miningProgression: buildMiningProgression({
            tier: settlement.newTier,
            miningStartedAt: data.miningStartedAt || data.createdAt || nowIso,
            plus5UnlockedAt: nextPlus5UnlockedAt,
            plus10UpgradedAt: data.plus10UpgradedAt || '',
          }),
          tapCount: newTapCount,
          dailyTapCount: newDailyTapCount,
          dailyTapDate: todayKey,
          lastTapAt: nowIso,
          miningActions: nextMiningActions,
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (settlement.unlockedPlus5Now && settlement.plus5UnlockedAtMs) {
          updates.plus5UnlockedAt = nextPlus5UnlockedAt;
          const tierLedgerRef = adminDb.doc(`users/${uid}/ledger/tier_plus5_${uid}`);
          tx.set(tierLedgerRef, {
            transactionId: tierLedgerRef.id,
            userId: uid,
            eventType: 'tier_change',
            amount: 0,
            timestamp: nowIso,
            sourceId: `plus5_37d_${uid}`,
            status: 'approved',
            description: `Automatic 37-day progression: Plus 2 -> Plus 5 (${TIER_CONFIG.plus5.ratePerSec.toFixed(9)} CRT/sec)`,
            previousBalance: settledBalance,
            newBalance: settledBalance,
            balanceAfter: settledBalance,
          });
        }
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: nextMiningActions,
            tapCount: newTapCount,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: settlement.newTier,
            crtBalance: nextBalance,
          },
          existingUnlockedIds,
          nowIso
        );

        updates.completedAchievementsCount = achMeta.unlockedCount;
        updates.verificationBadgeTier = achMeta.verificationBadgeTier;

        tx.update(userRef, updates);

        if (settlement.accruedCrt >= 0.000000001) {
          const autoLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(autoLedgerRef, {
            transactionId: autoLedgerRef.id,
            userId: uid,
            eventType: 'auto_mining',
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_before_tap_${nowMs}`,
            status: 'approved',
            description: `24/7 automatic mining settlement (${TIER_CONFIG[settlement.newTier].label})`,
            previousBalance: prevBalance,
            newBalance: settledBalance,
            balanceAfter: settledBalance,
          });
        }

        tx.set(tapLedgerRef, {
          transactionId: tapLedgerRef.id,
          userId: uid,
          eventType: 'tap_reward',
          amount: TAP_REWARD_CRT,
          timestamp: nowIso,
          sourceId: clientRequestId,
          status: 'approved',
          description: `Mining strike #${newDailyTapCount} today (Lifetime #${newTapCount}) (+5 CRT)`,
          previousBalance: settledBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return { ...data, ...updates, rewardAmount: TAP_REWARD_CRT, updatedAt: nowIso };
      });

      idempotencySeen.set(idemKey, nowMs);
      return res.json({ user: result, awardedCrt: TAP_REWARD_CRT, serverTime: nowIso });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'DUPLICATE_REQUEST') {
        return res.status(409).json({ error: 'DUPLICATE_REQUEST', message: 'Duplicate tap request ignored.' });
      }
      if (msg === 'DAILY_LIMIT') {
        return res.status(429).json({
          error: 'DAILY_TAP_LIMIT',
          waitMs: 60_000,
          message: `Daily tap limit of ${DAILY_TAP_LIMIT} valid taps reached. Resets at midnight ${DAILY_RESET_TIMEZONE} time.`,
        });
      }
      if (msg.startsWith('COOLDOWN:')) {
        const waitMs = Number(msg.split(':')[1] || TAP_COOLDOWN_MS);
        return res.status(429).json({
          error: 'TAP_COOLDOWN',
          waitMs,
          message: `Pickaxe recharging (${Math.ceil(waitMs / 100) / 10}s).`,
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 4. Atomic Daily Reward Claim (Africa/Lagos server time)
  app.post('/api/daily/claim', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const now = new Date();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    const yesterdayKey = getYesterdayAfricaLagosDateKey(now);

    try {
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const claimRef = adminDb.doc(`users/${uid}/dailyClaims/${todayKey}`);
        const [userSnap, claimSnap] = await Promise.all([tx.get(userRef), tx.get(claimRef)]);

        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        const data = userSnap.data()!;
        if (claimSnap.exists || data.lastDailyClaimDate === todayKey) throw new Error('ALREADY_CLAIMED');

        const nextStreak = data.lastDailyClaimDate === yesterdayKey ? (data.dailyStreak || 0) + 1 : 1;
        const scheduleDay = ((nextStreak - 1) % 7) + 1;
        const rewardAmount = getDailyRewardForDay(scheduleDay);
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, rewardAmount);

        // Phase 1 READS ONLY (before evaluateAchievementsTx and any writes)
        const preparedRef = data.invitedBy
          ? await readReferralCommissionStateTx(tx, {
              referredUid: uid,
              inviterUid: data.invitedBy,
              eligibleAmount: rewardAmount,
              sourceEventId: `daily_${todayKey}`,
              qualifiesReferral: true,
              description: `5% commission from referred miner Day ${scheduleDay} Daily Reward`,
            })
          : null;

        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: data.miningActions || 1,
            tapCount: data.tapCount || 0,
            dailyStreak: nextStreak,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: (data.tier as MiningTier) || 'plus2',
            crtBalance: nextBalance,
          },
          existingUnlockedIds,
          nowIso
        );

        tx.set(claimRef, {
          userId: uid,
          dateKey: todayKey,
          streakDay: nextStreak,
          scheduleDay,
          rewardAmount,
          timezone: DAILY_RESET_TIMEZONE,
          claimedAt: nowIso,
        });

        tx.update(userRef, {
          crtBalance: nextBalance,
          dailyStreak: nextStreak,
          lastDailyClaimDate: todayKey,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`daily_${todayKey}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: 'daily_reward',
          amount: rewardAmount,
          timestamp: nowIso,
          sourceId: todayKey,
          status: 'approved',
          description: `Day ${scheduleDay} Daily Reward (+${rewardAmount} CRT · ${DAILY_RESET_TIMEZONE})`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return {
          user: {
            ...data,
            crtBalance: nextBalance,
            dailyStreak: nextStreak,
            lastDailyClaimDate: todayKey,
            completedAchievementsCount: achMeta.unlockedCount,
            verificationBadgeTier: achMeta.verificationBadgeTier,
          },
          rewardAmount,
          streakDay: nextStreak,
          scheduleDay,
          dateKey: todayKey,
        };
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_CLAIMED') {
        return res.status(409).json({
          error: 'ALREADY_CLAIMED',
          message: `Daily reward already claimed for today (${DAILY_RESET_TIMEZONE}).`,
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  function roundMarketPrice(price: number, decimals: number): number {
    const factor = 10 ** decimals;
    return Math.round(price * factor) / factor;
  }

  function formatUtcMinuteLabel(ms: number): string {
    const dt = new Date(ms);
    return `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}`;
  }

  async function fetchCoinGeckoStatsForPair(pair: CandleTapPairConfig): Promise<{
    price: number | null;
    change24h: number | null;
    updatedAt: string;
  }> {
    const nowMs = Date.now();
    if (marketCache && nowMs - marketCache.fetchedAt < 60_000) {
      const hit = marketCache.assets.find((a: any) => a?.id === pair.id);
      if (hit && Number.isFinite(Number(hit.current_price))) {
        return {
          price: roundMarketPrice(Number(hit.current_price), pair.priceDecimals),
          change24h: Number.isFinite(Number(hit.price_change_percentage_24h))
            ? Math.round(Number(hit.price_change_percentage_24h) * 100) / 100
            : null,
          updatedAt: new Date(marketCache.fetchedAt).toISOString(),
        };
      }
    }

    const apiKey = process.env.COINGECKO_API_KEY?.trim();

    try {
      const ids = MARKET_ASSET_IDS.join(',');
      const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
        ids
      )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      let resp = await fetch(url, {
        headers: {
          accept: 'application/json',
          ...(apiKey ? { 'x-cg-demo-api-key': apiKey } : {}),
        },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (apiKey && !resp.ok && (resp.status === 401 || resp.status === 403 || resp.status === 400)) {
        const proUrl = `https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
          ids
        )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h`;
        resp = await fetch(proUrl, {
          headers: { accept: 'application/json', 'x-cg-pro-api-key': apiKey },
        });
      }

      if (resp.ok) {
        const assets = (await resp.json()) as any[];
        if (Array.isArray(assets) && assets.length > 0) {
          marketCache = { fetchedAt: Date.now(), assets };
          const hit = assets.find((a: any) => a?.id === pair.id);
          if (hit && Number.isFinite(Number(hit.current_price))) {
            return {
              price: roundMarketPrice(Number(hit.current_price), pair.priceDecimals),
              change24h: Number.isFinite(Number(hit.price_change_percentage_24h))
                ? Math.round(Number(hit.price_change_percentage_24h) * 100) / 100
                : null,
              updatedAt: new Date(marketCache.fetchedAt).toISOString(),
            };
          }
        }
      }
    } catch {
      // Fall back below if stale marketCache exists
    }

    if (marketCache?.assets?.length) {
      const hit = marketCache.assets.find((a: any) => a?.id === pair.id);
      if (hit && Number.isFinite(Number(hit.current_price))) {
        return {
          price: roundMarketPrice(Number(hit.current_price), pair.priceDecimals),
          change24h: Number.isFinite(Number(hit.price_change_percentage_24h))
            ? Math.round(Number(hit.price_change_percentage_24h) * 100) / 100
            : null,
          updatedAt: new Date(marketCache.fetchedAt).toISOString(),
        };
      }
    }

    return { price: null, change24h: null, updatedAt: new Date(nowMs).toISOString() };
  }

  async function fetchCoinbaseSpotPrice(
    pair: CandleTapPairConfig,
    forceFresh = false
  ): Promise<{ price: number; fetchedAt: number } | null> {
    const cached = coinbaseSpotCache.get(pair.coinbaseProduct);
    if (!forceFresh && cached && Date.now() - cached.fetchedAt < 1200) {
      return cached;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const url = `https://api.coinbase.com/v2/prices/${encodeURIComponent(pair.coinbaseProduct)}/spot`;
      const resp = await fetch(url, {
        headers: { accept: 'application/json', 'cache-control': 'no-cache' },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) return null;
      const json = (await resp.json()) as any;
      const rawAmount = Number(json?.data?.amount);
      if (!Number.isFinite(rawAmount) || rawAmount <= 0) return null;
      const price = roundMarketPrice(rawAmount, pair.priceDecimals);
      const entry = { fetchedAt: Date.now(), price };
      coinbaseSpotCache.set(pair.coinbaseProduct, entry);
      return entry;
    } catch {
      return null;
    }
  }

  async function fetchCoinbaseOhlcCandles(pair: CandleTapPairConfig): Promise<CandleBar[] | null> {
    const cached = coinbaseCandlesCache.get(pair.coinbaseProduct);
    if (cached && Date.now() - cached.fetchedAt < 10_000) {
      return cached.candles;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const url = `https://api.exchange.coinbase.com/products/${encodeURIComponent(
        pair.coinbaseProduct
      )}/candles?granularity=60`;
      const resp = await fetch(url, {
        headers: {
          accept: 'application/json',
          'user-agent': 'CoinsRisePlatform/1.0',
        },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) return null;
      const rows = (await resp.json()) as any[];
      if (!Array.isArray(rows) || rows.length < 6) return null;

      // Coinbase candles rows: [timeSec, low, high, open, close, volume] descending
      const recent = rows
        .slice(0, 20)
        .filter((r) => Array.isArray(r) && r.length >= 5)
        .sort((a, b) => Number(a[0]) - Number(b[0]));
      if (recent.length < 6) return null;

      const candles: CandleBar[] = recent.slice(-18).map((r) => ({
        timeLabel: formatUtcMinuteLabel(Number(r[0]) * 1000),
        low: roundMarketPrice(Number(r[1]), pair.priceDecimals),
        high: roundMarketPrice(Number(r[2]), pair.priceDecimals),
        open: roundMarketPrice(Number(r[3]), pair.priceDecimals),
        close: roundMarketPrice(Number(r[4]), pair.priceDecimals),
      }));

      coinbaseCandlesCache.set(pair.coinbaseProduct, { fetchedAt: Date.now(), candles });
      return candles;
    } catch {
      return null;
    }
  }

  async function fetchCoinGeckoOhlcCandles(pair: CandleTapPairConfig): Promise<CandleBar[] | null> {
    const cached = coingeckoOhlcCache.get(pair.id);
    if (cached && Date.now() - cached.fetchedAt < 45_000) {
      return cached.candles;
    }
    const apiKey = process.env.COINGECKO_API_KEY?.trim();
    if (!apiKey) return null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const url = `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(
        pair.id
      )}/ohlc?vs_currency=usd&days=1`;
      const resp = await fetch(url, {
        headers: { accept: 'application/json', 'x-cg-demo-api-key': apiKey },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) return null;
      const rows = (await resp.json()) as any[];
      if (!Array.isArray(rows) || rows.length < 6) return null;

      const candles: CandleBar[] = rows.slice(-18).map((r) => ({
        timeLabel: formatUtcMinuteLabel(Number(r[0])),
        open: roundMarketPrice(Number(r[1]), pair.priceDecimals),
        high: roundMarketPrice(Number(r[2]), pair.priceDecimals),
        low: roundMarketPrice(Number(r[3]), pair.priceDecimals),
        close: roundMarketPrice(Number(r[4]), pair.priceDecimals),
      }));
      coingeckoOhlcCache.set(pair.id, { fetchedAt: Date.now(), candles });
      return candles;
    } catch {
      return null;
    }
  }

  async function getCandleTapFreshQuote(
    pair: CandleTapPairConfig,
    forceFresh = true
  ): Promise<{
    price: number;
    change24h: number | null;
    updatedAt: string;
    dataSource: string;
  }> {
    const [spot, cgStats] = await Promise.all([
      fetchCoinbaseSpotPrice(pair, forceFresh),
      fetchCoinGeckoStatsForPair(pair),
    ]);

    if (spot && Number.isFinite(spot.price) && spot.price > 0) {
      return {
        price: spot.price,
        change24h: cgStats.change24h,
        updatedAt: new Date(spot.fetchedAt).toISOString(),
        dataSource: cgStats.change24h !== null ? 'Coinbase Live + CoinGecko' : 'Coinbase Live Spot',
      };
    }

    if (cgStats.price !== null && cgStats.price > 0) {
      return {
        price: cgStats.price,
        change24h: cgStats.change24h,
        updatedAt: cgStats.updatedAt,
        dataSource: 'CoinGecko Live Market',
      };
    }

    throw new Error('MARKET_DATA_UNAVAILABLE');
  }

  async function getCandleTapLiveMarket(pair: CandleTapPairConfig): Promise<{
    candles: CandleBar[];
    referencePrice: number;
    change24h: number | null;
    updatedAt: string;
    dataSource: string;
  }> {
    const [cbCandles, cgCandles, quote] = await Promise.all([
      fetchCoinbaseOhlcCandles(pair),
      fetchCoinGeckoOhlcCandles(pair),
      getCandleTapFreshQuote(pair, false).catch(() => null),
    ]);

    let candles = cbCandles || cgCandles;
    let dataSource = cbCandles ? 'Coinbase Live 1m + CoinGecko' : 'CoinGecko OHLC';

    if (!candles || candles.length === 0) {
      throw new Error('MARKET_DATA_UNAVAILABLE');
    }

    const referencePrice =
      quote && quote.price > 0
        ? quote.price
        : roundMarketPrice(candles[candles.length - 1].close, pair.priceDecimals);

    if (quote && quote.price > 0) {
      const cloned = candles.map((c) => ({ ...c }));
      const last = cloned[cloned.length - 1];
      last.close = quote.price;
      last.high = roundMarketPrice(Math.max(last.high, quote.price), pair.priceDecimals);
      last.low = roundMarketPrice(Math.min(last.low, quote.price), pair.priceDecimals);
      candles = cloned;
      if (cbCandles) {
        dataSource = quote.dataSource;
      }
    }

    return {
      candles,
      referencePrice,
      change24h: quote?.change24h ?? null,
      updatedAt: quote?.updatedAt || new Date().toISOString(),
      dataSource,
    };
  }

  function buildHighestCandleChallengeRound(
    seedCandles: CandleBar[],
    referencePrice: number,
    pair: CandleTapPairConfig
  ): {
    candles: CandleBar[];
    lockedHighestColor: CandleTapColor;
    lockedHighestIndex: number;
    lockedPeakPrice: number;
  } {
    let seedMin = Infinity;
    let seedMax = -Infinity;
    for (const c of seedCandles) {
      if (Number.isFinite(c.low) && c.low < seedMin) seedMin = c.low;
      if (Number.isFinite(c.high) && c.high > seedMax) seedMax = c.high;
    }
    const seedSpread =
      Number.isFinite(seedMin) && Number.isFinite(seedMax) && seedMax > seedMin
        ? seedMax - seedMin
        : referencePrice * 0.004;
    const baseAmplitude = Math.max(
      referencePrice * 0.0022,
      seedSpread * 0.55,
      10 ** -pair.priceDecimals * 35
    );

    const colors: CandleTapColor[] = ['green', 'red', 'gold'];
    const lockedHighestColor = colors[crypto.randomInt(colors.length)];
    const otherColors = colors.filter((c) => c !== lockedHighestColor);

    const totalBars = 16;
    const activeStart = 10;
    const lockedHighestIndex = activeStart + crypto.randomInt(5); // indices 10..14

    // Reserve two competing runner-up slots in the active zone for the other two colours
    const availableActiveSlots: number[] = [];
    for (let i = activeStart; i < totalBars; i++) {
      if (i !== lockedHighestIndex) availableActiveSlots.push(i);
    }
    const runnerSlotA = availableActiveSlots[crypto.randomInt(availableActiveSlots.length)];
    const remainingSlots = availableActiveSlots.filter((idx) => idx !== runnerSlotA);
    const runnerSlotB = remainingSlots[crypto.randomInt(remainingSlots.length)];

    const nowMs = Date.now();
    const peakPrice = roundMarketPrice(referencePrice + baseAmplitude * 1.12, pair.priceDecimals);
    const floorBase = Math.max(10 ** -pair.priceDecimals, referencePrice - baseAmplitude * 0.72);
    const totalRise = Math.max(10 ** -pair.priceDecimals * 20, peakPrice - floorBase);

    const candles: CandleBar[] = [];
    for (let i = 0; i < totalBars; i++) {
      let barColor: CandleTapColor;
      let peakRatio: number;

      if (i === lockedHighestIndex) {
        barColor = lockedHighestColor;
        peakRatio = 1.0;
      } else if (i === runnerSlotA) {
        barColor = otherColors[0];
        peakRatio = 0.85 + crypto.randomInt(7) / 100; // 0.85..0.91
      } else if (i === runnerSlotB) {
        barColor = otherColors[1];
        peakRatio = 0.84 + crypto.randomInt(8) / 100; // 0.84..0.91
      } else {
        barColor = colors[(i + crypto.randomInt(3)) % colors.length];
        const minR = i >= activeStart ? 0.44 : 0.34;
        const span = i >= activeStart ? 36 : 42;
        peakRatio = minR + crypto.randomInt(span) / 100;
      }

      const barHigh = roundMarketPrice(floorBase + totalRise * peakRatio, pair.priceDecimals);
      const bodyHeight = totalRise * (0.24 + crypto.randomInt(18) / 100);
      const upperWick = totalRise * (i === lockedHighestIndex ? 0.08 : 0.07 + crypto.randomInt(7) / 100);
      const lowerWick = totalRise * (0.06 + crypto.randomInt(7) / 100);

      const bodyTop = barHigh - upperWick;
      const bodyBottom = Math.max(floorBase + totalRise * 0.06, bodyTop - bodyHeight);
      const barLow = Math.max(floorBase, roundMarketPrice(bodyBottom - lowerWick, pair.priceDecimals));

      const open = roundMarketPrice(
        barColor === 'red' ? bodyTop : bodyBottom,
        pair.priceDecimals
      );
      const close = roundMarketPrice(
        barColor === 'red' ? bodyBottom : bodyTop,
        pair.priceDecimals
      );

      candles.push({
        id: `c_${nowMs.toString(36)}_${i}`,
        timeLabel: formatUtcMinuteLabel(nowMs - (totalBars - 1 - i) * 60_000),
        open,
        high: Math.max(barHigh, open, close),
        low: Math.min(barLow, open, close),
        close,
        color: barColor,
      });
    }

    // Guarantee lockedHighestIndex strictly holds the maximum high price on the entire chart
    const maxNonPeakHigh = candles.reduce(
      (maxH, c, idx) => (idx === lockedHighestIndex ? maxH : Math.max(maxH, c.high)),
      0
    );
    const minLead = Math.max(10 ** -pair.priceDecimals * 3, totalRise * 0.08);
    if (candles[lockedHighestIndex].high <= maxNonPeakHigh + minLead * 0.5) {
      candles[lockedHighestIndex].high = roundMarketPrice(maxNonPeakHigh + minLead, pair.priceDecimals);
    }

    return {
      candles,
      lockedHighestColor,
      lockedHighestIndex,
      lockedPeakPrice: candles[lockedHighestIndex].high,
    };
  }

  // 4a-ct. CandleTap Market Challenge status & resolved round history
  app.get('/api/candletap/status', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const todayKey = getAfricaLagosDateKey();
    try {
      const [userSnap, roundsSnap] = await Promise.all([
        adminDb.doc(`users/${uid}`).get(),
        adminDb
          .collection(`users/${uid}/candletapRounds`)
          .orderBy('createdAtMs', 'desc')
          .limit(20)
          .get(),
      ]);
      const data = userSnap.exists ? userSnap.data()! : {};
      const dailyUsed = data.candleTapDateKey === todayKey ? Number(data.candleTapRoundsToday || 0) : 0;
      const recentRounds = roundsSnap.docs
        .map((d) => d.data())
        .filter((r) => r.status === 'won' || r.status === 'lost' || r.status === 'tie')
        .slice(0, 8)
        .map((r) => {
          const rawWin = r.winningColor || r.lockedHighestColor || r.resolvedDirection;
          return {
            roundId: String(r.roundId || ''),
            pair: String(r.pair || 'BTC / USD'),
            status: r.status as 'won' | 'lost' | 'tie',
            prediction: String(r.prediction || 'green') as CandleTapDirection,
            actualDirection: (r.resolvedDirection === 'tie' ? 'tie' : rawWin || 'green') as
              | CandleTapDirection
              | 'tie',
            winningColor:
              rawWin === 'green' || rawWin === 'red' || rawWin === 'gold'
                ? (rawWin as CandleTapColor)
                : undefined,
            awardedCrt: Number(r.awardedCrt || 0),
            entryPrice: Number(r.entryPrice || r.seedPrice || 0),
            settlementPrice: Number(r.settlementPrice || r.lockedPeakPrice || 0),
            resolvedAt: String(r.resolvedAt || ''),
          };
        });

      return res.json({
        dailyUsed,
        dailyLimit: CANDLETAP_DAILY_ROUND_LIMIT,
        remainingToday: Math.max(0, CANDLETAP_DAILY_ROUND_LIMIT - dailyUsed),
        rewardCrt: CANDLETAP_REWARD_CRT,
        observeMs: CANDLETAP_OBSERVE_MS,
        settleWindowMs: CANDLETAP_SETTLE_WINDOW_MS,
        totalWins: Number(data.candleTapWins || 0),
        recentRounds,
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 4a2-ct. Real-time market quote endpoint for active CandleTap live price display
  app.get('/api/candletap/quote', requireAuth, async (req: AuthedRequest, res: Response) => {
    const pair = resolveCandleTapPair(req.query?.coinId);
    try {
      const quote = await getCandleTapFreshQuote(pair, false);
      return res.json({
        coinId: pair.id,
        pair: pair.pairLabel,
        priceDecimals: pair.priceDecimals,
        price: quote.price,
        change24h: quote.change24h,
        updatedAt: quote.updatedAt,
        dataSource: quote.dataSource,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MARKET_DATA_UNAVAILABLE') {
        return res.status(503).json({
          error: 'MARKET_DATA_UNAVAILABLE',
          message: 'Live cryptocurrency market prices are temporarily unavailable. Please retry shortly.',
        });
      }
      return res.status(503).json({
        error: 'MARKET_DATA_UNAVAILABLE',
        message: 'Unable to fetch live market quote.',
      });
    }
  });

  // 4b-ct. Open a server-locked 3-colour Highest-Candle challenge round anchored on real market data
  app.post('/api/candletap/round', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const pair = resolveCandleTapPair(req.body?.coinId);
    if (!checkRateLimit(`candletap_round:${uid}`, 90, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Please wait a moment before loading another challenge round.',
      });
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const todayKey = getAfricaLagosDateKey(new Date(nowMs));

    try {
      const [userSnap, liveMarket] = await Promise.all([
        adminDb.doc(`users/${uid}`).get(),
        getCandleTapLiveMarket(pair),
      ]);
      if (!userSnap.exists) {
        return res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'User profile not found.' });
      }
      const data = userSnap.data()!;
      const dailyUsed = data.candleTapDateKey === todayKey ? Number(data.candleTapRoundsToday || 0) : 0;
      if (dailyUsed >= CANDLETAP_DAILY_ROUND_LIMIT) {
        return res.status(429).json({
          error: 'DAILY_CANDLETAP_LIMIT',
          message: `Daily CandleTap limit (${CANDLETAP_DAILY_ROUND_LIMIT} rounds) reached. Resets at 00:00 ${DAILY_RESET_TIMEZONE}.`,
        });
      }

      const challenge = buildHighestCandleChallengeRound(
        liveMarket.candles,
        liveMarket.referencePrice,
        pair
      );
      const roundId = `ct_${nowMs.toString(36)}_${crypto.randomBytes(6).toString('hex')}`;

      await adminDb.doc(`users/${uid}/candletapRounds/${roundId}`).set({
        roundId,
        userId: uid,
        coinId: pair.id,
        pair: pair.pairLabel,
        priceDecimals: pair.priceDecimals,
        status: 'open',
        mode: 'highest_candle_3color',
        dateKey: todayKey,
        seedPrice: liveMarket.referencePrice,
        lockedHighestColor: challenge.lockedHighestColor,
        lockedHighestIndex: challenge.lockedHighestIndex,
        lockedPeakPrice: challenge.lockedPeakPrice,
        dataSource: liveMarket.dataSource,
        createdAt: nowIso,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + 10 * 60_000,
      });

      // Return candles & market info ONLY (never leak lockedHighestColor in response)
      return res.json({
        roundId,
        coinId: pair.id,
        pair: pair.pairLabel,
        priceDecimals: pair.priceDecimals,
        seedCandles: challenge.candles,
        referencePrice: liveMarket.referencePrice,
        entryPrice: liveMarket.referencePrice,
        change24h: liveMarket.change24h,
        marketUpdatedAt: liveMarket.updatedAt,
        dataSource: liveMarket.dataSource,
        rewardCrt: CANDLETAP_REWARD_CRT,
        dailyUsed,
        dailyLimit: CANDLETAP_DAILY_ROUND_LIMIT,
        remainingToday: Math.max(0, CANDLETAP_DAILY_ROUND_LIMIT - dailyUsed),
        createdAtMs: nowMs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MARKET_DATA_UNAVAILABLE') {
        return res.status(503).json({
          error: 'MARKET_DATA_UNAVAILABLE',
          message: 'Live cryptocurrency market feed is temporarily unavailable. Please retry in a few seconds.',
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 4c-ct. Resolve CandleTap round instantly against server-locked outcome (zero client tampering)
  app.post('/api/candletap/resolve', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const roundId = sanitizeText(req.body?.roundId, 64);
    const rawSelection = sanitizeText(req.body?.selection ?? req.body?.prediction, 16).toLowerCase();

    if (!roundId || !/^[a-zA-Z0-9_-]{8,64}$/.test(roundId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid CandleTap round ID.' });
    }
    const normalizedSelection: CandleTapColor | null =
      rawSelection === 'green' || rawSelection === 'up'
        ? 'green'
        : rawSelection === 'red' || rawSelection === 'down'
          ? 'red'
          : rawSelection === 'gold' || rawSelection === 'yellow'
            ? 'gold'
            : null;

    if (!normalizedSelection) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Selection must be "green", "red", or "gold".',
      });
    }

    if (!checkRateLimit(`candletap_resolve:${uid}`, 120, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many submissions. Please wait briefly.',
      });
    }

    try {
      const settleNowMs = Date.now();
      const nowIso = new Date(settleNowMs).toISOString();
      const todayKey = getAfricaLagosDateKey(new Date(settleNowMs));

      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const roundRef = adminDb.doc(`users/${uid}/candletapRounds/${roundId}`);
        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`candletap_${roundId}`);

        const [userSnap, roundSnap, ledgerSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(roundRef),
          tx.get(ledgerRef),
        ]);

        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        if (!roundSnap.exists) throw new Error('ROUND_NOT_FOUND');

        const round = roundSnap.data()!;
        if (round.userId !== uid) throw new Error('FORBIDDEN');
        if (
          round.status === 'won' ||
          round.status === 'lost' ||
          round.status === 'tie' ||
          ledgerSnap.exists
        ) {
          throw new Error('ALREADY_RESOLVED');
        }
        if (settleNowMs > Number(round.expiresAtMs || 0)) {
          throw new Error('ROUND_EXPIRED');
        }

        const data = userSnap.data()!;
        const todayRounds = data.candleTapDateKey === todayKey ? Number(data.candleTapRoundsToday || 0) : 0;
        if (todayRounds >= CANDLETAP_DAILY_ROUND_LIMIT) {
          throw new Error('DAILY_LIMIT');
        }

        const pair = resolveCandleTapPair(round.coinId);
        const lockedHighestColor: CandleTapColor =
          round.lockedHighestColor === 'red' || round.lockedHighestColor === 'gold'
            ? round.lockedHighestColor
            : 'green';
        const lockedHighestIndex = Number.isFinite(Number(round.lockedHighestIndex))
          ? Number(round.lockedHighestIndex)
          : 12;
        const entryPrice = Number(round.seedPrice || 0);
        const peakPrice = Number(round.lockedPeakPrice || entryPrice);

        const won = normalizedSelection === lockedHighestColor;
        const roundOutcomeStatus: 'won' | 'lost' = won ? 'won' : 'lost';
        const awardedCrt = won ? CANDLETAP_REWARD_CRT : 0;

        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = won ? addCrtExact(prevBalance, CANDLETAP_REWARD_CRT) : prevBalance;

        // Phase 1 READ ONLY before writes
        const preparedRef =
          won && data.invitedBy
            ? await readReferralCommissionStateTx(tx, {
                referredUid: uid,
                inviterUid: data.invitedBy,
                eligibleAmount: CANDLETAP_REWARD_CRT,
                sourceEventId: `candletap_${roundId}`,
                qualifiesReferral: true,
                description: '5% commission from referred miner CandleTap Market Challenge win',
              })
            : null;

        const achMeta = won
          ? await evaluateAchievementsTx(
              tx,
              uid,
              {
                miningActions: data.miningActions || 1,
                tapCount: data.tapCount || 0,
                dailyStreak: data.dailyStreak || 0,
                distinctVisitDays: data.distinctVisitDays || 1,
                successfulReferrals: data.successfulReferrals || 0,
                approvedCommunityMessages: data.approvedCommunityMessages || 0,
                tier: (data.tier as MiningTier) || 'plus2',
                crtBalance: nextBalance,
              },
              existingUnlockedIds,
              nowIso
            )
          : null;

        // Phase 2 WRITES ONLY
        tx.update(roundRef, {
          status: roundOutcomeStatus,
          prediction: normalizedSelection,
          winningColor: lockedHighestColor,
          resolvedDirection: lockedHighestColor,
          entryPrice,
          settlementPrice: peakPrice,
          awardedCrt,
          resolvedAt: nowIso,
        });

        const nextDailyUsed = todayRounds + 1;
        const userUpdates: Record<string, unknown> = {
          candleTapDateKey: todayKey,
          candleTapRoundsToday: nextDailyUsed,
          candleTapWins: Number(data.candleTapWins || 0) + (won ? 1 : 0),
          updatedAt: FieldValue.serverTimestamp(),
        };

        if (won && achMeta) {
          userUpdates.crtBalance = nextBalance;
          userUpdates.completedAchievementsCount = achMeta.unlockedCount;
          userUpdates.verificationBadgeTier = achMeta.verificationBadgeTier;
        }

        tx.update(userRef, userUpdates);

        if (won) {
          const colorLabel =
            normalizedSelection === 'green'
              ? 'GREEN – UP'
              : normalizedSelection === 'red'
                ? 'RED – DOWN'
                : 'GOLD – GOLD CANDLE';
          tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: 'candletap_reward',
            amount: CANDLETAP_REWARD_CRT,
            timestamp: nowIso,
            sourceId: roundId,
            status: 'approved',
            description: `CandleTap Market Challenge Win (${pair.pairLabel} · ${colorLabel} · +${CANDLETAP_REWARD_CRT} CRT)`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
          writeReferralCommissionTx(tx, preparedRef, nowIso);
        }

        return {
          roundId,
          coinId: pair.id,
          pair: pair.pairLabel,
          priceDecimals: pair.priceDecimals,
          status: roundOutcomeStatus,
          won,
          tie: false,
          prediction: normalizedSelection,
          winningColor: lockedHighestColor,
          actualDirection: lockedHighestColor,
          highestCandleIndex: lockedHighestIndex,
          entryPrice,
          settlementPrice: peakPrice,
          awardedCrt,
          crtBalance: nextBalance,
          dailyUsed: nextDailyUsed,
          dailyLimit: CANDLETAP_DAILY_ROUND_LIMIT,
          remainingToday: Math.max(0, CANDLETAP_DAILY_ROUND_LIMIT - nextDailyUsed),
          dataSource: String(round.dataSource || 'Coinbase Live + CoinGecko'),
          resolvedAt: nowIso,
        };
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ROUND_NOT_FOUND') {
        return res.status(404).json({ error: 'ROUND_NOT_FOUND', message: 'Challenge round not found.' });
      }
      if (msg === 'FORBIDDEN') {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You cannot resolve another user’s round.' });
      }
      if (msg === 'ALREADY_RESOLVED') {
        return res.status(409).json({ error: 'ALREADY_RESOLVED', message: 'This challenge round has already been settled.' });
      }
      if (msg === 'ROUND_EXPIRED') {
        return res.status(410).json({ error: 'ROUND_EXPIRED', message: 'This round expired. Start a fresh chart round.' });
      }
      if (msg === 'DAILY_LIMIT') {
        return res.status(429).json({
          error: 'DAILY_CANDLETAP_LIMIT',
          message: `Daily CandleTap limit (${CANDLETAP_DAILY_ROUND_LIMIT} rounds) reached.`,
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 4d-mc. Six Interactive Market Challenges: helpers, live market feed, round open & resolve
  interface LiveChallengeCoinSnapshot {
    id: string;
    symbol: string;
    name: string;
    pairLabel: string;
    priceDecimals: number;
    price: number;
    change1h: number;
    change24h: number;
    sparkline: number[];
    updatedAt: string;
    dataSource: string;
  }

  let challengesLiveCache: { fetchedAt: number; coins: LiveChallengeCoinSnapshot[] } | null = null;

  function resolveValidMarketChallenge(rawId: unknown): MarketChallengeDef | null {
    const clean = typeof rawId === 'string' ? rawId.trim().toLowerCase() : '';
    return MARKET_CHALLENGES_CATALOG.find((c) => c.id === clean || c.route === clean) || null;
  }

  async function fetchLiveChallengesMarket(forceFresh = false): Promise<LiveChallengeCoinSnapshot[]> {
    const nowMs = Date.now();
    if (!forceFresh && challengesLiveCache && nowMs - challengesLiveCache.fetchedAt < 18_000) {
      return challengesLiveCache.coins;
    }

    const cgKey = process.env.COINGECKO_API_KEY?.trim();
    const ids = CHALLENGE_CRYPTO_PAIRS.map((p) => p.id).join(',');
    let cgAssets: any[] = [];

    try {
      const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
        ids
      )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=1h,24h`;
      const headers: Record<string, string> = { accept: 'application/json' };
      if (cgKey) headers['x-cg-demo-api-key'] = cgKey;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      let resp = await fetch(url, { headers, signal: controller.signal }).finally(() =>
        clearTimeout(timer)
      );

      if (!resp.ok && cgKey && (resp.status === 401 || resp.status === 403 || resp.status === 400)) {
        const proUrl = `https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
          ids
        )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=1h,24h`;
        resp = await fetch(proUrl, {
          headers: { accept: 'application/json', 'x-cg-pro-api-key': cgKey },
        });
      }

      if (resp.ok) {
        const parsed = (await resp.json()) as any[];
        if (Array.isArray(parsed)) cgAssets = parsed;
      }
    } catch {
      // Fallback to Coinbase per-asset enrichment below
    }

    const cgMap = new Map<string, any>();
    const effectiveCgAssets = cgAssets.length > 0 ? cgAssets : (marketCache?.assets || []);
    effectiveCgAssets.forEach((a) => {
      if (a && typeof a.id === 'string') cgMap.set(a.id, a);
    });

    const settledCoins = await Promise.all(
      CHALLENGE_CRYPTO_PAIRS.map(async (pair): Promise<LiveChallengeCoinSnapshot | null> => {
        const cg = cgMap.get(pair.id);
        const [spot, candles] = await Promise.all([
          pair.symbol !== 'BNB'
            ? fetchCoinbaseSpotPrice(
                {
                  id: pair.id as any,
                  symbol: pair.symbol,
                  pairLabel: pair.pairLabel,
                  coinbaseProduct: pair.coinbaseProduct,
                  priceDecimals: pair.priceDecimals,
                },
                forceFresh
              )
            : Promise.resolve(null),
          pair.symbol !== 'BNB'
            ? fetchCoinbaseOhlcCandles({
                id: pair.id as any,
                symbol: pair.symbol,
                pairLabel: pair.pairLabel,
                coinbaseProduct: pair.coinbaseProduct,
                priceDecimals: pair.priceDecimals,
              })
            : Promise.resolve(null),
        ]);

        const cgPrice = Number(cg?.current_price);
        const price =
          spot && Number.isFinite(spot.price) && spot.price > 0
            ? spot.price
            : Number.isFinite(cgPrice) && cgPrice > 0
              ? roundMarketPrice(cgPrice, pair.priceDecimals)
              : 0;

        if (!Number.isFinite(price) || price <= 0) return null;

        let change1h: number | null = null;
        if (candles && candles.length >= 8) {
          const oldest = candles[0].open;
          if (Number.isFinite(oldest) && oldest > 0) {
            change1h = Math.round(((price - oldest) / oldest) * 10_000) / 100;
          }
        }
        const cg1h = Number(cg?.price_change_percentage_1h_in_currency);
        if (change1h === null && Number.isFinite(cg1h)) {
          change1h = Math.round(cg1h * 100) / 100;
        }
        const cg24h = Number(cg?.price_change_percentage_24h);
        const change24h = Number.isFinite(cg24h) ? Math.round(cg24h * 100) / 100 : change1h ?? 0;
        if (change1h === null) {
          change1h = change24h;
        }

        const rawSpark = Array.isArray(cg?.sparkline_in_7d?.price)
          ? (cg.sparkline_in_7d.price as any[])
              .slice(-18)
              .map((v) => Number(v))
              .filter((v) => Number.isFinite(v) && v > 0)
          : [];
        const candleSpark = candles
          ? candles.slice(-18).map((c) => c.close)
          : [];
        const sparkline =
          candleSpark.length >= 6
            ? candleSpark
            : rawSpark.length >= 6
              ? rawSpark
              : [price];

        const dataSource = spot && cg ? 'CoinGecko + Coinbase Live' : spot ? 'Coinbase Live Spot' : 'CoinGecko Live Market';

        return {
          id: pair.id,
          symbol: pair.symbol,
          name: pair.name,
          pairLabel: pair.pairLabel,
          priceDecimals: pair.priceDecimals,
          price,
          change1h,
          change24h,
          sparkline,
          updatedAt: new Date(spot?.fetchedAt || nowMs).toISOString(),
          dataSource,
        };
      })
    );

    const validCoins = settledCoins.filter((c): c is LiveChallengeCoinSnapshot => c !== null);
    if (validCoins.length < 4) {
      throw new Error('MARKET_DATA_UNAVAILABLE');
    }

    challengesLiveCache = { fetchedAt: Date.now(), coins: validCoins };
    return validCoins;
  }

  function buildMarketPulseRoundData() {
    const colors: CandleTapColor[] = ['green', 'red', 'gold'];
    const lockedWinner = colors[crypto.randomInt(colors.length)];
    const otherColors = colors.filter((c) => c !== lockedWinner);
    const totalBars = 16;
    const activeStart = 10;
    const lockedHighestIndex = activeStart + crypto.randomInt(5);

    const availableSlots: number[] = [];
    for (let i = activeStart; i < totalBars; i++) {
      if (i !== lockedHighestIndex) availableSlots.push(i);
    }
    const runnerA = availableSlots[crypto.randomInt(availableSlots.length)];
    const remaining = availableSlots.filter((x) => x !== runnerA);
    const runnerB = remaining[crypto.randomInt(remaining.length)];

    const floorBase = 1000;
    const totalRise = 120;
    const nowMs = Date.now();
    const candles: CandleBar[] = [];

    for (let i = 0; i < totalBars; i++) {
      let col: CandleTapColor;
      let peakRatio: number;
      if (i === lockedHighestIndex) {
        col = lockedWinner;
        peakRatio = 1.0;
      } else if (i === runnerA) {
        col = otherColors[0];
        peakRatio = 0.82 + crypto.randomInt(7) / 100;
      } else if (i === runnerB) {
        col = otherColors[1];
        peakRatio = 0.8 + crypto.randomInt(8) / 100;
      } else {
        col = colors[(i + crypto.randomInt(3)) % colors.length];
        peakRatio = (i >= activeStart ? 0.42 : 0.32) + crypto.randomInt(36) / 100;
      }

      const barHigh = roundMarketPrice(floorBase + totalRise * peakRatio, 2);
      const bodyHeight = totalRise * (0.24 + crypto.randomInt(16) / 100);
      const upperWick = totalRise * (i === lockedHighestIndex ? 0.06 : 0.07 + crypto.randomInt(6) / 100);
      const lowerWick = totalRise * (0.05 + crypto.randomInt(6) / 100);
      const bodyTop = barHigh - upperWick;
      const bodyBottom = Math.max(floorBase + 6, bodyTop - bodyHeight);
      const barLow = Math.max(floorBase, roundMarketPrice(bodyBottom - lowerWick, 2));
      const open = roundMarketPrice(col === 'red' ? bodyTop : bodyBottom, 2);
      const close = roundMarketPrice(col === 'red' ? bodyBottom : bodyTop, 2);

      candles.push({
        id: `mp_${nowMs.toString(36)}_${i}`,
        timeLabel: formatUtcMinuteLabel(nowMs - (totalBars - 1 - i) * 60_000),
        open,
        high: Math.max(barHigh, open, close),
        low: Math.min(barLow, open, close),
        close,
        color: col,
      });
    }

    const maxOtherHigh = candles.reduce(
      (mx, c, idx) => (idx === lockedHighestIndex ? mx : Math.max(mx, c.high)),
      0
    );
    if (candles[lockedHighestIndex].high <= maxOtherHigh + 5) {
      candles[lockedHighestIndex].high = roundMarketPrice(maxOtherHigh + 9, 2);
    }

    return {
      lockedWinner,
      payload: {
        candles,
        peakCandleId: candles[lockedHighestIndex].id,
      },
      summaryText: `Highest candle: ${lockedWinner.toUpperCase()} (${candles[lockedHighestIndex].high.toFixed(2)})`,
    };
  }

  function buildCandleMomentumRoundData() {
    const colors: CandleTapColor[] = ['green', 'red', 'gold'];
    const lockedWinner = colors[crypto.randomInt(colors.length)];
    const runnerUps = colors.filter((c) => c !== lockedWinner);
    const wickDecoyColor = runnerUps[crypto.randomInt(runnerUps.length)];

    const targetGainPct: Record<CandleTapColor, number> = {
      green: 0,
      red: 0,
      gold: 0,
    };
    targetGainPct[lockedWinner] = Math.round((3.45 + crypto.randomInt(135) / 100) * 100) / 100; // +3.45% .. +4.80%
    targetGainPct[runnerUps[0]] = Math.round((1.25 + crypto.randomInt(95) / 100) * 100) / 100; // +1.25% .. +2.20%
    targetGainPct[runnerUps[1]] = Math.round((0.35 + crypto.randomInt(65) / 100) * 100) / 100; // +0.35% .. +1.00%

    const nowMs = Date.now();
    const totalBars = 15;
    const candles: Array<CandleBar & { momentumPct: number }> = [];

    for (let i = 0; i < totalBars; i++) {
      const col = colors[i % 3];
      const baseOpen = 100 + (i % 5) * 1.4;
      const colPct = targetGainPct[col];
      const jitter = ((i % 3) - 1) * 0.14;
      const barPct = Math.max(0.15, colPct + jitter);
      const open = roundMarketPrice(baseOpen, 2);
      const close = roundMarketPrice(open * (1 + barPct / 100), 2);
      const isDecoyWick = col === wickDecoyColor && i >= 9;
      const high = roundMarketPrice(close + (isDecoyWick ? 4.4 : 0.75 + crypto.randomInt(60) / 100), 2);
      const low = roundMarketPrice(open - (0.45 + crypto.randomInt(50) / 100), 2);

      candles.push({
        id: `cm_${nowMs.toString(36)}_${i}`,
        timeLabel: formatUtcMinuteLabel(nowMs - (totalBars - 1 - i) * 60_000),
        open,
        high,
        low,
        close,
        color: col,
        momentumPct: Math.round(((close - open) / open) * 10_000) / 100,
      });
    }

    const avgMomentumByColor: Record<CandleTapColor, number> = {
      green: 0,
      red: 0,
      gold: 0,
    };
    for (const col of colors) {
      const group = candles.filter((c) => c.color === col);
      const avg = group.reduce((sum, b) => sum + b.momentumPct, 0) / Math.max(1, group.length);
      avgMomentumByColor[col] = Math.round(avg * 100) / 100;
    }

    return {
      lockedWinner,
      payload: {
        candles,
      },
      revealMetrics: {
        formula: '(Close − Open) ÷ Open × 100',
        scores: avgMomentumByColor,
      },
      summaryText: `${lockedWinner.toUpperCase()} led upward momentum (+${avgMomentumByColor[lockedWinner].toFixed(2)}%)`,
    };
  }

  function buildThreeColourRaceRoundData() {
    const colors: CandleTapColor[] = ['green', 'red', 'gold'];
    const lockedWinner = colors[crypto.randomInt(colors.length)];
    const runners = colors.filter((c) => c !== lockedWinner);

    const levels: Record<CandleTapColor, number> = { green: 60, red: 60, gold: 60 };
    levels[lockedWinner] = 84 + crypto.randomInt(10); // 84..93
    levels[runners[0]] = 67 + crypto.randomInt(10); // 67..76
    levels[runners[1]] = 50 + crypto.randomInt(12); // 50..61

    return {
      lockedWinner,
      payload: {
        towers: colors.map((color) => ({
          color,
          level: levels[color],
          velocity: Math.round((0.8 + (levels[color] - 50) * 0.06) * 100) / 100,
        })),
      },
      revealMetrics: {
        levels,
      },
      summaryText: `${lockedWinner.toUpperCase()} led the race (${levels[lockedWinner]} pts)`,
    };
  }

  function buildMarketWaveRoundData() {
    const colors: CandleTapColor[] = ['green', 'red', 'gold'];
    const lockedWinner = colors[crypto.randomInt(colors.length)];
    const runners = colors.filter((c) => c !== lockedWinner);

    const peaks: Record<CandleTapColor, number> = { green: 60, red: 60, gold: 60 };
    peaks[lockedWinner] = 85 + crypto.randomInt(9); // 85..93
    peaks[runners[0]] = 65 + crypto.randomInt(10); // 65..74
    peaks[runners[1]] = 47 + crypto.randomInt(12); // 47..58

    return {
      lockedWinner,
      payload: {
        waves: colors.map((color, idx) => ({
          color,
          peakLevel: peaks[color],
          phaseOffset: idx * 1.45 + crypto.randomInt(50) / 100,
          frequency: 0.9 + idx * 0.18,
        })),
      },
      revealMetrics: {
        peaks,
      },
      summaryText: `${lockedWinner.toUpperCase()} wave reached highest crest (${peaks[lockedWinner]}%)`,
    };
  }

  // Summary across all 6 market challenges (per-challenge daily stats in Africa/Lagos)
  app.get('/api/challenges/summary', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const todayKey = getAfricaLagosDateKey();
    try {
      const userSnap = await adminDb.doc(`users/${uid}`).get();
      const data = userSnap.exists ? userSnap.data()! : {};
      const statsMap = (data.challengeStats || {}) as Record<string, any>;

      const challenges = MARKET_CHALLENGES_CATALOG.map((def) => {
        const entry = statsMap[def.id] || {};
        const dailyUsed = entry.dateKey === todayKey ? Number(entry.roundsToday || 0) : 0;
        const totalWins = Number(entry.wins || 0);
        return {
          challengeId: def.id,
          route: def.route,
          title: def.title,
          rewardCrt: def.rewardCrt,
          dailyUsed,
          dailyLimit: def.dailyLimit,
          remainingToday: Math.max(0, def.dailyLimit - dailyUsed),
          totalWins,
        };
      });

      return res.json({ dateKey: todayKey, challenges });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // Live real cryptocurrency market feed endpoint for Challenges 4 & 6
  app.get('/api/challenges/live-market', requireAuth, async (req: AuthedRequest, res: Response) => {
    const forceFresh = req.query?.fresh === '1';
    try {
      const coins = await fetchLiveChallengesMarket(forceFresh);
      return res.json({
        coins,
        updatedAt: coins[0]?.updatedAt || new Date().toISOString(),
        dataSource: coins[0]?.dataSource || 'CoinGecko + Coinbase Live',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MARKET_DATA_UNAVAILABLE') {
        return res.status(503).json({
          error: 'MARKET_DATA_UNAVAILABLE',
          message:
            'Live cryptocurrency market prices are temporarily unavailable. Please retry in a moment.',
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // Per-challenge isolated daily counter & recent round history
  app.get('/api/challenges/:challengeId/status', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const def = resolveValidMarketChallenge(req.params.challengeId);
    if (!def) {
      return res.status(404).json({ error: 'CHALLENGE_NOT_FOUND', message: 'Unknown challenge ID.' });
    }
    const todayKey = getAfricaLagosDateKey();

    try {
      const [userSnap, roundsSnap] = await Promise.all([
        adminDb.doc(`users/${uid}`).get(),
        adminDb
          .collection(`users/${uid}/challenges/${def.id}/rounds`)
          .orderBy('createdAtMs', 'desc')
          .limit(18)
          .get(),
      ]);

      const data = userSnap.exists ? userSnap.data()! : {};
      const entry = (data.challengeStats && data.challengeStats[def.id]) || {};
      const dailyUsed = entry.dateKey === todayKey ? Number(entry.roundsToday || 0) : 0;
      const totalWins = Number(entry.wins || 0);

      const recentRounds = roundsSnap.docs
        .map((d) => d.data())
        .filter((r) => r.status === 'won' || r.status === 'lost')
        .slice(0, 10)
        .map((r) => ({
          roundId: String(r.roundId || ''),
          challengeId: def.id,
          challengeName: def.title,
          status: r.status as 'won' | 'lost',
          selectedAnswer: String(r.selectedAnswer || ''),
          correctAnswer: String(r.correctAnswer || ''),
          awardedCrt: Number(r.awardedCrt || 0),
          resolvedAt: String(r.resolvedAt || ''),
          summaryText: String(r.summaryText || ''),
        }));

      return res.json({
        challengeId: def.id,
        challengeName: def.title,
        dailyUsed,
        dailyLimit: def.dailyLimit,
        remainingToday: Math.max(0, def.dailyLimit - dailyUsed),
        rewardCrt: def.rewardCrt,
        totalWins,
        recentRounds,
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // Open a new server-locked Market Challenge round (never exposes lockedWinner in JSON response)
  app.post('/api/challenges/round', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const def = resolveValidMarketChallenge(req.body?.challengeId);
    if (!def) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid market challenge ID.' });
    }
    if (!checkRateLimit(`mc_round:${uid}:${def.id}`, 100, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Please pause briefly before starting another challenge round.',
      });
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const todayKey = getAfricaLagosDateKey(new Date(nowMs));

    try {
      const userSnap = await adminDb.doc(`users/${uid}`).get();
      if (!userSnap.exists) {
        return res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'User profile not found.' });
      }

      const data = userSnap.data()!;
      const entry = (data.challengeStats && data.challengeStats[def.id]) || {};
      const dailyUsed = entry.dateKey === todayKey ? Number(entry.roundsToday || 0) : 0;

      if (dailyUsed >= def.dailyLimit) {
        return res.status(429).json({
          error: 'DAILY_CHALLENGE_LIMIT',
          message: `Daily limit (${def.dailyLimit} rounds) reached for ${def.title}. Resets at 00:00 ${DAILY_RESET_TIMEZONE}.`,
        });
      }

      let lockedWinner = '';
      let payload: Record<string, any> = {};
      let revealMetrics: Record<string, any> = {};
      let summaryText = '';
      let dataSource = def.dataNotice;
      let marketUpdatedAt = nowIso;

      if (def.id === 'three_colour_race') {
        const built = buildThreeColourRaceRoundData();
        lockedWinner = built.lockedWinner;
        payload = built.payload;
        revealMetrics = built.revealMetrics;
        summaryText = built.summaryText;
      } else {
        const built = buildMarketWaveRoundData();
        lockedWinner = built.lockedWinner;
        payload = built.payload;
        revealMetrics = built.revealMetrics;
        summaryText = built.summaryText;
      }

      const roundId = `mc_${def.id}_${nowMs.toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
      await adminDb.doc(`users/${uid}/challenges/${def.id}/rounds/${roundId}`).set({
        roundId,
        userId: uid,
        challengeId: def.id,
        challengeName: def.title,
        status: 'open',
        dateKey: todayKey,
        lockedWinner,
        revealMetrics,
        summaryText,
        dataMode: def.dataMode,
        dataSource,
        createdAt: nowIso,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + 10 * 60_000,
      });

      return res.json({
        roundId,
        challengeId: def.id,
        challengeName: def.title,
        question: def.question,
        dataMode: def.dataMode,
        dataSource,
        marketUpdatedAt,
        rewardCrt: def.rewardCrt,
        dailyUsed,
        dailyLimit: def.dailyLimit,
        remainingToday: Math.max(0, def.dailyLimit - dailyUsed),
        createdAtMs: nowMs,
        payload,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MARKET_DATA_UNAVAILABLE') {
        return res.status(503).json({
          error: 'MARKET_DATA_UNAVAILABLE',
          message: 'Live cryptocurrency market prices are temporarily unavailable. Please retry shortly.',
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // Resolve a Market Challenge round atomically in Firestore
  app.post('/api/challenges/resolve', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const def = resolveValidMarketChallenge(req.body?.challengeId);
    const roundId = sanitizeText(req.body?.roundId, 80);
    const rawSelection = sanitizeText(req.body?.selection, 24);

    if (!def) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid market challenge ID.' });
    }
    if (!roundId || !/^[a-zA-Z0-9_-]{8,80}$/.test(roundId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid round ID.' });
    }

    const lower = rawSelection.toLowerCase();
    if (lower !== 'green' && lower !== 'red' && lower !== 'gold') {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Selection must be green, red, or gold.',
      });
    }
    const normalizedSelection = lower;

    if (!checkRateLimit(`mc_resolve:${uid}`, 120, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many submissions. Please wait briefly.',
      });
    }

    try {
      const settleNowMs = Date.now();
      const nowIso = new Date(settleNowMs).toISOString();
      const todayKey = getAfricaLagosDateKey(new Date(settleNowMs));

      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const roundRef = adminDb.doc(`users/${uid}/challenges/${def.id}/rounds/${roundId}`);
        const ledgerDocId = `challenge_${def.id}_${roundId}`;
        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(ledgerDocId);

        const [userSnap, roundSnap, ledgerSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(roundRef),
          tx.get(ledgerRef),
        ]);

        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        if (!roundSnap.exists) throw new Error('ROUND_NOT_FOUND');

        const round = roundSnap.data()!;
        if (round.userId !== uid) throw new Error('FORBIDDEN');
        if (round.status === 'won' || round.status === 'lost' || ledgerSnap.exists) {
          throw new Error('ALREADY_RESOLVED');
        }
        if (settleNowMs > Number(round.expiresAtMs || 0)) {
          throw new Error('ROUND_EXPIRED');
        }

        const data = userSnap.data()!;
        const statsMap = { ...(data.challengeStats || {}) };
        const prevEntry = statsMap[def.id] || {};
        const todayRounds = prevEntry.dateKey === todayKey ? Number(prevEntry.roundsToday || 0) : 0;
        if (todayRounds >= def.dailyLimit) {
          throw new Error('DAILY_LIMIT');
        }

        const lockedWinner = String(round.lockedWinner || '');
        const won = normalizedSelection === lockedWinner;
        const awardedCrt = won ? def.rewardCrt : 0;
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = won ? addCrtExact(prevBalance, def.rewardCrt) : prevBalance;

        const preparedRef =
          won && data.invitedBy
            ? await readReferralCommissionStateTx(tx, {
                referredUid: uid,
                inviterUid: data.invitedBy,
                eligibleAmount: def.rewardCrt,
                sourceEventId: ledgerDocId,
                qualifiesReferral: true,
                description: `5% commission from referred miner ${def.title} win`,
              })
            : null;

        const achMeta = won
          ? await evaluateAchievementsTx(
              tx,
              uid,
              {
                miningActions: data.miningActions || 1,
                tapCount: data.tapCount || 0,
                dailyStreak: data.dailyStreak || 0,
                distinctVisitDays: data.distinctVisitDays || 1,
                successfulReferrals: data.successfulReferrals || 0,
                approvedCommunityMessages: data.approvedCommunityMessages || 0,
                tier: (data.tier as MiningTier) || 'plus2',
                crtBalance: nextBalance,
              },
              existingUnlockedIds,
              nowIso
            )
          : null;

        tx.update(roundRef, {
          status: won ? 'won' : 'lost',
          selectedAnswer: normalizedSelection,
          correctAnswer: lockedWinner,
          awardedCrt,
          resolvedAt: nowIso,
        });

        const nextDailyUsed = todayRounds + 1;
        const nextWins = Number(prevEntry.wins || 0) + (won ? 1 : 0);
        statsMap[def.id] = {
          dateKey: todayKey,
          roundsToday: nextDailyUsed,
          wins: nextWins,
          lastPlayedAt: nowIso,
        };

        const userUpdates: Record<string, unknown> = {
          challengeStats: statsMap,
          updatedAt: FieldValue.serverTimestamp(),
        };

        if (won && achMeta) {
          userUpdates.crtBalance = nextBalance;
          userUpdates.completedAchievementsCount = achMeta.unlockedCount;
          userUpdates.verificationBadgeTier = achMeta.verificationBadgeTier;
        }

        tx.update(userRef, userUpdates);

        if (won) {
          tx.set(ledgerRef, {
            transactionId: ledgerRef.id,
            userId: uid,
            eventType: 'market_challenge_reward',
            challengeId: def.id,
            challengeName: def.title,
            roundId,
            selectedAnswer: normalizedSelection.toUpperCase(),
            correctAnswer: lockedWinner.toUpperCase(),
            rewardAmount: def.rewardCrt,
            amount: def.rewardCrt,
            timestamp: nowIso,
            sourceId: roundId,
            status: 'verified',
            description: `${def.title} Win (Picked ${normalizedSelection.toUpperCase()} · +${def.rewardCrt} CRT)`,
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
          writeReferralCommissionTx(tx, preparedRef, nowIso);
        }

        return {
          roundId,
          challengeId: def.id,
          challengeName: def.title,
          status: won ? ('won' as const) : ('lost' as const),
          won,
          selectedAnswer: normalizedSelection.toUpperCase(),
          correctAnswer: lockedWinner.toUpperCase(),
          awardedCrt,
          crtBalance: nextBalance,
          dailyUsed: nextDailyUsed,
          dailyLimit: def.dailyLimit,
          remainingToday: Math.max(0, def.dailyLimit - nextDailyUsed),
          totalWins: nextWins,
          revealMetrics: round.revealMetrics || {},
          summaryText: String(round.summaryText || ''),
          dataSource: String(round.dataSource || def.dataNotice),
          resolvedAt: nowIso,
        };
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ROUND_NOT_FOUND') {
        return res.status(404).json({ error: 'ROUND_NOT_FOUND', message: 'Challenge round not found.' });
      }
      if (msg === 'FORBIDDEN') {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You cannot settle another user’s round.' });
      }
      if (msg === 'ALREADY_RESOLVED') {
        return res.status(409).json({ error: 'ALREADY_RESOLVED', message: 'This round has already been settled.' });
      }
      if (msg === 'ROUND_EXPIRED') {
        return res.status(410).json({ error: 'ROUND_EXPIRED', message: 'This round expired. Start a new round.' });
      }
      if (msg === 'DAILY_LIMIT') {
        return res.status(429).json({
          error: 'DAILY_CHALLENGE_LIMIT',
          message: `Daily limit (${def.dailyLimit} rounds) reached for ${def.title}.`,
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 4b. Atomic Achievement Reward Claim (one-time per unlocked badge)
  app.post('/api/achievements/claim', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const achievementId = sanitizeText(req.body?.achievementId, 64);
    const ach = ACHIEVEMENTS_CATALOG.find((a) => a.id === achievementId);
    if (!ach) {
      return res.status(404).json({ error: 'ACHIEVEMENT_NOT_FOUND', message: 'Unknown achievement.' });
    }

    const nowIso = new Date().toISOString();
    try {
      const existingAchSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(
        existingAchSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id)
      );

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const achRef = adminDb.doc(`users/${uid}/achievements/${ach.id}`);
        const [userSnap, achSnap] = await Promise.all([tx.get(userRef), tx.get(achRef)]);
        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');

        const achData = achSnap.exists ? achSnap.data()! : null;
        if (achData?.rewardClaimed) {
          throw new Error('ALREADY_CLAIMED');
        }

        const data = userSnap.data()!;
        let progress = 0;
        switch (ach.metric) {
          case 'miningActions':
            progress = data.miningActions || 1;
            break;
          case 'tapCount':
            progress = data.tapCount || 0;
            break;
          case 'dailyStreak':
            progress = data.dailyStreak || 0;
            break;
          case 'distinctVisitDays':
            progress = data.distinctVisitDays || 1;
            break;
          case 'successfulReferrals':
            progress = data.successfulReferrals || 0;
            break;
          case 'approvedCommunityMessages':
            progress = data.approvedCommunityMessages || 0;
            break;
          case 'plus10':
            progress = data.tier === 'plus10' ? 1 : 0;
            break;
          case 'crtBalance':
            progress = data.crtBalance || 0;
            break;
        }

        const isUnlocked = Boolean(achData?.unlocked) || progress >= ach.target;
        if (!isUnlocked) {
          throw new Error('NOT_UNLOCKED');
        }

        // Phase 1 READS ONLY (before evaluateAchievementsTx and any writes)
        const preparedRef = data.invitedBy
          ? await readReferralCommissionStateTx(tx, {
              referredUid: uid,
              inviterUid: data.invitedBy,
              eligibleAmount: ach.rewardCrt,
              sourceEventId: `ach_${ach.id}`,
              qualifiesReferral: true,
              description: `5% commission from referred miner achievement (${ach.name})`,
            })
          : null;

        existingUnlockedIds.add(ach.id);
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, ach.rewardCrt);
        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: data.miningActions || 1,
            tapCount: data.tapCount || 0,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: (data.tier as MiningTier) || 'plus2',
            crtBalance: nextBalance,
          },
          existingUnlockedIds,
          nowIso
        );

        tx.set(
          achRef,
          {
            userId: uid,
            achievementId: ach.id,
            unlocked: true,
            progress: Math.min(progress, ach.target),
            target: ach.target,
            rewardCrt: ach.rewardCrt,
            rewardClaimed: true,
            rewardStatus: 'claimed',
            unlockedAt: achData?.unlockedAt || nowIso,
            claimedAt: nowIso,
          },
          { merge: true }
        );

        tx.update(userRef, {
          crtBalance: nextBalance,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`ach_${ach.id}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: 'achievement_reward',
          amount: ach.rewardCrt,
          timestamp: nowIso,
          sourceId: ach.id,
          status: 'approved',
          description: `Achievement unlocked & claimed: ${ach.name} (+${ach.rewardCrt} CRT)`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return {
          crtBalance: nextBalance,
          rewardCrt: ach.rewardCrt,
          achievementId: ach.id,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
        };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_CLAIMED') {
        return res.status(409).json({ error: 'ALREADY_CLAIMED', message: 'Achievement reward already claimed.' });
      }
      if (msg === 'NOT_UNLOCKED') {
        return res.status(400).json({ error: 'NOT_UNLOCKED', message: 'Achievement is not yet unlocked.' });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 5. Server-validated Task Reward Claim (also pays 5% direct referral commission)
  app.post('/api/tasks/claim', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const taskId = sanitizeText(req.body?.taskId, 64);
    const task = TASKS_CATALOG.find((t) => t.id === taskId);
    if (!task) {
      return res.status(404).json({ error: 'TASK_NOT_FOUND', message: 'Unknown task.' });
    }
    if (task.rewardCrt === null) {
      return res.status(400).json({ error: 'REWARD_NOT_FUNDED', message: 'Task reward awaiting owner budget approval.' });
    }

    const nowIso = new Date().toISOString();
    try {
      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const taskRef = adminDb.doc(`users/${uid}/tasks/${task.id}`);
        const [userSnap, taskSnap] = await Promise.all([tx.get(userRef), tx.get(taskRef)]);
        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        if (taskSnap.exists && taskSnap.data()?.rewardStatus === 'claimed') {
          throw new Error('ALREADY_CLAIMED');
        }

        const data = userSnap.data()!;
        let progress = 0;
        if (task.metric === 'tapCount') progress = data.tapCount || 0;
        else if (task.metric === 'dailyStreak') progress = data.dailyStreak || 0;
        else if (task.metric === 'approvedCommunityMessages') progress = data.approvedCommunityMessages || 0;
        else if (task.metric === 'successfulReferrals') progress = data.successfulReferrals || 0;
        else if (task.metric === 'tourCompleted') progress = data.tourCompleted ? 1 : 0;

        if (progress < task.target) {
          throw new Error('NOT_ELIGIBLE');
        }

        const preparedRef = data.invitedBy
          ? await readReferralCommissionStateTx(tx, {
              referredUid: uid,
              inviterUid: data.invitedBy,
              eligibleAmount: task.rewardCrt!,
              sourceEventId: `task_${task.id}`,
              qualifiesReferral: true,
              description: `5% commission from referred miner task (${task.title})`,
            })
          : null;

        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, task.rewardCrt!);
        tx.set(taskRef, {
          userId: uid,
          taskId: task.id,
          progress: task.target,
          completed: true,
          rewardStatus: 'claimed',
          claimedAt: nowIso,
        });
        tx.update(userRef, {
          crtBalance: nextBalance,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`task_${task.id}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: 'task_reward',
          amount: task.rewardCrt,
          timestamp: nowIso,
          sourceId: task.id,
          status: 'approved',
          description: `Task completed: ${task.title}`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return { crtBalance: nextBalance, rewardCrt: task.rewardCrt, taskId: task.id };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_CLAIMED') return res.status(409).json({ error: 'ALREADY_CLAIMED', message: 'Task already claimed.' });
      if (msg === 'NOT_ELIGIBLE') return res.status(400).json({ error: 'NOT_ELIGIBLE', message: 'Task requirement not yet met.' });
      return handleFirestoreAdminError(err, res);
    }
  });

  // 6. Immutable one-time Referral Attribution
  app.post('/api/referral/apply', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const code = sanitizeText(req.body?.code, 24).toUpperCase();
    if (!code || !/^[A-Z0-9_-]{4,24}$/.test(code)) {
      return res.status(400).json({ error: 'INVALID_CODE', message: 'Invalid referral code format.' });
    }

    const nowIso = new Date().toISOString();
    try {
      const inviterQuery = await adminDb
        .collection('users')
        .where('referralCode', '==', code)
        .limit(1)
        .get();

      if (inviterQuery.empty) {
        return res.status(404).json({ error: 'CODE_NOT_FOUND', message: 'Referral code not found.' });
      }
      const inviterDoc = inviterQuery.docs[0];
      const inviterUid = inviterDoc.id;

      if (inviterUid === uid) {
        return res.status(400).json({ error: 'SELF_REFERRAL', message: 'Self-referrals are not permitted.' });
      }

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const inviterRef = adminDb.doc(`users/${inviterUid}`);
        const [userSnap, inviterSnap] = await Promise.all([tx.get(userRef), tx.get(inviterRef)]);
        if (!userSnap.exists || !inviterSnap.exists) throw new Error('PROFILE_NOT_FOUND');

        const userData = userSnap.data()!;
        const inviterData = inviterSnap.data()!;
        if (userData.invitedBy) throw new Error('ALREADY_ATTRIBUTED');
        if (inviterData.invitedBy === uid) throw new Error('REFERRAL_LOOP');

        tx.update(userRef, {
          invitedBy: inviterUid,
          referralAttributedAt: nowIso,
          updatedAt: FieldValue.serverTimestamp(),
        });

        tx.update(inviterRef, {
          invitedCount: (inviterData.invitedCount || 0) + 1,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const refDoc = adminDb.doc(`users/${inviterUid}/referrals/${uid}`);
        tx.set(refDoc, {
          inviterUid,
          referredUid: uid,
          referredName: userData.displayName || `Miner ${uid.slice(0, 6)}`,
          status: 'pending',
          eligibleEarnings: 0,
          commissionEarned: 0,
          createdAt: nowIso,
        });

        return { inviterUid, inviterCode: code, attributedAt: nowIso };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_ATTRIBUTED') return res.status(409).json({ error: 'ALREADY_ATTRIBUTED', message: 'Inviter already assigned (immutable).' });
      if (msg === 'REFERRAL_LOOP') return res.status(400).json({ error: 'REFERRAL_LOOP', message: 'Mutual referral loops are blocked.' });
      return handleFirestoreAdminError(err, res);
    }
  });

  // 7. Community Feed & Proposals / Polls
  app.get('/api/community/feed', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const rawLimit = Number(req.query?.limit || 50);
    const msgLimit = Number.isFinite(rawLimit) ? Math.min(150, Math.max(10, Math.floor(rawLimit))) : 50;
    try {
      let msgDocs: FirebaseFirestore.QueryDocumentSnapshot[];
      try {
        const msgSnap = await adminDb
          .collection('communityMessages')
          .where('moderationStatus', '==', 'approved')
          .orderBy('createdAt', 'desc')
          .limit(msgLimit)
          .get();
        msgDocs = msgSnap.docs;
      } catch (indexErr: any) {
        const errMsg = indexErr instanceof Error ? indexErr.message : String(indexErr);
        if (!errMsg.includes('FAILED_PRECONDITION') && !errMsg.includes('requires an index')) {
          throw indexErr;
        }
        const fallbackSnap = await adminDb
          .collection('communityMessages')
          .orderBy('createdAt', 'desc')
          .limit(Math.min(300, msgLimit * 3))
          .get();
        msgDocs = fallbackSnap.docs
          .filter((d) => d.data().moderationStatus === 'approved')
          .slice(0, msgLimit);
      }

      const [pollsSnap, blockedSnap] = await Promise.all([
        adminDb.collection('polls').orderBy('createdAt', 'desc').limit(20).get(),
        adminDb.collection(`users/${uid}/blockedUsers`).get(),
      ]);

      const blockedSet = new Set(blockedSnap.docs.map((d) => d.id));
      const rawMessages = msgDocs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((m: any) => !blockedSet.has(m.authorUid));
      const messages = await hydrateMessageAuthors(rawMessages);

      const nowMs = Date.now();
      const polls = await Promise.all(
        pollsSnap.docs.map(async (p) => {
          const d = p.data() as any;
          const voteDoc = await adminDb.doc(`polls/${p.id}/votes/${uid}`).get();
          const lifecycle = computePollLifecycleStatus(d, nowMs);
          return {
            id: p.id,
            ...d,
            title: d.title || d.question,
            description: d.description || '',
            opensAt: d.opensAt || d.createdAt,
            closesAt: d.closesAt || '',
            status: lifecycle,
            myVoteOptionId: voteDoc.exists ? voteDoc.data()?.optionId : null,
          };
        })
      );

      return res.json({
        messages,
        polls,
        openaiModerationConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 7a. Real-time Server-Sent Events (SSE) Community Chat Stream backed by Admin SDK onSnapshot
  app.get('/api/community/stream', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const rawLimit = Number(req.query?.limit || 80);
    const msgLimit = Number.isFinite(rawLimit) ? Math.min(150, Math.max(20, Math.floor(rawLimit))) : 80;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    let latestMessages: any[] = [];
    let blockedSet = new Set<string>();
    let closed = false;

    const pushSnapshot = async () => {
      if (closed) return;
      const filtered = latestMessages.filter(
        (m) => m.moderationStatus === 'approved' && !blockedSet.has(m.authorUid)
      );
      const hydrated = await hydrateMessageAuthors(filtered);
      if (closed) return;
      const payload = JSON.stringify({ messages: hydrated, serverTime: new Date().toISOString() });
      res.write(`event: messages\ndata: ${payload}\n\n`);
    };

    const unsubMsgs = adminDb
      .collection('communityMessages')
      .orderBy('createdAt', 'desc')
      .limit(Math.min(300, msgLimit * 2))
      .onSnapshot(
        (snap) => {
          latestMessages = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .slice(0, msgLimit);
          pushSnapshot();
        },
        (err) => {
          if (!closed) {
            res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
          }
        }
      );

    const unsubBlocked = adminDb
      .collection(`users/${uid}/blockedUsers`)
      .onSnapshot(
        (snap) => {
          blockedSet = new Set(snap.docs.map((d) => d.id));
          pushSnapshot();
        },
        () => {}
      );

    const keepalive = setInterval(() => {
      if (!closed) res.write(': keepalive\n\n');
    }, 25_000);

    req.on('close', () => {
      closed = true;
      clearInterval(keepalive);
      unsubMsgs();
      unsubBlocked();
    });
  });

  // 7b. Community Vote Proposals list
  app.get('/api/community/polls', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const pollsSnap = await adminDb.collection('polls').orderBy('createdAt', 'desc').limit(30).get();
      const nowMs = Date.now();
      const polls = await Promise.all(
        pollsSnap.docs.map(async (p) => {
          const d = p.data() as any;
          const voteDoc = await adminDb.doc(`polls/${p.id}/votes/${uid}`).get();
          const lifecycle = computePollLifecycleStatus(d, nowMs);
          const options = Array.isArray(d.options) ? d.options : [];
          const totalVotes = options.reduce((sum: number, o: any) => sum + (o.votes || 0), 0);
          return {
            id: p.id,
            ...d,
            title: d.title || d.question,
            description: d.description || '',
            opensAt: d.opensAt || d.createdAt,
            closesAt: d.closesAt || '',
            status: lifecycle,
            totalVotes,
            myVoteOptionId: voteDoc.exists ? voteDoc.data()?.optionId : null,
          };
        })
      );
      return res.json({ polls });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 8. Community Message + Thread + 3-image/day limit + Anti-Spam + AI Moderation
  app.post('/api/community/message', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    if (!checkRateLimit(`chat:${uid}`, 6, 30_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Anti-spam: Please wait a few seconds before posting again.',
      });
    }

    const text = sanitizeText(req.body?.text, 1000);
    const parentId = sanitizeText(req.body?.parentId, 128);
    const rawReqId = sanitizeText(req.body?.clientRequestId, 80);
    const clientRequestId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawReqId) ? rawReqId : '';
    const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';

    if (!text) {
      return res.status(400).json({ error: 'EMPTY_MESSAGE', message: 'Message text is required.' });
    }

    if (clientRequestId) {
      const existingSnap = await adminDb
        .doc(`communityMessages/msg_${uid}_${clientRequestId}`)
        .get()
        .catch(() => null);
      if (existingSnap?.exists) {
        return res.json({
          id: existingSnap.id,
          ...existingSnap.data(),
          deduplicated: true,
        });
      }
    }

    const normalized = text.toLowerCase().replace(/\s+/g, ' ');
    const prevPost = recentChatTexts.get(uid);
    if (prevPost && prevPost.text === normalized && Date.now() - prevPost.ts < 60_000) {
      return res.status(429).json({
        error: 'DUPLICATE_SPAM',
        message: 'Duplicate repeated message blocked by anti-spam protection.',
      });
    }
    recentChatTexts.set(uid, { text: normalized, ts: Date.now() });

    if (imageUrl) {
      const validStorageUrl =
        imageUrl.startsWith('https://firebasestorage.googleapis.com/v0/b/coins-rise.firebasestorage.app/') &&
        imageUrl.includes(`communityUploads%2F${uid}%2F`) &&
        imageUrl.length <= 1024;
      if (!validStorageUrl) {
        return res.status(400).json({
          error: 'INVALID_IMAGE_URL',
          message: 'Image URL must originate from your verified Coins Rise Storage upload folder.',
        });
      }
    }

    if (imageDataUrl) {
      const validMime = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(imageDataUrl);
      if (!validMime || imageDataUrl.length > 210_000) {
        return res.status(400).json({
          error: 'INVALID_IMAGE',
          message: 'Images must be PNG, JPEG, or WebP and under 150KB.',
        });
      }
    }

    const hasImageAttachment = Boolean(imageUrl || imageDataUrl);
    const now = new Date();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);

    try {
      const mod = await moderateContentServer(text);
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        const userData = userSnap.data()!;

        let uploadCount = userData.dailyImageUploadDate === todayKey ? userData.dailyImageUploadCount || 0 : 0;
        if (hasImageAttachment) {
          if (uploadCount >= MAX_COMMUNITY_IMAGES_PER_DAY) {
            throw new Error('IMAGE_DAILY_CAP');
          }
          uploadCount += 1;
        }

        const msgRef = clientRequestId
          ? adminDb.doc(`communityMessages/msg_${uid}_${clientRequestId}`)
          : adminDb.collection('communityMessages').doc();
        if (clientRequestId) {
          const dupSnap = await tx.get(msgRef);
          if (dupSnap.exists) {
            return {
              id: dupSnap.id,
              ...dupSnap.data(),
              deduplicated: true,
            };
          }
        }
        const authorCountry = getCountryByCode(userData.countryCode);
        const msgPayload = {
          authorUid: uid,
          authorName: userData.displayName || `Miner ${uid.slice(0, 6)}`,
          authorTier: (userData.tier as MiningTier) || 'plus2',
          authorPhotoUrl: req.user!.picture || '',
          authorAvatarId: userData.avatarId || DEFAULT_AVATAR_ID,
          authorCountryCode: userData.countryCode || '',
          authorCountryFlag: authorCountry?.flag || '',
          authorVerificationBadge: (userData.verificationBadgeTier as VerificationBadgeTier) || '',
          parentId: parentId || '',
          clientRequestId: clientRequestId || '',
          text,
          imageUrl: imageUrl || '',
          imageDataUrl: imageDataUrl || '',
          reactions: {},
          moderationStatus: mod.status,
          moderationReason: mod.reason || '',
          reportCount: 0,
          createdAt: nowIso,
        };
        tx.set(msgRef, msgPayload);

        const nextApprovedCount =
          (userData.approvedCommunityMessages || 0) + (mod.status === 'approved' ? 1 : 0);

        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: userData.miningActions || 1,
            tapCount: userData.tapCount || 0,
            dailyStreak: userData.dailyStreak || 0,
            distinctVisitDays: userData.distinctVisitDays || 1,
            successfulReferrals: userData.successfulReferrals || 0,
            approvedCommunityMessages: nextApprovedCount,
            tier: (userData.tier as MiningTier) || 'plus2',
            crtBalance: userData.crtBalance || 0,
          },
          existingUnlockedIds,
          nowIso
        );

        tx.update(userRef, {
          approvedCommunityMessages: nextApprovedCount,
          dailyImageUploadCount: uploadCount,
          dailyImageUploadDate: todayKey,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: FieldValue.serverTimestamp(),
        });

        return {
          id: msgRef.id,
          ...msgPayload,
          remainingImagesToday: MAX_COMMUNITY_IMAGES_PER_DAY - uploadCount,
        };
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'IMAGE_DAILY_CAP') {
        return res.status(429).json({
          error: 'IMAGE_DAILY_CAP',
          message: 'Maximum 3 image uploads per user per day reached.',
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 9. Community Emoji Reaction (strictly ONE reaction per user per message)
  app.post('/api/community/react', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const messageId = sanitizeText(req.body?.messageId, 128);
    const emoji = sanitizeText(req.body?.emoji, 8);
    const allowedEmojis = ['🔥', '⛏️', '🪙', '👍', '🚀'];
    if (!messageId || !allowedEmojis.includes(emoji)) {
      return res.status(400).json({ error: 'INVALID_REACTION', message: 'Unsupported reaction.' });
    }
    try {
      const outcome = await adminDb.runTransaction(async (tx) => {
        const msgRef = adminDb.doc(`communityMessages/${messageId}`);
        const snap = await tx.get(msgRef);
        if (!snap.exists) throw new Error('MESSAGE_NOT_FOUND');
        const data = snap.data()!;
        const rawReactions = (data.reactions || {}) as Record<string, unknown>;
        const cleaned: Record<string, string[]> = {};

        for (const key of allowedEmojis) {
          const list = Array.isArray(rawReactions[key]) ? (rawReactions[key] as unknown[]) : [];
          cleaned[key] = Array.from(
            new Set(list.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0))
          );
        }

        const wasAlreadySelected = cleaned[emoji].includes(uid);
        for (const key of allowedEmojis) {
          cleaned[key] = cleaned[key].filter((u) => u !== uid);
        }

        if (!wasAlreadySelected) {
          cleaned[emoji] = [...cleaned[emoji], uid];
        }

        tx.update(msgRef, { reactions: cleaned });
        return {
          reactions: cleaned,
          myReaction: wasAlreadySelected ? null : emoji,
        };
      });
      return res.json({ messageId, reactions: outcome.reactions, myReaction: outcome.myReaction });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MESSAGE_NOT_FOUND') {
        return res.status(404).json({ error: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 10. Community Report (sends to moderation review queue without deleting/hiding message)
  app.post('/api/community/report', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const messageId = sanitizeText(req.body?.messageId, 128);
    const reason = sanitizeText(req.body?.reason, 240);
    if (!messageId || !reason) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Message ID and reason required.' });
    }
    try {
      const nowIso = new Date().toISOString();
      const reportDocId = `rep_${sanitizeDocIdSegment(uid, 40)}_${sanitizeDocIdSegment(messageId, 60)}`;
      await adminDb.runTransaction(async (tx) => {
        const msgRef = adminDb.doc(`communityMessages/${messageId}`);
        const reportRef = adminDb.doc(`communityReports/${reportDocId}`);
        const [msgSnap, reportSnap] = await Promise.all([tx.get(msgRef), tx.get(reportRef)]);
        if (!msgSnap.exists) throw new Error('MESSAGE_NOT_FOUND');
        if (reportSnap.exists) throw new Error('ALREADY_REPORTED');
        const msgData = msgSnap.data()!;
        if (msgData.authorUid === uid) throw new Error('CANNOT_REPORT_OWN');

        tx.set(reportRef, {
          reporterUid: uid,
          messageId,
          targetAuthorUid: msgData.authorUid || '',
          reason,
          status: 'open',
          createdAt: nowIso,
        });
        tx.update(msgRef, {
          reportCount: (Number(msgData.reportCount) || 0) + 1,
        });
      });
      return res.json({ reported: true, messageId });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MESSAGE_NOT_FOUND') {
        return res.status(404).json({ error: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
      }
      if (msg === 'ALREADY_REPORTED') {
        return res.status(409).json({
          error: 'ALREADY_REPORTED',
          message: 'You have already reported this message for moderator review.',
        });
      }
      if (msg === 'CANNOT_REPORT_OWN') {
        return res.status(400).json({
          error: 'CANNOT_REPORT_OWN',
          message: 'You cannot report your own message.',
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 10b. Edit Own Community Message
  app.patch('/api/community/message/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const messageId = sanitizeText(req.params.id, 128);
    const newText = sanitizeText(req.body?.text, 1000);
    if (!messageId || !newText) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Message ID and updated text are required.' });
    }
    try {
      const msgRef = adminDb.doc(`communityMessages/${messageId}`);
      const snap = await msgRef.get();
      if (!snap.exists) return res.status(404).json({ error: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
      const data = snap.data()!;
      const adminCaller = await isUserAdmin(req.user, uid);
      if (data.authorUid !== uid && !adminCaller) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You can only edit your own messages.' });
      }
      const mod = await moderateContentServer(newText);
      const nowIso = new Date().toISOString();
      await msgRef.update({
        text: newText,
        moderationStatus: mod.status,
        moderationReason: mod.reason || '',
        editedAt: nowIso,
      });
      return res.json({ id: messageId, text: newText, moderationStatus: mod.status, editedAt: nowIso });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 10c. Delete Own Community Message OR Admin Delete Any User Message + Uploaded Image
  app.delete('/api/community/message/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const messageId = sanitizeText(req.params.id, 128);
    if (!messageId) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Message ID is required.' });
    }
    try {
      const msgRef = adminDb.doc(`communityMessages/${messageId}`);
      const snap = await msgRef.get();
      if (!snap.exists) return res.status(404).json({ error: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
      const data = snap.data()!;
      const adminCaller = await isUserAdmin(req.user, uid);
      if (data.authorUid !== uid && !adminCaller) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You can only delete your own messages.' });
      }

      if (data.imageUrl) {
        await deleteStorageUrlIfOwned(data.imageUrl);
      }

      const repliesSnap = await adminDb
        .collection('communityMessages')
        .where('parentId', '==', messageId)
        .get();
      for (const rDoc of repliesSnap.docs) {
        const rData = rDoc.data();
        if (rData.imageUrl) await deleteStorageUrlIfOwned(rData.imageUrl);
        await rDoc.ref.delete();
      }

      await msgRef.delete();

      if (adminCaller && data.authorUid !== uid) {
        await adminDb.collection('auditLogs').add({
          adminUid: uid,
          action: 'ADMIN_DELETE_MESSAGE',
          messageId,
          targetAuthorUid: data.authorUid || '',
          hadImage: Boolean(data.imageUrl || data.imageDataUrl),
          createdAt: new Date().toISOString(),
        });
      }

      return res.json({ deleted: true, id: messageId, deletedByAdmin: adminCaller && data.authorUid !== uid });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 10d. Admin or Owner: Remove Uploaded Image from a Community Message
  app.delete('/api/community/message/:id/image', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const messageId = sanitizeText(req.params.id, 128);
    if (!messageId) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Message ID is required.' });
    }
    try {
      const msgRef = adminDb.doc(`communityMessages/${messageId}`);
      const snap = await msgRef.get();
      if (!snap.exists) return res.status(404).json({ error: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
      const data = snap.data()!;
      const adminCaller = await isUserAdmin(req.user, uid);
      if (data.authorUid !== uid && !adminCaller) {
        return res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only the author or an administrator can delete uploaded images.',
        });
      }

      if (data.imageUrl) {
        await deleteStorageUrlIfOwned(data.imageUrl);
      }
      await msgRef.update({
        imageUrl: '',
        imageDataUrl: '',
        editedAt: new Date().toISOString(),
      });

      if (adminCaller && data.authorUid !== uid) {
        await adminDb.collection('auditLogs').add({
          adminUid: uid,
          action: 'ADMIN_DELETE_MESSAGE_IMAGE',
          messageId,
          targetAuthorUid: data.authorUid || '',
          createdAt: new Date().toISOString(),
        });
      }

      return res.json({ removedImage: true, id: messageId });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 11. Poll / Proposal Vote (1 account / 1 vote server-enforced)
  app.post('/api/community/poll/vote', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const pollId = sanitizeText(req.body?.pollId, 128);
    const optionId = sanitizeText(req.body?.optionId, 64);
    if (!pollId || !optionId) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Poll ID and option ID required.' });
    }
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    try {
      const result = await adminDb.runTransaction(async (tx) => {
        const pollRef = adminDb.doc(`polls/${pollId}`);
        const voteRef = adminDb.doc(`polls/${pollId}/votes/${uid}`);
        const [pollSnap, voteSnap] = await Promise.all([tx.get(pollRef), tx.get(voteRef)]);
        if (!pollSnap.exists) throw new Error('POLL_NOT_FOUND');
        const pollData = pollSnap.data()!;
        const lifecycle = computePollLifecycleStatus(pollData, nowMs);
        if (lifecycle === 'closed') {
          throw new Error('POLL_CLOSED');
        }
        if (lifecycle === 'upcoming') {
          throw new Error('POLL_UPCOMING');
        }
        if (voteSnap.exists && !pollData.allowVoteChange) {
          throw new Error('ALREADY_VOTED');
        }
        const options = (pollData.options || []) as Array<{ id: string; label: string; votes: number }>;
        if (!options.some((o) => o.id === optionId)) throw new Error('INVALID_OPTION');

        const previousOptionId = voteSnap.exists ? voteSnap.data()?.optionId : null;
        const nextOptions = options.map((o) => {
          let count = o.votes || 0;
          if (previousOptionId && o.id === previousOptionId) count = Math.max(0, count - 1);
          if (o.id === optionId) count += 1;
          return { ...o, votes: count };
        });

        tx.update(pollRef, { options: nextOptions });
        tx.set(voteRef, { voterUid: uid, optionId, votedAt: nowIso });
        return { pollId, options: nextOptions, myVoteOptionId: optionId };
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_VOTED') {
        return res.status(409).json({ error: 'ALREADY_VOTED', message: 'One vote per account is enforced.' });
      }
      if (msg === 'POLL_UPCOMING') {
        return res.status(400).json({
          error: 'POLL_UPCOMING',
          message: 'Voting has not opened yet for this proposal.',
        });
      }
      if (msg === 'POLL_CLOSED') {
        return res.status(400).json({ error: 'POLL_CLOSED', message: 'Voting for this proposal is closed.' });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 12. CoinGecko Crypto Market Proxy (uses COINGECKO_API_KEY if configured, or CoinGecko public REST API)
  app.get('/api/market/assets', async (req: Request, res: Response) => {
    const apiKey = process.env.COINGECKO_API_KEY?.trim();
    const forceRefresh = req.query?.refresh === '1' || req.query?.refresh === 'true';

    if (!forceRefresh && marketCache && Date.now() - marketCache.fetchedAt < 60_000) {
      return res.json({
        configured: true,
        setupRequired: false,
        cached: true,
        sourceMode: apiKey ? 'api_key' : 'public_api',
        updatedAt: new Date(marketCache.fetchedAt).toISOString(),
        assets: marketCache.assets,
      });
    }

    try {
      const ids = MARKET_ASSET_IDS.join(',');
      const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
        ids
      )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      let resp = await fetch(url, {
        headers: {
          accept: 'application/json',
          ...(apiKey ? { 'x-cg-demo-api-key': apiKey } : {}),
        },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (apiKey && (resp.status === 401 || resp.status === 403 || resp.status === 400)) {
        const proUrl = `https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
          ids
        )}&order=market_cap_desc&per_page=10&page=1&sparkline=true&price_change_percentage=24h`;
        resp = await fetch(proUrl, {
          headers: {
            accept: 'application/json',
            'x-cg-pro-api-key': apiKey,
          },
        });
      }

      if (apiKey && !resp.ok) {
        resp = await fetch(url, {
          headers: { accept: 'application/json' },
        });
      }

      if (!resp.ok) {
        if (marketCache?.assets?.length) {
          return res.json({
            configured: true,
            setupRequired: false,
            cached: true,
            stale: true,
            sourceMode: apiKey ? 'api_key' : 'public_api',
            updatedAt: new Date(marketCache.fetchedAt).toISOString(),
            assets: marketCache.assets,
          });
        }
        return res.status(502).json({
          configured: Boolean(apiKey),
          setupRequired: false,
          error: 'COINGECKO_UPSTREAM_ERROR',
          message:
            resp.status === 429
              ? 'CoinGecko public API rate limit temporarily reached. Please wait a moment and click Refresh Prices.'
              : `CoinGecko API returned HTTP ${resp.status}. Please retry shortly.`,
          assets: [],
        });
      }

      const assets = (await resp.json()) as any[];
      marketCache = { fetchedAt: Date.now(), assets };
      return res.json({
        configured: true,
        setupRequired: false,
        cached: false,
        updatedAt: new Date(marketCache.fetchedAt).toISOString(),
        assets,
      });
    } catch (err) {
      if (marketCache?.assets?.length) {
        return res.json({
          configured: true,
          setupRequired: false,
          cached: true,
          stale: true,
          updatedAt: new Date(marketCache.fetchedAt).toISOString(),
          assets: marketCache.assets,
        });
      }
      return res.status(502).json({
        configured: true,
        setupRequired: false,
        error: 'COINGECKO_FETCH_FAILED',
        message: err instanceof Error ? err.message : 'Unable to reach CoinGecko.',
        assets: [],
      });
    }
  });

  // 12b. Public Real OHLC Candles Proxy (Coinbase Exchange + CoinGecko fallback) for built-in cross-browser chart
  const marketCandlesCache = new Map<string, { fetchedAt: number; candles: Array<{ time: number; open: number; high: number; low: number; close: number; volume: number }> }>();
  const COINBASE_CANDLE_PRODUCTS: Record<string, string> = {
    bitcoin: 'BTC-USD',
    ethereum: 'ETH-USD',
    solana: 'SOL-USD',
    litecoin: 'LTC-USD',
    ripple: 'XRP-USD',
    dogecoin: 'DOGE-USD',
    tether: 'USDT-USD',
    'usd-coin': 'USDC-USD',
  };
  const GRANULARITY_MAP: Record<string, { coinbase: number; cgDays: string }> = {
    '15': { coinbase: 900, cgDays: '1' },
    '60': { coinbase: 3600, cgDays: '7' },
    '240': { coinbase: 21600, cgDays: '14' },
    D: { coinbase: 86400, cgDays: '30' },
    W: { coinbase: 86400, cgDays: '90' },
  };

  app.get('/api/market/candles', async (req: Request, res: Response) => {
    const rawCoin = String(req.query?.coin || 'bitcoin').toLowerCase().trim();
    const coin = (MARKET_ASSET_IDS as readonly string[]).includes(rawCoin) ? rawCoin : 'bitcoin';
    const rawInterval = String(req.query?.interval || '60').trim();
    const mapping = GRANULARITY_MAP[rawInterval] || GRANULARITY_MAP['60'];
    const cacheKey = `${coin}:${rawInterval}`;
    const existing = marketCandlesCache.get(cacheKey);

    if (existing && Date.now() - existing.fetchedAt < 60_000) {
      return res.json({ coin, interval: rawInterval, cached: true, source: existing.candles.length ? 'cached' : 'empty', candles: existing.candles });
    }

    const limitBars = rawInterval === 'W' ? 60 : 48;
    const coinbaseProduct = COINBASE_CANDLE_PRODUCTS[coin];

    // Primary: Coinbase Exchange public candles (no API key required)
    if (coinbaseProduct) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const resp = await fetch(
          `https://api.exchange.coinbase.com/products/${encodeURIComponent(coinbaseProduct)}/candles?granularity=${mapping.coinbase}`,
          {
            headers: { accept: 'application/json', 'user-agent': 'CoinsRise/1.0' },
            signal: controller.signal,
          }
        ).finally(() => clearTimeout(timer));

        if (resp.ok) {
          const raw = (await resp.json()) as number[][];
          if (Array.isArray(raw) && raw.length > 0) {
            const candles = raw
              .slice(0, limitBars)
              .reverse()
              .filter((r) => Array.isArray(r) && r.length >= 5)
              .map(([time, low, high, open, close, volume]) => ({
                time: Number(time) * 1000,
                low: Number(low),
                high: Number(high),
                open: Number(open),
                close: Number(close),
                volume: Number(volume || 0),
              }))
              .filter((c) => c.open > 0 && c.high > 0 && c.low > 0 && c.close > 0);
            if (candles.length >= 6) {
              marketCandlesCache.set(cacheKey, { fetchedAt: Date.now(), candles });
              return res.json({ coin, interval: rawInterval, cached: false, source: 'coinbase', candles });
            }
          }
        }
      } catch {
        // Fall through to CoinGecko OHLC
      }
    }

    // Fallback: CoinGecko public OHLC
    try {
      const apiKey = process.env.COINGECKO_API_KEY?.trim();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const resp = await fetch(
        `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coin)}/ohlc?vs_currency=usd&days=${mapping.cgDays}`,
        {
          headers: {
            accept: 'application/json',
            ...(apiKey ? { 'x-cg-demo-api-key': apiKey } : {}),
          },
          signal: controller.signal,
        }
      ).finally(() => clearTimeout(timer));

      if (resp.ok) {
        const raw = (await resp.json()) as number[][];
        if (Array.isArray(raw) && raw.length > 0) {
          const candles = raw
            .slice(-limitBars)
            .filter((r) => Array.isArray(r) && r.length >= 5)
            .map(([time, open, high, low, close]) => ({
              time: Number(time),
              open: Number(open),
              high: Number(high),
              low: Number(low),
              close: Number(close),
              volume: 0,
            }));
          if (candles.length >= 4) {
            marketCandlesCache.set(cacheKey, { fetchedAt: Date.now(), candles });
            return res.json({ coin, interval: rawInterval, cached: false, source: 'coingecko', candles });
          }
        }
      }
    } catch {
      // handled below
    }

    if (existing?.candles?.length) {
      return res.json({ coin, interval: rawInterval, cached: true, stale: true, source: 'cache', candles: existing.candles });
    }
    return res.status(502).json({
      coin,
      interval: rawInterval,
      error: 'CANDLES_UNAVAILABLE',
      message: 'Live candlestick feed is temporarily unavailable. Please retry in a moment.',
      candles: [],
    });
  });

  // 13. $5 Plus 10 Payment Intent & Verified Webhook
  app.post('/api/payments/create-intent', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const providerKey = process.env.PAYMENT_PROVIDER_KEY?.trim();
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    const nowIso = new Date().toISOString();

    if (!providerKey || !webhookSecret) {
      return res.status(503).json({
        configured: false,
        setupRequired: true,
        requiredSecrets: ['PAYMENT_PROVIDER_KEY', 'PAYMENT_WEBHOOK_SECRET'],
        webhookEndpoint: '/api/payments/webhook',
        message:
          'Payment provider credentials are not yet configured. Add PAYMENT_PROVIDER_KEY and PAYMENT_WEBHOOK_SECRET in server Secrets and point your provider webhook to /api/payments/webhook.',
      });
    }

    try {
      const intentRef = adminDb.collection(`users/${uid}/paymentIntents`).doc();
      await intentRef.set({
        userId: uid,
        amountUsd: 5,
        currency: 'USD',
        targetTier: 'plus10',
        status: 'pending',
        providerReference: `cr_p10_${intentRef.id}`,
        createdAt: nowIso,
      });
      return res.json({
        configured: true,
        intentId: intentRef.id,
        amountUsd: 5,
        status: 'pending',
        providerReference: `cr_p10_${intentRef.id}`,
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/payments/webhook', async (req: Request, res: Response) => {
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return res.status(503).json({ error: 'PAYMENT_WEBHOOK_NOT_CONFIGURED' });
    }

    const sig = String(req.headers['x-coinsrise-signature'] || req.headers['stripe-signature'] || '');
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');

    if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return res.status(401).json({ error: 'INVALID_SIGNATURE' });
    }

    const uid = sanitizeText(req.body?.userId, 128);
    const providerRef = sanitizeText(req.body?.providerReference, 160);
    const amountUsd = Number(req.body?.amountUsd || 0);
    if (!uid || !providerRef || amountUsd < 5) {
      return res.status(400).json({ error: 'INVALID_PAYMENT_PAYLOAD' });
    }

    const nowIso = new Date().toISOString();
    try {
      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      await adminDb.runTransaction(async (tx) => {
        const receiptRef = adminDb.doc(`users/${uid}/paymentIntents/${providerRef}`);
        const receiptSnap = await tx.get(receiptRef);
        if (receiptSnap.exists && receiptSnap.data()?.status === 'verified') {
          return;
        }

        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) throw new Error('USER_NOT_FOUND');
        const userData = userSnap.data()!;

        const settlement = calculateMiningSettlement(userData, Date.now());
        const prevBalance = Number(userData.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, settlement.accruedCrt);
        const nextAccumulatedMining = addCrtExact(
          Number(userData.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );

        tx.set(
          receiptRef,
          {
            userId: uid,
            amountUsd: 5,
            status: 'verified',
            providerReference: providerRef,
            verifiedAt: nowIso,
            createdAt: receiptSnap.exists ? receiptSnap.data()?.createdAt : nowIso,
          },
          { merge: true }
        );

        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: userData.miningActions || 1,
            tapCount: userData.tapCount || 0,
            dailyStreak: userData.dailyStreak || 0,
            distinctVisitDays: userData.distinctVisitDays || 1,
            successfulReferrals: userData.successfulReferrals || 0,
            approvedCommunityMessages: userData.approvedCommunityMessages || 0,
            tier: 'plus10',
            crtBalance: nextBalance,
          },
          existingUnlockedIds,
          nowIso
        );

        tx.update(userRef, {
          crtBalance: nextBalance,
          tier: 'plus10',
          miningRatePerSec: TIER_CONFIG.plus10.ratePerSec,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          miningStatus: 'active',
          miningProgression: buildMiningProgression({
            tier: 'plus10',
            miningStartedAt: userData.miningStartedAt || userData.createdAt || nowIso,
            plus5UnlockedAt: userData.plus5UnlockedAt || '',
            plus10UpgradedAt: nowIso,
          }),
          plus10UpgradedAt: nowIso,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: FieldValue.serverTimestamp(),
        });

        if (settlement.accruedCrt >= 0.000000001) {
          const autoLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(autoLedgerRef, {
            transactionId: autoLedgerRef.id,
            userId: uid,
            eventType: 'auto_mining',
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_before_plus10_${providerRef}`,
            status: 'approved',
            description: 'Pre-upgrade automatic mining settlement',
            previousBalance: prevBalance,
            newBalance: nextBalance,
            balanceAfter: nextBalance,
          });
        }

        const ledgerRef = adminDb.collection(`users/${uid}/ledger`).doc(`plus10_${providerRef}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: 'upgrade_payment',
          amount: 0,
          timestamp: nowIso,
          sourceId: providerRef,
          status: 'approved',
          description: `Verified $5 Plus 10 upgrade payment activated (${TIER_CONFIG.plus10.ratePerSec.toFixed(9)} CRT/sec)`,
          previousBalance: nextBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });
      });

      return res.json({ verified: true, providerReference: providerRef });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 14. Redeem Request (Strictly PayPal Bank & PayPal Gift Card, min 10,000 CRT)
  const ALLOWED_REDEMPTION_METHODS = new Set<RedemptionMethod>([
    'paypal_bank',
    'paypal_gift_card',
  ]);
  const ALLOWED_REDEMPTION_STATUSES = new Set<RedemptionStatus>([
    'Pending',
    'Under Review',
    'Approved',
    'Processing',
    'Completed',
    'Rejected',
  ]);
  const FORBIDDEN_CREDENTIAL_FIELDS = [
    'password',
    'paypalPassword',
    'loginPassword',
    'pin',
    'cvv',
    'cardNumber',
    'secret',
  ];

  function maskEmailForRecord(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return '***';
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain}`;
  }

  function sanitizeRequestId(raw: unknown): string {
    if (typeof raw === 'string') {
      const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
      if (cleaned.length >= 6) return cleaned;
    }
    return `rdm_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }

  app.post('/api/redeem/request', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    // Never accept passwords or sensitive payment login credentials
    for (const forbiddenKey of FORBIDDEN_CREDENTIAL_FIELDS) {
      if (forbiddenKey in body && body[forbiddenKey] !== undefined && body[forbiddenKey] !== '') {
        return res.status(400).json({
          error: 'FORBIDDEN_CREDENTIAL_FIELD',
          message: 'Never submit PayPal passwords or login credentials. Only your PayPal email is needed for PayPal Bank.',
        });
      }
    }

    const rawMethod = typeof body.method === 'string' ? body.method.trim() : '';
    if (!ALLOWED_REDEMPTION_METHODS.has(rawMethod as RedemptionMethod)) {
      return res.status(400).json({
        error: 'INVALID_REDEMPTION_METHOD',
        message: 'Select a valid redemption method: PayPal Bank or PayPal Gift Card.',
      });
    }
    const method = rawMethod as RedemptionMethod;

    const rawAmount = Number(body.amountCrt);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return res.status(400).json({
        error: 'INVALID_AMOUNT',
        message: 'Enter a valid positive CRT redemption amount.',
      });
    }
    const amountCrt = Math.floor(rawAmount * 100) / 100;
    if (amountCrt < MINIMUM_REDEEM_CRT) {
      return res.status(400).json({
        error: 'BELOW_MINIMUM_REDEEM',
        message: `Minimum redemption is ${MINIMUM_REDEEM_CRT.toLocaleString()} CRT.`,
      });
    }

    let normalizedEmail = '';
    let maskedEmail = '';
    if (method === 'paypal_bank') {
      const email1 = typeof body.paypalEmail === 'string' ? body.paypalEmail.trim().toLowerCase() : '';
      const email2 =
        typeof body.confirmPaypalEmail === 'string' ? body.confirmPaypalEmail.trim().toLowerCase() : '';
      if (!SUPPORT_EMAIL_REGEX.test(email1)) {
        return res.status(400).json({
          error: 'INVALID_PAYPAL_EMAIL',
          message: 'Enter a valid PayPal email address.',
        });
      }
      if (email1 !== email2) {
        return res.status(400).json({
          error: 'EMAIL_MISMATCH',
          message: 'Confirmation PayPal email must match your PayPal email address.',
        });
      }
      normalizedEmail = email1;
      maskedEmail = maskEmailForRecord(email1);
    } else if (body.confirmRequest !== true) {
      return res.status(400).json({
        error: 'CONFIRMATION_REQUIRED',
        message: 'Confirm your PayPal Gift Card redemption request before submitting.',
      });
    }

    const requestId = sanitizeRequestId(body.clientRequestId);
    const estimate = computeIllustrativeUsdEstimate(amountCrt);
    const feeUsd = 0;
    const finalEstimatedUsd = Math.max(0, Number((estimate.usd - feeUsd).toFixed(2)));

    try {
      const configSnap = await adminDb.doc('config/platform').get();
      const redemptionEnabled = Boolean(configSnap.exists && configSnap.data()?.redemptionEnabled);
      const paypalCredsConfigured = Boolean(
        process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim()
      );
      const giftCardCredsConfigured = Boolean(
        process.env.PAYPAL_GIFT_CARD_PROVIDER_KEY?.trim() || paypalCredsConfigured
      );
      const providerReady =
        method === 'paypal_bank' ? paypalCredsConfigured : giftCardCredsConfigured;

      if (!redemptionEnabled || !providerReady) {
        return res.status(503).json({
          error: 'REDEMPTION_SETUP_REQUIRED',
          configured: false,
          setupRequired: true,
          method,
          amountCrt,
          estimatedUsd: estimate.usd,
          message:
            method === 'paypal_gift_card'
              ? 'PayPal Gift Card fulfillment is pending owner provider and treasury setup. No CRT was deducted and no gift card code was generated.'
              : 'PayPal Bank payouts are pending owner PayPal API credential and treasury setup. No CRT was deducted from your balance.',
        });
      }

      const nowIso = new Date().toISOString();
      const result = await adminDb.runTransaction(async (tx) => {
        const redemptionRef = adminDb.doc(`users/${uid}/redemptions/${requestId}`);
        const existingSnap = await tx.get(redemptionRef);
        if (existingSnap.exists) {
          return { duplicate: true, record: { id: existingSnap.id, ...existingSnap.data() } };
        }

        const userRef = adminDb.doc(`users/${uid}`);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists) {
          throw new Error('USER_NOT_FOUND');
        }
        const userData = userSnap.data()!;
        const settlement = calculateMiningSettlement(userData, Date.now());
        const prevBalance = Number(userData.crtBalance || 0);
        const settledBalance = addCrtExact(prevBalance, settlement.accruedCrt);

        if (settledBalance < amountCrt) {
          const err = new Error('INSUFFICIENT_BALANCE');
          (err as any).code = 'INSUFFICIENT_BALANCE';
          (err as any).available = settledBalance;
          throw err;
        }

        const nextBalance = Math.max(0, addCrtExact(settledBalance, -amountCrt));
        const nextAccumulatedMining = addCrtExact(
          Number(userData.accumulatedMiningEarnings || 0),
          settlement.accruedCrt
        );

        if (settlement.accruedCrt >= 0.000000001) {
          const autoLedgerRef = adminDb.collection(`users/${uid}/ledger`).doc();
          tx.set(autoLedgerRef, {
            transactionId: autoLedgerRef.id,
            userId: uid,
            eventType: 'auto_mining',
            amount: settlement.accruedCrt,
            timestamp: nowIso,
            sourceId: `auto_before_redeem_${requestId}`,
            status: 'approved',
            description: 'Pre-redemption automatic mining settlement',
            previousBalance: prevBalance,
            newBalance: settledBalance,
            balanceAfter: settledBalance,
          });
        }

        const record = {
          requestId,
          userId: uid,
          method,
          rail: method === 'paypal_bank' ? 'PayPal Bank' : 'PayPal Gift Card',
          amountCrt,
          estimatedUsd: estimate.usd,
          feeUsd,
          finalEstimatedUsd,
          status: 'Pending' as RedemptionStatus,
          ...(method === 'paypal_bank' ? { maskedEmail, payoutEmailHash: crypto.createHash('sha256').update(normalizedEmail).digest('hex') } : {}),
          giftCardCodeIssued: false,
          balanceRefunded: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        tx.set(redemptionRef, record);
        tx.update(userRef, {
          crtBalance: nextBalance,
          lastSettledAt: nowIso,
          accumulatedMiningEarnings: nextAccumulatedMining,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const ledgerRef = adminDb.doc(`users/${uid}/ledger/redeem_${requestId}`);
        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: 'redemption_debit',
          amount: -amountCrt,
          timestamp: nowIso,
          sourceId: requestId,
          status: 'pending',
          description: `${record.rail} redemption request (${requestId})`,
          previousBalance: settledBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });

        return { duplicate: false, record: { id: requestId, ...record } };
      });

      return res.json({
        ok: true,
        duplicate: result.duplicate,
        requestId: result.record.id,
        status: (result.record as any).status || 'Pending',
        record: result.record,
        message: result.duplicate
          ? `Redemption request ${result.record.id} was already recorded.`
          : `Redemption request ${result.record.id} submitted safely with status Pending.`,
      });
    } catch (err: any) {
      if (err?.code === 'INSUFFICIENT_BALANCE') {
        return res.status(400).json({
          error: 'INSUFFICIENT_BALANCE',
          message: `Insufficient eligible CRT balance (${Number(err.available || 0).toFixed(2)} CRT available).`,
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  // 15. Support Ticket
  const PRIVATE_SUPPORT_ADMIN_EMAIL =
    process.env.SUPPORT_ADMIN_EMAIL?.trim() || 'oniyetaofiqishola11@gmail.com';

  const SUPPORT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  async function sendSupportTicketEmail(payload: {
    ticketId: string;
    fullName: string;
    replyEmail: string;
    subject: string;
    category: string;
    message: string;
    displayName: string;
    uid: string;
    isAnonymous?: boolean;
    createdAt: string;
  }): Promise<{ delivered: boolean; status: 'sent' | 'not_configured' | 'failed'; reason?: string }> {
    const recipient = PRIVATE_SUPPORT_ADMIN_EMAIL;
    if (!recipient) {
      return { delivered: false, status: 'not_configured', reason: 'Support recipient not configured.' };
    }

    const emailSubject = `New Coins Rise Support Request – ${payload.subject} (${payload.category})`;
    const accountTypeLabel = payload.isAnonymous ? 'Anonymous Session' : 'Linked Account';
    const submittedFormatted = (() => {
      try {
        return (
          new Date(payload.createdAt).toLocaleString('en-US', {
            timeZone: 'UTC',
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          }) + ' UTC'
        );
      } catch {
        return payload.createdAt;
      }
    })();

    const senderName = payload.fullName || payload.displayName || 'Coins Rise User';
    const textBody = [
      'Coins Rise Help & Support Request',
      `Ticket Reference ID: ${payload.ticketId}`,
      `Full Name: ${senderName}`,
      `Reply Email Address: ${payload.replyEmail || 'Not provided'}`,
      `Subject: ${payload.subject}`,
      `Category: ${payload.category}`,
      `Account Display Name: ${payload.displayName || 'Not provided'}`,
      `Account / Session ID (${accountTypeLabel}): ${payload.uid}`,
      `Submission Date & Time: ${submittedFormatted} (${payload.createdAt})`,
      '',
      'Message:',
      payload.message,
    ].join('\n');

    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const htmlBody = `
      <div style="font-family:sans-serif;background:#0b0906;color:#f5f0e6;padding:24px;border:1px solid #f5b726;border-radius:12px;">
        <h2 style="color:#f5b726;margin-top:0;">New Coins Rise Support Request</h2>
        <p><strong>Ticket Reference ID:</strong> ${escapeHtml(payload.ticketId)}</p>
        <p><strong>Full Name:</strong> ${escapeHtml(senderName)}</p>
        <p><strong>Reply Email Address:</strong> ${escapeHtml(payload.replyEmail || 'Not provided')}</p>
        <p><strong>Subject:</strong> ${escapeHtml(payload.subject)}</p>
        <p><strong>Category:</strong> ${escapeHtml(payload.category)}</p>
        <p><strong>Account Display Name:</strong> ${escapeHtml(payload.displayName || 'Not provided')}</p>
        <p><strong>Account / Session ID (${escapeHtml(accountTypeLabel)}):</strong> ${escapeHtml(payload.uid)}</p>
        <p><strong>Submission Date &amp; Time:</strong> ${escapeHtml(submittedFormatted)} (${escapeHtml(payload.createdAt)})</p>
        <hr style="border-color:#3a2d14;margin:16px 0;" />
        <p style="font-weight:bold;color:#fde68a;margin-bottom:6px;">Message:</p>
        <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(payload.message)}</p>
      </div>
    `;

    const smtpUser = process.env.SMTP_USER?.trim() || '';
    const smtpPass = process.env.SMTP_PASS?.trim() || '';
    const smtpHost = process.env.SMTP_HOST?.trim() || (smtpUser ? 'smtp.gmail.com' : '');
    const smtpPort = Number(process.env.SMTP_PORT || 465);

    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass },
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 15_000,
        });
        await transporter.sendMail({
          from: process.env.SUPPORT_FROM_EMAIL?.trim() || `Coins Rise Support <${smtpUser}>`,
          to: recipient,
          ...(payload.replyEmail ? { replyTo: payload.replyEmail } : {}),
          subject: emailSubject,
          text: textBody,
          html: htmlBody,
        });
        return { delivered: true, status: 'sent' };
      } catch (err) {
        console.error('Support ticket SMTP delivery error:', err instanceof Error ? err.message : 'SMTP error');
        return { delivered: false, status: 'failed', reason: 'Email delivery timed out or was rejected. Please try again.' };
      }
    }

    const resendKey = process.env.RESEND_API_KEY?.trim() || '';
    if (resendKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10_000);
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: process.env.SUPPORT_FROM_EMAIL?.trim() || 'Coins Rise Support <onboarding@resend.dev>',
            to: [recipient],
            ...(payload.replyEmail ? { reply_to: payload.replyEmail } : {}),
            subject: emailSubject,
            text: textBody,
            html: htmlBody,
          }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));
        if (resp.ok) {
          return { delivered: true, status: 'sent' };
        }
        console.error('Support ticket Resend error:', resp.status);
        return { delivered: false, status: 'failed', reason: `Email delivery error (${resp.status}).` };
      } catch (err) {
        console.error('Support ticket Resend delivery error:', err instanceof Error ? err.message : 'Network error');
        return { delivered: false, status: 'failed', reason: 'Email service connection error.' };
      }
    }

    return {
      delivered: false,
      status: 'not_configured',
      reason: 'Server SMTP/Resend transport is not configured; browser Web3Forms handles delivery.',
    };
  }

  // Public Web3Forms client-side Access Key lookup (Web3Forms access keys are designed for browser usage)
  app.get('/api/support/web3forms-config', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    if (!checkRateLimit(`support_cfg:${uid}`, 30, 60_000)) {
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many requests.' });
    }
    const accessKey = resolveWeb3FormsAccessKey();
    return res.json({
      configured: Boolean(accessKey),
      accessKey,
    });
  });

  app.post('/api/support/ticket', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    if (!checkRateLimit(`support:${uid}`, 5, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many support requests submitted recently. Please wait briefly before trying again.',
      });
    }

    // Hidden honeypot spam guard
    const botcheckRaw = req.body?.botcheck;
    const botcheckTriggered =
      typeof botcheckRaw === 'boolean'
        ? botcheckRaw
        : typeof botcheckRaw === 'string' && botcheckRaw.trim().length > 0 && botcheckRaw.trim().toLowerCase() !== 'false';
    if (botcheckTriggered) {
      return res.status(400).json({
        error: 'SPAM_DETECTED',
        message: 'Request blocked by spam protection.',
      });
    }

    const fullName = sanitizeText(req.body?.fullName, 80);
    const replyEmail = sanitizeText(req.body?.email, 160).toLowerCase();
    const subject = sanitizeText(req.body?.subject, 120);
    const rawCategory = sanitizeText(req.body?.category, 80) || 'General Questions';
    const category = isValidSupportCategory(rawCategory) ? rawCategory : '';
    const message = sanitizeText(req.body?.message, 3000);
    const rawReqId = sanitizeText(req.body?.clientRequestId, 80);
    const clientRequestId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawReqId) ? rawReqId : '';

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'INVALID_FULL_NAME', message: 'Please enter your full name (at least 2 characters).' });
    }
    if (!replyEmail || !SUPPORT_EMAIL_REGEX.test(replyEmail)) {
      return res.status(400).json({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address so our support team can reply to you.' });
    }
    if (!category) {
      return res.status(400).json({ error: 'INVALID_CATEGORY', message: 'Please select a valid support category.' });
    }
    if (subject.length < 2 || message.length < 10) {
      return res.status(400).json({
        error: 'INVALID_TICKET',
        message: 'Please enter a subject and a clear message (at least 10 characters).',
      });
    }

    const fingerprint = `${replyEmail}|${category.toLowerCase()}|${subject.toLowerCase()}|${message.toLowerCase()}`;
    const prevTicket = recentSupportTickets.get(uid);
    if (prevTicket && prevTicket.fingerprint === fingerprint && Date.now() - prevTicket.ts < 120_000) {
      return res.status(409).json({
        error: 'DUPLICATE_REQUEST',
        message: 'This identical support message was just saved. Please check Your Tickets or wait a moment.',
      });
    }

    if (clientRequestId) {
      const idemKey = `support:${uid}:${clientRequestId}`;
      const seenAt = idempotencySeen.get(idemKey);
      if (seenAt && Date.now() - seenAt < 10 * 60_000) {
        return res.status(409).json({ error: 'DUPLICATE_REQUEST', message: 'Duplicate message submission ignored.' });
      }
      idempotencySeen.set(idemKey, Date.now());
    }

    try {
      const nowIso = new Date().toISOString();
      const userSnap = await adminDb.doc(`users/${uid}`).get();
      const userData = userSnap.exists ? userSnap.data() : undefined;
      const displayName = sanitizeText(userData?.displayName, 48) || `Miner ${uid.slice(0, 6).toUpperCase()}`;
      const isAnonymous = userData?.isAnonymous !== false;

      if (clientRequestId) {
        const existingSnap = await adminDb
          .collection('supportTickets')
          .where('userId', '==', uid)
          .where('clientRequestId', '==', clientRequestId)
          .limit(1)
          .get();
        if (!existingSnap.empty) {
          return res.status(409).json({
            error: 'DUPLICATE_REQUEST',
            message: 'This support request has already been saved.',
          });
        }
      }

      const ref = await adminDb.collection('supportTickets').add({
        userId: uid,
        fullName,
        replyEmail,
        displayName,
        subject,
        category,
        message,
        status: 'open',
        emailDelivered: false,
        emailDeliveryStatus: 'pending',
        clientRequestId: clientRequestId || '',
        createdAt: nowIso,
      });

      recentSupportTickets.set(uid, { fingerprint, ts: Date.now() });

      const web3FormsKey = resolveWeb3FormsAccessKey();
      if (web3FormsKey) {
        return res.json({
          ticketId: ref.id,
          status: 'open',
          createdAt: nowIso,
          emailDelivered: false,
          emailDeliveryStatus: 'pending',
          deliveryMode: 'web3forms_client',
          web3formsConfigured: true,
          web3formsAccessKey: web3FormsKey,
        });
      }

      // Optional server SMTP / Resend fallback only when no Web3Forms key is configured
      const emailResult = await sendSupportTicketEmail({
        ticketId: ref.id,
        fullName,
        replyEmail,
        subject,
        category,
        message,
        displayName,
        uid,
        isAnonymous,
        createdAt: nowIso,
      });

      await ref.update({
        emailDelivered: emailResult.delivered,
        emailDeliveryStatus: emailResult.status,
        emailLastAttemptAt: new Date().toISOString(),
      });

      if (!emailResult.delivered) {
        const isNotConfigured = emailResult.status === 'not_configured';
        return res.status(isNotConfigured ? 503 : 502).json({
          error: isNotConfigured ? 'EMAIL_PROVIDER_NOT_CONFIGURED' : 'EMAIL_DELIVERY_FAILED',
          message: isNotConfigured
            ? 'Your ticket was saved, but the email service access key is not configured yet.'
            : `We could not send your message right now. ${emailResult.reason || 'Please try again shortly.'}`,
          ticketId: ref.id,
          status: 'open',
          createdAt: nowIso,
          emailDelivered: false,
          emailDeliveryStatus: emailResult.status,
        });
      }

      return res.json({
        ticketId: ref.id,
        status: 'open',
        createdAt: nowIso,
        emailDelivered: true,
        emailDeliveryStatus: 'sent',
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // Update ticket email delivery status after browser Web3Forms submission completes
  app.post('/api/support/ticket/:id/delivery-status', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const ticketId = sanitizeText(req.params.id, 128);
    if (!ticketId || !/^[a-zA-Z0-9_-]{1,128}$/.test(ticketId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid ticket ID.' });
    }
    if (!checkRateLimit(`support_status:${uid}`, 15, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many status updates. Please wait a moment.',
      });
    }

    const delivered = req.body?.delivered === true;
    const rawError = sanitizeText(req.body?.errorMessage, 300);
    const web3FormsKey = resolveWeb3FormsAccessKey();
    const safeReason = web3FormsKey && rawError ? rawError.split(web3FormsKey).join('[redacted]') : rawError;
    const nowIso = new Date().toISOString();

    try {
      const ticketRef = adminDb.doc(`supportTickets/${ticketId}`);
      const ticketSnap = await ticketRef.get();
      if (!ticketSnap.exists) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Support ticket not found.' });
      }
      const data = ticketSnap.data()!;
      if (data.userId !== uid) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You can only update your own tickets.' });
      }

      if (data.emailDelivered === true) {
        return res.json({
          ticketId,
          status: data.status || 'open',
          emailDelivered: true,
          emailDeliveryStatus: 'sent',
        });
      }

      await ticketRef.update({
        emailDelivered: delivered,
        emailDeliveryStatus: delivered ? 'sent' : 'failed',
        emailLastAttemptAt: nowIso,
        ...(delivered ? { emailDeliveredAt: nowIso, emailFailureReason: '' } : { emailFailureReason: safeReason || 'delivery_failed' }),
      });

      return res.json({
        ticketId,
        status: data.status || 'open',
        emailDelivered: delivered,
        emailDeliveryStatus: delivered ? 'sent' : 'failed',
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/support/ticket/:id/retry-email', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const ticketId = sanitizeText(req.params.id, 128);
    if (!ticketId || !/^[a-zA-Z0-9_-]{1,128}$/.test(ticketId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid ticket ID.' });
    }
    if (!checkRateLimit(`support_retry:${uid}`, 5, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many retry attempts. Please wait a moment.',
      });
    }
    try {
      const ticketRef = adminDb.doc(`supportTickets/${ticketId}`);
      const ticketSnap = await ticketRef.get();
      if (!ticketSnap.exists) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Support ticket not found.' });
      }
      const data = ticketSnap.data()!;
      if (data.userId !== uid) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'You can only retry your own tickets.' });
      }
      if (data.emailDelivered === true) {
        return res.json({
          ticketId,
          status: data.status || 'open',
          emailDelivered: true,
          emailDeliveryStatus: 'sent',
        });
      }

      const web3FormsKey = resolveWeb3FormsAccessKey();
      if (web3FormsKey) {
        return res.json({
          ticketId,
          status: data.status || 'open',
          emailDelivered: false,
          emailDeliveryStatus: data.emailDeliveryStatus || 'pending',
          deliveryMode: 'web3forms_client',
          web3formsAccessKey: web3FormsKey,
          ticket: {
            id: ticketId,
            fullName: sanitizeText(data.fullName, 80) || sanitizeText(data.displayName, 48) || `Miner ${uid.slice(0, 6).toUpperCase()}`,
            replyEmail: sanitizeText(data.replyEmail, 160),
            subject: sanitizeText(data.subject, 120),
            category: sanitizeText(data.category, 80) || 'General Questions',
            message: sanitizeText(data.message, 3000),
            createdAt: String(data.createdAt || new Date().toISOString()),
          },
        });
      }

      const userSnap = await adminDb.doc(`users/${uid}`).get();
      const userData = userSnap.exists ? userSnap.data() : undefined;
      const emailResult = await sendSupportTicketEmail({
        ticketId,
        fullName: sanitizeText(data.fullName, 80) || sanitizeText(data.displayName, 48) || `Miner ${uid.slice(0, 6).toUpperCase()}`,
        replyEmail: sanitizeText(data.replyEmail, 160),
        subject: sanitizeText(data.subject, 120),
        category: sanitizeText(data.category, 80) || 'General Questions',
        message: sanitizeText(data.message, 3000),
        displayName: sanitizeText(data.displayName, 48) || `Miner ${uid.slice(0, 6).toUpperCase()}`,
        uid,
        isAnonymous: userData?.isAnonymous !== false,
        createdAt: String(data.createdAt || new Date().toISOString()),
      });

      await ticketRef.update({
        emailDelivered: emailResult.delivered,
        emailDeliveryStatus: emailResult.status,
        emailLastAttemptAt: new Date().toISOString(),
      });

      if (!emailResult.delivered) {
        const isNotConfigured = emailResult.status === 'not_configured';
        return res.status(isNotConfigured ? 503 : 502).json({
          error: isNotConfigured ? 'EMAIL_PROVIDER_NOT_CONFIGURED' : 'EMAIL_DELIVERY_FAILED',
          message: isNotConfigured
            ? 'Email delivery is still waiting for the email service access key to be configured.'
            : `Email delivery retry failed. ${emailResult.reason || 'Your ticket remains safely saved.'}`,
          ticketId,
          status: data.status || 'open',
          emailDelivered: false,
          emailDeliveryStatus: emailResult.status,
        });
      }

      return res.json({
        ticketId,
        status: data.status || 'open',
        emailDelivered: true,
        emailDeliveryStatus: 'sent',
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 15b. Verified User-Scoped Reads & Preference Updates
  app.get('/api/user/ledger', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const rawLimit = Number(req.query?.limit || 40);
    const pageSize = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 40;
    const beforeTs = sanitizeText(req.query?.before, 64);
    const rawEventType = sanitizeText(req.query?.eventType, 120);

    const ALLOWED_EVENT_TYPES = new Set([
      'tap_reward',
      'auto_mining',
      'daily_reward',
      'candletap_reward',
      'market_challenge_reward',
      'brain_challenge_reward',
      'achievement_reward',
      'referral_commission',
      'task_reward',
      'tier_change',
      'upgrade_payment',
      'redemption_debit',
      'redemption_request',
      'correction',
      'reversal',
    ]);

    let eventTypes: string[] = [];
    if (rawEventType && rawEventType !== 'all') {
      if (rawEventType === 'redemption') {
        eventTypes = ['redemption_debit', 'redemption_request'];
      } else if (rawEventType === 'adjustment') {
        eventTypes = ['correction', 'reversal'];
      } else {
        eventTypes = rawEventType
          .split(',')
          .map((t) => t.trim())
          .filter((t) => ALLOWED_EVENT_TYPES.has(t));
      }
      if (eventTypes.length === 0) {
        return res.json({ entries: [], hasMore: false, nextCursor: null });
      }
    }

    try {
      let entries: Array<Record<string, any>> = [];
      let hasMore = false;

      if (eventTypes.length === 0) {
        let q: FirebaseFirestore.Query = adminDb
          .collection(`users/${uid}/ledger`)
          .orderBy('timestamp', 'desc');
        if (beforeTs) {
          q = q.where('timestamp', '<', beforeTs);
        }
        const snap = await q.limit(pageSize).get();
        entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        hasMore = snap.docs.length === pageSize;
      } else {
        try {
          let q: FirebaseFirestore.Query = adminDb.collection(`users/${uid}/ledger`);
          q =
            eventTypes.length === 1
              ? q.where('eventType', '==', eventTypes[0])
              : q.where('eventType', 'in', eventTypes);
          q = q.orderBy('timestamp', 'desc');
          if (beforeTs) {
            q = q.where('timestamp', '<', beforeTs);
          }
          const snap = await q.limit(pageSize).get();
          entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          hasMore = snap.docs.length === pageSize;
        } catch {
          // Graceful fallback when composite index (eventType, timestamp) is missing
          const typeSet = new Set(eventTypes);
          const snap =
            eventTypes.length === 1
              ? await adminDb
                  .collection(`users/${uid}/ledger`)
                  .where('eventType', '==', eventTypes[0])
                  .get()
              : await adminDb
                  .collection(`users/${uid}/ledger`)
                  .where('eventType', 'in', eventTypes)
                  .get();
          const allMatching: Array<Record<string, any>> = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) } as Record<string, any>))
            .filter((e) => typeSet.has(String(e.eventType || '')))
            .filter((e) => !beforeTs || String(e.timestamp || '') < beforeTs)
            .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
          entries = allMatching.slice(0, pageSize);
          hasMore = allMatching.length > pageSize;
        }
      }

      const lastEntry = entries[entries.length - 1];
      return res.json({
        entries,
        hasMore,
        nextCursor: lastEntry?.timestamp || null,
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/referrals', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const snap = await adminDb
        .collection(`users/${uid}/referrals`)
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();
      const referrals = snap.docs.map((d) => {
        const r = d.data() as Record<string, any>;
        return {
          id: d.id,
          referredName: r.referredName || `Miner ${String(r.referredUid || d.id).slice(0, 6).toUpperCase()}`,
          status: r.status || 'pending',
          eligibleEarnings: Number(r.eligibleEarnings || 0),
          commissionEarned: Number(r.commissionEarned || 0),
          createdAt: r.createdAt || '',
          qualifiedAt: r.qualifiedAt || '',
          updatedAt: r.updatedAt || r.createdAt || '',
        };
      });
      return res.json({ referrals });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/redemptions', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      try {
        const snap = await adminDb
          .collection(`users/${uid}/redemptions`)
          .orderBy('createdAt', 'desc')
          .limit(25)
          .get();
        return res.json({ redemptions: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
      } catch {
        const fallbackSnap = await adminDb.collection(`users/${uid}/redemptions`).limit(50).get();
        const rows = fallbackSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a: any, b: any) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
          .slice(0, 25);
        return res.json({ redemptions: rows });
      }
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/daily-claims', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const snap = await adminDb
        .collection(`users/${uid}/dailyClaims`)
        .orderBy('claimedAt', 'desc')
        .limit(14)
        .get();
      return res.json({ claims: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/achievements', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/achievements`).get();
      return res.json({ achievements: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/tasks', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const snap = await adminDb.collection(`users/${uid}/tasks`).get();
      return res.json({ tasks: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/notifications', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const snap = await adminDb
        .collection(`users/${uid}/notifications`)
        .orderBy('createdAt', 'desc')
        .limit(15)
        .get();
      return res.json({ notifications: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/user/notifications/read', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const notifId = sanitizeText(req.body?.id, 128);
    if (!notifId || !/^[a-zA-Z0-9_-]{1,128}$/.test(notifId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid notification ID.' });
    }
    try {
      const ref = adminDb.doc(`users/${uid}/notifications/${notifId}`);
      const snap = await ref.get();
      if (!snap.exists || snap.data()?.userId !== uid) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Notification not found.' });
      }
      await ref.update({ read: true });
      return res.json({ ok: true, id: notifId });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/user/preferences', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const updates: Record<string, any> = { updatedAt: FieldValue.serverTimestamp() };
    if (req.body?.displayName !== undefined) {
      const name = sanitizeText(req.body.displayName, 48);
      if (!name) {
        return res.status(400).json({ error: 'INVALID_DISPLAY_NAME', message: 'Display name must be 1–48 characters.' });
      }
      updates.displayName = name;
    }
    if (req.body?.gender !== undefined) {
      const gender = sanitizeText(req.body.gender, 24);
      if (!['', 'male', 'female', 'prefer_not_to_say'].includes(gender)) {
        return res.status(400).json({ error: 'INVALID_GENDER', message: 'Unsupported gender value.' });
      }
      updates.gender = gender;
    }
    if (req.body?.countryCode !== undefined) {
      const rawCode = sanitizeText(req.body.countryCode, 4).toUpperCase();
      if (rawCode && !getCountryByCode(rawCode)) {
        return res.status(400).json({ error: 'INVALID_COUNTRY', message: 'Invalid country selection.' });
      }
      updates.countryCode = rawCode;
    }
    if (req.body?.avatarId !== undefined) {
      const rawAvatar = sanitizeText(req.body.avatarId, 48);
      if (rawAvatar && !isValidAvatarId(rawAvatar)) {
        return res.status(400).json({ error: 'INVALID_AVATAR', message: 'Invalid mining avatar selection.' });
      }
      updates.avatarId = rawAvatar || DEFAULT_AVATAR_ID;
    }
    if (typeof req.body?.soundEnabled === 'boolean') updates.soundEnabled = req.body.soundEnabled;
    if (typeof req.body?.reducedMotion === 'boolean') updates.reducedMotion = req.body.reducedMotion;
    if (typeof req.body?.notificationsEnabled === 'boolean') updates.notificationsEnabled = req.body.notificationsEnabled;
    if (typeof req.body?.tourCompleted === 'boolean') updates.tourCompleted = req.body.tourCompleted;
    if (typeof req.body?.tourVersion === 'string') {
      updates.tourVersion = sanitizeText(req.body.tourVersion, 16) || '2.0';
    }
    if (typeof req.body?.plus5CelebrationShown === 'boolean') {
      updates.plus5CelebrationShown = req.body.plus5CelebrationShown;
    }

    try {
      const userRef = adminDb.doc(`users/${uid}`);
      await userRef.update(updates);
      const freshSnap = await userRef.get();
      return res.json({
        ok: true,
        user: freshSnap.exists ? { uid, ...freshSnap.data() } : undefined,
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/user/support-tickets', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    try {
      const snap = await adminDb
        .collection('supportTickets')
        .where('userId', '==', uid)
        .get();
      const tickets = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
      return res.json({ tickets });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/user/block', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    const blockedUid = sanitizeText(req.body?.blockedUid, 128);
    if (!blockedUid || blockedUid === uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(blockedUid)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid target user ID.' });
    }
    try {
      await adminDb.doc(`users/${uid}/blockedUsers/${blockedUid}`).set({
        userId: uid,
        blockedUid,
        createdAt: FieldValue.serverTimestamp(),
      });
      return res.json({ ok: true, blockedUid });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 16. Admin Controls
  async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.user) return res.status(401).json({ error: 'UNAUTHORIZED' });
    try {
      const ok = await isUserAdmin(req.user, req.user.uid);
      if (!ok) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'Admin privileges required.' });
      }
      return next();
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  }

  app.post('/api/admin/config', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const nowIso = new Date().toISOString();
    const updates = {
      crtToUsdPolicyEnabled: Boolean(req.body?.crtToUsdPolicyEnabled),
      crtToUsdLabel: sanitizeText(req.body?.crtToUsdLabel, 120) || 'Estimated value unavailable',
      dailyResetTimezone: sanitizeText(req.body?.dailyResetTimezone, 40) || DAILY_RESET_TIMEZONE,
      redemptionEnabled: Boolean(req.body?.redemptionEnabled),
      updatedAt: nowIso,
    };
    try {
      await adminDb.doc('config/platform').set(updates, { merge: true });
      await adminDb.collection('auditLogs').add({
        adminUid: req.user!.uid,
        action: 'UPDATE_PLATFORM_CONFIG',
        changes: updates,
        createdAt: nowIso,
      });
      return res.json({ ok: true, config: updates });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/admin/redemptions/update-status', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const targetUid = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
    const nextStatus = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';

    if (!targetUid || !requestId || !ALLOWED_REDEMPTION_STATUSES.has(nextStatus as RedemptionStatus)) {
      return res.status(400).json({ error: 'INVALID_PARAMS', message: 'Valid userId, requestId, and status are required.' });
    }

    const nowIso = new Date().toISOString();
    try {
      const outcome = await adminDb.runTransaction(async (tx) => {
        const redemptionRef = adminDb.doc(`users/${targetUid}/redemptions/${requestId}`);
        const snap = await tx.get(redemptionRef);
        if (!snap.exists) {
          const err = new Error('REDEMPTION_NOT_FOUND');
          (err as any).code = 'REDEMPTION_NOT_FOUND';
          throw err;
        }
        const data = snap.data()!;
        const refundNeeded = nextStatus === 'Rejected' && !data.balanceRefunded;
        const amountCrt = Number(data.amountCrt || 0);

        if (refundNeeded && amountCrt > 0) {
          const userRef = adminDb.doc(`users/${targetUid}`);
          const userSnap = await tx.get(userRef);
          if (userSnap.exists) {
            const userData = userSnap.data()!;
            const prevBalance = Number(userData.crtBalance || 0);
            const nextBalance = addCrtExact(prevBalance, amountCrt);
            tx.update(userRef, {
              crtBalance: nextBalance,
              updatedAt: FieldValue.serverTimestamp(),
            });
            const refundLedgerRef = adminDb.doc(`users/${targetUid}/ledger/redeem_refund_${requestId}`);
            tx.set(refundLedgerRef, {
              transactionId: refundLedgerRef.id,
              userId: targetUid,
              eventType: 'reversal',
              amount: amountCrt,
              timestamp: nowIso,
              sourceId: requestId,
              status: 'approved',
              description: `Refund for rejected redemption ${requestId}${note ? `: ${note}` : ''}`,
              previousBalance: prevBalance,
              newBalance: nextBalance,
              balanceAfter: nextBalance,
            });
          }
        }

        const ledgerRef = adminDb.doc(`users/${targetUid}/ledger/redeem_${requestId}`);
        tx.set(
          ledgerRef,
          {
            status:
              nextStatus === 'Completed' || nextStatus === 'Approved'
                ? 'approved'
                : nextStatus === 'Rejected'
                ? 'rejected'
                : 'pending',
          },
          { merge: true }
        );

        tx.update(redemptionRef, {
          status: nextStatus,
          ...(refundNeeded ? { balanceRefunded: true, refundedAt: nowIso } : {}),
          ...(note ? { adminNote: note } : {}),
          updatedAt: nowIso,
        });

        return { status: nextStatus, refunded: refundNeeded };
      });

      return res.json({ ok: true, requestId, ...outcome });
    } catch (err: any) {
      if (err?.code === 'REDEMPTION_NOT_FOUND') {
        return res.status(404).json({ error: 'REDEMPTION_NOT_FOUND' });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/admin/poll', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const title = sanitizeText(req.body?.title || req.body?.question, 160);
    const description = sanitizeText(req.body?.description, 1000);
    const question = sanitizeText(req.body?.question || req.body?.title, 200);
    const opensAtRaw = sanitizeText(req.body?.opensAt, 40);
    const closesAt = sanitizeText(req.body?.closesAt, 40);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const opensAt = opensAtRaw && Number.isFinite(Date.parse(opensAtRaw)) ? new Date(opensAtRaw).toISOString() : nowIso;
    const opensMs = Date.parse(opensAt);
    const closesMs = closesAt ? Date.parse(closesAt) : null;
    if (closesMs !== null && (!Number.isFinite(closesMs) || closesMs <= opensMs)) {
      return res.status(400).json({
        error: 'INVALID_POLL_DATES',
        message: 'Closing deadline must be after the opening date.',
      });
    }
    const rawOptions = Array.isArray(req.body?.options) ? req.body.options : [];
    const options = rawOptions
      .map((label: unknown, i: number) => ({
        id: `opt_${i + 1}`,
        label: sanitizeText(label, 80),
        votes: 0,
      }))
      .filter((o: any) => o.label.length > 0);
    if (!question || options.length < 2) {
      return res.status(400).json({
        error: 'INVALID_POLL',
        message: 'Proposal title/question and at least 2 options required.',
      });
    }
    try {
      const initialStatus = opensMs > nowMs ? 'upcoming' : 'active';
      const ref = await adminDb.collection('polls').add({
        title,
        description,
        question,
        opensAt,
        closesAt: closesMs ? new Date(closesMs).toISOString() : '',
        status: initialStatus,
        options,
        allowVoteChange: Boolean(req.body?.allowVoteChange),
        active: true,
        createdAt: nowIso,
      });
      await adminDb.collection('auditLogs').add({
        adminUid: req.user!.uid,
        action: 'CREATE_POLL',
        pollId: ref.id,
        createdAt: nowIso,
      });
      return res.json({ pollId: ref.id, status: initialStatus });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/admin/poll/close', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const pollId = sanitizeText(req.body?.pollId, 128);
    if (!pollId) return res.status(400).json({ error: 'BAD_REQUEST' });
    const nowIso = new Date().toISOString();
    try {
      await adminDb.doc(`polls/${pollId}`).update({
        active: false,
        status: 'closed',
        closesAt: nowIso,
      });
      await adminDb.collection('auditLogs').add({
        adminUid: req.user!.uid,
        action: 'CLOSE_POLL',
        pollId,
        createdAt: nowIso,
      });
      return res.json({ ok: true, pollId, status: 'closed' });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/admin/moderate-message', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const messageId = sanitizeText(req.body?.messageId, 128);
    const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
    const reason = sanitizeText(req.body?.reason, 240) || 'Reviewed by Coins Rise moderator';
    if (!messageId) return res.status(400).json({ error: 'BAD_REQUEST' });
    const nowIso = new Date().toISOString();
    try {
      await adminDb.doc(`communityMessages/${messageId}`).update({
        moderationStatus: decision,
        moderationReason: reason,
      });
      await adminDb.collection('auditLogs').add({
        adminUid: req.user!.uid,
        action: 'MODERATE_MESSAGE',
        messageId,
        decision,
        createdAt: nowIso,
      });
      return res.json({ ok: true, messageId, moderationStatus: decision });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    try {
      const [reportsSnap, auditSnap] = await Promise.all([
        adminDb.collection('communityReports').orderBy('createdAt', 'desc').limit(30).get(),
        adminDb.collection('auditLogs').orderBy('createdAt', 'desc').limit(30).get(),
      ]);
      return res.json({
        reports: reportsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        auditLogs: auditSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.get('/api/admin/support-tickets', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    try {
      const snap = await adminDb
        .collection('supportTickets')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();
      return res.json({
        tickets: snap.docs.map((d) => ({ id: d.id, ...d.data() })),
      });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/admin/support-tickets/:id/reply', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const ticketId = sanitizeText(req.params.id, 128);
    const replyText = sanitizeText(req.body?.reply, 2000);
    if (!ticketId || !/^[a-zA-Z0-9_-]{1,128}$/.test(ticketId)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Invalid ticket ID.' });
    }
    if (replyText.length < 2) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Please provide a support response.' });
    }
    const nowIso = new Date().toISOString();
    try {
      const ticketRef = adminDb.doc(`supportTickets/${ticketId}`);
      const snap = await ticketRef.get();
      if (!snap.exists) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Support ticket not found.' });
      }
      const data = snap.data()!;
      await ticketRef.update({
        adminReply: replyText,
        repliedByAdminUid: req.user!.uid,
        repliedAt: nowIso,
        status: 'replied',
      });
      if (data.userId) {
        await adminDb.collection(`users/${data.userId}/notifications`).add({
          userId: data.userId,
          title: 'Support Ticket Reply',
          body: `Update on "${data.subject || 'your request'}": ${replyText.slice(0, 140)}`,
          read: false,
          createdAt: nowIso,
        });
      }
      await adminDb.collection('auditLogs').add({
        adminUid: req.user!.uid,
        action: 'ADMIN_REPLY_SUPPORT_TICKET',
        ticketId,
        createdAt: nowIso,
      });
      return res.json({ ok: true, ticketId, status: 'replied', adminReply: replyText, repliedAt: nowIso });
    } catch (err) {
      return handleFirestoreAdminError(err, res);
    }
  });

  // 17. Daily Brain Challenge (Server-Side Gemini Interactions API / Configured Secret + Atomic Reward Verification)
  interface StoredBrainQuestion {
    id: string;
    topic: string;
    difficulty: 'easy' | 'medium' | 'hard';
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    timeLimitSeconds: number;
  }

  interface StoredBrainChallengeDeck {
    dateKey: string;
    title: string;
    theme: string;
    apiSource: 'gemini' | 'external_api';
    questions: StoredBrainQuestion[];
    createdAt: string;
  }

  function validateBrainChallengeDeck(raw: any, dateKey: string, apiSource: 'gemini' | 'external_api'): StoredBrainChallengeDeck {
    const title = sanitizeText(raw?.title, 90) || `Coins Rise Brain Challenge (${dateKey})`;
    const theme = sanitizeText(raw?.theme, 120) || 'Crypto Literacy, Market Logic & Financial Reasoning';
    const rawQuestions = Array.isArray(raw?.questions) ? raw.questions : [];
    if (rawQuestions.length < BRAIN_CHALLENGE_QUESTION_COUNT) {
      throw new Error('BRAIN_DECK_INCOMPLETE');
    }

    const questions: StoredBrainQuestion[] = rawQuestions.slice(0, BRAIN_CHALLENGE_QUESTION_COUNT).map((q: any, idx: number) => {
      const prompt = sanitizeText(q?.prompt, 320);
      const options = (Array.isArray(q?.options) ? q.options : [])
        .slice(0, 4)
        .map((o: unknown) => sanitizeText(o, 140))
        .filter((o: string) => o.length > 0);
      const correctIndex = Number(q?.correctIndex);
      const explanation = sanitizeText(q?.explanation, 360) || 'Verified by Coins Rise Daily Brain Challenge.';
      const topic = sanitizeText(q?.topic, 48) || 'Market Logic';
      const rawDiff = String(q?.difficulty || '').toLowerCase();
      const difficulty: 'easy' | 'medium' | 'hard' =
        rawDiff === 'easy' || rawDiff === 'hard' ? rawDiff : 'medium';
      const rawTime = Number(q?.timeLimitSeconds);
      const timeLimitSeconds =
        Number.isFinite(rawTime) && rawTime >= 15 && rawTime <= 45 ? Math.round(rawTime) : 25;

      if (
        prompt.length < 12 ||
        options.length !== 4 ||
        !Number.isInteger(correctIndex) ||
        correctIndex < 0 ||
        correctIndex > 3
      ) {
        throw new Error(`BRAIN_QUESTION_INVALID_${idx}`);
      }

      return {
        id: `q_${dateKey}_${idx + 1}`,
        topic,
        difficulty,
        prompt,
        options,
        correctIndex,
        explanation,
        timeLimitSeconds,
      };
    });

    return {
      dateKey,
      title,
      theme,
      apiSource,
      questions,
      createdAt: new Date().toISOString(),
    };
  }

  async function generateDailyBrainChallengeDeck(dateKey: string): Promise<StoredBrainChallengeDeck> {
    const provider = resolveBrainChallengeProvider();
    if (provider.mode === 'unconfigured') {
      throw new Error('BRAIN_CHALLENGE_NOT_CONFIGURED');
    }

    if (provider.mode === 'external_api') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      const resp = await fetch(`${provider.externalUrl}${provider.externalUrl.includes('?') ? '&' : '?'}date=${encodeURIComponent(dateKey)}`, {
        headers: {
          accept: 'application/json',
          Authorization: `Bearer ${provider.externalKey}`,
          'x-api-key': provider.externalKey,
        },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) {
        throw new Error(`EXTERNAL_BRAIN_API_HTTP_${resp.status}`);
      }
      const externalJson = await resp.json();
      return validateBrainChallengeDeck(externalJson, dateKey, 'external_api');
    }

    // Read recent 3 decks so questions stay fresh across consecutive days
    const recentPrompts: string[] = [];
    try {
      const recentSnap = await adminDb
        .collection('dailyBrainChallenges')
        .orderBy('createdAt', 'desc')
        .limit(3)
        .get();
      recentSnap.docs.forEach((docSnap) => {
        const qs = docSnap.data()?.questions;
        if (Array.isArray(qs)) {
          qs.slice(0, 5).forEach((q: any) => {
            if (typeof q?.prompt === 'string') recentPrompts.push(q.prompt.slice(0, 80));
          });
        }
      });
    } catch {
      // Non-fatal if collection does not exist yet
    }

    const ai = new GoogleGenAI({
      apiKey: provider.geminiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const avoidClause =
      recentPrompts.length > 0
        ? `Avoid repeating any of these recent questions: ${recentPrompts.join(' | ')}.`
        : '';

    const deckSchema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        theme: { type: 'string' },
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              topic: { type: 'string' },
              difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
              prompt: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correctIndex: { type: 'integer' },
              explanation: { type: 'string' },
              timeLimitSeconds: { type: 'integer' },
            },
            required: ['topic', 'difficulty', 'prompt', 'options', 'correctIndex', 'explanation', 'timeLimitSeconds'],
          },
        },
      },
      required: ['title', 'theme', 'questions'],
    };

    const modelCandidates = ['gemini-4-hydrogen', 'gemini-helium', 'gemini-3.5-flash-lite'];
    const nowMs = Date.now();
    const availableModels = modelCandidates.filter((m) => (brainModelCooldownUntil.get(m) || 0) <= nowMs);
    const orderedModels = availableModels.length > 0 ? availableModels : modelCandidates.slice(1);
    let lastGenError: unknown = null;

    for (const model of orderedModels) {
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      try {
        const isHydrogen = model === 'gemini-4-hydrogen';
        const interactionPromise = ai.interactions.create({
          model,
          system_instruction:
            'You create accurate, educational daily financial, crypto, blockchain literacy, risk-management, and quantitative reasoning multiple-choice challenges. Never invent fake live asset prices as current fact, never promise guaranteed investment returns, and ensure each question has strictly 4 distinct answer choices with one unambiguously correct option (correctIndex 0-3) and a crisp explanation.',
          input: `Generate today's 5-question Coins Rise Daily Brain Challenge for date ${dateKey}. Mix 2 easy, 2 medium, and 1 hard question across: candlestick chart reading, blockchain security & self-custody, crypto market terminology, compounding/percentage math, and risk awareness. Keep prompts concise and clear on mobile screens. Each question must have exactly 4 options and timeLimitSeconds between 20 and 30. ${avoidClause}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: deckSchema,
          },
          ...(isHydrogen ? { generation_config: { thinking_level: 'low' as const } } : {}),
          store: false,
        });

        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(
            () => reject(new Error(`GEMINI_MODEL_TIMEOUT: ${model} exceeded ${BRAIN_MODEL_TIMEOUT_MS}ms`)),
            BRAIN_MODEL_TIMEOUT_MS
          );
        });

        const interaction = await Promise.race([interactionPromise, timeoutPromise]);
        if (timeoutHandle) clearTimeout(timeoutHandle);

        const rawText = (interaction.output_text || '').trim();
        if (!rawText) {
          throw new Error('EMPTY_GEMINI_BRAIN_RESPONSE');
        }

        const parsed = JSON.parse(rawText);
        return validateBrainChallengeDeck(parsed, dateKey, 'gemini');
      } catch (err: any) {
        if (timeoutHandle) clearTimeout(timeoutHandle);
        lastGenError = err;
        const status = Number(err?.statusCode || err?.status || 0);
        const msg = err instanceof Error ? err.message : String(err);
        const isRateLimit = status === 429 || /rate limit|too_many_requests|quota/i.test(msg);
        if (isRateLimit) {
          brainModelCooldownUntil.set(model, Date.now() + BRAIN_MODEL_COOLDOWN_MS);
        }
        console.warn(`Daily Brain Challenge (${model}) fallback triggered:`, status || msg.slice(0, 140));
        // Only abort immediately on invalid API key (401/403)
        if (status === 401 || status === 403) {
          throw new Error(`GEMINI_AUTH_ERROR: HTTP ${status}`);
        }
      }
    }

    const lastStatus = Number((lastGenError as any)?.statusCode || (lastGenError as any)?.status || 0);
    const lastMsg = lastGenError instanceof Error ? lastGenError.message : String(lastGenError || 'Unknown error');
    if (lastStatus === 429 || /rate limit|too_many_requests|quota/i.test(lastMsg)) {
      throw new Error(`GEMINI_RATE_LIMITED: ${lastMsg.slice(0, 220)}`);
    }
    throw new Error(`GEMINI_BRAIN_ERROR: ${lastMsg.slice(0, 220)}`);
  }

  async function getOrCreateDailyBrainChallengeDeck(dateKey: string): Promise<StoredBrainChallengeDeck> {
    const cached = brainDeckCache.get(dateKey);
    if (
      cached &&
      Array.isArray(cached.deck?.questions) &&
      cached.deck.questions.length === BRAIN_CHALLENGE_QUESTION_COUNT
    ) {
      return cached.deck as StoredBrainChallengeDeck;
    }

    const deckRef = adminDb.doc(`dailyBrainChallenges/${dateKey}`);
    const existingSnap = await deckRef.get();
    if (existingSnap.exists) {
      const existingData = existingSnap.data() as StoredBrainChallengeDeck;
      if (Array.isArray(existingData?.questions) && existingData.questions.length === BRAIN_CHALLENGE_QUESTION_COUNT) {
        cacheBrainDeck(dateKey, existingData);
        return existingData;
      }
    }

    const pending = inFlightBrainChallenge.get(dateKey);
    if (pending) {
      return pending;
    }

    const promise = (async () => {
      try {
        const deck = await generateDailyBrainChallengeDeck(dateKey);
        await deckRef.set(deck);
        cacheBrainDeck(dateKey, deck);
        return deck;
      } finally {
        inFlightBrainChallenge.delete(dateKey);
      }
    })();

    inFlightBrainChallenge.set(dateKey, promise);
    return promise;
  }

  app.get('/api/brain-challenge/today', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    if (!checkRateLimit(`brain_get:${uid}`, 30, 60_000)) {
      return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many requests. Please wait briefly.' });
    }

    const now = new Date();
    const todayKey = getAfricaLagosDateKey(now);
    const nextResetMs = getMsUntilNextAfricaLagosMidnight(now);

    try {
      const [deck, todayClaimSnap, historySnap, userSnap] = await Promise.all([
        getOrCreateDailyBrainChallengeDeck(todayKey),
        adminDb.doc(`users/${uid}/brainChallenges/${todayKey}`).get(),
        adminDb
          .collection(`users/${uid}/brainChallenges`)
          .orderBy('completedAt', 'desc')
          .limit(14)
          .get()
          .catch(async () => {
            const fallbackSnap = await adminDb.collection(`users/${uid}/brainChallenges`).limit(30).get();
            return {
              docs: [...fallbackSnap.docs].sort((a, b) =>
                String(b.data()?.completedAt || '').localeCompare(String(a.data()?.completedAt || ''))
              ).slice(0, 14),
            };
          }),
        adminDb.doc(`users/${uid}`).get(),
      ]);

      const completedToday = todayClaimSnap.exists;
      const todayResult = completedToday ? (todayClaimSnap.data() as any) : null;
      const history = historySnap.docs.map((d) => {
        const row = d.data() as any;
        return {
          dateKey: row.dateKey || d.id,
          title: row.title || 'Daily Brain Challenge',
          theme: row.theme || '',
          score: Number(row.score || 0),
          totalQuestions: Number(row.totalQuestions || BRAIN_CHALLENGE_QUESTION_COUNT),
          accuracyPct: Number(row.accuracyPct || 0),
          awardedCrt: Number(row.awardedCrt || 0),
          completedAt: row.completedAt || '',
          apiSource: row.apiSource || 'gemini',
          ...(row.dateKey === todayKey && Array.isArray(row.gradedAnswers)
            ? { gradedAnswers: row.gradedAnswers }
            : {}),
        };
      });

      const bestScore = history.reduce((max, item) => Math.max(max, item.score), 0);
      const totalCrtEarned = history.reduce((sum, item) => addCrtExact(sum, item.awardedCrt), 0);
      const uData = userSnap.exists ? userSnap.data() : undefined;

      // IMPORTANT: Do NOT include correctIndex or explanation while uncompleted!
      const publicQuestions = deck.questions.map((q) => ({
        id: q.id,
        topic: q.topic,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: q.options,
        timeLimitSeconds: q.timeLimitSeconds,
      }));

      return res.json({
        dateKey: todayKey,
        timezone: DAILY_RESET_TIMEZONE,
        nextResetMs,
        apiSource: deck.apiSource,
        title: deck.title,
        theme: deck.theme,
        questionCount: deck.questions.length,
        baseRewardCrt: BRAIN_CHALLENGE_BASE_CRT,
        perCorrectCrt: BRAIN_CHALLENGE_PER_CORRECT_CRT,
        maxRewardCrt: BRAIN_CHALLENGE_MAX_CRT,
        completedToday,
        questions: completedToday ? [] : publicQuestions,
        todayResult: todayResult
          ? {
              dateKey: todayResult.dateKey || todayKey,
              title: todayResult.title || deck.title,
              theme: todayResult.theme || deck.theme,
              score: Number(todayResult.score || 0),
              totalQuestions: Number(todayResult.totalQuestions || BRAIN_CHALLENGE_QUESTION_COUNT),
              accuracyPct: Number(todayResult.accuracyPct || 0),
              awardedCrt: Number(todayResult.awardedCrt || 0),
              completedAt: todayResult.completedAt || '',
              apiSource: todayResult.apiSource || deck.apiSource,
              gradedAnswers: Array.isArray(todayResult.gradedAnswers) ? todayResult.gradedAnswers : [],
            }
          : null,
        history,
        stats: {
          totalCompleted: Math.max(Number(uData?.dailyBrainTotalCompleted || 0), history.length),
          bestScore,
          totalCrtEarned: Math.max(Number(uData?.dailyBrainTotalCrt || 0), totalCrtEarned),
          currentStreak: Number(uData?.dailyBrainStreak || 0),
        },
        serverTime: now.toISOString(),
      });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'BRAIN_CHALLENGE_NOT_CONFIGURED') {
        return res.status(503).json({
          error: 'BRAIN_CHALLENGE_NOT_CONFIGURED',
          setupRequired: true,
          message:
            'Daily Brain Challenge API secret is not configured on the server yet. Add your API key in Google AI Studio Secrets.',
        });
      }
      const errStatus = Number(err?.statusCode || err?.status || 0);
      if (
        errStatus === 429 ||
        msg.includes('BRAIN_') ||
        msg.includes('GEMINI') ||
        msg.includes('EXTERNAL_BRAIN_API') ||
        msg.includes('SyntaxError') ||
        msg.includes('fetch') ||
        /rate limit|too_many_requests|quota/i.test(msg)
      ) {
        console.error('Daily Brain Challenge API error:', msg.slice(0, 260));
        return res.status(errStatus === 429 || msg.includes('GEMINI_RATE_LIMITED') ? 429 : 503).json({
          error:
            errStatus === 429 || msg.includes('GEMINI_RATE_LIMITED')
              ? 'BRAIN_CHALLENGE_RATE_LIMITED'
              : 'BRAIN_CHALLENGE_UNAVAILABLE',
          message:
            errStatus === 429 || msg.includes('GEMINI_RATE_LIMITED')
              ? 'Daily Brain Challenge generation reached its temporary rate limit. Please try again shortly.'
              : 'Could not retrieve today’s verified Daily Brain Challenge from the API right now. Please try again in a moment.',
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  app.post('/api/brain-challenge/submit', requireAuth, async (req: AuthedRequest, res: Response) => {
    const uid = req.user!.uid;
    if (!checkRateLimit(`brain_submit:${uid}`, 10, 60_000)) {
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many submissions. Please wait briefly.',
      });
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const todayKey = getAfricaLagosDateKey(now);
    const yesterdayKey = getYesterdayAfricaLagosDateKey(now);
    const requestedDateKey = sanitizeText(req.body?.dateKey, 20) || todayKey;

    if (requestedDateKey !== todayKey) {
      return res.status(409).json({
        error: 'CHALLENGE_DAY_ROLLED_OVER',
        message: `Today's Daily Brain Challenge is now active for ${todayKey} (${DAILY_RESET_TIMEZONE}). Reloading today's challenge.`,
      });
    }

    const rawAnswers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    if (rawAnswers.length === 0) {
      return res.status(400).json({
        error: 'INVALID_SUBMISSION',
        message: 'Please answer at least one question before submitting.',
      });
    }

    try {
      let deck: StoredBrainChallengeDeck | null = null;
      const cached = brainDeckCache.get(todayKey);
      if (
        cached &&
        Array.isArray(cached.deck?.questions) &&
        cached.deck.questions.length === BRAIN_CHALLENGE_QUESTION_COUNT
      ) {
        deck = cached.deck as StoredBrainChallengeDeck;
      } else {
        const deckSnap = await adminDb.doc(`dailyBrainChallenges/${todayKey}`).get();
        if (!deckSnap.exists) {
          return res.status(404).json({
            error: 'DECK_NOT_FOUND',
            message: 'Today’s challenge deck was not initialized. Please reload the challenge.',
          });
        }
        deck = deckSnap.data() as StoredBrainChallengeDeck;
        cacheBrainDeck(todayKey, deck);
      }
      if (!Array.isArray(deck?.questions) || deck.questions.length === 0) {
        return res.status(503).json({
          error: 'BRAIN_CHALLENGE_UNAVAILABLE',
          message: 'Challenge questions could not be verified.',
        });
      }

      const answerMap = new Map<string, number>();
      for (const item of rawAnswers) {
        const qId = sanitizeText(item?.questionId, 64);
        const sel = Number(item?.selectedIndex);
        if (qId) {
          answerMap.set(qId, Number.isInteger(sel) && sel >= 0 && sel <= 3 ? sel : -1);
        }
      }

      let score = 0;
      const gradedAnswers = deck.questions.map((q) => {
        const selectedIndex = answerMap.has(q.id) ? answerMap.get(q.id)! : -1;
        const isCorrect = selectedIndex === q.correctIndex;
        if (isCorrect) score += 1;
        return {
          questionId: q.id,
          prompt: q.prompt,
          options: q.options,
          selectedIndex,
          correctIndex: q.correctIndex,
          isCorrect,
          explanation: q.explanation,
          topic: q.topic,
        };
      });

      const totalQuestions = deck.questions.length;
      const accuracyPct = Math.round((score / Math.max(1, totalQuestions)) * 100);
      const awardedCrt = BRAIN_CHALLENGE_BASE_CRT + score * BRAIN_CHALLENGE_PER_CORRECT_CRT;

      const achSnap = await adminDb.collection(`users/${uid}/achievements`).get();
      const existingUnlockedIds = new Set(achSnap.docs.filter((d) => d.data().unlocked).map((d) => d.id));

      const result = await adminDb.runTransaction(async (tx) => {
        const userRef = adminDb.doc(`users/${uid}`);
        const claimRef = adminDb.doc(`users/${uid}/brainChallenges/${todayKey}`);
        const ledgerRef = adminDb.doc(`users/${uid}/ledger/brain_${todayKey}`);

        const [userSnap, claimSnap, ledgerSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(claimRef),
          tx.get(ledgerRef),
        ]);

        if (!userSnap.exists) throw new Error('PROFILE_NOT_FOUND');
        if (claimSnap.exists || ledgerSnap.exists) throw new Error('ALREADY_COMPLETED');

        const data = userSnap.data()!;
        const prevBalance = Number(data.crtBalance || 0);
        const nextBalance = addCrtExact(prevBalance, awardedCrt);
        const nextStreak =
          data.dailyBrainLastDate === yesterdayKey ? Number(data.dailyBrainStreak || 0) + 1 : 1;
        const nextTotalCompleted = Number(data.dailyBrainTotalCompleted || 0) + 1;
        const nextTotalBrainCrt = addCrtExact(Number(data.dailyBrainTotalCrt || 0), awardedCrt);

        const preparedRef = data.invitedBy
          ? await readReferralCommissionStateTx(tx, {
              referredUid: uid,
              inviterUid: data.invitedBy,
              eligibleAmount: awardedCrt,
              sourceEventId: `brain_${todayKey}`,
              qualifiesReferral: true,
              description: `5% commission from referred miner Daily Brain Challenge (${score}/${totalQuestions})`,
            })
          : null;

        const achMeta = await evaluateAchievementsTx(
          tx,
          uid,
          {
            miningActions: data.miningActions || 1,
            tapCount: data.tapCount || 0,
            dailyStreak: data.dailyStreak || 0,
            distinctVisitDays: data.distinctVisitDays || 1,
            successfulReferrals: data.successfulReferrals || 0,
            approvedCommunityMessages: data.approvedCommunityMessages || 0,
            tier: (data.tier as MiningTier) || 'plus2',
            crtBalance: nextBalance,
          },
          existingUnlockedIds,
          nowIso
        );

        const summaryRecord = {
          userId: uid,
          dateKey: todayKey,
          title: deck.title,
          theme: deck.theme,
          score,
          totalQuestions,
          accuracyPct,
          awardedCrt,
          apiSource: deck.apiSource,
          gradedAnswers,
          completedAt: nowIso,
        };

        tx.set(claimRef, summaryRecord);

        tx.update(userRef, {
          crtBalance: nextBalance,
          dailyBrainStreak: nextStreak,
          dailyBrainLastDate: todayKey,
          dailyBrainTotalCompleted: nextTotalCompleted,
          dailyBrainTotalCrt: nextTotalBrainCrt,
          completedAchievementsCount: achMeta.unlockedCount,
          verificationBadgeTier: achMeta.verificationBadgeTier,
          updatedAt: FieldValue.serverTimestamp(),
        });

        tx.set(ledgerRef, {
          transactionId: ledgerRef.id,
          userId: uid,
          eventType: 'brain_challenge_reward',
          amount: awardedCrt,
          timestamp: nowIso,
          sourceId: `brain_${todayKey}`,
          status: 'approved',
          description: `Daily Brain Challenge (${score}/${totalQuestions} correct · +${awardedCrt} CRT)`,
          previousBalance: prevBalance,
          newBalance: nextBalance,
          balanceAfter: nextBalance,
        });

        writeReferralCommissionTx(tx, preparedRef, nowIso);

        return {
          completed: true,
          dateKey: todayKey,
          title: deck.title,
          theme: deck.theme,
          score,
          totalQuestions,
          accuracyPct,
          awardedCrt,
          completedAt: nowIso,
          apiSource: deck.apiSource,
          gradedAnswers,
          currentStreak: nextStreak,
          referralCommissionPaid: Boolean(preparedRef),
          user: {
            ...data,
            crtBalance: nextBalance,
            dailyBrainStreak: nextStreak,
            dailyBrainLastDate: todayKey,
            dailyBrainTotalCompleted: nextTotalCompleted,
            dailyBrainTotalCrt: nextTotalBrainCrt,
            completedAchievementsCount: achMeta.unlockedCount,
            verificationBadgeTier: achMeta.verificationBadgeTier,
          },
          serverTime: nowIso,
        };
      });

      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'ALREADY_COMPLETED') {
        return res.status(409).json({
          error: 'ALREADY_COMPLETED',
          message: `You have already completed today's Daily Brain Challenge (${todayKey}). Return tomorrow at 00:00 ${DAILY_RESET_TIMEZONE}.`,
        });
      }
      return handleFirestoreAdminError(err, res);
    }
  });

  app.use('/api', (req: Request, res: Response) => {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  return app;
}
