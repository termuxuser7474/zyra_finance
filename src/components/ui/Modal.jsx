import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { acquireScrollLock } from '../../utils/scrollLock';
import './Modal.css';

const Modal = ({ isOpen, onClose, title, children, maxWidth = '540px', className = '' }) => {
  const titleId = useId();
  const overlayRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const releaseScrollLock = acquireScrollLock();

    const syncViewportMetrics = () => {
      const overlay = overlayRef.current;
      if (!overlay) return;
      const vv = window.visualViewport;
      const height = vv ? Math.round(vv.height) : window.innerHeight;
      const offsetTop = vv ? Math.round(vv.offsetTop) : 0;
      overlay.style.setProperty('--modal-vh', `${height}px`);
      overlay.style.setProperty('--modal-vv-top', `${offsetTop}px`);
    };

    syncViewportMetrics();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', syncViewportMetrics);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', syncViewportMetrics);
      vv.addEventListener('scroll', syncViewportMetrics);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', syncViewportMetrics);
      if (vv) {
        vv.removeEventListener('resize', syncViewportMetrics);
        vv.removeEventListener('scroll', syncViewportMetrics);
      }
      releaseScrollLock();
      // Restore focus cleanly without forcing an unwanted scroll jump
      const prev = previousFocusRef.current;
      if (prev && document.body.contains(prev) && typeof prev.focus === 'function') {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // Ignore focus restore errors
        }
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      ref={overlayRef}
      className="ui-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
    >
      <div
        className={`ui-modal-content ${className}`}
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-modal-header">
          <h3 id={titleId} className="ui-modal-title">{title}</h3>
          <button
            type="button"
            className="ui-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        <div className="ui-modal-body">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default Modal;
