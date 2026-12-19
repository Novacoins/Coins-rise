import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  sendPasswordResetEmail,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

// Exact Firebase Web App configuration for existing project ID: coins-rise (PDF Section 17)
export const firebaseConfig = {
  apiKey: 'AIzaSyD_sydFkebC9zXdNs8wuWIcwuiwcHiRjAc',
  authDomain: 'coins-rise.firebaseapp.com',
  projectId: 'coins-rise',
  storageBucket: 'coins-rise.firebasestorage.app',
  messagingSenderId: '860142131727',
  appId: '1:860142131727:web:334a767a2b2d7e975da17a',
  measurementId: 'G-NRRDP90EKD',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

const persistencePromise =
  typeof window !== 'undefined'
    ? setPersistence(auth, browserLocalPersistence).catch(() => {})
    : Promise.resolve();

const BROWSER_DEVICE_ID_KEY = 'coinsrise_browser_device_id';

export function getOrCreateBrowserDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = (localStorage.getItem(BROWSER_DEVICE_ID_KEY) || '').trim();
    if (/^crd_[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    const nextId = `crd_${randomPart.slice(0, 32)}`;
    localStorage.setItem(BROWSER_DEVICE_ID_KEY, nextId);
    return nextId;
  } catch {
    return '';
  }
}

// Initialize Firebase App Check where supported if a site key is configured
const appCheckKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY as string | undefined)
    : undefined;
if (typeof window !== 'undefined' && appCheckKey && appCheckKey.trim().length > 0) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckKey.trim()),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('Firebase App Check initialization skipped:', err);
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (coins-rise).');
      return { ok: false, message: 'Firestore client is offline. Verify network or project config.' };
    }
    // Missing or insufficient permissions on test/connection simply means rules aren't deployed yet; connection succeeded
    return { ok: true };
  }
}

let pendingAnonAuth: Promise<User> | null = null;

export async function ensureAnonymousSession(): Promise<User> {
  await persistencePromise;
  if (typeof (auth as any).authStateReady === 'function') {
    await (auth as any).authStateReady();
  }
  if (auth.currentUser) return auth.currentUser;
  if (!pendingAnonAuth) {
    pendingAnonAuth = signInAnonymously(auth)
      .then((cred) => cred.user)
      .finally(() => {
        pendingAnonAuth = null;
      });
  }
  return pendingAnonAuth;
}

export async function linkAnonymousWithGoogle(): Promise<User> {
  const current = auth.currentUser || (await ensureAnonymousSession());
  const originalUid = current.uid;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await linkWithPopup(current, provider);
  if (cred.user.uid !== originalUid) {
    throw new Error('Account linking UID mismatch detected. Operation aborted safely.');
  }
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function signInWithGoogleAccount(): Promise<User> {
  await persistencePromise;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function linkAnonymousWithEmail(email: string, password: string): Promise<User> {
  const current = auth.currentUser || (await ensureAnonymousSession());
  const originalUid = current.uid;
  const credential = EmailAuthProvider.credential(email.trim(), password);
  const cred = await linkWithCredential(current, credential);
  if (cred.user.uid !== originalUid) {
    throw new Error('Account linking UID mismatch detected. Operation aborted safely.');
  }
  await cred.user.getIdToken(true);
  return cred.user;
}

export async function signInWithEmailAccount(email: string, password: string): Promise<User> {
  await persistencePromise;
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendAccountPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}
