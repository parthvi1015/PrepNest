import React from 'react';
import { useAuth } from '../../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  return (
    <div className="page-wrapper">
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '6px' }}>
          Welcome back, {user?.full_name?.split(' ')[0] || 'there'} 👋
        </h2>
        <p style={{ color: 'var(--color-text-muted)' }}>
          Your dashboard is coming in Phase 7. Seed data is ready for testing.
        </p>
      </div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1rem',
      }}>
        {['Resume Analyzer', 'Interview Engine', 'Analytics', 'Skill Gap'].map((item) => (
          <div key={item} className="card">
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🚧</div>
            <h3 style={{ fontSize: '1rem', marginBottom: 4 }}>{item}</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>Coming soon</p>
          </div>
        ))}
      </div>
    </div>
  );
}
