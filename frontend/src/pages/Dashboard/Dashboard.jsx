import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  
  return (
    <div className="page-wrapper animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '6px' }}>
          Welcome back, {user?.full_name?.split(' ')[0] || 'there'} 👋
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>
          Monitor your preparation status and analyze your career benchmarks.
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '1.5rem',
      }}>
        {/* Active: Resume Analyzer */}
        <Link to="/resume" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'between',
            height: '100%',
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-4px)';
            e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'var(--shadow-md)';
          }}
          >
            <div style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
            }} className="badge badge-primary">
              Active
            </div>
            
            <div style={{ fontSize: '2.25rem', marginBottom: '12px' }}>📄</div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '6px', fontWeight: 600 }}>Resume Analyzer</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Scan your resume against job descriptions to discover missing skills and benchmark your ATS score.
            </p>
            <span style={{ 
              marginTop: 'auto', 
              fontSize: '0.85rem', 
              fontWeight: 600, 
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              Go to Analyzer →
            </span>
          </div>
        </Link>

        {/* Active: Interview Engine */}
        <Link to="/interview" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'between',
            height: '100%',
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-4px)';
            e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'var(--shadow-md)';
          }}
          >
            <div style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
            }} className="badge badge-primary">
              Active
            </div>
            
            <div style={{ fontSize: '2.25rem', marginBottom: '12px' }}>🎙️</div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '6px', fontWeight: 600 }}>Interview Engine</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Mock HR, technical, and voice interview sessions tailored to your targets.
            </p>
            <span style={{ 
              marginTop: 'auto', 
              fontSize: '0.85rem', 
              fontWeight: 600, 
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              Go to Interview Setup →
            </span>
          </div>
        </Link>

        {/* Active: Analytics & Skill Gap */}
        <Link to="/analytics" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'between',
            height: '100%',
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-4px)';
            e.currentTarget.style.boxShadow = 'var(--shadow-lg)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'var(--shadow-md)';
          }}
          >
            <div style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
            }} className="badge badge-primary">
              Active
            </div>
            
            <div style={{ fontSize: '2.25rem', marginBottom: '12px' }}>📊</div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '6px', fontWeight: 600 }}>Skill Gap Analytics</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Deep-dive radar grids, KNN skill gap detection, and personalized learning path recommendations.
            </p>
            <span style={{ 
              marginTop: 'auto', 
              fontSize: '0.85rem', 
              fontWeight: 600, 
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              Go to Analytics →
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}

