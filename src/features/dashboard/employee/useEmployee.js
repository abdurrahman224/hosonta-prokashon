import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectCurrentUser } from '../../auth/authSlice'
import {
  activityLogged,
  employeeCheckedIn,
  employeeCheckedOut,
  employeeProfileSaved,
  fetchEmployeeDashboardData,
  manualAttendanceSaved,
  selectEmployeeDashboard,
  websiteVisitRecorded,
} from './employeeSlice'

export function useEmployee() {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const employeeUserId = currentUser?.id
  const employeeState = useSelector(selectEmployeeDashboard)

  const refreshEmployeeData = useCallback(
    () => dispatch(fetchEmployeeDashboardData()),
    [dispatch],
  )

  const saveProfile = useCallback(
    (updates, employeeId = employeeUserId) =>
      dispatch(employeeProfileSaved({ employeeId, updates })),
    [dispatch, employeeUserId],
  )

  const checkIn = useCallback(
    (note = '', employeeId = employeeUserId) =>
      dispatch(employeeCheckedIn({ employeeId, note })),
    [dispatch, employeeUserId],
  )

  const checkOut = useCallback(
    (note = '', employeeId = employeeUserId) =>
      dispatch(employeeCheckedOut({ employeeId, note })),
    [dispatch, employeeUserId],
  )

  const markWebsiteVisit = useCallback(
    (source = 'Website Portal', employeeId = employeeUserId) =>
      dispatch(websiteVisitRecorded({ employeeId, source })),
    [dispatch, employeeUserId],
  )

  const saveManualAttendance = useCallback(
    (employeeId, record) => dispatch(manualAttendanceSaved({ employeeId, record })),
    [dispatch],
  )

  const logActivity = useCallback(
    (entry, employeeId = employeeUserId) => dispatch(activityLogged({ employeeId, entry })),
    [dispatch, employeeUserId],
  )

  const myProfile = useMemo(
    () => (employeeUserId ? employeeState.profiles[employeeUserId] || null : null),
    [employeeState.profiles, employeeUserId],
  )

  const myAttendance = useMemo(
    () =>
      employeeUserId
        ? employeeState.attendance.filter((item) => item.employeeId === employeeUserId)
        : [],
    [employeeState.attendance, employeeUserId],
  )

  const myActivities = useMemo(
    () =>
      employeeUserId
        ? employeeState.activities.filter((item) => item.employeeId === employeeUserId)
        : [],
    [employeeState.activities, employeeUserId],
  )

  return useMemo(
    () => ({
      ...employeeState,
      myProfile,
      myAttendance,
      myActivities,
      refreshEmployeeData,
      saveProfile,
      checkIn,
      checkOut,
      markWebsiteVisit,
      saveManualAttendance,
      logActivity,
    }),
    [
      checkIn,
      checkOut,
      employeeState,
      logActivity,
      markWebsiteVisit,
      myActivities,
      myAttendance,
      myProfile,
      refreshEmployeeData,
      saveManualAttendance,
      saveProfile,
    ],
  )
}

export default useEmployee
