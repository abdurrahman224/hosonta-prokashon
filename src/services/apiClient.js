const REMOTE_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'https://api.hosontoprokashon.tech/api/v1';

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
let refreshRequest = null

export function getAccessToken() {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY) || ''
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

async function refreshAccessToken() {
  if (refreshRequest) return refreshRequest

  refreshRequest = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) return ''

    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
    const payload = response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok || payload?.success === false) return ''

    const tokenData = payload?.data || payload
    const accessToken = tokenData?.accessToken || ''
    if (!accessToken) return ''

    saveAuthTokens({
      accessToken,
      refreshToken: tokenData?.refreshToken || refreshToken,
    })
    return accessToken
  })().finally(() => {
    refreshRequest = null
  })

  return refreshRequest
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

function extractErrorMessage(payload, status, authRequired, endpoint) {
  if (status === 401 && authRequired) {
    return SESSION_EXPIRED_MESSAGE
  }
  if (status === 409 && endpoint === '/author-applications') {
    return 'Application already submitted.'
  }
  if (status === 409 && endpoint === '/auth/register') {
    return 'এই ইমেইল অথবা ফোন নম্বর দিয়ে ইতিমধ্যে অ্যাকাউন্ট রয়েছে।'
  }
  if (payload && typeof payload === 'object') {
    const nestedMessage = payload.data?.message
    if (typeof nestedMessage === 'string' && nestedMessage.trim()) {
      return nestedMessage
    }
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
  if (status === 401) return 'ইমেইল/ফোন নম্বর বা পাসওয়ার্ড সঠিক নয়।'
  if (status === 403) return 'এই কাজটি করার অনুমতি আপনার নেই।'
  if (status === 404) return 'অনুরোধ করা তথ্যটি পাওয়া যায়নি বা আর উপলব্ধ নেই।'
  if (status === 400 && endpoint === '/auth/register') {
    return 'নাম, ইমেইল বা সঠিক বাংলাদেশি ফোন নম্বর, এবং অক্ষর ও সংখ্যা-সহ অন্তত ৮ অক্ষরের পাসওয়ার্ড দিন।'
  }
  if (status >= 500) return 'সার্ভারে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
  return `Request failed (${status})`
}

export async function apiRequest(endpoint, options = {}) {
  const { headers = {}, body, auth = true, ...rest } = options
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const requestBody =
    body && !isFormData && typeof body !== 'string' ? JSON.stringify(body) : body
  const send = async token =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      ...rest,
      headers: {
        ...(body !== undefined && !isFormData
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: requestBody,
    })

  let token = auth ? getAccessToken() : ''
  if (auth && !token) token = await refreshAccessToken()
  if (auth && !token) {
    clearAuthTokens()
    notifySessionExpired()
    throw new Error(SESSION_EXPIRED_MESSAGE)
  }

  let response = await send(token)
  if (
    auth &&
    response.status === 401 &&
    endpoint !== '/auth/refresh'
  ) {
    token = await refreshAccessToken()
    if (token) response = await send(token)
  }

  if (response.status === 204) return null

  const payload = await response.json().catch(() => null)

  if (!response.ok || (payload && payload.success === false)) {
    if (auth && response.status === 401) {
      clearAuthTokens()
      notifySessionExpired()
    }
    const error = new Error(
      extractErrorMessage(payload, response.status, auth, endpoint),
    )
    error.status = response.status
    throw error
  }

  return payload
}

export async function downloadApiFile(endpoint) {
  let token = getAccessToken()
  if (!token) token = await refreshAccessToken()
  if (!token) {
    clearAuthTokens()
    notifySessionExpired()
    throw new Error(SESSION_EXPIRED_MESSAGE)
  }

  const send = accessToken =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  let response = await send(token)
  if (response.status === 401) {
    token = await refreshAccessToken()
    if (token) response = await send(token)
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    if (response.status === 401) {
      clearAuthTokens()
      notifySessionExpired()
    }
    throw new Error(extractErrorMessage(payload, response.status, true))
  }
  return response.blob()
}
