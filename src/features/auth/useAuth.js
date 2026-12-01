import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { hasPermission, PERMISSIONS } from '../../utils/roles'
import { recordEmployeeWebsiteVisit } from '../../utils/employeeStorage'
import {
  createSessionUser,
  loginSuccess,
  logoutSuccess,
  profileUpdated,
  selectCurrentUser,
  selectIsAuthenticated,
  selectUsers,
  userRegistered,
  usersUpdated,
} from './authSlice'

export function useAuth() {
  const dispatch = useDispatch()
  const users = useSelector(selectUsers)
  const currentUser = useSelector(selectCurrentUser)
  const isAuthenticated = useSelector(selectIsAuthenticated)

  const login = useCallback(
    (email, password) => {
      const user = users.find(
        (item) => item.email.toLowerCase() === email.trim().toLowerCase(),
      )

      if (!user || user.password !== password) {
        return { success: false, message: 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' }
      }
      if (user.status === 'pending') {
        return {
          success: false,
          message: 'আপনার অ্যাকাউন্ট অনুমোদনের অপেক্ষায় আছে।',
        }
      }
      if (user.status === 'suspended') {
        return {
          success: false,
          message: 'আপনার অ্যাকাউন্ট সাময়িকভাবে স্থগিত করা হয়েছে।',
        }
      }

      const sessionUser = createSessionUser(user)
      dispatch(loginSuccess(sessionUser))
      if (sessionUser.role === 'employee') {
        recordEmployeeWebsiteVisit(sessionUser.id, 'Website Login')
      }
      return { success: true, user: sessionUser }
    },
    [dispatch, users],
  )

  const logout = useCallback(() => {
    dispatch(logoutSuccess())
  }, [dispatch])

  const register = useCallback(
    ({ name, email, password, wantsToBeAuthor = false }) => {
      const normalizedEmail = email.trim().toLowerCase()
      if (users.some((user) => user.email.toLowerCase() === normalizedEmail)) {
        return { success: false, message: 'এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে।' }
      }

      const newUser = {
        id: `user-${Date.now()}`,
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: wantsToBeAuthor ? 'author' : 'user',
        status: wantsToBeAuthor ? 'pending' : 'active',
        avatar: `https://i.pravatar.cc/100?u=${encodeURIComponent(normalizedEmail)}`,
      }

      dispatch(userRegistered(newUser))

      if (wantsToBeAuthor) {
        const applicationKey = 'hosonta_author_applications'
        const existingApplications = JSON.parse(localStorage.getItem(applicationKey) || '[]')
        localStorage.setItem(
          applicationKey,
          JSON.stringify([
            ...existingApplications,
            {
              id: `author-application-${Date.now()}`,
              userId: newUser.id,
              name: newUser.name,
              identity: 'রেজিস্ট্রেশনের সময় লেখক হওয়ার আবেদন',
              sample: '',
              motivation: '',
              status: 'pending',
              feedback: '',
              submittedAt: new Date().toISOString(),
            },
          ]),
        )
      }
      return { success: true, user: createSessionUser(newUser) }
    },
    [dispatch, users],
  )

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
      if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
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
      const sessionUser = createSessionUser(nextUser)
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
      login,
      logout,
      register,
      updateProfile,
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
      can,
      changePassword,
      createEmployeeUser,
      currentUser,
      hasRole,
      isAuthenticated,
      login,
      logout,
      register,
      updateProfile,
      updateUserRole,
      updateUserStatus,
      users,
    ],
  )
}

export default useAuth
