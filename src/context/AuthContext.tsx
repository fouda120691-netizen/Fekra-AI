/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  updateProfile as updateAuthProfile,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  onSnapshot,
  getDocFromServer,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  isOfflineError,
} from '../lib/firebase';
import { Goal, ActivityLevel, Gender } from '../utils/fitness-calculator';
import { IS_PLAY_BUILD } from '../lib/distribution';
import {
  ADMIN_EMAIL,
  UserRole,
  AccountStatus,
  SubscriptionTier,
  SubscriptionStatus,
  GatedFeature,
  FeatureAccessResult,
  isAdminEmail,
  isAdminUser,
  isSuperAdminUser,
  getEffectiveTier,
  getDaysRemaining,
  canAccessFeature,
  sanitizeMemberProfileUpdate,
} from '../utils/subscription';

export interface UserFitnessProfile {
  userId: string;
  email: string;
  displayName: string;
  photoURL?: string;
  phone?: string;
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  activityLevel: ActivityLevel;
  goal: Goal;
  workoutDays: number;
  location: string;
  budgetEGP: number;
  role: UserRole;
  accountStatus: AccountStatus;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: SubscriptionStatus;
  subscriptionPlanId?: string | null;
  subscriptionExpiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface DeleteAccountResult {
  success: boolean;
  error?: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserFitnessProfile | null;
  loading: boolean;
  error: string | null;
  authError: string | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSuspended: boolean;
  effectiveTier: SubscriptionTier;
  daysRemaining: number | null;
  dailyAiUsage: number;
  isDevAdminPreview: boolean;
  signInWithGoogle: () => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string,
    phone?: string,
    remember?: boolean
  ) => Promise<boolean>;
  signInWithEmail: (email: string, password: string, remember?: boolean) => Promise<boolean>;
  deleteAccount: (password?: string) => Promise<DeleteAccountResult>;
  logout: () => Promise<void>;
  updateProfile: (partial: Partial<UserFitnessProfile>) => Promise<void>;
  checkFeatureAccess: (feature: GatedFeature) => FeatureAccessResult;
  incrementAiUsage: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  error: null,
  authError: null,
  isAdmin: false,
  isSuperAdmin: false,
  isSuspended: false,
  effectiveTier: 'free',
  daysRemaining: null,
  dailyAiUsage: 0,
  isDevAdminPreview: false,
  signInWithGoogle: async () => {},
  signUpWithEmail: async () => false,
  signInWithEmail: async () => false,
  deleteAccount: async () => ({ success: false, error: 'حذف الحساب غير متاح حالياً.' }),
  logout: async () => {},
  updateProfile: async () => {},
  checkFeatureAccess: () => ({ allowed: true, effectiveTier: 'free' }),
  incrementAiUsage: () => {},
});

export const useAuth = () => useContext(AuthContext);

const DEFAULT_PROFILE_DATA = {
  weightKg: 78,
  heightCm: 176,
  age: 26,
  gender: 'male' as Gender,
  activityLevel: 'moderate' as ActivityLevel,
  goal: 'fat_loss' as Goal,
  workoutDays: 4,
  location: 'الجيم',
  budgetEGP: 500,
};

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getAiUsageStorageKey(uid: string): string {
  return `fekra_ai_usage_${uid}_${getTodayKey()}`;
}

