import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { createPortal } from 'react-dom';

const ToastContext = createContext(null);

const ICONS = {
  success: '✓',
  error:   '✕',
  warning: '⚠',
  info:    'ℹ',
};

const COLORS = {
  success: { bg: '#D1FAE5', border: '#6EE7B7', text: '#065F46', icon: '#10B981' },
  error:   { bg: '#FEE2E2', border: '#FCA5A5', text: '#991B1B', icon: '#EF4444' },
  warning: { bg: '#FEF3C7', border: '#FCD34D', text: '#92400E', icon: '#F59E0B' },
  info:    { bg: '#EEF2FF', border: '#A5B4FC', text: '#3730A3', icon: '#4F46E5' },
};

let uid = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const toast = useCallback((message, type = 'info', duration = 4000) => {
    const id = ++uid;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {createPortal(
        <div style={{
          position: 'fixed', top: '1.25rem', right: '1.25rem',
          zIndex: 2000, display: 'flex', flexDirection: 'column', gap: '8px',
          pointerEvents: 'none',
        }}>
          {toasts.map((t) => {
            const c = COLORS[t.type] || COLORS.info;
            return (
              <div key={t.id} style={{
                display: 'flex', alignItems: 'flex-start', gap: '10px',
                background: c.bg, border: `1.5px solid ${c.border}`,
                borderRadius: 'var(--radius-md)',
                padding: '12px 16px',
                boxShadow: 'var(--shadow-md)',
                maxWidth: '340px',
                animation: 'slideInLeft 0.3s ease forwards',
                pointerEvents: 'auto',
              }}>
                <span style={{ color: c.icon, fontWeight: 700, fontSize: '1rem', flexShrink: 0 }}>
                  {ICONS[t.type]}
                </span>
                <span style={{ color: c.text, fontSize: '0.9rem', lineHeight: 1.5 }}>
                  {t.message}
                </span>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider.');
  return ctx;
}
