import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { Sparkles, ArrowRight, Compass, X, Layers } from 'lucide-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { acquireScrollLock } from '../../utils/scrollLock';
import { BrandLogoMark } from '../ui/BrandLogo';
import TourOverlay from './TourOverlay';
import TourTooltip from './TourTooltip';
import './GuidedTour.css';

const PUBLIC_ROUTES = new Set(['/', '/login', '/register']);

const getViewportMetrics = () => {
  if (typeof window === 'undefined') return { width: 1280, height: 720 };
  const vv = window.visualViewport;
  return {
    width: Math.round(vv ? vv.width : window.innerWidth),
    height: Math.round(vv ? vv.height : window.innerHeight)
  };
};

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

const scrollTargetIntoSafeZone = (el, viewport) => {
  if (!el) return;
  const vw = viewport.width;
  const vh = viewport.height;
  const isMobile = vw <= 768;
  const rect = el.getBoundingClientRect();

  // Keep fixed/nav elements untouched
  const style = window.getComputedStyle(el);
  if (style.position === 'fixed') return;

  const topSafe = isMobile ? 16 : 24;
  const bottomSafe = isMobile ? Math.round(vh * 0.48) : 90;

  if (rect.top >= topSafe && rect.bottom <= vh - bottomSafe) return;

  // Scroll the active scroll container (.page-content on desktop, window on mobile)
  const appScroller = !isMobile ? document.querySelector('.page-content') : null;
  if (appScroller && appScroller.contains(el)) {
    const containerRect = appScroller.getBoundingClientRect();
    const offsetWithin = rect.top - containerRect.top + appScroller.scrollTop;
    const targetScroll = Math.max(0, offsetWithin - 24);
    appScroller.scrollTo({ top: targetScroll, behavior: 'smooth' });
  } else {
    const desiredTop = isMobile ? 16 : 80;
    const targetY = Math.max(0, window.scrollY + rect.top - desiredTop);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }
};

const GuidedTour = () => {
  const location = useLocation();
  const isPublicRoute = PUBLIC_ROUTES.has(location.pathname);

  const {
    isWelcomeOpen,
    isTourActive,
    tourMode,
    currentStep,
    currentStepIndex,
    totalSteps,
    startTour,
    startFullTour,
    nextStep,
    prevStep,
    skipTour,
    dismissWelcome,
    completeTour
  } = useOnboarding();

  const [targetRect, setTargetRect] = useState(null);
  const [viewport, setViewport] = useState(getViewportMetrics);
  const activeElRef = useRef(null);

  const measureElement = useCallback((el) => {
    if (!el || !document.body.contains(el)) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
      right: r.right
    });
  }, []);

  // Lock background scroll only when centered Welcome modal is displayed
  useEffect(() => {
    if (isPublicRoute || !isWelcomeOpen) return undefined;
    const release = acquireScrollLock();
    return () => release();
  }, [isPublicRoute, isWelcomeOpen]);

  // Track visualViewport (mobile address bar / zoom / orientation)
  useEffect(() => {
    if (!isTourActive && !isWelcomeOpen) return undefined;
    const syncViewport = () => setViewport(getViewportMetrics());
    syncViewport();

    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
    };
  }, [isTourActive, isWelcomeOpen]);

  // Locate target across lazy routes & keep rect locked on scroll/resize/ResizeObserver
  useEffect(() => {
    if (isPublicRoute || !isTourActive || !currentStep) {
      activeElRef.current = null;
      return undefined;
    }

    if (currentStep.isCentered || !currentStep.selectors?.length) {
      activeElRef.current = null;
      const id = requestAnimationFrame(() => setTargetRect(null));
      return () => cancelAnimationFrame(id);
    }

    let cancelled = false;
    let rafId = null;
    let retryTimer = null;
    let settleTimer = null;
    let targetObserver = null;
    let attempts = 0;
    const maxAttempts = 25;

    const attachObserver = (el) => {
      if (targetObserver) targetObserver.disconnect();
      if (typeof ResizeObserver !== 'undefined' && el) {
        targetObserver = new ResizeObserver(() => {
          if (!cancelled) measureElement(el);
        });
        targetObserver.observe(el);
      }
    };

    const tryLocate = () => {
      if (cancelled) return;
      const found = findTargetElement(currentStep.selectors);
      if (found) {
        activeElRef.current = found;
        scrollTargetIntoSafeZone(found, getViewportMetrics());
        measureElement(found);
        attachObserver(found);
        settleTimer = setTimeout(() => {
          if (!cancelled && activeElRef.current) measureElement(activeElRef.current);
        }, 360);
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        retryTimer = setTimeout(tryLocate, 100);
      } else {
        activeElRef.current = null;
        setTargetRect(null);
      }
    };

    tryLocate();

    const handleReposition = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (cancelled) return;
        const el =
          activeElRef.current && isElementVisible(activeElRef.current)
            ? activeElRef.current
            : findTargetElement(currentStep.selectors);
        if (el !== activeElRef.current) {
          activeElRef.current = el;
          attachObserver(el);
        }
        measureElement(el);
      });
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('orientationchange', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', handleReposition);

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (retryTimer) clearTimeout(retryTimer);
      if (settleTimer) clearTimeout(settleTimer);
      if (targetObserver) targetObserver.disconnect();
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('orientationchange', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      if (vv) vv.removeEventListener('resize', handleReposition);
    };
  }, [isPublicRoute, isTourActive, currentStep, location.pathname, measureElement]);

  // Keyboard navigation
  useEffect(() => {
    if (isPublicRoute || (!isTourActive && !isWelcomeOpen)) return undefined;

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
  }, [isPublicRoute, isTourActive, isWelcomeOpen, currentStep, currentStepIndex, nextStep, prevStep, skipTour, dismissWelcome]);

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
            <BrandLogoMark size={50} />
          </div>

          <div className="tour-welcome-pill">
            <Sparkles size={13} />
            <span>Zyra Onboarding</span>
          </div>

          <h2 id="zyra-welcome-title" className="tour-welcome-title">
            Welcome to Zyra Finance
          </h2>
          <p className="tour-welcome-subtitle">
            Choose a quick 1-minute overview or explore every module step by step — you can replay anytime from the Help icon.
          </p>

          <div className="tour-welcome-actions">
            <button type="button" className="tour-btn primary lg" onClick={() => startTour(1, 'essential')}>
              <Compass size={16} />
              <span>Quick Tour (Essential)</span>
              <ArrowRight size={15} />
            </button>
            <button type="button" className="tour-btn secondary lg" onClick={() => startTour(1, 'full')}>
              <Layers size={15} />
              <span>Full Module Walkthrough</span>
            </button>
            <div className="tour-welcome-secondary-row">
              <button type="button" className="tour-btn ghost" onClick={dismissWelcome}>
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
        viewport={viewport}
        padding={currentStep.padding || 8}
        isCentered={Boolean(currentStep.isCentered)}
        onBackdropClick={skipTour}
      />
      <TourTooltip
        step={currentStep}
        stepIndex={currentStepIndex}
        totalSteps={totalSteps}
        tourMode={tourMode}
        targetRect={targetRect}
        viewport={viewport}
        isCentered={Boolean(currentStep.isCentered)}
        onNext={nextStep}
        onPrev={prevStep}
        onSkip={skipTour}
        onComplete={completeTour}
        onStartFullTour={startFullTour}
      />
    </div>,
    document.body
  );
};

export default GuidedTour;
