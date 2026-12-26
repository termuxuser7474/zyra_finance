import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import {
  ONBOARDING_VERSION,
  SANDBOX_ONBOARDING_KEY,
  DEFAULT_ONBOARDING_STATE,
  getOnboardingStorageKey,
  normalizeOnboardingState
} from '../utils/onboardingUtils';

export {
  ONBOARDING_VERSION,
  SANDBOX_ONBOARDING_KEY,
  DEFAULT_ONBOARDING_STATE,
  getOnboardingStorageKey,
  normalizeOnboardingState
};

export const readLocalOnboarding = (userId, maxStep = 10) => {
  try {
    const raw = localStorage.getItem(getOnboardingStorageKey(userId));
    if (!raw) return { ...DEFAULT_ONBOARDING_STATE };
    return normalizeOnboardingState(JSON.parse(raw), maxStep);
  } catch {
    return { ...DEFAULT_ONBOARDING_STATE };
  }
};

export const writeLocalOnboarding = (userId, state, maxStep = 10) => {
  const normalized = normalizeOnboardingState(state, maxStep);
  try {
    localStorage.setItem(getOnboardingStorageKey(userId), JSON.stringify(normalized));
  } catch {
    // Ignore storage quota/privacy errors
  }
  return normalized;
};

/**
 * Saves onboarding state in its own document (`users/{uid}/preferences/onboarding`)
 * so existing user preferences (`preferences/settings`) are never overwritten.
 */
export const saveOnboardingState = async (userId, partial, maxStep = 10) => {
  const prev = readLocalOnboarding(userId, maxStep);
  const next = writeLocalOnboarding(
    userId,
    {
      ...prev,
      ...partial,
      version: ONBOARDING_VERSION,
      updatedAt: Date.now()
    },
    maxStep
  );

  if (userId && db) {
    try {
      const ref = doc(db, 'users', userId, 'preferences', 'onboarding');
      await setDoc(ref, next, { merge: true });
    } catch (err) {
      // Non-fatal: local per-UID cache keeps UX smooth even offline
      console.warn('Could not persist onboarding state to Firestore:', err?.message || err);
    }
  }

  return next;
};

/**
 * Subscribes to the authenticated user's onboarding document in Firestore.
 * Returns an unsubscribe function.
 */
export const subscribeFirestoreOnboarding = (userId, onUpdate, maxStep = 10) => {
  if (!userId || !db) return () => {};
  const ref = doc(db, 'users', userId, 'preferences', 'onboarding');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const remote = normalizeOnboardingState(snap.data(), maxStep);
        writeLocalOnboarding(userId, remote, maxStep);
        onUpdate(remote, true);
      } else {
        onUpdate(readLocalOnboarding(userId, maxStep), false);
      }
    },
    (err) => {
      console.warn('Onboarding snapshot fallback to local:', err?.message || err);
      onUpdate(readLocalOnboarding(userId, maxStep), false);
    }
  );
};
