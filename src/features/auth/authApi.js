import { apiRequest } from '../../services/apiClient'

export const authApi = {
  register: ({ name, email, phone, password, language = 'bn' }) =>
    apiRequest('/auth/register', {
      method: 'POST',
      auth: false,
      body: { name, email, phone, password, language },
    }),

  login: ({ identifier, password }) =>
    apiRequest('/auth/login', {
      method: 'POST',
      auth: false,
      body: { identifier, password },
    }),

  refresh: ({ refreshToken }) =>
    apiRequest('/auth/refresh', {
      method: 'POST',
      auth: false,
      body: { refreshToken },
    }),

  forgotPassword: ({ email }) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: { email },
    }),

  verifyEmail: (token) =>
    apiRequest(`/auth/verify-email?token=${encodeURIComponent(token)}`, {
      method: 'GET',
      auth: false,
    }),

  /** Signed-in user: email a fresh verification link. */
  resendVerification: () =>
    apiRequest('/auth/resend-verification', { method: 'POST' }),

  resetPassword: ({ token, newPassword }) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: { token, newPassword },
    }),
}
