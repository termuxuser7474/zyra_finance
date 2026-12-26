export const ONBOARDING_VERSION = 1;
export const SANDBOX_ONBOARDING_KEY = 'zyra_onboarding_sandbox_v1';

const VALID_STATUSES = new Set(['unseen', 'in_progress', 'completed', 'skipped', 'dismissed']);

export const DEFAULT_ONBOARDING_STATE = {
  status: 'unseen',
  currentStep: 0,
  version: ONBOARDING_VERSION,
  updatedAt: 0,
  completedAt: null
};

/**
 * Returns the isolated localStorage key for either an authenticated UID or sandbox mode.
 */
export const getOnboardingStorageKey = (userId) => {
  return userId ? `zyra_onboarding_user_${userId}_v1` : SANDBOX_ONBOARDING_KEY;
};

/**
 * Normalizes untrusted stored onboarding data into a safe shape.
 */
export const normalizeOnboardingState = (raw, maxStep = 10) => {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ONBOARDING_STATE };
  }
  const status = VALID_STATUSES.has(raw.status) ? raw.status : 'unseen';
  const parsedStep = Number(raw.currentStep);
  const currentStep = Number.isFinite(parsedStep)
    ? Math.min(Math.max(0, Math.floor(parsedStep)), maxStep)
    : 0;
  return {
    status,
    currentStep,
    version: Number(raw.version) || ONBOARDING_VERSION,
    updatedAt: Number(raw.updatedAt) || 0,
    completedAt: raw.completedAt ? Number(raw.completedAt) : null
  };
};

