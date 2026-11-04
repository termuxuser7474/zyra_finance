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
      width={size * 1.5} 
      height={size} 
      viewBox="0 0 120 70" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Z Glyph in Electric Blue */}
      <path 
        d="M14 12H58L30 38H56L48 58H4L32 32H10L14 12Z" 
        fill="#0066FF" 
      />
      {/* F Top Bar in Pure White */}
      <path 
        d="M66 12H112L102 24H56L66 12Z" 
        fill="#FFFFFF" 
      />
      {/* F Middle Bar in Pure White */}
      <path 
        d="M52 32H94L84 44H42L52 32Z" 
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
        <span className="brand-logo-wordmark">
          Zyra<span className="brand-logo-accent">.</span>
        </span>
      )}
    </div>
  );
};

export default BrandLogo;
