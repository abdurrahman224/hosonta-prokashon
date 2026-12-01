import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectCurrentUser } from '../../auth/authSlice'
import {
  addressesSaved,
  authorApplicationSubmitted,
  fetchUserDashboardData,
  magazineSubmitted,
  orderIssueSubmitted,
  selectUserDashboard,
} from './userSlice'

export function useUser() {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const userState = useSelector(selectUserDashboard)

  const refreshUserData = useCallback(
    (userId = currentUser?.id) => dispatch(fetchUserDashboardData(userId)),
    [currentUser?.id, dispatch],
  )

  const saveAddresses = useCallback(
    (addresses, userId = currentUser?.id) => {
      if (!userId) return
      dispatch(addressesSaved({ userId, addresses }))
    },
    [currentUser?.id, dispatch],
  )

  const submitOrderIssue = useCallback(
    (orderId, issue, userId = currentUser?.id) => {
      if (!userId) return
      dispatch(orderIssueSubmitted({ userId, orderId, issue }))
    },
    [currentUser?.id, dispatch],
  )

  const submitAuthorApplication = useCallback(
    (application, userId = currentUser?.id) => {
      if (!userId) return
      dispatch(authorApplicationSubmitted({ userId, application }))
    },
    [currentUser?.id, dispatch],
  )

  const submitMagazine = useCallback(
    (magazine) => dispatch(magazineSubmitted(magazine)),
    [dispatch],
  )

  return useMemo(
    () => ({
      ...userState,
      refreshUserData,
      saveAddresses,
      submitOrderIssue,
      submitAuthorApplication,
      submitMagazine,
    }),
    [
      refreshUserData,
      saveAddresses,
      submitAuthorApplication,
      submitMagazine,
      submitOrderIssue,
      userState,
    ],
  )
}

export default useUser
