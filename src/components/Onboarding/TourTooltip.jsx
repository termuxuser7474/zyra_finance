import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowRight,
  LayoutDashboard,
  ReceiptText,
  Compass
} from 'lucide-react';
import { BrandLogoMark } from '../ui/BrandLogo';

const MARGIN = 14;
const GAP = 14;

const computeTooltipStyle = (rect, viewport, preferredPlacement, tooltipSize) => {
  const vw = viewport?.width || window.innerWidth;
  const vh = viewport?.height || window.innerHeight;
  const isMobile = vw <= 768;

  if (!rect || preferredPlacement === 'center') {
    return {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      maxHeight: `${Math.max(240, vh - MARGIN * 2)}px`
    };
  }

  // Dedicated mobile bottom-panel layout (never overlaps target above it)
  if (isMobile) {
    const highlightingBottomNav = rect.top > vh - 96;
    if (highlightingBottomNav) {
      return {
        position: 'fixed',
        left: '10px',
        right: '10px',
        bottom: `${Math.max(76, Math.round(vh - rect.top + 12))}px`,
        width: 'auto',
        maxWidth: 'none',
        maxHeight: `${Math.max(200, Math.round(rect.top - 28))}px`
      };
    }
    return {
      position: 'fixed',
      left: '10px',
      right: '10px',
      bottom: 'max(10px, env(safe-area-inset-bottom))',
      width: 'auto',
      maxWidth: 'none',
      maxHeight: `${Math.max(200, Math.round(vh * 0.48))}px`
    };
  }

  // Desktop / Laptop / Tablet smart collision-aware placement
  const tw = Math.min(tooltipSize.width || 376, vw - MARGIN * 2);
  const th = Math.min(tooltipSize.height || 260, vh - MARGIN * 2);

  const spaces = {
    bottom: vh - rect.bottom - GAP - MARGIN,
    top: rect.top - GAP - MARGIN,
    right: vw - rect.right - GAP - MARGIN,
    left: rect.left - GAP - MARGIN
  };

  const fits = (dir) => {
    if (dir === 'bottom' || dir === 'top') return spaces[dir] >= th;
    return spaces[dir] >= tw;
  };

  let placement = preferredPlacement || 'bottom';
  if (!fits(placement)) {
    const ordered = ['bottom', 'right', 'top', 'left'].sort((a, b) => spaces[b] - spaces[a]);
    placement = ordered[0];
  }

  let top = MARGIN;
  let left = MARGIN;

  if (placement === 'bottom') {
    top = rect.bottom + GAP;
    left = rect.left + rect.width / 2 - tw / 2;
  } else if (placement === 'top') {
    top = rect.top - th - GAP;
    left = rect.left + rect.width / 2 - tw / 2;
  } else if (placement === 'right') {
    top = rect.top + rect.height / 2 - th / 2;
    left = rect.right + GAP;
  } else if (placement === 'left') {
    top = rect.top + rect.height / 2 - th / 2;
    left = rect.left - tw - GAP;
  }

  // Clamp strictly inside visualViewport safe bounds
  left = Math.min(Math.max(MARGIN, left), Math.max(MARGIN, vw - tw - MARGIN));
  top = Math.min(Math.max(MARGIN, top), Math.max(MARGIN, vh - th - MARGIN));

  return {
    position: 'fixed',
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    maxHeight: `${Math.max(220, vh - MARGIN * 2)}px`
  };
};

