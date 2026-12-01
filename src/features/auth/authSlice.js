import { createSlice } from '@reduxjs/toolkit'
import usersSeed from '../../data/users'

const USERS_KEY = 'hosonta_auth_users'
const SESSION_KEY = 'hosonta_auth_session'

function getStoredUsers() {
  try {
    const storedUsers = localStorage.getItem(USERS_KEY)
    if (!storedUsers) return usersSeed
    const stored = JSON.parse(storedUsers)
    const existingIds = new Set(stored.map((user) => user.id))
    return [...stored, ...usersSeed.filter((user) => !existingIds.has(user.id))]
  } catch {
    return usersSeed
  }
}

export function getStoredSession() {
  try {
    const session = localStorage.getItem(SESSION_KEY)
    return session ? JSON.parse(session) : null
  } catch {
    return null
  }
}

export function createSessionUser(user) {
  const sessionUser = { ...user }
  delete sessionUser.password
  return sessionUser
}

function saveUsersToStorage(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

const initialState = {
  users: getStoredUsers(),
  currentUser: getStoredSession(),
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginSuccess(state, action) {
      state.currentUser = action.payload
      localStorage.setItem(SESSION_KEY, JSON.stringify(action.payload))
    },
    logoutSuccess(state) {
      state.currentUser = null
      localStorage.removeItem(SESSION_KEY)
    },
    userRegistered(state, action) {
      state.users.push(action.payload)
      saveUsersToStorage(state.users)
    },
    usersUpdated(state, action) {
      state.users = action.payload
      saveUsersToStorage(state.users)
    },
    profileUpdated(state, action) {
      const { nextUsers, sessionUser } = action.payload
      state.users = nextUsers
      state.currentUser = sessionUser
      saveUsersToStorage(nextUsers)
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser))
    },
  },
})

export const {
  loginSuccess,
  logoutSuccess,
  userRegistered,
  usersUpdated,
  profileUpdated,
} = authSlice.actions

export const selectUsers = (state) => state.auth.users
export const selectCurrentUser = (state) => state.auth.currentUser
export const selectIsAuthenticated = (state) => Boolean(state.auth.currentUser)

export default authSlice.reducer
