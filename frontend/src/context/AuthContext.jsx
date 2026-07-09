import React, { createContext, useContext, useState, useCallback } from 'react';
import authService from '../services/authService';

const AuthContext = createContext(null);

const STORAGE_KEY_ACCESS  = 'pn_access_token';
const STORAGE_KEY_REFRESH = 'pn_refresh_token';
const STORAGE_KEY_USER    = 'pn_user';

function loadFromStorage() {
  try {
    return {
      accessToken:  localStorage.getItem(STORAGE_KEY_ACCESS) || null,
      refreshToken: localStorage.getItem(STORAGE_KEY_REFRESH) || null,
      user:         JSON.parse(localStorage.getItem(STORAGE_KEY_USER) || 'null'),
    };
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
}

export function AuthProvider({ children }) {
  const stored = loadFromStorage();

  const [accessToken,  setAccessToken]  = useState(stored.accessToken);
  const [refreshToken, setRefreshToken] = useState(stored.refreshToken);
  const [user,         setUser]         = useState(stored.user);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState(null);

  const isAuthenticated = Boolean(accessToken && user);
  const isAdmin = user?.role === 'admin';

  const _saveTokens = useCallback((access, refresh, userData) => {
    setAccessToken(access);
    setRefreshToken(refresh);
    setUser(userData);
    localStorage.setItem(STORAGE_KEY_ACCESS,  access);
    localStorage.setItem(STORAGE_KEY_REFRESH, refresh);
    localStorage.setItem(STORAGE_KEY_USER,    JSON.stringify(userData));
  }, []);

  const _clearSession = useCallback(() => {
    setAccessToken(null);
    setRefreshToken(null);
    setUser(null);
    localStorage.removeItem(STORAGE_KEY_ACCESS);
    localStorage.removeItem(STORAGE_KEY_REFRESH);
    localStorage.removeItem(STORAGE_KEY_USER);
  }, []);

  const signup = useCallback(async (formData) => {
    setLoading(true);
    setError(null);
    try {
      await authService.signup(formData);
    } catch (err) {
      const msg = err.response?.data || { error: 'Signup failed.' };
      setError(msg);
      throw msg;
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyOtp = useCallback(async (email, otpCode, purpose = 'signup') => {
    setLoading(true);
    setError(null);
    try {
      await authService.verifyOtp(email, otpCode, purpose);
    } catch (err) {
      const msg = err.response?.data || { error: 'OTP verification failed.' };
      setError(msg);
      throw msg;
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const data = await authService.login(email, password);
      _saveTokens(data.access_token, data.refresh_token, data.user);
    } catch (err) {
      const msg = err.response?.data || { error: 'Login failed.' };
      setError(msg);
      throw msg;
    } finally {
      setLoading(false);
    }
  }, [_saveTokens]);

  const logout = useCallback(async () => {
    try {
      if (refreshToken) await authService.logout(refreshToken);
    } catch { /* ignore errors on logout */ }
    _clearSession();
  }, [refreshToken, _clearSession]);

  const refreshAccessToken = useCallback(async () => {
    if (!refreshToken) throw new Error('No refresh token.');
    const data = await authService.refreshToken(refreshToken);
    setAccessToken(data.access_token);
    localStorage.setItem(STORAGE_KEY_ACCESS, data.access_token);
    return data.access_token;
  }, [refreshToken]);

  const updateUser = useCallback((updatedFields) => {
    const updated = { ...user, ...updatedFields };
    setUser(updated);
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updated));
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user, accessToken, refreshToken,
      isAuthenticated, isAdmin,
      loading, error, setError,
      signup, verifyOtp, login, logout,
      refreshAccessToken, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider.');
  return ctx;
}
