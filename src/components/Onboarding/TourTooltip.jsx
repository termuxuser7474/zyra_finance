import React, { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, CheckCircle2, ArrowRight, LayoutDashboard, ReceiptText } from 'lucide-react';
import { BrandLogoMark } from '../ui/BrandLogo';

const MARGIN = 16;
const GAP = 16;

const computeTooltipStyle = (rect, preferredPlacement, tooltipWidth, tooltipHeight) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // On compact mobile screens or missing target, dock cleanly centered/bottom
  if (!rect || preferredPlacement === 'center') {
    return {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      position: 'fixed'
    };
  }

  if (vw <= 640) {
    return {
      bottom: '76px',
      left: '12px',
      right: '12px',
      width: 'auto',
      maxWidth: 'none',
      position: 'fixed'
    };
  }

  const spaces = {
    bottom: vh - rect.bottom - GAP - MARGIN,
    top: rect.top - GAP - MARGIN,
    right: vw - rect.right - GAP - MARGIN,
    left: rect.left - GAP - MARGIN
  };

  let placement = preferredPlacement || 'bottom';
  const fits = (dir) => {
    if (dir === 'bottom' || dir === 'top') return spaces[dir] >= tooltipHeight;
    return spaces[dir] >= tooltipWidth;
  };

  if (!fits(placement)) {
    const order = ['bottom', 'top', 'right', 'left'].sort((a, b) => spaces[b] - spaces[a]);
    placement = order[0];
  }

  let top = MARGIN;
  let left = MARGIN;

  if (placement === 'bottom') {
    top = rect.bottom + GAP;
    left = rect.left + rect.width / 2 - tooltipWidth / 2;
  } else if (placement === 'top') {
    top = rect.top - tooltipHeight - GAP;
    left = rect.left + rect.width / 2 - tooltipWidth / 2;
  } else if (placement === 'right') {
    top = rect.top + rect.height / 2 - tooltipHeight / 2;
    left = rect.right + GAP;
  } else if (placement === 'left') {
    top = rect.top + rect.height / 2 - tooltipHeight / 2;
    left = rect.left - tooltipWidth - GAP;
  }

  // Clamp strictly inside viewport bounds
  left = Math.min(Math.max(MARGIN, left), Math.max(MARGIN, vw - tooltipWidth - MARGIN));
  top = Math.min(Math.max(MARGIN, top), Math.max(MARGIN, vh - tooltipHeight - MARGIN));

  return {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    position: 'fixed'
  };
};

const TourTooltip = ({
  step,
  stepIndex,
  totalSteps,
  targetRect,
  isCentered,
  onNext,
  onPrev,
  onSkip,
  onComplete
}) => {
  const cardRef = useRef(null);
  const primaryBtnRef = useRef(null);
  const [size, setSize] = useState({ width: 380, height: 280 });

  useEffect(() => {
    if (cardRef.current) {
      const box = cardRef.current.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setSize({ width: box.width, height: box.height });
      }
    }
    const focusTimer = setTimeout(() => {
      primaryBtnRef.current?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(focusTimer);
  }, [stepIndex]);

  const pct = Math.round(((stepIndex + 1) / totalSteps) * 100);
  const effectiveCentered = isCentered || !targetRect;
  const style = computeTooltipStyle(
    targetRect,
    effectiveCentered ? 'center' : step.placement,
    size.width,
    size.height
  );

  const isFirst = stepIndex === 0;
  const isComplete = Boolean(step.isComplete);

  return (
    <div
      ref={cardRef}
      className={`tour-tooltip-card ${effectiveCentered ? 'centered' : ''}`}
      style={style}
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyra-tour-title"
    >
      {/* Top Bar */}
      <div className="tour-tooltip-header">
        <div className="tour-brand-step">
          <BrandLogoMark size={22} />
          <span className="tour-step-counter">
            Step {stepIndex + 1} of {totalSteps}
          </span>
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

      {/* Body */}
      <div className="tour-tooltip-body">
        {isComplete && (
          <div className="tour-complete-badge">
            <CheckCircle2 size={28} color="var(--success)" />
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
          <button
            type="button"
            className="tour-btn secondary"
            onClick={() => onComplete('/transactions')}
          >
            <ReceiptText size={15} />
            <span>Explore Transactions</span>
          </button>
          <button
            ref={primaryBtnRef}
            type="button"
            className="tour-btn primary"
            onClick={() => onComplete('/dashboard')}
          >
            <LayoutDashboard size={15} />
            <span>Go to Dashboard</span>
          </button>
        </div>
      ) : (
        <div className="tour-tooltip-footer">
          <button type="button" className="tour-skip-link" onClick={onSkip}>
            Skip Tour
          </button>
          <div className="tour-nav-btns">
            {!isFirst && (
              <button type="button" className="tour-btn secondary" onClick={onPrev}>
                <ChevronLeft size={15} />
                <span>Previous</span>
              </button>
            )}
            <button
              ref={primaryBtnRef}
              type="button"
              className="tour-btn primary"
              onClick={onNext}
            >
              <span>{isFirst ? 'Start Tour' : 'Next'}</span>
              {isFirst ? <ArrowRight size={15} /> : <ChevronRight size={15} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TourTooltip;

