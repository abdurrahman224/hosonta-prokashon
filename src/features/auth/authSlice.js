import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import {
  clearAuthTokens,
  getAccessToken,
  saveAuthTokens,
} from '../../services/apiClient'
import { authApi } from './authApi'

const USERS_KEY = 'hosonta_auth_users'
const SESSION_KEY = 'hosonta_auth_session'

try {
  localStorage.removeItem(USERS_KEY)
} catch (error) {
  console.warn('Unable to remove legacy auth users from local storage.', error)
}

function buildDefaultAvatar(name = 'User') {
  const initial = String(name || 'U').trim().charAt(0).toUpperCase() || 'U'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="#1f2937"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#f5b400" font-family="sans-serif" font-size="40" font-weight="700">${initial}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export function normalizeAuthUser(user) {
  if (!user) return null
  const upperRole = String(user.role || 'USER').toUpperCase()
  const normalizedRole =
    upperRole === 'SUPER_ADMIN'
      ? 'admin'
      : upperRole === 'WORKER'
        ? 'employee'
        : upperRole.toLowerCase()
  const resolvedAvatar = user.avatar || user.avatarUrl || buildDefaultAvatar(user.name)
  return {
    ...user,
    rawRole: upperRole,
    role: normalizedRole,
    avatar: resolvedAvatar,
    avatarUrl: user.avatarUrl ?? null,
    language: user.language || 'bn',
    // undefined = not known yet (older session); the banner refreshes it.
    emailVerified:
      typeof user.emailVerified === 'boolean'
        ? user.emailVerified
        : user.emailVerifiedAt !== undefined
          ? Boolean(user.emailVerifiedAt)
          : undefined,
    // Off for everyone unless the server's EMAIL_VERIFICATION_ROLES says so.
    emailVerificationRequired: user.emailVerificationRequired === true,
  }
}

export function getStoredSession() {
  try {
    const session = localStorage.getItem(SESSION_KEY)
    if (!session) return null
    return normalizeAuthUser(JSON.parse(session))
  } catch {
    return null
  }
}

export function createSessionUser(user) {
  const sessionUser = { ...user }
  delete sessionUser.password
  return normalizeAuthUser(sessionUser)
}

