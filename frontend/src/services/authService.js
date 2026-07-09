import api from './api';
import axios from 'axios';

const authService = {
  signup: (data) =>
    api.post('/auth/signup/', data).then((r) => r.data),

  verifyOtp: (email, otp_code, purpose = 'signup') =>
    api.post('/auth/verify-otp/', { email, otp_code, purpose }).then((r) => r.data),

  login: (email, password) =>
    axios.post('/api/auth/login/', { email, password }).then((r) => r.data),

  logout: (refresh_token) =>
    api.post('/auth/logout/', { refresh_token }).then((r) => r.data),

  refreshToken: (refresh_token) =>
    axios.post('/api/auth/refresh/', { refresh_token }).then((r) => r.data),

  resendOtp: (email, purpose = 'signup') =>
    api.post('/auth/resend-otp/', { email, purpose }).then((r) => r.data),

  getProfile: () =>
    api.get('/auth/profile/').then((r) => r.data),

  updateProfile: (data) =>
    api.put('/auth/profile/', data).then((r) => r.data),
};

export default authService;
