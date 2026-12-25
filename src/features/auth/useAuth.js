import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { hasPermission, PERMISSIONS } from '../../utils/roles'
import {
  clearAuthError,
  createSessionUser,
  forgotPasswordThunk,
  loginUserThunk,
  logoutSuccess,
  profileUpdated,
  registerUserThunk,
  resetPasswordThunk,
  selectAuthError,
  selectAuthStatus,
  selectCurrentUser,
  selectIsAuthenticated,
  selectUsers,
  sessionUserSynced,
  usersUpdated,
  verifyEmailThunk,
} from './authSlice'

export function useAuth() {
  const dispatch = useDispatch()
  const users = useSelector(selectUsers)
  const currentUser = useSelector(selectCurrentUser)
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const authStatus = useSelector(selectAuthStatus)
  const authError = useSelector(selectAuthError)

  const login = useCallback(
    async (identifier, password) => {
      try {
        const result = await dispatch(loginUserThunk({ identifier, password })).unwrap()
        return { success: true, user: result.user, message: result.message }
      } catch (message) {
        return { success: false, message: String(message || 'লগইন ব্যর্থ হয়েছে।') }
      }
    },
    [dispatch],
  )

  const logout = useCallback(() => {
    dispatch(logoutSuccess())
  }, [dispatch])

  const register = useCallback(
    async ({ name, email, phone, password, language = 'bn' }) => {
      try {
        const result = await dispatch(
          registerUserThunk({ name, email, phone, password, language }),
        ).unwrap()
        return { success: true, user: result.user, message: result.message }
      } catch (message) {
        return { success: false, message: String(message || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।') }
      }
    },
    [dispatch],
  )

  const forgotPassword = useCallback(
    async (email) => {
      try {
        const result = await dispatch(forgotPasswordThunk({ email })).unwrap()
        return { success: true, message: result.message }
      } catch (message) {
        return { success: false, message: String(message || 'অনুরোধ ব্যর্থ হয়েছে।') }
      }
    },
    [dispatch],
  )

  const verifyEmail = useCallback(
    async (token) => {
      try {
        const result = await dispatch(verifyEmailThunk(token)).unwrap()
        // The link may be opened while signed in: reflect it right away.
        if (currentUser) {
          dispatch(
            sessionUserSynced({
              ...currentUser,
              role: currentUser.rawRole || currentUser.role,
              emailVerified: true,
            }),
          )
        }
        return { success: true, data: result.data, message: result.message }
      } catch (message) {
        return { success: false, message: String(message || 'ভেরিফিকেশন ব্যর্থ হয়েছে।') }
      }
    },
    [currentUser, dispatch],
  )

  const resetPassword = useCallback(
    async ({ token, newPassword }) => {
      try {
        const result = await dispatch(resetPasswordThunk({ token, newPassword })).unwrap()
        return { success: true, message: result.message }
      } catch (message) {
        return { success: false, message: String(message || 'পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।') }
      }
    },
    [dispatch],
  )

  const resetError = useCallback(() => {
    dispatch(clearAuthError())
  }, [dispatch])

  const updateUserRole = useCallback(
    (userId, role) => {
      if (!currentUser || !hasPermission(currentUser.role, PERMISSIONS.MANAGE_ROLES)) {
        return { success: false, message: 'Permission denied.' }
      }
      const nextUsers = users.map((user) =>
        user.id === userId ? { ...user, role, status: user.status || 'active' } : user,
      )
      dispatch(usersUpdated(nextUsers))
      return { success: true }
    },
    [currentUser, dispatch, users],
  )

  const updateUserStatus = useCallback(
    (userId, status) => {
      if (!currentUser || !hasPermission(currentUser.role, PERMISSIONS.MANAGE_USERS)) {
        return { success: false, message: 'Permission denied.' }
      }
      const nextUsers = users.map((user) => (user.id === userId ? { ...user, status } : user))
      dispatch(usersUpdated(nextUsers))
      return { success: true }
    },
    [currentUser, dispatch, users],
  )

  const createEmployeeUser = useCallback(
    ({ name, email, password, phone = '' }) => {
      if (!currentUser || !hasPermission(currentUser.role, PERMISSIONS.MANAGE_USERS)) {
        return { success: false, message: 'Permission denied.' }
      }
      const normalizedEmail = String(email || '').trim().toLowerCase()
      if (!name?.trim() || !normalizedEmail || !password) {
        return { success: false, message: 'Name, email, and password are required.' }
      }
      if (users.some((u) => String(u.email || '').toLowerCase() === normalizedEmail)) {
        return { success: false, message: 'An account with this email already exists.' }
      }
      const newEmployee = {
        id: `user-employee-${Date.now()}`,
        name: name.trim(),
        email: normalizedEmail,
        password,
        phone: phone.trim(),
        role: 'employee',
        status: 'active',
        avatar: `https://i.pravatar.cc/100?u=${encodeURIComponent(normalizedEmail)}`,
      }
      dispatch(usersUpdated([...users, newEmployee]))
      return { success: true, user: createSessionUser(newEmployee) }
    },
    [currentUser, dispatch, users],
  )

  const approveAuthorApplication = useCallback(
    (userId, role = 'author') => {
      if (!currentUser || !hasPermission(currentUser.role, PERMISSIONS.AUTHOR_APPLICATIONS_REVIEW)) {
        return { success: false, message: 'এই কাজের অনুমতি নেই।' }
      }
      const nextUsers = users.map((user) =>
        user.id === userId ? { ...user, role, status: 'active' } : user,
      )
      dispatch(usersUpdated(nextUsers))
      return { success: true }
    },
    [currentUser, dispatch, users],
  )

  const updateProfile = useCallback(
    (updates) => {
      if (!currentUser) return { success: false, message: 'লগইন করা নেই।' }
      const nextUsers = users.map((user) =>
        user.id === currentUser.id ? { ...user, ...updates } : user,
      )
      const nextUser = nextUsers.find((user) => user.id === currentUser.id)
      const sessionUser = nextUser ? createSessionUser(nextUser) : createSessionUser({ ...currentUser, ...updates })
      dispatch(profileUpdated({ nextUsers, sessionUser }))
      return { success: true, user: sessionUser }
    },
    [currentUser, dispatch, users],
  )

  const changePassword = useCallback(
    (currentPassword, newPassword) => {
      if (!currentUser) return { success: false, message: 'লগইন করা নেই।' }
      const user = users.find((item) => item.id === currentUser.id)
      if (!user || user.password !== currentPassword) {
        return { success: false, message: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' }
      }
      const nextUsers = users.map((item) =>
        item.id === currentUser.id ? { ...item, password: newPassword } : item,
      )
      dispatch(usersUpdated(nextUsers))
      return { success: true }
    },
    [currentUser, dispatch, users],
  )

  const syncCurrentUser = useCallback(
    (user) => {
      if (user) dispatch(sessionUserSynced(user))
    },
    [dispatch],
  )

  const hasRole = useCallback(
    (...roles) => Boolean(currentUser && roles.includes(currentUser.role)),
    [currentUser],
  )

  const can = useCallback(
    (permission) => Boolean(currentUser && hasPermission(currentUser.role, permission)),
    [currentUser],
  )

  return useMemo(
    () => ({
      currentUser,
      isAuthenticated,
      authStatus,
      authError,
      login,
      logout,
      register,
      forgotPassword,
      verifyEmail,
      resetPassword,
      resetError,
      updateProfile,
      syncCurrentUser,
      changePassword,
      users,
      updateUserRole,
      updateUserStatus,
      createEmployeeUser,
      approveAuthorApplication,
      hasRole,
      can,
    }),
    [
      approveAuthorApplication,
      authError,
      authStatus,
      can,
      changePassword,
      createEmployeeUser,
      currentUser,
      forgotPassword,
      hasRole,
      isAuthenticated,
      login,
      logout,
      register,
      resetError,
      resetPassword,
      syncCurrentUser,
      updateProfile,
      updateUserRole,
      updateUserStatus,
      users,
      verifyEmail,
    ],
  )
}

export default useAuth
