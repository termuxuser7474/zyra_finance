import React from 'react';
import './BrandLogo.css';

export const BrandLogoMark = ({ size = 28, className = '' }) => {
  return (
    <div 
      className={`brand-logo-mark ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-label="Zyra Finance Logo"
    >
      <img 
        src="/brand-logo.png" 
        alt="Zyra Finance Logo" 
        className="brand-logo-img"
      />
    </div>
  );
};

export const BrandLogoVector = ({ size = 32, className = '' }) => {
  return (
    <svg
      className={`brand-logo-vector ${className}`}
      width={size * 1.88}
      height={size}
      viewBox="0 0 1029 547"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Z Glyph in Zyra Blue */}
      <polygon
        points="85,0 638,0 250,437 560,437 460,547 0,547 384,107 192,107"
        fill="#0053FA"
      />
      {/* F Top Bar in Pure White */}
      <polygon
        points="700,0 1029,0 929,108 604,108"
        fill="#FFFFFF"
      />
      {/* F Lower Hook in Pure White */}
      <polygon
        points="526,208 854,208 762,309 580,309 509,386 363,386"
        fill="#FFFFFF"
      />
    </svg>
  );
};

export const BrandLogo = ({ size = 34, withText = true, className = '' }) => {
  return (
    <div className={`brand-identity-wrap ${className}`}>
      <div 
        className="brand-logo-badge-container"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        <img 
          src="/brand-logo.png" 
          alt="Zyra Finance" 
          className="brand-logo-image-core"
        />
      </div>
      {withText && (
        <span className="brand-logo-wordmark">Zyra</span>
      )}
    </div>
  );
};

export default BrandLogo;
