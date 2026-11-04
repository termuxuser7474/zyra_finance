import React from 'react';
import './Input.css';

const Input = ({ 
  label, 
  type = 'text', 
  id, 
  value, 
  onChange, 
  placeholder,
  required = false,
  className = '',
  options = [],
  ...rest
}) => {
  return (
    <div className={`ui-input-group ${className}`}>
      {label && <label htmlFor={id} className="ui-label">{label} {required && '*'}</label>}
      
      {type === 'select' ? (
        <select
          id={id}
          value={value}
          onChange={onChange}
          required={required}
          className="ui-input"
          {...rest}
        >
          {placeholder && <option value="" disabled>{placeholder}</option>}
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          id={id}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          className="ui-input"
          rows="3"
          {...rest}
        />
      ) : (
        <input
          type={type}
          id={id}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          className="ui-input"
          onWheel={(e) => type === 'number' && e.target.blur()}
          {...rest}
        />
      )}
    </div>
  );
};

export default Input;
