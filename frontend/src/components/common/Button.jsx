import React from 'react';

const variants = {
  primary:   { bg: 'var(--color-primary)',     color: '#fff',                    border: 'transparent',              hoverBg: 'var(--color-primary-dark)' },
  secondary: { bg: 'var(--color-surface)',     color: 'var(--color-text-primary)',border: 'var(--color-border-dark)', hoverBg: 'var(--color-surface-alt)' },
  danger:    { bg: '#EF4444',                  color: '#fff',                    border: 'transparent',              hoverBg: '#DC2626' },
  ghost:     { bg: 'transparent',             color: 'var(--color-primary)',     border: 'transparent',              hoverBg: 'var(--color-primary-pale)' },
  success:   { bg: 'var(--color-success)',     color: '#fff',                    border: 'transparent',              hoverBg: '#059669' },
};

const sizes = {
  sm: { padding: '6px 14px',  fontSize: '0.8125rem', height: '32px' },
  md: { padding: '9px 20px',  fontSize: '0.9375rem', height: '40px' },
  lg: { padding: '12px 28px', fontSize: '1rem',      height: '48px' },
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  onClick,
  type = 'button',
  id,
  style,
  ...rest
}) {
  const v = variants[variant] || variants.primary;
  const s = sizes[size] || sizes.md;

  return (
    <button
      id={id}
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      {...rest}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding: s.padding,
        height: s.height,
        fontSize: s.fontSize,
        fontWeight: 600,
        fontFamily: 'inherit',
        borderRadius: 'var(--radius-md)',
        border: `1.5px solid ${v.border}`,
        background: v.bg,
        color: v.color,
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.65 : 1,
        transition: 'all var(--transition)',
        width: fullWidth ? '100%' : 'auto',
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled && !loading) e.currentTarget.style.background = v.hoverBg;
      }}
      onMouseLeave={(e) => {
        if (!disabled && !loading) e.currentTarget.style.background = v.bg;
      }}
    >
      {loading && (
        <span style={{
          width: '16px', height: '16px',
          border: '2px solid currentColor',
          borderTopColor: 'transparent',
          borderRadius: '50%',
          animation: 'spin 0.7s linear infinite',
          flexShrink: 0,
        }} />
      )}
      {children}
    </button>
  );
}
