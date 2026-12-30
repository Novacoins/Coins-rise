import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureAnonymousSession,
  getOrCreateBrowserDeviceId,
  handleFirestoreError,
  linkAnonymousWithEmail,
  linkAnonymousWithGoogle,
  OperationType,
  sendAccountPasswordReset,
  signInWithEmailAccount,
  signInWithGoogleAccount,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  computeServerAuthoritativeSettlement,
  CURRENT_TOUR_VERSION,
  DAILY_RESET_TIMEZONE,
  DailyBrainChallengeTodayResponse,
  DEFAULT_PUBLIC_SITE_URL,
  formatScaledUnits,
  fromScaledUnits,
  GenderValue,
  getAfricaLagosDateKey,
  getDailyRewardForDay,
  getYesterdayAfricaLagosDateKey,
  MiningProgressionInfo,
  MiningTier,
  PageRoute,
  PLUS_5_THRESHOLD_MS,
  resolveApiUrl,
  THIRD_PARTY_WIDGET_CONSENT_KEY,
  toScaledUnits,
  VerificationBadgeTier,
} from '../shared/constants';

export interface UserProfileData {
  uid: string;
  displayName: string;
  isAnonymous: boolean;
  linkedEmail: string;
  crtBalance: number;
  tier: MiningTier;
  miningRatePerSec: number;
  miningStartedAt: string;
  lastSettledAt: string;
  accumulatedMiningEarnings?: number;
  miningStatus?: 'active' | 'paused';
  miningProgression?: MiningProgressionInfo;
  plus5UnlockedAt: string;
  plus5CelebrationShown: boolean;
  plus10UpgradedAt: string;
  miningActions: number;
  tapCount: number;
  dailyTapCount: number;
  dailyTapDate: string;
  lastTapAt: string;
  dailyStreak: number;
  lastDailyClaimDate: string;
  distinctVisitDays: number;
  lastVisitDate: string;
  approvedCommunityMessages: number;
  dailyImageUploadCount: number;
  dailyImageUploadDate: string;
  referralCode: string;
  invitedBy: string;
  referralAttributedAt: string;
  invitedCount: number;
  successfulReferrals: number;
  totalReferralEarnings: number;
  tourCompleted: boolean;
  tourVersion: string;
  soundEnabled: boolean;
  reducedMotion: boolean;
  notificationsEnabled?: boolean;
  gender?: GenderValue;
  countryCode?: string;
  avatarId?: string;
  completedAchievementsCount?: number;
  verificationBadgeTier?: VerificationBadgeTier;
  dailyBrainStreak?: number;
  dailyBrainLastDate?: string;
  dailyBrainTotalCompleted?: number;
  dailyBrainTotalCrt?: number;
  deviceId?: string;
  createdAt: string;
}

export interface PlatformConfigData {
  crtToUsdPolicyEnabled: boolean;
  crtToUsdLabel: string;
  dailyResetTimezone: string;
  redemptionEnabled: boolean;
}

export interface IntegrationStatus {
  coingeckoConfigured: boolean;
  coingeckoApiKeyConfigured?: boolean;
  openaiModerationConfigured: boolean;
  paymentConfigured: boolean;
  supportEmailConfigured?: boolean;
  dailyBrainChallengeConfigured?: boolean;
  redemptionConfigured: boolean;
  dailyResetTimezone: string;
  publicAppUrl?: string;
}

