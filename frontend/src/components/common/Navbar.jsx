import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const TITLES = {
  '/dashboard':  'Dashboard',
  '/resume':     'Resume Analyzer',
  '/interview':  'Interview',
  '/analytics':  'Analytics',
  '/admin':      'Admin Panel',
};

export default function Navbar() {
  const location = useLocation();
  const { user } = useAuth();

  const title = TITLES[location.pathname] || 'PrepNest';
  const initials = user?.full_name
    ? user.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  return (
    <header style={{
      height: '60px',
      background: 'var(--color-surface)',
      borderBottom: '1px solid var(--color-border)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 1.75rem',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <h1 style={{ fontSize: '1.0625rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
        {title}
      </h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
          {user?.email}
        </span>
        <div style={{
          width: '36px', height: '36px',
          borderRadius: '50%',
          background: 'var(--color-primary)',
          color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '0.8125rem', fontWeight: 700,
          flexShrink: 0,
        }}>
          {initials}
        </div>
      </div>
    </header>
  );
}
