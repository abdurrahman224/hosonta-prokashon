import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  addressesUpdated,
  authorApplicationUpdated,
  fetchUserDashboardData,
  magazinesUpdated,
  orderIssueUpdated,
  selectUserDashboard,
} from './userSlice'

export function useUser() {
  const dispatch = useDispatch()
  const userState = useSelector(selectUserDashboard)

  const refreshUserData = useCallback(
    () => dispatch(fetchUserDashboardData()),
    [dispatch],
  )

  const setAddresses = useCallback(
    (addresses) => dispatch(addressesUpdated(addresses)),
    [dispatch],
  )

  const setOrderIssue = useCallback(
    (issue) => dispatch(orderIssueUpdated(issue)),
    [dispatch],
  )

  const setAuthorApplication = useCallback(
    (application) => dispatch(authorApplicationUpdated(application)),
    [dispatch],
  )

  const setMagazines = useCallback(
    (magazines) => dispatch(magazinesUpdated(magazines)),
    [dispatch],
  )

  return useMemo(
    () => ({
      ...userState,
      refreshUserData,
      setAddresses,
      setOrderIssue,
      setAuthorApplication,
      setMagazines,
    }),
    [
      refreshUserData,
      setAddresses,
      setAuthorApplication,
      setMagazines,
      setOrderIssue,
      userState,
    ],
  )
}

export default useUser
