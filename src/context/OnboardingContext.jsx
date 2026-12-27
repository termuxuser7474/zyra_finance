import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import {
  DEFAULT_ONBOARDING_STATE,
  readLocalOnboarding,
  saveOnboardingState,
  subscribeFirestoreOnboarding
} from '../services/onboardingService';
import { getTourStepsByMode, FULL_TOUR_STEPS } from '../components/Onboarding/tourSteps';

const OnboardingContext = createContext(null);
const MAX_PERSIST_INDEX = FULL_TOUR_STEPS.length - 1;

export const OnboardingProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [onboardingState, setOnboardingState] = useState({ ...DEFAULT_ONBOARDING_STATE });
  const [tourMode, setTourMode] = useState('essential'); // 'essential' | 'full'
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const resolvedUserRef = useRef(undefined);

  const userId = user?.uid || null;
  const activeSteps = useMemo(() => getTourStepsByMode(tourMode), [tourMode]);
  const lastIndex = activeSteps.length - 1;

  // Load isolated onboarding state whenever auth state resolves or user switches accounts
  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;
    const isAccountSwitch = resolvedUserRef.current !== undefined && resolvedUserRef.current !== userId;
    resolvedUserRef.current = userId;

    if (!userId) {
      const sandboxState = readLocalOnboarding(null, MAX_PERSIST_INDEX);
      const timer = setTimeout(() => {
        if (cancelled) return;
        setOnboardingState(sandboxState);
        if (isAccountSwitch) {
          setIsTourActive(false);
          setIsWelcomeOpen(false);
        } else if (sandboxState.status === 'in_progress') {
          const steps = getTourStepsByMode('essential');
          setCurrentStepIndex(Math.min(sandboxState.currentStep, steps.length - 1));
          setIsTourActive(true);
        }
      }, 0);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    const localState = readLocalOnboarding(userId, MAX_PERSIST_INDEX);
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
        const steps = getTourStepsByMode('essential');
        setCurrentStepIndex(Math.min(state.currentStep, steps.length - 1));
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
      MAX_PERSIST_INDEX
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
      setTourMode('essential');
    };
    window.addEventListener('zyra-logout', handleLogout);
    return () => window.removeEventListener('zyra-logout', handleLogout);
  }, []);

  const navigateToStepRoute = useCallback(
    (stepsList, index) => {
      const step = stepsList[index];
      if (step?.route) navigate(step.route);
    },
    [navigate]
  );

  const persist = useCallback(
    (partial) => {
      saveOnboardingState(userId, partial, MAX_PERSIST_INDEX).then((saved) => {
        setOnboardingState(saved);
      });
    },
    [userId]
  );

  const startTour = useCallback(
    (stepIndex = 0, mode = 'essential') => {
      const nextSteps = getTourStepsByMode(mode);
      const clamped = Math.min(Math.max(0, stepIndex), nextSteps.length - 1);
      setTourMode(mode);
      setIsWelcomeOpen(false);
      setCurrentStepIndex(clamped);
      setIsTourActive(true);
      navigateToStepRoute(nextSteps, clamped);
      persist({ status: 'in_progress', currentStep: clamped });
    },
    [navigateToStepRoute, persist]
  );

  const restartTour = useCallback((mode) => {
    const safeMode = mode === 'full' ? 'full' : 'essential';
    startTour(0, safeMode);
  }, [startTour]);

  const startFullTour = useCallback(() => {
    startTour(1, 'full');
  }, [startTour]);

  const goToStep = useCallback(
    (index) => {
      const clamped = Math.min(Math.max(0, index), lastIndex);
      setCurrentStepIndex(clamped);
      navigateToStepRoute(activeSteps, clamped);
      persist({ status: 'in_progress', currentStep: clamped });
    },
    [activeSteps, lastIndex, navigateToStepRoute, persist]
  );

  const nextStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev >= lastIndex) return prev;
      const next = prev + 1;
      navigateToStepRoute(activeSteps, next);
      persist({ status: 'in_progress', currentStep: next });
      return next;
    });
  }, [activeSteps, lastIndex, navigateToStepRoute, persist]);

  const prevStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev <= 0) return prev;
      const next = prev - 1;
      navigateToStepRoute(activeSteps, next);
      persist({ status: 'in_progress', currentStep: next });
      return next;
    });
  }, [activeSteps, navigateToStepRoute, persist]);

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
      tourMode,
      isWelcomeOpen,
      isTourActive,
      currentStepIndex,
      totalSteps: activeSteps.length,
      currentStep: activeSteps[currentStepIndex] || activeSteps[0],
      startTour,
      startFullTour,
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
      tourMode,
      isWelcomeOpen,
      isTourActive,
      activeSteps,
      currentStepIndex,
      startTour,
      startFullTour,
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