export const registerUserThunk = createAsyncThunk(
  'auth/register',
  async ({ name, email, phone, password, language = 'bn' }, { rejectWithValue }) => {
    try {
      const response = await authApi.register({
        name: String(name || '').trim(),
        email,
        phone,
        password,
        language,
      })
      const payload = response?.data || {}
      const sessionUser = normalizeAuthUser(payload.user)
      const accessToken = payload.accessToken || ''
      const refreshToken = payload.refreshToken || ''
      if (!sessionUser || !accessToken || !refreshToken) {
        return rejectWithValue('সার্ভার থেকে সঠিক রেজিস্ট্রেশন তথ্য পাওয়া যায়নি।')
      }

      saveAuthTokens({ accessToken, refreshToken })
      return {
        user: sessionUser,
        accessToken,
        refreshToken,
        message: response?.message || 'রেজিস্ট্রেশন সম্পন্ন হয়েছে।',
      }
    } catch (error) {
      return rejectWithValue(error.message || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।')
    }
  },
)

export const loginUserThunk = createAsyncThunk(
  'auth/login',
  async ({ identifier, password }, { rejectWithValue }) => {
    try {
      const response = await authApi.login({
        identifier: identifier.trim(),
        password,
      })
      const payload = response?.data || {}
      const accessToken = payload.accessToken || ''
      const refreshToken = payload.refreshToken || ''
      const sessionUser = normalizeAuthUser(payload.user)

      if (!sessionUser || !accessToken) {
        return rejectWithValue('সার্ভার থেকে সঠিক লগইন তথ্য পাওয়া যায়নি।')
      }

      // Employee logins are recorded server-side (User.lastLoginAt).
      saveAuthTokens({ accessToken, refreshToken })

      return {
        user: sessionUser,
        accessToken,
        refreshToken,
        message: response?.message || 'সফলভাবে লগইন হয়েছে।',
      }
    } catch (error) {
      return rejectWithValue(error.message || 'লগইন ব্যর্থ হয়েছে।')
    }
  },
)

export const forgotPasswordThunk = createAsyncThunk(
  'auth/forgotPassword',
  async ({ email }, { rejectWithValue }) => {
    try {
      const response = await authApi.forgotPassword({ email: email.trim().toLowerCase() })
      return {
        message: response?.message || 'পাসওয়ার্ড রিসেট নির্দেশনা ইমেইলে পাঠানো হয়েছে।',
      }
    } catch (error) {
      return rejectWithValue(error.message || 'অনুরোধ সম্পন্ন করা যায়নি।')
    }
  },
)

export const verifyEmailThunk = createAsyncThunk(
  'auth/verifyEmail',
  async (token, { rejectWithValue }) => {
    try {
      const response = await authApi.verifyEmail(String(token || '').trim())
      return {
        data: response?.data ?? null,
        message: response?.message || 'ইমেইল সফলভাবে ভেরিফাই হয়েছে।',
      }
    } catch (error) {
      return rejectWithValue(error.message || 'ইমেইল ভেরিফিকেশন ব্যর্থ হয়েছে।')
    }
  },
)

export const resetPasswordThunk = createAsyncThunk(
  'auth/resetPassword',
  async ({ token, newPassword }, { rejectWithValue }) => {
    try {
      const response = await authApi.resetPassword({
        token: String(token || '').trim(),
        newPassword,
      })
      return {
        message: response?.message || 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।',
      }
    } catch (error) {
      return rejectWithValue(error.message || 'পাসওয়ার্ড রিসেট করা যায়নি।')
    }
  },
)

const initialState = {
  users: [],
  currentUser: getStoredSession(),
  accessToken: getAccessToken(),
  status: 'idle',
  error: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginSuccess(state, action) {
      const normalized = normalizeAuthUser(action.payload)
      state.currentUser = normalized
      localStorage.setItem(SESSION_KEY, JSON.stringify(normalized))
    },
    logoutSuccess(state) {
      state.currentUser = null
      state.accessToken = ''
      state.status = 'idle'
      state.error = null
      localStorage.removeItem(SESSION_KEY)
      clearAuthTokens()
    },
    usersUpdated(state, action) {
      state.users = action.payload
    },
    profileUpdated(state, action) {
      const { nextUsers, sessionUser } = action.payload
      const normalized = normalizeAuthUser(sessionUser)
      state.users = nextUsers
      state.currentUser = normalized
      localStorage.setItem(SESSION_KEY, JSON.stringify(normalized))
    },
    sessionUserSynced(state, action) {
      const normalized = normalizeAuthUser(action.payload)
      if (!normalized) return
      state.currentUser = normalized
      localStorage.setItem(SESSION_KEY, JSON.stringify(normalized))
    },
    clearAuthError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUserThunk.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(loginUserThunk.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.currentUser = action.payload.user
        state.accessToken = action.payload.accessToken
        localStorage.setItem(SESSION_KEY, JSON.stringify(action.payload.user))
      })
      .addCase(loginUserThunk.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error.message
      })
      .addCase(registerUserThunk.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(registerUserThunk.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.currentUser = action.payload.user
        state.accessToken = action.payload.accessToken
        localStorage.setItem(SESSION_KEY, JSON.stringify(action.payload.user))
        if (action.payload.user) {
          const exists = state.users.some((u) => u.id === action.payload.user.id)
          if (!exists) {
            state.users.push(action.payload.user)
          }
        }
      })
      .addCase(registerUserThunk.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error.message
      })
      .addCase(forgotPasswordThunk.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(forgotPasswordThunk.fulfilled, (state) => {
        state.status = 'succeeded'
      })
      .addCase(forgotPasswordThunk.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error.message
      })
      .addCase(verifyEmailThunk.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(verifyEmailThunk.fulfilled, (state) => {
        state.status = 'succeeded'
      })
      .addCase(verifyEmailThunk.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error.message
      })
      .addCase(resetPasswordThunk.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(resetPasswordThunk.fulfilled, (state) => {
        state.status = 'succeeded'
      })
      .addCase(resetPasswordThunk.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error.message
      })
  },
})

export const {
  loginSuccess,
  logoutSuccess,
  usersUpdated,
  profileUpdated,
  sessionUserSynced,
  clearAuthError,
} = authSlice.actions

export const selectUsers = (state) => state.auth.users
export const selectCurrentUser = (state) => state.auth.currentUser
export const selectIsAuthenticated = (state) => Boolean(state.auth.currentUser)
export const selectAuthStatus = (state) => state.auth.status
export const selectAuthError = (state) => state.auth.error

export default authSlice.reducer
