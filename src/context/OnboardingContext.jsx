import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import {
  DEFAULT_ONBOARDING_STATE,
  readLocalOnboarding,
  saveOnboardingState,
  subscribeFirestoreOnboarding
} from '../services/onboardingService';
import { TOUR_STEPS, LAST_TOUR_STEP_INDEX } from '../components/Onboarding/tourSteps';

const OnboardingContext = createContext(null);

export const OnboardingProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [onboardingState, setOnboardingState] = useState({ ...DEFAULT_ONBOARDING_STATE });
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const resolvedUserRef = useRef(undefined);

  const userId = user?.uid || null;

  // Load isolated onboarding state whenever auth state resolves or user switches accounts
  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;
    const isAccountSwitch = resolvedUserRef.current !== undefined && resolvedUserRef.current !== userId;
    resolvedUserRef.current = userId;

    if (!userId) {
      // Sandbox mode: read isolated sandbox key, never mix with authenticated accounts
      const sandboxState = readLocalOnboarding(null, LAST_TOUR_STEP_INDEX);
      const timer = setTimeout(() => {
        if (cancelled) return;
        setOnboardingState(sandboxState);
        if (isAccountSwitch) {
          setIsTourActive(false);
          setIsWelcomeOpen(false);
        } else if (sandboxState.status === 'in_progress') {
          setCurrentStepIndex(sandboxState.currentStep);
          setIsTourActive(true);
        }
      }, 0);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    // Authenticated user: hydrate from per-UID local cache first, then reconcile with Firestore
    const localState = readLocalOnboarding(userId, LAST_TOUR_STEP_INDEX);
    let appliedInitialPrompt = false;

    const applyState = (state) => {
      if (cancelled) return;
      setOnboardingState(state);
      if (appliedInitialPrompt) return;
      appliedInitialPrompt = true;

      if (state.status === 'unseen') {
        setIsWelcomeOpen(true);
        setIsTourActive(false);
      } else if (state.status === 'in_progress') {
        setCurrentStepIndex(state.currentStep);
        setIsWelcomeOpen(false);
        setIsTourActive(true);
      } else {
        setIsWelcomeOpen(false);
        setIsTourActive(false);
      }
    };

    const unsub = subscribeFirestoreOnboarding(
      userId,
      (remoteOrLocal, existsInCloud) => {
        applyState(existsInCloud ? remoteOrLocal : localState);
      },
      LAST_TOUR_STEP_INDEX
    );

    return () => {
      cancelled = true;
      if (typeof unsub === 'function') unsub();
    };
  }, [userId, authLoading]);

  // Clean up tour UI cleanly on explicit logout
  useEffect(() => {
    const handleLogout = () => {
      setIsTourActive(false);
      setIsWelcomeOpen(false);
      setCurrentStepIndex(0);
    };
    window.addEventListener('zyra-logout', handleLogout);
    return () => window.removeEventListener('zyra-logout', handleLogout);
  }, []);

  const navigateToStepRoute = useCallback(
    (index) => {
      const step = TOUR_STEPS[index];
      if (step?.route) {
        navigate(step.route);
      }
    },
    [navigate]
  );

  const persist = useCallback(
    (partial) => {
      saveOnboardingState(userId, partial, LAST_TOUR_STEP_INDEX).then((saved) => {
        setOnboardingState(saved);
      });
    },
    [userId]
  );

  const startTour = useCallback(
    (stepIndex = 0) => {
      const clamped = Math.min(Math.max(0, stepIndex), LAST_TOUR_STEP_INDEX);
      setIsWelcomeOpen(false);
      setCurrentStepIndex(clamped);
      setIsTourActive(true);
      navigateToStepRoute(clamped);
      persist({ status: 'in_progress', currentStep: clamped });
    },
    [navigateToStepRoute, persist]
  );

  const restartTour = useCallback(() => {
    startTour(0);
  }, [startTour]);

  const goToStep = useCallback(
    (index) => {
      const clamped = Math.min(Math.max(0, index), LAST_TOUR_STEP_INDEX);
      setCurrentStepIndex(clamped);
      navigateToStepRoute(clamped);
      persist({ status: 'in_progress', currentStep: clamped });
    },
    [navigateToStepRoute, persist]
  );

  const nextStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev >= LAST_TOUR_STEP_INDEX) return prev;
      const next = prev + 1;
      navigateToStepRoute(next);
      persist({ status: 'in_progress', currentStep: next });
      return next;
    });
  }, [navigateToStepRoute, persist]);

  const prevStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev <= 0) return prev;
      const next = prev - 1;
      navigateToStepRoute(next);
      persist({ status: 'in_progress', currentStep: next });
      return next;
    });
  }, [navigateToStepRoute, persist]);

  const skipTour = useCallback(() => {
    setIsTourActive(false);
    setIsWelcomeOpen(false);
    persist({ status: 'skipped', currentStep: 0 });
  }, [persist]);

  const dismissWelcome = useCallback(() => {
    setIsWelcomeOpen(false);
    persist({ status: 'dismissed', currentStep: 0 });
  }, [persist]);

  const completeTour = useCallback(
    (targetRoute = '/dashboard') => {
      setIsTourActive(false);
      setIsWelcomeOpen(false);
      persist({ status: 'completed', currentStep: 0, completedAt: Date.now() });
      if (targetRoute) navigate(targetRoute);
    },
    [persist, navigate]
  );

  const openWelcome = useCallback(() => {
    setIsTourActive(false);
    setIsWelcomeOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      onboardingState,
      isWelcomeOpen,
      isTourActive,
      currentStepIndex,
      totalSteps: TOUR_STEPS.length,
      currentStep: TOUR_STEPS[currentStepIndex] || TOUR_STEPS[0],
      startTour,
      restartTour,
      nextStep,
      prevStep,
      goToStep,
      skipTour,
      dismissWelcome,
      completeTour,
      openWelcome
    }),
    [
      onboardingState,
      isWelcomeOpen,
      isTourActive,
      currentStepIndex,
      startTour,
      restartTour,
      nextStep,
      prevStep,
      goToStep,
      skipTour,
      dismissWelcome,
      completeTour,
      openWelcome
    ]
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return ctx;
};
