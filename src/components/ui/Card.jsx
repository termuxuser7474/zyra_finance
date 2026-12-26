import React from 'react';
import './Card.css';

const Card = ({ children, className = '', noPadding = false, ...rest }) => {
  return (
    <div className={`ui-card ${noPadding ? 'no-padding' : ''} ${className}`} {...rest}>
      {children}
    </div>
  );
};

export default Card;
