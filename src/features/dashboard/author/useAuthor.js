import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectCurrentUser } from '../../auth/authSlice'
import {
  fetchAuthorDashboardData,
  manuscriptSubmitted,
  manuscriptsUpdated,
  paymentRequestCancelled,
  paymentRequested,
  selectAuthorDashboard,
} from './authorSlice'

export function useAuthor() {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const userId = currentUser?.id
  const authorState = useSelector(selectAuthorDashboard)

  const refreshAuthorData = useCallback(
    (targetUserId = userId) => dispatch(fetchAuthorDashboardData(targetUserId)),
    [dispatch, userId],
  )

  const submitManuscript = useCallback(
    (manuscript) => dispatch(manuscriptSubmitted(manuscript)),
    [dispatch],
  )

  const updateManuscripts = useCallback(
    (nextManuscripts) => dispatch(manuscriptsUpdated(nextManuscripts)),
    [dispatch],
  )

  const requestPayment = useCallback(
    (payload) => dispatch(paymentRequested(payload)),
    [dispatch],
  )

  const cancelPayment = useCallback(
    (requestId) => dispatch(paymentRequestCancelled(requestId)),
    [dispatch],
  )

  const myManuscripts = useMemo(
    () =>
      userId
        ? authorState.manuscripts.filter((m) => String(m.authorId) === String(userId))
        : authorState.manuscripts,
    [authorState.manuscripts, userId],
  )

  const myPaymentRequests = useMemo(
    () =>
      userId
        ? authorState.paymentRequests.filter((r) => String(r.userId) === String(userId))
        : authorState.paymentRequests,
    [authorState.paymentRequests, userId],
  )

  return useMemo(
    () => ({
      ...authorState,
      myManuscripts,
      myPaymentRequests,
      refreshAuthorData,
      submitManuscript,
      updateManuscripts,
      requestPayment,
      cancelPayment,
    }),
    [
      authorState,
      cancelPayment,
      myManuscripts,
      myPaymentRequests,
      refreshAuthorData,
      requestPayment,
      submitManuscript,
      updateManuscripts,
    ],
  )
}

export default useAuthor
