import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { Sparkles, ArrowRight, Compass, X } from 'lucide-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { BrandLogoMark } from '../ui/BrandLogo';
import TourOverlay from './TourOverlay';
import TourTooltip from './TourTooltip';
import './GuidedTour.css';

const isElementVisible = (el) => {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const findTargetElement = (selectors = []) => {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (isElementVisible(el)) return el;
    } catch {
      // Skip malformed selector gracefully
    }
  }
  return null;
};

const PUBLIC_ROUTES = new Set(['/', '/login', '/register']);

const GuidedTour = () => {
  const location = useLocation();
  const isPublicRoute = PUBLIC_ROUTES.has(location.pathname);

  const {
    isWelcomeOpen,
    isTourActive,
    currentStep,
    currentStepIndex,
    totalSteps,
    startTour,
    nextStep,
    prevStep,
    skipTour,
    dismissWelcome,
    completeTour
  } = useOnboarding();

  const [targetRect, setTargetRect] = useState(null);

  const measureAndScroll = useCallback((el, shouldScroll = false) => {
    if (!el) {
      setTargetRect(null);
      return;
    }
    if (shouldScroll) {
      const r = el.getBoundingClientRect();
      const outOfView = r.top < 70 || r.bottom > window.innerHeight - 90;
      if (outOfView) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }
    const rect = el.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      bottom: rect.bottom,
      right: rect.right
    });
  }, []);

  // Locate target across lazy route transitions and track resize/scroll
  useEffect(() => {
    if (!isTourActive || !currentStep) {
      return;
    }

    if (currentStep.isCentered || !currentStep.selectors?.length) {
      const id = requestAnimationFrame(() => setTargetRect(null));
      return () => cancelAnimationFrame(id);
    }

    let cancelled = false;
    let activeEl = null;
    let rafId = null;
    let attempts = 0;
    const maxAttempts = 20;

    const tryLocate = () => {
      if (cancelled) return;
      const found = findTargetElement(currentStep.selectors);
      if (found) {
        activeEl = found;
        measureAndScroll(found, true);
        // Re-measure after smooth scroll settles
        setTimeout(() => !cancelled && activeEl && measureAndScroll(activeEl, false), 350);
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        setTimeout(tryLocate, 120);
      } else {
        // Missing target graceful fallback -> centered tooltip
        setTargetRect(null);
      }
    };

    tryLocate();

    const handleReposition = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = activeEl && isElementVisible(activeEl) ? activeEl : findTargetElement(currentStep.selectors);
        activeEl = el;
        measureAndScroll(el, false);
      });
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isTourActive, currentStep, measureAndScroll]);

  // Keyboard navigation (Escape closes, arrows navigate steps)
  useEffect(() => {
    if (!isTourActive && !isWelcomeOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isTourActive) skipTour();
        else if (isWelcomeOpen) dismissWelcome();
      } else if (isTourActive && !currentStep?.isComplete && e.key === 'ArrowRight') {
        nextStep();
      } else if (isTourActive && currentStepIndex > 0 && e.key === 'ArrowLeft') {
        prevStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTourActive, isWelcomeOpen, currentStep, currentStepIndex, nextStep, prevStep, skipTour, dismissWelcome]);

  if (isPublicRoute || (!isWelcomeOpen && !isTourActive)) return null;

  // First-time Welcome Screen
  if (isWelcomeOpen) {
    return createPortal(
      <div className="tour-welcome-backdrop" role="dialog" aria-modal="true" aria-labelledby="zyra-welcome-title">
        <div className="tour-welcome-card animation-slide-down">
          <button
            type="button"
            className="tour-close-btn welcome-close"
            onClick={dismissWelcome}
            aria-label="Close welcome screen"
          >
            <X size={18} />
          </button>

          <div className="tour-welcome-brand">
            <BrandLogoMark size={48} />
          </div>

          <div className="tour-welcome-pill">
            <Sparkles size={13} />
            <span>Quick Guided Introduction</span>
          </div>

          <h2 id="zyra-welcome-title" className="tour-welcome-title">
            Welcome to Zyra Finance
          </h2>
          <p className="tour-welcome-subtitle">
            Your personal financial management workspace.
            <br />
            Let&apos;s take a quick tour to help you manage your money more effectively.
          </p>

          <div className="tour-welcome-actions">
            <button type="button" className="tour-btn primary lg" onClick={() => startTour(1)}>
              <Compass size={16} />
              <span>Start Tour</span>
              <ArrowRight size={15} />
            </button>
            <div className="tour-welcome-secondary-row">
              <button type="button" className="tour-btn secondary" onClick={dismissWelcome}>
                Explore Myself
              </button>
              <button type="button" className="tour-btn ghost" onClick={skipTour}>
                Skip for Now
              </button>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // Active Spotlight Walkthrough
  return createPortal(
    <div className="zyra-tour-portal">
      <TourOverlay
        rect={targetRect}
        padding={currentStep.padding || 8}
        isCentered={Boolean(currentStep.isCentered)}
        onBackdropClick={skipTour}
      />
      <TourTooltip
        step={currentStep}
        stepIndex={currentStepIndex}
        totalSteps={totalSteps}
        targetRect={targetRect}
        isCentered={Boolean(currentStep.isCentered)}
        onNext={nextStep}
        onPrev={prevStep}
        onSkip={skipTour}
        onComplete={completeTour}
      />
    </div>,
    document.body
  );
};

export default GuidedTour;
