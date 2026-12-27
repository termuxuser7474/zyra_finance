import React from 'react';

const TourOverlay = ({ rect, viewport, padding = 8, isCentered = false, onBackdropClick }) => {
  const vw = viewport?.width || (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const vh = viewport?.height || (typeof window !== 'undefined' ? window.innerHeight : 720);

  const showSpotlight = Boolean(rect && !isCentered && rect.width > 0 && rect.height > 0);
  const x = showSpotlight ? Math.max(2, Math.round(rect.left - padding)) : 0;
  const y = showSpotlight ? Math.max(2, Math.round(rect.top - padding)) : 0;
  const w = showSpotlight ? Math.min(vw - x - 2, Math.round(rect.width + padding * 2)) : 0;
  const h = showSpotlight ? Math.min(vh - y - 2, Math.round(rect.height + padding * 2)) : 0;
  const radius = Math.min(14, Math.max(8, Math.round(Math.min(w, h) * 0.14)));

  return (
    <div
      className="tour-overlay-layer"
      aria-hidden="true"
      style={{ width: `${vw}px`, height: `${vh}px` }}
    >
      <svg
        className="tour-overlay-svg"
        width={vw}
        height={vh}
        viewBox={`0 0 ${vw} ${vh}`}
        preserveAspectRatio="none"
      >
        <defs>
          <mask id="zyra-tour-spotlight-mask">
            <rect x="0" y="0" width={vw} height={vh} fill="white" />
            {showSpotlight && (
              <rect
                x={x}
                y={y}
                width={Math.max(0, w)}
                height={Math.max(0, h)}
                rx={radius}
                ry={radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={vw}
          height={vh}
          fill="rgba(9, 13, 22, 0.6)"
          mask="url(#zyra-tour-spotlight-mask)"
          onClick={onBackdropClick}
        />
      </svg>

      {showSpotlight && (
        <div
          className="tour-spotlight-ring"
          style={{
            top: `${y}px`,
            left: `${x}px`,
            width: `${Math.max(0, w)}px`,
            height: `${Math.max(0, h)}px`,
            borderRadius: `${radius}px`
          }}
        />
      )}
    </div>
  );
};

export default TourOverlay;