const TourTooltip = ({
  step,
  stepIndex,
  totalSteps,
  tourMode,
  targetRect,
  viewport,
  isCentered,
  onNext,
  onPrev,
  onSkip,
  onComplete,
  onStartFullTour
}) => {
  const cardRef = useRef(null);
  const primaryBtnRef = useRef(null);
  const [size, setSize] = useState({ width: 376, height: 260 });

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;

    const updateSize = () => {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setSize((prev) =>
          Math.abs(prev.width - box.width) > 1 || Math.abs(prev.height - box.height) > 1
            ? { width: box.width, height: box.height }
            : prev
        );
      }
    };

    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    if (ro) ro.observe(el);

    const focusTimer = setTimeout(() => {
      primaryBtnRef.current?.focus({ preventScroll: true });
    }, 60);

    return () => {
      clearTimeout(focusTimer);
      if (ro) ro.disconnect();
    };
  }, [stepIndex, viewport?.width, viewport?.height]);

  const pct = Math.round(((stepIndex + 1) / totalSteps) * 100);
  const effectiveCentered = isCentered || !targetRect;
  const isMobile = (viewport?.width || 1280) <= 768;
  const style = computeTooltipStyle(
    targetRect,
    viewport,
    effectiveCentered ? 'center' : step.placement,
    size
  );

  const isFirst = stepIndex === 0;
  const isComplete = Boolean(step.isComplete);
  const isLastContentStep = stepIndex === totalSteps - 2;

  return (
    <div
      ref={cardRef}
      className={`tour-tooltip-card ${effectiveCentered ? 'centered' : ''} ${isMobile && !effectiveCentered ? 'mobile-dock' : ''}`}
      style={style}
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyra-tour-title"
    >
      {/* Top Bar */}
      <div className="tour-tooltip-header">
        <div className="tour-brand-step">
          <BrandLogoMark size={20} />
          <span className="tour-step-counter">
            {stepIndex + 1} / {totalSteps}
          </span>
          {step.group && <span className="tour-group-tag">{step.group}</span>}
        </div>
        <button
          type="button"
          className="tour-close-btn"
          onClick={onSkip}
          aria-label="Close guided tour"
          title="Close tour (Esc)"
        >
          <X size={16} />
        </button>
      </div>

      {/* Progress Track */}
      <div className="tour-progress-track" aria-hidden="true">
        <div className="tour-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      {/* Scroll-safe Body */}
      <div className="tour-tooltip-body">
        {isComplete && (
          <div className="tour-complete-badge">
            <CheckCircle2 size={26} color="var(--success)" />
          </div>
        )}
        <h3 id="zyra-tour-title" className="tour-tooltip-title">
          {step.title}
        </h3>
        <p className="tour-tooltip-desc">{step.description}</p>

        {Array.isArray(step.highlights) && step.highlights.length > 0 && (
          <ul className="tour-highlights-list">
            {step.highlights.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer Actions */}
      {isComplete ? (
        <div className="tour-tooltip-footer complete">
          {tourMode === 'essential' && onStartFullTour && (
            <button type="button" className="tour-btn secondary" onClick={onStartFullTour}>
              <Compass size={14} />
              <span>Full Tour</span>
            </button>
          )}
          <button
            type="button"
            className="tour-btn secondary"
            onClick={() => onComplete('/transactions')}
          >
            <ReceiptText size={14} />
            <span>Ledger</span>
          </button>
          <button
            ref={primaryBtnRef}
            type="button"
            className="tour-btn primary"
            onClick={() => onComplete('/dashboard')}
          >
            <LayoutDashboard size={14} />
            <span>Dashboard</span>
          </button>
        </div>
      ) : (
        <div className="tour-tooltip-footer">
          <button type="button" className="tour-skip-link" onClick={onSkip}>
            Skip
          </button>
          <div className="tour-nav-btns">
            {!isFirst && (
              <button type="button" className="tour-btn secondary" onClick={onPrev}>
                <ChevronLeft size={14} />
                <span>Back</span>
              </button>
            )}
            <button
              ref={primaryBtnRef}
              type="button"
              className="tour-btn primary"
              onClick={onNext}
            >
              <span>{isFirst ? 'Start' : isLastContentStep ? 'Finish' : 'Next'}</span>
              {isFirst ? <ArrowRight size={14} /> : <ChevronRight size={14} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TourTooltip;
