import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  dailyFollowUpBatchAssigned,
  fetchAuthorApplications,
  fetchModerationReviews,
  fetchModeratorDashboardData,
  followUpLogCreated,
  followUpSettingsSaved,
  magazinesUpdated,
  moderateReviewEntry,
  moderationActivityAdded,
  moderationMessagesUpdated,
  reviewAuthorApplication,
  selectModeratorDashboard,
  userFollowUpAssigned,
} from './moderatorSlice'

export function useModerator() {
  const dispatch = useDispatch()
  const moderatorState = useSelector(selectModeratorDashboard)

  const loadAuthorApplications = useCallback(
    (params) => dispatch(fetchAuthorApplications(params)).unwrap(),
    [dispatch],
  )

  const reviewApplication = useCallback(
    ({ id, status, reviewNote = '' }) =>
      dispatch(reviewAuthorApplication({ id, status, reviewNote })).unwrap(),
    [dispatch],
  )

  const loadModerationReviews = useCallback(
    (params) => dispatch(fetchModerationReviews(params)).unwrap(),
    [dispatch],
  )

  const moderateReview = useCallback(
    ({ id, status, moderatorNote = '' }) =>
      dispatch(moderateReviewEntry({ id, status, moderatorNote })).unwrap(),
    [dispatch],
  )

  const refreshModeratorData = useCallback(
    () => dispatch(fetchModeratorDashboardData()),
    [dispatch],
  )

  const updateMagazines = useCallback(
    (nextMagazines) => dispatch(magazinesUpdated(nextMagazines)),
    [dispatch],
  )

  const updateMessages = useCallback(
    (nextMessages) => dispatch(moderationMessagesUpdated(nextMessages)),
    [dispatch],
  )

  const recordActivity = useCallback(
    (entry) => dispatch(moderationActivityAdded(entry)),
    [dispatch],
  )

  const saveFollowUpConfig = useCallback(
    (settings) => dispatch(followUpSettingsSaved(settings)),
    [dispatch],
  )

  const assignFollowUp = useCallback(
    (payload) => dispatch(userFollowUpAssigned(payload)),
    [dispatch],
  )

  const assignDailyBatch = useCallback(
    (payload) => dispatch(dailyFollowUpBatchAssigned(payload)),
    [dispatch],
  )

  const createFollowUpLog = useCallback(
    (payload) => dispatch(followUpLogCreated(payload)),
    [dispatch],
  )

  return useMemo(
    () => ({
      ...moderatorState,
      loadAuthorApplications,
      reviewApplication,
      loadModerationReviews,
      moderateReview,
      refreshModeratorData,
      updateMagazines,
      updateMessages,
      recordActivity,
      saveFollowUpConfig,
      assignFollowUp,
      assignDailyBatch,
      createFollowUpLog,
    }),
    [
      assignDailyBatch,
      assignFollowUp,
      createFollowUpLog,
      loadAuthorApplications,
      loadModerationReviews,
      moderateReview,
      moderatorState,
      recordActivity,
      refreshModeratorData,
      reviewApplication,
      saveFollowUpConfig,
      updateMagazines,
      updateMessages,
    ],
  )
}

export default useModerator