export interface ToastNotice {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface CoinsRiseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  user: UserProfileData | null;
  liveCrtBalance: number;
  liveCrtUnits: bigint;
  liveCrtFormatted9: string;
  platformConfig: PlatformConfigData;
  integrations: IntegrationStatus;
  isAdmin: boolean;
  loading: boolean;
  iamSetupRequired: boolean;
  iamErrorMessage: string;
  rewardPulseKey: number;
  lastRewardEvent: { amountCrt: number; source: string; timestamp: number } | null;
  triggerRewardTransfer: (amountCrt: number, source: string) => void;
  connectionError: string;
  offline: boolean;
  currentRoute: PageRoute;
  navigate: (route: PageRoute, sectionId?: string) => void;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  plus5ModalOpen: boolean;
  setPlus5ModalOpen: (open: boolean) => void;
  thirdPartyWidgetsConsent: boolean;
  setThirdPartyWidgetsConsent: (allowed: boolean) => void;
  toasts: ToastNotice[];
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
  apiFetch: <T = any>(path: string, init?: RequestInit) => Promise<T>;
  refreshSession: () => Promise<void>;
  syncUserFromServer: (nextUser: UserProfileData) => void;
  updatePreferences: (patch: Partial<Pick<UserProfileData, 'displayName' | 'soundEnabled' | 'reducedMotion' | 'notificationsEnabled' | 'gender' | 'countryCode' | 'avatarId' | 'tourCompleted' | 'tourVersion' | 'plus5CelebrationShown'>>) => Promise<void>;
  notifications: Array<{ id: string; title: string; body: string; read: boolean; createdAt: string }>;
  unreadNotificationsCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  daysRemainingToPlus5: number;
  plus5RemainingLabel: string;
  plus5ProgressPct: number;
  lagosTodayKey: string;
  nextDailyRewardCrt: number;
  nextDailyScheduleDay: number;
  accountAuthBusy: boolean;
  accountAuthStatus: { type: 'success' | 'error' | 'conflict'; code?: string; message: string } | null;
  clearAccountAuthStatus: () => void;
  linkWithGoogle: () => Promise<boolean>;
  signInExistingGoogle: () => Promise<boolean>;
  linkWithEmail: (email: string, password: string) => Promise<boolean>;
  signInExistingEmail: (email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  isLocalMode: boolean;
  storageMode: 'firebase' | 'local';
  notificationPermission: NotificationPermission | 'unsupported';
  requestBrowserNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  brainChallengeCache: {
    uid: string;
    dateKey: string;
    data: DailyBrainChallengeTodayResponse;
    fetchedAt: number;
  } | null;
  setBrainChallengeCache: (data: DailyBrainChallengeTodayResponse | null) => void;
  preloadBrainChallenge: () => void;
}

const CoinsRiseContext = createContext<CoinsRiseContextValue | null>(null);

const DEFAULT_CONFIG: PlatformConfigData = {
  crtToUsdPolicyEnabled: false,
  crtToUsdLabel: 'Estimated value unavailable',
  dailyResetTimezone: DAILY_RESET_TIMEZONE,
  redemptionEnabled: false,
};

const DEFAULT_INTEGRATIONS: IntegrationStatus = {
  coingeckoConfigured: false,
  coingeckoApiKeyConfigured: false,
  openaiModerationConfigured: false,
  paymentConfigured: false,
  supportEmailConfigured: false,
  dailyBrainChallengeConfigured: true,
  redemptionConfigured: false,
  dailyResetTimezone: DAILY_RESET_TIMEZONE,
  publicAppUrl: DEFAULT_PUBLIC_SITE_URL,
};

const PENDING_REF_STORAGE_KEY = 'coinsrise_pending_ref';

function captureUrlReferralParam(): string {
  if (typeof window === 'undefined') return '';
  try {
    const searchRef = new URLSearchParams(window.location.search).get('ref');
    let raw = searchRef || '';
    if (!raw && window.location.hash && window.location.hash.includes('ref=')) {
      const hashQuery = window.location.hash.split('?')[1] || window.location.hash.replace(/^#/, '');
      raw = new URLSearchParams(hashQuery).get('ref') || '';
    }
    const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
    if (clean.length >= 4) {
      localStorage.setItem(PENDING_REF_STORAGE_KEY, clean);
      return clean;
    }
    return (localStorage.getItem(PENDING_REF_STORAGE_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export const CoinsRiseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfileData | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfigData>(DEFAULT_CONFIG);
  const [integrations, setIntegrations] = useState<IntegrationStatus>(DEFAULT_INTEGRATIONS);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [iamSetupRequired, setIamSetupRequired] = useState(false);
  const [iamErrorMessage, setIamErrorMessage] = useState('');
  const [rewardPulseKey, setRewardPulseKey] = useState(0);
  const [lastRewardEvent, setLastRewardEvent] = useState<{
    amountCrt: number;
    source: string;
    timestamp: number;
  } | null>(null);
  const [connectionError, setConnectionError] = useState('');
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [storageMode] = useState<'firebase' | 'local'>('firebase');
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [currentRoute, setCurrentRoute] = useState<PageRoute>('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [plus5ModalOpen, setPlus5ModalOpen] = useState(false);
  const [thirdPartyWidgetsConsent, setThirdPartyWidgetsConsentState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THIRD_PARTY_WIDGET_CONSENT_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: string; title: string; body: string; read: boolean; createdAt: string }>
  >([]);
  const [tickNow, setTickNow] = useState(Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const sessionInitializedRef = useRef(false);
  const lastAuthUidRef = useRef<string | null>(null);
  const lastSettleAttemptRef = useRef(0);
  const lastInitRetryRef = useRef(0);
  const lastRewardTriggerRef = useRef<{ amountCrt: number; ts: number; source: string } | null>(null);
  const [brainChallengeCache, setBrainChallengeCacheState] = useState<{
    uid: string;
    dateKey: string;
    data: DailyBrainChallengeTodayResponse;
    fetchedAt: number;
  } | null>(null);
  const brainChallengeCacheRef = useRef<{
    uid: string;
    dateKey: string;
    data: DailyBrainChallengeTodayResponse;
    fetchedAt: number;
  } | null>(null);
  const brainPreloadInFlightRef = useRef(false);
  const [accountAuthBusy, setAccountAuthBusy] = useState(false);
  const [accountAuthStatus, setAccountAuthStatus] = useState<{
    type: 'success' | 'error' | 'conflict';
    code?: string;
    message: string;
  } | null>(null);
  const clearAccountAuthStatus = useCallback(() => setAccountAuthStatus(null), []);

  const triggerRewardTransfer = useCallback((amountCrt: number, source: string) => {
    if (!Number.isFinite(amountCrt) || amountCrt <= 0) return;
    const now = Date.now();
    const prev = lastRewardTriggerRef.current;
    // Prevent duplicate floating badge when apiFetch and syncUserFromServer fire for the same reward
    if (
      prev &&
      now - prev.ts < 1500 &&
      source === 'balance_sync' &&
      Math.abs(prev.amountCrt - amountCrt) < 0.02
    ) {
      return;
    }
    lastRewardTriggerRef.current = { amountCrt, ts: now, source };
    setLastRewardEvent({ amountCrt, source, timestamp: now });
    setRewardPulseKey((k) => k + 1);
  }, []);

  const setThirdPartyWidgetsConsent = useCallback((allowed: boolean) => {
    setThirdPartyWidgetsConsentState(allowed);
    try {
      localStorage.setItem(THIRD_PARTY_WIDGET_CONSENT_KEY, allowed ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }, []);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const navigate = useCallback((route: PageRoute, sectionId?: string) => {
    setCurrentRoute(route);
    setMenuOpen(false);
    if (typeof window !== 'undefined') {
      if (sectionId) {
        window.setTimeout(() => {
          const target = document.getElementById(sectionId);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 80);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  // Online / offline listener
  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Live 1s display ticker (smooth visual accrual while backend remains authoritative)
  useEffect(() => {
    const timer = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const requestBrowserNotificationPermission = useCallback(async (): Promise<
    NotificationPermission | 'unsupported'
  > => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported';
    }
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      return perm;
    } catch {
      const perm = Notification.permission;
      setNotificationPermission(perm);
      return perm;
    }
  }, []);

  const apiFetch = useCallback(
    async <T = any>(path: string, init: RequestInit = {}): Promise<T> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const offlineErr = new Error(
          'You appear to be offline. Connect to the internet to sync your Coins Rise balance and claim rewards.'
        );
        (offlineErr as any).code = 'OFFLINE';
        (offlineErr as any).isTransient = true;
        throw offlineErr;
      }

      const currentUser = auth.currentUser || (await ensureAnonymousSession());
      const token = await currentUser.getIdToken();
      const headers = new Headers(init.headers || {});
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const targetUrl = resolveApiUrl(path);
      const method = (init.method || 'GET').toUpperCase();
      const canRetryColdStart =
        method === 'GET' || path === '/api/session/init' || path === '/api/mining/settle';

      const performRequest = async (): Promise<globalThis.Response> => {
        try {
          return await fetch(targetUrl, { ...init, headers });
        } catch (networkErr: any) {
          if (init.signal?.aborted || networkErr?.name === 'AbortError') {
            const abortErr = new Error(
              'The request took too long to respond. Please check your connection and tap Retry.'
            );
            (abortErr as any).code = 'REQUEST_TIMEOUT';
            (abortErr as any).isTransient = false;
            throw abortErr;
          }
          const msg =
            networkErr instanceof Error && networkErr.message
              ? networkErr.message
              : 'Network connection error.';
          const err = new Error(
            `Unable to reach the Coins Rise server (${msg}). If the server is waking up, please wait a few seconds and retry.`
          );
          (err as any).code = 'NETWORK_UNREACHABLE';
          (err as any).isTransient = true;
          throw err;
        }
      };

      let resp: globalThis.Response;
      try {
        resp = await performRequest();
        if ((resp.status === 502 || resp.status === 503 || resp.status === 504) && canRetryColdStart) {
          const peek = await resp.clone().json().catch(() => null);
          const skipRetryErrors = new Set([
            'IAM_SETUP_REQUIRED',
            'BRAIN_CHALLENGE_UNAVAILABLE',
            'BRAIN_CHALLENGE_NOT_CONFIGURED',
            'BRAIN_CHALLENGE_RATE_LIMITED',
            'REDEMPTION_SETUP_REQUIRED',
          ]);
          if (!skipRetryErrors.has(String(peek?.error || '')) && !init.signal?.aborted) {
            await new Promise((r) => setTimeout(r, 2000));
            if (!init.signal?.aborted) {
              resp = await performRequest();
            }
          }
        }
      } catch (err: any) {
        if (err?.isTransient && canRetryColdStart && !init.signal?.aborted) {
          await new Promise((r) => setTimeout(r, 1500));
          resp = await performRequest();
        } else {
          throw err;
        }
      }

      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? await resp.json().catch(() => ({}))
        : {};
      if (typeof data?.serverTime === 'string') {
        const srvMs = Date.parse(data.serverTime);
        if (Number.isFinite(srvMs)) {
          setServerOffsetMs(srvMs - Date.now());
        }
      }
      if (!resp.ok) {
        if (data?.error === 'IAM_SETUP_REQUIRED') {
          setIamSetupRequired(true);
          setIamErrorMessage(data.message || 'Server credentials or IAM permissions needed for coins-rise.');
        }
        const fallbackMsg =
          resp.status === 404 && !contentType.includes('application/json')
            ? `Backend API endpoint (${path}) was not found (404). Verify your Render backend URL / VITE_API_BASE_URL configuration.`
            : `Request failed (${resp.status})`;
        const err = new Error(data?.message || fallbackMsg);
        (err as any).code = data?.error || `HTTP_${resp.status}`;
        (err as any).payload = data;
        throw err;
      }
      setIamSetupRequired(false);
      setIamErrorMessage('');
      const awarded = Number(data?.awardedCrt || data?.rewardAmount || 0);
      if (awarded > 0) {
        triggerRewardTransfer(awarded, path);
      }
      return data as T;
    },
    [triggerRewardTransfer]
  );

  const mergeMonotonicUser = useCallback(
    (prev: UserProfileData | null, incoming: UserProfileData): UserProfileData => {
      if (!prev || prev.uid !== incoming.uid) return incoming;
      const prevSettledMs = Date.parse(prev.lastSettledAt || '') || 0;
      const nextSettledMs = Date.parse(incoming.lastSettledAt || '') || 0;
      // Ignore stale balance snapshot if a newer server settlement is already applied
      if (nextSettledMs > 0 && prevSettledMs > 0 && nextSettledMs < prevSettledMs) {
        return {
          ...incoming,
          crtBalance: prev.crtBalance,
          lastSettledAt: prev.lastSettledAt,
        };
      }
      return { ...prev, ...incoming };
    },
    []
  );

  const syncUserFromServer = useCallback((nextUser: UserProfileData) => {
    if (!nextUser) return;
    setUser((prev) => {
      const merged = mergeMonotonicUser(prev, nextUser);
      if (
        prev &&
        prev.uid === nextUser.uid &&
        Number(merged.crtBalance) > Number(prev.crtBalance) + 0.01
      ) {
        const delta = Math.round((Number(merged.crtBalance) - Number(prev.crtBalance)) * 100) / 100;
        triggerRewardTransfer(delta, 'balance_sync');
      }
      return merged;
    });
    setTickNow(Date.now());
    if (nextUser.tier === 'plus5' && !nextUser.plus5CelebrationShown) {
      setPlus5ModalOpen(true);
    }
  }, [mergeMonotonicUser, triggerRewardTransfer]);

  const refreshSession = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionError(
        'You are offline. Reconnect to the internet to sync your Coins Rise account and claim rewards.'
      );
      setLoading(false);
      return;
    }
    try {
      const pendingRef = captureUrlReferralParam();
      const deviceId = getOrCreateBrowserDeviceId();
      const data = await apiFetch<{
        user: UserProfileData;
        isAdmin: boolean;
        platformConfig?: PlatformConfigData;
        integrations?: IntegrationStatus;
      }>('/api/session/init', {
        method: 'POST',
        body: JSON.stringify({
          ...(pendingRef ? { referralCode: pendingRef } : {}),
          ...(deviceId ? { deviceId } : {}),
        }),
      });

      setIamSetupRequired(false);
      setIamErrorMessage('');
      setConnectionError('');
      setUser((prev) => mergeMonotonicUser(prev, data.user));
      try {
        localStorage.setItem('coinsrise_active_uid', data.user.uid);
      } catch {
        // ignore storage quota errors
      }
      setIsAdmin(Boolean(data.isAdmin));
      if (data.platformConfig) setPlatformConfig(data.platformConfig);
      if (data.integrations) setIntegrations(data.integrations);

      apiFetch<{ notifications: Array<{ id: string; title: string; body: string; read: boolean; createdAt: string }> }>('/api/user/notifications')
        .then((nRes) => {
          if (Array.isArray(nRes?.notifications)) {
            setNotifications(nRes.notifications);
          }
        })
        .catch(() => {});

      if (data.user.tier === 'plus5' && !data.user.plus5CelebrationShown) {
        setPlus5ModalOpen(true);
      }

      const localTourDone = localStorage.getItem('coinsrise_tour_done_v1') === 'true';
      if (!data.user.tourCompleted && !localTourDone) {
        setTourOpen(true);
      }

      if (pendingRef && !data.user.invitedBy && pendingRef !== data.user.referralCode) {
        try {
          await apiFetch('/api/referral/apply', {
            method: 'POST',
            body: JSON.stringify({ code: pendingRef }),
          });
          localStorage.removeItem(PENDING_REF_STORAGE_KEY);
          const refreshed = await apiFetch<{ user: UserProfileData }>('/api/session/init', {
            method: 'POST',
          }).catch(() => null);
          if (refreshed?.user) setUser(refreshed.user);
          notify('success', `Referral code ${pendingRef} linked to your account.`);
        } catch (refErr: any) {
          const errCode = refErr?.code;
          if (
            errCode === 'ALREADY_ATTRIBUTED' ||
            errCode === 'SELF_REFERRAL' ||
            errCode === 'REFERRAL_LOOP' ||
            errCode === 'CODE_NOT_FOUND'
          ) {
            localStorage.removeItem(PENDING_REF_STORAGE_KEY);
          }
        }
      } else if (pendingRef && (data.user.invitedBy || pendingRef === data.user.referralCode)) {
        const attributedMs = Date.parse(data.user.referralAttributedAt || '');
        if (
          data.user.invitedBy &&
          Number.isFinite(attributedMs) &&
          Math.abs(Date.now() - attributedMs) < 15_000
        ) {
          notify('success', `Referral code ${pendingRef} linked to your account.`);
        }
        localStorage.removeItem(PENDING_REF_STORAGE_KEY);
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code !== 'IAM_SETUP_REQUIRED') {
        const msg =
          code === 'auth/unauthorized-domain'
            ? 'This domain is not yet added to Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.'
            : code === 'auth/operation-not-allowed'
            ? 'Anonymous sign-in is disabled in Firebase Authentication. Enable Anonymous sign-in in Firebase Console.'
            : err?.message ||
              'Unable to reach the Coins Rise server right now. Rewards are paused until the connection is restored.';
        setConnectionError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, mergeMonotonicUser, notify]);

  // Capture any ?ref=CODE immediately on mount before auth completes
  useEffect(() => {
    captureUrlReferralParam();
  }, []);

  // Boot Firebase Auth directly for every browser/device (automatic guest anonymous session)
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    let unsub = () => {};
    try {
      unsub = onAuthStateChanged(
        auth,
        async (fbUser) => {
          if (!fbUser) {
            lastAuthUidRef.current = null;
            try {
              await ensureAnonymousSession();
            } catch (authErr: any) {
              const code = String(authErr?.code || '');
              setConnectionError(
                code === 'auth/unauthorized-domain'
                  ? 'This website domain is not yet listed under Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.'
                  : code === 'auth/operation-not-allowed'
                  ? 'Anonymous authentication is disabled in Firebase Console. Enable it under Authentication → Sign-in method.'
                  : authErr?.message ||
                    'Unable to initialize secure Coins Rise session. Please check your connection and retry.'
              );
              setAuthReady(true);
              setLoading(false);
            }
            return;
          }
          const uidChanged = lastAuthUidRef.current !== null && lastAuthUidRef.current !== fbUser.uid;
          lastAuthUidRef.current = fbUser.uid;
          setFirebaseUser(fbUser);
          setAuthReady(true);
          if (!sessionInitializedRef.current || uidChanged) {
            sessionInitializedRef.current = true;
            if (uidChanged) {
              setUser(null);
              setLastRewardEvent(null);
              lastRewardTriggerRef.current = null;
              brainChallengeCacheRef.current = null;
              setBrainChallengeCacheState(null);
              setLoading(true);
            }
            await refreshSession();
          }
        },
        (authErr: any) => {
          setConnectionError(
            authErr?.message ||
              'Authentication service is temporarily unavailable. Please tap Retry.'
          );
          setAuthReady(true);
          setLoading(false);
        }
      );
    } catch (err: any) {
      setConnectionError(
        err?.message || 'Unable to start Firebase authentication. Please refresh or tap Retry.'
      );
      setAuthReady(true);
      setLoading(false);
    }
    return () => {
      unsub();
    };
  }, [refreshSession]);

  // Listen to notifications & live user profile doc from Firestore for cross-device sync
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || iamSetupRequired) return;
    const uid = firebaseUser.uid;
    const path = `users/${uid}/notifications`;
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const unsubNotifs = onSnapshot(
      q,
      (snap) => {
        setNotifications(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
      },
      () => {
        apiFetch('/api/user/notifications')
          .then((nRes) => {
            if (Array.isArray(nRes?.notifications)) {
              setNotifications(nRes.notifications);
            }
          })
          .catch(() => {});
      }
    );

    const unsubUserDoc = onSnapshot(
      doc(db, `users/${uid}`),
      (snap) => {
        if (!snap.exists()) return;
        const remote = snap.data() as UserProfileData;
        setUser((prev) => mergeMonotonicUser(prev, remote));
      },
      (err) => {
        console.warn('User profile listener notice:', err.message);
      }
    );

    return () => {
      unsubNotifs();
      unsubUserDoc();
    };
  }, [authReady, firebaseUser?.uid, iamSetupRequired, apiFetch, mergeMonotonicUser]);

  // Retry session initialization on wake-up/tab focus/visibility when user is not yet loaded
  useEffect(() => {
    if (!authReady || user || offline || iamSetupRequired) return;
    let cancelled = false;
    let attempts = 0;

    const retryInit = () => {
      if (cancelled) return;
      const now = Date.now();
      if (now - lastInitRetryRef.current < 10_000) return;
      lastInitRetryRef.current = now;
      refreshSession();
    };

    const scheduleAutoRetry = () => {
      if (cancelled || attempts >= 3) return;
      attempts += 1;
      window.setTimeout(() => {
        if (!cancelled) {
          retryInit();
          scheduleAutoRetry();
        }
      }, 8_000);
    };
    scheduleAutoRetry();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') retryInit();
    };
    window.addEventListener('focus', retryInit);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', retryInit);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authReady, user, offline, iamSetupRequired, refreshSession]);

  // Background periodic settlement every 45s + immediate throttled settlement on tab return / focus
  useEffect(() => {
    if (!user || !authReady || iamSetupRequired) return;

    const triggerServerSettle = () => {
      if (offline) return;
      const now = Date.now();
      if (now - lastSettleAttemptRef.current < 15_000) return;
      lastSettleAttemptRef.current = now;
      apiFetch('/api/mining/settle', { method: 'POST' })
        .then((res) => {
          if (res?.user) {
            setUser((prev) => mergeMonotonicUser(prev, res.user));
            if (res.user.tier === 'plus5' && !res.user.plus5CelebrationShown) {
              setPlus5ModalOpen(true);
            }
          }
        })
        .catch(() => {});
    };

    const interval = setInterval(triggerServerSettle, 45_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setTickNow(Date.now());
        triggerServerSettle();
      }
    };
    const onFocus = () => {
      setTickNow(Date.now());
      triggerServerSettle();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [authReady, user?.uid, iamSetupRequired, offline, apiFetch]);

  const updatePreferences = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfileData,
          | 'displayName'
          | 'soundEnabled'
          | 'reducedMotion'
          | 'notificationsEnabled'
          | 'gender'
          | 'countryCode'
          | 'avatarId'
          | 'tourCompleted'
          | 'tourVersion'
          | 'plus5CelebrationShown'
        >
      >
    ) => {
      if (patch.tourCompleted) {
        localStorage.setItem('coinsrise_tour_done_v1', 'true');
      }
      setUser((prev) => (prev ? { ...prev, ...patch } : prev));
      if (!firebaseUser?.uid || iamSetupRequired) {
        return;
      }
      const userPath = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, userPath), {
          ...patch,
          tourVersion: CURRENT_TOUR_VERSION,
          updatedAt: serverTimestamp(),
        });
      } catch (err: any) {
        try {
          const res = await apiFetch<{ user?: UserProfileData }>('/api/user/preferences', {
            method: 'POST',
            body: JSON.stringify({ ...patch, tourVersion: CURRENT_TOUR_VERSION }),
          });
          if (res?.user) {
            setUser(res.user);
          }
        } catch (apiErr: any) {
          if (err?.code !== 'permission-denied') {
            handleFirestoreError(err, OperationType.UPDATE, userPath);
          } else {
            notify('error', apiErr?.message || 'Could not update profile preference.');
          }
        }
      }
    },
    [firebaseUser?.uid, iamSetupRequired, apiFetch, notify]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      if (!firebaseUser?.uid) return;
      try {
        await updateDoc(doc(db, `users/${firebaseUser.uid}/notifications/${id}`), { read: true });
      } catch {
        await apiFetch('/api/user/notifications/read', {
          method: 'POST',
          body: JSON.stringify({ id }),
        }).catch(() => {});
      }
    },
    [firebaseUser?.uid, apiFetch]
  );

  const mapAuthErrorMessage = (err: any): { message: string; isConflict: boolean; code: string } => {
    const code = String(err?.code || '');
    if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
      return {
        isConflict: true,
        code,
        message:
          'This Google account or email is already linked to another Coins Rise account. No balances were overwritten or merged. Switch to "Load Existing Account" below to sign in safely and recover that account.',
      };
    }
    if (code === 'auth/popup-blocked') {
      return {
        isConflict: false,
        code,
        message: 'Pop-up was blocked by your browser. Allow pop-ups for this site or link with Email & Password below.',
      };
    }
    if (code === 'auth/popup-closed-by-user') {
      return {
        isConflict: false,
        code,
        message: 'Google sign-in window was closed before completing.',
      };
    }
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return {
        isConflict: false,
        code,
        message: 'Incorrect email or password. Double-check your credentials or request a password reset.',
      };
    }
    if (code === 'auth/weak-password') {
      return {
        isConflict: false,
        code,
        message: 'Please choose a stronger password (at least 6 characters).',
      };
    }
    if (code === 'auth/invalid-email') {
      return {
        isConflict: false,
        code,
        message: 'Please enter a valid email address.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        isConflict: false,
        code,
        message: 'This sign-in provider is not enabled yet in Firebase Console → Authentication → Sign-in method.',
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        isConflict: false,
        code,
        message: 'This domain is not yet in Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
      };
    }
    return {
      isConflict: false,
      code,
      message: err?.message || 'Account sign-in / linking failed.',
    };
  };

