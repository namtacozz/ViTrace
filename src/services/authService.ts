import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  auth,
  createGoogleAuthProvider,
  getDb,
  isFirebaseConfigured,
} from './firebase';
import { profileService } from './profileService';

export type AuthProviderKind = 'password' | 'google' | 'anonymous';

export interface AuthUserInfo {
  uid: string;
  displayName: string;
  username?: string;
  email?: string;
  provider: AuthProviderKind;
}

export class AuthServiceError extends Error {
  public readonly code: string;

  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = 'AuthServiceError';
    this.code = code;
  }
}

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;
const SYNTHETIC_DOMAIN = '@vitrace.app';

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username.trim());
}

function usernameToSyntheticEmail(username: string): string {
  return `${username.trim().toLowerCase()}${SYNTHETIC_DOMAIN}`;
}

function extractUsernameFromEmail(email?: string | null): string | undefined {
  if (!email) return undefined;
  const lower = email.toLowerCase();
  if (lower.endsWith(SYNTHETIC_DOMAIN)) {
    return lower.slice(0, -SYNTHETIC_DOMAIN.length);
  }
  return undefined;
}

function mapFirebaseUser(user: User): AuthUserInfo {
  let provider: AuthProviderKind = 'password';
  if (user.isAnonymous) {
    provider = 'anonymous';
  } else if (user.providerData.some((p) => p.providerId === 'google.com')) {
    provider = 'google';
  }

  const username = provider === 'password' ? extractUsernameFromEmail(user.email) : undefined;
  const displayName =
    user.displayName?.trim() ||
    username ||
    (user.email ? user.email.split('@')[0] : '') ||
    'Player';

  return {
    uid: user.uid,
    displayName,
    username,
    email: user.email ?? undefined,
    provider,
  };
}

async function syncSignedInProfile(info: AuthUserInfo): Promise<void> {
  if (info.provider === 'anonymous') return;
  const existing = await profileService.loadCloudProfile(info.uid);
  if (existing) return;

  if (info.displayName && info.displayName !== 'Player') {
    profileService.updateDisplayName(info.displayName);
  }
  await profileService.saveCloudProfile(info.uid, {
    username: info.username,
    authProvider: info.provider,
    email: info.email,
  });
}

if (typeof window !== 'undefined' && auth && isFirebaseConfigured) {
  void getRedirectResult(auth)
    .then(async (result) => {
      if (result?.user) {
        const info = mapFirebaseUser(result.user);
        await syncSignedInProfile(info);
      }
    })
    .catch((err) => {
      console.warn('[ViTrace] Redirect sign-in check failed:', err);
    });
}

export async function registerWithUsername(
  username: string,
  password: string
): Promise<AuthUserInfo> {
  if (!isFirebaseConfigured || !auth) {
    throw new AuthServiceError('firebase/not-configured');
  }
  const db = getDb();
  if (!db) {
    throw new AuthServiceError('firebase/not-configured');
  }

  const trimmed = username.trim();
  if (!isValidUsername(trimmed)) {
    throw new AuthServiceError('auth/invalid-username');
  }
  if (password.length < 6) {
    throw new AuthServiceError('auth/weak-password');
  }

  const normalized = trimmed.toLowerCase();
  const usernameRef = doc(db, 'usernames', normalized);
  const existingSnap = await getDoc(usernameRef);
  if (existingSnap.exists()) {
    throw new AuthServiceError('auth/username-already-in-use');
  }

  const email = usernameToSyntheticEmail(normalized);
  const cred = await createUserWithEmailAndPassword(auth, email, password);

  await updateProfile(cred.user, { displayName: trimmed });

  try {
    await setDoc(usernameRef, {
      uid: cred.user.uid,
      username: trimmed,
      createdAt: Date.now(),
    });
  } catch (err) {
    console.warn('[ViTrace] Failed to reserve username document:', err);
  }

  const info: AuthUserInfo = {
    uid: cred.user.uid,
    displayName: trimmed,
    username: normalized,
    email,
    provider: 'password',
  };

  profileService.updateDisplayName(trimmed);
  await profileService.saveCloudProfile(cred.user.uid, {
    username: normalized,
    authProvider: 'password',
    email,
  });

  return info;
}

export async function loginWithUsername(
  usernameOrEmail: string,
  password: string
): Promise<AuthUserInfo> {
  if (!isFirebaseConfigured || !auth) {
    throw new AuthServiceError('firebase/not-configured');
  }

  const cleaned = usernameOrEmail.trim();
  if (!cleaned) {
    throw new AuthServiceError('auth/invalid-username');
  }

  const email = cleaned.includes('@') ? cleaned.toLowerCase() : usernameToSyntheticEmail(cleaned);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const info = mapFirebaseUser(cred.user);
  await syncSignedInProfile(info);
  return info;
}

export async function loginWithGoogle(): Promise<AuthUserInfo> {
  if (!isFirebaseConfigured || !auth) {
    throw new AuthServiceError('firebase/not-configured');
  }

  const provider = createGoogleAuthProvider();
  try {
    const cred = await signInWithPopup(auth, provider);
    const info = mapFirebaseUser(cred.user);
    await syncSignedInProfile(info);
    return info;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      throw new AuthServiceError('auth/redirect-started');
    }
    throw err;
  }
}

export async function logoutUser(): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  await signOut(auth);
}

export function subscribeAuthUser(cb: (user: AuthUserInfo | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    cb(null);
    return () => {};
  }

  return onAuthStateChanged(auth, (fbUser) => {
    if (!fbUser) {
      cb(null);
      return;
    }
    const info = mapFirebaseUser(fbUser);
    cb(info);
    if (info.provider !== 'anonymous') {
      void syncSignedInProfile(info);
    }
  });
}
