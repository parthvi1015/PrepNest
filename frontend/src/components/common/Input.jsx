import React, { useState } from 'react';

export default function Input({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  hint,
  icon,
  required,
  disabled,
  style,
  ...rest
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', ...style }}>
      {label && (
        <label htmlFor={id} style={{
          fontSize: '0.875rem',
          fontWeight: 600,
          color: 'var(--color-text-secondary)',
        }}>
          {label}{required && <span style={{ color: 'var(--color-error)', marginLeft: 3 }}>*</span>}
        </label>
      )}

      <div style={{ position: 'relative' }}>
        {icon && (
          <span style={{
            position: 'absolute', left: '12px', top: '50%',
            transform: 'translateY(-50%)',
            color: focused ? 'var(--color-primary)' : 'var(--color-text-muted)',
            transition: 'color var(--transition)',
            pointerEvents: 'none',
            fontSize: '1rem',
          }}>
            {icon}
          </span>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...rest}
          style={{
            width: '100%',
            height: '44px',
            padding: icon ? '0 14px 0 40px' : '0 14px',
            fontSize: '0.9375rem',
            fontFamily: 'inherit',
            color: 'var(--color-text-primary)',
            background: disabled ? 'var(--color-surface-alt)' : 'var(--color-surface)',
            border: `1.5px solid ${error ? 'var(--color-error)' : focused ? 'var(--color-primary)' : 'var(--color-border-dark)'}`,
            borderRadius: 'var(--radius-md)',
            outline: 'none',
            boxShadow: focused ? (error ? '0 0 0 3px rgba(239,68,68,0.15)' : 'var(--shadow-glow)') : 'none',
            transition: 'border-color var(--transition), box-shadow var(--transition)',
            cursor: disabled ? 'not-allowed' : 'text',
          }}
        />
      </div>

      {error && (
        <span style={{ fontSize: '0.8125rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: 4 }}>
          ⚠ {error}
        </span>
      )}
      {hint && !error && (
        <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>{hint}</span>
      )}
    </div>
  );
}