function isLocalhostPreview(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

function readAutostartMode(): 'none' | 'member' | 'pro' | 'vip' | 'admin' {
  // Google Play build: always the real sign-in gate, never preview mode.
  if (IS_PLAY_BUILD) return 'none';
  if (typeof window === 'undefined') return 'none';
  const param = new URLSearchParams(window.location.search).get('autostart');
  if (isLocalhostPreview()) {
    // Owner mode (set from the Header "دخول المالك" prompt in the offline APK)
    // persists across app restarts via a local flag — it only unlocks the
    // local dev-preview admin dashboard, never real Firestore data.
    try {
      if (localStorage.getItem('fekra_owner_mode') === '1') return 'admin';
    } catch {}
    if (param === 'admin') return 'admin';
    if (param === 'pro') return 'pro';
    if (param === 'vip') return 'vip';
  }
  if (param === '1') return 'member';
  return 'none';
}

function normalizeLoadedProfile(
  raw: Record<string, any>,
  firebaseUser: User
): UserFitnessProfile {
  const email = (raw.email || firebaseUser.email || '').toLowerCase();
  const bootstrapAdmin = Boolean(firebaseUser.emailVerified && isAdminEmail(email));
  return {
    userId: firebaseUser.uid,
    email,
    displayName: raw.displayName || firebaseUser.displayName || 'بطل فورمة FORMA',
    photoURL: raw.photoURL || firebaseUser.photoURL || '',
    phone: typeof raw.phone === 'string' ? raw.phone : '',
    weightKg: typeof raw.weightKg === 'number' ? raw.weightKg : DEFAULT_PROFILE_DATA.weightKg,
    heightCm: typeof raw.heightCm === 'number' ? raw.heightCm : DEFAULT_PROFILE_DATA.heightCm,
    age: typeof raw.age === 'number' ? raw.age : DEFAULT_PROFILE_DATA.age,
    gender: raw.gender === 'female' ? 'female' : 'male',
    activityLevel: raw.activityLevel || DEFAULT_PROFILE_DATA.activityLevel,
    goal: raw.goal || DEFAULT_PROFILE_DATA.goal,
    workoutDays: typeof raw.workoutDays === 'number' ? raw.workoutDays : DEFAULT_PROFILE_DATA.workoutDays,
    location: raw.location || DEFAULT_PROFILE_DATA.location,
    budgetEGP: typeof raw.budgetEGP === 'number' ? raw.budgetEGP : DEFAULT_PROFILE_DATA.budgetEGP,
    role: bootstrapAdmin
      ? 'super_admin'
      : raw.role === 'super_admin'
      ? 'super_admin'
      : raw.role === 'admin'
      ? 'admin'
      : 'member',
    accountStatus: raw.accountStatus === 'suspended' && !bootstrapAdmin ? 'suspended' : 'active',
    subscriptionTier: bootstrapAdmin || isAdminEmail(email)
      ? 'vip'
      : raw.subscriptionTier === 'vip' || raw.subscriptionTier === 'pro'
      ? raw.subscriptionTier
      : 'free',
    subscriptionStatus:
      raw.subscriptionStatus === 'trial' ||
      raw.subscriptionStatus === 'expired' ||
      raw.subscriptionStatus === 'canceled'
        ? raw.subscriptionStatus
        : 'active',
    subscriptionPlanId: raw.subscriptionPlanId ?? (bootstrapAdmin ? 'admin_unlimited' : 'free'),
    subscriptionExpiresAt: raw.subscriptionExpiresAt ?? null,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    lastLoginAt: raw.lastLoginAt || new Date().toISOString(),
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserFitnessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dailyAiUsage, setDailyAiUsage] = useState<number>(0);

  const autostartMode = useMemo(() => readAutostartMode(), []);
  const isDevAdminPreview = !user && autostartMode === 'admin';

  // Safe startup connection validation (per Firebase SDK guidelines)
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (err) {
        if (err instanceof Error && err.message.includes('the client is offline')) {
          console.warn('Firestore client is currently offline; local cache mode active.');
        }
      }
    }
    testConnection();
  }, []);

  // Load daily AI usage counter for current user / preview
  useEffect(() => {
    const uid = user?.uid || (autostartMode !== 'none' ? `preview_${autostartMode}` : '');
    if (!uid) {
      setDailyAiUsage(0);
      return;
    }
    try {
      const saved = Number(localStorage.getItem(getAiUsageStorageKey(uid)) || '0');
      setDailyAiUsage(Number.isFinite(saved) && saved >= 0 ? saved : 0);
    } catch {
      setDailyAiUsage(0);
    }
  }, [user?.uid, autostartMode]);

  const incrementAiUsage = useCallback(() => {
    const uid = user?.uid || (autostartMode !== 'none' ? `preview_${autostartMode}` : 'guest');
    setDailyAiUsage((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(getAiUsageStorageKey(uid), String(next));
      } catch {}
      return next;
    });
  }, [user?.uid, autostartMode]);

  // Listen to Firebase Auth + Real-Time Firestore User Profile Subscription
  useEffect(() => {
    let profileUnsubscribe: (() => void) | null = null;

    const authUnsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }

      setUser(firebaseUser);
      setError(null);

      if (firebaseUser) {
        try {
          sessionStorage.removeItem('forma_account_deleted');
        } catch {}

        const uid = firebaseUser.uid;
        const email = (firebaseUser.email || '').toLowerCase();
        const bootstrapAdmin = Boolean(firebaseUser.emailVerified && isAdminEmail(email));

        // 1. Read local cache immediately for instant rendering
        let cachedProfile: UserFitnessProfile | null = null;
        try {
          const cached = localStorage.getItem(`fekra_profile_${uid}`);
          if (cached) {
            cachedProfile = normalizeLoadedProfile(JSON.parse(cached), firebaseUser);
            setProfile(cachedProfile);
          }
        } catch {}

        const userDocRef = doc(db, 'users', uid);

        // 2. Ensure document exists in Firestore on first login
        try {
          const docSnap = await getDoc(userDocRef);
          const nowIso = new Date().toISOString();

          if (!docSnap.exists()) {
            const newProfile: UserFitnessProfile = {
              userId: uid,
              email,
              displayName: firebaseUser.displayName || 'بطل فورمة FORMA',
              photoURL: firebaseUser.photoURL || '',
              phone: '',
              ...DEFAULT_PROFILE_DATA,
              role: bootstrapAdmin ? 'super_admin' : 'member',
              accountStatus: 'active',
              subscriptionTier: bootstrapAdmin ? 'vip' : 'free',
              subscriptionStatus: 'active',
              subscriptionPlanId: bootstrapAdmin ? 'admin_unlimited' : 'free',
              subscriptionExpiresAt: null,
              createdAt: nowIso,
              updatedAt: nowIso,
              lastLoginAt: nowIso,
            };

            try {
              await setDoc(userDocRef, newProfile);
            } catch (writeErr) {
              if (!isOfflineError(writeErr)) {
                handleFirestoreError(writeErr, OperationType.CREATE, `users/${uid}`);
              }
            }
            setProfile(newProfile);
            try {
              localStorage.setItem(`fekra_profile_${uid}`, JSON.stringify(newProfile));
            } catch {}
          } else {
            const existingData = docSnap.data();
            const normalized = normalizeLoadedProfile(existingData, firebaseUser);
            setProfile(normalized);
            try {
              localStorage.setItem(`fekra_profile_${uid}`, JSON.stringify(normalized));
            } catch {}

            // Update lastLoginAt (and ensure bootstrap admin role is persisted if needed)
            if (normalized.accountStatus !== 'suspended') {
              const loginPatch: Record<string, any> = {
                lastLoginAt: nowIso,
                updatedAt: nowIso,
              };
              if (bootstrapAdmin && existingData.role !== 'super_admin') {
                loginPatch.role = 'super_admin';
                loginPatch.subscriptionTier = 'vip';
                loginPatch.subscriptionStatus = 'active';
                loginPatch.subscriptionPlanId = 'admin_unlimited';
              }
              updateDoc(userDocRef, loginPatch).catch(() => {
                // Non-fatal if offline
              });
            }
          }
        } catch (err) {
          if (!isOfflineError(err)) {
            console.warn('Firestore profile bootstrap warning:', err);
          }
          if (!cachedProfile) {
            const fallbackProfile: UserFitnessProfile = {
              userId: uid,
              email,
              displayName: firebaseUser.displayName || 'بطل فورمة FORMA',
              photoURL: firebaseUser.photoURL || '',
              phone: '',
              ...DEFAULT_PROFILE_DATA,
              role: bootstrapAdmin ? 'super_admin' : 'member',
              accountStatus: 'active',
              subscriptionTier: bootstrapAdmin ? 'vip' : 'free',
              subscriptionStatus: 'active',
              subscriptionPlanId: bootstrapAdmin ? 'admin_unlimited' : 'free',
              subscriptionExpiresAt: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            setProfile(fallbackProfile);
          }
        }

        // 3. Real-time onSnapshot subscription so Admin upgrades/suspensions sync instantaneously
        profileUnsubscribe = onSnapshot(
          userDocRef,
          (snap) => {
            if (snap.exists()) {
              const liveProfile = normalizeLoadedProfile(snap.data(), firebaseUser);
              setProfile(liveProfile);
              try {
                localStorage.setItem(`fekra_profile_${uid}`, JSON.stringify(liveProfile));
              } catch {}
            }
          },
          (snapErr) => {
            if (!isOfflineError(snapErr)) {
              console.warn('Live profile snapshot warning:', snapErr);
            }
          }
        );

        setLoading(false);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      authUnsubscribe();
      if (profileUnsubscribe) profileUnsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.');
      } else if (err?.code === 'auth/popup-blocked') {
        setError('يرجى السماح بالنوافذ المنبثقة (Popups) للمتصفح لإتمام تسجيل الدخول عبر Google.');
      } else {
        setError('حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة مرة أخرى.');
      }
    }
  };

  // Map Firebase email/password auth errors to short Arabic messages.
  // Note: recent Firebase SDKs return `auth/invalid-credential` for both
  // wrong-password and user-not-found, so both map to the same message.
  const mapEmailAuthError = (err: any): string => {
    switch (err?.code) {
      case 'auth/invalid-email':
        return 'البريد الإلكتروني غير صالح. تأكد من كتابته بشكل صحيح.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'البريد الإلكتروني أو كلمة المرور غير صحيحة. حاول مرة أخرى.';
      case 'auth/email-already-in-use':
        return 'هذا البريد الإلكتروني مسجل بالفعل. سجّل دخولك بدلاً من إنشاء حساب جديد.';
      case 'auth/weak-password':
        return 'كلمة المرور ضعيفة. اختر كلمة مرور من 6 أحرف على الأقل.';
      case 'auth/too-many-requests':
        return 'محاولات كثيرة في وقت قصير. انتظر قليلاً ثم حاول مرة أخرى.';
      case 'auth/network-request-failed':
        return 'لا يوجد اتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.';
      case 'auth/operation-not-allowed':
        return 'تسجيل الدخول بالبريد الإلكتروني غير مفعّل بعد. فعّله من لوحة تحكم Firebase.';
      default:
        return 'حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة مرة أخرى.';
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    displayName: string,
    phone: string = '',
    remember: boolean = true
  ): Promise<boolean> => {
    setError(null);
    try {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim() || 'بطل فورمة FORMA';
      const cleanPhone = phone.trim();
      try {
        await updateAuthProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non-fatal: the display name is also stored in the Firestore profile below.
      }
      const nowIso = new Date().toISOString();
      try {
        // onAuthStateChanged may already have created the profile doc; a
        // merge-set with role/subscription fields would then count as an
        // update touching privilege fields and be rejected by the rules.
        // Create only when missing, otherwise patch just name/phone.
        const profileRef = doc(db, 'users', cred.user.uid);
        const existingSnap = await getDoc(profileRef);
        if (!existingSnap.exists()) {
          await setDoc(profileRef, {
            userId: cred.user.uid,
            email: email.trim().toLowerCase(),
            displayName: cleanName,
            photoURL: '',
            phone: cleanPhone,
            ...DEFAULT_PROFILE_DATA,
            role: 'member',
            accountStatus: 'active',
            subscriptionTier: 'free',
            subscriptionStatus: 'active',
            subscriptionPlanId: 'free',
            subscriptionExpiresAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
            lastLoginAt: nowIso,
          });
        } else {
          await updateDoc(profileRef, {
            displayName: cleanName,
            phone: cleanPhone,
            updatedAt: nowIso,
          });
        }
      } catch (writeErr) {
        if (!isOfflineError(writeErr)) {
          handleFirestoreError(writeErr, OperationType.CREATE, `users/${cred.user.uid}`);
        }
      }
      // onAuthStateChanged picks up the new user and loads the profile.
      return true;
    } catch (err: any) {
      console.error('Email Sign-Up Error:', err);
      setError(mapEmailAuthError(err));
      return false;
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string,
    remember: boolean = true
  ): Promise<boolean> => {
    setError(null);
    try {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return true;
    } catch (err: any) {
      console.error('Email Sign-In Error:', err);
      setError(mapEmailAuthError(err));
      return false;
    }
  };


  const mapDeleteAccountError = (err: any): string => {
    switch (err?.code) {
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/user-mismatch':
        return 'كلمة المرور غير صحيحة أو لا تخص هذا الحساب. حاول مرة أخرى.';
      case 'auth/requires-recent-login':
      case 'auth/user-token-expired':
        return 'انتهت صلاحية جلسة الدخول. سجّل خروجك ثم ادخل مرة أخرى قبل حذف الحساب.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'لم تكتمل إعادة تأكيد الهوية عبر Google، لذلك لم يتم حذف الحساب.';
      case 'auth/popup-blocked':
        return 'يرجى السماح بالنوافذ المنبثقة لإعادة تأكيد الهوية عبر Google.';
      case 'auth/too-many-requests':
        return 'محاولات كثيرة في وقت قصير. انتظر قليلاً ثم حاول مرة أخرى.';
      case 'auth/network-request-failed':
      case 'unavailable':
        return 'لا يوجد اتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.';
      case 'permission-denied':
        return 'تعذر حذف بيانات الحساب بسبب صلاحيات قاعدة البيانات. لم يتم حذف حساب الدخول؛ حاول لاحقاً أو تواصل مع إدارة التطبيق.';
      default:
        return 'حدث خطأ أثناء حذف الحساب. لم نتمكن من إتمام العملية، حاول مرة أخرى.';
    }
  };

  const deleteAccount = async (password?: string): Promise<DeleteAccountResult> => {
    const currentUser = auth.currentUser ?? user;

    // Offline preview / owner-preview modes have no real Firebase account.
    if (!currentUser) {
      return {
        success: false,
        error: 'حذف الحساب متاح فقط بعد تسجيل الدخول بحساب حقيقي.',
      };
    }

    const email = (currentUser.email || '').trim().toLowerCase();
    if (email === ADMIN_EMAIL) {
      return {
        success: false,
        error: 'حساب المالك محمي ولا يمكن حذفه من داخل التطبيق.',
      };
    }

    const providerIds = currentUser.providerData.map((provider) => provider.providerId);
    const hasPasswordProvider = providerIds.includes('password');
    const hasGoogleProvider = providerIds.includes('google.com');

    try {
      // Firebase treats account deletion as a sensitive operation, so always
      // refresh the user's credentials immediately before deleting anything.
      if (hasPasswordProvider) {
        if (!email) {
          return { success: false, error: 'لا يوجد بريد إلكتروني مرتبط بهذا الحساب لإعادة تأكيد الهوية.' };
        }
        if (!password) {
          return { success: false, error: 'أدخل كلمة المرور الحالية لتأكيد حذف الحساب.' };
        }
        const credential = EmailAuthProvider.credential(email, password);
        await reauthenticateWithCredential(currentUser, credential);
      } else if (hasGoogleProvider) {
        await reauthenticateWithPopup(currentUser, googleProvider);
      } else {
        return {
          success: false,
          error: 'طريقة تسجيل الدخول الحالية غير مدعومة لحذف الحساب من داخل التطبيق.',
        };
      }

      // Delete every known user-owned subcollection before the profile doc.
      // Firestore does not cascade deletes from a parent document.
      const userSubcollections = [
        'waterLogs',
        'sleepLogs',
        'dailyLogs',
        'workoutLogs',
        'geminiChat',
      ];

      for (const subcollection of userSubcollections) {
        const snapshot = await getDocs(collection(db, 'users', currentUser.uid, subcollection));
        const refs = snapshot.docs.map((item) => item.ref);
        // Firestore batches are limited to 500 writes; stay safely below it.
        for (let index = 0; index < refs.length; index += 450) {
          const batch = writeBatch(db);
          refs.slice(index, index + 450).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }
      }

      await deleteDoc(doc(db, 'users', currentUser.uid));
      await deleteUser(currentUser);

      // The signed-in user's on-device app data is no longer needed. Existing
      // keys are not renamed or migrated; they are only removed after the
      // remote account deletion has succeeded.
      try {
        const localKeys: string[] = [];
        for (let index = 0; index < localStorage.length; index += 1) {
          const key = localStorage.key(index);
          if (key?.startsWith('fekra_')) localKeys.push(key);
        }
        localKeys.forEach((key) => localStorage.removeItem(key));
      } catch {}

      setDailyAiUsage(0);
      setProfile(null);
      setUser(null);
      setError(null);

      try {
        await signOut(auth);
      } catch {
        // deleteUser already ends the Firebase session.
      }

      // If a real account was being used from an autostart/preview URL, keep
      // this browser/app session on the sign-in screen after deletion. The
      // flag is session-only and is cleared when a real user signs in, so
      // ordinary offline preview behaviour remains unchanged on next launch.
      try {
        sessionStorage.setItem('forma_account_deleted', '1');
      } catch {}

      return { success: true };
    } catch (err: any) {
      console.error('Delete Account Error:', err);
      return { success: false, error: mapDeleteAccountError(err) };
    }
  };

  const logout = async () => {
    // Real Firebase user: sign out as before.
    if (user) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Sign out error:', err);
      }
      setUser(null);
      setProfile(null);
      return;
    }

    // Preview / offline mode with no Firebase user (e.g. offline APK with
    // ?autostart=1 or ?autostart=admin): there is no account to sign out, so
    // exit the local preview instead.
    try {
      localStorage.removeItem('fekra_owner_mode');
    } catch {}

    const isNative =
      typeof window !== 'undefined' && Boolean((window as unknown as { Capacitor?: unknown }).Capacitor);

    if (isNative) {
      const confirmed = window.confirm('تسجيل الخروج سيغلق التطبيق. متابعة؟');
      if (!confirmed) return;
      try {
        const { App } = await import('@capacitor/app');
        await App.exitApp();
      } catch (err) {
        console.warn('Could not exit native app, reloading instead:', err);
        window.location.href = window.location.pathname + window.location.hash;
      }
      return;
    }

    // Web preview: reload without the autostart param so the AuthGate shows.
    window.location.href = window.location.pathname + window.location.hash;
  };

  const updateProfile = async (partial: Partial<UserFitnessProfile>) => {
    if (!user) return;
    const nowIso = new Date().toISOString();

    // Strip any admin-only/protected keys to comply strictly with Firestore RBAC rules
    const safeFitnessPatch = sanitizeMemberProfileUpdate({
      ...partial,
      updatedAt: nowIso,
    });

    const baseProfile: UserFitnessProfile = profile || {
      userId: user.uid,
      email: (user.email || '').toLowerCase(),
      displayName: user.displayName || 'بطل فورمة FORMA',
      photoURL: user.photoURL || '',
      ...DEFAULT_PROFILE_DATA,
      role: isAdminEmail(user.email) && user.emailVerified ? 'super_admin' : 'member',
      accountStatus: 'active',
      subscriptionTier: isAdminEmail(user.email) && user.emailVerified ? 'vip' : 'free',
      subscriptionStatus: 'active',
      subscriptionPlanId: 'free',
      subscriptionExpiresAt: null,
    };

    const nextLocalProfile: UserFitnessProfile = {
      ...baseProfile,
      ...(safeFitnessPatch as Partial<UserFitnessProfile>),
    };

    setProfile(nextLocalProfile);
    try {
      localStorage.setItem(`fekra_profile_${user.uid}`, JSON.stringify(nextLocalProfile));
    } catch {}

    const userDocRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userDocRef, safeFitnessPatch);
    } catch (err: any) {
      if (err?.code === 'not-found') {
        try {
          await setDoc(userDocRef, nextLocalProfile);
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, `users/${user.uid}`);
        }
      } else if (!isOfflineError(err)) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  // Effective RBAC & Subscription state
  const isAdmin = useMemo(() => {
    if (isDevAdminPreview) return true;
    return isAdminUser(profile, user?.email, Boolean(user?.emailVerified));
  }, [isDevAdminPreview, profile, user?.email, user?.emailVerified]);

  const isSuperAdmin = useMemo(() => {
    if (isDevAdminPreview) return true;
    return isSuperAdminUser(profile, user?.email, Boolean(user?.emailVerified));
  }, [isDevAdminPreview, profile, user?.email, user?.emailVerified]);

  const isSuspended = useMemo(() => {
    if (isAdmin) return false;
    return profile?.accountStatus === 'suspended';
  }, [isAdmin, profile?.accountStatus]);

  const effectiveTier = useMemo<SubscriptionTier>(() => {
    // Owner email always gets full access, even before the Firestore profile
    // loads or if the email/password account is not yet verified. Admin
    // dashboard privileges (isAdmin/isSuperAdmin) still require verification.
    if (isDevAdminPreview || isAdmin || isAdminEmail(user?.email)) return 'vip';
    if (!user && autostartMode === 'vip') return 'vip';
    if (!user && autostartMode === 'pro') return 'pro';
    return getEffectiveTier(profile);
  }, [isDevAdminPreview, isAdmin, user, autostartMode, profile]);

  const daysRemaining = useMemo(() => {
    if (isAdmin) return null;
    if (!user && (autostartMode === 'pro' || autostartMode === 'vip')) return 30;
    return getDaysRemaining(profile?.subscriptionExpiresAt);
  }, [isAdmin, user, autostartMode, profile?.subscriptionExpiresAt]);

  const checkFeatureAccess = useCallback(
    (feature: GatedFeature): FeatureAccessResult => {
      if (isAdmin || isAdminEmail(user?.email)) {
        return { allowed: true, effectiveTier: 'vip' };
      }
      if (!user && (autostartMode === 'pro' || autostartMode === 'vip')) {
        return canAccessFeature(
          {
            role: 'member',
            accountStatus: 'active',
            subscriptionTier: autostartMode,
            subscriptionStatus: 'active',
          },
          feature,
          dailyAiUsage
        );
      }
      return canAccessFeature(profile, feature, dailyAiUsage);
    },
    [isAdmin, user, autostartMode, profile, dailyAiUsage]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        error,
        authError: error,
        isAdmin,
        isSuperAdmin,
        isSuspended,
        effectiveTier,
        daysRemaining,
        dailyAiUsage,
        isDevAdminPreview,
        signInWithGoogle,
        signUpWithEmail,
        signInWithEmail,
        deleteAccount,
        logout,
        updateProfile,
        checkFeatureAccess,
        incrementAiUsage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
