import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

interface FirebaseEnvConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  databaseURL?: string;
  recaptchaSiteKey?: string;
}

function readEnvConfig(): FirebaseEnvConfig {
  const env =
    (typeof import.meta !== 'undefined' && import.meta.env) ||
    ({} as Record<string, string | undefined>);
  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL,
    recaptchaSiteKey: env.VITE_FIREBASE_RECAPTCHA_SITE_KEY,
  };
}

const config = readEnvConfig();

export const isFirebaseConfigured = Boolean(
  config.apiKey &&
    config.projectId &&
    config.appId &&
    !config.apiKey.startsWith('your_')
);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let appCheckInstance: AppCheck | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(config);
    dbInstance = getFirestore(appInstance);
    authInstance = getAuth(appInstance);

    if (typeof window !== 'undefined' && config.recaptchaSiteKey) {
      try {
        appCheckInstance = initializeAppCheck(appInstance, {
          provider: new ReCaptchaV3Provider(config.recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (appCheckErr) {
        console.warn('[ViTrace] App Check initialization skipped:', appCheckErr);
      }
    }
  } catch (err) {
    console.warn('[ViTrace] Firebase initialization skipped, using offline mode:', err);
    appInstance = null;
    dbInstance = null;
    authInstance = null;
    appCheckInstance = null;
  }
}

export const firebaseApp = appInstance;
export const db = dbInstance;
export const auth = authInstance;
export const appCheck = appCheckInstance;

export function createGoogleAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function getDb(): Firestore | null {
  return dbInstance;
}

export async function ensureSignedIn(): Promise<string | null> {
  if (!authInstance || !isFirebaseConfigured) return null;
  if (authInstance.currentUser) return authInstance.currentUser.uid;
  try {
    const cred = await signInAnonymously(authInstance);
    return cred.user.uid;
  } catch (err) {
    console.warn('[ViTrace] Anonymous sign-in failed:', err);
    return null;
  }
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a 64-bit-like hex if subtle is unavailable in non-secure context
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x01000193);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  );
}
