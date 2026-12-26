import React from 'react';

const TourOverlay = ({ rect, padding = 8, isCentered = false, onBackdropClick }) => {
  const showSpotlight = Boolean(rect && !isCentered && rect.width > 0 && rect.height > 0);
  const x = showSpotlight ? Math.max(0, rect.left - padding) : 0;
  const y = showSpotlight ? Math.max(0, rect.top - padding) : 0;
  const w = showSpotlight ? rect.width + padding * 2 : 0;
  const h = showSpotlight ? rect.height + padding * 2 : 0;
  const radius = 12;

  return (
    <div className="tour-overlay-layer" aria-hidden="true">
      <svg className="tour-overlay-svg" width="100%" height="100%">
        <defs>
          <mask id="zyra-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {showSpotlight && (
              <rect
                className="tour-mask-cutout"
                x={x}
                y={y}
                width={w}
                height={h}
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
          width="100%"
          height="100%"
          fill="rgba(9, 13, 22, 0.68)"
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
            width: `${w}px`,
            height: `${h}px`
          }}
        />
      )}
    </div>
  );
};

export default TourOverlay;

