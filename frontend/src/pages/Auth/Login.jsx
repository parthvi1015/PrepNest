import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';

export default function Login() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [errors,   setErrors]   = useState({});
  const [apiError, setApiError] = useState('');

  const validate = () => {
    const e = {};
    if (!email)    e.email    = 'Email is required.';
    if (!password) e.password = 'Password is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setApiError('');
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setApiError(err.error || 'Login failed. Please try again.');
    }
  };

  return (
    <div className="auth-page">
      <div style={{
        width: '100%', maxWidth: '420px',
        background: 'var(--color-surface)',
        borderRadius: 'var(--radius-xl)',
        boxShadow: 'var(--shadow-lg)',
        padding: '2.5rem',
        animation: 'fadeIn 0.35s ease forwards',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            fontFamily: 'Outfit, sans-serif', fontWeight: 800,
            fontSize: '2rem', color: 'var(--color-primary)', letterSpacing: '-0.02em',
          }}>
            Prep<span style={{ color: 'var(--color-text-primary)' }}>Nest</span>
          </div>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9375rem', marginTop: '6px' }}>
            Sign in to your account
          </p>
        </div>

        {apiError && (
          <div style={{
            background: '#FEE2E2', border: '1.5px solid #FCA5A5',
            borderRadius: 'var(--radius-md)', padding: '12px 16px',
            color: '#991B1B', fontSize: '0.9rem', marginBottom: '1.25rem',
            display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start',
            width: '100%',
          }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span>⚠</span> <span>{apiError}</span>
            </div>
            {apiError.includes("Email not verified") && (
              <button
                type="button"
                id="login-verify-now-btn"
                onClick={async (e) => {
                  const target = e.currentTarget;
                  const originalText = target.innerText;
                  target.innerText = "Sending code...";
                  target.disabled = true;
                  try {
                    await authService.resendOtp(email.trim(), 'signup');
                  } catch (err) {
                    console.error("Resend OTP failed:", err);
                  }
                  navigate('/verify-otp', { state: { email: email.trim() } });
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                  fontSize: '0.8125rem',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  marginTop: '4px',
                }}
              >
                Verify Email Now
              </button>
            )}
          </div>
        )}

        <form id="login-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input
            id="login-email"
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            error={errors.email}
            required
            icon="✉"
          />
          <Input
            id="login-password"
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            error={errors.password}
            required
            icon="🔒"
          />
          <Button
            id="login-submit-btn"
            type="submit"
            loading={loading}
            fullWidth
            size="lg"
            style={{ marginTop: '0.5rem' }}
          >
            Sign In
          </Button>
        </form>

        <div style={{
          display: 'flex', alignItems: 'center', gap: '12px',
          margin: '1.5rem 0',
        }}>
          <div style={{ flex: 1, height: '1px', background: 'var(--color-border)' }} />
          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>or</span>
          <div style={{ flex: 1, height: '1px', background: 'var(--color-border)' }} />
        </div>

        <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
          Don't have an account?{' '}
          <Link to="/signup" id="login-signup-link" style={{ fontWeight: 600 }}>
            Create one
          </Link>
        </p>
        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '8px' }}>
          Admin?{' '}
          <Link to="/signup?role=admin" id="login-admin-link" style={{ fontWeight: 600, color: 'var(--color-text-secondary)' }}>
            Register as Admin
          </Link>
        </p>
      </div>
    </div>
  );
}
