import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import Button from '../../components/common/Button';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60; // seconds

export default function OTPVerify() {
  const { verifyOtp, loading } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const email     = location.state?.email || '';

  const [digits,     setDigits]     = useState(Array(OTP_LENGTH).fill(''));
  const [error,      setError]      = useState('');
  const [success,    setSuccess]    = useState('');
  const [resending,  setResending]  = useState(false);
  const [countdown,  setCountdown]  = useState(RESEND_COOLDOWN);

  const inputRefs = useRef([]);

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleDigitChange = (idx, value) => {
    const char = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = char;
    setDigits(next);
    if (char && idx < OTP_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    const next  = Array(OTP_LENGTH).fill('');
    text.split('').forEach((c, i) => { next[i] = c; });
    setDigits(next);
    inputRefs.current[Math.min(text.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length < OTP_LENGTH) { setError('Please enter the complete 6-digit code.'); return; }
    setError('');
    try {
      await verifyOtp(email, code);
      setSuccess('Email verified! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err.error || 'Invalid or expired OTP.');
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError('');
    try {
      await authService.resendOtp(email);
      setCountdown(RESEND_COOLDOWN);
      setDigits(Array(OTP_LENGTH).fill(''));
    } catch {
      setError('Failed to resend OTP. Please try again.');
    } finally {
      setResending(false);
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
        textAlign: 'center',
      }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📬</div>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', marginBottom: '8px' }}>
          Verify your email
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9375rem', marginBottom: '2rem', lineHeight: 1.5 }}>
          We sent a 6-digit code to<br />
          <strong style={{ color: 'var(--color-text-primary)' }}>{email || 'your email'}</strong>
        </p>

        {success && (
          <div style={{
            background: '#D1FAE5', border: '1.5px solid #6EE7B7',
            borderRadius: 'var(--radius-md)', padding: '12px 16px',
            color: '#065F46', fontSize: '0.9rem', marginBottom: '1.25rem',
          }}>
            ✓ {success}
          </div>
        )}

        {error && (
          <div style={{
            background: '#FEE2E2', border: '1.5px solid #FCA5A5',
            borderRadius: 'var(--radius-md)', padding: '12px 16px',
            color: '#991B1B', fontSize: '0.9rem', marginBottom: '1.25rem',
          }}>
            ⚠ {error}
          </div>
        )}

        <form id="otp-form" onSubmit={handleSubmit}>
          {/* OTP digit inputs */}
          <div style={{
            display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '1.75rem',
          }}
            onPaste={handlePaste}
          >
            {digits.map((d, idx) => (
              <input
                key={idx}
                id={`otp-digit-${idx}`}
                ref={(el) => (inputRefs.current[idx] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                style={{
                  width: '48px', height: '56px',
                  textAlign: 'center', fontSize: '1.5rem', fontWeight: 700,
                  border: `2px solid ${d ? 'var(--color-primary)' : 'var(--color-border-dark)'}`,
                  borderRadius: 'var(--radius-md)',
                  background: d ? 'var(--color-primary-pale)' : 'var(--color-surface)',
                  color: 'var(--color-primary)',
                  outline: 'none',
                  transition: 'all var(--transition)',
                  fontFamily: 'Outfit, monospace',
                }}
                onFocus={(e) => { e.target.style.boxShadow = 'var(--shadow-glow)'; }}
                onBlur={(e) => { e.target.style.boxShadow = 'none'; }}
              />
            ))}
          </div>

          <Button id="otp-submit-btn" type="submit" loading={loading} fullWidth size="lg">
            Verify Email
          </Button>
        </form>

        <div style={{ marginTop: '1.5rem' }}>
          {countdown > 0 ? (
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
              Resend code in <strong style={{ color: 'var(--color-primary)' }}>{countdown}s</strong>
            </p>
          ) : (
            <Button
              id="otp-resend-btn"
              variant="ghost"
              size="sm"
              loading={resending}
              onClick={handleResend}
            >
              Resend Code
            </Button>
          )}
        </div>

        <p style={{ marginTop: '1.25rem', fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
          Wrong email?{' '}
          <Link to="/signup" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Go back</Link>
        </p>
      </div>
    </div>
  );
}
