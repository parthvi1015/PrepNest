import React from 'react';

export function Spinner({ size = 32, color = 'var(--color-primary)' }) {
  return (
    <span style={{
      display: 'inline-block',
      width: size, height: size,
      border: `3px solid ${color}22`,
      borderTop: `3px solid ${color}`,
      borderRadius: '50%',
      animation: 'spin 0.7s linear infinite',
    }} />
  );
}

export function SkeletonLine({ width = '100%', height = '16px', radius = 'var(--radius-sm)' }) {
  return (
    <div style={{
      width, height,
      borderRadius: radius,
      background: 'linear-gradient(90deg, var(--color-border) 25%, var(--color-surface-alt) 50%, var(--color-border) 75%)',
      backgroundSize: '200% 100%',
      animation: 'shimmer 1.4s infinite',
    }} />
  );
}

export default function Loader({ fullPage = false, text = 'Loading...' }) {
  const content = (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: '16px',
    }}>
      <Spinner size={40} />
      {text && <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9375rem' }}>{text}</p>}
    </div>
  );

  if (fullPage) {
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 999,
        background: 'var(--color-bg)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {content}
      </div>
    );
  }

  return content;
}
