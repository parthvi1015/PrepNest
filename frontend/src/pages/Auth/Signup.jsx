import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';

export default function Signup() {
  const { signup, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAdmin = searchParams.get('role') === 'admin';

  const [form, setForm] = useState({
    full_name: '', email: '', password: '', confirm_password: '',
    role: isAdmin ? 'admin' : 'student',
    admin_secret: '',
  });
  const [errors, setErrors]   = useState({});
  const [apiError, setApiError] = useState('');

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!form.full_name.trim())   e.full_name = 'Full name is required.';
    if (!form.email)               e.email    = 'Email is required.';
    if (form.password.length < 8)  e.password = 'Password must be at least 8 characters.';
    if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match.';
    if (isAdmin && !form.admin_secret) e.admin_secret = 'Admin secret is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setApiError('');
    try {
      await signup(form);
      navigate('/verify-otp', { state: { email: form.email } });
    } catch (err) {
      if (typeof err === 'object') {
        const fieldErrors = {};
        let general = '';
        Object.entries(err).forEach(([k, v]) => {
          const msg = Array.isArray(v) ? v[0] : v;
          if (['full_name', 'email', 'password', 'confirm_password', 'admin_secret'].includes(k)) {
            fieldErrors[k] = msg;
          } else {
            general = msg;
          }
        });
        if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
        if (general) setApiError(general);
      } else {
        setApiError('Signup failed. Please try again.');
      }
    }
  };

  return (
    <div className="auth-page">
      <div style={{
        width: '100%', maxWidth: '460px',
        background: 'var(--color-surface)',
        borderRadius: 'var(--radius-xl)',
        boxShadow: 'var(--shadow-lg)',
        padding: '2.5rem',
        animation: 'fadeIn 0.35s ease forwards',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            fontFamily: 'Outfit, sans-serif', fontWeight: 800,
            fontSize: '2rem', color: 'var(--color-primary)', letterSpacing: '-0.02em',
          }}>
            Prep<span style={{ color: 'var(--color-text-primary)' }}>Nest</span>
          </div>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9375rem', marginTop: '6px' }}>
            {isAdmin ? '⚙ Admin Registration' : 'Create your account'}
          </p>
        </div>

        {isAdmin && (
          <div style={{
            background: 'var(--color-primary-pale)', border: '1.5px solid var(--color-primary-light)',
            borderRadius: 'var(--radius-md)', padding: '10px 14px',
            color: 'var(--color-primary)', fontSize: '0.875rem', marginBottom: '1.25rem',
          }}>
            ℹ You are registering as an <strong>Admin</strong>. You'll need the admin secret key.
          </div>
        )}

        {apiError && (
          <div style={{
            background: '#FEE2E2', border: '1.5px solid #FCA5A5',
            borderRadius: 'var(--radius-md)', padding: '12px 16px',
            color: '#991B1B', fontSize: '0.9rem', marginBottom: '1.25rem',
          }}>
            ⚠ {apiError}
          </div>
        )}

        <form id="signup-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input id="signup-fullname"   label="Full name"        value={form.full_name}        onChange={update('full_name')}        placeholder="Jane Doe"          error={errors.full_name}        required icon="👤" />
          <Input id="signup-email"      label="Email address"    type="email" value={form.email} onChange={update('email')}          placeholder="you@example.com"   error={errors.email}            required icon="✉" />
          <Input id="signup-password"   label="Password"         type="password" value={form.password} onChange={update('password')} placeholder="Min. 8 characters" error={errors.password}         required icon="🔒" />
          <Input id="signup-confirm"    label="Confirm password" type="password" value={form.confirm_password} onChange={update('confirm_password')} placeholder="Re-enter password" error={errors.confirm_password} required icon="🔒" />

          {isAdmin && (
            <Input
              id="signup-admin-secret"
              label="Admin Secret Key"
              type="password"
              value={form.admin_secret}
              onChange={update('admin_secret')}
              placeholder="Enter admin registration secret"
              error={errors.admin_secret}
              required
              icon="🛡"
            />
          )}

          <Button id="signup-submit-btn" type="submit" loading={loading} fullWidth size="lg" style={{ marginTop: '0.5rem' }}>
            {isAdmin ? 'Register as Admin' : 'Create Account'}
          </Button>
        </form>

        <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginTop: '1.5rem' }}>
          Already have an account?{' '}
          <Link to="/login" id="signup-login-link" style={{ fontWeight: 600 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