  const linkWithGoogle = useCallback(async (): Promise<boolean> => {
    setAccountAuthBusy(true);
    setAccountAuthStatus(null);
    try {
      const updated = await linkAnonymousWithGoogle();
      setFirebaseUser(updated);
      await refreshSession();
      const msg = `Account Protected! Google (${updated.email || 'Google Account'}) is now linked to UID ${updated.uid}. Your CRT balance, tier, referrals, and history were preserved.`;
      setAccountAuthStatus({ type: 'success', message: msg });
      notify('success', msg);
      return true;
    } catch (err: any) {
      const mapped = mapAuthErrorMessage(err);
      setAccountAuthStatus({
        type: mapped.isConflict ? 'conflict' : 'error',
        code: mapped.code,
        message: mapped.message,
      });
      notify('error', mapped.message);
      return false;
    } finally {
      setAccountAuthBusy(false);
    }
  }, [refreshSession, notify]);

  const signInExistingGoogle = useCallback(async (): Promise<boolean> => {
    setAccountAuthBusy(true);
    setAccountAuthStatus(null);
    try {
      const signedUser = await signInWithGoogleAccount();
      setFirebaseUser(signedUser);
      setLastRewardEvent(null);
      lastRewardTriggerRef.current = null;
      await refreshSession();
      const msg = `Recovered your Google Coins Rise account (${signedUser.email || signedUser.uid}). Original balance & history loaded.`;
      setAccountAuthStatus({ type: 'success', message: msg });
      notify('success', msg);
      return true;
    } catch (err: any) {
      const mapped = mapAuthErrorMessage(err);
      setAccountAuthStatus({
        type: mapped.isConflict ? 'conflict' : 'error',
        code: mapped.code,
        message: mapped.message,
      });
      notify('error', mapped.message);
      return false;
    } finally {
      setAccountAuthBusy(false);
    }
  }, [refreshSession, notify]);

