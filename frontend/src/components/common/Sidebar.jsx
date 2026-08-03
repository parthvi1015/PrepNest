import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard',  label: 'Dashboard',   icon: '⬛' },
  { to: '/resume',     label: 'Resume',       icon: '📄' },
  { to: '/interview',  label: 'Interview',    icon: '🎙' },
  { to: '/analytics',  label: 'Analytics',   icon: '📊' },
];

const ADMIN_ITEM = { to: '/admin', label: 'Admin', icon: '⚙' };

export default function Sidebar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const items = isAdmin ? [...NAV_ITEMS, ADMIN_ITEM] : NAV_ITEMS;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const linkStyle = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 14px',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.9375rem',
    fontWeight: 500,
    color: isActive ? 'var(--color-primary)' : 'var(--color-text-secondary)',
    background: isActive ? 'var(--color-primary-pale)' : 'transparent',
    textDecoration: 'none',
    transition: 'all var(--transition)',
    cursor: 'pointer',
    border: 'none',
    width: '100%',
    userSelect: 'none',
  });

  return (
    <aside style={{
      width: '230px',
      height: '100vh',
      background: 'var(--color-sidebar-bg)',
      borderRight: '1px solid var(--color-border)',
      display: 'flex',
      flexDirection: 'column',
      padding: '1.5rem 1rem',
      position: 'fixed',
      top: 0,
      left: 0,
      bottom: 0,
      zIndex: 50,
      overflowY: 'auto',
      flexShrink: 0,
    }}>
      {/* Logo */}
      <Link
        to="/dashboard"
        style={{
          marginBottom: '2rem',
          paddingLeft: '6px',
          textDecoration: 'none',
          display: 'block',
          cursor: 'pointer',
        }}
      >
        <span style={{
          fontFamily: 'Outfit, sans-serif',
          fontWeight: 800,
          fontSize: '1.375rem',
          color: 'var(--color-primary)',
          letterSpacing: '-0.02em',
        }}>
          Prep<span style={{ color: 'var(--color-text-primary)' }}>Nest</span>
        </span>
        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
          Interview Platform
        </div>
      </Link>

      {/* Nav links */}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} style={linkStyle}
            onMouseEnter={(e) => { if (!e.currentTarget.style.background.includes('primary-pale')) { e.currentTarget.style.background = 'var(--color-surface-alt)'; } }}
            onMouseLeave={(e) => { if (!e.currentTarget.style.background.includes('primary-pale')) { e.currentTarget.style.background = 'transparent'; } }}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User info + logout */}
      <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1rem', marginTop: '1rem' }}>
        <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 2 }}>
          {user?.full_name || 'User'}
        </div>
        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
          {user?.role === 'admin' ? '👑 Admin' : `🎯 ${user?.target_job || 'Student'}`}
        </div>
        <button
          id="sidebar-logout-btn"
          onClick={handleLogout}
          style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            width: '100%', padding: '9px 14px',
            background: 'transparent', border: 'none',
            borderRadius: 'var(--radius-md)', cursor: 'pointer',
            fontSize: '0.875rem', fontWeight: 500,
            color: 'var(--color-error)',
            transition: 'background var(--transition)',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = '#FEE2E2'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          ← Logout
        </button>
      </div>
    </aside>
  );
}
