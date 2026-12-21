import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  dashboardLanguageUpdated,
  expenseEntryCreated,
  expenseEntryDeleted,
  expenseEntryUpdated,
  expenseProfileCreated,
  expenseProfileDeleted,
  expenseVendorCreated,
  fetchCommonDashboardData,
  selectCommonDashboard,
} from './commonSlice'

export function useCommon() {
  const dispatch = useDispatch()
  const commonState = useSelector(selectCommonDashboard)

  const setLanguage = useCallback(
    (nextLanguage) => dispatch(dashboardLanguageUpdated(nextLanguage)),
    [dispatch],
  )

  const refreshExpenses = useCallback(
    () => dispatch(fetchCommonDashboardData()),
    [dispatch],
  )

  const createExpenseProfile = useCallback(
    (payload) => dispatch(expenseProfileCreated(payload)),
    [dispatch],
  )

  const removeExpenseProfile = useCallback(
    (profileId) => dispatch(expenseProfileDeleted(profileId)),
    [dispatch],
  )

  const createExpenseVendor = useCallback(
    (payload) => dispatch(expenseVendorCreated(payload)),
    [dispatch],
  )

  const createExpenseEntry = useCallback(
    (payload) => dispatch(expenseEntryCreated(payload)),
    [dispatch],
  )

  const editExpenseEntry = useCallback(
    (entryId, patch) => dispatch(expenseEntryUpdated({ entryId, patch })),
    [dispatch],
  )

  const removeExpenseEntry = useCallback(
    (entryId) => dispatch(expenseEntryDeleted(entryId)),
    [dispatch],
  )

  return useMemo(
    () => ({
      ...commonState,
      setLanguage,
      refreshExpenses,
      createExpenseProfile,
      removeExpenseProfile,
      createExpenseVendor,
      createExpenseEntry,
      editExpenseEntry,
      removeExpenseEntry,
    }),
    [
      commonState,
      createExpenseEntry,
      createExpenseProfile,
      createExpenseVendor,
      editExpenseEntry,
      refreshExpenses,
      removeExpenseEntry,
      removeExpenseProfile,
      setLanguage,
    ],
  )
}

export default useCommon