  const linkWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAccountAuthBusy(true);
      setAccountAuthStatus(null);
      try {
        const updated = await linkAnonymousWithEmail(email, password);
        setFirebaseUser(updated);
        await refreshSession();
        const msg = `Account Protected! Email ${updated.email || email} is now linked to UID ${updated.uid}. Your CRT balance, tier, referrals, and history were preserved.`;
        setAccountAuthStatus({ type: 'success', message: msg });
        notify('success', msg);
        return true;
      } catch (err: any) {
        const mapped = mapAuthErrorMessage(err);
        setAccountAuthStatus({
          type: mapped.isConflict ? 'conflict' : 'error',
          code: mapped.code,
          message: mapped.message,
        });
        notify('error', mapped.message);
        return false;
      } finally {
        setAccountAuthBusy(false);
      }
    },
    [refreshSession, notify]
  );

  const signInExistingEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAccountAuthBusy(true);
      setAccountAuthStatus(null);
      try {
        const signedUser = await signInWithEmailAccount(email, password);
        setFirebaseUser(signedUser);
        setLastRewardEvent(null);
        lastRewardTriggerRef.current = null;
        await refreshSession();
        const msg = `Recovered your Coins Rise account (${signedUser.email || email}). Original balance & history loaded.`;
        setAccountAuthStatus({ type: 'success', message: msg });
        notify('success', msg);
        return true;
      } catch (err: any) {
        const mapped = mapAuthErrorMessage(err);
        setAccountAuthStatus({
          type: mapped.isConflict ? 'conflict' : 'error',
          code: mapped.code,
          message: mapped.message,
        });
        notify('error', mapped.message);
        return false;
      } finally {
        setAccountAuthBusy(false);
      }
    },
    [refreshSession, notify]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<boolean> => {
      if (!email.trim()) {
        const msg = 'Enter your linked email address first.';
        setAccountAuthStatus({ type: 'error', message: msg });
        notify('error', msg);
        return false;
      }
      setAccountAuthBusy(true);
      setAccountAuthStatus(null);
      try {
        await sendAccountPasswordReset(email);
        const msg = `Password reset link sent to ${email.trim()}.`;
        setAccountAuthStatus({ type: 'success', message: msg });
        notify('success', msg);
        return true;
      } catch (err: any) {
        const mapped = mapAuthErrorMessage(err);
        setAccountAuthStatus({ type: 'error', code: mapped.code, message: mapped.message });
        notify('error', mapped.message);
        return false;
      } finally {
        setAccountAuthBusy(false);
      }
    },
    [notify]
  );

  const effectiveNowMs = tickNow + serverOffsetMs;

  const lagosTodayKey = useMemo(
    () => getAfricaLagosDateKey(new Date(effectiveNowMs)),
    [effectiveNowMs]
  );

  // Smooth live balance interpolation using piecewise tier rate & exact BigInt scaled arithmetic
  const { liveCrtUnits, liveCrtBalance, liveCrtFormatted9 } = useMemo(() => {
    if (!user) {
      return { liveCrtUnits: 0n, liveCrtBalance: 0, liveCrtFormatted9: '0.000000000' };
    }
    const baseUnits = toScaledUnits(user.crtBalance || 0);
    const miningStartedMs = Date.parse(user.miningStartedAt || user.createdAt || '') || effectiveNowMs;
    const lastMs = Date.parse(user.lastSettledAt || user.createdAt || '') || effectiveNowMs;
    const settlement = computeServerAuthoritativeSettlement({
      currentTier: user.tier,
      miningStartedMs,
      lastSettledMs: lastMs,
      plus5UnlockedAtMs: user.plus5UnlockedAt ? Date.parse(user.plus5UnlockedAt) : null,
      nowMs: effectiveNowMs,
    });
    const totalUnits = baseUnits + settlement.accruedUnits;
    return {
      liveCrtUnits: totalUnits,
      liveCrtBalance: fromScaledUnits(totalUnits),
      liveCrtFormatted9: formatScaledUnits(totalUnits, 9),
    };
  }, [user, effectiveNowMs]);

  const { daysRemainingToPlus5, plus5RemainingLabel, plus5ProgressPct } = useMemo(() => {
    if (!user) return { daysRemainingToPlus5: 37, plus5RemainingLabel: '37 Days Left', plus5ProgressPct: 0 };
    if (user.tier === 'plus5' || user.tier === 'plus10') {
      return { daysRemainingToPlus5: 0, plus5RemainingLabel: 'Unlocked', plus5ProgressPct: 100 };
    }
    const startedMs = Date.parse(user.miningStartedAt || '') || effectiveNowMs;
    const elapsedMs = Math.max(0, effectiveNowMs - startedMs);
    const pct = Math.min(100, (elapsedMs / PLUS_5_THRESHOLD_MS) * 100);
    const remMs = Math.max(0, PLUS_5_THRESHOLD_MS - elapsedMs);
    const remTotalHours = Math.floor(remMs / (60 * 60 * 1000));
    const remDays = Math.floor(remTotalHours / 24);
    const remHours = remTotalHours % 24;
    const label =
      remDays >= 1
        ? `${remDays}d ${remHours}h Left`
        : `${Math.max(1, Math.ceil(remMs / (60 * 60 * 1000)))}h Left`;
    return { daysRemainingToPlus5: Math.ceil(remMs / (24 * 60 * 60 * 1000)), plus5RemainingLabel: label, plus5ProgressPct: pct };
  }, [user, effectiveNowMs]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const { nextDailyScheduleDay, nextDailyRewardCrt } = useMemo(() => {
    const yesterdayKey = getYesterdayAfricaLagosDateKey(new Date(effectiveNowMs));
    const claimedToday = Boolean(user && user.lastDailyClaimDate === lagosTodayKey);
    const streak = user?.dailyStreak || 0;
    if (!user) {
      return { nextDailyScheduleDay: 1, nextDailyRewardCrt: getDailyRewardForDay(1) };
    }
    const dayNum = claimedToday
      ? ((Math.max(1, streak) - 1) % 7) + 1
      : user.lastDailyClaimDate === yesterdayKey
      ? (streak % 7) + 1
      : 1;
    return {
      nextDailyScheduleDay: dayNum,
      nextDailyRewardCrt: getDailyRewardForDay(dayNum),
    };
  }, [user, lagosTodayKey, effectiveNowMs]);

  const setBrainChallengeCache = useCallback(
    (data: DailyBrainChallengeTodayResponse | null) => {
      const uid = auth.currentUser?.uid || user?.uid || '';
      if (!data || !uid) {
        brainChallengeCacheRef.current = null;
        setBrainChallengeCacheState(null);
        return;
      }
      const entry = {
        uid,
        dateKey: data.dateKey,
        data,
        fetchedAt: Date.now(),
      };
      brainChallengeCacheRef.current = entry;
      setBrainChallengeCacheState(entry);
    },
    [user?.uid]
  );

  const preloadBrainChallenge = useCallback(() => {
    const uid = auth.currentUser?.uid || user?.uid || '';
    if (!uid || iamSetupRequired || offline || brainPreloadInFlightRef.current) return;
    const todayKey = getAfricaLagosDateKey(new Date(Date.now() + serverOffsetMs));
    const existing = brainChallengeCacheRef.current;
    if (
      existing &&
      existing.uid === uid &&
      existing.dateKey === todayKey &&
      Date.now() - existing.fetchedAt < 2 * 60 * 1000
    ) {
      return;
    }
    brainPreloadInFlightRef.current = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    apiFetch<DailyBrainChallengeTodayResponse>('/api/brain-challenge/today', {
      signal: controller.signal,
    })
      .then((res) => {
        if (res && Array.isArray(res.questions) && auth.currentUser?.uid === uid) {
          setBrainChallengeCache(res);
        }
      })
      .catch(() => {
        // Silent best-effort preload; DailyBrainChallengePage handles user-visible retries
      })
      .finally(() => {
        window.clearTimeout(timer);
        brainPreloadInFlightRef.current = false;
      });
  }, [apiFetch, iamSetupRequired, offline, serverOffsetMs, setBrainChallengeCache, user?.uid]);

  const value: CoinsRiseContextValue = {
    authReady,
    firebaseUser,
    user,
    liveCrtBalance,
    liveCrtUnits,
    liveCrtFormatted9,
    platformConfig,
    integrations,
    isAdmin,
    loading,
    iamSetupRequired,
    iamErrorMessage,
    rewardPulseKey,
    lastRewardEvent,
    triggerRewardTransfer,
    connectionError,
    offline,
    currentRoute,
    navigate,
    menuOpen,
    setMenuOpen,
    tourOpen,
    setTourOpen,
    plus5ModalOpen,
    setPlus5ModalOpen,
    thirdPartyWidgetsConsent,
    setThirdPartyWidgetsConsent,
    toasts,
    notify,
    apiFetch,
    refreshSession,
    syncUserFromServer,
    updatePreferences,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    daysRemainingToPlus5,
    plus5RemainingLabel,
    plus5ProgressPct,
    lagosTodayKey,
    nextDailyRewardCrt,
    nextDailyScheduleDay,
    accountAuthBusy,
    accountAuthStatus,
    clearAccountAuthStatus,
    linkWithGoogle,
    signInExistingGoogle,
    linkWithEmail,
    signInExistingEmail,
    sendPasswordReset,
    isLocalMode: false,
    storageMode: 'firebase',
    notificationPermission,
    requestBrowserNotificationPermission,
    brainChallengeCache,
    setBrainChallengeCache,
    preloadBrainChallenge,
  };

  return <CoinsRiseContext.Provider value={value}>{children}</CoinsRiseContext.Provider>;
};

export function useCoinsRise() {
  const ctx = useContext(CoinsRiseContext);
  if (!ctx) throw new Error('useCoinsRise must be used inside CoinsRiseProvider');
  return ctx;
}
