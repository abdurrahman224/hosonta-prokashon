const REMOTE_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'https://book-backend-sable.vercel.app/api/v1'

function resolveApiBaseUrl() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1') {
      return '/api/v1'
    }
  }
  return REMOTE_API_BASE_URL
}

export const API_BASE_URL = resolveApiBaseUrl()

export const ACCESS_TOKEN_KEY = 'hosonta_access_token'
export const REFRESH_TOKEN_KEY = 'hosonta_refresh_token'

const SESSION_EXPIRED_MESSAGE =
  'আপনার সেশনটি বৈধ নয় বা মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।'
let sessionExpiryNotified = false

export function getAccessToken() {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function saveAuthTokens({ accessToken, refreshToken }) {
  sessionExpiryNotified = false
  try {
    if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
  } catch {
    // ignore storage failures
  }
}

export function clearAuthTokens() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  } catch {
    // ignore storage failures
  }
}

function notifySessionExpired() {
  if (sessionExpiryNotified) return
  sessionExpiryNotified = true
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('auth:unauthorized'))
  }
}

function extractErrorMessage(payload, status, authRequired) {
  if (status === 401 && authRequired) {
    return SESSION_EXPIRED_MESSAGE
  }
  if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.message) && payload.message.length > 0) {
      return [...new Set(payload.message.map(String))].join(' • ')
    }
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message
    }
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error
    }
  }
  if (status === 401) return 'ইমেইল/ফোন নম্বর বা পাসওয়ার্ড সঠিক নয়, অথবা ইমেইল ভেরিফাই করা হয়নি।'
  if (status === 409) return 'এই ইমেইল অথবা ফোন নম্বর দিয়ে ইতিমধ্যে অ্যাকাউন্ট রয়েছে।'
  if (status >= 500) return 'সার্ভারে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
  return `Request failed (${status})`
}

export async function apiRequest(endpoint, options = {}) {
  const { headers = {}, body, auth = true, ...rest } = options
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const token = auth ? getAccessToken() : ''

  if (auth && !token) {
    notifySessionExpired()
    throw new Error(SESSION_EXPIRED_MESSAGE)
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: {
      ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body && !isFormData && typeof body !== 'string' ? JSON.stringify(body) : body,
  })

  if (response.status === 204) return null

  const payload = await response.json().catch(() => null)

  if (!response.ok || (payload && payload.success === false)) {
    if (auth && response.status === 401) notifySessionExpired()
    throw new Error(extractErrorMessage(payload, response.status, auth))
  }

  return payload
}
